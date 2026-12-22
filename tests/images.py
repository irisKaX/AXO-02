"""N10 and N12 image-source coverage in an offline, isolated Chromium world."""

import json
import shutil
from collections import Counter

from playwright.sync_api import sync_playwright

from collector import analyze, load, run_in_isolation


def sources(browser):
    page = load(
        browser,
        """
      <style>
        #layers { mask-image: url('/mask.svg'), url('/second-mask.svg');
          border-image: url('/border.png') 30;
          background: url('/layer.png'), image-set(url('/low.png') 1x, url('/high.png') 2x) }
        #layers::before { content: url('/generated.png') / "Generated" }
        #layers::after { content: ""; -webkit-mask-image: url('/icon.svg') }
        #replacement { content: url('/replacement.png') }
        ul { list-style-image: url('/bullet.png') }
      </style>
      <div id="layers"></div><div id="replacement"></div>
      <ul><li>Label <span>nested</span></li></ul>
      <video poster="/poster.jpg"></video>
      <div data-bg="/lazy.png"></div>
      <div data-bg="url('/lazy-one.png'),url('/lazy-two.png')"></div>
      <object data="/file" type="image/svg+xml"></object>
      <object data="/untyped.webp?rev=3"></object>
      <object data="/doc.pdf" type="application/pdf"></object>
      <picture><source media="(min-width:500px)" type="image/webp"
         srcset="/p.webp 1x, /p2.webp 2x" sizes="40vw">
         <img src="/fallback" alt="lazy" loading="lazy" data-src="/a.jpg"></picture>
      <svg><symbol id="star"></symbol><use href="#star"></use></svg>
      <div data-private data-bg="/private.png"></div>
    """,
    )
    result = run_in_isolation(page)()
    page.close()
    images = result["images"]
    expected = Counter(
        {
            ("mask-image", "/mask.svg", None): 1,
            ("mask-image", "/second-mask.svg", None): 1,
            ("mask-image", "/icon.svg", "::after"): 1,
            ("content", "/generated.png", "::before"): 1,
            ("content", "/replacement.png", None): 1,
            ("border-image-source", "/border.png", None): 1,
            ("list-style-image", "/bullet.png", None): 1,
            ("poster", "/poster.jpg", None): 1,
            ("data-bg", "/lazy.png", None): 1,
            ("data-bg", "/lazy-one.png", None): 1,
            ("data-bg", "/lazy-two.png", None): 1,
            ("data", "/file", None): 1,
            ("data", "/untyped.webp?rev=3", None): 1,
            ("background-image", "/layer.png", None): 1,
            ("background-image", "/low.png", None): 1,
            ("background-image", "/high.png", None): 1,
        }
    )
    observed = Counter(
        (i["attribute"], i["url"].removeprefix("https://fixture.invalid"), i["pseudo"])
        for i in images
        if i["attribute"] in {key[0] for key in expected}
    )
    assert expected == observed, (expected - observed, observed - expected)
    for i in images:
        if i["attribute"] in {key[0] for key in expected}:
            assert i["sourceNodeId"] in result["nodes"]
            assert i["availability"] == "unknown" and not i["selected"]
    assert not any(i["url"].endswith(("/doc.pdf", "/private.png")) for i in images)
    assert sum(bool((i["variant"] or {}).get("imageSet")) for i in images) == 2
    responsive = [i for i in images if i["kind"] == "picture srcset"]
    assert [i["descriptor"] for i in responsive] == ["1x", "2x"]
    assert all(
        i["variant"]["matchesMedia"]
        and i["variant"]["type"] == "image/webp"
        and i["variant"]["sizes"] == "40vw"
        for i in responsive
    )
    assert any(i["kind"] == "data-src" for i in images)
    svg = next(i["svg"] for i in images if i["kind"] == "SVG")
    assert svg["uses"][0]["targetId"] == svg["symbols"][0]["nodeId"]


def shared_values(browser):
    src = "data:image/png;base64," + "A" * 8000
    css = ", ".join([f'url("{src}")'] * 8)
    page = load(
        browser,
        f"""<div style='background-image:{css}'></div>
        <img src="{src}" srcset="{src} 1x, {src} 2x">""",
    )
    data = run_in_isolation(page)()
    page.close()
    # Restoring references must preserve source text and each distinct observation.
    shared = data.get("imageValues", [])

    def read(record, key):
        ref = record.get(key + "Ref")
        return record[key] if ref is None else shared[ref]

    layers = [i for i in data["images"] if i["kind"] == "CSS"]
    assert len(layers) == 8 and len({i["occurrenceId"] for i in layers}) == 8
    assert all(read(i, "url") == read(i, "src") == src for i in data["images"])
    assert all(read(i["variant"], "raw") == css for i in layers)
    assert len({i["addressId"] for i in data["images"]}) == 1
    assert len(json.dumps(data)) < 3 * len(css)
    assert shared.count(src) == 1 and shared.count(css) == 1
    hydrated = analyze(data)["images"]
    assert all(i["url"] == i["src"] == src and i["format"] == "PNG" for i in hydrated)
    assert all(i["variant"]["raw"] == css for i in hydrated if i["kind"] == "CSS")
    assert all(i["declared"] == src for i in hydrated if i["kind"] != "CSS")


def protected_references(browser):
    src = "/mask.svg?pad=" + "X" * 5000 + "&amp;token=PRIVATE_PROBE"
    page = load(browser, f"""<div style="mask-image:url('{src}')"></div>""")
    data = run_in_isolation(page)()
    page.close()
    assert len(data["images"]) == 1
    assert data["redaction"]["applied"]
    assert "PRIVATE_PROBE" not in json.dumps([data, analyze(data)])


def css_strings(browser):
    page = load(
        browser,
        """
      <style>
        span::before { content: "url('/not-an-image')" }
        span { mask-image: url('data:image/svg+xml,<svg width="4"/>') }
        li::marker { content: url('/dot.svg') }
      </style>
      <span></span><ul><li>Label</li></ul>
      <div data-bg='image-set("/sm.png" 1x, "/lg.png" 2x)'></div>""",
    )
    images = run_in_isolation(page)()["images"]
    page.close()
    assert len(images) == 4
    mask = next(i for i in images if i["attribute"] == "mask-image")
    assert mask["url"] == 'data:image/svg+xml,<svg width="4"/>'
    assert any(
        i["pseudo"] == "::marker" and i["url"].endswith("/dot.svg") for i in images
    )
    assert [i["descriptor"] for i in images if i["attribute"] == "data-bg"] == [
        "1x",
        "2x",
    ]


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
        for test in (sources, shared_values, protected_references, css_strings):
            test(browser)
            print("PASS", test.__name__)
        browser.close()
