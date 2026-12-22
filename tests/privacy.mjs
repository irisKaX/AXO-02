import { test } from "node:test";
import assert from "node:assert/strict";
import { privacy } from "../src/collector/privacy.js";
import { amounts } from "../src/collector/prices.js";
import { analyze } from "../extension/analyze.js";

test("legacy URL fields and access_token use the same policy across sources", () => {
  for (const key of [
    "token",
    "key",
    "password",
    "auth",
    "session",
    "code",
    "signature",
    "access_token",
  ]) {
    const secret = "EXAMPLE_VALUE,SECOND;PART";
    const url = "https://example.test/x?" + key + "=" + secret + "&lang=cs";
    const d = privacy().seal({
      url,
      visible: [key + "=SAMPLE_TEXT", secret],
      links: [{ raw: url, url }],
      blocks: [
        { kind: "JSON-LD", raw: JSON.stringify({ [key]: "SAMPLE_JSON" }) },
      ],
    });
    assert.equal(
      d.url,
      "https://example.test/x?" + key + "=⟦AXO-skryto⟧&lang=cs",
    );
    assert.equal(d.links[0].private, true);
    assert.equal(JSON.parse(d.blocks[0].raw)[key], d.redaction.marker);
    assert.doesNotMatch(JSON.stringify(d), /EXAMPLE_VALUE|SECOND|PART|SAMPLE_/);
  }
});

test("private addresses get scan-local aliases, not hashes or URL-derived identifiers", () => {
  const p = privacy();
  const inputs = [
    "mailto:a@example.com",
    "mailto:b@example.com",
    "mailto:a@example.com",
    "tel:+420777123456",
    "tel:+420777123457",
    "https://example.test/x?access_token=SYNTHETIC_ABC",
    "https://example.test/x?access_token=SYNTHETIC_XYZ",
    "https://example.test/x?access_token=SYNTHETIC_XYZ",
  ];
  const links = inputs.map((url) => ({
    raw: url,
    url,
    addressId: p.addressId(url),
  }));
  const d = analyze(
    p.seal({
      url: "https://example.test",
      links,
      headings: [],
      blocks: [],
      images: [],
      meta: [],
    }),
  );
  assert.equal(d.unique, 6);
  assert.ok(
    d.links.every(
      (l) => l.private && !l.target && l.url.includes(d.redaction.marker),
    ),
  );
  assert.equal(d.links[2].addressId, d.links[0].addressId);
  assert.notEqual(d.links[0].addressId, d.links[1].addressId);
  assert.doesNotMatch(JSON.stringify(d), /SYNTHETIC|77712345|example.com/);
});
test("redact before serializing all source and derived fields; preserve valid raw JSON", () => {
  const p = privacy();
  const raw = JSON.stringify({
    access_token: "SYNTHETIC_secret",
    description: "SYNTHETIC_secret",
    phone: 420777123456,
    name: "text 777123456",
    url: "https://a/?token=OTHER_secret",
  });
  const plain = ' { "name" : "199 Kč" } ';
  const d = p.seal({
    url: "https://a/#ACCESS_TOKEN=other_secret",
    links: [],
    visible: [
      "access_token: SYNTHETIC_secret",
      "phone +420777123456",
      "SYNTHETIC_secret",
      "https://a/?access%5ftoken=ENCODED_secret",
      "Bearer BEAR_secret",
      "https://a/?next=access_token%3DREDIR_secret",
    ],
    blocks: [raw, plain, '{"token":"INVALID_secret"'].map((raw) => ({
      kind: "JSON-LD",
      raw,
    })),
    meta: ["tel:+420777123456", "?TOKEN=OTHER_secret"],
  });
  assert.doesNotMatch(JSON.stringify(d), /secret|777123456/i);
  assert.equal(JSON.parse(d.blocks[0].raw).access_token, d.redaction.marker);
  assert.equal(d.blocks[1].raw, plain);
  assert.equal(d.redaction.applied, true);
});
test("price matches keep spelling and units, including Czech non-breaking separators", () => {
  const s = "1\u00a0299\u00a0Kč a 199,- Kč a 129,90 CZK, 1\u202f234,56 EUR";
  assert.deepEqual(
    amounts(s).map((m) => [m.raw, m.amount, m.currency]),
    [
      ["1\u00a0299\u00a0Kč", "1299", "CZK"],
      ["199,- Kč", "199", "CZK"],
      ["129,90 CZK", "129.90", "CZK"],
      ["1\u202f234,56 EUR", "1234.56", "EUR"],
    ],
  );
});

