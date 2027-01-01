import test from "node:test";
import assert from "node:assert/strict";
import { analyze } from "../src/analyzer/index.js";
import { snapshot } from "./analyzer/fixture.mjs";

const sources = ["title", "description", "Product.description", "additionalProperty"];
const total = (n) => n + " televizních kanálů celkem";
const family = "Obraz",
  variant = "Rodinná televize";
function inspect(html, declaration, source, options = {}) {
  const name = options.name ?? variant;
  const product = { "@type": "Product", name };
  const meta = [];
  if (source === "Product.description") product.description = declaration;
  else if (source === "additionalProperty")
    product.additionalProperty = [
      {
        "@type": "PropertyValue",
        name: options.label ?? "Počet kanálů",
        value: declaration,
        unitText: options.unitText,
      },
    ];
  else
    meta.push({ key: source, value: options.fullText ? declaration : name + " – " + declaration });
  const areas = { main: "body", product: "card" };
  const scope = { areas, headingId: "heading" };
  const nodes = { card: { tag: "article", parentId: "body" } };
  const visible = (typeof html === "string" ? [{ value: html }] : html).map(
    ({ parentId = "card", ...data }, i) => {
      const nodeId = "text" + (i + 1);
      nodes[nodeId] = { tag: "span", parentId };
      return { ...scope, nodeId, ...data };
    },
  );
  const raw = snapshot({
    nodes,
    meta,
    headings: [
      { level: 1, text: family },
      { level: 2, text: name, areas, nodeId: "heading" },
    ],
    visible,
    blocks: [
      {
        kind: "JSON-LD",
        raw: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "ProductGroup",
          hasVariant: [product],
        }),
      },
    ],
  });
  const report = analyze({ inputVersion: "1.0", snapshot: raw });
  const rule = meta.length ? "META.MATCH" : "PROPERTY.MATCH";
  const checks = report.results.filter(
    (r) => r.ruleId === rule && r.propertyKey?.startsWith(options.family ?? "channels."),
  );
  for (const item of checks) {
    assert.ok(item.reasonCode && item.explanation && item.evidenceIds.length);
    assert.ok(item.evidenceIds.every((id) => report.evidence.some((e) => e.id === id)));
  }
  return checks;
}

function uncertain(rows) {
  return (
    rows.some((r) => r.status === "UNKNOWN") &&
    !rows.some((r) => r.status === "PASS" || r.status === "FAIL")
  );
}
function decisive(rows, key, expected, actual) {
  const findings = rows.filter((r) => r.propertyKey === key);
  assert.equal(findings.length, 1, key);
  const [r] = findings;
  assert.equal(r.status, expected === actual ? "PASS" : "FAIL", key + " " + r.reasonCode);
  assert.equal(r.expected.normalized, String(expected));
  assert.equal(r.actual.normalized, String(actual));
  assert.ok(r.actual.evidenceIds.length && r.expected.evidenceIds.length);
}

// Aggregate failures across the entire matrix so one error cannot hide the
// opposite direction, a second source or a coincidental numerical match.
for (const phrase of [
  "# kanálů (HD)",
  "# kanálů dostupných v HD",
  "# kanálů s českým dabingem",
  "# kanálů navíc",
  "o # kanálů více",
]) {
  test("Review: total is not comparable to " + phrase, () => {
    const failures = [];
    for (const n of [25, 110])
      for (const source of sources) {
        const altered = phrase.replace("#", n);
        for (const [html, text] of [
          [total(110), altered],
          [altered, total(110)],
        ]) {
          const rows = inspect(html, text, source);
          if (!uncertain(rows)) failures.push([html, text, source, rows.map((r) => r.status)]);
        }
      }
    assert.deepEqual(failures, []);
  });
}

test("Unclassified restrictions and changes in either direction are not totals", () => {
  for (const phrase of [
    "17 kanálů určených pouze pro školy",
    "17 kanálů bez reklam",
    "17 kanálů (pouze pro předplatitele)",
    "17 kanálů s možností nahrávání",
    "17 kanálů vysílaných ve znakovém jazyce",
    "17 kanálů, které mají titulky",
    "Pro klienty z Prahy je dostupných 17 kanálů",
    "V němčině nabízíme 17 kanálů",
    "Přidáváme dalších 17 kanálů",
    "Přibylo 17 kanálů",
    "Nabídka se rozšíří o 17 kanálů",
    "O 17 kanálů méně",
    "17 kanálů ubylo",
    "Vyřadíme 17 kanálů",
    "Přibližně 17 kanálů",
    "17 kanálů (odhadem)",
    "17 kanálů nebo více",
  ])
    for (const source of sources)
      for (const number of [17, 43]) {
        const other = total(number);
        for (const [html, text] of [
          [phrase, other],
          [other, phrase],
        ])
          assert.ok(
            uncertain(inspect(html, text, source, { name: "Vzdušná televize" })),
            phrase + " " + source,
          );
      }
});

