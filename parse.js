/* Rozumienie tekstu przepisu: ilości, jednostki, sekcje, dane strukturalne ze stron. Bez dostępu do DOM. */

export const CATEGORIES = ['Śniadania', 'Zupy', 'Dania główne', 'Sałatki', 'Sosy', 'Przekąski', 'Desery', 'Wypieki', 'Napoje', 'Przetwory', 'Inne'];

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
  const h = s.match(/^(\p{L}[^:]{1,70}):$/u);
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
const ADJ = /^(swiez|duz|mal[eyai]|sredni|drobn|posiek|cieple|ciepla|zimn|mlod|czerwon|zolt|bial[eyai]|zielon|slodk|ostr|mielon|suszon|gotowan|ugotowan|wedzon|surow|dojrzal|miekk|roztopion|rozpuszcz|startego|starta|starty|obran|pokroj|swiezo|ulubion|dobr|extra|czarn|gorzk|wytrawn|maslan|lodow|korzen|korzeni|natk|pecz|glowk|galaz|plast|ziarn|puszk|kostk)/;
const stemOf = name => {
  const key = (fold(name.replace(/\(.*?\)/g, '')).match(/[a-z]{3,}/g) || []).find(w => !ADJ.test(w) && !/^(?:opcjonaln|odrobin|szczypt|troch)/.test(w));
  return !key ? null : /^jaj/.test(key) ? 'jaj' : /^cuk(ier|r)/.test(key) ? 'cuk' : /^lis[ct]/.test(key) ? 'lis' : key.slice(0, key.length <= 4 ? 3 : Math.max(4, key.length - 3));
};
const wordsOf = t => fold(t).match(/[a-z]+/g) || [];
const hits = (words, st) => st && words.some(w => w.startsWith(st) && w.length <= st.length + (st.length > 3 || st === 'jaj' ? 5 : 3));
export function stepIngredients(step, list) { const w = wordsOf(step); return list.filter(p => !p.head && hits(w, stemOf(p.name))); }

