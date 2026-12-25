/* Rozumienie tekstu przepisu: ilości, jednostki, sekcje, dane strukturalne ze stron. Bez dostępu do DOM. */

export const CATEGORIES = ['Śniadania', 'Zupy', 'Dania główne', 'Sałatki', 'Przekąski', 'Desery', 'Wypieki', 'Napoje', 'Przetwory', 'Inne'];

/* Formy: [1, 2–4, 5+, ułamek]; dalej wzorzec rozpoznający jednostkę. */
const UNITS = [
  ['g', 'g(?:ram(?:y|ów|a)?|r)?'], ['dag', 'dag|dkg|deko'], ['kg', 'kg|kilo(?:gram(?:y|ów|a)?)?'],
  ['ml', 'ml|mililitr(?:y|ów)?'], ['l', 'l|litr(?:y|ów|a)?'], ['cl', 'cl'],
  [['szklanka', 'szklanki', 'szklanek', 'szklanki'], 'szklan(?:ka|ki|kę|ek)|szkl'],
  [['łyżka', 'łyżki', 'łyżek', 'łyżki'], 'łyż(?:ka|ki|kę|ek)?|tbsps?|tablespoons?'],
  [['łyżeczka', 'łyżeczki', 'łyżeczek', 'łyżeczki'], 'łyżecz(?:ka|ki|kę|ek)?|tsps?|teaspoons?'],
  [['szczypta', 'szczypty', 'szczypt', 'szczypty'], 'szczypt(?:a|y|ę)?'],
  [['ząbek', 'ząbki', 'ząbków', 'ząbka'], 'ząb(?:ek|ki|ków|ka)'],
  [['sztuka', 'sztuki', 'sztuk', 'sztuki'], 'szt|sztu(?:ka|ki|kę|k)'],
  [['opakowanie', 'opakowania', 'opakowań', 'opakowania'], 'opak|op|opakowa(?:nie|nia|ń)'],
  [['puszka', 'puszki', 'puszek', 'puszki'], 'pusz(?:ka|ki|kę|ek)'],
  [['kostka', 'kostki', 'kostek', 'kostki'], 'kost(?:ka|ki|kę|ek)'],
  [['pęczek', 'pęczki', 'pęczków', 'pęczka'], 'pęcz(?:ek|ki|ków|ka)'],
  [['garść', 'garście', 'garści', 'garści'], 'garś(?:ć|cie|ci)'],
  [['plaster', 'plastry', 'plastrów', 'plastra'], 'plast(?:er|ry|rów|ra)|plaster(?:ek|ki|ków)'],
  [['kromka', 'kromki', 'kromek', 'kromki'], 'krom(?:ka|ki|kę|ek)'],
  [['gałązka', 'gałązki', 'gałązek', 'gałązki'], 'gałąz(?:ka|ki|kę|ek)'],
  [['listek', 'listki', 'listków', 'listka'], 'list(?:ek|ki|ków|ka)'],
  [['kropla', 'krople', 'kropli', 'kropli'], 'kropl(?:a|e|i|ę)'],
  [['słoik', 'słoiki', 'słoików', 'słoika'], 'słoi(?:k|ki|ków|ka)'],
  [['torebka', 'torebki', 'torebek', 'torebki'], 'toreb(?:ka|ki|kę|ek)'],
  [['kawałek', 'kawałki', 'kawałków', 'kawałka'], 'kawał(?:ek|ki|ków|ka)'],
  [['cup', 'cup', 'cups', 'cup'], 'cups?'], ['oz', 'oz|ounces?'], ['lb', 'lbs?|pounds?']
].map(([forms, re]) => ({ forms, re: new RegExp(`^(?:${re})(?![\\p{L}\\d])\\.?\\s*`, 'iu') }));

const FRAC = { '½': 1 / 2, '⅓': 1 / 3, '⅔': 2 / 3, '¼': 1 / 4, '¾': 3 / 4, '⅙': 1 / 6, '⅛': 1 / 8, '⅜': 3 / 8, '⅝': 5 / 8, '⅞': 7 / 8 };
const FCH = '½⅓⅔¼¾⅙⅛⅜⅝⅞';
const NUM = `(?:\\d+\\s*(?:i\\s*)?[${FCH}]|[${FCH}]|\\d+\\s+(?:i\\s+)?\\d\\/\\d|\\d+\\/\\d+|\\d+(?:[.,]\\d+)?)`;
const LEAD = new RegExp(`^(${NUM})(?:\\s*(?:[-–—]|do)\\s*(${NUM}))?\\s*`, 'u');
const WORDS = [[/^półtor(?:ej|a)\s+/iu, 1.5], [/^pół\s+/iu, 0.5], [/^ćwierć\s+/iu, 0.25]];