test("typed JSON preserves offers and IDs, protects encoded keys, duplicates and nested credentials", () => {
  const doc =
    '{"name":"Comfort","sku":"777123456","gtin13":"1234567890123","price":199,"promo-code":2026,"url":"https://www.o2.cz/reset/NO_COPY","url":"https://www.o2.cz/oneplay","nested":{"@type":"Offer","offers":[{"price":0,"valid":true}]}}';
  const secret =
    '{"url":"https://www.o2.cz/?token=NO_COPY","url":"https://www.o2.cz/plain","price":0}';
  const escaped = '{"access\\u005ftoken":"NO_COPY","offers":[{"price":199}]}';
  const d = privacy().seal({
    blocks: [doc, secret, escaped].map((raw) => ({ kind: "JSON-LD", raw })),
    links: [],
  });
  assert.deepEqual(JSON.parse(d.blocks[0].raw), JSON.parse(doc));
  assert.doesNotMatch(JSON.stringify(d), /NO_COPY/);
  assert.equal(JSON.parse(d.blocks[2].raw).offers[0].price, 199);
});
test("sensitive fragments, nonstandard URL forms, and embedded URLs are not copied", () => {
  for (const raw of [
    "/?token=FIRST&userToken=LINE_SECRET",
    "/?token[]=LINE_SECRET",
    "/#?ref=abc&reset_token=LINE_SECRET",
    "/reset-password/LINE_SECRET",
    "/one?next=https%3A%2F%2Fwww.o2.cz%2Ffoo%3Fsid%3DLINE_SECRET",
    "/?access%09_token=LINE_SECRET",
    "/?access.token=LINE_SECRET",
    "https://www.o2.cz/#/verify/LINE_SECRET",
    "https://www.o2.cz/path?info=Authorization%3A%20Basic%20LINE_SECRET",
    "https://www.o2.cz/path?next=abc%3FphpSessid%3DLINE_SECRET",
    "Viz https://www.o2.cz/z?lang=en&password=LINE_SECRET",
    "Heslo: abc; LINE_SECRET",
    "Bearer LINE_SECRET",
    "Authorization: Basic LINE_SECRET",
    'Poznámka: password: "value, LINE_SECRET"',
    'heslo = abc\\", LINE_SECRET',
    "/?%2572eset_token=LINE_SECRET",
    "/?tok%65n%5B%5D=LINE_SECRET",
    "/?/reset/LINE_SECRET",
    "/?jwt=LINE_SECRET&sig=LINE_SECRET",
    "https://www.o2.cz/a?part=123#/reset/LINE_SECRET",
  ]) {
    const d = privacy().seal({ blocks: [], links: [], visible: [raw] });
    assert.ok(!JSON.stringify(d).includes("LINE_SECRET"), raw);
  }
});
test("URLs with a private query retain the site for safe internal classification", () => {
  const raw = "https://www.o2.cz/osobni";
  const d = analyze(
    privacy().seal({
      url: "https://www.o2.cz/?u=a%40b.cz&lang=cs",
      links: [{ url: raw, raw }],
      headings: [],
      blocks: [],
      meta: [],
      images: [],
    }),
  );
  assert.equal(d.links[0].kind, "Interní");
  assert.equal(d.links[0].target, raw);
  assert.equal(d.url, "https://www.o2.cz/?u=⟦AXO-skryto⟧&lang=cs");
});
test("an opaque credential learned from a later JSON URL cannot leak through earlier fields", () => {
  const raw = JSON.stringify({
    name: "Oneplay",
    description: "COPY_SECRET",
    url: "https://www.o2.cz/?access_token=COPY_SECRET",
  });
  const data = privacy().seal({
    blocks: [{ kind: "JSON-LD", raw }],
    links: [],
  });
  assert.equal(JSON.parse(data.blocks[0].raw).name, "Oneplay");
  assert.doesNotMatch(JSON.stringify(data), /COPY_SECRET/);
});
