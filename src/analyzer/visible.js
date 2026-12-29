import { period } from "./periods.js";
import { conflict } from "./comparison.js";
import { clean, decimal, nameKey } from "./values.js";

// What a customer sees. The price of a card is an observation of its own: it is
// read from rendered text only and never waits for an opened FAQ, structured
// data or a stated period. Comparisons with other sources are attached
// afterwards and cannot change an observed value.

const outsideContent = ["header", "footer", "menu", "navigation", "megamenu", "dialog", "search"];
const groupOf = (row) => row.occurrenceId.split(":")[0];
const compact = (text) => clean(text).replace(/\s+/gu, "");

// Shown means rendered, not clipped and reachable by scrolling the page up and
// down. A slide that waits beside the viewport is not shown.
function shown(row, width) {
  const v = row.visibility;
  if (v.hidden !== false) return "HIDDEN";
  if (v.collapsed || v.disclosures.some((d) => d?.collapsed !== false)) return "COLLAPSED";
  if (v.check !== true || v.ariaHidden || v.inert) return "HIDDEN";
  if (v.occlusion === "covered") return "COVERED";
  const whole = v.clip === "partial" && v.textClip === "none";
  if (v.clip === "full" || (v.clip === "partial" && !whole)) return "CLIPPED";
  if ((v.clip !== "none" && !whole) || !Array.isArray(v.rect)) return "UNVERIFIED_VISIBILITY";
  const [x, , w, h] = v.rect;
  if (!(w > 0 && h > 0)) return "HIDDEN";
  if (!whole && Number.isFinite(width) && (x < -1 || x + w > width + 1)) return "OUTSIDE_VIEWPORT";
  return null;
}

// The amounts of a line split it into parts. A word belongs to the amount it
// stands next to, never to the amount behind another one.
const money = /[+−-]?\d[\d\s.,]*(?:[-–]\s*\d[\d\s.,]*)?\s*(?:kč|czk|€|eur|korun\p{L}*)(?!\p{L})/giu;
function part(line, from, length) {
  let start = 0,
    end = line.length;
  for (const m of line.matchAll(money)) {
    const stop = m.index + m[0].length;
    if (stop <= from) start = Math.max(start, stop);
    else if (m.index >= from + length) end = Math.min(end, m.index);
  }
  const before = line.slice(start, from),
    after = line.slice(from + length, end);
  // Another sentence speaks about something else.
  const first = after.search(/[.!?]\s+\p{Lu}/u);
  return {
    before: before.split(/[.!?]\s+(?=\p{Lu})/u).at(-1),
    after: first < 0 ? after : after.slice(0, first),
  };
}
const lettered = (text) => /\p{L}/u.test(text);
const priced = (text) => new RegExp(money.source, "iu").test(text);

// The words around one amount: its own line and, when the line holds nothing
// but amounts, the nearest lines above and below within the same offer.
function wording(ctx, row, limit, nearest = false) {
  const found = { before: "", after: "", above: "", below: "", near: [], rows: [] };
  let node = row.nodeId;
  for (let depth = 0; node && depth < 7; depth++) {
    for (const text of ctx.byNode.get(node) ?? []) {
      if (typeof text.value !== "string" || text.value.length > 400) continue;
      const ref = text.priceRefs?.find((r) => r?.sourceId === row.occurrenceId);
      if (!ref || !Number.isInteger(ref.offset)) continue;
      const start = text.value.lastIndexOf("\n", ref.offset - 1) + 1;
      const stop = text.value.indexOf("\n", ref.offset);
      const line = text.value.slice(start, stop < 0 ? undefined : stop);
      // "SMS za <b>1,5 Kč</b>": the widest line shows what the amount pays for.
      const { before, after } = part(line, ref.offset - start, ref.raw?.length ?? 0);
      if (
        (lettered(before) || lettered(after)) &&
        !(nearest && found.rows.length) &&
        before.length + after.length > found.before.length + found.after.length
      ) {
        Object.assign(found, { before: before.trim(), after: after.trim() });
        found.rows.push(text);
      }
      const above = text.value.slice(0, start).trimEnd().split("\n").at(-1) ?? "";
      const below = stop < 0 ? "" : (text.value.slice(stop).trimStart().split("\n")[0] ?? "");
      // "Monthly 97 Kč, today you pay" above "1 Kč": only the last part.
      const tail = above.split(money).at(-1) ?? "";
      if (!found.above && lettered(tail)) {
        found.above = tail.trim();
        found.near.push(found.above);
        found.rows.push(text);
      }
      if (!found.below && lettered(below) && !priced(below)) {
        found.below = below.trim();
        found.near.push(found.below);
        found.rows.push(text);
      }
    }
    if (node === limit) break;
    node = ctx.raw.nodes[node]?.parentId;
  }
  return found;
}

