// Treat a number and its unit as one anchor. Classify the surrounding
// clause independently for every anchor and identically in all sources.
// Consume only understood modifiers. Unconsumed words can restrict the
// quantity, so they cannot prove an exact total.
const neutral = new Set(
  (
    "celkem celkový celkově celková dohromady počet tarif tarifu balíček balíčku nabídka " +
    "nabídky součástí služba služby obsahuje obsahují zahrnuje zahrnují nabízí nabízíme " +
    "je jsou má máte získáte zahrnuto dostupných dostupné dostupná dostupný najdete " +
    "televizních televizní tv"
  ).split(" "),
);

const vocabulary = {
  channels: [
    ["channels.hd", /^(?:ve? )?(?:(?:rozlišení|formátu|kvalitě) )?hd$/u],
    ["channels.4k", /^(?:ve? )?(?:(?:rozlišení|formátu|kvalitě) )?4k$/u],
    ["channels.children", /^(?:pro děti|dětských|dětské)$/u],
    ["channels.sports", /^sportovní(?:ch)?$/u],
    ["channels.dubbing.cs", /^s českým dabingem$/u],
  ],
  data: [
    ["data.domestic", /^(?:v čr|v česku|domácích)$/u],
    ["data.roaming", /^(?:v eu|v roamingu|roaming)$/u],
  ],
  speed: [
    ["speed.down", /^(?:download|stahování)$/u],
    ["speed.up", /^(?:upload|odesílání|nahrávání)$/u],
  ],
};
const defaults = { channels: "channels.total", data: "data.domestic", speed: "speed.unknown" };

function localPhrase(input, start, end) {
  // Separate neighbouring claims at punctuation or at a conjunction with
  // a new quantity. Keep relative clauses and parenthesized restrictions.
  let before = input.slice(0, start).split(/[;!?]/u).at(-1);
  // A dash, comma or abbreviation may introduce a restricted count.
  // Only discard the previous clause when it had its own measurement.
  if (/\d/u.test(before) && /kanál|stanic|[mg]b/u.test(before))
    before = before.split(/[,()]|(?<!min|max|cca)\.|\s+(?:a|nebo|[–—-])\s+/u).at(-1);
  before = before.replace(/(?:,|[–—-])\s*$/u, " ");
  let after = input.slice(end).split(/[;.!?]|(?:z toho|z nich|včetně) (?=\d)/u, 1)[0];
  const next = after.search(/(?:,|\s+[–—-]|\s+(?:a|nebo)\s+)(?=[^\d,()]{0,40}\d+(?![\dk]))/u);
  if (next >= 0 && after.lastIndexOf("(", next) <= after.lastIndexOf(")", next))
    after = after.slice(0, next);
  after = after.replace(/^\s*(?:,|[–—-])\s*|,\s*$/gu, "");
  return { before, after };
}

function classify(family, before, modifier, after, hint) {
  const keys = new Set();
  const fallback = defaults[family];
  if (hint?.startsWith(family + ".") && hint !== fallback) keys.add(hint);
  if (family === "data") after = after.replace(/ na měsíc\s*$/u, "");
  if (family === "channels")
    before = before.replace(/(?:internetová )?televize v čr se?\s*$/u, " ");
  const pieces = [before, modifier ?? "", after];
  let subset = false;
  for (let piece of pieces) {
    piece = piece.replace(/[():]/gu, " ").trim().replace(/\s+/gu, " ");
    if (/^(?:z toho|z nich|včetně)(?: |$)/u.test(piece)) {
      subset = true;
      piece = piece.replace(/^(?:z toho|z nich|včetně)/u, "").trim();
    }
    const words = piece
      .split(" ")
      .filter(
        (word) =>
          word &&
          !neutral.has(word) &&
          !(family === "data" && ["mobilní", "mobilních", "data", "dat", "objem"].includes(word)) &&
          !(family === "speed" && word === "rychlost"),
      );
    if (!words.length) continue;
    const match = vocabulary[family].find(([, pattern]) => pattern.test(words.join(" ")));
    if (!match) return family + ".unknown";
    keys.add(match[0]);
  }
  if (keys.size > 1 || (subset && !keys.size)) return family + ".unknown";
  return keys.values().next().value ?? fallback;
}

function change(before, after, modifier) {
  const text = [before, modifier, after].join(" ");
  const increase =
    /(?:^| )(?:navíc|přib(?:y|ud)\p{L}+|přid\p{L}+|dalších|rozší\p{L}+|zvýš\p{L}+)(?!\p{L})/u.test(
      text,
    );
  const decrease =
    /(?:^| )(?:uby\p{L}+|ubud\p{L}+|vyřa\p{L}+|odebr\p{L}+|sníž\p{L}+)(?!\p{L})/u.test(text);
  const by = /(?:^| )o\s*$/u.test(before);
  const more = increase || (by && /^\s*více?(?!\p{L})/u.test(after));
  const less = decrease || (by && /^\s*(?:méně|míň)(?!\p{L})/u.test(after));
  if (more && less) return "unknown";
  return more ? "increase" : less ? "decrease" : null;
}

export function unverifiableScope(key) {
  return /\.(?:unknown|increase|decrease)$/u.test(key);
}

export function measurementLabel(label) {
  if (/download|stahování|upload|odesílání|nahrávání/u.test(label))
    return classify("speed", label, null, "");
  if (/^(?:objem |limit |mobilní )?(?:dat|data)(?: |$)/u.test(label))
    return classify("data", label, null, "");
  const noun = /(?:^| )(?:kanálů|kanály|stanic|stanice)(?= |$)/u.exec(label);
  if (!noun) return null;
  const before = label.slice(0, noun.index),
    after = label.slice(noun.index + noun[0].length);
  const delta = change(before, after);
  return delta ? "channels." + delta : classify("channels", before, null, after);
}

export function measurementScope(family, input, match, hint, prefixLength = 0) {
  const [, bound, , modifier] = match;
  let { before, after } = localPhrase(
    input,
    match.index - prefixLength,
    match.index + match[0].length,
  );
  const delta = change(before, after, modifier);
  // A change has a direction and a reference baseline. Without that basis
  // a delta cannot substantiate the total or another campaign's increment.
  if (delta) return { key: family + "." + delta, qualifier: "ambiguous" };
  let qualifier = bound?.trim() ?? "exact";
  if (["alespoň", "aspoň", "minimálně", "nejméně"].includes(qualifier)) qualifier = "at-least";
  if (/(?:^|\s)(?:min\.|minimum|≥)\s*$/u.test(before)) {
    before = before.replace(/(?:min\.|minimum|≥)\s*$/u, "");
    qualifier = "at-least";
  }
  if (/^\s+(?:a|nebo) (?:více|víc)(?!\p{L})/u.test(after)) {
    after = after.replace(/^\s+(?:a|nebo) (?:více|víc)(?!\p{L})/u, "");
    qualifier = "at-least";
  }
  const key = classify(family, before, modifier, after, hint);
  if (match[0].includes("+") || unverifiableScope(key)) qualifier = "ambiguous";
  return { key, qualifier };
}
