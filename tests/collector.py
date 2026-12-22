"""Public synthetic fixtures only. Runs the exact packed script in an isolated JS world."""

import json
import shutil
import subprocess
from pathlib import Path

from playwright.sync_api import sync_playwright

script = Path("extension/collect.js").read_text()


def analyze(data):
    proc = subprocess.run(
        [
            "node",
            "--input-type=module",
            "-e",
            """
        import {analyze} from './extension/analyze.js';
        import {readFileSync} from 'node:fs';
        console.log(JSON.stringify(analyze(JSON.parse(readFileSync(0,'utf8')))));
    """,
        ],
        input=json.dumps(data),
        capture_output=True,
        check=True,
        text=True,
    )
    return json.loads(proc.stdout)


def run_in_isolation(page):
    session = page.context.new_cdp_session(page)
    frame = session.send("Page.getFrameTree")["frameTree"]["frame"]["id"]
    world = session.send(
        "Page.createIsolatedWorld", {"frameId": frame, "worldName": "axo-test"}
    )

    def collect():
        response = session.send(
            "Runtime.evaluate",
            {
                "expression": script,
                "contextId": world["executionContextId"],
                "returnByValue": True,
            },
        )
        assert "exceptionDetails" not in response
        result = response["result"]["value"]
        assert result["errors"] == []
        return result

    return collect


def load(browser, html, query=""):
    page = browser.new_page(
        viewport={"width": 800, "height": 500}, offline=True, service_workers="block"
    )
    url = "https://fixture.invalid/" + query

    def route(rt):
        if rt.request.is_navigation_request() and rt.request.url == url:
            return rt.fulfill(
                content_type="text/html; charset=utf-8", body="<!doctype html>" + html
            )
        return rt.abort()

    page.route("**/*", route)
    page.goto(url)
    return page


def privacy(browser):
    page = load(
        browser,
        """
      <title>AXO SAMPLE_TOKEN_A 777123456</title>
      <meta name="description" content="access_token=DESC_TOKEN / +420777123456">
      <script type="application/ld+json">{"@type":"Offer","price":"199","access_token":"JSON_TOKEN",
      "description":"SAMPLE_TOKEN_A","telephone":"+420777123456","url":"https://x.invalid/?token=OTHER_TOKEN"}</script>
      <script type="application/ld+json">{"access_token":"MALFORMED_TOKEN"</script>
      <h1>Test +420777123456</h1>
      <a href="/abc?access_token=SAMPLE_TOKEN_A" title="SAMPLE_TOKEN_A">a</a>
      <a href="/abc?access_token=SAMPLE_TOKEN_B">b</a>
      <a href="/abc?access_token=SAMPLE_TOKEN_A">a2</a>
      <a href="tel:+420777123456">+420777123456</a>
      <a href="mailto:first@example.test">first@example.test</a>
      <a href="mailto:second@example.test">second@example.test</a>
      <a href="/ref#Access_Token=FRAGMENT_TOKEN">fragment</a>
      <a href="/path?%61ccess_token=ENCODED_TOKEN">encoded</a>
      <img src="/p.png?token=IMAGE_TOKEN" alt="tel:+420777123456">
      <div style="background-image:url('/q?access_token=CSS_TOKEN')">token: TEST_TOKEN</div>
      <section itemscope><meta itemprop="access_token" content="MICRO_TOKEN"></section>
      <div hidden>token=HIDDEN_TOKEN</div>
      <p>token: JSON_TOKEN</p>
      <form><textarea>FORM_TOKEN</textarea><input type="hidden" value="FORM_TOKEN">
        <select><option>FORM_TOKEN</option></select></form>
      <a href="/ok" aria-labelledby="xxx"><span data-private id="xxx">PRIVATE_TOKEN</span></a>
      <div data-private><h2>PRIVATE_TOKEN</h2><a href="/PRIVATE_TOKEN">private</a></div>
      <div contenteditable>EDIT_TOKEN</div>
    """,
        "?access_token=DOCUMENT_TOKEN",
    )
    result = run_in_isolation(page)()
    assert result["redaction"]["applied"]
    assert all(x["private"] for x in result["links"][:8])
    assert len(result["links"]) == 9
    d = analyze(result)
    assert d["unique"] == 8
    for data in [result, d]:
        wire = json.dumps(data)
        for word in (
            "_TOKEN",
            "777123456",
            "example.test",
            "PRIVATE_TOKEN",
            "FORM_TOKEN",
            "EDIT_TOKEN",
        ):
            assert word not in wire, word
    assert all(not x.get("target") for x in d["links"][:8])
    assert d["blocks"][0]["offers"][0]["price"] == "199"
    assert d["blocks"][1]["warning"]
    page.close()


