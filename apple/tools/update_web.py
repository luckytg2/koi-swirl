#!/usr/bin/env python3
"""Copy the newest web game into the app. Run it after every change to the game:
     python3 tools/update_web.py <folder with the web copy: index.html, js, audio>
The game's own files stay exactly as they are. Only index.html is pointed at the app's own two files."""
import pathlib, re, shutil, sys

here = pathlib.Path(__file__).resolve().parent.parent
source, web = pathlib.Path(sys.argv[1]), here / 'Web'
if not (source / 'js' / 'game.js').is_file(): sys.exit(f'{source} does not hold the game')
page = (source / 'index.html').read_text()

def swap(pattern, text):
    global page
    page, n = re.subn(pattern, lambda _: text, page)
    if n != 1: sys.exit(f'index.html has changed: expected one match for {pattern}, found {n}')

swap(r'<!-- Web copy:.*?(?s:.*?)-->\n', '<!-- App copy: made by tools/update_web.py. Do not edit it by hand. -->\n')
swap(r'<script src="js/web-save\.js[^"]*"></script>', '<script src="js/apple.js"></script>')
swap(r'(<link rel="stylesheet" href="style\.css[^"]*">)', '<link rel="stylesheet" href="style.css">\n<link rel="stylesheet" href="apple.css">')
swap(r'content="width=device-width,initial-scale=1"', 'content="width=device-width,initial-scale=1,viewport-fit=cover,user-scalable=no"')
page = re.sub(r'\.js\?v=\d+"', '.js"', page)

shutil.rmtree(web, ignore_errors=True); web.mkdir()
for name in ['js', 'audio']: shutil.copytree(source / name, web / name)
(web / 'js' / 'web-save.js').unlink(missing_ok=True)
for name in ['style.css', 'lilita-one.woff2', 'lilita-one-license.txt']: shutil.copy(source / name, web / name)
shutil.copy(here / 'WebExtras' / 'apple.js', web / 'js'); shutil.copy(here / 'WebExtras' / 'apple.css', web)
(web / 'index.html').write_text(page)
for ref in re.findall(r'(?:src|href)="([^"#]+)"', page):
    if not (web / ref).is_file(): sys.exit(f'missing file: {ref}')
print('Web folder updated')