export function number(s) {
  s = s.trim();
  let m;
  if ((m = s.match(new RegExp(`^(\\d+)?\\s*(?:i\\s*)?([${FCH}])$`, 'u')))) return (+m[1] || 0) + FRAC[m[2]];
  if ((m = s.match(/^(?:(\d+)\s+(?:i\s+)?)?(\d+)\/(\d+)$/))) return +m[3] ? (+m[1] || 0) + m[2] / m[3] : NaN;
  return parseFloat(s.replace(',', '.'));
}

function takeUnit(s) {
  for (const u of UNITS) { const m = s.match(u.re); if (m) return [u.forms, s.slice(m[0].length)]; }
  return [null, s];
}

/** „1 1/2 szklanki mąki” → {qty, qty2, unit, name, approx}; nagłówek „Ciasto:” → {head}. */
export function parseIngredient(line) {
  let s = line.trim().replace(/\s+/g, ' ');
  const h = s.match(/^([^\d:]{2,50}):$/);
  if (h) return { head: h[1] };
  const ap = s.match(/^(?:ok\.|około|ca\.?)\s*/iu);
  let rest = ap ? s.slice(ap[0].length) : s, qty = null, qty2 = null, unit = null;
  const w = WORDS.find(([re]) => re.test(rest));
  const m = !w && rest.match(LEAD);
  if (w) { qty = w[1]; rest = rest.replace(w[0], ''); }
  else if (m) { qty = number(m[1]); if (m[2]) qty2 = number(m[2]); rest = rest.slice(m[0].length); }
  // „400-gramowa puszka”, „2% mleko” – liczba nie jest ilością
  if (qty !== null && (!isFinite(qty) || /^[%°]/.test(rest) || /^-/.test(rest))) return { qty: null, unit: null, name: s };
  if (qty !== null) {
    [unit, rest] = takeUnit(rest);
    if (!rest) return { qty: null, unit: null, name: s };
    // „200 g + 50 g masła”
    const plus = typeof unit === 'string' && rest.match(new RegExp(`^\\+\\s*(${NUM})\\s*`, 'u'));
    if (plus) { const [u2, r2] = takeUnit(rest.slice(plus[0].length)); if (u2 === unit && r2) { qty += number(plus[1]); rest = r2; } }
    return { qty, qty2, unit, name: rest.replace(/^[-–—:]\s*/, ''), approx: !!ap };
  }
  // „szczypta soli”, „garść orzechów”
  const [u, r] = takeUnit(rest);
  if (Array.isArray(u) && r && /^(szczypt|garś|pęcz|kost|puszk|opakow|ząb|łyż|szklan)/iu.test(rest)) return { qty: 1, unit: u, name: r, approx: !!ap };
  // „mąka pszenna – 200 g”
  const t = s.match(new RegExp(`^(.{2,}?)\\s*(?:[-–—:]\\s*|\\s)(?:ok\\.\\s*)?(${NUM})(?:\\s*[-–]\\s*(${NUM}))?\\s*(\\p{L}+\\.?)$`, 'u'));
  if (t) {
    const [tu, left] = takeUnit(t[4]);
    if (tu && !left) return { qty: number(t[2]), qty2: t[3] ? number(t[3]) : null, unit: tu, name: t[1] };
  }
  return { qty: null, unit: null, name: s };
}

const dec = (n, d) => n.toLocaleString('pl-PL', { maximumFractionDigits: d, useGrouping: false });
function nice(n) {
  if (n >= 20) return dec(n, 0);
  const whole = Math.floor(n + 0.04), f = n - whole;
  if (Math.abs(f) <= 0.04) return String(whole);
  let best = null;
  for (const [ch, v] of Object.entries(FRAC)) {
    if (whole >= 1 && /[⅙⅛⅜⅝⅞]/.test(ch)) continue;
    const d = Math.abs(v - f);
    if (d <= 0.035 && (!best || d < best[1])) best = [ch, d];
  }
  return best ? (whole || '') + best[0] : dec(n, n < 1 ? 2 : 1);
}
const plural = (n, f) => Math.abs(n - 1) < 0.041 ? f[0] : n % 1 > 0.04 && n % 1 < 0.96 ? f[3]
  : [2, 3, 4].includes(Math.round(n) % 10) && ![12, 13, 14].includes(Math.round(n) % 100) ? f[1] : f[2];

