// Joint checks of the current Collector and Analyzer. All names are our own:
// a rule that works only for an O₂ product or amount would fail here.
import { asServed, finish } from "../issue13/component.mjs";
import assert from "node:assert/strict";
import { after, test } from "node:test";
import { collect, launch, openFixture } from "./lib/browser.mjs";
import { analyzeSnapshot, loadAnalyzer, loadCollector } from "./lib/candidate.mjs";

const browser = await launch();
const collector = await loadCollector(".");
const analyzer = await loadAnalyzer(".");
after(() => browser.close());

const box = (old, now, label) =>
  `<div class="d3-tariff__price-comparison__box"><s>${old}</s><strong>${now}</strong><div class="d3-text"><p>${label}</p></div></div>`;
const compared = (boxes, legal) =>
  `<div class="d3-tariff__price-container"><div>${boxes.join("")}</div><div class="d3-tariff__price-comparison__legal">${legal}</div></div>`;
const card = (title, body, subtitle = "") =>
  `<div class="d3-tariff"><div><h3>${title}</h3>${subtitle && `<div>${subtitle}</div>`}</div>${body}</div>`;
const product = (name, offers, more = {}) => ({
  "@type": "Product",
  name,
  offers: offers.map(([label, price, extra]) => ({
    "@type": "Offer",
    name: label,
    price: String(price),
    priceCurrency: "CZK",
    ...extra,
  })),
  ...more,
});
const page = (h1, body, products, head = "") =>
  `<!doctype html><html lang="cs"><head><meta charset="utf-8"><title>${h1}</title>${head}<style>[hidden]{display:none}</style>
<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@type": "ProductGroup", name: "Nabídka", hasVariant: products })}</script></head><body><main><h1>${h1}</h1>${body}</main></body></html>`;

async function open(html, use) {
  const opened = await openFixture(browser, "desktop", html, "/osobni/test");
  try {
    return await use(opened.page, async () => run(await collect(opened.page, collector.script)));
  } finally {
    await opened.context.close();
  }
}
const run = (snapshot) => ({ snapshot, report: analyzeSnapshot(analyzer, snapshot) });
const capture = (html) => open(html, (_, scan) => scan());
const pick = ({ report }, rule) =>
  report.results
    .filter((r) => r.ruleId === rule && r.offerId)
    .map((r) => [report.entities.find((e) => e.id === r.offerId).fields.name[0].value, r.status]);
const amounts = (result) => pick(result, "OFFER.AMOUNT");
const statuses = (result, rule = "OFFER.AMOUNT") => pick(result, rule).map((x) => x[1]);
const count = (list, status) => list.filter((x) => x === status).length;
const editOffers = (snapshot, change) => {
  const copy = structuredClone(snapshot);
  const block = copy.blocks.find((b) => b.kind === "JSON-LD");
  const data = JSON.parse(block.raw);
  change(data.hasVariant);
  block.raw = JSON.stringify(data);
  return run(copy);
};

// ------------------------------------------------- two modes × two phases
const terms = (name, [first, next, bundleFirst, bundleNext]) => [
  [`${name} – běžná cena na prvních 4 měsíce`, first],
  [`${name} – běžná cena od 5. měsíce`, next],
  [
    `${name} – zvýhodněná cena na prvních 4 měsíce v balíčku O2 Spolu (sleva z běžné ceny ${first} Kč)`,
    bundleFirst,
  ],
  [
    `${name} – zvýhodněná cena od 5. měsíce v balíčku O2 Spolu (sleva z běžné ceny ${next} Kč)`,
    bundleNext,
  ],
];
const legal = "sleva platí na prvních 4 měsíců";
const phaseCard = (title, [first, next, bundleFirst, bundleNext], note = legal) =>
  card(
    title,
    compared(
      [
        box(`${bundleNext} Kč`, `${bundleFirst} Kč`, "v balíčku O₂ Spolu"),
        box(`${next} Kč`, `${first} Kč`, "samostatně"),
      ],
      note,
    ),
  );
