"""Price provenance regressions in Chromium's isolated world, using the shipped bundle."""

import json
import shutil
import unittest

from collector import load, run_in_isolation, sync_playwright


class Prices(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        pw = sync_playwright().start()
        cls.addClassCleanup(pw.stop)
        cls.browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
        cls.addClassCleanup(cls.browser.close)

    def scan(self, html):
        page = load(self.browser, html)
        self.addCleanup(page.context.close)
        return run_in_isolation(page)()

    def test_n4_hidden_price_is_not_a_visible_parent_price(self):
        for style in ["opacity:0", "visibility:hidden", "display:none"]:
            with self.subTest(style=style):
                data = self.scan(
                    f'<div><h3>UNITY</h3><div style="{style}"><p>Odměna 600 Kč</p></div></div>'
                )
                prices = data["priceSources"]
                self.assertEqual(len(prices), 1)
                self.assertEqual(prices[0]["visibility"]["state"], "hidden")
                self.assertEqual(prices[0]["via"], "textNode")
                for row in data["visible"]:
                    if "600" in row["value"]:
                        self.assertTrue(row["containsHidden"])
                        self.assertEqual(
                            row["priceRefs"][0]["sourceId"], prices[0]["occurrenceId"]
                        )
                        self.assertEqual(row["priceRefs"][0]["relation"], "descendant")

    def test_n5_sibling_headings(self):
        d = self.scan(
            "<section><h3>Komfort</h3><p>199 Kč</p><h3>Maximum</h3><p>799 Kč</p></section>"
        )
        self.assertEqual(
            [x["context"] for x in d["priceSources"]], ["Komfort", "Maximum"]
        )
        combined = next(row for row in d["visible"] if len(row["priceRefs"]) == 2)
        self.assertIsNone(combined["headingId"])

    def test_n5_product_cards(self):
        for tag, css in [
            ("div", "tile"),
            ("li", "plan"),
            ("div", "ProductCard"),
            ("div", "layout-item"),
        ]:
            with self.subTest(css=css):
                cards = "".join(
                    f'<{tag} class="{css}"><h3>{name}</h3><p>{price} Kč</p></{tag}>'
                    for name, price in [("Komfort", 199), ("Maximum", 799)]
                )
                d = self.scan("<article><h2>Tarify</h2>" + cards + "</article>")
                offers = [x["offer"] for x in d["priceSources"]]
                self.assertEqual([o["name"] for o in offers], ["Komfort", "Maximum"])
                self.assertEqual(len({o["cardId"] for o in offers}), 2)
                for offer in offers:
                    self.assertIn(css, d["nodes"][offer["cardId"]]["classes"])

    def test_n5_uncertain_card(self):
        data = self.scan("<article><h3>A</h3><h3>B</h3><p>199 Kč</p></article>")
        source = data["priceSources"][0]
        self.assertEqual(source["context"], "")
        self.assertIsNone(source["offer"]["headingId"])
        self.assertEqual(source["contextStatus"], "unknown")

    def test_n5_table(self):
        d = self.scan("""
        <table><thead><tr><th>Oneplay</th><th scope="col" id="a">Komfort</th>
          <th scope="col" id="b">Maximum</th></tr></thead>
          <tbody><tr><th scope="row" id="monthly">Měsíčně</th>
            <td headers="monthly a">199 Kč</td><td><span>799 Kč</span></td></tr>
          <tr><th scope="row">Spolu</th><td colspan="2">149 Kč</td></tr></tbody>
        </table>""")
        first, second, both = d["priceSources"]
        for source, column in [(first, "Komfort"), (second, "Maximum")]:
            evidence = source["table"]
            self.assertEqual(evidence["row"], "Měsíčně")
            self.assertEqual(evidence["column"], column)
            self.assertIn(evidence["rowId"], d["nodes"])
            self.assertIn(evidence["columnId"], d["nodes"])
            self.assertIn(column, source["context"])
        self.assertEqual(both["table"]["row"], "Spolu")
        self.assertEqual(both["table"]["column"], "")
        self.assertEqual(both["contextStatus"], "unknown")

    def test_n7_full_text(self):
        terms = "Podmínky " + "x" * 904
        cells = [f"Smart Box {i}" for i in range(8)]
        d = self.scan(
            f"<p>{terms}</p><table><tr>"
            + "".join(f"<td>{x}</td>" for x in cells)
            + "</tr></table><button>Objednat</button>"
            + '<div>Před<input value="NEUKLADAT">Po</div>'
        )
        self.assertNotIn("NEUKLADAT", json.dumps(d))
        texts = [x["value"] for x in d["visible"] + d.get("additionalTexts", [])]
        for value in [terms, *cells, "Objednat", "Před", "Po"]:
            with self.subTest(text=value[:15]):
                self.assertIn(value, texts)

    def test_n8_values(self):
        cases = [
            ("Tarif O2 199 Kč", "199 Kč", "199", "CZK"),
            ("Galaxy S24 999 Kč", "999 Kč", "999", "CZK"),
            ("-100 Kč", "-100 Kč", "-100", "CZK"),
            ("−25,50 Kč", "−25,50 Kč", "-25.50", "CZK"),
            ("€199", "€199", "199", "EUR"),
            ("Kč 199", "Kč 199", "199", "CZK"),
            ("199 korun", "199 korun", "199", "CZK"),
            ("1\u202f999,90 Kč", "1\u202f999,90 Kč", "1999.90", "CZK"),
        ]
        for text, raw, amount, unit in cases:
            with self.subTest(text=text):
                prices = self.scan(f"<p>{text}</p>")["priceSources"]
                self.assertEqual(
                    [(x["raw"], x["amount"], x["currency"]) for x in prices],
                    [(raw, amount, unit)],
                )
                self.assertEqual(prices[0]["offset"], text.index(raw))

    def test_n8_range(self):
        source = self.scan("<p>199–299 Kč</p>")["priceSources"][0]
        self.assertEqual(source["raw"], "199–299 Kč")
        self.assertEqual((source["amount"], source["endAmount"]), ("199", "299"))
        self.assertEqual(source["kind"], "range")

    def test_n8_savings(self):
        prices = self.scan(
            '<div class="price-box"><s>499 Kč</s><strong>399 Kč</strong>'
            "<strong>Ušetříte 100 Kč</strong></div>"
        )["priceSources"]
        self.assertEqual(
            [x["offer"]["role"] for x in prices], ["regular", "promotional", "savings"]
        )

    def test_n8_savings_split(self):
        prices = self.scan(
            '<div class="price-box"><s>499 Kč</s><strong>399 Kč</strong>'
            "<p>Ušetříte <strong>100 Kč</strong></p></div>"
        )["priceSources"]
        self.assertEqual(prices[-1]["offer"]["role"], "savings")

    def test_n2_no_derived_credential_price_or_script_text(self):
        d = self.scan("""
        <section>
          <p>Heslo: 9876 Kč</p>
          <p>password: abc, 9234 Kč</p>
          <p>Skutečná cena 250 Kč</p>
          <script type="text/plain" style="display:block">SYNTH_SCRIPT 9999 Kč</script>
        </section>""")
        self.assertEqual([x["amount"] for x in d["priceSources"]], ["250"])
        for secret in ["9876", "9234", "SYNTH_SCRIPT", "9999"]:
            self.assertNotIn(secret, json.dumps(d))

    def test_n8_repeated_amount(self):
        d = self.scan("<p><span>399 Kč</span> běžně, 399 Kč akčně</p>")
        sources = {x["occurrenceId"]: x for x in d["priceSources"]}
        row = next(x for x in d["visible"] if len(x["prices"]) == 2)
        refs = row["priceRefs"]
        self.assertEqual([r["relation"] for r in refs], ["descendant", "own"])
        self.assertEqual(
            [d["nodes"][sources[r["sourceId"]]["nodeId"]]["tag"] for r in refs],
            ["span", "p"],
        )


if __name__ == "__main__":
    unittest.main()
