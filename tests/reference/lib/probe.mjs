// Independent check that the page still says what the reference recorded.
// It uses neither the Collector nor the Analyzer, so a failed probe means a
// changed page (or a wrong reference), never an AXO error.
export async function probe(page, reference, claims) {
  const products = Object.fromEntries(reference.products);
  return page.evaluate(
    ({ products, claims }) => {
      const flat = (text) =>
        String(text ?? "").replace(/[\s\u00a0\u200b]+/g, " ").replace(/\u2011/g, "-").trim();
      const has = (text, part) => flat(text).includes(flat(part));
      const cards = [...document.querySelectorAll(".d3-tariff, [data-reference-card]")];
      const declared = [];
      const walk = (value) => {
        if (Array.isArray(value)) return value.forEach(walk);
        if (!value || typeof value !== "object") return;
        if (value["@type"] === "Product") declared.push(value);
        Object.values(value).forEach(walk);
      };
      for (const script of document.querySelectorAll('script[type="application/ld+json"]')) {
        try {
          walk(JSON.parse(script.textContent));
        } catch {}
      }
      const list = (value) => (value == null ? [] : Array.isArray(value) ? value : [value]);
      const metaText = {
        title: document.title,
        description: document.querySelector('meta[name="description"]')?.content,
      };
      function html(claim) {
        if (!claim.html) return true;
        if (claim.kind === "h1") {
          const all = [...document.querySelectorAll("h1")];
          return all.length === Number(claim.html.value) && all.some((h) => flat(h.innerText) === flat(claim.html.text));
        }
        if (claim.kind === "alt")
          return [...document.images].some((image) => flat(image.getAttribute("alt")) === flat(claim.html.text));
        const product = products[claim.product];
        const scope = product ? cards.filter((card) => has(card.innerText, product.cardText)) : [document.body];
        if (product && scope.length !== 1) return false;
        return has(scope[0].innerText, claim.html.text);
      }
      function sd(claim) {
        if (!claim.sd) return true;
        const { field, offer, text, value } = claim.sd;
        if (metaText[field] !== undefined && !claim.product)
          return claim.kind === "text" ? flat(metaText[field]) === flat(text) : has(metaText[field], text);
        const product = declared.filter((p) => flat(p.name) === flat(products[claim.product]?.sd));
        if (product.length !== 1) return false;
        if (offer) {
          const found = list(product[0].offers).filter((o) => flat(o.name) === flat(offer));
          if (found.length !== 1) return false;
          return text ? has(found[0][field], text) : String(found[0][field]) === value;
        }
        if (field === "additionalProperty")
          return list(product[0].additionalProperty).some((p) => has(`${p.name} ${p.value}`, text));
        return has(product[0][field], text);
      }
      return claims.map((claim) => ({ id: claim.id, html: html(claim), sd: sd(claim) }));
    },
    { products, claims },
  );
}
