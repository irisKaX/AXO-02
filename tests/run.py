"""Five real Inspector views, offline fixtures. Optional native ZIP + DevTools action."""

import json
import mimetypes
import shutil
import sys
import tempfile
from base64 import b64decode
from pathlib import Path
from urllib.parse import urlsplit
from zipfile import ZipFile

from playwright.sync_api import TimeoutError as PlaywrightTimeout
from playwright.sync_api import expect, sync_playwright

hits = []
base = "https://www.o2.cz"


def fixture(route):
    req = route.request
    path = urlsplit(req.url).path
    if not req.url.startswith(base + "/"):
        hits.append("unexpected origin")
        return route.abort()
    if req.method == "HEAD":
        hits.append(path)
        # Opaque redirects cannot be followed safely, even if the hidden
        # destination happens to be on the same origin.
        return route.fulfill(
            status={"/redirect": 302, "/missing": 404}.get(path, 200),
            headers={"Location": "https://external.invalid/no"}
            if path == "/redirect"
            else {},
        )
    if path in [
        "/index.html",
        "/ui.js",
        "/style.css",
        "/analyze.js",
        "/http.js",
        "/collect.js",
    ]:
        return route.fulfill(
            path=Path("extension" + path), content_type=mimetypes.guess_type(path)[0]
        )
    if path == "/":
        html = (
            Path("tests/site.html").read_text()
            + '<a href="https://external.invalid/">Externí</a>'
        )
        return route.fulfill(body=html, content_type="text/html; charset=utf-8")
    if path == "/a.png":
        return route.fulfill(
            content_type="image/png",
            body=b64decode(
                "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII="
            ),
        )
    return route.fulfill(body="<h1>Second page</h1>", content_type="text/html")


screenshots = Path("evidence/1.1.1")
screenshots.mkdir(exist_ok=True)
with tempfile.TemporaryDirectory() as folder, sync_playwright() as pw:
    native = "--native" in sys.argv
    if native:
        root = Path(folder).resolve()
        ext = root / "ext"
        with ZipFile("AXO-1.1.1.zip") as archive:
            archive.extractall(ext)
        ctx = pw.chromium.launch_persistent_context(
            root / "profile",
            executable_path=shutil.which("chromium"),
            offline=True,
            headless=True,
            args=[f"--disable-extensions-except={ext}", f"--load-extension={ext}"],
        )
        try:
            worker = next(
                (w for w in ctx.service_workers if w.url.endswith("/worker.js")), None
            )
            if worker is None:
                worker = ctx.wait_for_event(
                    "serviceworker",
                    predicate=lambda w: w.url.endswith("/worker.js"),
                    timeout=15000,
                )
        except PlaywrightTimeout:
            ctx.close()
            sys.exit("NEOVĚŘENO · native MV3 service worker unavailable")
        page = ctx.pages[0]
        page.route("**/*", fixture)
        page.goto(base)
        cdp = ctx.new_cdp_session(page)
        target = cdp.send("Target.getTargetInfo")["targetInfo"]["targetId"]
        with ctx.expect_page() as tab_event:
            cdp.send(
                "Extensions.triggerAction",
                {"id": urlsplit(worker.url).hostname, "targetId": target},
            )
        ui = tab_event.value
        ui.wait_for_url("**/index.html#*")
        tab = int(urlsplit(ui.url).fragment)
    else:
        browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
        ctx = browser.new_context(offline=True, service_workers="block")
        ctx.route("**/*", fixture)
        page = ctx.new_page()
        page.goto(base)
        ui = ctx.new_page()

        def collect():
            return page.evaluate(Path("extension/collect.js").read_text())

        ui.add_init_script(
            "window.snapshot="
            + json.dumps(collect())
            + """;
          window.chrome={scripting:{executeScript:async()=>[{result:window.snapshot}]},
            permissions:{request:async({origins})=>{window.requested=origins;return true}}}"""
        )
        ui.goto(base + "/index.html#1")
    expect(ui.locator("#status")).to_contain_text("Hotovo")

    def view(name, file):
        ui.locator("nav button").filter(has_text=name).click()
        ui.screenshot(path=screenshots / f"{file}.png", full_page=True)
        return ui.locator("section").inner_text()

    meta = view("Metadata", "metadata")
    assert meta.count("Duplicita") == 2 and "Prázdné" in meta
    blocks = view("Strukturovaná", "offers")
    for s in [
        "Nečitelné",
        "Komfort · 199 CZK",
        "Internet · 399 CZK",
        "Mobilní tarif · 499 CZK",
    ]:
        assert s in blocks, blocks
    ui.locator("section summary").first.click()
    expect(ui.locator("section pre").first).to_contain_text("199 Kč")
    heads = view("Nadpisy", "headings")
    assert heads.count("Přeskočená") == 1 and "Chybí H1" in heads and "Shadow" in heads
    links = view("Odkazy", "links")
    assert "9 výskytů · 8" in links and "Opakovaný" in links
    if not native:
        ui.get_by_text("Ověřit HTTP cíle").click()
        expect(ui.locator("section")).to_contain_text("404")
        expect(ui.locator("section")).to_contain_text("nepřístupné přesměrování")
        assert sorted(hits) == ["/missing", "/ok", "/redirect"], hits
        assert ui.evaluate("window.requested") == [base + "/*"]
    ui.screenshot(path=screenshots / "links.png", full_page=True)
    imgs = view("Obrázky", "images")
    for s in [
        "Chybí alt",
        "Prázdný alt",
        "Alt: Karta",
        "SVG",
        "CSS",
        "JPG",
        "PNG",
        "picture srcset",
        "1 × 1",
    ]:
        assert s in imgs, imgs
    snapshot = (
        page.evaluate(Path("extension/collect.js").read_text())
        if not native
        else worker.evaluate(
            """async id => (await chrome.scripting.executeScript({
        target:{tabId:id},files:['collect.js']}))[0].result""",
            tab,
        )
    )
    alternatives = [i for i in snapshot["images"] if i["kind"] == "picture srcset"]
    assert [i["descriptor"] for i in alternatives] == ["1x", "2x"]
    assert not any(i["selected"] for i in alternatives)
    assert "SECRET" not in json.dumps(snapshot)
    assert len(snapshot["links"]) == page.locator("a").count()
    assert [h["text"] for h in snapshot["headings"]] == page.locator(
        "h1,h2,h3,h4,h5,h6"
    ).all_text_contents()
    page.goto(base + "/second")
    assert "Komfort" in view("Nadpisy", "headings")
    if not native:
        ui.evaluate("data=>window.snapshot=data", collect())
    ui.locator("#reload").click()
    expect(ui.locator("section")).to_contain_text("Second page")
    assert "Komfort" not in ui.locator("body").inner_text()
    assert "Chybí" in view("Metadata", "second")
    if not native:
        # Simulate the older scan returning after the latest scan.
        ui.evaluate("""() => {
            const api=chrome.scripting
            api.executeScript=()=>new Promise(resolve=>window.finishOld=resolve)
            document.querySelector('#reload').click()
            api.executeScript=async()=>[{result:window.snapshot}]
            document.querySelector('#reload').click()
        }""")
        expect(ui.locator("#status")).to_contain_text("/second")
        ui.evaluate("data=>window.finishOld([{result:data}])", snapshot)
        expect(ui.locator("#status")).to_contain_text("/second")
        assert "Komfort" not in view("Nadpisy", "second")
    ctx.close()
    print(
        "PASS metadata, structured data, headings, links, images, privacy, navigation"
    )
