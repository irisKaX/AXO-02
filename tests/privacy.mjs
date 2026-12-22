import { test } from "node:test";
import assert from "node:assert/strict";
import { privacy } from "../src/collector/privacy.js";
import { amounts } from "../src/collector/prices.js";
import { analyze } from "../extension/analyze.js";

test("legacy URL fields and access_token use the same policy across sources", () => {
  for (const key of [
    "token", "key", "password", "auth", "session", "code", "signature",
    "access_token",
  ]) {
    const secret = "EXAMPLE_VALUE,SECOND;PART";
    const url = "https://example.test/x?" + key + "=" + secret + "&lang=cs";
    const d = privacy().seal({
      url,
      visible: [key + "=SAMPLE_TEXT", secret],
      links: [{ raw: url, url }],
      blocks: [{ kind: "JSON-LD", raw: JSON.stringify({ [key]: "SAMPLE_JSON" }) }],
    });
    assert.equal(d.url, "https://example.test/x?" + key + "=⟦AXO-skryto⟧&lang=cs");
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
