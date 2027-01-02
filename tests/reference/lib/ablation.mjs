// What would a fix buy? Each step proves one missing fact in a COPY of a real
// snapshot and measures the unchanged Analyzer again. It never claims that the
// intervention itself is a correct implementation.
import { flat } from "./evaluate.mjs";

const editJson = (snapshot, edit) => ({
  ...snapshot,
  blocks: snapshot.blocks.map((block) => {
    if (block.kind !== "JSON-LD") return block;
    let data;
    try {
      data = JSON.parse(block.raw);
    } catch {
      return block;
    }
    const changed = edit(data);
    return changed ? { ...block, raw: JSON.stringify(data) } : block;
  }),
});
function products(data) {
  const found = [];
  (function walk(value) {
    if (Array.isArray(value)) return value.forEach(walk);
    if (!value || typeof value !== "object") return;
    if (value["@type"] === "Product") found.push(value);
    Object.values(value).forEach(walk);
  })(data);
  return found;
}
const list = (value) => (value == null ? [] : Array.isArray(value) ? value : [value]);

/** Heading of the card that the reference assigns to the declared product. */
function headingOf(snapshot, product) {
  const cards = new Map();
  for (const row of snapshot.visible) if (row.areas.product) cards.set(row.areas.product, (cards.get(row.areas.product) ?? "") + " " + flat(row.value));
  const wanted = flat(product.html).replace(/^Tarif /, "");
  const headings = snapshot.headings.filter((h) => h.areas.product);
  return headings.find((h) => flat(h.text) === flat(product.html)) ?? headings.find((h) => cards.get(h.areas.product)?.includes(wanted));
}

export const STEPS = {
  "známá identita": (snapshot, reference) => {
    const names = new Map([...reference.products.values()].map((p) => [flat(p.sd), headingOf(snapshot, p)?.text]));
    return editJson(snapshot, (data) => {
      let changed = false;
      for (const product of products(data)) {
        const heading = names.get(flat(product.name));
        if (!heading) continue;
        product.name = heading;
        // Generic names keep price terms and drop only the owner label.
        for (const offer of list(product.offers)) offer.name = flat(offer.name).replace(/^.*?\s[–-]\s+(?=\S*\s*\S*\s*cena)/u, "");
        changed = true;
      }
      return changed;
    });
  },
  "bez skončených nabídek": (snapshot) =>
    editJson(snapshot, (data) => {
      let changed = false;
      for (const product of products(data)) {
        const kept = list(product.offers).filter((o) => !o.validThrough || o.validThrough >= snapshot.time.slice(0, 10));
        if (kept.length !== list(product.offers).length) {
          product.offers = kept;
          changed = true;
        }
      }
      return changed;
    }),
  "bez produktů v tabulkách": (snapshot) => ({ ...snapshot, priceSources: snapshot.priceSources.filter((p) => !p.table) }),
};
