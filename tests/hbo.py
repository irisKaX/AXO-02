"""Private, offline AXO regression. Only anonymized counts go to stdout."""

import argparse
import hashlib
import json
import shutil
from collections import Counter
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlsplit
from zipfile import ZipFile

from playwright.sync_api import sync_playwright

URL = "https://www.o2.cz/osobni/oneplay/hbo-a-max"
INPUTS = {
    "fb2829441674b83217be7a4215bd45ea3ca703b0bd255706d9e48601c2da9252": "html",
    "fe6cf466e6374d1c356d3f8ac2b1abb22d00960ed910e91ed3135941faf2d65f": "dom",
    "be9d69b11c73d72e81e1d84df88f6ac4b0eb9ab2639c5ae906d5b6fedd126777": "saved",
    "b0d0d73d81df21cdfb02e39e6625c57be4fec85b2f687208fa04fa2f483e0630": "assets",
}
CSS = {"index.scss", "edb.scss", "style.css", "style(1).css"}
BASE = ZipFile("AXO-1.0.0.zip").read("collect.js").decode()
with ZipFile("AXO-1.1.0.zip") as previous_zip:
    PREVIOUS = previous_zip.read("collect.js").decode()
CURRENT = Path("extension/collect.js").read_text()
assert (
    hashlib.sha256(BASE.encode()).hexdigest()
    == "682e6e97066600b109e5ba955614199b423b674e0c0c24847685b02d2f2e160d"
)


def fixtures(folder):
    files = {}
    for path in folder.rglob("*"):
        if path.is_file() and path.suffix in {".txt", ".html", ".zip"}:
            digest = hashlib.sha256(path.read_bytes()).hexdigest()
            if digest in INPUTS:
                files[INPUTS[digest]] = path
    assert files.keys() == set(INPUTS.values()), (
        "Missing original local inputs or SHA mismatch"
    )
    sources = {key: files[key].read_text() for key in ["dom", "html", "saved"]}
    sources["dom"] = "<!doctype html>" + sources["dom"]
    with ZipFile(files["assets"]) as z:
        resources = {
            name.split("/")[-1]: z.read(name)
            for name in z.namelist()
            if not name.startswith("__") and not name.endswith("/")
        }
    return sources, resources


def open_snapshot(browser, html, resources, width, dpr):
    context = browser.new_context(
        offline=True,
        service_workers="block",
        locale="cs-CZ",
        viewport={"width": width, "height": 900},
        device_scale_factor=dpr,
    )
    page = context.new_page()
    css = set()

    def route(rt):
        q = rt.request
        if q.is_navigation_request() and q.frame == page.main_frame and q.url == URL:
            return rt.fulfill(
                status=200,
                content_type="text/html; charset=utf-8",
                body=html,
                headers={
                    "Content-Security-Policy": "default-src 'none'; script-src 'none'; "
                    "style-src 'unsafe-inline' https:; img-src data: https:; "
                    "frame-src 'none'; form-action 'none'"
                },
            )
        loc = urlsplit(q.url)
        name = unquote(loc.path.split("/")[-1])
        body = resources.get(name, b"")
        if q.resource_type == "stylesheet" and name in CSS and body:
            css.add(name)
            return rt.fulfill(status=200, content_type="text/css", body=body)
        if (
            q.resource_type == "image"
            and body[:4] == b"RIFF"
            and body[8:12] == b"WEBP"
            and "data2x" not in parse_qs(loc.query).get("field", [])
        ):
            return rt.fulfill(status=200, content_type="image/webp", body=body)
        return rt.abort()

    context.route("**/*", route)
    page.goto(URL)
    page.wait_for_timeout(500)
    assert css == (
        {"index.scss", "edb.scss"}
        | ({"style.css"} if "widget-chat" in html else set())
        | ({"style(1).css"} if "style(1).css" in html else set())
    )
    return page


