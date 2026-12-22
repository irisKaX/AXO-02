"""Exercise the shipped Collector and the new local core. No persisted snapshots."""

import argparse
import json
import shutil
import subprocess
from pathlib import Path

import benchmark
import hbo
from playwright.sync_api import sync_playwright

import collector


def check(page, name, measure=False):
    data = collector.run_in_isolation(page)()
    assert data["version"] == "1.1.2"
    assert not data["errors"]
    args = ["node", "--expose-gc", "tests/analyzer/check-snapshot.mjs", name]
    if measure:
        args.append("--measure")
    subprocess.run(args, input=json.dumps(data), text=True, check=True)
    return data


def synthetic(browser, name, html, measure=False):
    page = browser.new_page(offline=True, service_workers="block")
    url = "https://www.o2.cz/osobni/test"
    # Serve our local ES modules to an offline, synthetic origin only.
    scripts = {
        f"https://www.o2.cz/{path}": path.read_text()
        for path in Path("src/analyzer").glob("*.js")
    }
    scripts["https://www.o2.cz/worker.js"] = """
        import {analyze} from "./src/analyzer/index.js";
        self.onmessage = ({data}) => {
            const start = performance.now();
            const report = analyze(data);
            self.postMessage({report, core: performance.now() - start});
        };
    """

    def route(rt):
        if rt.request.url == url:
            rt.fulfill(
                content_type="text/html; charset=utf-8", body="<!doctype html>" + html
            )
        elif rt.request.url in scripts:
            rt.fulfill(
                content_type="text/javascript; charset=utf-8",
                body=scripts[rt.request.url],
            )
        else:
            rt.abort()

    page.context.route("**/*", route)
    page.goto(url)
    data = check(page, name, measure)
    if name in {"table-3", "table-800"}:
        timings = page.evaluate(
            Path("tests/analyzer/worker.js").read_text(), [data, measure]
        )
        print(name, "Chromium worker PASS", timings, flush=True)
    page.context.close()


def table(n):
    rows = (
        f"<tr><th>Plan {i}</th><td>{i + 1} Kč</td><td>Bez akce</td></tr>"
        for i in range(n)
    )
    # Reverse all declarations and change only the price in the last row.
    graph = [
        {
            "@type": "Product",
            "name": f"Plan {i}",
            "offers": {
                "@type": "Offer",
                "price": i + 1 + (i == n - 1),
                "priceCurrency": "CZK",
            },
        }
        for i in reversed(range(n))
    ]
    declarations = json.dumps({"@context": "https://schema.org", "@graph": graph})
    return (
        f'<script type="application/ld+json">{declarations}</script>'
        "<table><tr><th>Plan</th><th>Cena</th><th>Info</th></tr>"
        + "".join(rows)
        + "</table>"
    )


def run(browser, options):
    synthetic(
        browser, "synthetic", Path("tests/site.html").read_text().split(">", 1)[1]
    )
    synthetic(browser, "table-3", table(3))
    if options.archive:
        sources, assets = hbo.fixtures(options.archive)
        for width, dpr in [(1048, 2), (390, 1)]:
            p = hbo.open_snapshot(browser, sources["dom"], assets, width, dpr)
            check(p, "HBO-closed", options.measure and width == 1048)
            hbo.expand(p)
            check(p, "HBO-open")
            p.context.close()
    if options.measure:
        synthetic(browser, "cards", benchmark.cards(), True)
        synthetic(browser, "large-images", benchmark.backgrounds(), True)
        for count in (200, 800):
            synthetic(browser, f"table-{count}", table(count), True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--archive", type=Path)
    parser.add_argument("--measure", action="store_true")
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
        try:
            print("Chromium", browser.version, flush=True)
            run(browser, parser.parse_args())
        finally:
            browser.close()