/** Przypisuje etapom gotowania grupy składników: [{s, stage}] i lista składników → funkcja kroku. */
export function planIngredients(path, list) {
  const groups = []; for (const p of list) { if (p.head || !groups.length) groups.push({ head: p.head || '', items: [] }); if (!p.head) groups.at(-1).items.push(p); }
  const full = groups.filter(g => g.items.length), stages = [...new Set(path.map(p => p.stage))], own = new Map();
  if (full.length > 1 && stages.length > 1) {
    const headStems = g => wordsOf(g.head).filter(w => w.length > 3 && !ADJ.test(w)).map(w => w.slice(0, Math.max(4, w.length - 3)));
    const named = st => full.find(g => headStems(g).some(h => wordsOf(st).some(w => w.startsWith(h))));
    const taken = new Set(stages.map(named).filter(Boolean));
    let last = 0;
    for (const st of stages) {
      const direct = named(st); if (direct) { own.set(st, direct); last = full.indexOf(direct); continue; }
      // Bez wspólnej nazwy: grupa, z której etap używa najwięcej składników; zajęte przez inny etap odpadają
      const w = wordsOf(path.filter(p => p.stage === st).map(p => p.s).join(' '));
      const score = full.map((g, i) => (taken.has(g) ? -1 : 0) + g.items.filter(p => hits(w, stemOf(p.name))).length + (headStems(g).some(h => w.some(x => x.startsWith(h))) ? 1.5 : 0) + (i >= last ? 0.4 : 0) - Math.abs(i - last) * 0.1);
      const best = Math.max(...score); if (best >= 1.3) { const g = full[score.indexOf(best)]; own.set(st, g); last = full.indexOf(g); }
    }
  }
  const pick = i => {
    const { s, stage } = path[i], all = stepIngredients(s, list).filter(p => p.qty != null), g = own.get(stage);
    const mine = g ? all.filter(p => g.items.includes(p)) : all, have = new Set(mine.map(p => stemOf(p.name)));
    // Składnik spoza grupy tylko wtedy, gdy grupa etapu nie ma własnego, a nazwa jest jednoznaczna
    const rest = g ? all.filter(p => !mine.includes(p) && !have.has(stemOf(p.name)) && all.filter(q => stemOf(q.name) === stemOf(p.name)).length === 1 && !g.items.some(q => stemOf(q.name) === stemOf(p.name))) : [];
    const res = [...mine, ...rest], twice = p => res.some(q => q !== p && stemOf(q.name) === stemOf(p.name));
    return res.map(p => ({ ...p, from: !g && twice(p) ? full.find(x => x.items.includes(p))?.head || '' : '' }));
  };
  // Składnik pokazujemy przy pierwszym użyciu w etapie, nie przy każdej wzmiance
  return i => { const seen = new Set(); for (let j = 0; j < i; j++) if (path[j].stage === path[i].stage) for (const p of pick(j)) seen.add(p.name + p.qty); return pick(i).filter(p => !seen.has(p.name + p.qty)); };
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
  ['steps', /^(?:przyg\p{L}{3,}\s+krok|sposób\s+(?:przygotowania|wykonania|przyrządzenia)|przygotowanie|przyrządzanie|wykonanie|jak\s+(?:przygotować|zrobić)|przepis krok po kroku|krok po kroku|instrukcj[ae]|kroki|etapy|instructions|directions|method|preparation)(?![\p{L}])[^.]{0,35}$/iu],
  ['notes', /^(?:(?:dobre |praktyczne |cenne )?(?:wskazówk|porad|podpowied)\p{L}*|rady|notatk\p{L}*|uwag[ai]|tips?|warto wiedzieć|pro\s?tip|sekret\p{L}*|warianty|przechowywanie)(?![\p{L}])/iu],
  ['skip', /^(?:wartoś\p{L}+ odżywcz|informacje (?:żywieniow|odżywcz)|makroskładnik|kaloryczność|s?\s?macznego|(?:potrzebny |przydatny )?sprzęt|(?:potrzebne )?(?:przybory|narzędzia|akcesoria)|nutrition)/iu]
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

/** Nazwa etapu („Domowy bulion:”) wśród kroków albo null. */
export const stepHead = s => s.match(/^(\p{L}[^.!?\n]{1,70}|\p{L}[^!?\n]{0,40}\([^)]*\)):$/u)?.[1] || null;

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
  const m = t.match(/(?:porcj[aei]|porcji|osób|osoby)[^\S\n]*:?[^\S\n]*(\d{1,2})(?!\d)(?![^\S\n]+\p{L}{1,2}(?!\p{L}))/iu) || t.match(/(\d{1,2})(?:\s*[-–]\s*\d{1,2})?\s*(?:porcj|os[óo]b|servings)/iu) || t.match(/(?:serves|dla)\s+(\d{1,2})(?!\d)/iu);
  return m && +m[1] > 0 ? +m[1] : null;
}
export function findMinutes(t) {
  const m = t.match(/(?:(\d{1,2})\s*(?:godz\p{L}*\.?|h)\s*)?(\d{1,3})\s*min/iu);
  if (m) return (+m[1] || 0) * 60 + +m[2];
  const h = t.match(/(\d{1,2})\s*(?:godz|h(?!\p{L}))/iu);
  return h ? +h[1] * 60 : null;
}

const VERB = /^(?:do|w|we|na|z|ze|po|gdy|kiedy|nastepnie|potem|calosc|gotow\p{L}*|\p{L}*(?:aj|uj|ij|yj|ej|oz|nij|tnij|piecz|smaz|dus|wsyp|zalej|odstaw|przypraw|dopraw|podgrzej|wstaw|zostaw|ustaw|wloz|wyloz|poloz|uloz|zrob|ostudz|schlodz|odcedz|przecedz|obierz|zetrzyj|zmniejsz|zwieksz|roztop|rozpusc|namocz|zamocz|oproz|posyp|polej|skrop))$/u;
const isIng = l => { const t = l.replace(BULLET, ''); if (STEPNO.test(l) || t.length > 64 || /^\d[\d\s–-]*(?:min|godz|h\b|porcj|osob|osób|kcal)/iu.test(t)) return false; const p = parseIngredient(fixQty(t)[0]); return p.qty != null && !VERB.test(fold(p.name).split(' ')[0]) && !/\p{L}{3}\.$/u.test(t); };
const isStep = l => { const t = l.replace(BULLET, ''); if (/^\p{Ll}/u.test(t)) return false; return (STEPNO.test(l) && l.length > 14) || t.length > 64 || (/^\p{Lu}\S+ \S+ .*\p{L}{3}\.$/u.test(t) && parseIngredient(t).qty == null) || (/^\p{Lu}/u.test(t) && VERB.test(fold(t).split(/[ ,.]/)[0]) && t.length > 12); };