const saving =
  /úspor|ušetř|sleva|slev[yu]|bonus|odměn|cashback|zpět|kupón|kupon|poukaz|voucher|kredit|dárek/u;
const later =
  /(?:^|[^\p{L}])(?:potom|poté|pak|následně|dále|od \d+\. (?:měsíce|roku|dne)|po (?:skončení|uplynutí))/u;
const instalment = /splát|(?:^|[^\p{L}])měsíčně za$|pro naše zákazníky/u;
const once =
  /akontac|jednorázov|plná cena|pořizovací|aktivac|zřízen|instalac|doprav|doručen|poplat|(?:teď|nyní|dnes|ihned) (?:za)?plat/u;
const usage =
  /(?:za|\/) ?(?:sms|mms|minut\p{L}*|min\.?|mb|gb|zpráv\p{L}*|hovor\p{L}*)(?!\p{L})|(?:^|\s)(?:sms|mms|minuta|hovory?|volání)(?: \p{L}+){0,4} (?:za|je za|od)\s*$|při použití/u;
const lowest = /(?:^|[^\p{L}])(?:od|už od|již od|už za|již za)\s*$/u;
const upTo = /(?:^|[^\p{L}])(?:až|do)\s*$/u;
const bundleWords = /(?:v|s|se|k|ve)? ?(?:balíčku |balíčkem )?o2 spolu/u;

// Words that only describe a price. Everything else in the line is a subject of
// its own ("SMS", "data", "telefony") and makes the amount a mention.
const priceWords = new Set(
  (
    "od už již za jen pouze a i s v na se bez o cena ceny cenu platba plná běžná akční zvýhodněná " +
    "původní nová aktuální měsíčně ročně denně týdně měsíc měsíce měsíců rok roky roku let den dny dní dnů týden " +
    "první prvních prvním po dobu dph vč včetně samostatně balíčku balíčkem rámci o2 spolu tarif tarifu tarifem tarify " +
    "potom poté pak následně splátka splátky splátek akontace jednorázově jednorázová pronájmu pronájem pronájmy " +
    "licence licenci zařízení teď nyní dnes zaplatíte platíte celkem naše pro nové stávající zákazníky zákazníka " +
    "před po slevou slevě sleva platí při závazku závazkem kus ks máte nemáte když paušál paušálu platby měsíční roční denní"
  ).split(" "),
);
function foreign(text) {
  return clean(text)
    .split(/[^\p{L}\p{N}+]+/u)
    .filter((w) => w && !/^\d+$/u.test(w) && !priceWords.has(w));
}

const invitation =
  /^(?:chci|objedn|koupit|kupte|vybrat|vyber|sestav|poříd|zjist|zobraz|přej[ií]t|přejděte|více|spočít|pokračov|mám zájem)/u;
function modeOf(text) {
  const t = clean(text);
  // "Chci O2 Spolu balíček" is an invitation, not a condition of the price.
  if (!t || invitation.test(t)) return null;
  if (/samostatně|bez (?:\p{L}+ ){0,2}o2 spolu|(?:když )?nemáte tarif|před o2 spolu/u.test(t))
    return "standalone";
  if (bundleWords.test(t) || /(?:když )?máte tarif/u.test(t)) return "o2-spolu";
  return null;
}

function reading(text) {
  const t = clean(text).replace(/^[/.,]\s*(?=na )/u, "");
  const value = t ? period(t) : null;
  return value && value !== conflict ? value : null;
}

