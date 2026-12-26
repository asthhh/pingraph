// Uncontracted braille for short labels. A cell is a string of raised dots, "145" = dots 1, 4 and 5.
// Checked against liblouis (en-ueb-g1, ru-litbrl, kk) in tests/braille.fixture.json.
const LATIN = { a: '1', b: '12', c: '14', d: '145', e: '15', f: '124', g: '1245', h: '125', i: '24', j: '245', k: '13', l: '123', m: '134', n: '1345', o: '135', p: '1234', q: '12345', r: '1235', s: '234', t: '2345', u: '136', v: '1236', w: '2456', x: '1346', y: '13456', z: '1356' };
const RUS = { а: '1', б: '12', в: '2456', г: '1245', д: '145', е: '15', ё: '16', ж: '245', з: '1356', и: '24', й: '12346', к: '13', л: '123', м: '134', н: '1345', о: '135', п: '1234', р: '1235', с: '234', т: '2345', у: '136', ф: '124', х: '125', ц: '14', ч: '12345', ш: '156', щ: '1346', ъ: '12356', ы: '2346', ь: '23456', э: '246', ю: '1256', я: '1246' };
const KAZ = { ...RUS, ә: '345', ғ: '12456', қ: '1456', ң: '146', ө: '126', ұ: '346', ү: '34', һ: '1236', і: '13456' };
const DIGITS = { 1: '1', 2: '12', 3: '14', 4: '145', 5: '15', 6: '124', 7: '1245', 8: '125', 9: '24', 0: '245' };
export const LANGS = {
  en: { name: 'English (UEB, uncontracted)', letters: LATIN, point: ['256'], minus: ['5', '36'], hyphen: ['36'], comma: '2', stop: '256' },
  kk: { name: 'Kazakh', letters: KAZ, point: ['2'], minus: ['36'], hyphen: ['36'], comma: '2', stop: '256', tightComma: true },
  ru: { name: 'Russian', letters: RUS, point: ['2'], minus: ['36'], hyphen: ['36'], comma: '2', stop: '256', tightComma: true },
};
// Returns { cells, skipped }: skipped lists characters that have no cell in this language.
export function braille(text, lang = 'en') {
  const L = LANGS[lang], cells = [], skipped = [], s = String(text).toLowerCase().replace(/[−–]/g, '-');
  let num = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i], next = s[i + 1] ?? '';
    if (/\d/.test(c)) { if (!num) cells.push('3456'); cells.push(DIGITS[c]); num = true; continue; }
    if (num && /[.,]/.test(c) && /\d/.test(next)) { cells.push(...L.point); continue; }
    if (lang === 'en' && num && /[a-j]/.test(c)) cells.push('56'); // letters a-j right after digits need the grade 1 sign
    num = false;
    if (c === ' ') { if (!(L.tightComma && s[i - 1] === ',')) cells.push(''); } // Russian and Kazakh braille: no space after a comma
    else if (L.letters[c]) cells.push(L.letters[c]);
    else if (c === '-') cells.push(...(/\d/.test(next) && !/[\p{L}\d]/u.test(s[i - 1] ?? '') ? L.minus : L.hyphen));
    else if (c === ',') cells.push(L.comma);
    else if (c === '.') cells.push(L.stop);
    else skipped.push(text[i]);
  }
  return { cells, skipped };
}
