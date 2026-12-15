#!/usr/bin/env python3
"""Static build for avto5.by.

Assembles src/layout.html + partials + pages into one folder per URL, bundles CSS,
versions asset URLs, writes SEO files (sitemap, robots, JSON-LD) and copies the PHP lead handler.

    python3 build.py                       # production build into dist/
    python3 build.py --gtm GTM-XXXXXXX     # with Google Tag Manager
    python3 build.py --preview --base /vyezd-demo/ --out ../preview   # noindex preview without backend

Standard library only (Python 3.9+).
"""
import argparse, datetime, hashlib, html, json, re, shutil, subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent
SRC = ROOT / 'src'

ap = argparse.ArgumentParser()
ap.add_argument('--out', default=str(ROOT / 'dist'))
ap.add_argument('--base', default='/', help='URL path the site is served from, with trailing slash')
ap.add_argument('--origin', default=None, help='scheme+host for canonical URLs, defaults to pages.json')
ap.add_argument('--gtm', default='', help='Google Tag Manager container id, e.g. GTM-ABC1234')
ap.add_argument('--api', default=None, help='lead endpoint URL; defaults to <base>api/lead.php')
ap.add_argument('--preview', action='store_true', help='noindex everywhere, no backend (form shows success locally)')
args = ap.parse_args()

cfg = json.loads((SRC / 'pages.json').read_text(encoding='utf-8'))
site, pages = cfg['site'], cfg['pages']
base = args.base if args.base.endswith('/') else args.base + '/'
origin = (args.origin or site['origin']).rstrip('/')
api = None if args.preview else (args.api or base + 'api/lead.php')
out = Path(args.out)
today = datetime.date.today()

if out.exists():
    shutil.rmtree(out)
(out / 'assets').mkdir(parents=True)

# ---------- assets ----------
def write_asset(rel, data):
    p = out / 'assets' / rel
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_bytes(data)

for p in (SRC / 'assets').rglob('*'):
    if p.is_file() and p.parent.name != 'css':
        write_asset(p.relative_to(SRC / 'assets'), p.read_bytes())
css = '\n'.join((SRC / 'assets/css' / n).read_text(encoding='utf-8') for n in ('fonts.css', 'site.css', 'prod.css'))
write_asset('css/site.css', css.encode('utf-8'))

versions = {}
def asset_url(rel, versioned=True):
    url = base + 'assets/' + rel
    if not versioned:
        return url
    if rel not in versions:
        versions[rel] = hashlib.sha1((out / 'assets' / rel).read_bytes()).hexdigest()[:8]
    return url + '?v=' + versions[rel]

# ---------- templating ----------
partials = {p.name: p.read_text(encoding='utf-8') for p in (SRC / 'partials').iterdir()}
by_key = {p['key']: p for p in pages}

def page_url(key):
    return base + by_key[key]['path']

def render(text, ctx):
    for _ in range(3):  # partials may contain placeholders themselves
        text = re.sub(r'\{\{partial:([^}]+)\}\}', lambda m: partials[m.group(1)], text)
    text = re.sub(r'\{\{url:([^}]+)\}\}', lambda m: page_url(m.group(1)), text)
    text = re.sub(r'\{\{asset:([^}]+)\}\}', lambda m: asset_url(m.group(1)), text)
    text = re.sub(r'\{\{asset_raw:([^}]+)\}\}', lambda m: asset_url(m.group(1), False), text)
    for k, v in ctx.items():
        text = text.replace('{{' + k + '}}', v)
    left = re.findall(r'\{\{[^}]+\}\}', text)
    assert not left, f'unresolved placeholders: {set(left)}'
    return text

