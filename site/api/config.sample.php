<?php
// Copy to config.php on the server and fill in. config.php is never committed (see .gitignore).
return [
    // @BotFather token of the lead bot
    'telegram_token'    => '123456789:AA...',
    // where leads go: a person's chat id or a group id (groups start with -100...)
    'telegram_chat_ids' => ['-1001234567890'],
    // backup copy by e-mail; mail_from must be a mailbox on the site's domain, or mail gets rejected as spam
    'mail_to'           => 'zayavki@avto5.by',
    'mail_from'         => 'site@avto5.by',
    // the site's own origins: posts from anywhere else are refused
    'allowed_origins'   => ['https://avto5.by', 'https://www.avto5.by'],
    // writable folder outside the web root for rate-limit counters and the error log
    'data_dir'          => __DIR__ . '/../../data',
    'max_per_10min'     => 5,
];