// A tax note tells two amounts of one offer apart and changes no other word.
function taxOf(...texts) {
  for (const text of texts) {
    const t = clean(text);
    const without = /bez dph/u.test(t),
      included = /(?:^|\s)(?:s|vč\.?|včetně) dph/u.test(t);
    if (without !== included) return without ? "without" : "included";
  }
  return null;
}

// "teď 1 Kč, pak 162 Kč měsíčně" under "Splátky": a first payment and its rate.
function inInstalments(ctx, row) {
  let node = row.nodeId;
  for (let i = 0; node && i < 7; i++) {
    for (const r of ctx.byNode.get(node) ?? []) {
      const refs = (r.priceRefs ?? []).filter((x) => Number.isInteger(x?.offset));
      const at = refs.find((x) => x.sourceId === row.occurrenceId)?.offset;
      if (typeof r.value !== "string" || at === undefined) continue;
      // Back to the last amount but one: "Splátky: teď 1 Kč, pak 162 Kč".
      const past = refs.filter((x) => x.offset < at).sort((a, b) => b.offset - a.offset)[1];
      const from = Math.max(at - 200, past ? past.offset + (past.raw?.length ?? 0) : 0);
      if (/splát/u.test(clean(r.value.slice(from, at)))) return true;
    }
    node = ctx.raw.nodes[node]?.parentId;
  }
  return false;
}
const unitRow = /^(?:sms|mms|volání|hovory?|minut\p{L}*|příchozí|odchozí)(?!\p{L})/u;

function describe(ctx, row, words, table) {
  const { offer } = row;
  const line = clean(`${words.before} # ${words.after}`);
  const before = clean(words.before) || (words.after ? "" : clean(words.above));
  const lead = clean(words.before) || clean(words.above);
  const label = clean(table?.variant ?? offer.label);
  const near = [line, label].join(" | ");
  // A line with words of its own does not borrow those of the line above.
  const every = lettered(words.before + words.after)
    ? near
    : [near, clean(words.above)].join(" | ");
  const others = foreign(line);
  let role = "current";
  if (offer.role === "savings" || saving.test(near.replace(/před o2 spolu slevou/gu, "")))
    role = "savings";
  else if (offer.role === "regular" && offer.basis === "struck/old-price") role = "previous";
  else if (
    usage.test(line.replace(" #", "")) ||
    usage.test(line.split("#")[0]) ||
    unitRow.test(clean(table?.product))
  )
    role = "usage";
  else if (/(?:^|\s)(?:teď|nyní|dnes|pak|potom|poté)$/u.test(before) && inInstalments(ctx, row))
    role = /(?:teď|nyní|dnes)$/u.test(before) ? "one-time" : "instalment";
  else if (later.test(line)) role = "following";
  else if (instalment.test(line) || instalment.test(line.split("#")[0].trim())) role = "instalment";
  else if (once.test(every)) role = "one-time";
  else if (upTo.test(before)) role = "limit";
  else if (others.length) role = "mention";
  else if (offer.role === "promotional" || /akční cena|zvýhodněná cena/u.test(near))
    role = "promotional";
  return { role, from: lowest.test(before) || lowest.test(lead), others };
}

// A note such as "/ měsíc", "Na 30 dní" or "na 12 měsíců" near the amount.
function periodOf(ctx, row, words) {
  const options = [
    [row.offer.period, "offer.period"],
    [words.after, "line"],
    [words.before, "line"],
    [row.offer.label, "offer.label"],
    // "100 GB dat měsíčně" below an amount says how often the data come.
    [foreign(words.below).length ? null : words.below, "below"],
  ];
  for (const [text, via] of options) {
    const normalized = text && !ctx.masked(text) ? reading(text) : null;
    if (normalized) return { state: "present", text, normalized, via };
  }
  return { state: "absent", text: null, normalized: null };
}

