"""Findings A-F of the 1.1.3 review, as classes of input rather than examples.

Every case states what must stay readable, what must not appear anywhere and which
prices must survive. An empty result, blanket masking or merged offers all fail.
Values are synthetic. The exact shipped bundle runs in Chromium's isolated world.
"""
import itertools
import json
import random
import re
import shutil
import subprocess
import unittest

import collector
import security

MASK = "⟦AXO-skryto⟧"
SECRETS = ("bluefox", "lemonfox")
PHONE = re.compile(r"777|123|456")
ANSWER = "Nové vám nastavíme na prodejně za 50 Kč."


def strings(value, key=""):
    """Every string that can carry page content. Identifiers and paths are generated."""
    if isinstance(value, str):
        if not re.search(r"(?:Id|Ref|Refs|^path|^time|^aggregates|^candidates|^id)$", key):
            yield value
    elif isinstance(value, dict):
        for k, v in value.items():
            if key != "nodes":
                yield k
            yield from strings(v, k)
    elif isinstance(value, list):
        for v in value:
            yield from strings(v, key)


def analyze_all(items):
    """One Node process for all snapshots: the shipped basic evaluation."""
    return json.loads(subprocess.run(
        ["node", "--input-type=module", "-e",
         "import {analyze} from './extension/analyze.js';"
         "import {readFileSync} from 'node:fs';"
         "console.log(JSON.stringify(JSON.parse(readFileSync(0,'utf8')).map(d=>analyze(d))))"],
        input=json.dumps(items), capture_output=True, check=True, text=True).stdout)


def texts(d):
    return [r["value"] for k in ("visible", "hiddenTexts", "additionalTexts") for r in d[k]]


def price(p):
    return (p["amount"], p.get("endAmount"), p["currency"])


def card(body, css="card"):
    return f'<div class="{css}">{body}</div>'


