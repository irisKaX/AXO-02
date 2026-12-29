"""Compare the two published test inputs locally. Time collection only, then check every join."""
import json
import shutil
from statistics import median
from zipfile import ZipFile

from collector import load, sync_playwright


def fixtures():
    table = "<table><tr><th>A<th>B<th>C<th>D</tr>" + "".join(
        f"<tr><th>r{i}</th><td>{i+10} Kč</td><td>{i+11} Kč</td><td>x</td></tr>"
        for i in range(900)
    ) + "</table>"
    yield "table", table, [
        [f"r{i} · {col}", "", "unknown", str(i+add)]
        for i in range(900) for col, add in [("B", 10), ("C", 11)]
    ]
    cards = "".join(
        f'<div class="product-card"><h3>Tarif {i}</h3><div class="price-box">'
        '<s>599 Kč</s><strong>299 Kč</strong></div></div>' for i in range(1000)
    )
    yield "cards", cards, [
        [f"Tarif {i}", f"Tarif {i}", role, value]
        for i in range(1000) for role, value in [("regular", "599"), ("promotional", "299")]
    ]


def sample(page, script):
    return page.evaluate("""() => {
      const t = performance.now();
      const d = """ + script + """
      const elapsed = performance.now() - t;
      const refs = new Set([...d.visible, ...d.hiddenTexts, ...d.additionalTexts]
        .flatMap(row => row.priceRefs.map(r => r.sourceId)));
      const valid = d.priceSources.every(p => refs.has(p.occurrenceId) && d.nodes[p.nodeId] &&
        (p.table ? d.nodes[p.table.rowId] && d.nodes[p.table.columnId] :
          d.nodes[p.offer.cardId] && d.nodes[p.offer.headingId] && d.nodes[p.offer.boxId]));
      return [elapsed, d.errors, !!valid, d.priceSources.map(p =>
        [p.context, p.offer.name, p.offer.role, p.amount])];
    }""")


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("NEOVĚŘENO: Python -O")
    scripts = {}
    for version in ("1.1.2", "1.1.3"):
        with ZipFile(f"AXO-{version}.zip") as z:
            assert json.loads(z.read("manifest.json"))["version"] == version
            scripts[version] = z.read("collect.js").decode()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
        for label, html, expected in fixtures():
            page = load(browser, html)
            times = {v: [] for v in scripts}
            for run in range(4):
                for v in (reversed(scripts) if run % 2 else scripts):
                    ms, errors, valid, rows = sample(page, scripts[v])
                    assert not errors and valid and rows == expected, (label, v, run, errors)
                    if run:
                        times[v].append(round(ms, 1))
            for v, values in times.items():
                print(label, v, "verified", len(expected), values, "median", median(values), flush=True)
            page.context.close()
        browser.close()
