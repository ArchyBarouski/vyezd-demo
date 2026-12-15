<?php
/**
 * avto5.by lead handler: validates a request from the site form and delivers it
 * to Telegram (with photos) and, as a backup, to e-mail.
 * Response: {"ok":true} or {"ok":false,"error":"..."}. Requires PHP 8.1+ with curl and fileinfo.
 * Secrets live in config.php next to this file (see config.sample.php); it is never committed.
 */
declare(strict_types=1);
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
date_default_timezone_set('Europe/Minsk');

function reply(int $code, array $body): never {
    http_response_code($code);
    echo json_encode($body, JSON_UNESCAPED_UNICODE);
    exit;
}

$cfgFile = __DIR__ . '/config.php';
if (!is_file($cfgFile)) reply(500, ['ok' => false, 'error' => 'not configured']);
$cfg = require $cfgFile;

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') reply(405, ['ok' => false, 'error' => 'method']);

// Cross-site posts are not ours: browsers always send Origin on fetch POST.
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if ($origin !== '' && !in_array(rtrim($origin, '/'), $cfg['allowed_origins'], true)) {
    reply(403, ['ok' => false, 'error' => 'origin']);
}

// Bots: hidden field filled in, or the form was sent faster than a human can type a phone.
if (trim((string)($_POST['website'] ?? '')) !== '' || (int)($_POST['t'] ?? 99) < 2) {
    reply(200, ['ok' => true]);
}

/* ---------- simple per-IP rate limit (file based, works on shared hosting) ---------- */
$ip = $_SERVER['REMOTE_ADDR'] ?? '0.0.0.0';
$dir = (!empty($cfg['data_dir']) && is_dir($cfg['data_dir']) && is_writable($cfg['data_dir'])) ? $cfg['data_dir'] : sys_get_temp_dir();
$rlFile = rtrim($dir, '/') . '/avto5-rl-' . hash('sha256', $ip) . '.json';
$now = time();
$hits = is_file($rlFile) ? (json_decode((string)file_get_contents($rlFile), true) ?: []) : [];
$hits = array_values(array_filter($hits, fn($t) => $t > $now - 600));
if (count($hits) >= ($cfg['max_per_10min'] ?? 5)) reply(429, ['ok' => false, 'error' => 'too many']);
$hits[] = $now;
@file_put_contents($rlFile, json_encode($hits), LOCK_EX);

/* ---------- input ---------- */
function field(string $k, int $max = 300): string {
    $v = trim((string)($_POST[$k] ?? ''));
    $v = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', '', $v) ?? '';
    return mb_substr($v, 0, $max);
}
$phoneDigits = preg_replace('/\D/', '', field('phone', 40)) ?? '';
if (!preg_match('/^375\d{9}$/', $phoneDigits)) reply(422, ['ok' => false, 'error' => 'phone']);
$phone = sprintf('+375 (%s) %s-%s-%s', substr($phoneDigits, 3, 2), substr($phoneDigits, 5, 3), substr($phoneDigits, 8, 2), substr($phoneDigits, 10, 2));

$kinds = [
    'contact' => 'Заявка со страницы «Контакты»', 'start' => 'Вызов на запуск', 'diag' => 'Вызов автоэлектрика',
    'china' => 'Спецтехника: описание задачи', 'urea' => 'Мочевина: заявка на оценку', 'sheet' => 'Заявка',
];
$kind = field('kind', 20);
$lead = [
    'Тип'       => $kinds[$kind] ?? 'Заявка',
    'Телефон'   => $phone,
    'Выбор'     => field('option', 40),
    'Адрес'     => field('address', 200),
    'Техника'   => field('model', 200),
    'Описание'  => field('details', 2000),
    'Из подбора'=> field('note', 300),
    'Страница'  => field('page', 100),
];
$lead = array_filter($lead, fn($v) => $v !== '');

// "Я здесь" sends coordinates: add a map link for the driver.
$mapUrl = null;
if (isset($lead['Адрес']) && preg_match('/(-?\d{1,2}\.\d+),\s*(-?\d{1,3}\.\d+)/', $lead['Адрес'], $m)) {
    $mapUrl = "https://yandex.by/maps/?pt={$m[2]},{$m[1]}&z=17&l=map";
}