def identity(browser):
    html = """<header><div id="role" role="navigation"><a href="/same">X</a>
        <a href="/same">X</a></div></header>
        <main><a href="/same">X</a><a href="/same">X</a>
        <h1>Title</h1><div id="shadow"></div></main>"""
    page = load(browser, html)
    page.evaluate("""() => document.querySelector('#shadow').attachShadow({mode:'open'}).innerHTML=
        '<div><a href="/same">X</a></div>'""")
    collect = run_in_isolation(page)
    one = collect()
    assert len({x["nodeId"] for x in one["links"]}) == 5
    assert len({x["occurrenceId"] for x in one["links"]}) == 5
    assert len({x["addressId"] for x in one["links"]}) == 1
    assert "main" in one["links"][-1]["areas"]
    assert any(v["nodeId"] == one["headings"][0]["nodeId"] for v in one["visible"])
    page.evaluate("""() => {
        document.body.prepend(document.createElement('aside'));
        const box=document.querySelector('#role');
        box.setAttribute('role','main');box.setAttribute('aria-hidden','true');box.inert=true;
        const old=document.querySelector('main a');
        old.replaceWith(old.cloneNode(true));
    }""")
    two = collect()
    assert one["snapshot"]["id"] != two["snapshot"]["id"]
    assert one["snapshot"]["documentId"] == two["snapshot"]["documentId"]
    assert all(x["path"] != y["path"] for x, y in zip(one["links"], two["links"]))
    assert [x["nodeId"] == y["nodeId"] for x, y in zip(one["links"], two["links"])] == [
        True,
        True,
        False,
        True,
        True,
    ]
    assert two["snapshot"]["identity"]["replacement"] == "unknown"
    row = two["links"][0]
    assert "navigation" not in row["areas"] and "main" in row["areas"]
    assert (
        row["visibility"]["inert"]
        and row["visibility"]["ariaHidden"]
        and not row["visibility"]["hidden"]
    )
    page.reload()
    three = run_in_isolation(page)()
    assert three["snapshot"]["documentId"] != one["snapshot"]["documentId"]
    assert three["snapshot"]["identity"]["acrossDocuments"] == "unknown"
    assert not set(one["nodes"]).intersection(three["nodes"])
    page.close()