function variantOf(ctx, row, words, table) {
  const tax = taxOf(words.after, words.before, row.offer.label, table?.variant, words.below);
  const options = [
    table?.variant,
    row.offer.label,
    words.after,
    words.before,
    // A label of its own box leaves nothing to the neighbours. The line that
    // shares the smaller box comes first.
    ...(row.offer.label ? [] : words.near),
  ];
  for (const text of options) {
    if (!text || ctx.masked(text) || text.length > 60) continue;
    const mode = modeOf(text);
    if (mode) return { state: "present", text, mode, tax };
  }
  const text = table?.variant || row.offer.label;
  return text && !ctx.masked(text) && !reading(text)
    ? { state: "present", text, mode: null, tax }
    : tax
      ? { state: "present", text: tax === "without" ? "bez DPH" : "s DPH", mode: null, tax }
      : { state: "absent", text: null, mode: null, tax };
}

// Row and column header of a table cell. The column that speaks about prices
// is the variant, the other header names the product.
function tableOf(row) {
  const t = row.table;
  if (!t) return null;
  const priceLike = (text) =>
    /cen[ay]|měsíčně|ročně|samostatně|spolu|úspor|slev|platba|kč/u.test(clean(text));
  if (!t.row || !t.column) return { product: null, variant: t.column || t.row || null };
  return priceLike(t.row) && !priceLike(t.column)
    ? { product: t.column, nodeId: t.columnId, variant: t.row }
    : { product: t.row, nodeId: t.rowId, variant: t.column };
}

const priceRoles = new Set(["current", "promotional"]);

// "Ochranná fólie na míru jen za 149 Kč": a heading that names a thing and its
// price in one breath. An appeal ("Pořiďte si…") or a starting price is none.
const named = /^(?=.*\p{L})(.+?)\s*(?:[–—:,-]\s*)?(?:(?:jen|pouze) )?(?:za|[–—:-])\s*$/iu;
function headline(ctx, row, headingId) {
  let node = row.nodeId;
  for (let i = 0; node && node !== headingId && i < 5; i++) node = ctx.raw.nodes[node]?.parentId;
  if (!node || node !== headingId) return null;
  const texts = (ctx.byNode.get(node) ?? []).filter((r) => typeof r.value === "string");
  const text = texts.find((r) => r.priceRefs?.length === 1);
  const ref = text?.priceRefs[0];
  if (ref?.sourceId !== row.occurrenceId || !Number.isInteger(ref.offset)) return null;
  const rest = text.value.slice(ref.offset + (ref.raw?.length ?? 0));
  const before = text.value.slice(0, ref.offset);
  const name = named.exec(before)?.[1];
  if (!name || lettered(rest) || lowest.test(clean(before)) || /^\p{L}+te(?!\p{L})/u.test(name))
    return null;
  return name;
}

// "<s>599 Kč</s> 399 Kč" on one line of a block: the second one is reduced.
function besideStruck(ctx, item, previous) {
  let node = item.nodeId;
  for (let i = 0; node && i < 4; i++) {
    for (const r of ctx.byNode.get(node) ?? []) {
      const ids = new Set(r.priceRefs?.map((x) => x?.sourceId));
      if (ids.size === 2 && ids.has(item.sourceId) && previous.some((p) => ids.has(p.sourceId)))
        return true;
      if (ids.size > 2) return false;
    }
    node = ctx.raw.nodes[node]?.parentId;
  }
  return false;
}

// Offers without a heading of their own. "U tarifu Rychlý drát je cena…" says
// the name itself. A box that opens with the closing words of the only H1
// ("Tarif 14 GB Bronzový" and "Bronzový je vhodný…") is the offer of the page.
const ofOffer =
  /(?:^|[^\p{L}])u (?:tarifu|služby|balíčku|licence) (.{2,60}?) (?:je|činí|stojí|zaplatíte|platíte)(?!\p{L})/iu;
