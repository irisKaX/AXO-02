"""Compare a public O2 document against independent DOM queries. No extension APIs."""
import json
import shutil
import sys
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright

urls=sys.argv[1:] or [
    'https://www.o2.cz/osobni/oneplay',
    'https://www.o2.cz/osobni/oneplay/hbo-a-max',
    'https://www.o2.cz/osobni/internet',
    'https://www.o2.cz/osobni/volani/mobilni-tarify',
]
failed=False
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=shutil.which('google-chrome') or shutil.which('chromium'))
    for url in urls:
        assert urlparse(url).hostname in ['www.o2.cz','o2.cz']
        page=browser.new_page(locale='cs-CZ')
        try:
            response=page.goto(url,wait_until='domcontentloaded',timeout=20000)
            assert response.ok, response.status
            page.wait_for_timeout(3000)
            data=page.evaluate(Path('extension/collect.js').read_text())
            reference=page.evaluate("""() => {
              const all=s=>Array.from(document.querySelectorAll(s))
              return {
                title:all('head title').map(x=>x.textContent),
                description:all('meta[name="description" i]').map(x=>x.getAttribute('content')),
                headings:all('h1,h2,h3,h4,h5,h6').map(x=>x.textContent.trim()),
                links:all('a[href],area[href]').map(x=>x.getAttribute('href')),
                images:all('img').map(x=>x.currentSrc).filter(Boolean),
                json:all('script[type="application/ld+json" i]').map(x=>x.textContent)
              }
            }""")
            def light(key):
                return [x for x in data[key] if '› shadow' not in x['path']]
            actual={key:[x['value'] for x in light('meta') if x['key']==key] for key in ['title','description']}
            actual.update(headings=[x['text'] for x in light('headings')],
                          links=[x['raw'] for x in light('links')],
                          images=[x['src'] for x in light('images') if x['kind']=='currentSrc'],
                          json=[x['raw'] for x in light('blocks') if x['kind']=='JSON-LD'])
            print(data['time'],data['url'],actual['title'],actual['headings'][:3])
            for key,expected in reference.items():
                print(key,len(expected),len(actual[key]),expected==actual[key])
            assert reference==actual and reference['headings'] and not data['errors']
        except Exception as error:
            print(url,'UNVERIFIED',str(error).splitlines()[0])
            failed=True
        finally:
            page.close()
    browser.close()
sys.exit(int(failed))
