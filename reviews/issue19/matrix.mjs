// Frozen expectations in EXPECTATIONS.md, 2137183. No product overrides.
const tariff = (label, price, old = false, name = 'Severka', extra = '') =>
  '<article class="d3-tariff"><h3>' +
  name +
  '</h3>' +
  extra +
  '<div class="d3-tariff__price-container"><div class="d3-tariff__price-comparison"><div class="d3-tariff__price-comparison__box">' +
  (old ? '<s>790 Kč</s> ' : '') +
  '<strong>' +
  price +
  ' Kč' +
  (old ? '' : ' / měsíc') +
  '</strong><div class="d3-text"><p>' +
  label +
  '</p></div></div></div></div></article>';
const plan = (p = 683, name = 'Severka') => tariff('samostatně s DPH', p, false, name);
const off = (price, more = {}, name = 'měsíčně') => ({
  '@type': 'Offer',
  price: String(price),
  priceCurrency: 'CZK',
  name,
  ...more,
});
const ld = (offers, name = 'Severka') =>
  '<script type="application/ld+json">' +
  JSON.stringify({ '@context': 'https://schema.org', '@type': 'Product', name, offers }) +
  '</script>';
const faq = (html, open) =>
  '<div class="d3-faq"><div class="d3-faq__question"><button aria-controls="ans" aria-expanded="' +
  open +
  '">Jaký je ceník?</button><div id="ans"' +
  (open ? '' : ' hidden') +
  '>' +
  html +
  '</div></div></div>';
export const documentFor = (body, head = '', title = 'Programy') =>
  '<!doctype html><html lang="cs"><head><meta charset="utf-8"><title>' +
  title +
  '</title>' +
  head +
  '</head><body><main><h1>' +
  title +
  '</h1>' +
  body +
  '</main></body></html>';
const iso = (s, d = 0) => new Date(Date.parse(s) + d).toISOString();
const noon = iso('2027-07-14T12:00:00+02:00'),
  month = (i) => iso('2027-07-' + String(i).padStart(2, '0') + 'T12:00:00+02:00');
const start = '2027-07-14T09:17:00+02:00',
  end = '2027-07-14T13:43:00+02:00',
  one = '2027-02-01T00:00:00+01:00';