const A = [410, 610, 310, 510],
  B = [410, 710, 310, 610];
const terms4 = (n, p) => terms(n, p).map(([l, v]) => [l.replace("4 měsíce", "4 měsíců"), v]);
const phases = (cards = [A, B], sd = [A, B], names = ["Rychlý 300 Mb/s", "Rychlý 900 Mb/s"]) =>
  page(
    "Rychlý kabel do každé rodiny",
    cards.map((p, i) => phaseCard(names[i], p)).join(""),
    ["Rychlý kabel 300 Mb/s", "Rychlý kabel 900 Mb/s"].map((n, i) => product(n, terms4(n, sd[i]))),
  );

test("four places of a card match four declarations, each amount on its own", async () => {
  const base = await capture(phases());
  assert.deepEqual(statuses(base), Array(8).fill("PASS"));
  assert.deepEqual(statuses(base, "OFFER.PERIOD"), Array(8).fill("PASS"));
  assert.equal(count(statuses(base, "OFFER.CONDITIONS"), "PASS"), 4);
  assert.equal(count(statuses(base, "OFFER.CONDITIONS"), "FAIL"), 0);
  assert.deepEqual(statuses(base, "OFFER.BASIS"), Array(4).fill("PASS"));
  for (let p = 0; p < 2; p++)
    for (let o = 0; o < 4; o++) {
      const changed = editOffers(
        base.snapshot,
        (v) => (v[p].offers[o].price = String(Number(v[p].offers[o].price) + 1)),
      );
      assert.deepEqual(
        statuses(changed),
        Array.from({ length: 8 }, (_, i) => (i === p * 4 + o ? "FAIL" : "PASS")),
      );
    }
});
test("one changed visible amount is one difference", async () => {
  for (let o = 0; o < 4; o++) {
    const changed = await capture(phases([A.map((x, i) => (i === o ? x + 1 : x)), B]));
    assert.deepEqual(
      statuses(changed),
      Array.from({ length: 8 }, (_, i) => (i === o ? "FAIL" : "PASS")),
    );
  }
});
test("equal amounts and declaration order never decide the pairing", async () => {
  const same = [500, 500, 500, 500];
  const base = await capture(phases([same, B], [same, B]));
  assert.equal(count(statuses(base), "PASS"), 8);
  const reversed = editOffers(base.snapshot, (v) => {
    v.reverse();
    for (const p of v) p.offers.reverse();
  });
  assert.equal(count(statuses(reversed), "PASS"), 8);
  const one = editOffers(base.snapshot, (v) => (v[0].offers[2].price = "501"));
  assert.deepEqual(
    amounts(one)
      .filter((x) => x[1] === "FAIL")
      .map((x) => /prvních.*Spolu/.test(x[0])),
    [true],
  );
});
test("swapped modes, phases and products are differences, not matches", async () => {
  const base = await capture(phases());
  const swap = (a, b) => (v) =>
    ([v[0].offers[a].name, v[0].offers[b].name] = [v[0].offers[b].name, v[0].offers[a].name]);
  for (const [a, b] of [
    [0, 1],
    [0, 2],
    [1, 3],
    [2, 3],
  ]) {
    const found = statuses(editOffers(base.snapshot, swap(a, b)));
    assert.equal(count(found.slice(0, 4), "FAIL"), 2, `${a}/${b}`);
    assert.equal(count(found, "PASS"), 6, `${a}/${b}`);
  }
  const variants = editOffers(
    base.snapshot,
    (v) => ([v[0].name, v[1].name] = [v[1].name, v[0].name]),
  );
  assert.equal(count(statuses(variants), "PASS"), 0);
});
test("an incomplete or foreign group proves nothing", async () => {
  const base = await capture(phases());
  const cases = [
    (v) => v[0].offers.pop(),
    (v) => (v[0].offers[1].name = v[0].offers[1].name.replace("od 5.", "od 7.")),
    (v) => (v[0].offers[0].name = v[0].offers[0].name.replace("běžná cena", "akční cena")),
    (v) => (v[0].offers[0].name = v[0].offers[0].name + " pro nové zákazníky"),
    (v) => (v[0].offers[1].name = v[0].offers[0].name),
  ];
  for (const change of cases) {
    const found = statuses(editOffers(base.snapshot, change));
    assert.equal(count(found, "FAIL"), 0, change.toString());
    assert.equal(count(found.slice(-4), "PASS"), 4, "the neighbour keeps its result");
    // The two unlabelled prices lose their proof together.
    assert.equal(count(found.slice(0, 2), "PASS"), 0, change.toString());
  }
  const other = await capture(phases([A, B]).replaceAll(legal, "sleva platí na prvních 6 měsíců"));
  assert.equal(count(statuses(other), "FAIL"), 0);
  assert.equal(count(statuses(other), "PASS"), 0);
});
test("a wrong discount base is reported without touching the price", async () => {
  const base = await capture(phases());
  const wrong = editOffers(
    base.snapshot,
    (v) => (v[0].offers[2].name = v[0].offers[2].name.replace("410 Kč", "411 Kč")),
  );
  assert.deepEqual(statuses(wrong, "OFFER.BASIS"), ["FAIL", "PASS", "PASS", "PASS"]);
  assert.equal(count(statuses(wrong), "PASS"), 8);
});