def markup(browser):
    page = load(
        browser,
        """
        <article itemscope itemtype="https://schema.org/Product" itemref="extra">
          <h2 itemprop="name">Balíček</h2>
          <div itemprop="offers" itemscope itemtype="https://schema.org/Offer">
            <data itemprop="price" value="199.00">199 Kč měsíčně</data>
            <meta itemprop="priceCurrency" content="CZK">
            <a href="/url" itemprop="url">Detail</a>
          </div>
          <div itemprop="offers" itemscope itemtype="https://schema.org/Offer">
            <meta itemprop="price" content="299"><meta itemprop="priceCurrency" content="CZK">
          </div>
        </article>
        <span id="extra" itemprop="description">Podrobnosti</span>
        <a href="/one" aria-labelledby="a b"></a>
        <span id="a">Otevírací</span><span id="b">doba</span>
        <a href="/two" title="Kontakt"></a>
        <a href="/three"><img src="/broken" alt="profil"></a>
        <a href="/four" aria-label="Obchod"></a>
        <div><span>1&nbsp;299&nbsp;Kč</span> <span>199,- Kč</span></div>
        <p>399 Kč a 399 Kč</p>
        <p><span>179</span> Kč</p>
        <div style="display:none"><p>Skrytý údaj 99 Kč</p></div>
    """,
    )
    result = run_in_isolation(page)()
    d = analyze(result)
    first, second, third = d["blocks"][:3]
    assert first["fields"]["description"] == "Podrobnosti"
    assert [e["scopeId"] for e in first["evidence"] if e["property"] == "offers"] == [
        second["scopeId"],
        third["scopeId"],
    ]
    assert second["parentScopeId"] == third["parentScopeId"] == first["scopeId"]
    assert second["fields"]["price"] == "199.00"
    assert (
        second["evidence"][0]["via"] == "value"
        and second["evidence"][0]["text"] == "199 Kč měsíčně"
    )
    assert (
        second["evidence"][2]["via"] == "href"
        and second["evidence"][2]["value"] == "/url"
    )
    assert second["offers"][0]["name"] == "Balíček"
    assert [x["labelSource"] for x in d["links"]] == [
        "textContent",
        "aria-labelledby",
        "title",
        "img.alt",
        "aria-label",
    ]
    assert d["links"][1]["text"] == "Otevírací doba"
    refs = [x for r in d["visible"] for x in r["priceRefs"]]
    assert all(x["sourceId"] for x in refs)
    assert {"1299", "199", "399", "179"} == {x["amount"] for x in refs}
    assert len({x["sourceId"] for x in refs if x["amount"] == "399"}) == 2
    assert any(
        x["amount"] == "99" and x["visibility"]["hidden"] for x in d["priceSources"]
    )
    page.close()


def visibility(browser):
    page = load(
        browser,
        """
      <details><summary>Info</summary><a href="#a">A</a></details>
      <div hidden><a href="#b">B</a></div>
      <div style="height:0;overflow:hidden"><a href="#c">C</a></div>
      <a style="position:absolute;top:2000px" href="#d">D</a>
      <a href="#e" style="clip-path:circle(22%)">E</a>
      <div role="button" aria-expanded="false" aria-controls="panel">test</div>
      <div id="panel"><a href="#f">F</a></div>
      <div style="opacity:0"><a href="#g">G</a></div>
      <style>div.hero::after {content:"";background:image-set(url('/a.png') 1x, url('/b.png') 2x)}</style>
      <div class="hero"></div>
      <picture><source media="(min-width:500px)" type="image/webp" srcset="/p.webp 1x, /p2.webp 2x" sizes="40vw">
      <img src="/fallback" alt="lazy" loading="lazy" data-src="/a.jpg"></picture>
    """,
    )
    data = run_in_isolation(page)()
    states = [x["visibility"]["state"] for x in data["links"]]
    assert states == [
        "collapsed",
        "hidden",
        "clipped",
        "offscreen",
        "unknown",
        "collapsed",
        "hidden",
    ], states
    items = [x for x in data["images"] if x["pseudo"] == "::after"]
    assert len(items) == 2 and all(x["variant"]["imageSet"] for x in items)
    variants = [x for x in data["images"] if x["kind"] == "picture srcset"]
    assert len(variants) == 2 and variants[0]["variant"]["sizes"] == "40vw"
    assert all(
        v["variant"]["matchesMedia"] and v["variant"]["type"] == "image/webp"
        for v in variants
    )
    assert any(
        x["kind"] == "data-src" and x["availability"] == "unknown"
        for x in data["images"]
    )
    assert not any(x["availability"] == "loaded" for x in data["images"])
    page.close()


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
        for test in (privacy, identity, markup, visibility):
            test(browser)
            print("PASS", test.__name__)
        browser.close()