test("Scope can be stated before or after a count, in parentheses or by a matching field label", () => {
  for (const source of sources)
    for (const n of [18, 26]) {
      for (const text of [
        "18 kanálů (HD)",
        "V HD je dostupných 18 kanálů",
        "18 kanálů dostupných v rozlišení HD",
        "18 televizních kanálů (v HD)",
      ]) {
        decisive(inspect(text, n + " HD kanálů", source), "channels.hd", 18, n);
        decisive(inspect(n + " HD kanálů", text, source), "channels.hd", n, 18);
      }
      decisive(
        inspect("V rozlišení 4K nabízíme 18 kanálů", n + " kanálů (4K)", source),
        "channels.4k",
        18,
        n,
      );
      decisive(
        inspect("18 kanálů s českým dabingem", n + " kanálů s českým dabingem", source),
        "channels.dubbing.cs",
        18,
        n,
      );
    }
  decisive(
    inspect("18 HD kanálů", 22, "additionalProperty", { label: "Počet kanálů (HD)" }),
    "channels.hd",
    18,
    22,
  );
});

test("A change of the subtotal, total or word order changes only the relevant result", () => {
  const text = (all, hd, reverse) => {
    const facts = [total(all), hd + " kanálů (HD)", "o 9 kanálů více"];
    return (reverse ? facts.reverse() : facts).join(", ");
  };
  for (const source of sources)
    for (const reverse of [false, true])
      for (const [a, b, x, y] of [
        [110, 110, 25, 25],
        [110, 108, 25, 25],
        [150, 140, 38, 38],
        [71, 71, 22, 17],
      ]) {
        const rows = inspect(text(a, x, reverse), text(b, y, !reverse), source);
        decisive(rows, "channels.total", a, b);
        decisive(rows, "channels.hd", x, y);
        assert.equal(rows.filter((r) => r.status === "FAIL").length, a === b && x === y ? 0 : 1);
      }
});

test("Total controls survive distinct positive wording without requiring the word celkem", () => {
  for (const source of sources)
    for (const [a, b] of [
      [110, 110],
      [110, 108],
      [150, 140],
      [64, 72],
    ]) {
      const rows = inspect(
        "Součástí tarifu je " + a + " televizních kanálů",
        "Tarif zahrnuje " + b + " televizních kanálů.",
        source,
      );
      decisive(rows, "channels.total", a, b);
    }
});

test("Split HTML proof is required even if a different leaf contains the entire number and noun", () => {
  for (const source of sources)
    for (const [main, restriction, combined] of [
      ["23", "kanálů (HD)", "23 kanálů (HD)"],
      ["23", "kanálů", "23 kanálů navíc"],
      ["23 kanálů", "navíc", "23 kanálů navíc"],
      ["23 kanálů", "s českým dabingem", "23 kanálů s českým dabingem"],
      ["23 kanálů", "o", "o 23 kanálů více"],
    ]) {
      const html = [
        { value: combined, aggregates: ["visible:3", "visible:2"] },
        { value: main, parentId: "text1" },
        { value: restriction, parentId: "text1" },
      ];
      assert.ok(uncertain(inspect(html, total(23), source)), source + " " + combined);
    }
});

test("Removing the distinguishing proof cannot strengthen a match with a different subtotal", () => {
  for (const source of sources) {
    const html = "32 kanálů dostupných v HD";
    decisive(inspect(html, "32 kanálů (HD)", source), "channels.hd", 32, 32);
    for (const text of [
      "32 kanálů",
      "32 kanálů (4K)",
      "32 kanálů (HD i 4K)",
      "32 kanálů (vybraná kvalita)",
    ]) {
      assert.ok(uncertain(inspect(html, text, source)), text);
    }
  }
});