// ------------------------------------------------------------- identity
test("a shorter card name needs every omitted word proven", async () => {
  const names = (cards, sd, h1 = "Rychlý kabel do každé rodiny") =>
    page(
      h1,
      cards.map((n, i) => phaseCard(n, [A, B][i % 2])).join(""),
      sd.map((n, i) => product(n, terms4(n, [A, B][i % 2]))),
    );
  const paired = async (...x) =>
    count(
      (await capture(names(...x))).report.results
        .filter((r) => r.ruleId === "PRODUCT.IDENTITY" && r.actual?.original)
        .map((r) => r.status),
      "PASS",
    );
  const cards = ["Rychlý 300 Mb/s", "Rychlý 900 Mb/s"];
  assert.equal(await paired(cards, ["Rychlý kabel 300 Mb/s", "Rychlý kabel 900 Mb/s"]), 2);
  assert.equal(
    await paired(cards, ["Rychlý kabel 300 Mb/s Pro", "Rychlý kabel 900 Mb/s Pro"]),
    0,
    "suffix",
  );
  assert.equal(
    await paired(cards, ["Rychlý kabel Firma 300 Mb/s", "Rychlý kabel 900 Mb/s"]),
    1,
    "word of one variant only",
  );
  assert.equal(
    await paired(cards, ["Rychlý optik 300 Mb/s", "Rychlý optik 900 Mb/s"]),
    0,
    "word the page does not know",
  );
  assert.equal(
    await paired(cards, ["Rychlý kabel 350 Mb/s", "Rychlý kabel 950 Mb/s"]),
    0,
    "number",
  );
  assert.equal(
    await paired(
      ["Rychlý 300 Mb/s", "Rychlý 300 Mb/s"],
      ["Rychlý kabel 300 Mb/s", "Rychlý kabel 900 Mb/s"],
    ),
    0,
    "two cards",
  );
  assert.equal(
    await paired(
      cards,
      ["Rychlý bez kabel 300 Mb/s", "Rychlý bez kabel 900 Mb/s"],
      "Rychlý bez kabel",
    ),
    0,
    "negation",
  );
});
test("a product line next to the heading is a name only as a whole", async () => {
  const single = (sub, sd) =>
    page(
      "Datové karty",
      card(
        "7 + 7 GB dat",
        `<div><s>300 Kč</s> <span>200 Kč</span> <span>/ 30 dní</span></div>`,
        sub,
      ),
      [
        product(sd, [
          [`${sd} – běžná cena na 30 dní`, 300],
          [`${sd} – akční cena`, 200],
        ]),
      ],
    );
  assert.deepEqual(statuses(await capture(single("Karta Sedm", "Karta Sedm"))), ["PASS", "PASS"]);
  assert.equal(count(statuses(await capture(single("Karta Sedm Plus", "Karta Sedm"))), "PASS"), 0);
});