/** Ilość po przeliczeniu, np. „375 g”, „1½ szklanki”. Pusty tekst, gdy składnik nie ma ilości. */
export function amount(p, factor = 1) {
  if (p.qty == null) return '';
  let a = p.qty * factor, b = p.qty2 != null ? p.qty2 * factor : null, u = p.unit, f = nice;
  const top = b ?? a;
  if (typeof u === 'string') {
    if (u === 'g' && top >= 1000) { a /= 1000; if (b) b /= 1000; u = 'kg'; }
    else if (u === 'ml' && top >= 1000) { a /= 1000; if (b) b /= 1000; u = 'l'; }
    else if (u === 'kg' && top < 1) { a *= 1000; if (b) b *= 1000; u = 'g'; }
    else if (u === 'l' && factor !== 1 && top < 1) { a *= 1000; if (b) b *= 1000; u = 'ml'; }
    if (u === 'g' || u === 'ml') f = n => factor === 1 ? dec(n, 1) : n >= 100 ? dec(Math.round(n / 5) * 5, 0) : dec(n, n >= 10 ? 0 : 1);
    else if (u !== 'oz' && u !== 'lb') f = n => dec(n, 2);
  }
  const label = !u ? '' : '\u00a0' + (Array.isArray(u) ? plural(top, u) : u);
  return (p.approx ? 'ok.\u00a0' : '') + f(a) + (b != null ? '–' + f(b) : '') + label;
}

export const portions = n => `${n}\u00a0${plural(n, ['porcja', 'porcje', 'porcji', 'porcji'])}`;
export const minutes = m => m < 60 ? `${m} min` : `${Math.floor(m / 60)} godz.${m % 60 ? ` ${m % 60} min` : ''}`;

/* ---------- Składniki użyte w kroku ---------- */
export const fold = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ł/g, 'l');
const ADJ = /^(swiez|duz|mal[eyai]|sredni|drobn|posiek|cieple|ciepla|zimn|mlod|czerwon|zolt|bial[eyai]|zielon|slodk|ostr|mielon|suszon|gotowan|ugotowan|wedzon|surow|dojrzal|miekk|roztopion|rozpuszcz|startego|starta|starty|obran|pokroj|swiezo|ulubion|dobr|extra|czarn|gorzk)/;
export function stepIngredients(step, list) {
  const words = fold(step).match(/[a-z]+/g) || [];
  return list.filter(p => {
    if (p.head) return false;
    const key = (fold(p.name.replace(/\(.*?\)/g, '')).match(/[a-z]{3,}/g) || []).find(w => !ADJ.test(w));
    if (!key) return false;
    const n = key.length;
    const stem = /^jaj/.test(key) ? 'jaj' : /^cuk(ier|r)/.test(key) ? 'cuk' : key.slice(0, n <= 4 ? 3 : Math.max(4, n - 3));
    return words.some(w => w.startsWith(stem) && w.length <= n + 2);
  });
}

/** Czasy z tekstu kroku: [{label, sec}]. */
export function timers(step) {
  const out = [];
  for (const m of step.matchAll(/(\d+(?:[.,]\d+)?|pół)(?:\s*(?:[-–—]|do)\s*(\d+(?:[.,]\d+)?))?\s*(min(?:ut(?:y|ę|a)?)?|godz(?:in(?:y|ę|a)?)?|h|sek(?:und(?:y|ę|a)?)?)(?![\p{L}])/giu)) {
    const n = m[1].toLowerCase() === 'pół' ? 0.5 : number(m[1]), k = /^m/i.test(m[3]) ? 60 : /^s/i.test(m[3]) ? 1 : 3600;
    const sec = Math.round(n * k);
    if (sec >= 10 && sec <= 86400 && !out.some(t => t.sec === sec)) out.push({ sec, label: k === 1 ? `${sec} s` : minutes(Math.round(sec / 60)) });
  }
  return out;
}

