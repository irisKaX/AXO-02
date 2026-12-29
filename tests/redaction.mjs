// Variants of the 1.1.1 re-review findings. Values are synthetic. Unlike the
// first suite these are classes of input: add siblings of a reported example.
import { test } from "node:test";
import assert from "node:assert/strict";
import { privacy } from "../src/collector/privacy.js";
import { amounts } from "../src/collector/prices.js";

const M = "⟦AXO-skryto⟧";
const V = "S3CRETval99x";
const seal = (data) => privacy().seal({ blocks: [], links: [], ...data });
const text = (value) => seal({ visible: [{ value }] }).visible[0].value;
const url = (url) => seal({ links: [{ raw: url, url }] }).links[0].url;
const jsonld = (obj) =>
  JSON.parse(
    seal({ blocks: [{ kind: "JSON-LD", raw: JSON.stringify(obj) }] }).blocks[0]
      .raw,
  );

const names =
  `x-api-key x_api_key apiKey user-password userPassword user_password
  new_password password_confirm pwd passwd passphrase subscription-key
  Ocp-Apim-Subscription-Key secret_key private_key privateKey access_key
  AWSAccessKeyId X-Amz-Credential X-Amz-Signature auth_code authcode
  oauth_verifier code_verifier client_assertion client-secret otp pin
  SAMLResponse SAMLRequest session_key user_session sessid ASP.NET_SessionId
  connect.sid token_hash tokens token1 csrf xsrf csrf-token nonce login_hint
  username access-token refresh_token id_token X-Auth-Token`
    .trim()
    .split(/\s+/);

test("N2 compound credential names are protected in URLs, text and JSON", () => {
  for (const name of names) {
    assert.ok(!url(`/x?${name}=${V}`).includes(V), "URL " + name);
    assert.ok(!text(`${name}=${V}`).includes(V), "text= " + name);
    assert.ok(!text(`${name}: ${V}`).includes(V), "text: " + name);
    assert.equal(jsonld({ [name]: V })[name], M, "JSON " + name);
  }
});

test("N3 ordinary names that merely resemble credentials are kept", () => {
  for (const name of [
    "promo-code",
    "productCode",
    "zip_code",
    "countryCode",
    "keyword",
    "author",
    "authority",
    "passenger",
    "secretary",
    "signal",
    "sidebar",
    "phone_model",
    "pinterest",
  ]) {
    assert.equal(url(`/x?${name}=Komfort`), `/x?${name}=Komfort`);
    assert.equal(jsonld({ [name]: "Komfort" })[name], "Komfort");
    assert.equal(text(`${name}: Komfort`), `${name}: Komfort`);
  }
});

test("N2 tokens, contacts and identifiers without a label", () => {
  const jwt = "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0." + V;
  for (const [value, needle] of [
    [jwt, V],
    ["Váš token je " + jwt + " a tarif Komfort", V],
    ["777–123–456", "456"],
    ["777—123—456", "456"],
    ["777‑123‑456", "456"],
    ["Volejte 777\u2009123\u2009456", "456"],
    ["800&nbsp;02&nbsp;02&nbsp;02", "02"],
    ["(+420) 777 123 456", "777"],
    ["+49 151 23456789", "23456789"],
    ["+4915112345678", "5112345678"],
    ["+48 501 234 567", "501"],
    ["jiří.novák@example.cz", "novák"],
    ["jiří.novák@example.cz", "jiří"],
    ["o’neil@example.cz", "neil"],
    ["skype:+420777123456?call", "777"],
    ["ftp://user:" + V + "@example.cz/a", V],
    ["Karta 4111-1111-1111-1111", "1111"],
    ["DE89 3704 0044 0532 0130 00", "3704"],
    ["AKIAIOSFODNN7EXAMPLE", "IOSF"],
    ["Vaše nové heslo je: modrypes", "modrypes"],
    ["Přístupový kód: modrypes", "modrypes"],
    ["Ověřovací kód: 482913", "482913"],
    ["PIN kód: 1234", "1234"],
    ["PUK: 12345678", "12345678"],
    ["Kód (CVV): 123", "123"],
    ["PASSWORD：modrypes", "modrypes"],
    ["Číslo karty: 4111 1111 1111 1112", "1111"],
  ])
    assert.ok(!text(value).includes(needle), value);
  for (const path of [
    "/kontakt/777123456",
    "/kontakt/777-123-456",
    "/u/+420777123456",
    "/u/%2B420777123456",
    "/profil/420777123456",
    "/cb/" + jwt,
    "/reset-password/" + V,
    "/verify-email/" + V,
    "/a;jsessionid=" + V,
  ]) {
    const result = url("https://www.o2.cz" + path);
    assert.ok(result.startsWith("https://www.o2.cz/"));
    assert.doesNotMatch(result, /777|S3CRET/, path);
  }
});

