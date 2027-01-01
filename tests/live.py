"""Public O2 checks. Offline Chromium plus a single-host, GET-only resource loader."""

import shutil
import sys
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import urljoin, urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener

from playwright.sync_api import Error, sync_playwright

PAGES = [
    "https://www.o2.cz/osobni/oneplay",
    "https://www.o2.cz/osobni/oneplay/hbo-a-max",
    "https://www.o2.cz/osobni/internet",
    "https://www.o2.cz/osobni/volani/mobilni-tarify",
]


class Manual(HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def allowed(url):
    try:
        parts = urlsplit(url)
        return (
            parts.scheme in ("https", "http")
            and parts.netloc == "www.o2.cz"
            and not any(c in url for c in "\r\n\t\\")
        )
    except ValueError:
        return False


def fetch(url, opener):
    visited = set()
    while allowed(url) and url not in visited and len(visited) < 6:
        visited.add(url)
        try:
            return opener.open(
                Request(url, headers={"User-Agent": "AXO public page check"}),
                timeout=12,
            )
        except HTTPError as error:
            with error:
                dest = error.headers.get("Location")
                if error.code not in (301, 302, 303, 307, 308) or not dest:
                    raise
                url = urljoin(url, dest)
    raise ValueError("unapproved destination or redirect chain")


def serve(route, opener, errors):
    request = route.request
    if (
        request.method != "GET"
        or not allowed(request.url)
        or request.resource_type
        not in {"document", "script", "image", "font", "stylesheet"}
    ):
        return route.abort()
    try:
        with fetch(request.url, opener) as response:
            if request.is_navigation_request() and response.url != request.url:
                # The document base would be wrong if fulfilled under another URL.
                raise ValueError("document URL changed")
            return route.fulfill(
                status=response.status,
                content_type=response.headers.get(
                    "Content-Type", "application/octet-stream"
                ),
                body=response.read(),
            )
    except (ValueError, OSError, URLError) as exc:
        errors.append(type(exc).__name__)
        return route.abort()


def route_handler(opener, errors):
    # Playwright supplies a Request as a second positional argument when
    # a handler takes two parameters. Keep per-page state in the closure.
    def intercept(route):
        return serve(route, opener, errors)

    return intercept


def compare(page):
    # Evaluate independent selectors in the same isolated world and task as
    # the scan. No original page values are returned to Python or logs.
    script = Path("extension/collect.js").read_text()
    session = page.context.new_cdp_session(page)
    frame = session.send("Page.getFrameTree")["frameTree"]["frame"]["id"]
    world = session.send(
        "Page.createIsolatedWorld", {"frameId": frame, "worldName": "axo-live"}
    )
    expression = (
        """(() => {const data = """
        + script
        + r"""
        const all=s=>Array.from(document.querySelectorAll(s)).filter(e=>
          !e.closest('input,textarea,select,option,[data-private],[contenteditable]:not([contenteditable=false])'));
        const light=rows=>rows.filter(r=>!r.path.includes('› shadow'));
        const meta=k=>light(data.meta).filter(r=>r.key===k).map(r=>r.value);
        const tests = {
          title:[all('head title').map(e=>e.textContent),meta('title')],
          description:[all('meta[name=description i]').map(e=>e.getAttribute('content')),meta('description')],
          headings:[all('h1,h2,h3,h4,h5,h6').map(e=>e.textContent.trim()),light(data.headings).map(r=>r.text)],
          links:[all('a[href],area[href]').map(e=>e.getAttribute('href')),light(data.links).map(r=>r.raw)],
          images:[all('img').map(e=>e.currentSrc).filter(Boolean),
            light(data.images).filter(r=>r.kind==='currentSrc').map(r=>r.srcRef==null?r.src:data.imageValues[r.srcRef])],
          json:[all('script[type="application/ld+json" i]').map(e=>e.textContent),
                light(data.blocks).filter(r=>r.kind==='JSON-LD').map(r=>r.raw)]
        };
        let ok=!!tests.headings[0].length && !data.errors.length, counts={};
        for(const [key,[expected,actual]] of Object.entries(tests)){
          let masks=0;
          if(expected.length!==actual.length) ok=false;
          expected.forEach((v,i)=>{
            const a=actual[i];
            // Explicitly check a complete telephone mask rather than
            // accepting arbitrary changes whenever a marker is present.
            if(typeof v==='string' && /^tel:[+0-9 .-]+$/i.test(v)) {
              if(a!=='tel:'+data.redaction.marker) ok=false;
              else masks++;
              return;
            }
            if(a!==v && key==="json") {
              // Everything outside the public information line must survive.
              const line=/tel:[+0-9 .-]+|(?<!\d)(?:\+420\s*)?800(?:(?:\s|&nbsp;)*\d){6}(?!\d)/g;
              const hide=x=>JSON.stringify(JSON.parse(x),(_,t)=>typeof t==="string"?
                t.replace(line,p=>(p.startsWith("tel:")?"tel:":"")+data.redaction.marker):t);
              if(JSON.stringify(JSON.parse(a))===hide(v)) {masks++; return;}
            }
            if(a!==v && typeof v==="string" && key!=="json") {
              const masked=v.replace(/(?<!\d)(?:\+420\s*)?800(?:\s*\d){6}(?!\d)/g,data.redaction.marker);
              if(masked!==v && a===masked) {masks++; return;}
            }
            if(a!==v) ok=false;
          });
          counts[key]=[expected.length,actual.length,masks];
        }
        return {ok,counts};
      })()"""
    )
    result = session.send(
        "Runtime.evaluate",
        {
            "expression": expression,
            "contextId": world["executionContextId"],
            "returnByValue": True,
            "timeout": 30000,
        },
    )
    return result["result"]["value"]


def run(urls):
    if not all(map(allowed, urls)):
        raise ValueError("only HTTP(S) www.o2.cz is allowed")
    failed = False
    opener = build_opener(Manual())
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
        for index, url in enumerate(urls):
            for width, dpr in [(1048, 2), (390, 1)]:
                page = browser.new_page(
                    offline=True,
                    service_workers="block",
                    locale="cs-CZ",
                    viewport={"width": width, "height": 900},
                    device_scale_factor=dpr,
                )
                errors = []
                page.context.route("**/*", route_handler(opener, errors))
                label = (index + 1, width, dpr)
                try:
                    response = page.goto(
                        url, wait_until="domcontentloaded", timeout=25000
                    )
                    if not response or not response.ok or not allowed(page.url):
                        raise ValueError("document unavailable")
                    page.wait_for_timeout(2000)
                    result = compare(page)
                    print(
                        *label,
                        "PASS" if result["ok"] else "FAIL",
                        result["counts"],
                        "resource errors",
                        len(errors),
                    )
                    failed |= not result["ok"]
                except (Error, ValueError, KeyError) as error:
                    print(*label, "NEOVĚŘENO", type(error).__name__, errors[:1])
                    failed = True
                finally:
                    page.context.close()
        browser.close()
    return int(failed)


if __name__ == "__main__":
    sys.exit(run(sys.argv[1:] or PAGES))