class Boundaries(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        pw = collector.sync_playwright().start()
        cls.addClassCleanup(pw.stop)
        cls.browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
        cls.addClassCleanup(cls.browser.close)
        cls.page = collector.load(cls.browser, "<body></body>")
        # Bound per class, so check.py can substitute the packaged script.
        cls.collect = staticmethod(collector.run_in_isolation(cls.page))

    def setUp(self):
        self.scanned = []

    def tearDown(self):
        # The same prohibition holds after the shipped basic evaluation.
        if not self.scanned:
            return
        results = analyze_all([d for _, d, _ in self.scanned])
        self.assertEqual(len(results), len(self.scanned))
        for (html, _, hide), result in zip(self.scanned, results):
            for s in strings(result):
                for word in hide:
                    self.assertIsNone(re.search(word, s), ("analyze", html, s))

    def scan(self, html, hide=(), show=(), prices=None, names=None):
        self.page.evaluate("html => { document.body.innerHTML = html }", html)
        d = self.collect()
        self.scanned.append((html, d, hide))
        self.assertTrue(texts(d), html)
        for s in strings(d):
            for word in hide:
                self.assertIsNone(re.search(word, s), (html, s))
        if hide:
            self.assertTrue(d["redaction"]["applied"], html)
            self.assertTrue(any(MASK in s for s in strings(d)), html)
        values = [re.sub(r"\s+", " ", v) for v in texts(d)]
        for word in show:
            self.assertTrue(any(word in v for v in values), (html, word, values))
        if prices is not None:
            self.assertEqual([price(p) for p in d["priceSources"]],
                             [p if isinstance(p, tuple) else (p, None, "CZK") for p in prices], html)
        if names is not None:
            self.assertEqual([p["offer"]["name"] for p in d["priceSources"]], names, html)
        refs = [r for k in ("visible", "hiddenTexts", "additionalTexts")
                for row in d[k] for r in row["priceRefs"]]
        for p in d["priceSources"]:
            mine = [r for r in refs if r["sourceId"] == p["occurrenceId"]]
            self.assertTrue(mine, (html, p))
            self.assertTrue(all(price(r) == price(p) for r in mine))
            self.assertIn(p["nodeId"], d["nodes"])
        # A row must not assert an amount that no source confirms.
        for r in refs:
            self.assertTrue(r["sourceId"] or r.get("candidates") or r["relation"] == "unknown", (html, r))
        return d

    def cases(self, items, **common):
        for item in items:
            with self.subTest(html=item):
                self.scan(item, **common)

    # Free sentences: no delimiter, only a value shaped like a credential is hidden.
    def test_sentence_credentials(self):
        self.cases(["<p>Vaše heslo je Qx7lemonfox. Tarif Komfort 199 Kč</p>",
                    "<p>Heslo k síti Wi-Fi zní „Qx7lemonfox“ a tarif Komfort 199 Kč</p>",
                    "<p>Heslo je <b>Qx7lemonfox</b>. Tarif Komfort 199 Kč</p>",
                    "<p>Your password is Qx7lemonfox</p><p>Tarif Komfort 199 Kč</p>"],
                   hide=("lemonfox",), show=("199 Kč",), prices=["199"])
        self.cases(["<p>Váš PIN je 73519</p>", "<p>Ověřovací kód je <strong>73519</strong>.</p>"], hide=("73519",))

    def test_sentence_controls(self):
        for text in ("Heslo je povinné", "Heslo je 8místné", "PIN je 4místný kód", "PIN je 1234 Kč",
                     "Heslo je dlouhé 12 znaků", "Kód produktu je 5G2024", "Heslo je uvedeno ve smlouvě"):
            with self.subTest(text=text):
                self.assertFalse(self.scan(f"<p>{text}</p>", show=(text,))["redaction"]["applied"])

    # Letters only, after a verb or a dash, whole or split between elements.
    def test_letter_passwords(self):
        rest = "<p>Tarif Komfort 199 Kč</p>"
        for body in ("Heslo je bluefox", "Vaše heslo je bluefox lemonfox.", "Heslo zní „bluefox“", "Heslo je Bluefox",
                     "Heslo - bluefox", "Heslo – bluefox", "Heslo — bluefox lemonfox", "Heslo -bluefox", "Heslo- bluefox",
                     "Heslo k síti Wi-Fi je bluefox", "Heslo Wi-Fi je bluefox", "Heslo k Wi-Fi – bluefox",
                     "Your password is bluefox", "Password - bluefox", "Přístupový kód je bluefox",
                     "<b>Heslo</b> je <i>bluefox</i>", "<b>Heslo</b> - <i>bluefox</i>", "Heslo <span>–</span> blue<b>fox</b>",
                     "Heslo je blue<wbr>fox", "Heslo je<br>bluefox"):
            with self.subTest(body=body):
                d = self.scan(f"<p>{body}</p>{rest}", hide=("(?i)blue", "lemon"), show=("Tarif Komfort 199 Kč",), prices=["199"])
                self.assertTrue(d["redaction"]["applied"])
        for body in ("Heslo je bluefox a tarif Komfort 199 Kč", "Heslo je bluefox, tarif Komfort 199 Kč",
                     "Heslo je bluefox. Tarif Komfort 199 Kč", "Heslo – bluefox Komfort 199 Kč"):
            with self.subTest(body=body):
                self.scan(f"<p>{body}</p>", hide=("bluefox",), show=("Komfort 199 Kč",), prices=["199"])
        self.scan("<img alt='Heslo je bluefox' src=/a.png><meta name=description content='Heslo - bluefox'>"
                  "<script type='application/ld+json'>{\"@type\":\"Product\",\"name\":\"Karta\","
                  "\"description\":\"Heslo je bluefox\"}</script>" + rest, hide=("bluefox",), prices=["199"])
        self.scan("<p>PIN - 73519</p>", hide=("73519",))

    def test_letter_password_controls(self):
        for text in ("Heslo je povinné", "Heslo je tajné", "Heslo je uvedeno ve smlouvě", "Heslo je na štítku modemu",
                     "Heslo – jak ho změnit", "Zapomenuté heslo – obnovení přístupu", "Heslo je zasláno e-mailem",
                     "Heslo roku je svoboda", "Password is required", "Kód - 199 Kč", "PIN - 1234 Kč",
                     "Tarif Komfort - 199 Kč", "Heslo je chráněno", "Token je platný 30 dní", "Heslo není nutné",
                     "Kód produktu – Komfort"):
            with self.subTest(text=text):
                self.assertFalse(self.scan(f"<p>{text}</p>", show=(text,))["redaction"]["applied"])

    # A -----------------------------------------------------------------
    def test_a_markup_matrix(self):
        tags = ("{}", "<b>{}</b>", "<span>{}</span>", "<a href=/k>{}</a>")
        pairs = list(itertools.product(tags, tags))
        self.assertEqual(len(pairs), 16)
        for label, tail in pairs:
            for pattern in ("{0}: bluefox {1}", "{0}: {1} bluefox", "{0}:<br>bluefox {1}",
                            "{0}: bluefox<br>{1}", "{0}:\n  bluefox\n  {1}"):
                body = pattern.format(label.format("Heslo"), tail.format("lemonfox"))
                self.cases([f"<p>{body}</p><p>Komfort 199 Kč</p>"], hide=SECRETS,
                           show=("Heslo", "Komfort 199 Kč"), prices=["199"])

    def test_a_inline_boxes(self):
        # A button or an inline-block in a sentence looks like any other word.
        ib = "style='display:inline-block'"
        boxes = ("<button>{}</button>", "<button><span>{}</span></button>", "<i><button>{}</button></i>", "<button style='display:block'>{}</button>",
                 "<button style='display:inline-flex'>{}</button>", f"<bdi {ib}>{{}}</bdi>", f"<x-copy {ib}>{{}}</x-copy>",
                 "<x-copy style='display:inline-flex'>{}</x-copy>", f"<x-copy {ib}><bdi {ib}>{{}}</bdi></x-copy>")
        for box in boxes:
            for body in ("Heslo: bluefox {}", "<b>Heslo:</b> bluefox {}", "Heslo: <i>bluefox</i> {}", "Heslo:<br>bluefox {}",
                         "<x-part>Heslo: bluefox</x-part> {}"):
                for tag in ("<p>{}</p>", "<div>{}</div>", "<ul><li>{}</li></ul>", "<table><tr><td>{}</td></tr></table>"):
                    self.cases([tag.format(body.format(box.format("lemonfox"))) + "<p>Komfort 199 Kč</p>"],
                               hide=SECRETS, show=("Komfort 199 Kč",), prices=["199"])
            self.cases(["<p>Heslo: " + box.format("bluefox lemonfox") + "</p>",
                        "<p><b>Heslo:</b> " + box.format("bluefox lemonfox") + "</p>"], hide=SECRETS, show=("Heslo",))
            self.cases(["<p>Cena 199 Kč 777 " + box.format("123") + " 456</p>",
                        "<p>Cena 199 Kč " + box.format("777 123 456") + "</p>"],
                       hide=(r"777[\s-]*123", r"123[\s-]*456"), prices=["199"])
            self.cases(["<p>od " + box.format("200") + " do 400 Kč</p>"], prices=[("200", "400", "CZK")])

    def test_a_flex_row(self):
        # Items of a flex row compute to display: block and still read as one line.
        for tag in ("bdi", "time", "font", "q", "span", "button"):
            self.cases([f"<p style='display:flex'>Heslo: bluefox <{tag}>lemonfox</{tag}></p>",
                        f"<p>Heslo: bluefox <{tag} style='float:right'>lemonfox</{tag}></p>"], hide=SECRETS, show=("Heslo",))

    def test_a_inline_box_controls(self):
        ib = "style='display:inline-block'"
        # Menus, tabs and tiles set side by side are not one sentence.
        self.scan("<div><button>Heslo</button><button>Internet</button><button>Televize</button></div>",
                  show=("Heslo", "Internet", "Televize"))
        self.scan(f"<ul><li {ib}>Heslo</li><li {ib}>Internet</li></ul>", show=("Heslo", "Internet"))
        self.scan(f"<div><div {ib}><h3>Start</h3><p>199 Kč</p></div><div {ib}><h3>Plus</h3><p>299 Kč</p></div></div>",
                  show=("Start", "Plus"), prices=["199", "299"])
        self.scan("<p>Komfort 199 Kč <button>Objednat</button></p>", show=("Objednat",), prices=["199"])
        self.scan("<p>Zapomenuté heslo? <button>Obnovit přístup</button></p>", show=("Zapomenuté heslo?", "Obnovit přístup"))
        self.scan("<p>Heslo: bluefox</p><button>Objednat</button>", hide=("bluefox",), show=("Objednat",))

    def test_a_containers(self):
        for body in ("Heslo: bluefox <strong>lemonfox</strong>", "<b>Heslo</b>: bluefox <b>lemonfox</b>",
                     "Heslo:<br>bluefox lemonfox", "Uživatelské heslo: blue<i>fox</i>bluefox <u>lemonfox</u>",
                     "Heslo: <font>bluefox</font> <bdi>lemonfox</bdi>",
                     "Heslo: bluefox <!-- x --><em><q>lemonfox</q></em>",
                     "Heslo: bluefox <img alt=''> lemonfox",
                     "Heslo k síti Wi-Fi: bluefox <b>lemonfox</b>"):
            for tag in ("<p>{}</p>", "<div>{}</div>", "<ul><li>{}</li></ul>", "<h4>{}</h4>",
                        "<table><tr><td>{}</td></tr></table>", "<p hidden>{}</p>",
                        "<details><summary>Síť</summary>{}</details>"):
                self.cases([tag.format(body) + "<p>Komfort 199 Kč</p>"], hide=SECRETS,
                           show=("Komfort 199 Kč",), prices=["199"])

    def test_a_separate_blocks(self):
        self.cases([x + "<section><h2>Tarif</h2><p>Komfort 199 Kč</p></section>" for x in (
            "<div>Heslo:<div>bluefox lemonfox</div></div>",
            "<div><p>Heslo:</p>bluefox lemonfox</div>",
            "<p><b>Heslo</b>:</p><p>bluefox lemonfox</p>",
            "<h3>Heslo:</h3><p>bluefox lemonfox</p>",
            "<table><tr><th>Heslo</th><td>bluefox</td><td>lemonfox</td></tr></table>",
            "<table><tr><th>Heslo k vaší síti Wi-Fi</th><td>bluefox <b>lemonfox</b></td></tr></table>",
            "<details><summary>Heslo</summary><p>bluefox lemonfox</p></details>")],
            hide=SECRETS, show=("Komfort 199 Kč",), prices=["199"])

    def test_a_controls(self):
        for html, show, prices in (
            ("<p>Heslo: bluefox<br>Tarif Komfort 199 Kč</p>", "Tarif Komfort 199 Kč", ["199"]),
            ("<p>Heslo: bluefox<br>Podpora: každý den</p>", "Podpora: každý den", []),
            ("<div>Heslo: <b>bluefox</b><p>Tarif <b>Komfort</b> 199 Kč</p></div>", "Tarif Komfort 199 Kč", ["199"]),
        ):
            with self.subTest(html=html):
                self.scan(html, hide=("bluefox",), show=(show,), prices=prices)
        for html in ("<p>Heslo roku: <b>svoboda</b> a mír</p>", "<p>Barva: modrá <b>světlá</b></p>",
                     "<p>Zapomněli jste heslo? <b>Obnovte</b> ho v aplikaci.</p>"):
            with self.subTest(html=html):
                d = self.scan(html, show=(re.sub("<[^>]+>", "", html),))
                self.assertFalse(d["redaction"]["applied"])

    def test_a_derived_copies(self):
        # The distinctive value is known from one place and repeated in another.
        value = "S3cret_Val99x"
        d = self.scan(f"<p>Heslo:</p><p>{value}</p><img alt='{value}' src=/a.png>"
                      f"<a href='/a?x={value}'>{value}</a><p>Komfort 199 Kč</p>",
                      hide=(value,), show=("Komfort 199 Kč",), prices=["199"])
        self.assertEqual(len(d["links"]), 1)

    def test_a_html_inside_structured_data(self):
        for body in ("<p>Heslo: bluefox <strong>lemonfox</strong></p>", "<b>Heslo</b>: bluefox <b>lemonfox</b>",
                     "Heslo:<br>bluefox lemonfox", "Heslo: <b>bluefox</b> lemonfox"):
            with self.subTest(body=body):
                obj = {"@type": "Answer", "text": body + "<p>Komfort 199 Kč</p>"}
                d = self.scan("<h1>Tarif</h1><script type='application/ld+json'>" + json.dumps(obj) + "</script>",
                              hide=SECRETS, show=("Tarif",))
                self.assertIn("<p>Komfort 199 Kč</p>", json.loads(d["blocks"][0]["raw"])["text"])

    # B -----------------------------------------------------------------
    pairs = (
        "<table><tr><th>{}</th><td>{}</td></tr></table>",
        "<table><tr><th>{}</th></tr><tr><td>{}</td></tr></table>",
        "<dl><dt>{}</dt><dd>{}</dd></dl>",
        "<div>{}:</div><div>{}</div>",
        "<p>{}: <b>{}</b></p>",
        "<ul><li>{}: {}</li></ul>",
        "<details><summary>{}</summary><p>{}</p></details>",
    )

    def test_b_public_units(self):
        labels = ("Cena za token", "Počet tokenů", "Cena tokenu", "1M tokenů", "AI tokeny", "Vstupní tokeny",
                  "Cena za 1 000 tokenů", "Cena za milion výstupních tokenů", "Měsíční limit tokenů",
                  "Price per token", "Input tokens", "Tokeny")
        for label, pair in itertools.product(labels, self.pairs):
            with self.subTest(label=label, pair=pair):
                d = self.scan(pair.format(label, "5 Kč"), show=(label, "5 Kč"), prices=["5"])
                self.assertFalse(d["redaction"]["applied"])
                self.assertEqual(d["priceSources"][0]["raw"], "5 Kč")
                d = self.scan(pair.format(label, "1000"), show=(label, "1000"), prices=[])
                self.assertFalse(d["redaction"]["applied"])

    def test_b_credentials(self):
        for label, pair in itertools.product(
                ("access_token", "Token", "API token", "Přístupový token", "Refresh token", "Bezpečnostní token",
                 "Váš přístupový token", "API tokeny"), self.pairs):
            for value in ("123457", "bluefox"):
                with self.subTest(label=label, pair=pair, value=value):
                    self.scan(pair.format(label, value) + "<table><tr><th>Cena za token</th><td>5 Kč</td></tr></table>",
                              hide=(value,), show=("5 Kč",), prices=["5"])
        # A public label does not legitimize an opaque value.
        self.scan(self.pairs[0].format("Počet tokenů", "S3cretVal99xq") + "<p>Komfort</p>",
                  hide=("S3cret",), show=("Komfort",))

    # C -----------------------------------------------------------------
    def test_c_public_answers(self):
        labels = ("Zapomenuté heslo?", "Jak změnit heslo", "Zapomenuté heslo", "Bezpečné heslo",
                  "Bezpečnostní kód", "Přístupový kód", "Heslo", "Ověřovací kód")
        for label, pair in itertools.product(labels, self.pairs + (
                "<h3>{}</h3><p>{}</p>", "<p>{}</p><p>{}</p>")):
            if label.endswith("?") and ":" in pair:
                continue
            with self.subTest(label=label, pair=pair):
                d = self.scan(pair.format(label, ANSWER), show=(label, ANSWER), prices=["50"])
                self.assertFalse(d["redaction"]["applied"])
        for label, value in (("Zapomenuté heslo", "50 Kč"), ("Bezpečné heslo", "Alespoň 8 znaků a jedna číslice"),
                             ("Přístupový kód", "Kód vám pošleme v SMS zprávě do 5 minut")):
            for pair in self.pairs[:4]:
                with self.subTest(label=label, pair=pair):
                    self.scan(pair.format(label, value), show=(value,))

    def test_c_split_answers(self):
        answer = "Nové vám <b>nastavíme</b> na <a href=/p>prodejně</a> za <strong>50 Kč</strong>."
        for pair in self.pairs:
            with self.subTest(pair=pair):
                # A dd is recorded by its direct fragments, other containers as a whole.
                show = ("Nové vám", "nastavíme", "50 Kč") if "<dd>" in pair else (ANSWER,)
                d = self.scan(pair.format("Zapomenuté heslo", answer), show=show, prices=["50"])
                self.assertFalse(d["redaction"]["applied"])
                self.assertEqual([x["text"] for x in d["links"]], ["prodejně"])

    def test_c_real_values(self):
        for label, pair in itertools.product(("Heslo", "Bezpečnostní kód", "Přístupový kód", "Uživatelské heslo"),
                                             self.pairs + ("<h3>{}:</h3><p>{}</p>",)):
            for value in ("bluefox lemonfox", "<b>bluefox</b> a b c <i>lemonfox</i>", "482913"):
                with self.subTest(label=label, pair=pair, value=value):
                    self.scan(pair.format(label, value) + pair.format("Zapomenuté heslo", ANSWER),
                              hide=SECRETS + ("482913",), show=(ANSWER,), prices=["50"])

    def test_c_value_inside_an_answer(self):
        for value, hide in (("Vaše nové heslo je bluefox lemonfox.", SECRETS),
                            ("Do aplikace zadejte kód 482913 a pokračujte.", ("482913",)),
                            ("Přihlaste se heslem Modra99fox a změňte si ho.", ("Modra99fox",))):
            for pair in self.pairs[:4] + self.pairs[-1:]:
                with self.subTest(value=value, pair=pair):
                    self.scan(pair.format("Heslo", value) + "<p>Komfort 199 Kč</p>", hide=hide,
                              show=("Komfort 199 Kč",), prices=["199"])

    # D -----------------------------------------------------------------
    def test_d_offers_under_a_shared_heading(self):
        wrappers = ("<div>{}</div>", "{}", "<section>{}</section>", "<ul><li>{}</li></ul>")
        for order, amounts, wrap, (top, sub), css in itertools.product(
                (("Start", "Plus"), ("Plus", "Start")), (("199", "299"), ("199", "199")), wrappers,
                (("h2", "h3"), ("h2", "h4"), ("h3", "h4")), ("card", "product-card", "d3-tariff")):
            items = "".join(wrap.format(f"<{sub}>{n}</{sub}><p>{a} Kč</p>") for n, a in zip(order, amounts))
            html = card(f"<{top}>Tarify</{top}>{items}", css)
            with self.subTest(html=html):
                d = self.scan(html, show=order, prices=list(amounts), names=list(order))
                offers = [p["offer"] for p in d["priceSources"]]
                self.assertEqual([p["context"] for p in d["priceSources"]], list(order))
                self.assertEqual([o["nameStatus"] for o in offers], ["known"] * 2)
                self.assertEqual(len({o["headingId"] for o in offers}), 2)
                for o in offers:
                    self.assertIn(o["headingId"], d["nodes"])
                    self.assertIn(o["cardId"], d["nodes"])

    def test_d_starting_price_and_three_offers(self):
        body = "".join(f"<div><h3>{n}</h3><p>{a} Kč</p></div>" for n, a in
                       (("Start", 199), ("Plus", 299), ("Maximum", 399)))
        self.scan(card("<h2>Tarify</h2>" + body), prices=["199", "299", "399"], names=["Start", "Plus", "Maximum"])
        self.scan(card("<h2>Tarify</h2><p>Již od 199 Kč</p>" + body), prices=["199", "199", "299", "399"],
                  names=["Tarify", "Start", "Plus", "Maximum"])

    def test_d_sections_are_not_products(self):
        sections = (("Podmínky platby", "99"), ("Možnosti doručení", "49"))
        for wrap, own, rest in itertools.product(
                ("<div>{}</div>", "{}"), ("<p>199 Kč</p>", "<p>Popis</p>"), (sections, sections[::-1])):
            html = card("<h3>Komfort</h3>" + own + "".join(
                wrap.format(f"<h4>{n}</h4><p>{a} Kč</p>") for n, a in rest))
            with self.subTest(html=html):
                first = ["Komfort"] if "199" in own else []
                d = self.scan(html, prices=["199"] * len(first) + [a for _, a in rest], names=first + ["", ""])
                self.assertEqual([p["context"] for p in d["priceSources"]], first + [n for n, _ in rest])
        # One tariff group with a delivery section: only the offers get names.
        self.scan(card("<h2>Tarify</h2><div><h3>Start</h3><p>199 Kč</p></div><div><h3>Plus</h3><p>299 Kč</p></div>"
                       "<div><h3>Doručení kurýrem</h3><p>49 Kč</p></div>"),
                  prices=["199", "299", "49"], names=["Start", "Plus", ""])
        # A single subordinate heading stays unproven.
        self.scan(card("<h2>Komfort</h2><h3>Zábava</h3><p>199 Kč</p>"), prices=["199"], names=[""])
        # Subsections of a product that has its own price stay subsections.
        self.scan(card("<h2>Komfort</h2><p>199 Kč</p><div><h3>Sport</h3><p>99 Kč</p></div>"
                       "<div><h3>Filmy</h3><p>79 Kč</p></div>"), prices=["199", "99", "79"], names=["Komfort", "", ""])

    # E -----------------------------------------------------------------
    def test_e_phone_after_price(self):
        numbers = ("777123456", "777 123 456", "777 <b>123</b> 456", "<span>777</span> <i>123</i> <u>456</u>",
                   "777\u00a0123\u00a0456", "777-123-456", "777 <font>123</font> 456", "777 <bdi>123</bdi> 456",
                   "<b>777 12</b>3 456")
        glue = (" {}", " <a href=tel:777123456>{}</a>", "<br>{}")
        self.assertEqual(len(numbers) * len(glue), 27)
        for number, g, (cost, cur) in itertools.product(
                numbers, glue, (("199 Kč", "CZK"), ("<b>199</b> Kč", "CZK"), ("199,- Kč", "CZK"),
                                ("199 €", "EUR"), ("€199", "EUR"), ("<b>199 CZK</b>", "CZK"))):
            html = f"<p>Komfort {cost}{g.format(number)} dnes</p>"
            with self.subTest(html=html):
                d = self.scan(html, hide=(PHONE,), show=("Komfort", "dnes"), prices=[("199", None, cur)])
                self.assertEqual(d["nodes"][d["priceSources"][0]["nodeId"]]["tag"],
                                 "b" if cost == "<b>199 CZK</b>" else "p")
                self.assertEqual(len(d["links"]), int("<a " in html))

    def test_e_other_positions(self):
        phone = "<a href=tel:777123456>777 <b>123</b> 456</a>"
        self.cases([
            f"<p>Komfort 199 Kč, tel. {phone}</p>", f"<p>{phone} Komfort 199 Kč</p>",
            f"<p>Komfort 199 Kč{phone}</p>", f"<p>Komfort <b>199 Kč</b>{phone}</p>",
            "<p>Komfort 199 Kč <span>+420</span> <span>777 123 456</span></p>",
            "<p>Komfort 777 123 456 199 Kč</p>", "<div>Komfort 199 Kč<div>777 123 456</div></div>",
            "<p hidden>Komfort 199 Kč\n 777 123 456</p>",
            "<table><tr><td>Komfort 199 Kč 777 <span>123</span> 456</td></tr></table>",
            f"<p><span>Komfort 199 Kč volejte</span>{phone}</p>",
        ], hide=(PHONE,), show=("Komfort",), prices=["199"])

    def test_e_controls(self):
        self.scan("<p>Komfort 777 123 456 Kč</p>", show=("777 123 456 Kč",), prices=["777123456"])
        self.scan("<p>Kč 777 123 456</p>", show=("Kč 777 123 456",), prices=["777123456"])
        self.scan("<p>199 Kč 299 Kč 399 Kč</p>", prices=["199", "299", "399"])
        self.scan("<p>199 Kč SKU 777123456</p>", show=("SKU 777123456",), prices=["199"])

    # F -----------------------------------------------------------------
    def test_f_wrapped_ranges(self):
        spaces = (" ", "\n", "\n  ", " \n", "\t", "\u00a0", "\r\n\t")
        shapes = ("od{0}200{1}do{0}400{1}Kč", "od{0}<b>200</b>{1}do{0}<b>400</b>{1}Kč",
                  "od{0}<b>200</b>{1}do{0}<strong>400{1}Kč</strong>", "<span>od{0}200</span>{1}<span>do{0}400{1}Kč</span>")
        tails = (("", False), (" nebo samostatně 400 Kč", True), (" nebo samostatně <b>400 Kč</b>", True))
        count = 0
        for a, b, shape, (tail, single) in itertools.product(spaces, spaces, shapes, tails):
            count += 1
            html = card(f"<h3>Komfort</h3><p>{shape.format(a, b)}{tail}</p>")
            with self.subTest(html=html):
                expected = [("200", "400", "CZK")] + ([("400", None, "CZK")] if single else [])
                d = self.scan(html, prices=expected, names=["Komfort"] * len(expected))
                self.assertEqual(d["priceSources"][0]["kind"], "range")
                self.assertNotIn("amountStatus", d["priceSources"][0])
        self.assertEqual(count, 588)

    def test_f_breaks_and_views(self):
        r = ("200", "400", "CZK")
        self.cases(["<p>od 200<br>do 400 Kč</p>", "<p>od <b>200</b><br>do <b>400 Kč</b></p>",
                    "<p hidden>od 200\n do 400 Kč</p>", "<pre>od 200\ndo 400 Kč</pre>",
                    "<p style='text-transform:uppercase'>od 200\n do 400 Kč</p>",
                    "<p>od 200 <font>do</font>\n<bdi>400</bdi> Kč</p>",
                    "<table><tr><td>od 200\n do 400 Kč</td></tr></table>",
                    "<div><div>od 200\n do 400 Kč</div></div>"], prices=[r])
        self.scan("<p>od 1\u2009250\n do 1\u2009500 EUR</p>", prices=[("1250", "1500", "EUR")])

    def test_f_controls(self):
        for html, prices in (
            ("<p>od 99 Kč</p><p>do 299 Kč</p>", ["99", "299"]),
            ("<div>od 99 Kč</div>\n<div>do 299 Kč</div>", ["99", "299"]),
            ("<div hidden><p>od 99 Kč</p>\n<p>do 299 Kč</p></div>", ["99", "299"]),
            ("<p>400 Kč</p><p>od 200\n do 400 Kč</p><p>400 Kč</p>", ["400", ("200", "400", "CZK"), "400"]),
            ("<p>od 100 Kč\n do 200 EUR</p>", ["100", ("200", None, "EUR")]),
        ):
            with self.subTest(html=html):
                self.scan(html, prices=prices)

    # Invariant ----------------------------------------------------------
    sentences = (
        ("Heslo: bluefox lemonfox", SECRETS, []),
        ("Uživatelské heslo k síti Wi-Fi: bluefox a b lemonfox", SECRETS, []),
        ("Tarif Komfort za 199 Kč 777 123 456 dnes", (PHONE,), ["199"]),
        ("Cena 1 299 Kč, tel. +420 777 123 456", (PHONE,), ["1299"]),
        ("Pište na bluefox@lemonfox.cz a volejte, cena 99 Kč", SECRETS, ["99"]),
        ("Cena za token: 5 Kč a počet tokenů: 1000", (), ["5"]),
        ("Zapomenuté heslo: " + ANSWER, (), ["50"]),
        ("Cena od 200 do 400 Kč nebo samostatně 400 Kč", (), [("200", "400", "CZK"), "400"]),
        ("API token: 482913", ("482913",), []),
        ("Číslo karty: 4111 1111 1111 1111 a cena 199 Kč", ("4111", "1111"), ["199"]),
    )

    def test_markup_never_changes_the_decision(self):
        """Split the same sentence at random. Text, masks and prices must not move."""
        rng = random.Random(114)
        tags = ("b", "span", "i", "a href=/k", "font", "bdi", "em", "x-part", "time")
        # Spaces at the edge of an inline box are not rendered: keep them outside.
        boxes = ("button", "x-box style=display:inline-block")

        # A number split by markup is ambiguous (<s>599</s><b>399 Kč</b> are two
        # amounts). Keep it whole. Phones, cards and words are split anywhere.
        units = re.compile(r"\d[\d ]*(?= Kč)|.")

        def source(unit):
            return "".join(rng.choice((" ", "\n", "\n  ")) if c == " " and rng.random() < 0.4 else c for c in unit)

        def markup(items, depth=0):
            result, at = "", 0
            while at < len(items):
                part = items[at:at + rng.randint(1, 9)]
                at += len(part)
                nested = depth < 2 and rng.random() < 0.3
                part = markup(part, depth + 1) if nested else "".join(map(source, part))
                if rng.random() < 0.5:
                    plain_part = re.sub(r"<[^>]*>", "", part)
                    tag = rng.choice(tags + boxes if plain_part == plain_part.strip() != "" else tags)
                    part = f"<{tag}>{part}</{tag.split()[0]}>"
                result += part + ("<!-- x -->" if rng.random() < 0.1 else "")
            return result

        for text, hide, prices in self.sentences:
            plain = re.sub(r"\s+", " ", texts(self.scan(f"<p>{text}</p>", hide=hide, prices=prices))[0]).strip()
            for wrap in ("<p>{}</p>", "<table><tr><td>{}</td></tr></table>", "<ul><li>{}</li></ul>", "<p hidden>{}</p>"):
                for _ in range(12):
                    html = wrap.format(markup(units.findall(text)))
                    with self.subTest(html=html):
                        d = self.scan(html, hide=hide, prices=prices)
                        whole = max((re.sub(r"\s+", " ", t).strip() for t in texts(d)), key=len)
                        self.assertEqual(whole.replace(" ", ""), plain.replace(" ", ""))

    # Combinations -------------------------------------------------------
    combined = (
        "<p>Heslo: bluefox <strong>lemonfox</strong></p>"
        "<table><tr><th>Cena za token</th><td>5 Kč</td></tr><tr><th>Token</th><td>482913</td></tr></table>"
        f"<dl><dt>Zapomenuté heslo?</dt><dd>{ANSWER}</dd><dt>Heslo</dt><dd>bluefox <i>lemonfox</i></dd></dl>"
        "<div class=card><h2>Tarify</h2><div><h3>Start</h3><p>199 Kč <a href=tel:777123456>777 <b>123</b> 456</a></p></div>"
        "<div><h3>Plus</h3><p>od 200\n do 400 Kč</p></div></div>")

    def test_combined_inspector(self):
        hide = SECRETS + ("482913", "777 ", " 456")
        d = self.scan(self.combined, hide=hide, show=("Cena za token", ANSWER),
                      prices=["5", "50", "199", ("200", "400", "CZK")], names=["", "", "Start", "Plus"])
        panels = security.boundary(self.browser, d, hide)
        self.assertEqual(len(panels), 5)
        for word in ("Start", "Plus", "Tarify"):
            self.assertIn(word, "".join(panels))

    def test_every_pair_of_findings(self):
        parts = {
            "A": ("<p>Heslo: bluefox <b>lemonfox</b></p>", SECRETS, []),
            "B": ("<dl><dt>Cena za token</dt><dd>5 Kč</dd></dl>", (), ["5"]),
            "C": (f"<dl><dt>Bezpečnostní kód</dt><dd>{ANSWER}</dd></dl>", (), ["50"]),
            "D": (card("<h2>Tarify</h2><div><h3>Start</h3><p>199 Kč</p></div><div><h3>Plus</h3><p>299 Kč</p></div>"),
                  (), ["199", "299"]),
            "E": ("<p>Komfort 89 Kč <a href=tel:777123456>777 123 456</a></p>", (PHONE,), ["89"]),
            "F": ("<p>od 200\n do 400 Kč</p>", (), [("200", "400", "CZK")]),
        }
        for x, y in itertools.permutations(parts, 2):
            a, b = parts[x], parts[y]
            with self.subTest(pair=x + y):
                self.scan("<main>" + a[0] + b[0] + "</main>", hide=a[1] + b[1], prices=a[2] + b[2])


if __name__ == "__main__":
    unittest.main()