test("N3 public text, models and identifiers survive unchanged", () => {
  for (const value of [
    "Basic tarif za 99 Kč",
    "Basic Internet",
    "O2 Basic Internet 499 Kč",
    "Basic 10 GB",
    "Televize TV55 Hisense smart s úhlopříčkou 139 cm",
    "Notebook HP15 s procesorem Intel Core",
    "EAN: 8591234567890",
    "EAN 8591234567890",
    "Code: Komfort za 199 Kč",
    "Phone: Samsung Galaxy S24",
    "Mobile: 5G síť",
    "Key: value",
    "Session: odpolední blok",
    "Auth: ne",
    "Signature: limitovaná edice",
    "Heslo roku: svoboda",
    "Za 1M tokenů: 10 Kč",
    "Victoria's Secret: parfém za 199 Kč",
    "Barva: černá, kód: SM-S921B",
    "Poměr 16:9, rozlišení 1920x1080",
    "Rychlost 100 250 500 Mb/s",
    "Rychlost 200/300/400 Mb/s",
    "499 599 699 Kč",
    "Otevřeno 2026-12-22 08:00",
    "Zapomněli jste heslo? Obnovte ho v aplikaci.",
    "/img/logo@2x.png",
    "Čas 1766400000000",
  ])
    assert.equal(text(value), value);
});

test("N3 only the sensitive part of longer text is hidden", () => {
  for (const [value, expected] of [
    [
      "E-mail: info@o2.cz. Tarif Komfort za 199 Kč",
      `E-mail: ${M}. Tarif Komfort za 199 Kč`,
    ],
    ["Tel: 800 02 02 02 nebo cena 199 Kč", `Tel: ${M} nebo cena 199 Kč`],
    [
      '<p>Volejte <a href="tel:+420800020202">800&nbsp;02&nbsp;02&nbsp;02</a>.</p><p>Komfort</p>',
      `<p>Volejte <a href="tel:${M}">${M}</a>.</p><p>Komfort</p>`,
    ],
    ["Komfort\nHeslo: abc, def\nMaximum", `Komfort\nHeslo: ${M}\nMaximum`],
    ["Tarif Komfort, heslo: abc", `Tarif Komfort, heslo: ${M}`],
    [
      "Viz https://www.o2.cz/a?token=XYZ&b=1 a cena 199 Kč",
      `Viz https://www.o2.cz/a?token=${M}&b=1 a cena 199 Kč`,
    ],
  ])
    assert.equal(text(value), expected);
  const answer = "Zavolejte na 800 123 456. ".padEnd(1600, "Text odpovědi. ");
  assert.equal(
    jsonld({ acceptedAnswer: { text: answer } }).acceptedAnswer.text,
    answer.replace("800 123 456", M),
  );
});

test("N3 addresses keep every public part", () => {
  for (const value of [
    "/img/1766400000000.webp",
    "/a.webp?v=1766400000000",
    "/p/8591234567890",
    "/img/fc490ca45c00b1249bbe3554a4fdf6fb.webp",
    "/img/ad61ab143223efbc24c7d2583be69251.webp",
    "/img/6f1e1b0a-3c5d-4e2f-9a1b-123456789012.webp",
    "/img/karta@2x.png",
    "/auth",
    "/clanek/session",
    "https://vimeo.com/777123456",
  ])
    assert.equal(url(value), value);
  assert.equal(
    url("https://www.o2.cz/osobni/reset/ABC/DEF?x=1#kotva"),
    `https://www.o2.cz/osobni/reset/${M}?x=1#kotva`,
  );
});

test("N3 image data is binary, not prose", () => {
  let seed = 7;
  const bytes = Uint8Array.from({ length: 30000 }, () => {
    seed = (seed * 48271) % 2147483647;
    return seed & 255;
  });
  for (let i = 0; i < 12; i++) {
    const src =
      "data:image/png;base64," +
      Buffer.from(bytes.subarray(i * 100)).toString("base64");
    const css = `url("${src}"), url("/a.png?token=${V}"), url("/b.png")`;
    const d = seal({
      images: [{ src, url: src, variant: { raw: css } }],
      imageValues: [src, css],
    });
    assert.ok(d.images[0].src === src && d.images[0].url === src);
    for (const raw of [d.images[0].variant.raw, d.imageValues[1]])
      assert.ok(
        raw === `url("${src}"), url("/a.png?token=${M}"), url("/b.png")`,
      );
  }
  const svg =
    "data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 data-key=%22a%22%3E%3Cpath d=%22M777 123 456 4111111111111111%22/%3E%3C/svg%3E";
  assert.equal(seal({ images: [{ src: svg }] }).images[0].src, svg);
  assert.ok(
    !seal({
      images: [{ src: "data:image/svg+xml,<text>jan@example.cz</text>" }],
    }).images[0].src.includes("jan@"),
  );
});