def expand(page):
    # Reproduce the CSS and ARIA state without running the saved site's JS.
    page.evaluate("""() => {
        for (const el of document.querySelectorAll('.d3-faq__question__content')) {
          el.parentElement.classList.add('d3-faq__question--open')
          el.setAttribute('aria-hidden','false')
        }
    }""")
    page.wait_for_function("""() => [...document.querySelectorAll('.d3-faq__question__content__inner')]
      .filter(el => el.getBoundingClientRect().height>0).length === 10""")
    page.wait_for_timeout(500)


def counts(s):
    return [len(s[k]) for k in ["visible", "links", "images"]]


def snapshot(page, script=CURRENT):
    # Avoid serializing many repeated references over the Playwright protocol.
    return json.loads(
        page.evaluate(
            "() => { const result = " + script + "\nreturn JSON.stringify(result); }"
        )
    )


def assert_preserved(old, new):
    # Multisets compare each occurrence, including paths and repeated values.
    fields = {
        "meta": ("path", "key", "value"),
        "headings": ("path", "level", "text"),
        "blocks": ("kind", "path", "raw"),
        "visible": ("path", "value"),
        "links": ("path", "url", "raw"),
        "images": ("path", "kind", "src", "url", "descriptor", "alt"),
    }
    for key, names in fields.items():

        def items(data, key=key, names=names):
            return Counter(
                tuple(row.get(k) for k in names)
                for row in data[key]
                if not row.get("pseudo")
            )

        assert items(old) == items(new), key
    assert [b["raw"] for b in old["blocks"] if b["kind"] == "JSON-LD"] == [
        b["raw"] for b in new["blocks"] if b["kind"] == "JSON-LD"
    ]
    assert [
        b["evidence"][0]["value"] for b in old["blocks"] if b["kind"] == "RDFa"
    ] == [b["evidence"][0]["value"] for b in new["blocks"] if b["kind"] == "RDFa"]
    for before, after in zip(old["links"], new["links"]):
        if before["text"]:
            assert before["text"] == after["text"]
    assert [x["prices"] for x in old["visible"]] == [
        x["prices"] for x in new["visible"]
    ]


def check_prices(page, data):
    # Build the independent reference from the actual cards, not the collector.
    ref = page.evaluate("""() => [...document.querySelectorAll('.d3-tariff')].flatMap(card=>
      [...card.querySelectorAll('.d3-tariff__price-comparison__box')].flatMap(box=>
        [...box.querySelectorAll('s,strong')].filter(e=>e.textContent.includes('Kč')).map(e=>[
          card.id,card.querySelector('h3').textContent.trim(),box.querySelector('.d3-text').textContent.trim(),
          e.localName==='s'?'regular':'promotional',e.textContent.trim()])))""")
    nodes = data["nodes"]
    sources = {x["occurrenceId"]: x for x in data["priceSources"]}
    assert len(sources) == 28
    priced = [x for x in data["visible"] if x["prices"]]
    refs = [m for t in priced for m in t["priceRefs"]]
    assert len(priced) == 43 and len(refs) == 79
    assert all(t["context"] and t["headingId"] in nodes for t in priced)
    assert Counter(m["relation"] for m in refs) == {"own": 19, "descendant": 60}
    for t in priced:
        for m in t["priceRefs"]:
            s = sources[m["sourceId"]]
            assert (
                s["amount"] == m["amount"] and s["currency"] == m["currency"] == "CZK"
            )
            assert s["via"] == "textNode" and s["path"].startswith(t["path"])
            assert (s["nodeId"] == t["nodeId"]) == (m["relation"] == "own")
    assert len({m["sourceId"] for m in refs}) == 19
    assert sum(not s["visibility"]["check"] for s in sources.values()) == 9
    offers = [s for s in sources.values() if s["offer"]["boxId"]]
    assert len(offers) == len(ref) == 14
    assert len({s["offer"]["cardId"] for s in offers}) == 4
    assert len({s["offer"]["boxId"] for s in offers}) == 7
    assert len({s["nodeId"] for s in offers}) == 14
    assert len({s["offer"]["headingId"] for s in offers}) == 4
    assert Counter(s["offer"]["role"] for s in offers) == {
        "regular": 7,
        "promotional": 7,
    }
    for s, expected in zip(offers, ref):
        o = s["offer"]
        assert [o["cardDomId"], o["name"], o["label"], o["role"], s["raw"]] == expected
        assert nodes[o["cardId"]]["domId"] == expected[0]
        assert (
            s["areas"]["product"] == o["cardId"]
            and s["areas"]["priceBox"] == o["boxId"]
        )
        assert o["period"] and o["basis"] and nodes[o["headingId"]]["tag"] == "h3"
        assert o["labelId"] in nodes and o["periodId"] in nodes
        assert s["occurrenceId"] in {m["sourceId"] for m in refs}
    # Independent reference, no runtime product matching in AXO.
    group = next(
        v
        for b in data["blocks"]
        if b["kind"] == "JSON-LD"
        and (v := json.loads(b["raw"]))["@type"] == "ProductGroup"
    )
    assert [len(v["offers"]) for v in group["hasVariant"]] == [2, 4, 4, 4]
    expected = [
        (int(o["price"]), o["priceCurrency"])
        for v in group["hasVariant"]
        for o in v["offers"]
    ]
    assert expected == [(int(s["amount"]), s["currency"]) for s in offers]
    assert len({s["offer"]["cardId"] for s in offers if s["amount"] == "399"}) == 2


