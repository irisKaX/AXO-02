// Sentences about a password against sentences that give one away.
//
//   "Heslo je povinné", "Heslo je uvedeno na smlouvě"   says something about it
//   "Heslo je slunce", "Přihlaste se heslem slunce"     is the password
//
// Nothing in the letters of a value tells the two apart, so the burden of proof
// lies on the public side: a statement stays readable only when its words, as
// whole words, belong to the closed vocabulary of instructions below. A word that
// merely begins like one of them ("Tajny…", "bezpecny-…") is a value.
// Hiding a public word is a loss of detail, showing a private one is a leak.

export const fold = (text) =>
  text
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase();

const list = (text) => text.trim().split(/\s+/).join("|");
// Adjectives and passive participles in all their Czech endings.
const endings = "(?:y|a|e|i|o|eho|emu|em|ym|ych|ymi|ou|ejsi|eji)?";
const described = list(`
  povinn nutn potrebn mozn platn neplatn dulezit duvern citliv stejn jin ruzn odlisn dlouh kratk siln slab
  bezpecn spravn spatn chybn aktivn neaktivn dostupn jednorazov docasn trval vychoz puvodn nov star posledn aktualn
  voliteln osobn tajn unikatn jedinecn slozit jednoduch snadn prazdn vlastn cel dan prvn druh dals hlavn zakaznick
  uzivatelsk pristupov prihlasovac overovac bezpecnostn aktivacn prednastaven uveden zaslan odeslan poslan dorucen
  nastaven zmenen vygenerovan generovan vytvoren vytisten napsan nalepen ulozen chranen sifrovan zasifrovan
  zablokovan blokovan expirovan vyzadovan pozadovan zakazan povolen zapomenut ztracen prozrazen obnoven zadan zadavan
  pouzit pouzivan spojen svazan resetovan skryt zobrazen pridelen prirazen vydan tvoren slozen omezen potrebovan
  soucastn zadn kazd vsechn uvod mobiln elektronick pisemn spodn zadni telefonn bezplatn zdarm`);
const words = list(`
  jen pouze vzdy uz jiz jeste take taky zde tady tam tu nyni ted prave dnes obvykle vetsinou casto nikdy nikomu
  automaticky znovu opet potom pak pote nejprve napriklad napr tedy proto pritom velmi prilis dostatecne moc trochu
  jako to ten ta te tento tato toto tomu jeho jej ho je ji mu jim jejich se si sam sami vas vam vami vase vasi vaseho
  vasem vasi vasim vasich vy nas nam nami nase nasi moje muj svoje sve svuj svym ktere ktery ktera kterym kterou
  kterou co jak jake jaky jaka proc kde kdy kdo kolik zda jestli pokud kdyz aby protoze ze ani nebo a i ale nez nebot
  v ve na u k ke pro pod od do s z ze o po pri podle pres za bez mezi nad pred behem
  je neni jsou nejsou bude nebude budou bylo byl byla byt lze nelze muze muzete muzeme musi musite nesmi ma mate nema
  mit mel melo by jsme jste treba potreba nutno mozno
  zmena zmenit zmenu zmeny obnova obnovit obnovu obnovy obnoveni nastaveni nastavit nastavite reset resetovani
  resetovat pravidla pravidel pozadavky bezpecnost napoveda navod informace zadani zadat pouziti pouzivat zapomneli
  zapomnel ztratili zapomenete odeslani zaslani platnost soucast soucasti dispozici tajemstvi
  heslo hesla heslu heslem hesel kod kodu kodem kody pin pinu pinem puk puku token
  aplikace aplikaci smlouva smlouve smlouvy smlouvu email emailu emailem e-mail e-mailu e-mailem mail mailu
  sms zprava zprave zpravou zpravy zpravu telefon telefonu telefonem mobil mobilu cislo cisla cislem
  modem modemu modemem router routeru routerem krabicka krabicce zarizeni stitek stitku nalepka nalepce strana strane
  strany stranky strankach stranku web webu obalka obalce obalu dopis dopise dopisu dopisem papir papire list listu
  karta karte karty kartu kartou sim faktura fakture faktury fakturu dokument dokumentu dokumentech dokumentace priloha
  priloze ucet uctu uctem ucty sluzba sluzbe sluzby sluzbu sit siti site wifi wi-fi internet internetu moje o2
  zakaznik zakaznika zakaznici zakaznikum uzivatel uzivatele administrator administratora spravce samoobsluha
  samoobsluze samoobsluhu prodejna prodejne prodejny prodejnu infolinka infolince infolinky linka lince linku podpora
  podpore podporu prihlaseni prihlasit prihlasovani registrace registraci pristup pristupu overeni jmeno jmenem jmena
  znak znaku znaky pismeno pismen pismena pismeny cislice cislic cislici cislicemi delka delky delku alespon nejmene
  aspon minimalne maximalne min max az vice mene kombinace kombinaci velka velkych mala malych specialni
  den dny dni dnu hodin hodiny hodinu minut minuty minutu rok roku roky let mesic mesice mesicu tyden tydnu krat jednou
  bezplatne ihned obratem krok kroku kroky case velikost
  dne doby kampane tydne sezony vecera republiky
  is are be been will not no required valid invalid in on the a an of to for from by with at and or but if when your
  you our we it this that sent case sensitive too incorrect wrong correct optional needed used expired protected
  reset change changed forgot forgotten lost password passwords passcode code pin account app email e-mail card
  contract invoice device modem router label back side bottom how what where why must should can cannot may least
  characters letters digits long short strong secure secret private temporary default new old same different
  enter use click contact log login sign user username set stored shown written printed one-time once only always never`);