/** Dzieli tekst na bloki i rozpoznaje każdy po nagłówku, a gdy go brak lub kłamie – po treści. */
function blocks(lines) {
  const out = []; let cur = { known: null, kindHint: null, sub: null, lines: [] };
  const open = (known, hint, sub) => { out.push(cur); cur = { known, kindHint: hint, sub, lines: [] }; };
  // Strzępy ozdobnego napisu „Przygotowanie krok po kroku”, które trafiły w środek tekstu
  const scrap = l => /^(?:kroku?\s)?(?:\p{Ll}{0,8}wanie\s)?kr[oe]k\s\p{L}{1,2}(?:\s\p{L}{3,5})?$/u.test(l) && !/krok po kroku$/.test(l);
  const src = lines.filter(l => !scrap(l)).map(l => l.replace(/^(\d{1,2})\s+\.\s*/, '$1. ').replace(/^\p{L}{0,2}[\])]\s+/u, '• ')).filter(l => !l || /\p{L}{3}/u.test(l) || /^\d+\s*\S/.test(l) || /^\p{L}{1,2}\)/u.test(l));
  src.forEach((l, i) => {
    if (!l) { cur.lines.push(''); return; }
    const h = heading(l.replace(BULLET, ''));
    if (h) { open(l, h[0], null); if (h[1]) cur.lines.push(h[1]); return; }
    if (/^(?:Wersja|Wariant|Opcja) \d: \p{Lu}.{2,50}$/u.test(l)) return open(null, null, l.replace(/[^\p{L})]+$/u, ''));
    const t = l.replace(/^\d{1,2}\s+(?=\p{Lu})/u, '').replace(/^[^\p{L}\d]{1,3}\s+/u, '').replace(/^\p{L}{1,3}\.?\s+(?=\p{Lu}\p{Ll}{3})/u, '').replace(/[\s:|.]+$/, '');
    const next = src.slice(i + 1).filter(Boolean).slice(0, 5), n1 = next[0];
    if (n1 && !BULLET.test(l) && !STEPNO.test(l) && /^\p{Lu}/u.test(t) && t.length <= 50 && !/[.,;!?]$/.test(t) && parseIngredient(t).qty == null) {
      const num = next.find(x => STEPNO.test(x)), no = num && +(num.match(STEPNO)[1] || num.match(STEPNO)[2]);
      const before = src.slice(0, i).findLast(Boolean); if (!before && !/:$/.test(l)) { cur.lines.push(l); return; }
      const after = isIng(n1) || (BULLET.test(n1) && !STEPNO.test(n1));
      const prevDone = !before || !src[i - 1] || /[.!?):]$/.test(before);
      if ((after && (/:$/.test(l) || isIng(n1) || !src[i - 1])) || (prevDone && no && (no === 1 || (no === 2 && n1 !== num)) && !isStep(t)) || (/:$/.test(l) && next.some(isIng))) return open(null, null, t);
    }
    cur.lines.push(l);
  });
  out.push(cur);
  // Pojedyncze wiersze ze składnikami bez nagłówka oddzielamy od wstępu
  const parts = out.flatMap(b => {
    if (b.kindHint || b.sub) return [b];
    const first = b.lines.findIndex((l, i) => l && i && isIng(l) && b.lines.slice(i).filter(Boolean).slice(0, 4).filter(isIng).length >= 2);
    return first > 0 ? [{ ...b, lines: b.lines.slice(0, first) }, { known: null, kindHint: null, sub: null, lines: b.lines.slice(first) }] : [b];
  });
  // W bloku ze składnikami mogą się zaczynać kroki
  const cut = parts.flatMap(b => {
    if (b.kindHint && b.kindHint !== 'ing') return [b];
    const ls = b.lines, ings = ls.filter(l => l && isIng(l)).length; if (ings < 2) return [b];
    const e = ls.findIndex((l, i) => i && l && isStep(l) && !ls.slice(i + 1).some(isIng));
    return e > 0 ? [{ ...b, lines: ls.slice(0, e) }, { known: null, kindHint: null, sub: null, lines: ls.slice(e) }] : [b];
  });
  const first = cut.findIndex(b => b.kindHint === 'ing' || b.kindHint === 'steps');
  cut.slice(0, Math.max(0, first)).forEach(b => { if (!b.kindHint && b.lines.filter(isIng).length < 2 && b.lines.filter(l => STEPNO.test(l)).length < 2) { b.kindHint = 'pre'; if (b.sub) b.lines.unshift(b.sub); b.sub = null; } });
  let prev = 'pre';
  for (const b of cut) {
    const ls = b.lines.filter(Boolean), n = ls.length || 1, ing = ls.filter(isIng).length, st = ls.filter(isStep).length, num = ls.filter(l => STEPNO.test(l)).length;
    let k = b.kindHint;
    if (k === 'ing' && st > ing && st >= n * 0.4) k = 'steps';
    else if (k === 'steps' && ing >= 3 && ing >= n * 0.6 && !num) k = 'ing';
    else if (!k) k = prev === 'notes' || prev === 'skip' ? (num >= 2 ? 'steps' : ing >= 3 && ing >= n * 0.7 ? 'ing' : 'notes')
      : ing > st && ing >= n * 0.4 ? 'ing' : st && (st >= ing) && (prev !== 'pre' || num || st >= 2) ? 'steps' : prev;
    b.kind = k; if (ls.length || b.kindHint) prev = k;
  }
  return cut;
}

