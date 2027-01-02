// The application in a real Chrome, unpacked from the ZIP that is handed over.
//   node tests/ui/native.mjs [--from <folder|zip>] [--browser <path>] [--only U03,U07] [--out <json>]
// Pages are made up and served on the address of www.o2.cz, nothing is read from the real web.
import { readFileSync, writeFileSync } from "node:fs";
import { allowed, broken, empty, offers } from "../inspector/pages.mjs";
import { launchPlain } from "./background.mjs";
import { launch, phase, sha } from "./chrome.mjs";

const arg = (name, other) => (process.argv.includes("--" + name) ? process.argv[process.argv.indexOf("--" + name) + 1] : other);
const from = arg("from", `AXO-${JSON.parse(readFileSync("extension-ui/manifest.json", "utf8")).version_name}.zip`);
const only = arg("only")?.split(",");
const started = Date.now();
const results = [];
// Three different failures: what the application shows, what the measurement could not decide, and Chrome
// that did not start. Only the first one speaks about the application, none of them counts as passed.
const fail = (text, kind) => Object.assign(new Error(text), { kind });
const expect = (ok, text, kind = "aplikace") => { if (!ok) throw fail(text, kind); };
const until = async (what, text, ms = 15000) => {
  for (const end = Date.now() + ms; ; await new Promise((r) => setTimeout(r, 50))) {
    if (await what()) return;
    expect(Date.now() < end, "nedočkal jsem se: " + text);
  }
};
const board = (p) => p.evaluate(() => ({ ...document.querySelector("#board").dataset }));
const text = (p, at) => p.evaluate((s) => document.querySelector(s)?.innerText ?? "", at);
const text1 = async (p, at) => (await text(p, at)).replace(/\s+/g, " ");
const scan = async (p) => { await p.click("#scan-action"); await phase(p, "ready"); };
const overview = (p) => p.click(".nav-item[data-view-to=inspector]");
const home = (p) => p.click(".nav-item[data-view-to=home]");
const cards = (p) => text(p, ".grid");

const plan = (price, more = "") => `<article class="d3-tariff"><h3>Jantar</h3><div class="d3-tariff__price-container"><div class="d3-tariff__price-comparison"><div class="d3-tariff__price-comparison__box"><strong>${price} Kč / měsíc</strong><div class="d3-text"><p>samostatně s DPH</p></div></div></div></div>${more}</article>`;
/** Two offers on one place. Which one is seen is decided only by the rules of a style sheet (#25). */
const swap = `<!doctype html><html lang="cs"><head><meta charset="utf-8"><title>Jantar</title><style>#two{opacity:0}</style><style id="rule"></style><script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@type": "Product", name: "Jantar", offers: [{ "@type": "Offer", name: "měsíčně", price: "619", priceCurrency: "CZK" }] })}</script></head><body><main><h1>Tarify</h1><section id="one">${plan(619)}</section><section id="two">${plan(641)}</section></main></body></html>`;

