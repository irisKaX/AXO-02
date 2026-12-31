# Oddělená kontrola posunu PR #21

Rozhodnými balíčky #23 zůstávají 1.2.2 a 1.3.1. Během měření přibyl potomek [8a1c0c493977960241847e498f5f17c5fceaff5e](https://github.com/irisKaX/AXO-02/commit/8a1c0c493977960241847e498f5f17c5fceaff5e). Autor jej [popisuje jako mezistav](https://github.com/irisKaX/AXO-02/pull/21#issuecomment-8257523877). Níže jsou vlastní cílené zkoušky, nikoli nová přejímka tohoto kandidáta. Původní stromy ani verze pro #23 se nezměnily.

Běžný Google Chrome 159.0.8154.112, nové profily a vlastní lokální HTTPS server. [Oddělená příprava](followup.py) ověřila každý soubor ZIPu vůči příslušné složce tohoto nového stromu. Nad balíčky znovu běžely stejné `seo.mjs` a `capture.mjs`.

| Balíček | SHA-256 |
|---|---|
| AXO-1.3.2-test.1.zip | `137d2ec7b163990c19b294604261bda9ed9545b9698813d7eb99ff0e7f8d3837` |
| AXO-1.3.2-test.1-snimky.zip | `5a292d73095f4eb03915da3adb572aa1446473bfb69882a50572e976a8eb47fa` |

- **PASS u kontrolovaných případů robots a canonical.** Vadný termín v meta i v HTTP a nerozlišitelný rozsah po sloučení dvou polí vracejí oranžovou UNCLEAR_RULE. Prošlý platný termín i zákaz pro Googlebot zůstaly červené. Obě adresy se shodují s `link.href`. Značka v citovaném názvu ani vazba na jiný dokument s anchor už nevytvářejí canonical. [Deset konkrétních stavů](evidence/8a1c0c4/seo-b-zip.json).
- **Omezení viewportu trvá.** I zde se při hodnotě `width=device-width, initial-scale=xxx` vrátí souhrn valid, přestože položka správně označuje initial-scale za neplatnou. Uživatel musí vidět i chybnou část.
- **PASS pro bezpečné odmítnutí, BLOCKED pro vlastní snímání.** Ani u návštěvníka ani s umělou přihlášenou relací nebyl bez povolení anonymního režimu zahájen žádný další požadavek ani vrácen obraz. Oba stavy skončily ANONYMOUS_NOT_ALLOWED. Původní skript pro 1.3.1 záměrně ponechává požadavek modrého kontrolního snímku. Proto `guest.ok=false` a návratový kód 1. Nelze z toho odvozovat schopnost pořídit bezpečný snímek po udělení nového přístupu. Oprávnění jsem podle #23 neměnil. [Obě kontroly](evidence/8a1c0c4/capture-c-zip.json).
- Tento commit nemění zdroj Collectoru, Analyzeru ani `watch.js`. Cílené ověření oprav SEO nepřenáší schválení na cenovou logiku ani na aktuálnost. Po spojení oprav opakovat celé rozhodnutí z nové přesné revize.

Při opakování vycházet z kroků přípravy v [návodu](METHOD.md). Vytvořit samostatnou pracovní kopii přes `git worktree add --detach "$D/later" 8a1c0c493977960241847e498f5f17c5fceaff5e`, dále `python3 "$R/followup.py" "$D"`. Xvfb a Chrome jako v hlavním běhu, pracovní adresář skriptů změnit z `$D` na `$D/spot` včetně proměnné ORIGINAL.
