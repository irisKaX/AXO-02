"""N12. Compare the archived and current collector on identical offline documents.

Each sample is the in-browser script duration and its UTF-8 JSON wire size.
Times exclude JSON conversion and CDP transfer; noisy timings are diagnostic.
"""
import argparse
import shutil
import statistics
from zipfile import ZipFile

from playwright.sync_api import sync_playwright

import collector


def cards():
    return "".join(
        f'<article class="product-card"><h3>Tarif {n}</h3><p>199 Kč</p>'
        f'<a href="/detail/{n}">Detail</a><img src="/pic/{n}.webp" alt="Tarif"></article>'
        for n in range(1000)
    )


def backgrounds():
    layers = [
        f'url("data:image/png;base64,{letter * 200_000}")' for letter in "ABCDEFGH"
    ]
    return "<div style='background-image:" + ",".join(layers) + "'></div>"


def measure(browser, html, script, runs):
    page = collector.load(browser, html)
    # Keep the large graph in Chromium. Only counts, timings and byte sizes cross CDP.
    normal = collector.script
    collector.script = """(() => {
        const start = performance.now();
        const data = """ + script + """
        const ms = performance.now() - start;
        return {ms, bytes:new TextEncoder().encode(JSON.stringify(data)).length,
            errors:data.errors, headings:data.headings.length, links:data.links.length,
            images:data.images.length, prices:data.priceSources.length};
    })()"""
    try:
        collect = collector.run_in_isolation(page)
        samples = [collect() for _ in range(runs)]
    finally:
        collector.script = normal
        page.close()
    return {
        "ms": round(statistics.median(x["ms"] for x in samples), 1),
        "bytes": statistics.median(x["bytes"] for x in samples),
        "counts": {k: samples[0][k] for k in ("headings", "links", "images", "prices")},
    }


def run(browser, runs):
    with ZipFile("AXO-1.1.0.zip") as archive:
        base = archive.read("collect.js").decode()
    checks = []
    for case, expected in ((cards, 1000), (backgrounds, 8)):
        html = case()
        before = measure(browser, html, base, runs)
        after = measure(browser, html, collector.script, runs)
        print(case.__name__, "1.1.0", before, "current", after, flush=True)
        assert before["counts"] == after["counts"]
        assert after["counts"]["images"] == expected
        if case is cards:
            assert after["counts"]["prices"] == 1000
            checks.append(after["bytes"] < before["bytes"])
        else:
            checks.append(after["bytes"] < before["bytes"] / 3)
    assert all(checks), "N12 size regression"


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--runs", type=int, default=3)
    options = parser.parse_args()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
        print("Chromium", browser.version, "runs", options.runs)
        run(browser, options.runs)
        browser.close()