/** Every test has a Chrome of its own, so four of them may run at once. */
const TESTS = {
  U01: ["ikona otevře aplikaci nad správnou kartou a sama neskenuje", async (c) => {
    const [a, b] = [await c.page("jedna", offers({ letter: "Alfa" })), await c.page("dve", offers({ letter: "Omega" }))];
    const p = await c.icon(b);
    await p.waitForTimeout(700);
    const s = await board(p);
    expect(s.phase === "idle" && s.status === "idle" && s.request === "0", JSON.stringify(s));
    expect(/Tarify Omega/i.test(await text(p, "#source")), "název zdroje");
    expect((await text(p, "#scan-action")) === "Skenovat", "tlačítko");
    expect(!a.isClosed(), "původní karta");
  }],
  U02: ["sken, Zobrazit, důkaz Title a návrat bez dalšího skenu", async (c) => {
    const tab = await c.page("sken", offers());
    const p = await c.icon(tab);
    await scan(p);
    expect((await text(p, "#scan-action")) === "Zobrazit", "tlačítko po skenu");
    await p.click("#scan-action");
    await p.waitForSelector(".grid");
    const seen = await cards(p);
    expect(/Tarify Alfa/.test(seen) && /11\s*znaků/.test(seen), "hodnoty: " + seen);
    await p.click("[data-card=metadata]");
    const detail = await text(p, "#detail");
    expect(/Tarify Alfa/.test(detail) && /11 znaků/.test(detail), "Title v detailu: " + detail);
    const path = await p.evaluate(() => document.querySelector("#detail .fold.open pre").innerText);
    expect((await tab.evaluate((q) => document.querySelector(q)?.textContent, path)) === "Tarify Alfa", "cesta nevede k Title: " + path);
    await p.keyboard.press("Escape");
    expect(await p.evaluate(() => document.querySelector("#detail").hidden && document.activeElement.dataset.card === "metadata"), "zavření detailu a fokus");
    await home(p); await overview(p); await home(p);
    await p.waitForTimeout(300);
    expect((await board(p)).request === "1", "přechod spustil sken");
  }],
  U03: ["souhrn odpovídá stránce", async (c) => {
    const p = await c.icon(await c.page("souhrn", offers()));
    await scan(p); await overview(p);
    const stats = await p.evaluate(() => Object.fromEntries([...document.querySelectorAll(".bento")].map((b) => [b.closest("[data-card]").dataset.card, [...b.children].map((x) => x.innerText.replace(/\s+/g, " "))])));
    const number = (key, i) => parseInt(stats[key][i]);
    expect(number("links", 0) === 6, "odkazy " + stats.links);
    expect(number("images", 0) === 3 && number("images", 1) === 1 && number("images", 2) === 1, "obrázky " + stats.images);
    expect(number("prices", 0) === 3 && number("prices", 1) === 1 && number("prices", 2) === 1, "ceny " + stats.prices);
    // One of the three has the same amount in the data of the page. It is said in words, not as a confirmation.
    expect(/Stejná částka i v jiném zdroji: 1\. Správnost cen tím není potvrzená/.test(await text(p, "[data-card=prices] .card-text")), "věta o cenách");
    await p.click("[data-card=prices]");
    const detail = await text(p, "#detail");
    expect(/Možný rozpor/.test(detail) && /317/.test(detail) && /324/.test(detail) && /nepotvrzuje/.test(detail), detail);
    expect(!/v pořádku|ceny souhlasí|shoda s/i.test(detail), "potvrzená cena");
    expect((await p.evaluate(() => document.querySelector("#signal").className)) === (await p.evaluate(() => document.querySelector("#signal").title) ? "red" : ""), "noindex není červeně");
    return stats;
  }],
  U04: ["změna obsahu stáhne hodnocení i otevřený detail, obnova vrátí nové", async (c) => {
    const tab = await c.page("zmena", offers());
    const p = await c.icon(tab);
    await scan(p); await overview(p);
    await p.click("[data-card=metadata]");
    await tab.evaluate(() => { document.title = "Nový titulek stránky"; document.querySelector("strong").textContent = "1 Kč / měsíc"; });
    await phase(p, "old");
    const marks = await p.evaluate(() => ({ dots: document.querySelectorAll("#pane .dot, #pane .findings").length, signal: document.querySelector("#signal").className, note: document.querySelector(".note")?.innerText ?? "" }));
    expect(marks.dots === 0 && marks.signal === "", "zůstalo hodnocení " + JSON.stringify(marks));
    expect(/Obsah stránky se změnil/.test(marks.note), marks.note);
    expect((await board(p)).request === "1", "sken se spustil sám");
    await p.click("#detail-close");
    await p.click("[data-key=again]");
    await phase(p, "ready");
    expect(/20\s*znaků/.test(await cards(p)) && (await board(p)).request === "2", "nové hodnoty " + (await cards(p)));
  }],
  U05: ["změna jen v pravidlech stylů se projeví nejpozději po návratu na Přehled", async (c) => {
    const two = offers().replace("</main>", "</main><style>#jina{display:none}</style>").replace("<h1>", '<p id="jina">Jiný text nabídky</p><h1>');
    const tab = await c.page("styl", two);
    const p = await c.icon(tab);
    await scan(p);
    await tab.evaluate(() => { const s = document.styleSheets[0]; s.insertRule("article:first-of-type{opacity:0}", s.cssRules.length); s.insertRule("#jina{display:block}", s.cssRules.length); });
    const before = (await board(p)).phase;
    await overview(p);
    await phase(p, "old");
    return { beforeReturn: before };
  }],
  U06: ["nové načtení a jiná adresa: staré údaje hned zmizí", async (c) => {
    const tab = await c.page("prvni", offers());
    await (await c.page("druha", offers({ letter: "Omega" }))).close();
    const p = await c.icon(tab);
    await scan(p); await overview(p);
    await p.click("[data-card=prices]");
    await tab.reload();
    await phase(p, "gone", "blocked");
    expect(await p.evaluate(() => document.querySelector("#detail").hidden && !document.querySelector(".grid")), "starý výsledek po načtení");
    // Chrome keeps the grant inside one origin, a new scan is possible without the icon.
    await p.click("#intro-action");
    await phase(p, "ready");
    await tab.goto("https://www.o2.cz/axo-ui/druha");
    await phase(p, "gone", "blocked");
    expect(!/Alfa/.test(await text(p, "#pane")), "údaje předchozí adresy");
    await p.click("#intro-action");
    await phase(p, "ready");
    expect(/Omega/.test(await cards(p)) && !/Alfa/i.test(await text(p, "#board")), "nová stránka");
  }],
  U07: ["karta odejde na cizí web, zavření karty", async (c) => {
    const tab = await c.page("odchod", offers());
    await (await c.page("cizi", offers({ letter: "Cizi" }), "https://example.com")).close();
    const p = await c.icon(tab);
    await scan(p); await overview(p);
    await tab.goto("https://example.com/axo-ui/cizi");
    await phase(p, "blocked");
    const gone = await text(p, "#board");
    expect(!/Alfa|Cizi/i.test(gone) && !(await p.$(".grid")), "údaje cizí nebo předchozí stránky");
    await tab.close();
    await until(async () => /zavřená/.test(await text(p, "#pane")), "zpráva o zavřené kartě");
    expect((await text(p, "#intro-action")).includes("Vybrat stránku"), "nabídka výběru");
  }],
  U08: ["zavření během výsledku a během skenu", async (c) => {
    const tab = await c.page("zavrit", offers());
    const p = await c.icon(tab);
    await scan(p); await overview(p);
    await p.click("[data-card=links]");
    await tab.close();
    await phase(p, "blocked");
    expect(await p.evaluate(() => document.querySelector("#detail").hidden && !document.querySelector(".grid")), "výsledek zavřené karty");
    const second = await c.page("zavrit2", offers());
    const q = await c.icon(second);
    await q.click("#scan-action");
    await second.close();
    await phase(q, "blocked");
  }],
  U09: ["dvě karty se stejnou adresou se nespletou", async (c) => {
    const a = await c.page("stejna", offers({ letter: "Alfa" }));
    c.pages["/axo-ui/stejna"] = offers({ letter: "Omega", price: 455 });
    const b = await c.context.newPage();
    await b.goto(a.url());
    const pa = await c.icon(a), pb = await c.icon(b);
    expect(pa.url() !== pb.url(), "jeden panel pro dvě karty");
    await Promise.all([scan(pa), scan(pb)]);
    await overview(pa); await overview(pb);
    expect(/Alfa/.test(await cards(pa)) && !/Omega/.test(await cards(pa)), "první karta");
    expect(/Omega/.test(await cards(pb)) && !/Alfa/.test(await cards(pb)), "druhá karta");
    await a.evaluate(() => { document.querySelector("h1").textContent = "Změna"; });
    await phase(pa, "old");
    await pb.waitForTimeout(400);
    expect((await board(pb)).phase === "ready", "změna zasáhla druhou");
  }],
  U10: ["během skenu nejde spustit druhý a staré údaje nejsou vidět", async (c) => {
    const rows = Array.from({ length: 2500 }, (_, i) => `<p>Řádek <a href="/osobni/r${i}">odkaz ${i}</a></p>`).join("");
    const tab = await c.page("dlouha", offers().replace("</main>", rows + "</main>"));
    const p = await c.icon(tab);
    await scan(p); await overview(p);
    await p.evaluate(() => {
      window.seen = [];
      new MutationObserver(() => {
        const b = document.querySelector("#board").dataset;
        if (b.phase === "busy") window.seen.push({ text: document.querySelector(".grid")?.innerText ?? "", dots: document.querySelectorAll(".grid .dots").length, off: document.querySelector("#refresh")?.disabled, card: document.querySelector("#scan-action").disabled });
      }).observe(document.querySelector("#board"), { attributes: true, childList: true, subtree: true });
      document.querySelector("#refresh").click();
      document.querySelector("#refresh").click();
      document.querySelector("#scan-action").click();
    });
    await p.waitForFunction(() => window.seen.length && document.querySelector("#board").dataset.phase === "ready", null, { timeout: 45000 });
    const last = (await p.evaluate(() => window.seen)).at(-1);
    expect(last.dots > 5 && last.off && last.card && !/Alfa|znaků|317/.test(last.text), JSON.stringify(last));
    expect((await board(p)).request === "2", "požadavků " + (await board(p)).request);
  }],
  U11: ["výběr karty a vlastní adresa nespustí sken", async (c) => {
    const [a, b] = [await c.page("vyber-a", offers({ letter: "Alfa" })), await c.page("vyber-b", offers({ letter: "Omega" }))];
    const locked = await c.page("zamcena", offers({ letter: "Tajna" }));
    const pb = await c.icon(b);
    await pb.close();
    const p = await c.icon(a);
    await scan(p);
    await p.click("#source");
    await p.waitForSelector("#address-list [role=option]");
    const list = await text(p, "#address-list");
    expect(/Tarify Omega/.test(list) && /AXO nezná jejich obsah/.test(list) && !/Tajna/.test(list), list);
    await p.click("#address-list [role=option]:has-text('Omega')");
    await until(async () => /Omega/i.test(await text(p, "#source")), "přepnutí zdroje");
    await p.waitForTimeout(400);
    const s = await board(p);
    expect(s.phase === "idle" && s.request === "0", "výběr spustil sken " + JSON.stringify(s));
    // The icon finds the page by its new number, no other page opens.
    const before = c.context.pages().length;
    await c.icon(b, p);
    await p.waitForTimeout(500);
    expect(c.context.pages().length === before, "ikona otevřela další aplikaci");
    await scan(p); await overview(p);
    expect(/Omega/.test(await cards(p)) && !/Alfa/.test(await cards(p)), "výsledek vybrané karty");

    await p.click("#custom");
    await p.fill("#address-input", "https://example.com/neco");
    expect(await p.isDisabled("#use") && /jen stránky na www\.o2\.cz/.test(await text(p, "#address-list")), "cizí adresa");
    await p.fill("#address-input", "www.o2.cz/axo-ui/vyber-a");
    expect(!(await p.isDisabled("#use")), "adresa O2");
    const opened = c.context.waitForEvent("page");
    await p.click("#use");
    const fresh = await opened;
    await fresh.waitForLoadState();
    expect(fresh.url().endsWith("/axo-ui/vyber-a"), fresh.url());
    expect((await board(p)).request === "1" && /ikonu AXO/.test(await text(p, "#notice")), "vložení adresy spustilo sken nebo mlčí");
    await locked.close();
  }],
  U12: ["prázdná a neúplná stránka se liší", async (c) => {
    const p = await c.icon(await c.page("prazdna", empty));
    await scan(p); await overview(p);
    const none = { note: await text(p, ".note"), cards: await cards(p) };
    const q = await c.icon(await c.page("neuplna", broken));
    await scan(q); await overview(q);
    const part = { note: await text(q, ".note"), cards: await cards(q), head: await text(q, ".content-head") };
    expect(/není nic|nic nenašel/.test(none.note + (await text(p, ".content-head"))), JSON.stringify(none));
    expect(/Chybí/.test(none.cards) && /nemá hlavní nadpis/.test(none.cards), "chybějící prvky " + none.cards);
    expect(/Část stránky se nepodařilo přečíst/.test(part.note) && /jen část stránky/.test(part.head), JSON.stringify(part));
    await q.click("[data-key=why]");
    expect(/Přečteno jen částečně/.test(await text(q, "#detail")), "rozsah");
    const why = await q.evaluate(() => { for (const b of document.querySelectorAll("#detail .fold-head")) b.click(); return document.querySelector("#detail").innerText; });
    expect(/Blok dat má chybu v zápisu/.test(why) && /INVALID_JSON_OMITTED/.test(why), "důvod " + why);
    return { none, part };
  }],
  U13: ["povolená stránka nemá zelenou indexaci", async (c) => {
    const p = await c.icon(await c.page("povolena", allowed));
    await scan(p);
    const s = await p.evaluate(() => [document.querySelector("#signal").className, document.querySelector("#signal").title]);
    expect(s[0] !== "green" && /nejsou ověřené|nepotvrzuje/.test(s[1]), JSON.stringify(s));
    return s;
  }],
  U14: ["bez přístupu a bez karty", async (c) => {
    const [a, other] = [await c.page("pristup", offers()), await c.page("bez", offers({ letter: "Tajna" }))];
    const p = await c.icon(a);
    const ids = await p.evaluate(async () => (await chrome.tabs.query({})).filter((t) => !t.url).map((t) => t.id));
    for (const id of ids) {
      await p.evaluate((n) => { location.hash = n; }, id);
      await until(async () => (await board(p)).phase === "blocked", "stav bez přístupu");
      expect(!/Tajna/i.test(await text(p, "#board")) && /Přejít na kartu/.test(await text(p, "#scan-action")), "nabídka přechodu");
    }
    expect(ids.length > 0, "žádná karta bez přístupu");
    const q = await c.context.newPage();
    c.watch(q);
    await q.goto(`chrome-extension://${c.id}/index.html`);
    await phase(q, "blocked");
    expect(/Vybrat stránku/.test(await text(q, "#scan-action")), "bez karty");
    await other.close();
  }],
  U15: ["nehotové části mají vysvětlení a nic neshodí, ani Upozornění", async (c) => {
    const p = await c.icon(await c.page("nehotove", offers()));
    await scan(p);
    for (const view of [home, overview]) {
      if (view === overview) await view(p);
      const off = await p.$$("button[data-off]:visible");
      expect(off.length > 10, "nehotových prvků " + off.length);
      for (const b of off) {
        await p.evaluate(() => { document.querySelector("#notice").textContent = ""; });
        await b.evaluate((x) => x.click());
        expect((await text(p, "#notice")).length > 15, "bez vysvětlení: " + (await b.getAttribute("data-off")));
      }
    }
    const s = await board(p);
    expect(s.phase === "ready" && s.request === "1" && (await p.$(".grid")), "aplikace po klikání " + JSON.stringify(s));
  }],
  U16: ["jen klávesnicí, viditelný fokus, omezený pohyb", async (c) => {
    const p = await c.icon(await c.page("klavesy", offers()));
    await p.emulateMedia({ reducedMotion: "reduce" });
    const tabTo = async (q) => {
      for (let i = 0; i < 80; i++) {
        await p.keyboard.press("Tab");
        const at = await p.evaluate((s) => { const e = document.activeElement, t = e.querySelector(".dock-tile, .nav-item > span") ?? e, css = getComputedStyle(t); return { hit: e.matches(s), ring: css.outlineStyle !== "none" && parseFloat(css.outlineWidth) >= 2 || css.boxShadow !== "none" || e.matches("input"), name: e.id || e.textContent.trim().slice(0, 30) }; }, q);
        expect(at.ring, "fokus není vidět: " + at.name);
        if (at.hit) return;
      }
      throw new Error("Tab nedojde na " + q);
    };
    await tabTo("#scan-action");
    await p.keyboard.press("Enter");
    await phase(p, "ready");
    await tabTo("#scan-action");
    await p.keyboard.press("Enter");
    expect((await p.evaluate(() => document.activeElement.id)) === "overview-title", "fokus na nadpisu");
    await tabTo("[data-card=metadata]");
    await p.keyboard.press("Enter");
    expect((await p.evaluate(() => document.activeElement.id)) === "detail-title", "fokus v detailu");
    await p.keyboard.press("Escape");
    expect((await p.evaluate(() => document.activeElement.dataset.card)) === "metadata", "fokus zpět");
    const moving = await p.evaluate(() => document.getAnimations().filter((a) => a.playState === "running" && (a.effect.getComputedTiming().activeDuration > 50)).map((a) => a.animationName ?? a.transitionProperty));
    expect(!moving.length, "pohyb " + moving);
  }],
  U17: ["dlouhý název, dlouhá adresa a čtyři velikosti okna bez přetečení", async (c) => {
    const long = "Velmi dlouhý název stránky s nabídkou ".repeat(12);
    const name = "x".repeat(300);
    const p = await c.icon(await c.page(name, offers().replace(/<title>.*?<\/title>/, `<title>${long}</title>`).replace(/<h1>.*?<\/h1>/, `<h1>${long}${"y".repeat(400)}</h1>`)));
    await scan(p);
    const out = {};
    for (const [width, height] of [[1280, 800], [1440, 900], [1920, 1080], [1366, 768]]) {
      await p.setViewportSize({ width, height });
      for (const go of [home, overview]) {
        await go(p);
        await p.waitForTimeout(150);
        const bad = await p.evaluate(() => {
          const d = document.documentElement, list = [];
          if (d.scrollWidth > innerWidth || d.scrollHeight > innerHeight) list.push("stránka");
          for (const e of document.querySelectorAll("#board > *, #work > *, .context > *, .card, .card > *, .module, .module button")) {
            const r = e.getBoundingClientRect();
            if (r.width && (r.right > innerWidth + 1 || r.left < -1)) list.push("mimo okno " + e.className);
            const box = e.parentElement.getBoundingClientRect();
            if (r.width && e.parentElement.matches(".card, .module, .context") && (r.right > box.right + 1 || r.bottom > box.bottom + 1)) list.push("přes okraj " + (e.className || e.id || e.tagName));
          }
          return [...new Set(list)];
        });
        out[`${width}×${height} ${go.name}`] = bad;
      }
    }
    expect(Object.values(out).every((l) => !l.length), JSON.stringify(out));
  }],
  U18: ["ikona podruhé použije stejnou aplikaci, tmavý režim vydrží", async (c) => {
    const tab = await c.page("znovu", offers());
    const p = await c.icon(tab);
    await scan(p);
    await p.click("#theme");
    const before = c.context.pages().length;
    await c.icon(tab, p);
    await p.waitForFunction(() => document.querySelector("#board").dataset.request === "2");
    await phase(p, "ready");
    expect(c.context.pages().length === before, "přibyla karta");
    await p.reload();
    await phase(p, "idle");
    expect(await p.evaluate(() => document.querySelector("#shell").classList.contains("dark")), "tmavý režim");
  }],
  U19: ["výměna ceny jen přes CSSOM se pozná sama, bez zásahu a bez nového skenu", async (c) => {
    const tab = await c.page("cssom", swap);
    const p = await c.icon(tab);
    await scan(p); await overview(p);
    expect(/0\s*Možné rozpory/.test(await cards(p)), await cards(p));
    // Both pages write down their own moment, so that a slow test tool adds nothing to the delay.
    await p.evaluate(() => { const b = document.querySelector("#board"); new MutationObserver(() => { if (b.dataset.phase === "old") window.oldAt ??= Date.now(); }).observe(b, { attributes: true }); });
    const began = await tab.evaluate(() => { const s = document.querySelector("#rule").sheet; s.insertRule("#one{opacity:0}", 0); s.insertRule("#two{opacity:1}", 1); return Date.now(); });
    await phase(p, "old");
    const delayMs = (await p.evaluate(() => window.oldAt)) - began;
    const left = await p.evaluate(() => ({ dots: document.querySelectorAll("#pane .dot, #pane .findings").length, note: document.querySelector("[data-card=prices] .card-text").innerText }));
    expect(!left.dots && /předchozímu stavu/.test(left.note), JSON.stringify(left));
    expect((await board(p)).request === "1", "sken se spustil sám");
    expect(delayMs < 5000, "prodleva " + delayMs);
    await p.click("[data-key=again]"); await phase(p, "ready");
    await p.click("[data-card=prices]");
    expect(/641 Kč/.test(await text(p, "#detail")) && /Možný rozpor/.test(await text(p, "#detail")), await text(p, "#detail"));
    return { delayMs };
  }],
  U20: ["stránka neodpovídá: hodnocení zmizí, po odpovědi se vrátí", async (c) => {
    const tab = await c.page("zaseknuta", offers());
    const p = await c.icon(tab);
    await scan(p); await overview(p); await home(p);
    const before = await p.evaluate(() => document.querySelector("#signal").className);
    expect(before === "red", "před zaseknutím " + before);
    // The panel writes down its own two moments: the click and the first state without the old verdict.
    await p.evaluate(() => {
      const b = document.querySelector("#board");
      document.querySelector(".nav-item[data-view-to=inspector]").addEventListener("click", () => { window.clickedAt = Date.now(); }, { capture: true, once: true });
      new MutationObserver(() => { if (window.clickedAt && /^(checking|unsure)$/.test(b.dataset.phase)) window.goneAt ??= Date.now(); }).observe(b, { attributes: true });
    });
    const stuck = tab.evaluate(() => { const end = Date.now() + 10000; while (Date.now() < end); return Date.now(); });
    // A failure below closes Chrome while the page still waits. It must not hide the reason (#30).
    stuck.catch(() => {});
    await p.waitForTimeout(250);
    await overview(p);
    await phase(p, "checking", "unsure");
    const delayMs = await p.evaluate(() => window.goneAt - window.clickedAt);
    const marks = await p.evaluate(() => ({ dots: document.querySelectorAll("#pane .dot, #pane .findings").length, signal: document.querySelector("#signal").className, prices: document.querySelector("[data-card=prices]").innerText }));
    expect(delayMs < 1000, "hodnocení zůstalo " + delayMs + " ms");
    expect(!marks.dots && !marks.signal && !/Stejná částka/.test(marks.prices), JSON.stringify(marks));
    await phase(p, "unsure");
    expect(/Aktuálnost teď nejde ověřit/.test(await text(p, ".note")), await text(p, ".note"));
    await stuck;
    await phase(p, "ready");
    expect((await board(p)).request === "1", "odpověď spustila sken");
    return { delayMs };
  }],
  U21: ["konec validThrough stáhne hodnocení sám, bez změny stránky", async (c) => {
    const tab = await c.page("platnost", offers().replaceAll('"priceCurrency":"CZK"', '"priceCurrency":"CZK","validThrough":"2099-01-01T00:00:00Z"'));
    const p = await c.icon(tab);
    // The term is set only now. A repeated click on the icon or a slow start takes nothing from it (#30).
    // A computer under load needs more than ten seconds now and then. The term is then set again and later.
    let end, marginMs, leftMs, attempts = 0, known = "2099-01-01T00:00:00Z";
    for (const ms of [10000, 20000, 40000]) {
      attempts++;
      end = new Date(Date.now() + ms).toISOString();
      if (attempts > 1) await home(p);
      const from1 = known; known = end;
      expect(await tab.evaluate(([from, end]) => { let n = 0; for (const s of document.querySelectorAll('script[type="application/ld+json"]')) { const t = s.textContent.replaceAll(from, end); n += t !== s.textContent; s.textContent = t; } return n; }, [from1, end]), "termín se nenastavil", "měření");
      marginMs = Date.parse(end) - Date.now();
      if (attempts === 1) { await scan(p); await overview(p); }
      else { await overview(p); await phase(p, "old"); await p.click("[data-key=again]"); await phase(p, "ready"); }
      leftMs = Date.parse(end) - Date.now();
      if (leftMs > 1500) break;
    }
    expect(leftMs > 1500, "sken spotřeboval rezervu i napotřetí, zbylo " + leftMs + " ms", "měření");
    expect(/1\s*Možné rozpory/.test(await cards(p)), "před koncem " + (await cards(p)));
    await p.evaluate(() => { const b = document.querySelector("#board"); new MutationObserver(() => { if (b.dataset.phase === "old") window.oldAt ??= Date.now(); }).observe(b, { attributes: true }); });
    await phase(p, "old");
    const lateMs = (await p.evaluate(() => window.oldAt)) - Date.parse(end);
    expect(lateMs > 0 && lateMs < 4000, "o " + lateMs + " ms");
    expect(/Platnost údajů se změnila/.test(await text(p, ".note")), await text(p, ".note"));
    await p.click("[data-key=again]"); await phase(p, "ready");
    expect(/0\s*Možné rozpory/.test(await cards(p)) && /3\s*Bez závěru/.test(await cards(p)), "po konci " + (await cards(p)));
    return { marginMs, leftMs, lateMs, attempts };
  }],
  U22: ["sedm cen bez závěru nevypadá jako sedm ověřených", async (c) => {
    const tariff = (i) => `<article class="d3-tariff"><h3>Tarif ${"ABCDEFG"[i]}</h3><div class="d3-tariff__price-container"><div class="d3-tariff__price-comparison"><div class="d3-tariff__price-comparison__box"><strong>${311 + 10 * i} Kč / měsíc</strong><div class="d3-text"><p>samostatně s DPH</p></div></div></div></div></article>`;
    const p = await c.icon(await c.page("sedm", `<!doctype html><html lang="cs"><head><meta charset="utf-8"><title>Sedm tarifů</title></head><body><main><h1>Sedm tarifů</h1>${[0, 1, 2, 3, 4, 5, 6].map(tariff).join("")}</main></body></html>`));
    await scan(p); await overview(p);
    const card = (await text(p, "[data-card=prices]")).replace(/\s+/g, " ");
    expect(/7 Nalezené ceny/.test(card) && /0 Možné rozpory/.test(card) && /7 Bez závěru/.test(card) && /Správnost žádné z nalezených cen není ověřená/.test(card), card);
    const head = await text(p, ".content-head");
    expect(/Správnost údajů tím není potvrzená/.test(head) && /Čas skenu/.test(head) && !/Kontrola je úplná/.test(head), head);
    expect(!(await p.$("[data-card=prices] .dot")), "barva u cen");
    await p.click("[data-card=prices]");
    const detail = await text(p, "#detail");
    expect((detail.match(/· Bez závěru/g) ?? []).length === 7 && /Čas skenu/.test(detail) && /není ověřená/.test(detail), detail);
    expect(!/v pořádku|souhlas|platné ceny/i.test(card + head + detail), "potvrzení");
  }],
  U23: ["opačné podmínky nedají rozpor ani stejnou částku, stejné ano", async (c) => {
    const out = {};
    for (const [name, left, right, want] of [
      ["opacne", "do 26 let", "od 26 let", /0\s*Možné rozpory\s*1\s*Bez závěru/],
      ["stejne", "do 26 let", "do 26 let", /1\s*Možné rozpory\s*0\s*Bez závěru/],
    ]) {
      const t = (x) => `Nabídka pouze pro zákazníky ${x}.`;
      const ld = { "@context": "https://schema.org", "@type": "Product", name: "Jantar", offers: [{ "@type": "Offer", name: "měsíčně", price: "641", priceCurrency: "CZK", description: t(right) }] };
      const p = await c.icon(await c.page(name, `<!doctype html><html lang="cs"><head><meta charset="utf-8"><title>Jantar</title><script type="application/ld+json">${JSON.stringify(ld)}</script></head><body><main><h1>Tarify</h1>${plan(619, `<p>${t(left)}</p>`)}</main></body></html>`));
      await scan(p); await overview(p);
      out[name] = (await text(p, "[data-card=prices]")).replace(/\s+/g, " ");
      expect(want.test(out[name]), name + ": " + out[name]);
    }
    return out;
  }],
  U24: ["neexistující datum v unavailable_after není povolení", async (c) => {
    const out = [];
    for (const date of ["2099-02-29T08:00:00Z", "2099-04-31T08:00:00Z"]) {
      const p = await c.icon(await c.page("datum-" + out.length, allowed.replace("<title>", `<meta name="robots" content="unavailable_after: ${date}"><title>`)));
      await scan(p);
      const s = await p.evaluate(() => [document.querySelector("#signal").className, document.querySelector("#signal").title]);
      expect(s[0] === "orange" && !/nenašlo/.test(s[1]), JSON.stringify(s));
      out.push(s);
    }
    return out;
  }],
  U25: ["pravidelná kontrola nezavírá detail, nehýbe fokusem a neskenuje", async (c) => {
    const p = await c.icon(await c.page("klid", offers()));
    await scan(p); await overview(p);
    await p.click("[data-card=metadata]");
    await p.click("[data-key=fold-1]");
    await p.evaluate(() => { window.moved = 0; window.asked = document.querySelector("#detail .fold.open"); new MutationObserver((l) => (window.moved += l.length)).observe(document.querySelector("#pane"), { childList: true, subtree: true }); });
    await p.waitForTimeout(4500);
    const s = await p.evaluate(() => ({ moved: window.moved, kept: window.asked.isConnected, open: document.querySelectorAll("#detail .fold.open").length, focus: document.activeElement.dataset.key }));
    expect(s.moved === 0 && s.kept && s.open === 2 && s.focus === "fold-1", JSON.stringify(s));
    expect((await board(p)).request === "1" && (await board(p)).phase === "ready", JSON.stringify(await board(p)));
  }],
  U26: ["navigace uprostřed skenu: pozdní výsledek staré stránky se neukáže", async (c) => {
    const rows = Array.from({ length: 4000 }, (_, i) => `<p>Řádek <a href="/osobni/r${i}">odkaz ${i}</a></p>`).join("");
    const tab = await c.page("pozdni", offers().replace("</main>", rows + "</main>"));
    await (await c.page("nova", offers({ letter: "Omega" }))).close();
    const p = await c.icon(tab);
    await p.evaluate(() => { window.late = []; new MutationObserver(() => { const b = document.querySelector("#board"); if (b.dataset.phase === "ready") window.late.push(b.innerText.slice(0, 200)); }).observe(document.querySelector("#board"), { attributes: true }); });
    await p.click("#scan-action");
    await tab.goto("https://www.o2.cz/axo-ui/nova");
    await p.waitForFunction(() => document.querySelector("#board").dataset.phase !== "busy", null, { timeout: 45000 });
    await overview(p);
    await p.waitForTimeout(1500);
    expect(!/Alfa/.test(await text(p, "#pane")), "údaje opuštěné stránky: " + (await text(p, "#pane")).slice(0, 300));
    return { phase: (await board(p)).phase };
  }],
  U27: ["návrat z jiné karty nespustí sken a výsledek znovu ověří", async (c) => {
    const tab = await c.page("navrat", offers());
    const p = await c.icon(tab);
    await scan(p); await overview(p);
    await tab.bringToFront();
    await p.waitForTimeout(3500);
    await p.bringToFront();
    await phase(p, "ready");
    expect((await board(p)).request === "1", "návrat spustil sken");
    await tab.bringToFront();
    await tab.evaluate(() => { document.querySelector("strong").textContent = "1 Kč / měsíc"; });
    await p.bringToFront();
    await phase(p, "old");
    expect((await board(p)).request === "1", "změna spustila sken");
  }],
  U28: ["citlivý titulek karty se neobjeví nikde, běžný zůstane", async (c) => {
    const key = "q7" + Math.random().toString(36).slice(2, 10) + "4";
    const secret = (t) => offers({ letter: "Alfa" }).replace(/<title>.*?<\/title>/, `<title>${t}</title>`);
    const plainTab = await c.page("bezny", offers({ letter: "Omega" }));
    const usual = await plainTab.title();
    await (await c.icon(plainTab)).close();
    const out = [];
    for (const [i, title] of ["Heslo je " + key, "Vítejte " + key].entries()) {
      const tab = await c.page("titulek-" + i, secret(title).replace("<h1>", `<p>Heslo je ${key}</p><h1>`));
      const p = await c.icon(tab);
      await p.evaluate((key) => {
        window.leaks = [];
        const look = () => { if ((document.title + document.documentElement.outerHTML + JSON.stringify([localStorage, sessionStorage])).includes(key)) window.leaks.push(document.querySelector("#board").dataset.phase); };
        new MutationObserver(look).observe(document.documentElement, { subtree: true, childList: true, attributes: true, characterData: true });
        look();
      }, key);
      const clean = async (step) => expect(!(await p.evaluate((key) => window.leaks.length || (document.title + document.documentElement.outerHTML).includes(key), key)), `${step}: ${title.split(" ")[0]} …`);
      await clean("před skenem");
      expect((await text(p, "#source-title")) !== "" && /titulek-/.test(await p.evaluate(() => document.title)), "bezpečné označení");
      const list = async () => { await p.click("#source"); await p.waitForSelector("#address-list [role=option]"); return text(p, "#address-list"); };
      expect((await list()).includes(usual), "běžný název v seznamu");
      await clean("seznam před skenem");
      await p.keyboard.press("Escape");
      expect(await p.evaluate(() => !document.querySelector("#address-list").childNodes.length && !document.querySelector("#address-input").value), "seznam zůstal v dokumentu");
      await scan(p); await clean("po skenu");
      await list(); await clean("seznam po skenu");
      await p.click(`#address-list [role=option]:has-text("${usual}")`);
      await until(async () => (await p.evaluate(() => document.title)).includes(usual), "běžný název po přepnutí");
      await list(); await p.click(`#address-list [role=option]:has-text("titulek-${i}")`);
      await until(async () => /titulek-/.test(await p.evaluate(() => document.title)), "návrat ke kartě");
      await clean("po návratu");
      await tab.evaluate((key) => { document.title = "Nové heslo: " + key; }, key);
      await p.waitForTimeout(300); await clean("změna titulku");
      await tab.close(); await phase(p, "blocked"); await clean("zavřená karta");
      await p.close();
      out.push(title.split(" ")[0]);
    }
    return { usual, out };
  }],
  U29: ["Zobrazit a skutečný návrat ze skryté karty: ani jeden vzorek staré shody před odpovědí stránky", async () => {
    // Chrome itself hides the tab here. Nothing in the application or in the document is replaced.
    const out = {}, few = [];
    const c = await startChrome("U29", launchPlain);
    try {
      for (const [mode, change] of [["zobrazit", true], ["zobrazit-beze-zmeny", false], ["navrat", true], ["navrat-beze-zmeny", false], ["navrat-po-case", true], ["navrat-nedostupna", true]]) {
        const back = mode.startsWith("navrat"), silent = mode.endsWith("nedostupna");
        const tab = await c.page(mode, swap), p = await c.icon(tab);
        const at = (...names) => c.until(() => p.evaluate((n) => n.includes(document.querySelector("#board").dataset.phase), names), `${mode}: ${names}`, 45000);
        const click = (q) => p.evaluate((q) => document.querySelector(q).click(), q);
        const read = (q) => p.evaluate((q) => document.querySelector(q)?.innerText ?? "", q);
        await click("#scan-action"); await at("ready");
        if (back) {
          await click("#scan-action"); await at("ready");
          await c.until(() => p.evaluate(() => !!document.querySelector("[data-card=prices]")), "přehled");
          await click("[data-card=prices]");
          expect(/Stejná částka/.test(await read("#detail")), "výchozí shoda");
        }
        await p.evaluate(() => {
          window.samples = []; window.turns = []; window.states = [];
          const take = () => { const seen = document.visibilityState === "visible", shown = !document.querySelector("#work").hidden && seen; window.samples.push([Date.now(), seen, shown && /jiném zdroji: 1|619 Kč[^]*Stejná částka/.test(document.querySelector("#work").innerText)]); };
          document.addEventListener("visibilitychange", () => { window.turns.push([Date.now(), document.visibilityState]); take(); });
          // A frame for every picture that a person can see, a message between the frames under load.
          const frame = () => { take(); requestAnimationFrame(frame); };
          frame();
          // A state that lasts for one moment is written down when it comes, nobody has to catch it.
          const b = document.querySelector("#board");
          new MutationObserver(() => window.states.push([Date.now(), b.dataset.phase, !/Stejná částka/.test(document.querySelector("#detail").innerText)])).observe(b, { attributes: true, attributeFilter: ["data-phase"] });
          new MutationObserver(take).observe(document.querySelector("#work"), { subtree: true, childList: true, characterData: true, attributes: true });
        });
        if (back) {
          await tab.show();
          await c.until(() => p.evaluate(() => document.visibilityState === "hidden"), "Chrome kartu opravdu skryl");
          await new Promise((r) => setTimeout(r, mode.endsWith("case") ? 4200 : 350));
        }
        if (change) await tab.evaluate(() => { const s = document.querySelector("#rule").sheet; s.insertRule("#one{opacity:0}", 0); s.insertRule("#two{opacity:1}", 1); });
        const { began, free } = await c.hold(tab);
        await new Promise((r) => setTimeout(r, 40));
        if (back) { await p.show(); await c.until(() => p.evaluate(() => document.visibilityState === "visible"), "Chrome kartu ukázal"); }
        else await click("#scan-action");
        // The page answers only when enough pictures were taken and the expected state came. So the load
        // of the computer makes the measurement longer, not weaker.
        try {
          await c.until(() => p.evaluate(({ began, silent }) => Date.now() - began > 1300 && window.samples.filter(([t, seen]) => seen && t >= began).length > 30 && (!silent || window.states.some(([t, s]) => t >= began && s === "unsure")), { began, silent }), "dost vzorků", 25000);
        } catch { /* decided below from what was written down */ } finally { free(); }
        await at(change ? "old" : "ready");
        const freeAt = await tab.evaluate(() => window.freeAt);
        const { samples, turns, states } = await p.evaluate(() => ({ samples: window.samples, turns: window.turns, states: window.states }));
        const waited = samples.filter(([t, seen]) => seen && t >= began && t < freeAt), stale = waited.filter(([, , old]) => old).length;
        out[mode] = { samples: waited.length, stale, turns: turns.map(([t, v]) => [t - began, v]), states: states.filter(([t]) => t >= began).map(([t, s]) => [t - began, s]) };
        // The verdict of the application. It is never excused by a slow computer.
        expect(stale === 0, `STARÁ SHODA ${mode} ${JSON.stringify(out[mode])}`);
        if (back) expect(turns.map(([, v]) => v).join() === "hidden,visible", `${mode}: přechod karty ${JSON.stringify(turns)}`, "měření");
        const unsure = states.find(([t, s]) => t >= began && s === "unsure");
        if (silent && !unsure) few.push(`${mode}: stav „nelze ověřit“ nenastal`);
        if (silent && unsure) expect(unsure[2], "nedostupná stránka má závěr");
        // What the measurement itself is worth is a different question and has a different sentence.
        if (waited.length <= 20) few.push(`${mode} ${waited.length}`);
        if (!change) expect(/Stejná částka i v jiném zdroji: 1/.test(await read(".grid")), "shoda se po potvrzení vrátí");
        expect((await p.evaluate(() => document.querySelector("#board").dataset.request)) === "1", "návrat spustil sken");
        await p.close(); await tab.close();
      }
    } finally { await c.close(); }
    expect(!few.length, `MÁLO VZORKŮ, měření nerozhodlo (stará shoda se neobjevila): ${few.join(", ")} ${JSON.stringify(out)}`, "měření");
    return out;
  }],
  U30: ["klávesnicí: Skenovat na první Tab, po skenu hned Zobrazit, zaměření jinde zůstane", async (c) => {
    const p = await c.icon(await c.page("fokus", offers()));
    // The first press of Tab after the opening reaches the action (19 presses in 1.5.2, #30).
    let tabs = 0;
    const order = [];
    for (; tabs < 40 && (await p.evaluate(() => document.activeElement.id)) !== "scan-action"; tabs++) await p.keyboard.press("Tab");
    expect(tabs === 1, "ke Skenovat je stisků Tab: " + tabs);
    // Behind it the order goes on as the board is read: the other module, the menu, the source, the tools, the dock.
    for (let i = 0; i < 40; i++) {
      await p.keyboard.press("Tab");
      const part = await p.evaluate(() => { const e = document.activeElement; return e === document.body ? null : ["#modules", ".side-menu", ".address-row", ".today-strip", ".explore", ".dock-bar"].find((q) => e.closest(q)) ?? "?"; });
      if (!part) break;
      if (order.at(-1) !== part) order.push(part);
    }
    expect(order.join() === "#modules,.side-menu,.address-row,.today-strip,.explore,.dock-bar", "pořadí " + order);
    await p.evaluate(() => document.activeElement.blur());
    await p.focus("#scan-action"); await p.keyboard.press("Enter"); await phase(p, "ready");
    expect((await p.evaluate(() => document.activeElement.id)) === "scan-action", "fokus se ztratil");
    await p.keyboard.press("Enter");
    expect((await board(p)).view === "inspector", "druhý Enter neotevřel výsledek");
    const q = await c.icon(await c.page("fokus-jinde", offers()));
    await q.focus("#scan-action");
    // The person goes on in the same moment in which the scan starts.
    await q.evaluate(() => { document.querySelector("#scan-action").click(); document.querySelector("#theme").focus(); });
    await phase(q, "ready");
    expect((await q.evaluate(() => document.activeElement.id)) === "theme", "fokus se přesunul");
    // Somebody who clicked into the empty page stays there.
    const r = await c.icon(await c.page("fokus-plocha", offers().replace("</main>", "<p>x</p>".repeat(6000) + "</main>")));
    await r.focus("#scan-action"); await r.keyboard.press("Enter");
    await r.evaluate(() => document.body.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })));
    await phase(r, "ready");
    expect((await r.evaluate(() => document.activeElement === document.body)), "fokus se vrátil proti vůli");
    return { tabs, order };
  }],
  U31: ["přihlašovací kód v titulku je skrytý na celé cestě až k Metadata → Title", async (c) => {
    const digits = (n) => String(Math.floor(10 ** (n - 1) + Math.random() * 9 * 10 ** (n - 1)));
    const plainTab = await c.page("bezny", offers({ letter: "Omega" }).replace(/<title>.*?<\/title>/, "<title>Ověřovací kód nedorazil – O2 podpora</title>"));
    const usual = await plainTab.title();
    // The list names only the tabs that the person opened with the icon.
    await (await c.icon(plainTab)).close();
    const count = {};
    for (const [i, make] of [
      (k) => `Přihlašovací kód je ${k}`, (k) => `${k} je váš přihlašovací kód`, (k) => `Váš jednorázový kód: ${k} | O2`, (k) => `Kód pro přihlášení ${k}`,
      (k) => `Ověřovací kód (platí 5 minut): ${k}`, (k) => `Přihlašovacím kódem ${k} se přihlásíte`, (k) => `${k} is your verification code`,
      // Another number, an abbreviation or an order stands in front of the code (#30, third round).
      (k) => `Přihlašovací kód k zakázce č. 17 zní ${k}`, (k) => `Ověřovací kód na 3. kartu: ${k}`, (k) => `Přihlašovací kód pro tel. č. 9, platný 5 min., je ${k}`, (k) => `Login code for account no. 17 is ${k}`,
    ].entries()) {
      const key = digits(6), other = digits(6), title = make(key);
      const html = offers({ letter: "Alfa" }).replace(/<title>.*?<\/title>/, `<title>${title}</title><meta property="og:title" content="${title}"><script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@type": "WebPage", name: title })}</script>`).replace(/<h1>.*?<\/h1>/, `<h1>${title}</h1><p>${title}</p><button aria-label="${title}">x</button>`);
      const tab = await c.page("kod-" + i, html), p = await c.icon(tab);
      await p.evaluate((keys) => {
        window.leaks = []; window.copied = [];
        navigator.clipboard.writeText = async (t) => { window.copied.push(t); };
        const look = () => { const all = document.title + document.documentElement.outerHTML + [...document.querySelectorAll("input")].map((e) => e.value) + JSON.stringify([localStorage, sessionStorage, window.copied]); if (keys.some((k) => all.includes(k))) window.leaks.push(document.querySelector("#board").dataset.phase); };
        new MutationObserver(look).observe(document.documentElement, { subtree: true, childList: true, attributes: true, characterData: true });
        window.look = look; look();
      }, [key, other]);
      const clean = async (step) => expect(!(await p.evaluate(() => (window.look(), window.leaks.length))), `podoba ${i + 1}: kód je vidět, ${step}`);
      await clean("před skenem");
      await scan(p); await clean("po skenu");
      await overview(p); await clean("přehled");
      await p.click("[data-card=metadata]");
      await p.evaluate(() => document.querySelectorAll("#detail .fold:not(.open) button, #detail .fold:not(.open) summary").forEach((b) => b.click()));
      expect(/Title/.test(await text(p, "#detail")), "detail Title");
      await clean("Metadata → Title");
      // What a person marks in the detail and copies with the keyboard, and the one button that copies.
      await p.evaluate(() => { const range = document.createRange(); range.selectNodeContents(document.querySelector("#detail")); getSelection().removeAllRanges(); getSelection().addRange(range); window.copied.push(getSelection().toString()); getSelection().removeAllRanges(); });
      await clean("kopírování");
      await p.keyboard.press("Escape"); await home(p);
      await p.click("#copy"); await p.waitForTimeout(50);
      expect((await p.evaluate(() => window.copied.length)) === 2, "kopírování adresy");
      await clean("kopírování adresy");
      await p.click("#source"); await p.waitForSelector("#address-list [role=option]");
      expect((await text(p, "#address-list")).includes(usual), "běžný titulek v seznamu");
      await clean("seznam karet");
      await p.click(`#address-list [role=option]:has-text("${usual}")`);
      await until(async () => (await p.evaluate(() => document.title)).includes(usual), "běžný titulek po přepnutí");
      await clean("po přepnutí");
      await p.click("#source"); await p.click(`#address-list [role=option]:has-text("kod-${i}")`);
      await until(async () => /kod-/.test(await p.evaluate(() => document.title)), "návrat ke kartě");
      await tab.evaluate((t) => { document.title = t; }, make(other));
      await p.waitForTimeout(300); await clean("změna titulku");
      await p.close(); await tab.close();
      count.forms = i + 1;
    }
    return count;
  }],
  U32: ["celá podmínka odběru: jediná cena, stejný nález v přehledu i detailu, pravdivý důvod", async (c) => {
    const own = "Cena platí jen při odběru dvou služeb (za 415 Kč a 885 Kč).", list = (b) => `<p>Cena platí jen při odběru těchto služeb:</p><ul><li>internet za 415 Kč</li><li>televize za ${b} Kč</li></ul>`;
    const html = (text, q, said) => `<!doctype html><html lang="cs"><head><meta charset="utf-8"><title>Jantar</title></head><body><main><h1>Tarify</h1>${plan(619, text)}<div class="d3-faq"><div class="d3-faq__question"><button aria-controls="ans" aria-expanded="false">Jaký je ceník?</button><div id="ans" hidden><p>Jantar – ${q} Kč měsíčně.</p>${said}</div></div></div></main></body></html>`;
    const p1 = (t) => `<p>${t}</p>`, out = [];
    for (const [name, text, q, said, want, reason] of [
      ["shoda", p1(own), 619, p1(own), "Stejná částka"],
      ["rozpor", p1(own), 652, p1(own), "Možný rozpor"],
      ["seznam", list(885), 619, list(885), "Stejná částka"],
      ["seznam-jiny", list(885), 619, list(895), "Bez závěru", /karta uvádí jinou \(„[^“]*885 Kč/],
      ["jina", p1(own), 619, p1(own.replace("885", "895")), "Bez závěru", /karta uvádí jinou \(„[^“]*885 Kč/],
      ["zadna", p1(own), 619, "", "Bez závěru", /odpověď ji neuvádí/],
    ]) {
      const p = await c.icon(await c.page("podminka-" + name, html(text, q, said)));
      await scan(p); await overview(p);
      const card = (await text1(p, "[data-card=prices]"));
      expect(/1 Nalezené ceny/.test(card), name + ": " + card);
      expect(want === "Možný rozpor" ? /1 Možné rozpory/.test(card) : /0 Možné rozpory/.test(card), name + ": " + card);
      expect((want === "Bez závěru") === /1 Bez závěru/.test(card), name + ": " + card);
      await p.click("[data-card=prices]");
      const heads = await p.evaluate(() => [...document.querySelectorAll("#detail .fold-head small")].map((e) => e.innerText)), detail = await text1(p, "#detail");
      expect(heads.length === 1 && heads[0].startsWith("619 Kč") && heads[0].includes(want), name + ": " + heads);
      if (reason) expect(reason.test(detail), name + ": " + detail);
      out.push([name, heads[0]]);
      await p.close();
    }
    // The opposite: two amounts that are both prices stay two.
    const two = plan(619).replace("</article>", plan(885).match(/<div class="d3-tariff__price-container">[^]*<\/div>/)[0].replace("samostatně", "s O2 Spolu") + "</article>");
    const p = await c.icon(await c.page("dve-ceny", html("", 619, "").replace(plan(619, ""), two)));
    await scan(p); await overview(p);
    expect(/2 Nalezené ceny/.test(await text1(p, "[data-card=prices]")), "dvě ceny: " + (await text1(p, "[data-card=prices]")));
    return out;
  }],
};

let environment, files, repeatedClicks = 0;
const failedStarts = [];
// Chrome that did not start says nothing about the application. It gets one more try and the failure is reported.
async function startChrome(id, start = launch) {
  for (let n = 1; ; n++)
    try { return await start({ from, browser: arg("browser") }); }
    catch (e) {
      failedStarts.push({ id, attempt: n, error: String(e.message).split("\n")[0].slice(0, 200) });
      console.log("     ", id, "Chrome se nespustil, pokus", n);
      if (n === 2) throw fail("Chrome se nespustil: " + e.message, "spuštění");
    }
}
const queue = Object.entries(TESTS).filter(([id]) => !only || only.includes(id));
await Promise.all(Array.from({ length: 4 }, async () => {
  for (let next; (next = queue.shift()); ) {
    const [id, [name, run]] = next;
    const from1 = Date.now();
    let c, error, kind, detail;
    try {
      c = await startChrome(id);
      environment ??= c.environment;
      files ??= c.files;
      detail = await run(c);
      // Chrome itself reports the missing pictures of the made-up pages, nothing of ours.
      expect(!c.log.length, "chyby v konzoli aplikace: " + c.log.join(" | "));
    } catch (e) { error = e.message; kind = e.kind ?? "aplikace"; }
    if (c?.lost.length) { repeatedClicks += c.lost.length; console.log("     ", id, "první kliknutí Chrome nepředal:", c.lost.length); }
    await c?.close().catch(() => {});
    results.push({ id, name, ok: !error, ms: Date.now() - from1, ...(error && { kind, error }), ...(detail && { detail }) });
    console.log(error ? `FAIL (${kind})` : "ok  ", id, name, error ?? "");
  }
}));
results.sort((a, b) => a.id.localeCompare(b.id));
const passed = results.filter((r) => r.ok).length;
console.log(`${passed}/${results.length} · ${from} · ${environment?.browser} · ${Math.round((Date.now() - started) / 1000)} s`);
if (arg("out")) writeFileSync(arg("out"), JSON.stringify({ from, sha256: from.endsWith(".zip") ? sha(readFileSync(from)) : null, environment, when: new Date(started).toISOString(), pages: "vymyšlené, podstrčené na adresu www.o2.cz", passed, total: results.length, repeatedClicks, failedStarts, results, files }, null, 2) + "\n");
process.exitCode = passed === results.length ? 0 : 1;
