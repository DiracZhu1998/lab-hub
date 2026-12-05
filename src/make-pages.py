#!/usr/bin/env python3
"""Build the GitHub Pages copy of Lab Hub from lab-hub.html.

Run this after ANY change to lab-hub.html (including after i18n/build.py),
then commit the pages/ folder. The app itself is never edited by hand here,
so the hosted copy can never drift from the single-file version.

    python3 make-pages.py
"""
import datetime
import pathlib
import re
import shutil
import sys

ROOT = pathlib.Path(__file__).resolve().parent
SRC = ROOT / 'lab-hub.html'
FRAG = ROOT / 'pages-src'
OUT = ROOT / 'pages'

def main() -> int:
    html = SRC.read_text(encoding='utf-8')
    head = (FRAG / 'pwa-head.html').read_text(encoding='utf-8')
    tail = (FRAG / 'pwa-tail.html').read_text(encoding='utf-8')

    if 'manifest.webmanifest' in html:
        print('refusing to build: lab-hub.html already contains PWA markup', file=sys.stderr)
        return 1

    m = re.search(r'</title>\s*\n', html)
    if not m:
        print('refusing to build: no </title> found in lab-hub.html', file=sys.stderr)
        return 1
    html = html[:m.end()] + head + html[m.end():]

    i = html.rfind('</body>')
    if i < 0:
        print('refusing to build: no </body> found in lab-hub.html', file=sys.stderr)
        return 1
    html = html[:i] + tail + html[i:]

    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / 'index.html').write_text(html, encoding='utf-8')

    build = datetime.datetime.now(datetime.timezone.utc).strftime('%Y%m%d-%H%M%S')
    sw = (FRAG / 'sw.js').read_text(encoding='utf-8').replace('__BUILD__', build)
    (OUT / 'sw.js').write_text(sw, encoding='utf-8')

    (OUT / '.nojekyll').write_text('', encoding='utf-8')

    # the single-file copy, for anyone who would rather download than visit
    shutil.copyfile(SRC, OUT / 'lab-hub.html')

    print(f'pages/index.html  {len(html):,} bytes')
    print(f'pages/sw.js       build {build}')
    return 0

if __name__ == '__main__':
    raise SystemExit(main())