// ------------------------------------------------- price block and rates
const plan = (price, offers) =>
  page("Karty", card("Karta Osm", price), [product("Karta Osm", offers)]);
test("one rate behind both amounts, or a limit of the discount only", async () => {
  const offers = [
    ["Karta Osm – běžná cena na 30 dní", 300],
    ["Karta Osm – akční cena", 200],
  ];
  const rate = await capture(
    plan(`<div><s>300 Kč</s> <span>200 Kč</span> <span>/ 30&nbsp;dní</span></div>`, offers),
  );
  assert.deepEqual(statuses(rate), ["PASS", "PASS"]);
  assert.deepEqual(statuses(rate, "OFFER.ROLE"), ["PASS", "PASS"]);
  for (const o of [0, 1])
    assert.deepEqual(
      statuses(editOffers(rate.snapshot, (v) => (v[0].offers[o].price = "250"))),
      [0, 1].map((i) => (i === o ? "FAIL" : "PASS")),
    );
  // Exchanged roles must not be hidden by the equal pair of amounts.
  assert.deepEqual(
    statuses(
      editOffers(
        rate.snapshot,
        (v) => ([v[0].offers[0].price, v[0].offers[1].price] = ["200", "300"]),
      ),
    ),
    ["FAIL", "FAIL"],
  );
  const plain = [
    ["Karta Osm – běžná cena", 300],
    ["Karta Osm – akční cena", 200],
  ];
  const limited = await capture(
    plan(
      `<div><s>300 Kč</s> <strong>200 Kč</strong><div><p>na 12&nbsp;měsíců</p></div></div>`,
      plain,
    ),
  );
  assert.deepEqual(statuses(limited), ["PASS", "UNKNOWN"]);
  const another = await capture(
    plan(`<div><s>300 Kč</s> <span>200 Kč</span> <span>/ 30&nbsp;dní</span></div>`, [
      ["Karta Osm – běžná cena na 28 dní", 300],
      ["Karta Osm – akční cena", 200],
    ]),
  );
  assert.equal(count(statuses(another), "PASS"), 0);
});
test("a price block ends at a second current price or at any other word", async () => {
  const boxOf = async (html) =>
    (await capture(plan(html, []))).snapshot.priceSources.map((p) => p.offer.period);
  assert.deepEqual(await boxOf(`<div><span>300 Kč</span> <span>na 30 dní</span></div>`), [
    "na 30 dní",
  ]);
  assert.deepEqual(
    await boxOf(`<div><span>300 Kč</span><span>200 Kč</span> <span>na 30 dní</span></div>`),
    ["", ""],
  );
  assert.deepEqual(await boxOf(`<div><span>300 Kč</span> <span>platba na 30 dní</span></div>`), [
    "",
  ]);
  assert.deepEqual(await boxOf(`<div><span>300 Kč</span> na 30 dní</div>`), [""]);
});
test("a fee for using the card is not its price", async () => {
  const both = (note) =>
    capture(
      plan(`<div><div><span>90 Kč</span></div><div>20 Kč ${note}</div></div>`, [
        ["Karta Osm – běžná cena za kartu", 90],
      ]),
    );
  assert.deepEqual(statuses(await both("na den při použití karty")), ["PASS"]);
  assert.deepEqual(statuses(await both("online")), ["UNKNOWN"]);
});
test("a rate stated elsewhere must name the product and repeat its amount", async () => {
  const at = (text, attrs = "") =>
    capture(
      page(
        "Karty",
        card("Osm", compared([box("", "300 Kč", "samostatně")], "")) +
          `<section ${attrs}><ul><li>${text}</li></ul></section>`,
        [product("Osm", [["Osm – běžná cena na měsíc", 300]])],
      ),
    );
  assert.deepEqual(statuses(await at("Osm - 300 Kč / měsíčně")), ["PASS"]);
  for (const text of [
    "Osm - 301 Kč / měsíčně",
    "Osm - 300 Kč / ročně",
    "Osm Plus - 300 Kč / měsíčně",
    "300 Kč / měsíčně",
    "Osm - 300 Kč",
  ])
    assert.deepEqual(statuses(await at(text)), ["UNKNOWN"], text);
  assert.deepEqual(statuses(await at("Osm - 300 Kč / měsíčně", "hidden")), ["UNKNOWN"]);
  const wrong = editOffers(
    (await at("Osm - 300 Kč / měsíčně")).snapshot,
    (v) => (v[0].offers[0].price = "299"),
  );
  assert.deepEqual(statuses(wrong), ["FAIL"]);
});

