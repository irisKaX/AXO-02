"""Offline cross-channel contracts. Run the exact browser bundle, never a mock parser."""
import json
import shutil
import unittest

import collector
import security

MASK = "⟦AXO-skryto⟧"


def rows(data):
    return sum((data[k] for k in ("visible", "additionalTexts", "hiddenTexts")), [])


def card(body):
    return f'<div class="product-card"><h3>Komfort</h3>{body}</div>'


sections = "<h4>Podmínky platby</h4><p>99 Kč</p><h4>Možnosti doručení</h4><p>49 Kč</p>"


class Contracts(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        pw = collector.sync_playwright().start()
        cls.addClassCleanup(pw.stop)
        cls.browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
        cls.addClassCleanup(cls.browser.close)

    def scan(self, html, forbidden=()):
        page = collector.load(self.browser, html)
        try:
            d = collector.run_in_isolation(page)()
        finally:
            page.context.close()
        self.assertEqual(d["errors"], [])
        wire = json.dumps(d, ensure_ascii=False)
        for word in forbidden:
            self.assertNotIn(word, wire)
        if forbidden:
            self.assertTrue(d["redaction"]["applied"])
        return d

    def linked(self, d, source):
        refs = [ref for r in rows(d) for ref in r["priceRefs"]
                if ref["sourceId"] == source["occurrenceId"]]
        self.assertTrue(refs)
        self.assertIn(source["nodeId"], d["nodes"])
        for ref in refs:
            for field in ("amount", "endAmount", "currency"):
                self.assertEqual(ref.get(field), source.get(field))

    def test_1_segments(self):
        for key in ("user[password]", "user%5Bpassword%5D", "org[0][auth][pwd]",
                    "profile%255Baccess_token%255D"):
            with self.subTest(key=key):
                d = self.scan(f'<a href="/?{key}=bluefox&amp;plan[level]=bronze">A</a>'
                              f'<script type="application/ld+json">{{"{key}":"greenfox",'
                              '"plan[level]":"silver"}</script>'
                              f'<span itemprop="{key}">amberfox</span>'
                              '<p>Balíček 199 Kč</p>', ("bluefox", "greenfox", "amberfox"))
                link, = d["links"]
                for field in ("url", "raw"):
                    self.assertIn("plan[level]=bronze", link[field])
                    self.assertIn(MASK, link[field])
                block, = d["blocks"]
                self.assertEqual(json.loads(block["raw"])["plan[level]"], "silver")
                self.assertEqual([p["amount"] for p in d["priceSources"]], ["199"])

    def test_2_numbers(self):
        for pair in ("<table><tr><th>access_token</th><td>123457</td></tr></table>",
                     "<dl><dt>accessToken</dt><dd><b>123457</b></dd></dl>",
                     "<div>refresh_token:</div><div>123457</div>"):
            with self.subTest(pair=pair):
                d = self.scan(pair + "<table><tr><th>Tokeny</th><td>10 Kč</td></tr>"
                              "<tr><th>Kusy</th><td>654321</td></tr></table>", ("123457",))
                self.assertIn("654321", [r["value"] for r in rows(d)])
                p, = d["priceSources"]
                self.assertEqual(p["amount"], "10")
                self.linked(d, p)

    def test_3_phrases(self):
        for pair in ("<p>Heslo:</p><p>bluefox lemonfox</p>",
                     "<div>Password:</div><div><i>bluefox</i> <b>lemonfox</b></div>",
                     "<label>Heslo</label><div>bluefox a b c d e lemonfox</div>"):
            with self.subTest(pair=pair):
                d = self.scan(pair + "<h3>Heslo:</h3><p>Obnovte ho v aplikaci.</p>"
                              "<p>Tarif 199 Kč</p>", ("bluefox", "lemonfox"))
                self.assertIn("Obnovte ho v aplikaci.", [r["value"] for r in rows(d)])
                self.assertEqual([p["amount"] for p in d["priceSources"]], ["199"])

    def test_4_intervals(self):
        for body in ("Tarif Komfort za 199 Kč, tel. 777 <b>123</b> 456 dnes",
                     "Tarif Komfort za 199 Kč, tel. <span>777 12</span>3 456 dnes",
                     "Tarif Komfort 777 <i>123</i> 456 za 199 Kč dnes"):
            with self.subTest(body=body):
                d = self.scan("<p>" + body + "</p>")
                values = [r["value"] for r in rows(d)]
                self.assertIn(body[:body.index("777")].split("<")[0] + MASK +
                              body.split("456")[-1], values)
                for value in values:
                    self.assertNotRegex(value, "777|123|456")
                p, = d["priceSources"]
                self.assertEqual((p["amount"], p["raw"], p["via"]), ("199", "199 Kč", "textNode"))
                self.assertEqual(d["nodes"][p["nodeId"]]["tag"], "p")
                self.linked(d, p)

    def test_5_identity(self):
        for wrap in ("{}", "<div>{}</div>"):
            with self.subTest(wrap=wrap):
                d = self.scan(card("<p>199 Kč</p>" + wrap.format(sections)))
                main, *extra = d["priceSources"]
                self.assertEqual(main["offer"]["name"], "Komfort")
                self.assertEqual([p["context"] for p in extra],
                                 ["Podmínky platby", "Možnosti doručení"])
                for p in extra:
                    self.assertEqual((p["offer"]["name"], p["offer"]["nameStatus"]), ("", "unknown"))
                    self.linked(d, p)
        for names in (["Start", "Plus"], ["Plus", "Start"]):
            d = self.scan("<div class=card>" + "".join(
                f"<h3>{n}</h3><p>199 Kč</p>" for n in names) + "</div>")
            self.assertEqual([p["offer"]["name"] for p in d["priceSources"]], names)

    def test_6_bounds(self):
        for body, expected in [
            ("od 200 do 400 Kč", ("200", "400", "CZK")),
            ("od <b>200</b> do <strong>400 Kč</strong>", ("200", "400", "CZK")),
            ("od 1 250 do 1 500 EUR", ("1250", "1500", "EUR")),
            ("od 25 Kč do 80 Kč", ("25", "80", "CZK")),
            ("100–200 Kč", ("100", "200", "CZK")),
        ]:
            with self.subTest(body=body):
                d = self.scan(card("<p>" + body + "</p>"))
                self.assertEqual(len(d["priceSources"]), 1)
                p, = d["priceSources"]
                self.assertEqual((p["amount"], p.get("endAmount"), p["currency"]), expected)
                self.assertEqual(p["kind"], "range")
                self.assertEqual(p["offer"]["name"], "Komfort")
                self.linked(d, p)
        d = self.scan("<p>od ? do 400 Kč</p>")
        self.assertEqual(d["priceSources"][0].get("amountStatus"), "ambiguous")

    def test_controls(self):
        d = self.scan("<p>od 99 Kč</p><p>do 299 Kč</p><div class=price-box>"
                      "<s>599 Kč</s> <strong>499 Kč</strong> Ušetříte <b>100 Kč</b></div>")
        self.assertEqual([(p["amount"], p["offer"]["role"]) for p in d["priceSources"]],
                         [("99", "unknown"), ("299", "unknown"), ("599", "regular"),
                          ("499", "promotional"), ("100", "savings")])

    def test_combined_inspector(self):
        forbidden = ("bluefox", "lemonfox", "plumfox", "123457", "777 123", "456 dnes")
        d = self.scan('<a href="/?user[password]=plumfox&amp;plan=bronze">Detail</a>'
                      '<p>Heslo:</p><p>bluefox lemonfox</p>'
                      '<dl><dt>access_token</dt><dd>123457</dd></dl>' +
                      card("<p>Tarif za 199 Kč, tel. 777 <b>123</b> 456 dnes</p>" + sections) +
                      "<p>od 200 do 400 Kč</p>", forbidden)
        self.assertEqual([p["amount"] for p in d["priceSources"]], ["199", "99", "49", "200"])
        self.assertEqual([p["offer"]["name"] for p in d["priceSources"]], ["Komfort", "", "", ""])
        for p in d["priceSources"]:
            self.linked(d, p)
        wire = json.dumps(collector.analyze(d))
        for word in forbidden:
            self.assertNotIn(word, wire)
        panels = security.boundary(self.browser, d, forbidden)
        self.assertEqual(len(panels), 5)
        for value in ("bronze", "Komfort", "199 Kč", "dnes"):
            self.assertIn(value, "".join(panels))


if __name__ == "__main__":
    unittest.main(verbosity=2)