test("N2 personal data in JSON-LD property names", () => {
  const value = jsonld({
    "jan@example.cz": 1,
    "eva@example.cz": 2,
    name: "A",
    __proto__x: 3,
  });
  assert.doesNotMatch(JSON.stringify(value), /example/);
  assert.equal(value.name, "A");
  assert.equal(Object.keys(value).length, 4);
});

test("N8 a dash is a range only when it can be one", () => {
  const pick = (s) =>
    amounts(s).map((m) => [m.raw, m.amount, m.endAmount, m.amountStatus]);
  for (const [value, expected] of [
    ["Internet 500 – 499 Kč", ["499 Kč", "499", undefined, "ambiguous"]],
    ["Vánoce 2026 – 499 Kč", ["499 Kč", "499", undefined, "ambiguous"]],
    ["2026–499 Kč", ["499 Kč", "499", undefined, "ambiguous"]],
    ["Vánoce 2026 – 2499 Kč", ["2499 Kč", "2499", undefined, "ambiguous"]],
    ["Internet 100 - 299 Kč", ["100 - 299 Kč", "100", "299", "ambiguous"]],
    ["199–299 Kč", ["199–299 Kč", "199", "299", undefined]],
    ["od 199 – 299 Kč", ["199 – 299 Kč", "199", "299", undefined]],
    ["Cena: 199 – 299 Kč", ["199 – 299 Kč", "199", "299", undefined]],
    ["€199–299", ["€199–299", "199", "299", undefined]],
    ["iPhone 15 490 Kč", ["15 490 Kč", "15490", undefined, "ambiguous"]],
    ["NEO 5 499 Kč", ["5 499 Kč", "5499", undefined, "ambiguous"]],
    ["Cena 15 490 Kč", ["15 490 Kč", "15490", undefined, undefined]],
    [
      "iPhone 15\u00a0490 Kč",
      ["15\u00a0490 Kč", "15490", undefined, undefined],
    ],
    ["Sleva 4 800 Kč", ["4 800 Kč", "4800", undefined, undefined]],
  ])
    assert.deepEqual(pick(value), [expected], value);
  assert.equal(amounts("Internet 500 – 499 Kč")[0].offset, 15);
});

test("adversarial repetitions stay fast", () => {
  for (const unit of [
    "token=a ",
    "key=a ",
    "eyJaaaaaaaa.",
    "a.a@a.a-",
    "a://b@",
    "+1 2 3 ",
    "4 ",
    "CZ65 ",
    "%25",
    '\\"a\\":',
    'url("data:',
    "?a&",
    "Heslo:\n",
  ]) {
    const value = unit.repeat(60000 / unit.length);
    const started = performance.now();
    seal({ visible: [{ value }], links: [{ raw: value, url: value }] });
    assert.ok(performance.now() - started < 1500, unit);
  }
});

test("nested paths protect values across text, JSON and URLs", () => {
  for (const key of ["user[password]", "org[0][access_token]", "org[profile][pin]"]) {
    assert.equal(text(key + ": " + V), key + ": " + M);
    assert.equal(jsonld({ [key]: V })[key], M);
    assert.equal(url("/?" + key + "=" + V + "&page=3"), "/?" + key + "=" + M + "&page=3");
  }
  assert.equal(text("plan[level]: Start"), "plan[level]: Start");
});

test("word ranges respect units, direction and boundaries", () => {
  const [range] = amounts("Platí od 15,50 do 25,90 Kč dnes");
  assert.equal(range.raw, "od 15,50 do 25,90 Kč");
  assert.equal(range.offset, 6);
  assert.equal(range.amount, "15.50");
  assert.equal(range.endAmount, "25.90");
  assert.equal(amounts("od 500 do 300 Kč")[0].amountStatus, "ambiguous");
  assert.equal(amounts("od 100 Kč do 200 EUR").length, 2);
  assert.equal(amounts("od 100 Kč a do 200 Kč").length, 2);
});