def check_images(page, data):
    rows = data["images"]
    ref = page.evaluate("""() => ({
      pictures:[...document.querySelectorAll('picture img')].map(img=>({
        current:img.currentSrc,loaded:img.complete&&img.naturalWidth>0,
        variants:[...img.parentElement.querySelectorAll('source,img')].flatMap(e=>
          e.srcset.split(',').map(d=>[e.localName,e.getAttribute('media'),d.trim().split(/\\s+/)[0]]))
      })),
      uses:[...document.querySelectorAll('svg use')].map(e=>e.getAttribute('href')||e.getAttribute('xlink:href')),
      masks:[...document.querySelectorAll('*')].flatMap(el=>{
        const css = getComputedStyle(el, '::before').maskImage;
        // These frozen masks each contain a single serialized inline SVG URL.
        // Parse the quoted token independently, including escaped SVG quotes.
        return css.startsWith('url("') ? [JSON.parse(css.slice(4,-1))] : [];
      }),
      css:[...document.querySelectorAll('*')].flatMap(el=>['::before','::after'].flatMap(pseudo=>{
        const s=getComputedStyle(el,pseudo);
        return s.content==='none'?[]:[...s.backgroundImage.matchAll(/url\\("([^"]+)"\\)/g)].map(m=>m[1]);
      }))
    })""")
    masks = [r for r in rows if r["attribute"] == "mask-image"]
    assert len(masks) == len({r["nodeId"] for r in masks}) == 3
    assert [r["url"] for r in masks] == ref["masks"]
    assert all(
        r["pseudo"] == "::before"
        and r["availability"] == "unknown"
        and not r["selected"]
        for r in masks
    )
    pseudo = [r for r in rows if r["pseudo"] and r["attribute"] == "background-image"]
    assert [r["url"] for r in pseudo] == ref["css"]
    assert all(
        r["pseudo"] == "::before" and r["availability"] == "unknown" for r in pseudo
    )
    if data["snapshot"]["viewport"]["width"] == 1048:
        assert len(pseudo) == 3 and len({r["nodeId"] for r in pseudo}) == 2
        assert {r["descriptor"] for r in pseudo if r["variant"]["imageSet"]} == {
            "1dppx",
            "2dppx",
        }
    else:
        # The mobile layout defines no callback ::before, only the footer.
        assert len(pseudo) == 1 and not pseudo[0]["variant"]["imageSet"]
        assert "o3-footer__bg--bubble" in data["nodes"][pseudo[0]["nodeId"]]["classes"]
    uses = [u for r in rows if r["svg"] for u in r["svg"]["uses"]]
    assert [u["href"] for u in uses] == ref["uses"] and len(uses) == 48
    assert all(u["targetId"] in data["nodes"] and u["target"] == "symbol" for u in uses)
    assert len({u["targetId"] for u in uses}) == 11
    variants = [r for r in rows if r["kind"].endswith("srcset")]
    assert len(variants) == 66
    groups = {}
    for r in variants:
        assert r["pictureId"] and r["nodeId"] and r["sourceNodeId"]
        assert data["nodes"][r["nodeId"]]["tag"] == "img"
        groups.setdefault(r["nodeId"], []).append(r)
    assert len(groups) == len(ref["pictures"]) == 15
    for items, expected in zip(groups.values(), ref["pictures"]):
        assert [
            [data["nodes"][r["sourceNodeId"]]["tag"], r["variant"]["media"], r["src"]]
            for r in items
        ] == expected["variants"]
        for r in items:
            if expected["current"]:
                assert r["matchesCurrentSrc"] == (r["url"] == expected["current"])
            assert (r["availability"] == "loaded") == (
                r["url"] == expected["current"] and expected["loaded"]
            )
    return len(pseudo) + len(masks)