/* ---------- Zwykły tekst (OCR, wklejony przepis) ---------- */
const HEADS = [
  ['ing', /^(?:lista\s+|potrzebne\s+|główne\s+)?(?:składnik|skladnik|co będzie potrzebne|potrzebujesz|ingredients)\p{L}*(?![\p{L}]).{0,40}$/iu],
  ['steps', /^(?:sposób\s+(?:przygotowania|wykonania|przyrządzenia)|przygotowanie|przyrządzanie|wykonanie|jak\s+(?:przygotować|zrobić)|przepis krok po kroku|krok po kroku|instrukcj[ae]|kroki|etapy|instructions|directions|method|preparation)(?![\p{L}])[^.]{0,35}$/iu],
  ['notes', /^(?:(?:dobre |praktyczne |cenne )?(?:wskazówk|porad|podpowied)\p{L}*|rady|notatk\p{L}*|uwag[ai]|tips?|warto wiedzieć|pro\s?tip|sekret\p{L}*|warianty|przechowywanie)(?![\p{L}])/iu],
  ['skip', /^(?:wartoś\p{L}+ odżywcz|informacje (?:żywieniow|odżywcz)|makroskładnik|kaloryczność|smacznego|(?:potrzebny |przydatny )?sprzęt|(?:potrzebne )?(?:przybory|narzędzia|akcesoria)|nutrition)/iu]
];
const BULLET = /^(?:[«•●▪◦·*○■□☐☑✓✔»>+]|[-–—](?=\s))\s*/u;
const STEPNO = /^(?:krok\s*(\d{1,2})\s*[.):–—-]?|(\d{1,2})\s*[.):](?!\d))\s*/iu;
/** Ikonka przed nagłówkiem bywa odczytana jako „s”, „6” albo „tę”; odpada razem z ozdobnikami. */
function heading(l) {
  if (l.length > 75) return null;
  const t = l.replace(/[:.\s]+$/, ''), v = [t.replace(/^[^\p{L}]+/u, '')]; v.push(v[0].replace(/^\p{L}{1,3}[^\p{L}]+/u, ''));
  for (const [k, re] of HEADS) if (v.some(x => re.test(x))) {
    // „Składniki dokładnie wymieszaj.” to krok, „Wskazówka: podawaj…” to notatka z treścią
    const body = k === 'notes' ? l.match(/^[^:]{3,40}:\s*(\S.*)$/)?.[1] : null;
    if (k === 'ing' && /[.!]$/.test(l)) return null;
    if (k === 'notes' && !body && t.length > 45) return null;
    return [k, body];
  }
  return null;
}

/** Dzieli długi opis na kroki po 1–3 zdania. */
export function splitSteps(text) {
  const t = text.replace(/\s+/g, ' ').trim();
  if (t.length < 260) return t ? [t] : [];
  const sent = t.split(/(?<=[.!?])\s+(?=\p{Lu})/u), out = [];
  for (const s of sent) {
    const last = out[out.length - 1];
    if (last && (last + s).length < 200) out[out.length - 1] = last + ' ' + s; else out.push(s);
  }
  return out;
}

export function findServings(t) {
  const m = t.match(/(?:porcj[aei]|porcji|osób|osoby)\s*:\s*(\d{1,2})/iu) || t.match(/(\d{1,2})(?:\s*[-–]\s*\d{1,2})?\s*(?:porcj|os[óo]b|servings)/iu) || t.match(/(?:serves|dla)\s+(\d{1,2})(?!\d)/iu);
  return m && +m[1] > 0 ? +m[1] : null;
}
export function findMinutes(t) {
  const m = t.match(/(?:(\d{1,2})\s*(?:godz\p{L}*\.?|h)\s*)?(\d{1,3})\s*min/iu);
  if (m) return (+m[1] || 0) * 60 + +m[2];
  const h = t.match(/(\d{1,2})\s*(?:godz|h(?!\p{L}))/iu);
  return h ? +h[1] * 60 : null;
}