// ------------------------------------------------------------- counters
const counterPage = (value, declared = 110) =>
  page(
    "Televize",
    card(
      "Osm",
      `<div><span class="number d3-show--number">${value}</span> <span>Televizních kanálů</span></div>`,
    ),
    [
      product("Osm", [], {
        additionalProperty: [
          {
            "@type": "PropertyValue",
            name: "Počet kanálů",
            value: `Tarif zahrnuje ${declared} televizních kanálů`,
          },
        ],
      }),
    ],
  );
const animate = (page, from, to, frames) =>
  page.evaluate(
    ([from, to, frames]) =>
      new Promise((done) => {
        const el = document.querySelector(".number");
        let i = 0;
        const step = () => {
          el.textContent = Math.round(from + ((to - from) * ++i) / frames);
          i < frames ? requestAnimationFrame(step) : done();
        };
        requestAnimationFrame(step);
      }),
    [from, to, frames],
  );
const frames = (page, n) =>
  page.evaluate(
    (n) =>
      new Promise((done) => {
        const f = () => (n-- ? requestAnimationFrame(f) : done());
        f();
      }),
    n,
  );
const channels = ({ report }) =>
  report.results.find((r) => r.propertyKey === "channels.total")?.status;
// Issue 13, 06: 45 quiet frames used to count as the end here. They also describe
// a pause, so an unknown animation stays unproven. See tests/issue13/counters.mjs.
test("a counter is decided only after its animation was seen to end", async () => {
  await open(counterPage(0), async (p, scan) => {
    assert.equal(channels(await scan()), "UNKNOWN", "before");
    await animate(p, 0, 58, 20);
    assert.equal(channels(await scan()), "UNKNOWN", "during");
    await animate(p, 58, 110, 20);
    assert.equal(channels(await scan()), "UNKNOWN", "last value just written");
    await frames(p, 45);
    assert.equal(channels(await scan()), "UNKNOWN", "a rest is no proof");
  });
  await open(asServed(counterPage(110)), async (p, scan) => {
    await scan();
    await finish(p);
    const done = await scan();
    assert.equal(channels(done), "PASS", "after");
    assert.equal(
      channels(
        editOffers(
          done.snapshot,
          (v) => (v[0].additionalProperty[0].value = "Tarif zahrnuje 111 televizních kanálů"),
        ),
      ),
      "FAIL",
    );
    // A later change ends the proof, a replaced node has none.
    await animate(p, 110, 90, 5);
    await frames(p, 45);
    assert.equal(channels(await scan()), "UNKNOWN", "restarted");
    await p.evaluate(() => {
      const el = document.querySelector(".number");
      el.replaceWith(Object.assign(el.cloneNode(true), { textContent: "110" }));
    });
    await frames(p, 45);
    assert.equal(channels(await scan()), "UNKNOWN", "replaced");
  });
});
test("a still or once changed number proves no animation", async () => {
  for (const value of [0, 58, 110])
    await open(counterPage(value), async (p, scan) => {
      await scan();
      await frames(p, 45);
      assert.equal(channels(await scan()), "UNKNOWN");
      await p.evaluate(() => (document.querySelector(".number").textContent = "110"));
      await frames(p, 45);
      assert.equal(channels(await scan()), "UNKNOWN", "single write");
    });
});
test("a real zero without an animation stays decidable", async () => {
  const html = counterPage(0, 0).replace(" d3-show--number", "");
  assert.equal(channels(await capture(html)), "PASS");
});

