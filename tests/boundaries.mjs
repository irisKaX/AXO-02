// String-level counterparts of tests/boundaries.py: the same decisions must hold
// for attributes, metadata and structured data, which never pass through the DOM.
import { test } from "node:test";
import assert from "node:assert/strict";
import { privacy } from "../src/collector/privacy.js";

const M = "⟦AXO-skryto⟧";
const seal = (data) => privacy().seal({ blocks: [], links: [], ...data });
const alt = (value) => seal({ images: [{ alt: value }] }).images[0].alt;
const url = (url) => seal({ links: [{ raw: url, url }] }).links[0].url;
const jsonld = (obj) =>
  JSON.parse(seal({ blocks: [{ kind: "JSON-LD", raw: JSON.stringify(obj) }] }).blocks[0].raw);

test("A a value on the next line belongs to its label", () => {
  assert.equal(alt("Heslo:\nbluefox lemonfox"), "Heslo:\n" + M);
  assert.equal(alt("Heslo k síti Wi-Fi: bluefox lemonfox"), "Heslo k síti Wi-Fi: " + M);
  assert.equal(alt("Heslo:\nZadejte ho v mobilní aplikaci."), "Heslo:\nZadejte ho v mobilní aplikaci.");
});

test("B public units and credentials", () => {
  for (const value of ["Cena za token: 5 Kč", "Počet tokenů: 1000", "Vstupní tokeny: 1 000", "Price per token: 5 Kč"])
    assert.equal(alt(value), value);
  for (const label of ["Token", "Přístupový token", "access_token", "API token"])
    assert.equal(alt(label + ": 123457"), label + ": " + M);
});

test("C prose after a credential word", () => {
  for (const value of ["Zapomenuté heslo: Nové vám nastavíme na prodejně za 50 Kč.", "Bezpečnostní kód: Najdete ho na zadní straně karty."])
    assert.equal(alt(value), value);
  assert.ok(!alt("Heslo: Vaše nové heslo je bluefox.").includes("bluefox"));
});

test("E a phone directly after an amount", () => {
  for (const [value, expected] of [
    ["Komfort 199 Kč 777 123 456", `Komfort 199 Kč ${M}`],
    ["Komfort 199 €\n777123456", `Komfort 199 €\n${M}`],
    ["Komfort 199 Kč777 123 456", `Komfort 199 Kč${M}`],
    ["Kč 777 123 456", "Kč 777 123 456"],
    ["777 123 456 Kč", "777 123 456 Kč"],
  ])
    assert.equal(alt(value), expected);
});

test("split names in brackets and name/value pairs", () => {
  for (const key of ["card[number]", "birth[number]", "user[card][number]"]) {
    assert.equal(url(`/?${key}=555123&page=3`), `/?${key}=${M}&page=3`);
    assert.equal(jsonld({ [key]: "555123" })[key], M);
  }
  assert.equal(url("/?plan[level]=2&page[number]=3"), "/?plan[level]=2&page[number]=3");
  const pair = (name, value) => jsonld({ "@type": "PropertyValue", name, value });
  assert.equal(pair("access_token", "123457").value, M);
  assert.equal(pair("Cena za token", "5 Kč").value, "5 Kč");
  assert.equal(pair("Počet kanálů", 110).value, 110);
});
