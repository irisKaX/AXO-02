// Loading and structural validation of the hand-verified reference.
import { readdir, readFile } from "node:fs/promises";

export const EXPECTED = ["match", "mismatch", "uncertain", "missing", "not-applicable"];
const KINDS = new Set(
  "amount currency period conditions role basis validity validity-text property meta text h1 alt declaration identity".split(" "),
);

/** Merge the state override (e.g. an unstarted counter) into a claim. */
export function inState(claim, state) {
  const override = claim.states?.[state];
  if (!override) return claim;
  const { text, ...rest } = override;
  return { ...claim, ...rest, html: { ...claim.html, ...(text === undefined ? {} : { text }) }, overridden: true };
}

export function validate(page) {
  const fail = (message) => {
    throw new Error(`Reference ${page.page ?? "?"}: ${message}`);
  };
  if (!page.page || !page.url || !Array.isArray(page.products) || !Array.isArray(page.claims)) fail("chybí povinné pole");
  const products = new Map(page.products.map((product) => [product.id, product]));
  const seen = new Set();
  for (const claim of page.claims) {
    if (!claim.id?.startsWith(page.page + ".")) fail(`ID ${claim.id} nezačíná jménem stránky`);
    if (seen.has(claim.id)) fail(`opakované ID ${claim.id}`);
    seen.add(claim.id);
    if (!KINDS.has(claim.kind)) fail(`${claim.id}: neznámý druh ${claim.kind}`);
    if (claim.product && !products.has(claim.product)) fail(`${claim.id}: neznámý produkt`);
    if (!claim.reason) fail(`${claim.id}: chybí důvod`);
    for (const variant of [claim, ...Object.values(claim.states ?? {})])
      if (!EXPECTED.includes(variant.expected)) fail(`${claim.id}: neplatné očekávání ${variant.expected}`);
  }
  for (const change of page.changed ?? [])
    if (!seen.has(change.id) || !change.reasonCode || !change.why) fail(`neúplná doložená změna ${change.id}`);
  return { ...page, products };
}

export async function loadPages(directory, only) {
  const files = (await readdir(directory)).filter((name) => name.endsWith(".json")).sort();
  const pages = [];
  for (const file of files) {
    const page = validate(JSON.parse(await readFile(new URL(file, directory), "utf8")));
    if (!only?.length || only.includes(page.page)) pages.push(page);
  }
  if (only?.length && pages.length !== only.length) throw new Error("Neznámé jméno stránky: " + only.join(", "));
  return pages;
}
