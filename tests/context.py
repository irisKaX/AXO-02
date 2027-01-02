"""1.1.1 re-review: DOM label/value pairs, visible omissions, product names, tables."""

import json
import shutil
import unittest

import collector
from collector import analyze, load, run_in_isolation, sync_playwright

MARK = "⟦AXO-skryto⟧"


class Context(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        pw = sync_playwright().start()
        cls.addClassCleanup(pw.stop)
        cls.browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
        cls.addClassCleanup(cls.browser.close)

    def scan(self, html):
        page = load(self.browser, html)
        self.addCleanup(page.context.close)
        data = run_in_isolation(page)()
        self.assertEqual(data["errors"], [])
        return data

    @staticmethod
    def texts(data):
        return [
            row["value"]
            for group in ("visible", "hiddenTexts", "additionalTexts")
            for row in data[group]
        ]

    def test_n2_pairs(self):
        # Plain words: the test must not pass thanks to opaque-value detection.
        for html in [
            "<table><tr><td>Heslo:</td><td>modrypes</td></tr></table>",
            "<table><tr><th>Heslo</th><td><b>modrypes</b></td></tr></table>",
            "<table><tr><td>Uživatelské heslo</td><td>modrypes</td></tr></table>",
            "<table><tr><th>Jméno</th><th>Heslo</th></tr><tr><td>Jan</td><td>modrypes</td></tr></table>",
            "<table><tr><td>access_token</td><td>modrypes</td></tr></table>",
            "<dl><dt>Heslo</dt><dd>modrypes</dd></dl>",
            "<dl><dt>Heslo:</dt><dd>modrypes</dd><dd>modrypes</dd></dl>",
            "<dl><div><dt>Heslo</dt><dd>modrypes</dd></div></dl>",
            "<div><div>Heslo:</div><div>modrypes</div></div>",
            "<div><label>Heslo</label><div>modrypes</div></div>",
            "<div role=row><span role=cell>Heslo</span><span role=cell>modrypes</span></div>",
            "<p>Heslo: <a href=/modrypes>modrypes</a></p>",
            "<table><tr><td>PIN</td><td>48213</td></tr></table>",
        ]:
            with self.subTest(html=html):
                data = self.scan("<main>" + html + "<p>Komfort 199 Kč</p></main>")
                for result in (data, analyze(data)):
                    wire = json.dumps(result, ensure_ascii=False)
                    self.assertNotIn("modrypes", wire)
                    self.assertNotIn("48213", wire)
                    self.assertIn("Komfort", wire)
                self.assertTrue(data["redaction"]["applied"])
                self.assertGreater(data["redaction"]["omitted"], 0)
                self.assertTrue(any(MARK in t for t in self.texts(data)))
                self.assertEqual([p["amount"] for p in data["priceSources"]], ["199"])

    def test_n3_pairs_keep_public_values(self):
        for html, kept in [
            ("<table><tr><td>Kód</td><td>Komfort</td></tr></table>", "Komfort"),
            ("<table><tr><td>Code</td><td>Komfort</td></tr></table>", "Komfort"),
            ("<table><tr><td>Tokeny</td><td>10 Kč</td></tr></table>", "10 Kč"),
            ("<h3>Heslo:</h3><p>Obnovte ho v aplikaci O2.</p>", "Obnovte ho"),
            ("<dl><dt>Telefon</dt><dd>Samsung</dd></dl>", "Samsung"),
        ]:
            with self.subTest(html=html):
                data = self.scan(html)
                self.assertTrue(any(kept in t for t in self.texts(data)))
                self.assertFalse(data["redaction"]["applied"])

    def test_n2_split_contacts(self):
        for html in [
            "<p><span>777</span> <span>123</span> <span>456</span></p>",
            "<p>Volejte <b>777</b><i>123</i><b>456</b> ihned</p>",
            "<p><a href=/k>777 <span>123</span></a> <span>456</span></p>",
            "<p><span>+420 777</span><br><span>123 456</span></p>",
            "<p><span>jan</span>@<span>example.cz</span></p>",
            "<div>Volejte <output>777 123 456</output></div>",
        ]:
            with self.subTest(html=html):
                data = self.scan(html + "<p>Komfort <b>199</b> Kč</p>")
                values = self.texts(data) + [x["text"] for x in data["links"]]
                for part in ["777", "123", "456", "jan", "example"]:
                    self.assertFalse(any(part in v for v in values), part)
                self.assertTrue(any("Komfort" in v for v in values))
        self.assertEqual(
            len(
                self.scan("<p><b>499 Kč</b> <b>599 Kč</b> <b>699 Kč</b></p>")[
                    "priceSources"
                ]
            ),
            3,
        )

    def test_n3_links_are_not_dropped(self):
        for html, count in [
            ("<p>E-mail: <a href=/kontakt>Napište nám</a></p>", 1),
            ("<p>E-mail: <a href=mailto:info@o2.cz>info@o2.cz</a></p>", 1),
            ("<p>Mobile: <a href=/tarify>Tarify</a> <a href=/b>B</a></p>", 2),
            ("<p>Phone: <a href=/s>Samsung <img src=/s.jpg alt=S></a></p>", 1),
            (
                (
                    "<div itemscope itemtype=https://schema.org/Store><b itemprop=name>O2</b>"
                    "<a itemprop=telephone href=tel:+420800020202>800 02 02 02</a>"
                    "<span itemprop=email><a href=mailto:a@o2.cz>a@o2.cz</a></span></div>"
                ),
                2,
            ),
        ]:
            with self.subTest(html=html):
                data = self.scan(html)
                self.assertEqual(len(data["links"]), count)
                self.assertEqual(data["images"] != [], "<img" in html)
                wire = json.dumps(data, ensure_ascii=False)
                self.assertNotIn("@o2.cz", wire)
                self.assertNotIn("800020202", wire)
                self.assertNotIn("800 02 02 02", wire)
                if "tel:" in html or "mailto:" in html:
                    self.assertTrue(data["redaction"]["applied"])
                    self.assertTrue(all(MARK in x["text"] for x in data["links"]))
        data = self.scan("<p>Code: <strong>199 Kč</strong></p>")
        self.assertEqual([p["amount"] for p in data["priceSources"]], ["199"])

    def test_n3_price_beside_a_secret(self):
        data = self.scan(
            "<section><h3>Komfort</h3><p>E-mail: info@o2.cz. Tarif za 199 Kč</p></section>"
        )
        self.assertEqual([p["amount"] for p in data["priceSources"]], ["199"])

    def test_r1_product_name(self):
        for body, name in [
            ("<h3>Komfort</h3><p>popis</p><h4>Cena</h4><p>199 Kč</p>", "Komfort"),
            ("<h3>Komfort</h3><h4>Cena</h4><p>199 Kč</p>", "Komfort"),
            (
                "<h3>Komfort</h3><h4>Obsah</h4><p>TV</p><h4>Cena</h4><p>199 Kč</p>",
                "Komfort",
            ),
            (
                "<h3>Komfort</h3><section><h4>Cena měsíčně</h4><p>199 Kč</p></section>",
                "Komfort",
            ),
            (
                "<h3>Komfort</h3><div><h4>Co získáte</h4></div><div><p>199 Kč</p></div>",
                "Komfort",
            ),
            ("<h3>Komfort</h3><h4>199 Kč</h4>", "Komfort"),
            ("<h4>Cena</h4><p>199 Kč</p>", ""),
            ("<h2>Komfort</h2><h3>Zábava</h3><p>199 Kč</p>", ""),
        ]:
            for css in ["product-card", "tile", "d3-tariff"]:
                with self.subTest(body=body, css=css):
                    source = self.scan(f'<div class="{css}">{body}</div>')[
                        "priceSources"
                    ][0]
                    self.assertEqual(source["offer"]["name"], name)
                    self.assertEqual(source["context"], name)
                    status = "known" if name else "unknown"
                    self.assertEqual(source["contextStatus"], status)
                    self.assertEqual(source["offer"]["nameStatus"], status)

    def test_r1_several_products_in_a_card(self):
        data = self.scan(
            "<div class=card><h2>Tarify</h2><h3>Komfort</h3><h4>Cena</h4><p>199 Kč</p>"
            "<h3>Maximum</h3><h4>Cena</h4><p>799 Kč</p></div>"
        )
        self.assertEqual(
            [p["context"] for p in data["priceSources"]], ["Komfort", "Maximum"]
        )

    def test_r1_question_is_context_not_a_product(self):
        for html in [
            "<div class=d3-faq__question><h3>Kolik stojí Oneplay?</h3><p>199 Kč</p></div>",
            "<details><summary>Kolik stojí Oneplay?</summary><p>199 Kč</p></details>",
            "<section><h2>Kolik stojí Oneplay?</h2><p>199 Kč</p></section>",
            "<article><details><summary>Kolik stojí Oneplay?</summary><p>199 Kč</p></details></article>",
        ]:
            with self.subTest(html=html):
                source = self.scan(html)["priceSources"][0]
                self.assertEqual(source["context"], "Kolik stojí Oneplay?")
                self.assertEqual(source["contextStatus"], "known")
                self.assertEqual(source["offer"]["name"], "")
                self.assertEqual(source["offer"]["nameStatus"], "unknown")

    def test_n8_savings_roles(self):
        for html in [
            "<span>Ušetříte</span> <strong>100 Kč</strong>",
            "<div>Ušetříte až</div><div><strong>100 Kč</strong></div>",
            "<strong>100 Kč</strong> <span>úspora</span>",
            "<p>Sleva 100 Kč</p>",
        ]:
            with self.subTest(html=html):
                prices = self.scan(
                    '<div class="price-box"><s>499 Kč</s><strong>399 Kč</strong>'
                    + html
                    + "</div>"
                )["priceSources"]
                self.assertEqual(
                    sorted((p["amount"], p["offer"]["role"]) for p in prices),
                    [("100", "savings"), ("399", "promotional"), ("499", "regular")],
                )

    def test_r2_large_inputs_scale(self):
        def table(n):
            return "<table><tr><th>A<th>B<th>C<th>D</tr>" + "".join(
                f"<tr><th>r{i}</th><td>{i + 10} Kč</td><td>{i + 11} Kč</td><td>x</td></tr>"
                for i in range(n)
            )

        def rows(n):
            return "<section><h2>A</h2><h2>B</h2>" + "".join(
                f"<div><b>x</b> <i>{i + 10} Kč</i></div>" for i in range(n)
            )

        for build in (table, rows):
            with self.subTest(build=build.__name__):
                times = []
                for n in (200, 800):
                    page = load(self.browser, build(n))
                    scan = run_in_isolation(page)
                    times.append(min(self.measure(page) for _ in range(3)))
                    data = scan()
                    page.context.close()
                    self.assertEqual(
                        data["priceSources"][-1]["contextStatus"],
                        "known" if build is table else "unknown",
                    )
                # Four times the rows: linear is 4, quadratic 16. Leave noise room.
                self.assertLess(times[1] / times[0], 9, times)

    @staticmethod
    def measure(page):
        return page.evaluate(
            "()=>{const t=performance.now(); const d="
            + collector.script.strip().rstrip(";")
            + "; return performance.now()-t}"
        )


if __name__ == "__main__":
    unittest.main()