// ----------------------------------------------------- allowances and text
const properties = ({ report }) =>
  Object.fromEntries(
    report.results
      .filter((r) => r.ruleId === "PROPERTY.MATCH")
      .map((r) => [r.propertyKey, r.status]),
  );
const allowance = (html, description) =>
  capture(
    page("Karty", card("Karta Osm", html.map((t) => `<div>${t}</div>`).join("")), [
      product("Karta Osm", [], { description }),
    ]),
  );
test("allowances are compared by meaning and to the end of the statement", async () => {
  const good = properties(
    await allowance(
      ["150 minut volání", "40 SMS", "Sledování na 2 zařízení", "Stahování až 300 Mb/s"],
      "Karta Osm nabízí 150 minut volání a 41 SMS. Rychlost stahování je až 300 Mb/s.",
    ),
  );
  assert.equal(good["minutes.domestic"], "PASS");
  assert.equal(good["messages.count"], "FAIL");
  assert.equal(good["speed.down"], "PASS");
  const foreign = properties(
    await allowance(["150 minut mezinárodního volání"], "150 minut volání"),
  );
  assert.notEqual(foreign["minutes.domestic"], "PASS");
  const limited = properties(await allowance(["150 minut volání o víkendu"], "150 minut volání"));
  assert.notEqual(limited["minutes.domestic"], "PASS");
  const days = properties(await allowance(["5 GB dat na 30 dní"], "5 GB dat na den"));
  assert.notEqual(days["data.domestic"], "PASS");
  const night = properties(
    await allowance(["Stahování až 300 Mb/s v noci"], "Rychlost stahování je až 300 Mb/s."),
  );
  assert.notEqual(night["speed.down"], "PASS");
  const sum = properties(await allowance(["<b>5 GB</b> <b>+ 5 GB</b> dat"], "5 GB dat"));
  assert.notEqual(sum["data.domestic"], "PASS");
});
test("an offer that contradicts its own end date is reported", async () => {
  const dated = (end) =>
    capture(
      plan(`<div><span>300 Kč</span></div>`, [
        ["Karta Osm – akční cena do 30.09.2031", 300, { validThrough: end }],
      ]),
    );
  const rule = ({ report }) =>
    report.results.filter((r) => r.ruleId === "VALIDITY.TEXT").map((r) => r.status);
  assert.deepEqual(rule(await dated("2031-09-30")), ["PASS"]);
  assert.deepEqual(rule(await dated("2032-09-30")), ["FAIL"]);
});
test("a starting price in metadata is the lowest price of the whole offer", async () => {
  const meta = (from, extra = "") =>
    capture(
      page(
        "Karty",
        card("Karta Osm", "<div><span>300 Kč</span></div>") +
          card("Karta Pět", "<div><span>200 Kč</span></div>") +
          extra,
        [
          product("Karta Osm", [["Karta Osm – běžná cena", 300]]),
          product("Karta Pět", [["Karta Pět – běžná cena", 200]]),
        ],
        `<meta name="description" content="Výhodné volání od ${from} Kč">`,
      ),
    );
  const rule = ({ report }) =>
    report.results
      .filter((r) => r.ruleId === "META.MATCH" && r.propertyKey === "price")
      .map((r) => r.status);
  assert.deepEqual(rule(await meta(200)), ["PASS"]);
  assert.deepEqual(rule(await meta(201)), ["FAIL"]);
});
