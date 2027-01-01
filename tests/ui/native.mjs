// The application in a real Chrome, unpacked from the ZIP that is handed over.
//   node tests/ui/native.mjs [--from <folder|zip>] [--browser <path>] [--only U03,U07] [--out <json>]
// Pages are made up and served on the address of www.o2.cz, nothing is read from the real web.
import { readFileSync, writeFileSync } from "node:fs";
import { allowed, broken, empty, offers } from "../inspector/pages.mjs";
import { launch, phase, sha } from "./chrome.mjs";

const arg = (name, other) => (process.argv.includes("--" + name) ? process.argv[process.argv.indexOf("--" + name) + 1] : other);
const from = arg("from", `AXO-${JSON.parse(readFileSync("extension-ui/manifest.json", "utf8")).version_name}.zip`);
const only = arg("only")?.split(",");
const started = Date.now();
const results = [];
const expect = (ok, text) => { if (!ok) throw new Error(text); };
const until = async (what, text, ms = 15000) => {
  for (const end = Date.now() + ms; ; await new Promise((r) => setTimeout(r, 50))) {
    if (await what()) return;
    expect(Date.now() < end, "nedočkal jsem se: " + text);
  }
};
const board = (p) => p.evaluate(() => ({ ...document.querySelector("#board").dataset }));
const text = (p, at) => p.evaluate((s) => document.querySelector(s)?.innerText ?? "", at);
const scan = async (p) => { await p.click("#scan-action"); await phase(p, "ready"); };
const overview = (p) => p.click(".nav-item[data-view-to=inspector]");
const home = (p) => p.click(".nav-item[data-view-to=home]");
const cards = (p) => text(p, ".grid");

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
    expect(number("prices", 0) === 3 && number("prices", 1) === 1 && number("prices", 2) === 2, "ceny " + stats.prices);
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
    expect(/není nic|Kontrola doběhla/.test(none.note + (await text(p, ".content-head"))), JSON.stringify(none));
    expect(/Chybí/.test(none.cards) && /nemá hlavní nadpis/.test(none.cards), "chybějící prvky " + none.cards);
    expect(/Část stránky se nepodařilo přečíst/.test(part.note) && /částečná/.test(part.head), JSON.stringify(part));
    await q.click("[data-key=why]");
    expect(/Přečteno jen částečně/.test(await text(q, "#detail")), "rozsah");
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
};

let environment, files;
const queue = Object.entries(TESTS).filter(([id]) => !only || only.includes(id));
await Promise.all(Array.from({ length: 4 }, async () => {
  for (let next; (next = queue.shift()); ) {
    const [id, [name, run]] = next;
    const from1 = Date.now();
    let c, error, detail;
    try {
      c = await launch({ from, browser: arg("browser") });
      environment ??= c.environment;
      files ??= c.files;
      detail = await run(c);
      // Chrome itself reports the missing pictures of the made-up pages, nothing of ours.
      expect(!c.log.length, "chyby v konzoli aplikace: " + c.log.join(" | "));
    } catch (e) { error = e.message; }
    await c?.close().catch(() => {});
    results.push({ id, name, ok: !error, ms: Date.now() - from1, ...(error && { error }), ...(detail && { detail }) });
    console.log(error ? "FAIL" : "ok  ", id, name, error ?? "");
  }
}));
results.sort((a, b) => a.id.localeCompare(b.id));
const passed = results.filter((r) => r.ok).length;
console.log(`${passed}/${results.length} · ${from} · ${environment?.browser} · ${Math.round((Date.now() - started) / 1000)} s`);
if (arg("out")) writeFileSync(arg("out"), JSON.stringify({ from, sha256: from.endsWith(".zip") ? sha(readFileSync(from)) : null, environment, when: new Date(started).toISOString(), pages: "vymyšlené, podstrčené na adresu www.o2.cz", passed, total: results.length, results, files }, null, 2) + "\n");
process.exitCode = passed === results.length ? 0 : 1;