def strip_tags(t):
    return html.unescape(re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', ' ', t))).strip()

# ---------- forms ----------
# The lead forms are built by formHTML() in site.js. Rendering them here as well puts them in the
# HTML, so the page does not jump when the script runs. Single source: the function is cut out of
# site.js and run with Node; without Node the forms are left to the browser as before.
_js = (SRC / 'assets/js/site.js').read_text(encoding='utf-8')
_m = re.search(r'\n  var types=.*?\n  }\n', _js, re.S)
_form_cache = {}

def form_html(kind, fid):
    if not _m or not shutil.which('node'):
        return ''
    if (kind, fid) not in _form_cache:
        script = 'var SITE=%s;%s;process.stdout.write(formHTML(%s,%s));' % (
            json.dumps({'base': base}), _m.group(0), json.dumps(kind), json.dumps(fid))
        _form_cache[(kind, fid)] = subprocess.run(['node', '-e', script], capture_output=True, text=True, check=True).stdout
    return _form_cache[(kind, fid)]

def prerender_forms(body):
    n = iter(range(100))
    return re.sub(r'<div data-form="(\w+)"></div>',
                  lambda m: '<div data-form="%s">%s</div>' % (m.group(1), form_html(m.group(1), 'f%d' % next(n))), body)

# ---------- structured data ----------
biz_id = origin + '/#business'
business = {
    '@type': 'AutoRepair', '@id': biz_id, 'name': site['name'], 'legalName': site['legal_name'],
    'taxID': site['unp'], 'url': origin + '/', 'telephone': site['phone'],
    'image': origin + asset_url('img/og.jpg', False), 'logo': origin + asset_url('img/logo.webp', False),
    'address': {'@type': 'PostalAddress', 'streetAddress': site['street'], 'postalCode': site['postal_code'],
                'addressLocality': site['city'], 'addressCountry': 'BY'},
    'areaServed': [{'@type': 'City', 'name': 'Минск'}, {'@type': 'AdministrativeArea', 'name': 'Минский район'}],
    'openingHoursSpecification': [{'@type': 'OpeningHoursSpecification',
        'dayOfWeek': ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
        'opens': site['opens'], 'closes': site['closes']}],
    'priceRange': '40–150 BYN', 'currenciesAccepted': 'BYN',
    'paymentAccepted': 'Наличные, банковская карта, ЕРИП, КРОК, безналичный расчёт',
    'foundingDate': site['founded'],
}
website = {'@type': 'WebSite', '@id': origin + '/#website', 'url': origin + '/', 'name': site['name'], 'inLanguage': 'ru'}

def jsonld(page, body):
    url = origin + page_url(page['key'])
    graph = [business, website, {'@type': 'WebPage', '@id': url + '#page', 'url': url, 'name': page['title'],
             'description': page['description'], 'isPartOf': {'@id': website['@id']}, 'about': {'@id': biz_id},
             'inLanguage': 'ru'}]
    if page['key'] != 'start':
        graph.append({'@type': 'BreadcrumbList', 'itemListElement': [
            {'@type': 'ListItem', 'position': 1, 'name': 'Главная', 'item': origin + page_url('start')},
            {'@type': 'ListItem', 'position': 2, 'name': page['nav'], 'item': url}]})
    if 'service' in page:
        svc = {'@type': 'Service', 'name': page['service']['name'], 'provider': {'@id': biz_id},
               'areaServed': business['areaServed'], 'url': url}
        if page['service'].get('offers'):
            svc['offers'] = [{'@type': 'Offer', 'name': n, 'price': p, 'priceCurrency': 'BYN'} for n, p in page['service']['offers']]
        graph.append(svc)
    # FAQ: <details> of the «Частые вопросы» sections
    qa = []
    for sec in re.finditer(r'<section[^>]*>(.*?)</section>', body, re.S):
        if 'Частые вопросы' not in sec.group(1):
            continue
        for d in re.finditer(r'<details[^>]*>\s*<summary>(.*?)</summary>(.*?)</details>', sec.group(1), re.S):
            qa.append({'@type': 'Question', 'name': strip_tags(d.group(1)),
                       'acceptedAnswer': {'@type': 'Answer', 'text': strip_tags(d.group(2))}})
    if qa:
        graph.append({'@type': 'FAQPage', 'mainEntity': qa})
    return json.dumps({'@context': 'https://schema.org', '@graph': graph}, ensure_ascii=False).replace('</', '<\\/')

# ---------- pages ----------
layout = (SRC / 'layout.html').read_text(encoding='utf-8')
gtm = args.gtm.strip()
gtm_head = ("<script>(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});"
            "var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;"
            "j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);"
            f"}})(window,document,'script','dataLayer','{gtm}');</script>\n") if gtm else ''
gtm_body = (f'<noscript><iframe src="https://www.googletagmanager.com/ns.html?id={gtm}" height="0" width="0" '
            'style="display:none;visibility:hidden"></iframe></noscript>\n') if gtm else ''
site_json = json.dumps({'base': base, 'api': api}, ensure_ascii=False)

for page in pages:
    key = page['key']
    body = (SRC / 'pages' / f'{key}.html').read_text(encoding='utf-8')
    # pages with the mini map but without the full zone map carry the map source in a <template>
    if 'data-minimap' in body and 'partial:zone-map.svg' not in body:
        body += '\n<template id="zmSrc">{{partial:zone-map.svg}}</template>'
    noindex = args.preview or page.get('noindex')
    ctx = {
        'title': html.escape(page['title']), 'og_title': html.escape(page['og_title']),
        'description': html.escape(page['description']),
        'canonical': origin + page_url('start' if key == '404' else key),
        'origin': origin,
        'robots': '<meta name="robots" content="noindex, nofollow">\n' if noindex else '',
        'site_json': site_json, 'gtm_head': gtm_head, 'gtm_body': gtm_body,
        'year': str(today.year), 'policy_date': '14.12.2026',
        'jsonld': '', 'content': '',
    }
    body = prerender_forms(body)
    doc = layout.replace('{{content}}', body)
    # preload the LCP image (the hero <img fetchpriority="high">) so it starts with the CSS, not after it
    hero = re.search(r'<img[^>]*fetchpriority="high"[^>]*>', body)
    if hero:
        attr = lambda n: (re.search(n + r'="([^"]*)"', hero.group(0)) or [None, None])[1]
        link = '<link rel="preload" as="image" fetchpriority="high" href="%s"' % attr('src')
        if attr('srcset'):
            link += ' imagesrcset="%s" imagesizes="%s"' % (attr('srcset'), attr('sizes'))
        ctx['hero_preload'] = render(link + '>\n', {})
    else:
        ctx['hero_preload'] = ''
    ctx['jsonld'] = jsonld(page, render(body, ctx)) if key != '404' else json.dumps({'@context': 'https://schema.org', '@graph': [business]}, ensure_ascii=False)
    doc = render(doc, ctx)
    # mark the current section in every menu
    here = page_url(key)
    doc = re.sub(r'<a href="' + re.escape(here) + r'"(?! aria-current)', f'<a href="{here}" aria-current="page"', doc) if key not in ('404',) else doc
    target = out / (page['path'] + 'index.html' if not page['path'].endswith('.html') else page['path'])
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(doc, encoding='utf-8')

# ---------- SEO + server files ----------
urls = [p for p in pages if not p.get('noindex')]
sm = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
for p in urls:
    sm.append(f'  <url><loc>{origin}{page_url(p["key"])}</loc><lastmod>{today.isoformat()}</lastmod>'
              f'<priority>{p.get("priority", "0.5")}</priority></url>')
sm.append('</urlset>')
(out / 'sitemap.xml').write_text('\n'.join(sm) + '\n', encoding='utf-8')
robots = ('User-agent: *\nDisallow: /\n' if args.preview else
          f'User-agent: *\nDisallow: {base}api/\n\nSitemap: {origin}{base}sitemap.xml\n')
(out / 'robots.txt').write_text(robots, encoding='utf-8')
shutil.copy(SRC / 'status.json', out / 'status.json')
shutil.copy(SRC / 'assets' / 'favicon.ico', out / 'favicon.ico')  # browsers ask for /favicon.ico regardless of <link>
if not args.preview:
    shutil.copy(SRC / 'server' / '.htaccess', out / '.htaccess')
    shutil.copytree(ROOT / 'api', out / 'api', ignore=shutil.ignore_patterns('config.php'))
print(f'built {len(pages)} pages into {out} (base={base}, origin={origin}, gtm={gtm or "none"}, api={api})')