/** Typowe pomyłki OCR w ilościach. Zwraca [wiersz, czy ilość jest niepewna]. */
function fixQty(l) {
  l = l.replace(/^[^\s\d]{0,3}[\]\[}{]\s*/, '');
  l = l.replace(/^[a-zA-Z©®]\s+(?=[\d½¼¾\]|])/u, '').replace(/^[\]|]\s+(?=\p{Ll})/u, '1 ');
  const end = l.match(/^(.*\p{L})\s+(?:[‘'’]?%|[‘'’]?\/?1?7|V[aą2]?|Y[a2]?)\s+(łyżeczki|łyżki|szklanki|kostki|puszki)$/u);
  if (end) return [`½ ${end[2]} ${end[1]}`, true];
  let s = l.replace(/^[lI|]\s+(?=\p{Ll})/u, '1 ').replace(/^(\d+)[oO](?=\s?(?:g|ml)(?!\p{L}))/u, '$10').replace(/^Z\s+(?=łyż|szkl|ząb|jaj|pusz)/u, '2 ').replace(/\btyż(?=k|ecz)/gu, 'łyż');
  // „½” wychodzi jako „%”, „17”, „Va”…; zdradza je forma „łyżeczki” (przy 17 byłoby „łyżeczek”)
  const f = s.replace(/^(?:\d?%|[‘'’]?\/?1?7|[‘'’][\dz]?|V[aą2]?|Y[a2]?|[wW]|1[z2]|[yh])\s+(?=(?:łyżeczki|łyżki|szklanki|kostki|puszki|cebuli|pęczka|opakowania|papryki)(?!\p{L}))/u, '½ ');
  if (/^(?:łyżeczki|łyżki|łyżek|łyżeczek|szklanki|szklanek|ząbki|ząbków|puszki)\s/u.test(f)) return [f, true];
  return [f, f !== s || s !== l && /^2 /.test(s)];
}
function cookTime(t) {
  const one = re => { const m = t.match(new RegExp(`${re}[^\\d\\n]{0,25}((?:\\d{1,2}\\s*(?:godz\\p{L}*\\.?|h)\\s*(?:i\\s*)?)?(?:\\d{1,3}\\s*min|(?<=h|godz\\S*)\\s*))`, 'iu')); return m ? findMinutes(m[1]) : null; };
  const all = one('(?:(?:łączn|całkowit)\\p{L}*(?:\\s+czas)?|razem)');
  if (all) return all;
  const a = one('przygotowani\\p{L}*'), b = one('(?<!\\p{L})(?:gotowani|pieczeni|smażeni|duszeni)\\p{L}*');
  return a && b ? a + b : findMinutes(t);
}