/* ---------- photos (urea form) ---------- */
$photos = [];
if (!empty($_FILES['photos']['tmp_name']) && is_array($_FILES['photos']['tmp_name'])) {
    $finfo = new finfo(FILEINFO_MIME_TYPE);
    foreach ($_FILES['photos']['tmp_name'] as $i => $tmp) {
        if (count($photos) >= 5) break;
        if (($_FILES['photos']['error'][$i] ?? 1) !== UPLOAD_ERR_OK || !is_uploaded_file($tmp)) continue;
        if (filesize($tmp) > 10 * 1024 * 1024) continue;
        $mime = $finfo->file($tmp);
        if (!in_array($mime, ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'], true)) continue;
        $photos[] = ['path' => $tmp, 'mime' => $mime, 'name' => 'photo' . ($i + 1)];
    }
}

/* ---------- delivery ---------- */
function tg(array $cfg, string $method, array $payload): bool {
    if (empty($cfg['telegram_token'])) return false;
    $ch = curl_init(($cfg['telegram_api'] ?? 'https://api.telegram.org') . "/bot{$cfg['telegram_token']}/{$method}");
    curl_setopt_array($ch, [CURLOPT_POST => true, CURLOPT_POSTFIELDS => $payload, CURLOPT_RETURNTRANSFER => true,
        CURLOPT_CONNECTTIMEOUT => 5, CURLOPT_TIMEOUT => 20]);
    $res = curl_exec($ch);
    $ok = $res !== false && (json_decode((string)$res, true)['ok'] ?? false) === true;
    if (!$ok) logError($cfg, "telegram {$method}: " . ($res === false ? curl_error($ch) : $res));
    curl_close($ch);
    return $ok;
}
function logError(array $cfg, string $msg): void {
    if (!empty($cfg['data_dir'])) @file_put_contents(rtrim($cfg['data_dir'], '/') . '/lead-errors.log', date('c') . ' ' . $msg . "\n", FILE_APPEND | LOCK_EX);
}

$h = fn($s) => htmlspecialchars($s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
$text = '<b>' . $h($lead['Тип']) . "</b>\n";
foreach ($lead as $k => $v) if ($k !== 'Тип') $text .= '<b>' . $h($k) . ':</b> ' . $h($v) . "\n";
// Telegram does not accept tel: links; clients turn the phone above into a tappable number themselves.
if ($mapUrl) $text .= '<a href="' . $h($mapUrl) . '">Точка на карте</a>';
if ($photos) $text .= "\nФото: " . count($photos);

$tgOk = false;
foreach ((array)($cfg['telegram_chat_ids'] ?? []) as $chat) {
    $sent = tg($cfg, 'sendMessage', ['chat_id' => $chat, 'text' => $text, 'parse_mode' => 'HTML', 'disable_web_page_preview' => 'true']);
    $tgOk = $tgOk || $sent;
    if ($sent && $photos) {
        // Telegram shows jpeg/png/webp as photos; iPhone HEIC only goes through as files, and an album can't mix both.
        $asDocs = (bool)array_filter($photos, fn($p) => str_starts_with($p['mime'], 'image/hei'));
        $media = []; $payload = ['chat_id' => $chat];
        foreach ($photos as $p) {
            $media[] = ['type' => $asDocs ? 'document' : 'photo', 'media' => 'attach://' . $p['name']];
            $payload[$p['name']] = new CURLFile($p['path'], $p['mime'], $p['name']);
        }
        $payload['media'] = json_encode($media);
        tg($cfg, 'sendMediaGroup', $payload);
    }
}

$mailOk = false;
if (!empty($cfg['mail_to'])) {
    $body = $lead['Тип'] . "\n\n";
    foreach ($lead as $k => $v) if ($k !== 'Тип') $body .= "{$k}: {$v}\n";
    if ($mapUrl) $body .= "Карта: {$mapUrl}\n";
    if ($photos) $body .= 'Фото: ' . count($photos) . " шт., во вложении\n";
    $body .= "\nIP: {$ip}\nВремя: " . date('d.m.Y H:i') . "\n";
    $subject = '=?UTF-8?B?' . base64_encode('Заявка с avto5.by: ' . $phone) . '?=';
    $headers = "From: {$cfg['mail_from']}\r\nMIME-Version: 1.0\r\n";
    if ($photos) {
        // photos go as attachments, so the e-mail is complete even without the Telegram bot
        $b = 'avto5-' . bin2hex(random_bytes(8));
        $headers .= "Content-Type: multipart/mixed; boundary=\"{$b}\"";
        $mime = "--{$b}\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n"
              . chunk_split(base64_encode($body)) . "\r\n";
        foreach ($photos as $p) {
            $ext = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp', 'image/heic' => 'heic', 'image/heif' => 'heif'][$p['mime']] ?? 'bin';
            $fname = $p['name'] . '.' . $ext;
            $mime .= "--{$b}\r\nContent-Type: {$p['mime']}; name=\"{$fname}\"\r\nContent-Transfer-Encoding: base64\r\n"
                   . "Content-Disposition: attachment; filename=\"{$fname}\"\r\n\r\n"
                   . chunk_split(base64_encode((string)file_get_contents($p['path']))) . "\r\n";
        }
        $body = $mime . "--{$b}--\r\n";
    } else {
        $headers .= "Content-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: 8bit";
    }
    $mailOk = mail($cfg['mail_to'], $subject, $body, $headers, '-f' . $cfg['mail_from']);
    if (!$mailOk) logError($cfg, 'mail() failed');
}

if ($tgOk || $mailOk) reply(200, ['ok' => true]);
reply(502, ['ok' => false, 'error' => 'delivery']);