function pageTitle(ctx) {
  const titles = ctx.raw.headings.filter((h) => Number(h.level) === 1);
  if (titles.length !== 1 || ctx.masked(titles[0].text)) return null;
  const words = clean(titles[0].text).split(" ");
  return words.length > 1 ? { heading: titles[0], words } : null;
}
function namedByPage(ctx, row, title) {
  if (!title) return null;
  let node = row.nodeId;
  for (let i = 0; node && i < 14; i++) {
    for (const r of ctx.byNode.get(node) ?? []) {
      if (typeof r.value !== "string") continue;
      if (r.priceRefs?.length !== 1) return r.priceRefs?.length > 1 ? null : undefined;
      const start = clean(r.value.slice(0, 200))
        .replace(/^(?:tarif|služba|balíček) /u, "")
        .split(" ");
      for (let size = title.words.length; size > 1; size--) {
        const tail = title.words.slice(-size);
        if (tail.every((w, k) => w === start[k])) return title.heading;
      }
    }
    node = ctx.raw.nodes[node]?.parentId;
  }
  return null;
}

// The first box of a detail page often has no heading of its own: the only H1
// is the last heading before the price and names what the page sells. An
// appeal ("Srovnejte a vyberte") or a question names nothing.
const orderOf = (nodeId) => Number(/-n(\d+)$/u.exec(nodeId ?? "")?.[1] ?? NaN);
function underTitle(ctx, row, title, pointed) {
  if (!title || !pointed) return null;
  const { heading, words } = title;
  const at = orderOf(row.nodeId),
    top = orderOf(heading.nodeId);
  if (!(top < at) || heading.text.includes("?") || words.some((w) => /^\p{L}{3,}te$/u.test(w)))
    return null;
  const between = ctx.raw.headings.some((h) => {
    const n = orderOf(h.nodeId);
    return !Number.isFinite(n) || (n > top && n < at);
  });
  return between ? null : heading;
}