const edge = (value, expected) => [-1, 0, 1].map((delta, i) => [iso(value, delta), expected[i]]);
export function matrix() {
  const cases = [];
  for (const q of [683, 691]) {
    const add = (id, head, expect = true, body = plan(), source = 'structured', p = 683, decl = q) => {
      const times = Array.isArray(expect) ? expect : [[noon, expect]];
      cases.push({
        id: id + '-' + decl,
        html: documentFor(body, head),
        source,
        p,
        q: decl,
        tests: times.map(([time, allowed]) => ({ time, want: allowed ? (p === decl ? 'PASS' : 'FAIL') : 'NONE' })),
      });
    };
    const data = (id, extra, expect, body) => add(id, ld([off(q, extra)]), expect, body);
    const wording = (id, description, expect, body) => data(id, { description }, expect, body);
    data('direct', {}, true);
    if (q === 683) add('no-claim', '', false);
    data('zone', { validFrom: start, validThrough: end }, [
      ...edge(start, [false, true, true]),
      ...edge(end, [true, true, false]),
    ]);
    data('day', { validFrom: '2027-07-14', validThrough: '2027-07-14' }, [
      ...edge('2027-07-14T00:00:00+02:00', [false, true, true]),
      ...edge('2027-07-15T00:00:00+02:00', [true, false, false]),
    ]);
    data(
      'conflict',
      {
        validFrom: start,
        priceSpecification: {
          '@type': 'UnitPriceSpecification',
          validFrom: end,
          price: String(q),
          priceCurrency: 'CZK',
        },
      },
      [
        [noon, false],
        [month(15), false],
      ],
    );
    wording('partial-date', 'Ceník je platný od července 2027.', false);
    wording('no-zone', 'Cena platí od 3. 7. 2027 09:17 do 21. 7. 2027 13:43.', [
      [month(3), false],
      [noon, true],
      [month(21), false],
    ]);
    wording('two-ranges', 'Cena platí od 3. 7. 2027 do 6. 7. 2027 a od 18. 7. 2027 do 21. 7. 2027.', [
      [month(4), true],
      [noon, false],
      [month(20), true],
    ]);
    for (const [id, description] of Object.entries({
      denied: 'Tato sazba od 14. 7. 2027 již neplatí.',
      futureNegative: 'Od 14. 7. 2027 nebude tato cena platná.',
      excluded: 'Tato cena není platná pro nákupy na prodejně.',
      idcard: 'Cena je určena výlučně držitelům průkazu ISIC.',
      voucher: 'Platí jen po zadání slevového kódu.',
      port: 'Sazba je dostupná výhradně při převodu čísla.',
    }))
      wording(id, description, false);
    wording('gift', 'K nové objednávce přidáme dárek zdarma.', true);
    wording(
      'same-condition',
      'Pouze pro držitele průkazu ISIC.',
      true,
      tariff('samostatně s DPH', 683, false, 'Severka', '<p>Pouze pro držitele průkazu ISIC.</p>'),
    );
    for (const n of [1, 4, 14])
      add(
        'licenses' + n,
        ld([
          off(q, {}, 'měsíčně za ' + n + (n === 1 ? ' licenci' : n === 4 ? ' licence' : ' licencí') + ' bez DPH'),
        ]),
        n === 4,
        tariff('za 4 licence bez DPH', 683),
      );
    add('tax', ld([off(q, {}, 'měsíčně bez DPH')]), false, tariff('s DPH', 683));
    for (const n of [5, 8, 0])
      add(
        'promotion' + n,
        ld([
          off(790, {}, 'Severka – běžná cena'),
          off(q, {}, 'Severka – akční cena' + (n ? ' na ' + n + ' měsíců' : '') + ' (sleva z ceny 790 Kč)'),
        ]),
        n === 5,
        tariff('na 5 měsíců', 683, true),
      );
    add('copies', ld(Array.from({ length: 64 }, () => off(q))), true);
    add('sku', ld([off(q, { sku: 'sv-north' }), off(q, { sku: 'sv-south' })]), false);
    add('separate', ld([off(683, {}, 'Obzor – měsíčně')], 'Obzor') + ld([off(q, {}, 'Severka – měsíčně')]), true);
    add('foreign', ld([off(683, {}, 'Obzor – měsíčně'), off(q, {}, 'Severka – měsíčně')]), false);
    for (const open of [false, true]) {
      const ans = (id, content, expected, body = plan()) =>
        add(id + (open ? '-open' : '-fold'), '', expected, body + faq(content, open), 'faq');
      const line = 'Severka – ' + q + ' Kč měsíčně';
      ans('faq-terms', '<p>' + line + ' jen po zadání slevového kódu</p>', false);
      ans('faq-date', '<p>Cena platí od července 2027.</p><p>' + line + '</p>', false);
      ans('faq-order', '<p>Tarif lze objednat až od 18. 7. 2027.</p><p>' + line + '</p>', false);
      for (const style of ['plain', 'inline']) {
        const entry = style === 'plain' ? line : '<span>Severka</span> – <b>' + q + '</b> Kč měsíčně';
        ans(
          'faq-' + style,
          '<p>Od 18. 7. 2027:</p><p>Obzor – 551 Kč měsíčně</p><p>Od 21. 7. 2027:</p><p>' + entry + '</p>',
          [
            [month(19), false],
            [month(22), true],
          ],
          plan() + plan(551, 'Obzor'),
        );
      }
      if (q === 683) {
        const periods =
          '<p>Do 13. 7. 2027 včetně:</p><p>Severka – 683 Kč měsíčně</p><p>Od 14. 7. 2027:</p><p>Severka – 691 Kč měsíčně</p>';
        ans('period-a', periods, [[month(13), true]]);
      } else
        ans(
          'period-b',
          '<p>Do 13. 7. 2027 včetně:</p><p>Severka – 683 Kč měsíčně</p><p>Od 14. 7. 2027:</p><p>Severka – 691 Kč měsíčně</p>',
          true,
        );
    }
  }
  for (const open of [false, true]) {
    for (const [key, p, q, checks] of [
      ['announcement', 199, 249, edge(one, [false, true, true])],
      ['old', 199, 199, [[iso(one, -1), true]]],
      [
        'faq-only',
        199,
        249,
        [
          [iso(one), true],
          [iso(one, 1), true],
        ],
      ],
      ['both', 249, 249, [[iso(one), true]]],
    ]) {
      const msg = key === 'announcement' ? '<p>Od 1. února 2027 platí nové ceny:</p>' : '';
      const html = documentFor(
        plan(p, 'Komfort') + faq(msg + '<p>Komfort – ' + q + ' Kč měsíčně</p>', open),
        '',
        'Oneplay',
      );
      cases.push({
        id: 'oneplay-' + key + (open ? '-open' : '-fold'),
        p,
        q,
        source: 'faq',
        html,
        tests: checks.map(([time, now]) => ({ time, want: now ? (p === q ? 'PASS' : 'FAIL') : 'NONE' })),
      });
    }
  }
  return cases;
}
export { plan, ld, off, faq };
export function supplemental() {
  const cases = [];
  for (const q of [683, 691])
    for (const same of [true, false]) {
      const at = same ? '2027-07-14T07:17:00Z' : end;
      const source = off(q, { description: 'Cena platí od 2027-07-14T09:17:00+02:00.', validFrom: at });
      cases.push({
        id: 'subject-' + (same ? 'same' : 'conflict') + '-' + q,
        html: documentFor(plan(), ld([source])),
        source: 'structured',
        p: 683,
        q,
        tests: [{ time: month(15), want: same ? (q === 683 ? 'PASS' : 'FAIL') : 'NONE' }],
      });
    }
  return cases;
}
