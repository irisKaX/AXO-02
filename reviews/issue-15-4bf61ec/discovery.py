"""Public URL candidates only. No raw HTML, queries, storage or visitor data in the output."""
import re, json, urllib.request, html
from pathlib import Path
from urllib.parse import urljoin, urlsplit
host = 'https://www.o2.cz'
past = json.loads(Path(__file__).with_name('prior.json').read_text())
known = set(past['repeat'] + past['exclude'])
class StopRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,*args): return None
fetch = urllib.request.build_opener(StopRedirect)
found = set()
for path in ('/sitemap.xml','/osobni/oneplay','/osobni/volani/mobilni-tarify','/podnikatele-a-firmy/cloud/office-365','/osobni/internet','/osobni/volani/roaming','/podnikatele-a-firmy/volani/roaming'):
    try:
        page=fetch.open(host+path,timeout=18).read(8000000).decode('utf-8','replace')
        print('document',path,len(page),'Kč',page.count('Kč'))
        for x in re.findall(r'(?:<loc>|href=["\'])([^"\'<> ]+)',page):
            u=urljoin(host+path,html.unescape(x)).rstrip('/')
            if not re.fullmatch(r'https://www\.o2\.cz/(?:osobni|podnikatele-a-firmy|podpora)/[a-z0-9/-]{1,95}',u) or u in known:continue
            if re.search(r'objednavka|prihlas|odhlas|kontakt|kosik|moje-o2|\d{7}',u):continue
            found.add(urlsplit(u).path)
    except Exception as e: print(path,type(e).__name__,getattr(e,'code',0))
for u in sorted(found):
    if not u.startswith('/podpora/') or re.search('tarif|oneplay|internet-na|balicek|sleva',u):print('path',u)