export function parseText(text) {
  const lines = text.replace(/\r/g, '').replace(/(\d{2,3})\s*[%*"']\s*C(?!\p{L})/gu, '$1°C').replace(/[|¦]/g, ' ').split('\n')
    .map(l => l.replace(/^#{1,6}\s*|\*\*|__/g, '').replace(/\s+/g, ' ').trim().replace(/^[lI]\.\s+(?=\p{Lu})/u, '1. '));
  const box = { pre: [], ing: [], steps: [], notes: [], skip: [] };
  let at = 'pre';
  for (const l of lines) {
    const h = l && heading(l.replace(BULLET, ''));
    if (h) { at = h[0]; box[at].push(''); if (at === 'ing') box.pre.push(l); if (h[1]) box[at].push(h[1]); continue; }
    box[at].push(l);
  }
  const looksIng = l => { const b = BULLET.test(l), p = parseIngredient(l.replace(BULLET, '')); return l.length < 70 && !STEPNO.test(l) && (p.qty != null || (b && l.length < 50)); };
  const real = a => a.some(Boolean);
  if (!real(box.ing)) { // brak nagłówka „Składniki”: szukamy ciągu wierszy z ilościami
    const src = box.pre, first = src.findIndex((l, n) => n > 0 && l && looksIng(l));
    if (first > 0) {
      let e = first; while (e < src.length && (!src[e] || looksIng(src[e]) || (src[e].length < 40 && !/[.]$/.test(src[e]) && !STEPNO.test(src[e])))) e++;
      box.ing = src.slice(first, e); if (!real(box.steps)) box.steps = src.slice(e); box.pre = src.slice(0, first);
    } else if (!real(box.steps)) { const t = src.findIndex(Boolean); box.steps = src.slice(t + 1); box.pre = src.slice(0, t + 1); }
  } else if (!real(box.steps)) { // brak nagłówka „Przygotowanie”: kroki od numeru albo długiego zdania
    const e = box.ing.findIndex((l, n) => n > 1 && (l.length > 80 || STEPNO.test(l)));
    if (e > 0) { box.steps = box.ing.slice(e); box.ing = box.ing.slice(0, e); }
  }

  const title = (box.pre.find(l => (l.match(/\p{L}/gu) || []).length >= 3 && !heading(l) && !/^\P{L}*(?:przepis$|porcj|liczba|czas|\d+\s*(?:min|porcj)|https?:)/iu.test(l)) || '')
    .replace(/^[^\p{L}\d„"]+/u, '').replace(/[^\p{L}\d)”"!?]+$/u, '').replace(/^\d{1,2}[.)]\s+/, '').replace(/^przepis(?: na)?:\s*/iu, '');

  // Składniki: dalszy ciąg złamanego wiersza wraca do swojego składnika
  const src = box.ing, filled = src.filter(Boolean), marked = filled.filter(l => BULLET.test(l)).length >= filled.length * 0.5;
  const gaps = src.filter((l, i) => l && i && !src[i - 1]).length, spaced = gaps >= filled.length * 0.4;
  const ing = [], doubt = [];
  src.forEach((raw, i) => {
    if (!/\p{L}{2}/u.test(raw)) return;
    const bullet = BULLET.test(raw), [l, odd] = fixQty(raw.replace(BULLET, '')), prev = ing.at(-1), p = parseIngredient(l);
    const cont = prev && !bullet && !p.head && p.qty == null && !/:$/.test(prev) && !/^\p{Lu}/u.test(l) && (marked || (spaced && src[i - 1]) || /(?:^|\s)(?:do|z|ze|w|na|i|lub|albo|oraz|od|po|bez|np\.)$|[,(]$/iu.test(prev)
      || /^\p{L}{3,}(?:ego|ej|ych|ich)(?!\p{L})/u.test(l));
    if (cont) ing[ing.length - 1] = prev + ' ' + l; else { ing.push(l); if (odd) doubt.push(ing.length - 1); }
  });

  // Kroki: numeracja albo odstępy; złamane wiersze są sklejane, krótki tytuł kroku dostaje kropkę
  const paras = []; let fresh = true, next = 1;
  const steps = box.steps.map(l => { const m = l.match(/^(\d{1,2})\s+(?=\p{Lu})/u); return m && +m[1] === next ? (next++, l.replace(m[0], m[1] + '. ')) : (STEPNO.test(l) && next++, l); });
  const numbered = steps.filter(l => STEPNO.test(l)).length >= 2 && !(steps.filter(l => BULLET.test(l)).length >= 2);
  for (const l of steps) {
    if (!l) { fresh = true; continue; }
    const p = paras.at(-1), open = p && !/[.!?:]$/.test(p) && /^\p{Ll}/u.test(l), start = STEPNO.test(l) || (numbered ? false : (fresh && !open) || BULLET.test(l)), t = l.replace(STEPNO, '').replace(BULLET, '');
    if (start || p == null) paras.push(t);
    else if (/\p{L}-$/u.test(p)) paras[paras.length - 1] = p.slice(0, -1) + t;
    else paras[paras.length - 1] = p + (p && p.length < 45 && !/[.!?:,;]$/.test(p) && /^\p{Lu}/u.test(t) ? '. ' : p ? ' ' : '') + t;
    fresh = false;
  }
  for (let i = 0; i < paras.length - 1; i++) if (paras[i].length < 45 && !/[.!?]$/.test(paras[i]) && /^\p{Lu}/u.test(paras[i + 1])) paras.splice(i, 2, paras[i].replace(/[:,]$/, '') + '. ' + paras[i + 1]);
  const head = box.pre.join('\n');
  return {
    title: title.slice(0, 90), servings: findServings(head) || findServings(text), minutes: cookTime(head), ing, doubt: doubt.map(i => ing[i]),
    steps: paras.map(l => l.replace(/([.!?])\s+(?!\S*\p{L}{2})\S{1,4}$/u, '$1')).filter(l => /\p{L}{3}/u.test(l)).flatMap(p => p.length > 400 ? splitSteps(p) : [p]),
    notes: box.notes.map(l => l.replace(BULLET, '')).join('\n').replace(/([^\n.!?:])\n(?=[^\n])/g, '$1 ').replace(/\n{2,}/g, '\n').trim()
  };
}

/* ---------- Dane schema.org/Recipe ze stron ---------- */
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', oacute: 'ó', Oacute: 'Ó', frac12: '½', frac14: '¼', frac34: '¾', deg: '°', bdquo: '„', rdquo: '”', ldquo: '“', hellip: '…' };
export const plain = s => String(s ?? '').replace(/<br\s*\/?>|<\/(?:p|li|div)>/gi, '\n').replace(/<[^>]+>/g, '')
  .replace(/&(?:#(\d+)|#x([\da-f]+)|(\w+));/gi, (m, d, x, n) => { const c = d ? +d : x ? parseInt(x, 16) : 0; return c ? (c <= 0x10ffff ? String.fromCodePoint(c) : '') : ENT[n] ?? m; });
const line = s => plain(plain(s)).replace(/\s+/g, ' ').trim();
const arr = x => x == null ? [] : Array.isArray(x) ? x : [x];
const isType = (o, t) => arr(o['@type']).some(x => String(x).replace(/^.*\//, '') === t);

function findRecipe(o, depth = 0) {
  if (!o || typeof o !== 'object' || depth > 8) return null;
  if (!Array.isArray(o) && isType(o, 'Recipe')) return o;
  for (const v of Object.values(o)) { const r = findRecipe(v, depth + 1); if (r) return r; }
  return null;
}
function instructions(x) {
  return arr(x).flatMap(s => {
    if (typeof s === 'string') return plain(plain(s)).split(/\n+/).map(l => l.replace(STEPNO, '').trim()).filter(Boolean).flatMap(l => l.length > 400 ? splitSteps(l) : [l]);
    if (s?.itemListElement) return instructions(s.itemListElement);
    return s ? [line(s.text || s.description || s.name)].filter(Boolean) : [];
  });
}
const iso = d => { const m = String(d || '').match(/^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?/i); return m ? (+m[1] || 0) * 1440 + (+m[2] || 0) * 60 + (+m[3] || 0) || null : null; };

export function fromHtml(html) {
  for (const m of html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    let r; try { r = findRecipe(JSON.parse(m[1].replace(/[\u0000-\u001f]+/g, ' '))); } catch { continue; }
    if (!r) continue;
    const ing = arr(r.recipeIngredient || r.ingredients).flatMap(x => plain(plain(x)).split('\n')).map(x => x.replace(/\s+/g, ' ').trim()).filter(Boolean), steps = instructions(r.recipeInstructions);
    if (!ing.length && !steps.length) continue;
    const img = arr(r.image)[0], y = arr(r.recipeYield).map(String).find(v => /\d/.test(v));
    return {
      title: line(r.name), ing, steps, image: typeof img === 'string' ? img : img?.url || null,
      servings: y ? +y.match(/\d+/)[0] || null : null, minutes: iso(r.totalTime) || (iso(r.prepTime) || 0) + (iso(r.cookTime) || 0) || null,
      category: guessCategory([r.name, ...arr(r.recipeCategory)].map(line).join(' '))
    };
  }
  return null;
}

export function guessCategory(t) {
  t = fold(t);
  const hit = [['Zupy', /zup|rosol|barszcz|zurek|krem z|chlodnik|soup/], ['Wypieki', /ciast|sernik|chleb|bulk|drozdz|babk|muffin|piernik|szarlot|jableczn|tort|makowiec|wypiek|cake|bread/],
    ['Desery', /deser|lody|mus |budyn|krem|panna|tiramisu|dessert|ciastecz/], ['Sałatki', /salat|surowk|salad/], ['Śniadania', /sniadan|owsian|jajeczn|omlet|pancake|breakfast|twarozek/],
    ['Napoje', /napoj|koktajl|smoothie|lemoniad|kompot|herbat|drink/], ['Przetwory', /dzem|konfitur|ogork.*kiszon|przetwor|marynowan/], ['Przekąski', /przekask|dip|hummus|pasta do chleba|przystawk/],
    ['Dania główne', /obiad|kurczak|makaron|pierog|kotlet|gulasz|bigos|golabk|schab|ryz|zapiekan|pizza|risotto|ryb|losos|danie|main|curry|placki|nalesnik/]].find(([, re]) => re.test(t));
  return hit ? hit[0] : 'Inne';
}

/** Polska typografia: jednoliterowe słowa i liczby nie zostają na końcu wiersza. */
export const tidy = s => String(s ?? '').replace(/(?<![\p{L}\d])([aiouwz])[ ](?=\S)/giu, '$1\u00a0').replace(/(\d) (?=(?:g|dag|kg|ml|l|min|minut\p{L}*|°C)(?!\p{L}))/gu, '$1\u00a0');
