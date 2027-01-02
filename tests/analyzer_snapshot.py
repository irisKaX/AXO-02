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

# Independent source oracle from PR #5, comment 7959313642. The first
# two rows are user-confirmed. The remaining rows come from the supplied HTML.
CAMPAIGN = {
    "Komfort": ((399, 199), None),
    "Extra Zábava": ((599, 399), (549, 349)),
    "Extra Sport": ((799, 599), (699, 499)),
    "Maximum": ((999, 799), (899, 699)),
}


def normalized(data):
    if isinstance(data, str):
        return " ".join(data.split())
    if isinstance(data, list):
        return [normalized(item) for item in data]
    if isinstance(data, dict):
        return {key: normalized(item) for key, item in data.items()}
    return data


def read_campaign(page, html):
    """Read static markup independently of both Collector and Analyzer."""
    page.set_content(html, wait_until="domcontentloaded")

    def one(root, selector):
        texts = root.locator(selector).all_text_contents()
        assert len(texts) == 1, "Missing or duplicated campaign element"
        return normalized(texts[0])

    descriptions = page.locator('head meta[name="description"]')
    assert descriptions.count() == 1
    description = normalized(descriptions.get_attribute("content"))
    assert "1. do 27. 12. 2026" in description
    metadata = one(page, "head title"), description, one(page, "h1")

    groups = []
    for raw in page.locator('script[type="application/ld+json"]').all_text_contents():
        declaration = json.loads(raw)
        if isinstance(declaration, dict) and declaration.get("@type") == "ProductGroup":
            groups.append(normalized(declaration))
    assert len(groups) == 1

    cards = {}
    for card in page.locator(".d3-tariff").all():
        name = one(card, "h3.d3-tariff__title")
        assert name not in cards
        prices = card.locator(".d3-tariff__price-container")
        assert prices.count() == 1
        period = one(prices, ".d3-tariff__price-comparison__legal")
        assert period == "na první měsíc"
        boxes = {}
        for box in prices.locator(".d3-tariff__price-comparison__box").all():
            old = ":scope > s.d3-tariff__price-comparison__box__old-price"
            promo = old + " + strong"
            label = one(box, promo + " + .d3-text")
            assert label not in boxes
            boxes[label] = (one(box, old), one(box, promo))
        cards[name] = boxes
    return metadata, groups[0], cards


def verify_campaign(browser, sources, source=None):
    # Never load the campaign URL, execute its scripts or persist its DOM.
    context = browser.new_context(
        offline=True, java_script_enabled=False, service_workers="block"
    )
    try:
        context.route("**/*", lambda route: route.abort())
        page = context.new_page()
        original = read_campaign(page, sources["html"])
        assert read_campaign(page, sources["dom"]) == original, (
            "Archive campaigns differ"
        )
        if source is not None:
            assert read_campaign(page, source.read_text()) == original, (
                "Supplied campaign differs"
            )
    finally:
        context.close()

    _, group, cards = original
    variants = {v["name"]: v["offers"] for v in group["hasVariant"]}
    assert len(group["hasVariant"]) == len(variants) == len(cards) == len(CAMPAIGN)
    declarations = [offer for offers in variants.values() for offer in offers]
    assert len(declarations) == 14 and all(o["@type"] == "Offer" for o in declarations)
    assert sum("validThrough" in o for o in declarations) == 7
    for name, (standalone, spolu) in CAMPAIGN.items():
        boxes = cards[name + " + HBO Max"]
        offers = variants[f"Oneplay tarif {name} s HBO Max"]
        assert len(boxes) == 2
        assert len(offers) == (4 if spolu else 2)
        # Verify the hand-labelled source rows, without using the Analyzer's
        # matching vocabulary or relying on the order in either document.
        observed = {
            o["name"].split(" – ")[-1]: (
                o["price"],
                o["priceCurrency"],
                o.get("validThrough"),
            )
            for o in offers
        }
        expected = {}
        for label, pair in [("samostatně", standalone), ("v O₂ Spolu", spolu)]:
            if not pair:
                assert boxes[label] == ("", "Výhodněji")
                continue
            regular, promo = pair
            assert boxes[label] == (f"{regular} Kč", f"{promo} Kč")
            bundle = label == "v O₂ Spolu"
            title = "cena v rámci balíčku O2 Spolu" if bundle else "běžná cena"
            expected[title] = (str(regular), "CZK", None)
            mode = "O2 Spolu " if bundle else ""
            title = f"akční cena HBO Max za 0 Kč na první měsíc (sleva z běžné ceny {mode}{regular} Kč)"
            expected[title] = (str(promo), "CZK", "2026-04-30")
        assert observed == expected, (
            "Unexpected campaign offer, amount, currency or expiry"
        )
    print(
        "Archive campaign PASS: 4 cards, 7 priced boxes, 14 prices, 7 expiries",
        flush=True,
    )


def check(page, name, measure=False):
    data = collector.run_in_isolation(page)()
    assert data["version"] == json.loads(Path("package.json").read_text())["version"]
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
        verify_campaign(browser, sources, getattr(options, "source", None))
        for width, dpr in [(1048, 2), (390, 1)]:
            if options.source:
                page = hbo.open_snapshot(
                    browser, options.source.read_text(), assets, width, dpr
                )
                check(page, "HBO-source")
                page.context.close()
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
    parser.add_argument(
        "--source",
        type=Path,
        help="Additional local campaign HTML to compare with --archive",
    )
    parser.add_argument("--measure", action="store_true")
    options = parser.parse_args()
    if options.source and not options.archive:
        parser.error("--source requires --archive")
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
        try:
            print("Chromium", browser.version, flush=True)
            run(browser, options)
        finally:
            browser.close()
