// Sensitivity experiment only. Reconstruct the public snippets used in #7.
// Never use these synthetic cases as an estimate of current website coverage.
import { evaluate } from "./lib/evaluate.mjs";
const result = [];
import { launch, openFixture, collect } from "./lib/browser.mjs";
import { loadCollector, loadAnalyzer, analyzeSnapshot } from "./lib/candidate.mjs";
import { loadPages } from "./lib/reference.mjs";
const a = await loadAnalyzer("git:0745cf2"),
  c = await loadCollector("git:5007156"),
  b = await launch();
const snap = async (html, v = "desktop") => {
  let o = await openFixture(b, v, html, "/osobni/probe");
  let s = await collect(o.page, c.script);
  await o.context.close();
  s.time = "2026-12-29T11:00:00Z";
  return s;
};
const edit = (s, f) => {
  let r = structuredClone(s),
    block = r.blocks.find((x) => x.kind === "JSON-LD"),
    data = JSON.parse(block.raw);
  f(data.hasVariant);
  block.raw = JSON.stringify(data);
  return r;
};
const candidate = await loadAnalyzer(".");
const refs = await loadPages(new URL("./pages/", import.meta.url));
try {
  for (const ref of refs) {
    let markup = "",
      products = [],
      h1 = ref.claims.find((x) => x.kind === "h1")?.html.text;
    const all = ref.claims.filter((x) => x.kind === "amount");
    if (!all.length) continue;
    for (const p of ref.products.values()) {
      const cs = all.filter((x) => x.product === p.id);
      const offers = cs.map((x) => {
        let validity = ref.claims.find((z) => z.kind === "validity" && z.sd.offer === x.sd.offer);
        return {
          "@type": "Offer",
          name: x.sd.offer,
          price: x.sd.value,
          priceCurrency: "CZK",
          ...(validity ? { validThrough: validity.sd.value } : {}),
        };
      });
      products.push({ "@type": "Product", name: p.sd, offers });
      let texts = [...new Set(cs.filter((x) => x.html).map((x) => x.html.text))].filter(
        (x, i, arr) => !arr.some((y) => x !== y && y.includes(x)),
      );
      let sub = /podnadpis/i.test(p.identity);
      let heading = sub
        ? "<h3>Objem " + p.id + "</h3><div>" + p.html + "</div>"
        : "<h3>" + p.html + "</h3>";
      let boxes = ref.claims
        .filter(
          (x) =>
            x.product === p.id &&
            x.kind === "property" &&
            ["credit", "sms.price", "price.sms"].includes(x.key),
        )
        .map(
          (x) => "<div class=d3-tariff__point><div class=d3-text>" + x.html.text + "</div></div>",
        )
        .join("");
      for (let t of texts) {
        let m = t.match(/^(?:(\d[ \d]* Kč) )?(\d[ \d]* Kč) (.*)$/);
        if (t.includes("při použití")) {
          boxes += "<p>" + t + "</p>";
          continue;
        }
        if (!m) {
          boxes += "<p>" + t + "</p>";
          continue;
        }
        if (/samostatně|spolu/i.test(t))
          boxes +=
            '<div class="d3-tariff__price-comparison__box"><s>' +
            (m[1] ?? "") +
            "</s> <strong>" +
            m[2] +
            '</strong><div class="d3-text"><p>' +
            m[3] +
            "</p></div></div>";
        else
          boxes +=
            '<div class="d3-tariff__price-block">' +
            (m[1] ? "<s>" + m[1] + "</s> " : "") +
            "<strong>" +
            m[2] +
            "</strong> " +
            m[3] +
            "</div>";
      }
      let term = ref.claims.find(
        (x) => x.product === p.id && x.kind === "period" && x.html?.text?.startsWith("sleva platí"),
      );
      markup +=
        '<div class="d3-tariff">' +
        heading +
        '<div class="d3-tariff__price-container">' +
        boxes +
        (term
          ? '<div class="d3-tariff__price-comparison__legal">' + term.html.text + "</div>"
          : "") +
        "</div></div>";
    }
    if (ref.page === "oneplay")
      markup +=
        "<table><tr><th>Tarif</th><th>Samostatně</th><th>S O₂ Spolu</th><th>Úspora</th></tr>" +
        [...ref.products.values()]
          .map(
            (p) => "<tr><th>" + p.html + "</th><td>111 Kč</td><td>101 Kč</td><td>10 Kč</td></tr>",
          )
          .join("") +
        "</table>";
    if (ref.page === "roaming")
      markup = '<div style="height:2500px"></div><div role="tabpanel">' + markup + "</div>";
    const html =
      '<script type="application/ld+json">' +
      JSON.stringify({
        "@type": "ProductGroup",
        "@context": "https://schema.org",
        hasVariant: products,
      }) +
      "</script><main><h1>" +
      h1 +
      "</h1>" +
      markup +
      "</main>";
    const s = await snap(html);
    const measure = (version, document) =>
      evaluate(ref, "settled", document, analyzeSnapshot(version, document)).rows.filter(
        (x) => x.kind === "amount" && x.expected === "match",
      );
    const before = measure(a, s);
    const after = measure(candidate, s);
    for (const row of after) {
      const claim = all.find((c) => c.id === row.id);
      const product = ref.products.get(claim.product);
      const entry = {
        id: row.id,
        holdout: ref.holdout,
        before: before.find((x) => x.id === row.id).outcome,
        after: row.outcome,
        reason: row.reasonCode,
        source: row.sourceId,
        sd: row.offerId,
        origin: claim.difficulty,
      };
      if (row.outcome === "correct") {
        const changed = edit(s, (variants) => {
          const o = variants
            .find((v) => v.name === product.sd)
            .offers.find((o) => o.name === claim.sd.offer);
          o.price = String(Number(o.price) + 1);
        });
        const r = analyzeSnapshot(candidate, changed);
        const hit = r.results.filter((x) => x.ruleId === "OFFER.AMOUNT" && x.status === "FAIL");
        entry.isolated =
          hit.length === 1 &&
          hit[0].context.sourceId === row.sourceId &&
          hit[0].offerId === row.offerId;
      }
      result.push(entry);
    }
  }
} finally {
  await b.close();
}
console.log(JSON.stringify(result));