/** Typowe pomyłki OCR w ilościach. Zwraca [wiersz, czy ilość jest niepewna]. */
function fixQty(l) {
  l = l.replace(/^[^\s\d]{0,3}[\]\[}{]\s*/, '').replace(/^[+*•»«.,~-]{1,2}\s+(?=\S)/, '').replace(/^(\d+)[\])|](?=\p{Ll})/u, '$1 ');
  l = l.replace(/^[TIl](?=łyż|liść|szkl|duż|pusz|ząb)/u, '1 ').replace(/^(\d+[.,]\d)\s?[1lI|]\s+(?=(?:wody|bulion|mlek|wina|rosoł|sok|śmietan|piwa|oleju)\p{L}*)/u, '$1 l ')
    .replace(/^(\d+)\s?(kg|ml|dag)(?=\p{L}{4})/u, '$1 $2 ').replace(/^(\d+(?:[-–]\d+)?)(g|kg|ml|dag)(?=\s)/u, '$1 $2').replace(/^(\d+)(?=\p{Ll}{3})/u, '$1 ').replace(/([.,]\d)[10]\)/g, '$1 l)').replace(/^(\d+[.,]\d+)\s+(?=(?:wody|bulionu|mleka|wina|rosołu|piwa|soku)(?!\p{L}))/u, '$1 l ').replace(/^[TIl|]\s?(kg|ml|dag)\s?(?=\p{L}{4})/u, '1 $1 ').replace(/^([\d½¼¾%].*\p{L}{3}) \d$/u, '$1');
  l = l.replace(/(\p{L}) % (?=\p{Ll}{3})/u, '$1 ½ ');
  if (/^%\s+\p{Ll}{3}/u.test(l)) return ['½' + l.slice(1), true];
  if (/^1\s(?:łyżeczki|łyżki|szklanki)\s/u.test(l)) return ['½' + l.slice(1), true];
  l = l.replace(/^(\d)\.\s?(?=\d\s?(?:l|kg)\s)/u, '$1,').replace(/^(\d)\.\s(?=(?:łyż|szkl|ząb|kg|g|ml))/u, '$1 ').replace(/^\p{L}\s+(?=(?:szklanka|łyżka|łyżeczka|puszka)\s)/u, '1 ');
  const span = l.match(/^(?:\S{0,2}[%:]|[‘'’]?\d?%|V\S?|[4-9])\s?[-–—]\s?1\s+(?=łyżeczki|łyżki|szklanki)/u);
  if (span) return ['½-1 ' + l.slice(span[0].length), true];
  l = l.replace(/^[a-zA-Z©®][«»*•.,]?\s+(?=[\d½¼¾\]|])/u, '').replace(/^[\]|]\s+(?=\p{Ll})/u, '1 ');
  const end = l.match(/^(.*\p{L})\s+(?:[‘'’]?%|[‘'’]?\/?1?7|V[aą2]?|Y[a2]?)\s+(łyżeczki|łyżki|szklanki|kostki|puszki)$/u);
  if (end) return [`½ ${end[2]} ${end[1]}`, true];
  let s = l.replace(/^[lI|]\s+(?=\p{Ll})/u, '1 ').replace(/^(\d+)[oO](?=\s?(?:g|ml)(?!\p{L}))/u, '$10').replace(/^Z\s+(?=łyż|szkl|ząb|jaj|pusz)/u, '2 ').replace(/\btyż(?=k|ecz)/gu, 'łyż');
  // „½” wychodzi jako „%”, „17”, „Va”…; zdradza je forma „łyżeczki” (przy 17 byłoby „łyżeczek”)
  const f = s.replace(/^(?:\d?%|[‘'’]?\/?1?7|[‘'’][\dz]?|V[aą2]?|Y[a2]?|[wWxX*]|1[z2]|[yh])\s+(?=(?:łyżeczki|łyżki|szklanki|kostki|puszki|cebuli|pęczka|opakowania|papryki)(?!\p{L}))/u, '½ ');
  // Zgubiona liczba: „łyżeczka” to jedna, „łyżeczki soli” to pół; do sprawdzenia
  if (/^(?:łyżeczka|łyżka|szklanka|puszka)\s/u.test(f)) return ['1 ' + f, true];
  if (/^(?:łyżeczki|łyżki|szklanki)\s/u.test(f)) return ['½ ' + f, true];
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

export function parseText(text, wrapped = false) {
  const lines = text.replace(/\r/g, '').replace(/(\d{2,3})\s*[%*"'°]{1,2}\s*C(?!\p{L})/gu, '$1°C').replace(/(?<!\d)([12]\d0) ?C(?!\p{L})/gu, '$1°C').replace(/(?<!\p{L})([Ww])iej(?!\p{L})/gu, '$1lej').replace(/(?<=\p{L}ce)dż(?=i?(?!\p{L}))/gu, 'dź').replace(/(?<!\p{L})([Nn]a)(?=wierzchu(?!\p{L}))/gu, '$1 ').replace(/([źćń])i(?!\p{L})/gu, '$1 i').replace(/(\p{L}{3}u)ł\)/gu, '$1!)').replace(/(?<!\p{L})ilekko(?: lekko)?/gu, 'i lekko').replace(/(\d) ?[I|](?=[\s)])/g, '$1 l').replace(/[|¦]/g, ' ').split('\n')
    .map(l => l.replace(/^#{1,6}\s*|\*\*|__/g, '').replace(/\s+/g, ' ').trim().replace(/^[lI]\.\s+(?=\p{Lu})/u, '1. ').replace(/(?<!\p{L})(\p{L}+) \1(?!\p{L})/gu, '$1').replace(/\(o\p{L}{1,3}ionalnie\)/gu, '(opcjonalnie)').replace(/Gruy.re(?!\p{L})/gu, 'Gruyère').replace(/^(?:[^\p{L}\d]{1,3}\s*)+(?=\d{1,2}\.\s\p{Lu})/u, '').replace(/^(?:•\s+)?[\p{L}\d][\d.]?\s?\.?\s+(?=\d{1,2}\.\s\p{Lu})/u, '').replace(/^(Wersja|Wariant|Opcja) (\d)[.;]? (?=\p{Lu})/u, '$1 $2: ').replace(/(\p{Ll}) % (?=(?!łyż|szkl)\p{Ll}+\.?$)/gu, '$1 '));
  const box = { pre: [], ing: [], steps: [], notes: [], skip: [] };
  for (const b of blocks(lines)) {
    const to = box[b.kind];
    if (b.kind === 'ing' && b.known) box.pre.push(b.known);
    to.push('');
    if (b.sub && b.kind !== 'pre') to.push(b.sub + ':');
    to.push(...b.lines);
  }
  const real = a => a.some(l => l && !/:$/.test(l));
  if (!real(box.steps) && !real(box.ing)) { const t = box.pre.findIndex(Boolean); box.steps = box.pre.slice(t + 1); box.pre = box.pre.slice(0, t + 1); }

  const title = (box.pre.find(l => (l.match(/\p{L}/gu) || []).length >= 3 && !heading(l) && !/^\P{L}*(?:przepis$|porcj|liczba|czas|\d+\s*(?:min|porcj)|https?:)/iu.test(l)) || '')
    .replace(/^[^\p{L}\d„"]+/u, '').replace(/[^\p{L}\d)”"!?]+$/u, '').replace(/^\d{1,2}[.)]\s+/, '').replace(/^przepis(?: na)?:\s*/iu, '');

  // Składniki: dalszy ciąg złamanego wiersza wraca do swojego składnika
  const src = box.ing, filled = src.filter(Boolean), marked = filled.filter(l => BULLET.test(l)).length >= filled.length * 0.5;
  const gaps = src.filter((l, i) => l && i && !src[i - 1]).length, spaced = gaps >= filled.length * 0.4;
  const ing = [], doubt = [];
  src.forEach((raw, i) => {
    if (!/\p{L}{2}/u.test(raw)) return;
    if (/^\d{1,2}\.\s+\p{Lu}[^\d]{2,40}$/u.test(raw) && src.slice(i + 1).find(Boolean) && (!src[i - 1] || /^\d\.\s\p{Lu}\p{Ll}+$/u.test(raw))) raw = raw.replace(/^\d+\.\s+/, '') + ':';
    if (/:$/.test(raw)) raw = raw.replace(/^[^\s\p{Ll}]{1,3}\s+(?=\p{Lu}\p{Ll}{2})/u, '');
    const bullet = BULLET.test(raw), [l, odd] = fixQty(raw.replace(BULLET, '')), prev = ing.at(-1), p = parseIngredient(l);
    const cont = prev && /^\(/.test(l) && !/:$/.test(prev) || wrapped && prev && !bullet && !p.head && p.qty == null && !/^(?:sól|pieprz|woda|olej|oliwa|przyprawy|zioła|natka|koperek|szczypiorek|bazylia|parmezan|ser)(?![\p{L}])/iu.test(l) && !/:$/.test(prev) && !/^\p{Lu}/u.test(l) && (marked || (spaced && src[i - 1]) || /(?:^|\s)(?:do|z|ze|w|na|i|lub|albo|oraz|od|po|bez|np\.)$|[,(]$/iu.test(prev)
      || /^\p{L}{3,}(?:ego|ej|ych|ich)(?!\p{L})/u.test(l));
    if (cont) ing[ing.length - 1] = prev + ' ' + l; else {
      // „1 łyżka masła, 1 łyżeczka oliwy” to dwa składniki
      const two = l.split(/,\s+(?=(?:\d|[½¼¾⅓⅔]))/u), many = two.length > 1 && two.every(x => parseIngredient(x).unit);
      ing.push(...(many ? two : [l])); if (odd) doubt.push(ing.length - (many ? two.length : 1));
    }
  });

  // „18 l wody”, gdy w krokach stoi „1,8 l”: czytnik zgubił przecinek
  ing.forEach((l, i) => {
    const m = l.match(/^(\d{2,3})\s?l\s+(?=\p{L})/u); if (!m) return;
    const dec = [...text.matchAll(/(\d+)[.,](\d)\s?[l1I](?!\p{L}|\d)/gu)].find(d => d[1] + d[2] === m[1]);
    if (dec || +m[1] >= 10) { ing[i] = `${m[1].slice(0, -1)},${m[1].slice(-1)} l ` + l.slice(m[0].length); if (!doubt.includes(i)) doubt.push(i); }
  });

  // Kroki: każdy etap osobno; numeracja albo odstępy, złamane wiersze sklejane, krótki tytuł kroku dostaje kropkę
  const stages = [[]]; for (const l of box.steps) { if (stepHead(l) && !STEPNO.test(l) && !BULLET.test(l)) stages.push([l]); else stages.at(-1).push(l); }
  // Warianty podania stoją często obok, ale robi się je na końcu
  const variant = st => /^(?:wersja|wariant|opcja)\s*\d/iu.test(st[0] || ''); stages.sort((a, b) => variant(a) - variant(b));
  const paras = stages.flatMap(st => {
    const name = st.length && stepHead(st[0]) ? st[0] : null, nos = []; let ps = []; let fresh = true, next = 1;
    const steps = (name ? st.slice(1) : st).map(l => { const m = l.match(/^(\d{1,2})\s+(?=\p{Lu})/u); return m && +m[1] === next ? (next++, l.replace(m[0], m[1] + '. ')) : (STEPNO.test(l) && next++, l); });
    const numbered = steps.filter(l => STEPNO.test(l)).length >= 2;
    for (const l of steps) {
      if (!l) { fresh = true; continue; }
      const p = ps.at(-1), wrap = p && !/[.!?:]$/.test(p) && /^[\p{Ll}(]/u.test(l), start = STEPNO.test(l) || BULLET.test(l) || (!numbered && fresh && !wrap), t = l.replace(STEPNO, '').replace(BULLET, '').replace(STEPNO, '').replace(/^[.,]\s+/, '');
      const lost = numbered && p && p.length >= 45 && !/[.!?:,;]$/.test(p) && /^\p{Lu}(?:\p{Ll}|\s)/u.test(t); // zgubiony numer kroku
      if (start || lost || p == null) { const m = l.match(STEPNO); nos.push(m ? +(m[1] || m[2]) : null); ps.push(t); }
      else if (/\p{L}-$/u.test(p)) ps[ps.length - 1] = p.slice(0, -1) + t;
      else ps[ps.length - 1] = p + (p && p.length < 45 && !/[.!?:,;]$/.test(p) && /^\p{Lu}/u.test(t) ? '. ' : p ? ' ' : '') + t;
      fresh = false;
    }
    // Kroki w siatce czytane kolumnami: numery ustawiają je z powrotem w kolejności
    if (nos.length > 2 && nos.every(Boolean) && new Set(nos).size === nos.length) ps = ps.map((t, i) => [nos[i], t]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
    for (let i = 0; i < ps.length - 1; i++) if (ps[i].length < 45 && !numbered && !/[.!?]$/.test(ps[i]) && /^\p{Lu}/u.test(ps[i + 1])) ps.splice(i, 2, ps[i].replace(/[:,]$/, '') + '. ' + ps[i + 1]);
    const good = ps.map(l => l.replace(/^\d\s+(?=\p{Lu}\p{Ll}{2})/u, '').replace(/([.!?])\s+(?!\S*\p{L}{2})\S{1,4}$/u, '$1')).filter(l => /\p{L}{3}/u.test(l)).flatMap(p => p.length > 400 ? splitSteps(p) : [p]);
    return name && good.length ? [name, ...good] : good;
  });
  const head = box.pre.join('\n');
  return {
    title: title.slice(0, 90), servings: findServings(head) || findServings(text), minutes: cookTime(head), ing, doubt: doubt.map(i => ing[i]),
    steps: paras,
    notes: box.notes.map(l => l.replace(BULLET, '').replace(/(^|\s)(?:[%:‘'’V4-9]|V\S{1,2})\s?[-–—]{1,2}\s?1(?=\s(?:łyżeczki|łyżki|szklanki))/gu, '$1½-1')).join('\n').replace(/([^\n.!?:])\n(?=[^\n])/g, '$1 ').replace(/\n{2,}/g, '\n').trim()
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

/** Ile czasu trzeba zarezerwować: jedna z czterech kategorii zamiast minut. */
export const PACES = { quick: ['Od ręki', 'Do godziny'], hours: ['Kilka godzin', 'Zrobisz tego samego dnia'], better2: ['Najlepiej w dwa dni', 'Da się w jeden, ale po nocy lepsze'], only2: ['Tylko w dwa dni', 'Musi odstać do następnego dnia'] };
export function guessPace(r) {
  let best = 0;
  for (const s of [...(r.steps || []), ...String(r.notes || '').split('\n')].flatMap(s => s.split(/[.!?;](?=\s|$)/)).map(fold)) {
    if (/przechow|trwal|zuzy[jc]|wytrzym|zamroz|zamraz/.test(s)) continue; // ile postoi gotowe, a nie ile się robi
    const maybe = /najlep|lepiej|lepsz|smaczniejsz|mozna|mozesz|opcjonal|jesli|warto|idealn/.test(s);
    const h = [...s.matchAll(/(\d+)(?:\s*[-–]\s*(\d+))?\s*(?:h\b|godz)/g)].map(m => [+m[1], +(m[2] || m[1])]);
    const night = /(na|przez) (cala )?noc(?![a-z])|nastepn\S* (dnia|dzien)|dzien (wczesniej|przed)|drugi(ego)? d(nia|zien)|(?<![a-z])dob[aey](?![a-z])|\d dni(?![a-z])/.test(s);
    if (night || h.some(x => x[0] >= 12)) best = Math.max(best, maybe ? 2 : 3);
    else if (h.some(x => x[1] >= 16)) best = Math.max(best, 2);
    else if (h.some(x => x[0] >= 1) && !maybe) best = Math.max(best, 1);
  }
  if (r.minutes >= 1080) best = 3;
  const total = r.minutes || (r.steps || []).reduce((n, s) => n + (timers(s)[0]?.sec || 0) / 60, 0);
  return Object.keys(PACES)[Math.max(best, total > 60 ? 1 : 0)];
}

export function guessCategory(t) {
  t = fold(t);
  const hit = [['Sosy', /^(\S+ )?(sos|dip|pesto|majonez|ketchup|winegret|salsa|aioli|tzatziki)(?![a-z])/], ['Zupy', /zup|rosol|barszcz|zurek|krem z|chlodnik|soup/], ['Wypieki', /ciast|sernik|chleb|bulk|drozdz|babk|muffin|piernik|szarlot|jableczn|tort|makowiec|wypiek|cake|bread/],
    ['Desery', /deser|lody|mus |budyn|krem|panna|tiramisu|dessert|ciastecz/], ['Sałatki', /salat|surowk|salad/], ['Śniadania', /sniadan|owsian|jajeczn|omlet|pancake|breakfast|twarozek/],
    ['Napoje', /napoj|koktajl|smoothie|lemoniad|kompot|herbat|drink/], ['Przetwory', /dzem|konfitur|ogork.*kiszon|przetwor|marynowan/], ['Przekąski', /przekask|dip|hummus|pasta do chleba|przystawk/],
    ['Dania główne', /obiad|kurczak|makaron|pierog|kotlet|gulasz|bigos|golabk|schab|ryz|zapiekan|pizza|risotto|ryb|losos|danie|main|curry|placki|nalesnik/]].find(([, re]) => re.test(t));
  return hit ? hit[0] : 'Inne';
}

/** Polska typografia: jednoliterowe słowa i liczby nie zostają na końcu wiersza. */
export const tidy = s => String(s ?? '').replace(/(?<![\p{L}\d])([aiouwz])[ ](?=\S)/giu, '$1\u00a0').replace(/(\d) (?=(?:g|dag|kg|ml|l|min|minut\p{L}*|°C)(?!\p{L}))/gu, '$1\u00a0');