def inspector(page, data):
    # Real packaged UI and analyzer, simulated chrome.scripting bridge only.
    browser = page.context.browser
    context = browser.new_context(offline=True, service_workers="block")
    ui = context.new_page()
    errors = []
    ui.on("pageerror", lambda error: errors.append(error.name))

    def route(rt):
        name = urlsplit(rt.request.url).path[1:]
        if name in {"index.html", "ui.js", "style.css", "analyze.js", "http.js"}:
            return rt.fulfill(path=Path("extension") / name)
        return rt.abort()

    context.route("**/*", route)
    ui.add_init_script(
        "window.chrome={scripting:{executeScript:async()=>[{result:"
        + json.dumps(data)
        + "}]}}"
    )
    ui.goto("https://inspector.invalid/index.html#42")
    ui.wait_for_function("document.querySelectorAll('nav button').length===5")
    for i, total in enumerate([2, 11, 81, 190, 388]):
        ui.locator("nav button").nth(i).click()
        section = ui.locator("section")
        assert section.locator("article").count() == total
        text = section.inner_text()
        if i == 0:
            assert all(
                x["value"].replace("\\xa0", " ") in text.replace("\\xa0", " ")
                for x in data["meta"]
            )
        elif i == 1:
            assert text.count(" CZK") == 14
            assert "697" in text and "67" in text
            section.locator("summary").nth(1).click()
            ui.wait_for_selector("section pre")
            assert len(json.loads(section.locator("pre").inner_text())) == 28
        elif i == 2:
            assert text.count("Přeskočená úroveň") == 1
        elif i == 3:
            assert "190 výskytů · 98" in text and "Bez textu" not in text
        elif i == 4:
            assert text.count("::before") == 6
    assert not errors
    context.close()
    print("Inspector PASS (mock bridge): metadata, blocks, headings, links, images")