test("Data allowance is not a top-up, a regional allowance, a cap or a subscriber benefit", () => {
  const opts = { name: "Mobilní síť", family: "data.", label: "Data" };
  for (const source of sources) {
    decisive(inspect("10 GB", "10 GB", source, opts), "data.domestic", 10, 10);
    for (const text of [
      "10 GB navíc",
      "10 GB (v EU)",
      "10 GB pouze na víkend",
      "alespoň 10 GB",
      "o 2 GB méně",
    ])
      for (const [html, claim] of [
        ["10 GB", text],
        [text, "10 GB"],
      ])
        assert.ok(uncertain(inspect(html, claim, source, opts)), source + " " + text);
  }
});
test("Speed direction, increase and cap must not be inferred from equal values", () => {
  const opts = { name: "Optická linka", family: "speed.", label: "Stahování" };
  for (const source of sources) {
    decisive(
      inspect("Stahování: 75 Mbit/s", "Stahování: 65 Mbit/s", source, opts),
      "speed.down",
      75,
      65,
    );
    for (const text of [
      "Stahování: 75 Mbit/s navíc",
      "Rychlost stahování až 75 Mb/s",
      "Stahování: 75 Mb/s jen v noci",
      "Odesílání: 75 Mbit/s",
    ])
      for (const [html, claim] of [
        ["Stahování: 75 Mbit/s", text],
        [text, "Stahování: 75 Mbit/s"],
      ])
        assert.ok(uncertain(inspect(html, claim, source, opts)), source + " " + text);
  }
});

test("Only a verified subject can be factored out of an unpunctuated clause", () => {
  for (const name of ["Rodinná televize", "Balíček Extra"])
    for (const source of sources) {
      const opts = { name, fullText: true };
      const card = name + " nabízí 110 kanálů";
      decisive(inspect(card, name + " 110 kanálů", source, opts), "channels.total", 110, 110);
      decisive(
        inspect(card, name + " nabízí 108 kanálů", source, opts),
        "channels.total",
        110,
        108,
      );
      assert.ok(uncertain(inspect(card, name + " pouze pro zaměstnance 108 kanálů", source, opts)));
    }
});
test("A split quantity needs all of its siblings in the same recorded phrase", () => {
  for (const source of sources) {
    const html = [
      { value: "25 kanálů (HD)", aggregates: ["visible:3", "visible:4", "visible:2"] },
      { value: "25", parentId: "text1" },
      { value: "kanálů", parentId: "text1" },
      { value: "(HD)", parentId: "text1" },
    ];
    decisive(inspect(html, "25 HD kanálů", source), "channels.hd", 25, 25);
    assert.ok(uncertain(inspect(html, "25 kanálů", source)));
    html[3].visibility = { state: "collapsed", collapsed: true };
    assert.ok(uncertain(inspect(html, "25 HD kanálů", source)));
  }
});
test("Combined clauses, caps and data scopes remain independent of clause order", () => {
  for (const source of ["title", "description", "Product.description"]) {
    const opts = { name: "Síť Plus", family: "data." };
    const home = "10 GB dat v ČR";
    const eu = "5 GB dat v EU";
    const rows = inspect(home + " a " + eu, eu + " a " + home, source, opts);
    decisive(rows, "data.domestic", 10, 10);
    decisive(rows, "data.roaming", 5, 5);
    const rate = { name: "Vláknová síť", family: "speed." };
    const speeds = inspect(
      "Stahování až 50 Mb/s a odesílání až 10 Mb/s",
      "Odesílání až 10 Mb/s a stahování až 47 Mb/s",
      source,
      rate,
    );
    decisive(speeds, "speed.up", 10, 10);
    decisive(speeds, "speed.down", 50, 47);
  }
});
test("Unknown, contradictory or comparative qualifiers stay attached to their own number", () => {
  for (const text of [
    "31 kanálů (pouze vybrané)",
    "31 regionálních kanálů",
    "31 kanálů (HD, 4K)",
    "31 kanálů (pro děti a dospělé)",
    "31 kanálů nad rámec balíčku",
    "O 31 kanálů méně",
    "31 kanálů a více, 5 v HD",
  ]) {
    for (const source of sources)
      assert.ok(uncertain(inspect(total(31), text, source)), text + " " + source);
  }
});