const measured = String.raw`\d+(?:-?(?:ti|ch|mi)?-?(?:mistn|znakov|cifern)${endings}|[.,:]\d+|\.)?`;
const vocabulary = new RegExp(`^(?:(?:ne|nej)?(?:${described})${endings}|${words}|${measured})$`);
export const known = (word) => vocabulary.test(fold(word));

const tokens = (text) =>
  [...text.matchAll(/[^\s"'“”„,;:()<>?!…]+/gu)]
    .map((m) => ({ word: m[0].replace(/\.+$/, ""), start: m.index }))
    .filter(({ word }) => /[\p{L}\p{N}]/u.test(word))
    .map((t) => ({ ...t, end: t.start + t.word.length }));
const preposition =
  /^(?:v|ve|na|u|k|ke|pro|do|od|z|ze|s|se|po|pri|podle|pres|pod|za|in|on|at|for|from|by|with|via)$/;
// Adverbs and pronouns announce either a statement or a value.
const filler =
  /^(?:jen|pouze|vzdy|uz|jiz|jeste|take|taky|nyni|ted|prave|dnes|automaticky|opet|to|toto|tento|ten|tedy|je|always|now|the|only)$/;
// "nastaveno na slunce", "set to sunshine": the preposition introduces a value.
const assigning = /^(?:(?:pre)?nastaven|zmenen|resetovan|zvolen|set$|changed$|reset$)/;

// What follows "Heslo je" or "Heslo –". Up to the end of the clause.
export function publicStatement(text) {
  if (/^\s*["'„“‚‘«»]/.test(text)) return false;
  const all = tokens(text);
  if (!all.length) return true;
  let i = 0;
  while (i < all.length - 1 && filler.test(fold(all[i].word))) i++;
  const said = all.slice(i);
  if (!known(said[0].word)) return false;
  let licensed = false,
    predicate = false,
    assigns = false;
  for (const { word } of said) {
    const plain = fold(word);
    if (!known(word) && (!licensed || assigns)) return false;
    if (assigning.test(plain)) assigns = true;
    if (preposition.test(plain)) licensed = predicate;
    else if (known(word)) predicate = true;
  }
  return true;
}

// "Heslo je", "Heslo je vždy", "Heslo je uvedeno jako": the line ends too early.
export function unfinished(text) {
  const all = tokens(text);
  const last = all.at(-1);
  return !last || filler.test(fold(last.word)) || preposition.test(fold(last.word)) || /^(?:jako|as)$/i.test(last.word);
}
// A short line of its own that no instruction would start with.
export const bareValue = (text) => {
  const all = tokens(text);
  return all.length > 0 && all.length <= 2 && !known(all[0].word);
};

// An instruction addresses the reader: Zadejte, Najdete, Nastavíte, klikněte.
const addressed = /^[a-z]{3,}te$/;
const opens = (word) => known(word) || addressed.test(fold(word));
// Words of an explanation that come before anything an instruction would say.
export function leading(text) {
  if (/^\s*["'„“‚‘«»]/.test(text)) {
    const m = text.match(/^\s*["'„“‚‘«»]([^"'“”„\n]+)/);
    return m ? [text.indexOf(m[1]), text.indexOf(m[1]) + m[1].length] : null;
  }
  const all = tokens(text);
  const stop = all.findIndex(({ word }) => opens(word));
  if (!all.length || stop === 0) return null;
  const last = stop < 0 ? all.length : stop;
  return [all[0].start, all[last - 1].end];
}

const secretNoun = String.raw`(?:hesl(?:o|em)|password|passphrase|passcode|(?:přístupov|ověřovac|bezpečnostn|aktivačn)\p{L}{1,3}[ \u00a0]+kód(?:em)?)`;
const gap = String.raw`[^.!?\n:]{0,60}?`;
const s = String.raw`[ \u00a0\n]+`;
const edge = String.raw`(?<![\p{L}\p{N}-])`;
const make = (source) => new RegExp(edge + source, "giu");
// Each pattern ends right before the value.
const before = [
  // Přihlaste se heslem X. Zadejte jméno jan a heslo X. Login jan, heslo X.
  make(
    String.raw`(?:přihl[aá]\p{L}*|zadej\p{L}*|zadáte|zadat|použij\p{L}*|použít|napiš\p{L}*|vlož\p{L}*|vyplň\p{L}*|připoj\p{L}*|odemkn\p{L}*|uživatel\p{L}*|jméno|jménem|login|username|user|účet|account|log${s}in|sign${s}in|enter|use|type)(?!\p{L})${gap}${edge}${secretNoun}${s}`,
  ),
  make(String.raw`(?:s|se|with)${s}(?:\p{L}+${s})?(?:heslem|password)${s}`),
  // Heslo jsme nastavili na X. Heslo bylo změněno na X.
  make(
    String.raw`hesl\p{L}+(?!\p{L})${gap}(?:nastaven|nastavil|změněn|změnil|resetován|resetoval|zvolen)\p{L}*${s}na${s}`,
  ),
  make(String.raw`password(?!\p{L})${gap}(?:set|changed|reset)${s}to${s}`),
  // Jako heslo použijte X. Za heslo zvolte X.
  make(String.raw`(?:jako|za|as)${s}(?:\p{L}+${s})?(?:heslo|password)${s}(?:si${s})?(?:\p{L}+te${s})?`),
  // Heslo, které jste dostali, je X. Heslo z dopisu zní X.
  make(
    String.raw`${secretNoun}(?:,|${s}(?!roku|dne|doby|kampaně|týdne|měsíce|sezony))${gap}${s}(?:je|zní|bude|byl[oa]?|is|was)${s}`,
  ),
  // Heslem je X. Heslo máte X. Heslo bude X.
  make(String.raw`${secretNoun}${s}(?:je|zní|máte|máš|mám|bude|byl[oa]?|is|was)${s}`),
];
const alone =
  /(?<=^\s*|["'>\n]\s*)(?:hesl[oa]|password|passphrase|passcode)[ \u00a0]*(?:[ \u00a0]|\n)(?=[^\s"'<>]+(?:[ \u00a0][^\s"'<>]+)?\s*(?:$|["'<\n]))/giu;
const quotedNoun = make(String.raw`${secretNoun}[ \u00a0\n]*(?=["„“‚‘«(])`);
const behind =
  /(?<![\p{L}\p{N}-])((?:[\p{L}\p{N}_-]+[ \u00a0]+){0,2}[\p{L}\p{N}_-]{3,})[ \u00a0\n]+(?:je|is)[ \u00a0\n]+(?:(?:va[sš]e|tvoje|moje|jeho|nov[eé]|your|my|the|new)[ \u00a0\n]+){1,2}(?:\p{L}+[ \u00a0\n]+)?(?:heslo|password|passphrase|passcode)(?!\p{L})/giu;

// Unknown words at the start of `text`, up to the first word of an instruction.
function valueAt(text, at) {
  const rest = text.slice(at);
  const quoted = rest.match(/^\s*["'„“‚‘«(]\s*([^"'“”„‘’»)\n]+)/);
  if (quoted) {
    const from = at + quoted[0].length - quoted[1].length;
    // "heslo (povinné)" is a remark, "heslo „povinné“" a value.
    if (/^\s*\(/.test(rest) && publicStatement(quoted[1])) return null;
    return [from, from + quoted[1].trimEnd().length];
  }
  const stop = rest.search(/[\n<>;,|]|[.!?](?=\s|$)|[-–—](?=\s)/u);
  const clause = stop < 0 ? rest : rest.slice(0, stop);
  const all = tokens(clause);
  let i = 0;
  while (i < all.length && filler.test(fold(all[i].word))) i++;
  if (!all[i] || known(all[i].word)) return null;
  let last = i;
  while (all[last + 1] && !known(all[last + 1].word) && !/\d/.test(all[last + 1].word)) last++;
  return [at + all[i].start, at + all[last].end];
}

// Every place where running text gives a password away without a colon.
export function disclosures(text) {
  if (!/hesl|passw|passphrase|passcode|kód/i.test(text)) return [];
  const spans = [];
  const add = (span) => span && spans.push(span);
  for (const pattern of before)
    for (const m of text.matchAll(pattern)) {
      if (/pod\s+$/i.test(text.slice(Math.max(0, m.index - 6), m.index))) continue;
      add(valueAt(text, m.index + m[0].length));
    }
  for (const m of text.matchAll(alone)) add(valueAt(text, m.index + m[0].length));
  for (const m of text.matchAll(quotedNoun)) {
    if (/pod\s+$/i.test(text.slice(Math.max(0, m.index - 6), m.index))) continue;
    add(valueAt(text, m.index + m[0].length));
  }
  for (const m of text.matchAll(behind)) {
    const first = tokens(m[1]).find(({ word }) => !known(word));
    if (first) add([m.index + first.start, m.index + m[1].length]);
  }
  return spans.sort((a, b) => a[0] - b[0]);
}
