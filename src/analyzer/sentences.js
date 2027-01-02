// Where a sentence ends. The card, an answer and a declaration are read by the same
// rule: a condition that one reader sees whole must not fall apart in another.
//
// A dot behind a digit is the difficult one. "ALBA8. Cena", "č. 777888. Cena" and "31. 12.
// Cena" end a sentence, "1. února", "7. měsíce" and "31. 12." itself do not.
const months =
  /^(?:led(?:en|na|nu)|únor[au]?|březen|březn[au]|dub(?:en|na|nu)|květen|květn[au]|červen(?:ec|ce|ci)?|červn[au]|srpen|srpn[au]|září|říjen|říjn[au]|listopad[u]?|prosin(?:ec|ce|ci))(?!\p{L})/iu;
const counted = /^(?:měsíc|rok|den|dne|dny|týd|splát|lednov|pololet|čtvrtlet|ročník|generac|místo|krok|patř|podlaž)/iu;
const shortened = /^(?:vč|min|max|hod|např|tzv|tj|č|čj|resp|měs|cca|mj|popř|příp|tzn|atp|apod|atd|str|odst|písm|čl|tel|inc|ltd|a|s|r|o)$/iu;
// These open another word, so that even a capital behind them goes on.
const opens = /^(?:např|tzv|č|čj|tj|resp|popř|příp|tzn|vč|min|max|cca|str|odst|písm|čl|tel)$/iu;
const lead = /^[\s„“”"'‚‘’«»()[\]–—-]+/u;

function dot(text, at) {
  const rest = text.slice(at + 1);
  if (rest && !/^["'“”»)\]]*(?:\s|$)/u.test(rest)) return false;
  const next = rest.replace(lead, "");
  if (!next) return true;
  const word = /\S*$/u.exec(text.slice(Math.max(0, at - 60), at))[0].replace(/^["'„“”‚‘’«»([]+/u, "");
  // "2027–31. 3. 2027": the day behind the dash.
  const day = /(?:^|[–—-])(\d{1,3})$/u.test(word);
  if (day) {
    // "1. 2. 2027", "1. ÚNORA", "7. měsíce", "od 7. MĚSÍCE", "pro 2. SIM kartu"
    if (/^\d/u.test(next) || months.test(next) || counted.test(next)) return false;
    return /^\p{Lu}/u.test(next) && !(word.length < 3 && /^(?:e?SIM|TV|HD|PC|NP)(?!\p{L})/u.test(next));
  }
  // "31.12. Cena", "31. 12. Cena" and "31. 12. 2027"
  if (/(?:^|[–—-])\d{1,2}\.\d{1,2}$/u.test(word)) return !/^\d{4}/u.test(next);
  const last = /\p{L}+$/u.exec(word)?.[0] ?? "";
  if (shortened.test(last) && !/\d/u.test(word)) return opens.test(last) ? false : /^\p{Lu}\p{Ll}/u.test(next);
  return true;
}
// A line that breaks inside a sentence: "za 460 Kč⏎a 945 Kč", "při útratě nad⏎800 Kč".
const unfinished = /(?:^|\s)(?:a|i|nebo|či|až|ale|do|od|za|na|nad|pod|přes|při|s|se|v|ve|pro|k|ke|z|ze|jen|pouze|alespoň|minimálně|nejméně|maximálně|nejvýše|než|,|\S,)\s*$/iu;
const goesOn = /^\s*(?:(?:a|i|nebo|či|až|ale|do)\s)/u;
/** The words in front of a list that finishes a condition: "Cena platí jen při odběru služeb:" */
export const opensList =
  /(?<!\p{L})(?:(?:platí|platn\p{L}+|dostupn\p{L}+|určen\p{L}*|nabíz\p{L}+|získáte|dostanete)(?: \p{L}+){0,3}? (?:jen|jenom|pouze|výhradně)|(?:jen|jenom|pouze|výhradně),? (?:při|pokud|když|jestliže|pro|s|se|v|ve|na|za|k|ke)|podmínk(?:ou|a|y)(?: \p{L}+){0,4}? (?:je|jsou|musí být)|za předpokladu|při splnění)(?!\p{L})[^.!?]*$/iu;
/** A line break in a folded text leaves no space behind: "za385 Kč a965 Kčtelevize". */
export const unglue = (text) =>
  text.replace(/(?<=\d\s?(?:Kč|CZK|€))(?=\p{L}|\d)|(?<=:)(?=\p{L}|\d)|(?<=(?<!\p{L})(?:za|od|do|a|i|nad|pod|nebo|až|než))(?=\d[\d \u00a0]*(?:,\d+)?\s?(?:Kč|CZK|€))/gu, " ");
/** The ends of sentences as [from, to): the sign and the space behind it. */
export function endsOf(text) {
  const found = [];
  for (const { 0: sign, index: at } of text.matchAll(/\n|[.!?;…]/gu)) {
    if (sign === "\n") {
      const before = text.slice(Math.max(0, at - 30), at);
      // "… při odběru služeb:⏎internet za 300 Kč⏎televize za 900 Kč": the lines are its list.
      const said = text.slice(found.at(-1)?.[1] ?? 0, at);
      if (said.includes(":") && opensList.test(said.slice(0, said.indexOf(":") + 1)) && /^[^\S\n]*(?:[-–•*]\s*)?(?!cen|bez |jinak|platí|podmín)[^\n.!?]*\d\s?(?:kč|czk|€)/iu.test(text.slice(at + 1, at + 120))) continue;
      if (unfinished.test(before) || (goesOn.test(text.slice(at + 1, at + 12)) && !/[.!?;:…]\s*$/u.test(before))) continue;
      found.push([at, at + 1]);
      continue;
    }
    // "za 300 Kč; 900 Kč a 1 200 Kč": a list of amounts.
    if (sign === ";" && /\d\s?(?:kč|czk|€|eur)\s*$/iu.test(text.slice(Math.max(0, at - 12), at)) && /^\s*\d[\d\s.]*(?:,\d+)?\s?(?:kč|czk|€|eur)(?!\p{L})/iu.test(text.slice(at + 1, at + 24))) continue;
    // "LETO!B" is a code, "3.1" a number.
    if (sign === "." ? !dot(text, at) : sign !== ";" && !/^[.!?…"'“”»)\]]*(?:\s|$)/u.test(text.slice(at + 1))) continue;
    const tail = /^["'“”»)\]]*\s*/u.exec(text.slice(at + 1))[0].replace(/\n[^]*$/u, "");
    found.push([at + 1, at + 1 + tail.length]);
  }
  return found;
}
/** The sentences of a text with their places. */
export function sentencesOf(text) {
  const found = [];
  let from = 0;
  for (const [a, b] of [...endsOf(text), [text.length, text.length]]) {
    if (text.slice(from, a).trim()) found.push({ from, to: a, text: text.slice(from, a) });
    from = Math.max(from, b);
  }
  return found;
}
