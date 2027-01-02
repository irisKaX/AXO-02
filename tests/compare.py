"""Compare two packed versions on the same local DOM. Time collection only, then check every join.

python tests/compare.py [old new]   default: the last package kept here and the current build
"""
import json
import shutil
import sys
from pathlib import Path
from statistics import median, quantiles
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


    ranges = "<p>" + "".join(f"od {i+1} do {i+3001} Kč, " for i in range(2000)) + "</p>"
    yield "2000 ranges in one paragraph", ranges, [["", "", "unknown", str(i+1)] for i in range(2000)]
    split = "<p>" + "".join(f"od <b>{i+1}</b> do <b>{i+3001}</b> Kč, " for i in range(500)) + "</p>"
    yield "500 ranges split by markup", split, [["", "", "unknown", str(i+1)] for i in range(500)]


def sample(page, script):
    return page.evaluate("""() => {
      const t = performance.now();
      const d = """ + script + """
      const elapsed = performance.now() - t;
      const refs = new Set([...d.visible, ...d.hiddenTexts, ...d.additionalTexts]
        .flatMap(row => row.priceRefs.map(r => r.sourceId)));
      const valid = d.priceSources.every(p => refs.has(p.occurrenceId) && d.nodes[p.nodeId] &&
        (p.kind === 'range' ? p.endAmount - p.amount === 3000 : p.table ? d.nodes[p.table.rowId] && d.nodes[p.table.columnId] :
          d.nodes[p.offer.cardId] && d.nodes[p.offer.headingId] && d.nodes[p.offer.boxId]));
      return [elapsed, d.errors, !!valid, d.priceSources.map(p =>
        [p.context, p.offer.name, p.offer.role, p.amount])];
    }""")


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("NEOVĚŘENO: Python -O")
    scripts = {}
    for version in sys.argv[1:] or ("1.1.7", "1.1.9"):
        if not Path(f"AXO-{version}.zip").exists():
            scripts[version] = Path("extension/collect.js").read_text()
            assert f'version: "{version}"' in scripts[version]
            continue
        with ZipFile(f"AXO-{version}.zip") as z:
            assert json.loads(z.read("manifest.json"))["version"] == version
            scripts[version] = z.read("collect.js").decode()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
        for label, html, expected in fixtures():
            page = load(browser, html)
            times = {v: [] for v in scripts}
            for run in range(21):
                for v in (reversed(scripts) if run % 2 else scripts):
                    ms, errors, valid, rows = sample(page, scripts[v])
                    assert not errors and valid and rows == expected, (label, v, run, errors)
                    if run:
                        times[v].append(round(ms, 1))
            for v, values in times.items():
                q = quantiles(values, n=4)
                print(f"{label} | {v} | verified {len(expected)} | median {median(values):.1f} ms"
                      f" | p95 {quantiles(values, n=20, method='inclusive')[18]:.1f} | IQR {q[0]:.1f}-{q[2]:.1f} | min {min(values)} max {max(values)}", flush=True)
            page.context.close()
        browser.close()