export function observePrices(ctx) {
  const width = ctx.raw.snapshot.viewport?.width;
  const coverage = { shown: 0, notShown: {}, outsideContent: 0 };
  const list = [];
  const pageName = pageTitle(ctx);
  for (const row of ctx.raw.priceSources) {
    if (outsideContent.some((area) => row.areas[area])) {
      coverage.outsideContent++;
      continue;
    }
    const reason = shown(row, width);
    if (reason) {
      coverage.notShown[reason] = (coverage.notShown[reason] ?? 0) + 1;
      continue;
    }
    coverage.shown++;
    const { offer } = row;
    const table = tableOf(row);
    const block = offer.block;
    const carded = !!offer.cardId && offer.nameStatus === "known" && !!offer.headingId;
    const words = wording(ctx, row, table ? row.table.cellId : (offer.cardId ?? block?.id));
    const { role: spoken, from, others } = describe(ctx, row, words, table);
    // "349 Kč / měsíc za datovou SIM": an amount that opens its line and has its
    // period behind a slash is a price tag, whatever the rest of the line adds.
    const tag = !lettered(words.before) && /^\/\s*\p{L}/u.test(words.after);
    const said = spoken === "mention" && carded && tag ? "current" : spoken;
    const variant = variantOf(ctx, row, words, table);
    const pointed = priceRoles.has(said) && !lettered(words.before) && !!variant.mode;
    const byPage =
      table || carded || block
        ? null
        : (namedByPage(ctx, row, pageName) ?? underTitle(ctx, row, pageName, pointed));
    const kind = table ? "table" : carded ? "card" : block || byPage ? "block" : "text";
    const title = headline(ctx, row, carded ? offer.headingId : block?.headingId);
    const role = said === "mention" && title ? "current" : said;
    // "MMS za 5,60 Kč" in a text about calls is a price of the MMS.
    const unit =
      role === "usage" && !table && !carded
        ? /^(.*\p{L}.*?)\s+(?:je )?za\s*$/iu.exec(words.before)?.[1]
        : null;
    const stated = kind === "text" ? ofOffer.exec(words.before)?.[1] : null;
    const name = table
      ? table.product
      : (unit ??
        title ??
        (carded ? offer.name : (block?.name ?? byPage?.text ?? stated?.trim() ?? null)));
    const amount = decimal(String(row.amount).replace(/\s/gu, ""));
    const item = {
      id: "v" + (list.length + 1),
      sourceId: row.occurrenceId,
      nodeId: row.nodeId,
      kind,
      status: "READ",
      reasonCode: "VISIBLE_PRICE",
      product: {
        name,
        cardId: offer.cardId ?? block?.id ?? row.table?.tableId ?? null,
        headingId: table
          ? (table.nodeId ?? null)
          : (offer.headingId ?? block?.headingId ?? byPage?.nodeId ?? null),
      },
      variant,
      amount,
      ...(row.kind === "range" ? { endAmount: decimal(row.endAmount) } : {}),
      currency: row.currency,
      from,
      role,
      current: priceRoles.has(role) && kind !== "text",
      period: periodOf(ctx, row, words),
      boxId: offer.boxId ?? null,
      previousId: offer.previousId ?? null,
      visibility: row.visibility.viewport ? "in-viewport" : "reachable-by-scrolling",
      evidenceIds: [
        ctx.evidence("priceSources", row, { field: "amount", excerpt: row.raw }),
        ...words.rows.map((r) => ctx.evidence(groupOf(r), r, { field: "value", excerpt: r.value })),
      ],
      comparisons: [],
    };
    const heading = item.product.headingId && ctx.byNode.get(item.product.headingId);
    if (heading?.[0]) {
      const h = heading[0];
      item.product.evidenceId = ctx.evidence(groupOf(h), h, {
        field: groupOf(h) === "headings" ? "text" : "value",
        excerpt: h.text ?? h.value,
      });
    }
    if (ctx.masked(row.raw) || amount === null || row.amountStatus === "ambiguous") {
      item.status = "UNKNOWN";
      item.reasonCode = ctx.masked(row.raw) ? "MASKED_AMOUNT" : "AMBIGUOUS_AMOUNT";
    } else if (!name || ctx.masked(name)) {
      item.status = "UNASSIGNED";
      item.reasonCode = name ? "MASKED_PRODUCT" : "MISSING_PRODUCT_NAME";
    }
    if (others.length && ["mention", "one-time", "usage"].includes(role))
      item.subject = others.slice(0, 12).join(" ");
    list.push(item);
  }
  const struck = list.filter((x) => x.role === "previous");
  for (const item of list)
    if (
      item.role === "current" &&
      ["card", "block"].includes(item.kind) &&
      besideStruck(ctx, item, struck)
    )
      item.role = "promotional";
  // Where one offer is paid in instalments, its other monthly amount is one too
  // ("pro naše zákazníky"). A sum of savings is not an offer.
  const parts = new Set(
    list.filter((x) => x.role === "instalment" && x.product.cardId).map((x) => x.product.cardId),
  );
  for (const item of list) {
    if (!item.current) continue;
    if (parts.has(item.product.cardId) && item.period.normalized === "billing:1M")
      item.role = "instalment";
    else if (saving.test(clean(item.product.name))) item.role = "mention";
    else continue;
    item.current = false;
  }
  // Several current prices of one product need words that tell them apart.
  const groups = new Map();
  for (const item of list) {
    if (!item.current || item.status !== "READ") continue;
    const key = JSON.stringify([
      item.product.headingId ?? item.product.name,
      item.variant.text && clean(item.variant.text),
      item.variant.tax,
      item.period.normalized,
      item.boxId && item.role === "promotional" ? item.boxId : null,
    ]);
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }
  for (const group of groups.values()) {
    const sums = new Set(group.map((x) => x.amount + x.currency));
    if (sums.size > 1)
      for (const item of group) {
        item.status = "UNASSIGNED";
        item.reasonCode = "SEVERAL_PRICES_WITHOUT_VARIANT";
      }
  }
  ctx.report.visiblePrices = list;
  ctx.report.visibleCoverage = coverage;
  return list;
}

// "Komfort – 199 Kč / měsíčně" and rows of a current price table, opened or
// not. They only confirm or contradict the card, never replace it.
// "Tarify se slevou O2 Spolu:" introduces every line below it, up to the next
// introduction. Without one, the variant of a statement stays as written.
function introduced(ctx, row) {
  let node = row.nodeId;
  for (let depth = 0; node && depth < 8; depth++) {
    for (const text of ctx.byNode.get(node) ?? []) {
      const ref = text.priceRefs?.find((r) => r?.sourceId === row.occurrenceId);
      if (typeof text.value !== "string" || !Number.isInteger(ref?.offset)) continue;
      const lines = text.value.slice(0, ref.offset).split("\n").slice(0, -1);
      const lead = lines.findLast((l) => /:\s*$/u.test(l) && !priced(l));
      if (lead) return modeOf(lead);
    }
    node = ctx.raw.nodes[node]?.parentId;
  }
  return null;
}

