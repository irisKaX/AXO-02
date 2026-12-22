"""Run from repository root with Python Playwright and system Chromium."""
from base64 import b64decode
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import sys
import mimetypes
from pathlib import Path
import shutil
import tempfile
from threading import Thread
from playwright.sync_api import sync_playwright, expect

hits = []
class Site(BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path in ['/index.html','/ui.js','/style.css','/analyze.js','/http.js','/collect.js']:
            body = Path('extension'+self.path).read_bytes()
            self.send_response(200)
            self.send_header('Content-Type',mimetypes.guess_type(self.path)[0])
            self.end_headers()
            self.wfile.write(body)
            return
        if self.path == '/':
            body = Path('tests/site.html').read_bytes()
        elif self.path == '/a.png':
            body = b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=')
        else:
            body = b'<h1>Second page</h1>'
        self.send_response(200)
        self.send_header('Content-Type','image/png' if self.path.endswith('.png') else 'text/html')
        self.end_headers()
        self.wfile.write(body)

    def do_HEAD(self):
        hits.append(self.path)
        self.send_response({'/redirect':302,'/missing':404}.get(self.path,200))
        if self.path == '/redirect':
            self.send_header('Location','/ok')
        self.end_headers()

server = ThreadingHTTPServer(('127.0.0.1',0),Site)
Thread(target=server.serve_forever,daemon=True).start()
screenshots=Path('evidence/1.1.0')
screenshots.mkdir(exist_ok=True)
base = 'http://127.0.0.1:'+str(server.server_port)
with tempfile.TemporaryDirectory(dir='.') as folder, sync_playwright() as pw:
    native = '--native' in sys.argv
    if native:
        root = Path(folder).resolve()
        ext = root/'ext'
        shutil.copytree('extension',ext)
        # Grant loopback only in the disposable test copy (no toolbar in headless mode).
        manifest = ext/'manifest.json'
        config = json.loads(manifest.read_text())
        config['host_permissions']=['http://127.0.0.1/*']
        manifest.write_text(json.dumps(config))
        ctx = pw.chromium.launch_persistent_context(root/'profile',executable_path=shutil.which('chromium'),
            headless=True,args=[f'--disable-extensions-except={ext}',f'--load-extension={ext}'])
        worker = (ctx.service_workers or [ctx.wait_for_event('serviceworker')])[0]
        page=ctx.pages[0]
        page.goto(base)
        tab=worker.evaluate('async () => (await chrome.tabs.query({active:true}))[0].id')
        ui=ctx.new_page()
        ui.on('pageerror',lambda e: print('ERROR',e))
        ui.goto(worker.url.replace('worker.js',f'index.html#{tab}'))
    else:
        browser = pw.chromium.launch(executable_path=shutil.which('chromium'))
        ctx=browser.new_context()
        page=ctx.new_page()
        page.goto(base)
        ui=ctx.new_page()
        ui.on('pageerror',lambda e: print('ERROR',e))
        def collect():
            return page.evaluate(Path('extension/collect.js').read_text())
        ui.add_init_script('window.snapshot='+json.dumps(collect())+''';
          window.chrome={scripting:{executeScript:async()=>[{result:window.snapshot}]},
            permissions:{request:async()=>true}}''')
        ui.goto(base+'/index.html#1')
    expect(ui.locator('#status')).to_contain_text('Hotovo')
    def view(name, file):
        ui.locator('nav button').filter(has_text=name).click()
        ui.screenshot(path=screenshots/f'{file}.png',full_page=True)
        return ui.locator('section').inner_text()
    meta=view('Metadata','metadata')
    assert meta.count('Duplicita')==2 and 'Prázdné' in meta
    blocks=view('Strukturovaná','offers')
    for s in ['Nečitelné','Komfort · 199 CZK','Internet · 399 CZK','Mobilní tarif · 499 CZK']:
        assert s in blocks,blocks
    ui.locator('section summary').first.click()
    expect(ui.locator('section pre').first).to_contain_text('199 Kč')
    heads=view('Nadpisy','headings')
    assert heads.count('Přeskočená')==1 and 'Chybí H1' in heads and 'Shadow' in heads
    links=view('Odkazy','links')
    assert '8 výskytů · 7' in links and 'Opakovaný' in links
    ui.get_by_text('Ověřit HTTP cíle').click()
    expect(ui.locator('section')).to_contain_text('404')
    expect(ui.locator('section')).to_contain_text('Přesměrováno → 200')
    assert sorted(hits)==['/missing','/ok','/ok','/redirect'],hits
    ui.screenshot(path=screenshots/'links.png',full_page=True)
    imgs=view('Obrázky','images')
    for s in ['Chybí alt','Prázdný alt','Alt: Karta','SVG','CSS','JPG','PNG','picture srcset','1 × 1']:
        assert s in imgs,imgs
    snapshot=page.evaluate(Path("extension/collect.js").read_text()) if not native else worker.evaluate("""async id => (await chrome.scripting.executeScript({
        target:{tabId:id},files:['collect.js']}))[0].result""",tab)
    alternatives=[i for i in snapshot['images'] if i['kind']=='picture srcset']
    assert [i['descriptor'] for i in alternatives]==['1x','2x']
    assert not any(i['selected'] for i in alternatives)
    assert 'SECRET' not in json.dumps(snapshot)
    assert len(snapshot['links'])==page.locator('a').count()
    assert [h['text'] for h in snapshot['headings']]==page.locator('h1,h2,h3,h4,h5,h6').all_text_contents()
    page.goto(base+'/second')
    assert 'Komfort' in view('Nadpisy','headings')
    if not native:
        ui.evaluate('data=>window.snapshot=data',collect())
    ui.locator('#reload').click()
    expect(ui.locator('section')).to_contain_text('Second page')
    assert 'Komfort' not in ui.locator('body').inner_text()
    assert 'Chybí' in view('Metadata','second')
    if not native:
        # Simulate the older scan returning after the latest scan.
        ui.evaluate("""() => {
            const api=chrome.scripting
            api.executeScript=()=>new Promise(resolve=>window.finishOld=resolve)
            document.querySelector('#reload').click()
            api.executeScript=async()=>[{result:window.snapshot}]
            document.querySelector('#reload').click()
        }""")
        expect(ui.locator('#status')).to_contain_text('/second')
        ui.evaluate('data=>window.finishOld([{result:data}])',snapshot)
        expect(ui.locator('#status')).to_contain_text('/second')
        assert 'Komfort' not in view('Nadpisy','second')
    ctx.close()
    print('PASS metadata, structured data, headings, links, images, privacy, navigation')
server.shutdown()
