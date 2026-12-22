"""DOM behavior for N2/N6/N9/N11. All fixtures and tokens are synthetic."""

import json
import shutil
import unittest

from playwright.sync_api import sync_playwright

import collector


class DOM(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.playwright = sync_playwright().start()
        cls.browser = cls.playwright.chromium.launch(
            executable_path=shutil.which("chromium")
        )

    @classmethod
    def tearDownClass(cls):
        cls.browser.close()
        cls.playwright.stop()

    def fixture(self, html):
        page = collector.load(self.browser, html)
        self.addCleanup(page.context.close)
        return page

    def test_n2_private_slots(self):
        page = self.fixture("""
          <article itemscope>
            <h2 itemprop="name" id="heading">Public
              <x-label>PRIVATE_DEFAULT 991 Kč <span slot="part">PRIVATE_PART 992 Kč</span></x-label>
            </h2>
            <section><x-label><span>PRIVATE_NESTED 993 Kč</span></x-label></section>
            <x-fields><input value="PRIVATE_INPUT"><span data-private>PRIVATE_FIELD 994 Kč</span></x-fields>
            <a href="/detail" aria-labelledby="heading">Detail <x-label>PRIVATE_LINK</x-label></a>
            <x-panel><span slot="public">Outside</span><span slot="inner">PRIVATE_INNER</span></x-panel>
          </article>""")
        page.evaluate("""() => {
          for(const el of document.querySelectorAll('x-label'))
            el.attachShadow({mode:'open'}).innerHTML =
              '<div data-private><slot></slot><slot name="part"></slot></div>';
          document.querySelector('x-fields').attachShadow({mode:'open'}).innerHTML =
            '<section><slot></slot><span data-private>PRIVATE_SHADOW 995 Kč</span></section>';
          const panel = document.querySelector('x-panel').attachShadow({mode:'open'});
          panel.innerHTML = '<slot name="public"></slot><x-label><slot name="inner"></slot></x-label>';
          panel.querySelector('x-label').attachShadow({mode:'open'}).innerHTML =
            '<div data-private><slot></slot></div>';
        }""")
        data = collector.run_in_isolation(page)()
        for result in (data, collector.analyze(data)):
            payload = json.dumps(result, ensure_ascii=False)
            self.assertTrue("Public" in payload and "Outside" in payload)
            self.assertTrue("PRIVATE_" not in payload, "Private slotted text escaped")
            self.assertFalse(
                any(
                    x["amount"] in ("991", "992", "993", "994", "995")
                    for x in result["priceSources"]
                )
            )

    def test_n2_private_fields(self):
        page = self.fixture("""
          <article itemscope>
            <h2 itemprop="name" id="heading">Public
              <span itemprop="user_token">PRIVATE_MICRO 991 Kč</span>
            </h2>
            <div property="schema:name schema:password">
              <a href="/PRIVATE_LINK">PRIVATE_RDFA</a>
              <p>992 Kč</p>
            </div>
            <a href="/detail" aria-labelledby="heading">Detail</a>
            <div>Visible text
              <script style="display:block" type="text/plain">PRIVATE_SCRIPT 993 Kč</script>
              <style style="display:block">/* PRIVATE_CSS 994 Kč */</style>
            </div>
            <script style="display:block" type="application/ld+json">{"@type":"Offer","price":"199"}</script>
          </article>""")
        data = collector.run_in_isolation(page)()
        for result in (data, collector.analyze(data)):
            payload = json.dumps(result, ensure_ascii=False)
            self.assertTrue("Public" in payload and "Visible text" in payload)
            self.assertTrue("PRIVATE_" not in payload)
            self.assertFalse(result["priceSources"])
            self.assertEqual(len(result["links"]), 1)
            raw = next(
                block["raw"] for block in result["blocks"] if block["kind"] == "JSON-LD"
            )
            self.assertEqual(json.loads(raw)["price"], "199")

    def test_n2_split_credentials(self):
        page = self.fixture("""
          <article>
            <p>Heslo: <strong id="secret">9876 Kč</strong></p>
            <p>Authorization: Basic <span>PRIVATE_BASIC</span></p>
            <h2><b>user_token:</b> <span>PRIVATE_TOKEN</span></h2>
            <section><i>password =</i> PRIVATE_PLAIN</section>
            <a href="/detail" aria-labelledby="secret">Detail</a>
            <p>Komfort <strong>199 Kč</strong></p>
          </article>""")
        data = collector.run_in_isolation(page)()
        for result in (data, collector.analyze(data)):
            payload = json.dumps(result, ensure_ascii=False)
            self.assertTrue("Komfort" in payload and "199" in payload)
            self.assertFalse("9876" in payload or "PRIVATE_" in payload)
            self.assertEqual([x["amount"] for x in result["priceSources"]], ["199"])

    def test_n6_hit_test(self):
        page = self.fixture("""
          <style>
            a {display:block;width:90px;height:20px}
            .clip {overflow:hidden;height:0;width:10px}
          </style>
          <div style="display:contents;overflow:auto"><a href="#contents">Contents</a></div>
          <button hidden aria-controls="desktop" aria-expanded="false">Mobile</button>
          <nav id="desktop"><a href="#desktop">Menu</a></nav>
          <div class="clip">
            <div style="position:fixed;left:200px;top:80px"><a href="#fixed">Fixed</a></div>
            <div style="position:absolute;left:200px;top:120px"><a href="#absolute">Absolute</a></div>
            <a href="#inflow">In flow</a>
          </div>
          <div class="clip" style="position:relative">
            <a style="position:absolute;left:200px;top:140px" href="#trapped">Trapped</a>
          </div>
          <div class="clip" style="transform:translateX(0)">
            <a style="position:fixed;left:200px;top:180px" href="#transform">Transformed</a>
          </div>
          <button aria-controls="drawer" aria-expanded="false">Drawer</button>
          <section id="drawer" hidden><a href="#drawer">Drawer</a></section>
          <details><summary>More</summary><a href="#details">Details</a></details>""")
        hits = page.evaluate("""() => Object.fromEntries([...document.links].map(el=>{
          const b=el.getBoundingClientRect();
          return [el.hash, document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)===el]
        }))""")
        result = collector.run_in_isolation(page)()
        states = {x["raw"]: x["visibility"]["state"] for x in result["links"]}
        for key in ["#contents", "#desktop", "#fixed", "#absolute"]:
            with self.subTest(key=key):
                self.assertTrue(hits[key])
                self.assertEqual(states[key], "in-viewport")
        for key in ["#inflow", "#trapped", "#transform"]:
            with self.subTest(key=key):
                self.assertFalse(hits[key])
                self.assertEqual(states[key], "clipped")
        for key in ["#drawer", "#details"]:
            with self.subTest(key=key):
                self.assertFalse(hits[key])
                self.assertEqual(states[key], "collapsed")

    def test_n9_named_fields(self):
        # Bound JS execution *inside* the renderer so a traversal loop cannot hang CI.
        for key in [
            "children",
            "parentElement",
            "assignedSlot",
            "getRootNode",
            "shadowRoot",
            "matches",
            "getAttribute",
            "childNodes",
            "attributes",
            "classList",
            "hasAttribute",
            "querySelector",
        ]:
            with self.subTest(key=key):
                page = self.fixture(f"""
                  <form><input name="{key}" value="PRIVATE_VALUE">
                  <a href="/link">Info</a><p>199 Kč</p></form><h1>After</h1>""")
                cdp = page.context.new_cdp_session(page)
                frame = cdp.send("Page.getFrameTree")["frameTree"]["frame"]["id"]
                world = cdp.send(
                    "Page.createIsolatedWorld",
                    {"frameId": frame, "worldName": "axo-test"},
                )
                result = cdp.send(
                    "Runtime.evaluate",
                    {
                        "expression": collector.script,
                        "contextId": world["executionContextId"],
                        "timeout": 1500,
                        "returnByValue": True,
                    },
                )
                if "exceptionDetails" in result:
                    self.fail(
                        result["exceptionDetails"]["exception"][
                            "description"
                        ].splitlines()[0]
                    )
                data = result["result"]["value"]
                self.assertFalse(data["errors"])
                self.assertTrue("PRIVATE_VALUE" not in json.dumps(data))
                self.assertEqual(data["headings"][0]["text"], "After")
                self.assertEqual([x["text"] for x in data["links"]], ["Info"])
                self.assertEqual([x["amount"] for x in data["priceSources"]], ["199"])

    def test_n11_recycled_card(self):
        page = self.fixture("""
          <article><h2>Komfort</h2><p>199 Kč</p><a href="/one">Detail</a></article>
          <h1>Unaffected</h1>""")
        scan = collector.run_in_isolation(page)
        first = scan()
        same = scan()
        page.evaluate("""() => {
          document.querySelector('h2').firstChild.data='Maximum';
          document.querySelector('p').textContent='799 Kč';
          document.querySelector('a').href='/two'
        }""")
        changed = scan()
        unchanged = scan()
        card_id = next(k for k, v in first["nodes"].items() if v["tag"] == "article")
        for node in [
            card_id,
            first["headings"][0]["nodeId"],
            first["links"][0]["nodeId"],
        ]:
            self.assertIsNone(first["nodes"][node]["contentChanged"])
            self.assertIs(same["nodes"][node]["contentChanged"], False)
            self.assertIs(changed["nodes"][node]["contentChanged"], True)
            self.assertIs(unchanged["nodes"][node]["contentChanged"], False)
        self.assertIs(
            changed["nodes"][first["headings"][1]["nodeId"]]["contentChanged"], False
        )
        self.assertEqual(first["snapshot"]["identity"]["addressId"], "snapshot")


if __name__ == "__main__":
    unittest.main(verbosity=2)
