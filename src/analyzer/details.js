import { clean, decimal } from "./values.js";

// Whole statements about a call, message, device or credit allowance. Each
// statement must be read to its end: an unknown word may restrict it, and then
// the number proves nothing. The dimension comes from the words, not from the
// number, a brand or a page.
const amount = String.raw`(\d{1,4}(?: \d{3})*(?:[.,]\d{1,2})?)`;
const money = String.raw`${amount} ?(kč|czk|€|eur)`;
const period = String.raw`(?: (?:za|na) měsíc| měsíčně)?`;
const rules = [
  {
    key: "minutes.domestic",
    unit: "min",
    pattern: new RegExp(
      String.raw`^${amount} (?:volných )?minut(?: (?:volání|hovorů))?${period}(?: v čr)?(?: do všech sítí)?(?: v čr)?${period}$`,
      "u",
    ),
  },
  {
    key: "minutes.international",
    unit: "min",
    pattern: new RegExp(
      String.raw`^${amount} minut (?:mezinárodního volání|(?:volání )?do zahraničí)${period}$`,
      "u",
    ),
  },
  {
    key: "messages.count",
    unit: "sms",
    pattern: new RegExp(String.raw`^${amount} sms(?: do všech sítí)?${period}$`, "u"),
  },
  {
    key: "price.sms",
    pattern: new RegExp(String.raw`^(?:cena )?(?:za )?sms(?: za)?:? ${money}$`, "u"),
  },
  { key: "price.sms", pattern: new RegExp(String.raw`^${money} ?(?:za|\/) ?sms$`, "u") },
  {
    key: "price.use",
    pattern: new RegExp(
      String.raw`^${money} (?:na den )?při (?:každém |jednom )?použití(?: karty| sim)?$`,
      "u",
    ),
  },
  { key: "price.use", pattern: new RegExp(String.raw`^cena při jednom použití:? ${money}$`, "u") },
  { key: "credit.initial", pattern: new RegExp(String.raw`^${money} přednabitý kredit$`, "u") },
  {
    key: "devices.simultaneous",
    unit: "device",
    pattern:
      /^(?:tarif umožňuje )?sledování(?:m)? (?:vždy )?(?:pouze |jen |až )?na (\d{1,3}) zařízení(?:ch)?(?: současně)?$/u,
  },
];

// Commas, "a", "se" and line breaks separate statements only in front of the
// next one. A decimal comma and "v ČR a EU" stay together.
function statements(text) {
  return String(text)
    .split(/[\n;]+/u)
    .flatMap((line) =>
      clean(line).split(
        /(?:, | a (?:s )?| se? )(?=(?:rychlost|\d+(?:[.,]\d+)? (?:gb|mb|minut|sms|mobilních)|sledování|neomezen|zpětným|kdy ))|\.(?: |$)|, (?=když|kdy)/u,
      ),
    )
    .map((part) =>
      part
        // "NEO+ 10 GB tarif nabízí 150 minut volání"
        .replace(/^.{0,160}(?:nabízí|obsahuje|zahrnuje|získáte) (?=\d)/u, "")
        .replace(/ když voláte$/u, "")
        .replace(/[.,]$/u, "")
        .trim(),
    )
    .filter(Boolean);
}

export function details(text, label) {
  if (typeof text !== "string" || text.length > 1500) return [];
  const facts = [];
  const read = (statement) => {
    for (const { key, unit, pattern } of rules) {
      const match = pattern.exec(statement);
      if (!match) continue;
      const normalized = decimal(match[1].replaceAll(" ", ""));
      if (normalized === null) continue;
      facts.push({
        key,
        normalized,
        unit: unit ?? (/^(?:kč|czk)$/u.test(match[2]) ? "CZK" : "EUR"),
        qualifier: "exact",
      });
      return true;
    }
    return false;
  };
  const parts = statements(text);
  for (const part of parts) read(part);
  // "Cena za SMS" with the value "1,90 Kč".
  if (label && !facts.length && parts.length === 1)
    read(clean(label).replace(/:$/u, "") + " " + parts[0]);
  if (/původně|dříve|v minulosti/u.test(clean(text))) return [];
  return facts;
}