def check(page, name, width, dpr, opened, old):
    previous = snapshot(page, PREVIOUS)
    data = snapshot(page)
    assert previous["errors"] == data["errors"] == []
    assert_preserved(previous, data)
    assert len(data["images"]) == len(previous["images"]) + 3
    assert len(data["additionalTexts"]) == 19
    assert data["snapshot"]["viewport"] == {"width": width, "height": 900, "dpr": dpr}
    assert_preserved(old, data)
    extra = check_images(page, data)
    assert len(data["images"]) == len(old["images"]) + extra
    assert len(data["meta"]) == 2 and len(data["blocks"]) == 11
    assert len(data["headings"]) == (27 if name == "html" else 81)
    assert len({x["nodeId"] for x in data["links"]}) == len(old["links"])
    assert len({x["addressId"] for x in data["links"]}) == 98
    assert sum(x["labelSource"] == "title" for x in data["links"]) == 7
    assert all(x["text"] and x["labels"] for x in data["links"])
    assert [
        sum(k in x["areas"] for x in data["links"])
        for k in ["header", "main", "footer", "desktopMenu", "alternateMenu", "faq"]
    ] == [110, 38, 40, 43, 51, 1]
    check_prices(page, data)
    faq = [x for x in data["visible"] if "answer" in x["areas"]]
    assert len(data["answers"]) == 10
    if name != "html":
        assert len(faq) == 67
        assert all(
            x["visibility"]["collapsed"] == (not opened) for x in faq + data["answers"]
        )
        assert all(x["visibility"]["ariaHidden"] == (not opened) for x in faq)
        assert len({x["areas"]["answer"] for x in faq}) == 10
        assert sum(bool(t["prices"]) for t in faq) == 8
        assert all(x["headingId"] and x["question"] for x in data["answers"])
        if not opened:
            assert all(
                x["contentVisibility"]["clip"] == "full" for x in data["answers"]
            )
        if not opened:
            assert all(x["visibility"]["state"] == "collapsed" for x in faq)
        if opened:
            assert not any(x["visibility"]["state"] == "collapsed" for x in faq)
    if name == "dom" and width == 1048 and dpr == 2 and not opened:
        inspector(page, data)
    if name == "dom" and width == 1048 and dpr == 2 and opened:
        page.evaluate("document.body.prepend(document.createElement('aside'))")
        again = snapshot(page)
        pairs = list(zip(data["links"], again["links"], strict=True))
        assert len(pairs) == 190 and all(
            x["path"] != y["path"] and x["nodeId"] == y["nodeId"] for x, y in pairs
        )
        print("Stable handles despite shifted paths", len(pairs))
    print(
        "new",
        counts(data),
        "1.1.0",
        counts(previous),
        "additional",
        len(data["additionalTexts"]),
        "extra hidden",
        len(data["hiddenTexts"]),
        "prices",
        len(data["priceSources"]),
        "collapsed FAQ",
        sum(x["visibility"]["collapsed"] is True for x in faq),
        "selected",
        sum(x["selected"] for x in data["images"]),
        "loaded selected",
        sum(x["selected"] and x["availability"] == "loaded" for x in data["images"]),
        flush=True,
    )


def run(browser, folder, baseline):
    sources, resources = fixtures(folder)
    for name in ["html", "saved", "dom"]:
        for width, dpr in (
            [(1048, 2)] if name != "dom" else [(1048, 2), (1048, 1), (390, 2), (390, 1)]
        ):
            page = open_snapshot(browser, sources[name], resources, width, dpr)
            for opened in [False, True] if name == "dom" else [False]:
                if opened:
                    expand(page)
                old = snapshot(page, BASE)
                print(
                    name,
                    width,
                    dpr,
                    "open" if opened else "closed",
                    "old",
                    counts(old),
                    flush=True,
                )
                assert not old["errors"]
                if name != "html" and (width, dpr) == (1048, 2) and not opened:
                    assert counts(old) == [697, 190, 382]
                    assert sum(bool(t["prices"]) for t in old["visible"]) == 43
                if not baseline:
                    check(page, name, width, dpr, opened, old)
            page.context.close()


if __name__ == "__main__":
    args = argparse.ArgumentParser()
    args.add_argument("folder", type=Path)
    args.add_argument("--baseline", action="store_true")
    opts = args.parse_args()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
        print("Chromium", browser.version)
        run(browser, opts.folder, opts.baseline)
        browser.close()