function statements(ctx) {
  const found = [];
  for (const row of ctx.raw.priceSources) {
    if (!row.areas.faq || row.amountStatus === "ambiguous" || row.kind === "range") continue;
    const evidence = () => [
      ctx.evidence("priceSources", row, { field: "amount", excerpt: row.raw }),
    ];
    const open = !shown(row, ctx.raw.snapshot.viewport?.width);
    if (row.table) {
      const column = clean(row.table.column);
      if (!row.table.row || !/^(?:stávající|současná|aktuální) cena$/u.test(column)) continue;
      found.push({ name: row.table.row, mode: null, row, open, evidence });
      continue;
    }
    // A hidden answer is one string without line breaks. Its own paragraph is not.
    const words = wording(ctx, row, null, true);
    const lead = /^(?:tarif )?(.{2,80}?)\s*(?:[–—:-]|stojí)\s*$/iu.exec(words.before);
    if (!lead || saving.test(clean(words.after)) || later.test(clean(words.after))) continue;
    found.push({
      name: lead[1],
      mode: modeOf(words.after) ?? introduced(ctx, row),
      row,
      open,
      evidence,
    });
  }
  return found;
}

export function comparePrices(ctx, cards) {
  const { report } = ctx;
  if (!report.visiblePrices?.length) return;
  const declared = new Map();
  for (const r of report.results) {
    if (!r.ruleId.startsWith("OFFER.") || !r.offerId || !r.context?.sourceId) continue;
    declared.set(r.context.sourceId, [...(declared.get(r.context.sourceId) ?? []), r]);
  }
  const names = new Map();
  for (const card of cards)
    names.set(card.headingId ?? card.nodeId, [
      card.name,
      ...(card.labels ?? []),
      ...(card.product?.fields.name ?? []).map((x) => x.value),
    ]);
  const faq = statements(ctx);
  const anyDeclaration = report.entities.some((e) => ["Offer", "AggregateOffer"].includes(e.kind));
  for (const item of report.visiblePrices) {
    const rows = declared.get(item.sourceId) ?? [];
    if (rows.length)
      for (const r of rows)
        item.comparisons.push({
          source: "structured",
          field: r.propertyKey,
          status: r.status,
          reasonCode: r.reasonCode,
          resultId: r.id,
          offerId: r.offerId,
          declared: r.actual?.normalized ?? null,
        });
    else if (item.current)
      item.comparisons.push({
        source: "structured",
        status: "UNKNOWN",
        reasonCode: anyDeclaration ? "NO_CONFIRMED_COUNTERPART" : "NO_DECLARED_OFFER",
      });
    if (!item.current || item.status !== "READ") continue;
    const keys = new Set(
      [item.product.name, ...(names.get(item.product.headingId) ?? [])]
        .filter((x) => typeof x === "string")
        .map(nameKey),
    );
    const wanted = item.variant.mode === "standalone" ? null : item.variant.mode;
    const stated = faq.filter(
      (s) => keys.has(nameKey(s.name)) && (s.mode === "standalone" ? null : s.mode) === wanted,
    );
    const sums = new Set(stated.map((s) => compact(s.row.amount) + s.row.currency));
    for (const s of stated)
      item.comparisons.push({
        source: "faq",
        field: "price",
        status:
          sums.size > 1
            ? "UNKNOWN"
            : decimal(s.row.amount) === item.amount && s.row.currency === item.currency
              ? "PASS"
              : "FAIL",
        reasonCode: sums.size > 1 ? "CONTRADICTORY_FAQ" : "STATED_PRICE",
        opened: s.open,
        declared: decimal(s.row.amount),
        sourceId: s.row.occurrenceId,
        evidenceIds: s.evidence(),
      });
  }
}