test("A scope rejection cites both the actual declaration and the competing HTML evidence", () => {
  for (const source of sources)
    for (const [html, text, key, n] of [
      ["96 kanálů", "12 kanálů (HD)", "channels.total", "96"],
      ["12 kanálů (HD)", "96 kanálů", "channels.hd", "12"],
      ["19 kanálů navíc", "96 kanálů", "channels.increase", "19"],
    ]) {
      const rows = inspect(html, text, source);
      const rejected = rows.find(
        (r) => r.reasonCode === "UNVERIFIED_SCOPE" && r.actual.state !== "absent",
      );
      assert.equal(rejected?.status, "UNKNOWN");
      const reference = rejected.context.htmlScopes.find((c) => c.propertyKey === key);
      assert.equal(reference.normalized, n);
      assert.ok(reference.evidenceIds.length && rejected.actual.evidenceIds.length);
      assert.ok(
        [...reference.evidenceIds, ...rejected.actual.evidenceIds].every((id) =>
          rejected.evidenceIds.includes(id),
        ),
      );
    }
});
test("A number on an increment label does not prove a shared baseline", () => {
  for (const label of ["Počet kanálů navíc", "Počet odebraných kanálů"]) {
    for (const value of [8, 12])
      assert.ok(uncertain(inspect(label + ": 12", value, "additionalProperty", { label })));
  }
});
test("An explicit unit label retains its own restrictions", () => {
  const results = inspect("112 kanálů", 112, "additionalProperty", { unitText: "kanálů v HD" });
  assert.ok(uncertain(results));
});

test("Punctuation alone does not turn a qualifier into an independent claim", () => {
  for (const source of sources) {
    for (const text of [
      "31 kanálů, dostupných v HD",
      "31 kanálů – pro děti",
      "31 kanálů, pouze ve vybraných oblastech",
      "31 kanálů – včetně češtiny",
    ])
      assert.ok(uncertain(inspect(total(31), text, source)), text + " " + source);
    decisive(inspect("31 kanálů – dostupných v HD", "30 HD kanálů", source), "channels.hd", 31, 30);
  }
});
test("A narrow condition on the label constrains an otherwise plain number", () => {
  for (const label of ["Stahování pouze v noci", "Stahování přes Wi-Fi", "Stahování a odesílání"])
    assert.ok(
      uncertain(
        inspect("Stahování: 75 Mbit/s", "75 Mbit/s", "additionalProperty", {
          family: "speed.",
          label,
        }),
      ),
      label,
    );
});

test("a measured interval has two endpoints and cannot turn into a point or ceiling", () => {
  for (const source of sources) {
    for (const text of ["20–35 kanálů", "20 až 35 kanálů", "od 20 do 35 kanálů"]) {
      const same = inspect("20–35 kanálů", text, source);
      decisive(same, "channels.total", "20–35", "20–35");
      assert.equal(same.find((r) => r.propertyKey === "channels.total").actual.qualifier, "range");
      for (const other of ["35 kanálů", "až 35 kanálů", "35–20 kanálů", "20–35 HD kanálů"]) {
        assert.ok(uncertain(inspect(other, text, source)), other);
        assert.ok(uncertain(inspect(text, other, source)), other);
      }
    }
    const opts = { name: "Datový balíček", label: "Data", family: "data." };
    decisive(inspect("5–10 GB", "6–10 GB", source, opts), "data.domestic", "5–10", "6–10");
    decisive(inspect("5–10 GB", "5–12 GB", source, opts), "data.domestic", "5–10", "5–12");
  }
});
test("a prefix qualifier is not discarded at a dash, comma or abbreviation", () => {
  for (const source of sources) {
    for (const prefix of [
      "HD – ",
      "Pro děti – ",
      "Přírůstek — ",
      "Max. ",
      "Cca. ",
      "Pouze pro děti, ",
      "Min. ",
      "Exkluzivně – ",
    ]) {
      const text = prefix + "25 kanálů";
      assert.ok(uncertain(inspect(total(110), text, source)), text);
      assert.ok(uncertain(inspect(text, total(25), source)), text);
    }
    decisive(inspect("HD – 25 kanálů", "23 kanálů (HD)", source), "channels.hd", 25, 23);
  }
});
test("a number in a sibling qualifier is not a second measurement", () => {
  for (const source of sources)
    for (const suffix of ["v rozlišení 8K", "v kvalitě 1080p", "s 7denním archivem", "od 18 let"]) {
      const html = [
        { value: "25 kanálů " + suffix, aggregates: ["visible:3", "visible:2"] },
        { value: "25 kanálů", parentId: "text1" },
        { value: suffix, parentId: "text1" },
      ];
      for (const n of [25, 110]) assert.ok(uncertain(inspect(html, total(n), source)), suffix);
    }
});
