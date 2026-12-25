/* Układ strony: ze słów z pozycjami (OCR) odtwarza kolejność czytania – kolumny, tabele, listy, odstępy. Bez DOM. */
const med = a => a.length ? [...a].sort((x, y) => x - y)[a.length >> 1] : 0;
const NUMS = /^[\d½¼¾⅓⅔⅛][\d.,/½¼¾⅓⅔⅛–-]*$/;
const QTY = /^(?:ok\.?\s*)?(?:[\d½¼¾⅓⅔⅛%][\d\s.,/½¼¾⅓⅔⅛%–-]*\s*\p{L}{0,12}\.?|[ZV]a?\s\p{L}{3,12}|do smaku|szczypta|garść|pęczek|opcjonalnie)$/iu;
const text = ws => ws.map(w => w.t).join(' ');

const letters = t => (t.match(/\p{L}/gu) || []).length;
const bare = t => fold(t).replace(/[^a-z0-9]/g, '');
const fold = s => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/ł/g, 'l');
const SHORT = /^(?:a|i|o|u|w|z|na|do|to|po|ze|we|za|od|ok|się|lub|aż)$/iu;
/** Czy a i b różnią się najwyżej jedną literą. */
function near1(a, b) {
  if (a === b) return true; if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0; while (i < a.length && a[i] === b[i]) i++;
  return a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i);
}
/** Łączy dwa przejścia OCR: drugie uzupełnia braki i zastępuje bardzo niepewne słowa pierwszego. */
export function merge(a, b) {
  const hit = (p, q) => { const w = Math.min(p.x1, q.x1) - Math.max(p.x0, q.x0), h = Math.min(p.y1, q.y1) - Math.max(p.y0, q.y0); return w > 0 && h > 0 && w * h > 0.3 * Math.min((p.x1 - p.x0) * (p.y1 - p.y0), (q.x1 - q.x0) * (q.y1 - q.y0)); };
  const out = a.map(l => [...l]);
  for (const l of b) {
    const add = l.filter(w => w.c >= 60 && (letters(w.t) >= 3 || (w.c > 80 && l.some(o => o.c > 70 && letters(o.t) >= 3))) && !out.some(o => o.some(x => x.c >= 45 && hit(x, w))));
    if (!add.length) continue;
    // W dobrym wierszu poprawiamy słowo na miejscu, w śmieciach podmieniamy cały wiersz
    const rest = add.filter(w => {
      const o = out.find(o => o.some(x => hit(x, w)) && o.some(x => x.c > 70 && letters(x.t) >= 3)); if (!o) return true;
      const i = o.findIndex(x => hit(x, w)); o.splice(i, 1, w); return false;
    });
    for (const o of out) for (let i = o.length - 1; i >= 0; i--) if (rest.some(w => w !== o[i] && hit(o[i], w))) o.splice(i, 1);
    if (rest.length) out.push(rest);
  }
  // Średnio pewne słowo jest lepsze od nieczytelnego w tym samym miejscu
  for (const w of b.flat()) if (w.c >= 45 && w.c < 60 && letters(w.t) >= 3) for (const o of out) { const i = o.findIndex(x => x.c < 25 && hit(x, w)); if (i >= 0 && o.some(x => x.c > 70 && letters(x.t) >= 3)) o.splice(i, 1, w); }
  // „Nawierzchu” → „Na wierzchu”: drugie przejście widziało w tym miejscu dwa słowa
  const other = b.flat().filter(w => w.c >= 60 && letters(w.t));
  for (const l of out) for (let i = l.length - 1; i >= 0; i--) {
    const w = l[i]; if (letters(w.t) < 6) continue;
    const p = other.filter(o => hit(w, o) && o.x0 >= w.x0 - 8 && o.x1 <= w.x1 + 8).sort((x, y) => x.x0 - y.x0);
    if (p.length > 1 && p.length < 4 && p.some(o => SHORT.test(o.t)) && near1(p.map(o => bare(o.t)).join(''), bare(w.t))) l.splice(i, 1, ...p);
  }
  // Resztki ilustracji doklejone do końca lub początku wiersza
  const H = height(out.flat().filter(w => w.c > 80)) || 20;
  for (const l of out) {
    l.sort((x, y) => x.x0 - y.x0);
    const junk = w => !/\d/.test(w.t) && (letters(w.t) ? letters(w.t) < 4 && w.c < 60 : !/^[)\]]?[.,:;!?]+$/.test(w.t) || w.c < 60) && !/[½¼¾%]/.test(w.t);
    while (l.length > 1 && junk(l.at(-1)) && (l.at(-1).x0 - l.at(-2).x1 > H * 1.2 || /^[|¦]$/.test(l.at(-1).t))) l.pop();
    while (l.length > 2 && letters(l[0].t) && junk(l[0]) && l[1].x0 - l[0].x1 > H * 1.2) l.shift();
  }
  // Śmieci ze zdjęć potraw: wiersze bez ani jednego wiarygodnego słowa
  return out.filter(l => l.some(w => (w.c >= 55 && letters(w.t) >= 3) || (w.c >= 60 && /\d/.test(w.t)) || /^[12]\d\d\S{0,2}C[.,;)]*$/.test(w.t)) && (l.length > 2 || l.some(w => letters(w.t) > 3 || /\d/.test(w.t) || w.c >= 88)) && (l.length < 3 || l.reduce((n, w) => n + w.c, 0) / l.length > 38));
}
const height = l => med(l.filter(w => letters(w.t) >= 2).map(w => w.y1 - w.y0));
/** Wysokość, na której zaczynają się składniki albo kroki. */
export function bodyTop(lines, H) {
  const ys = lines.filter(l => l.some((w, i) => /^(?:składniki|przygotowanie|sposób|wykonanie)/iu.test(w.t) || (/^\d/.test(w.t) && /^(?:g|kg|ml|łyż|szkl|ząb|duż)/u.test(l[i + 1]?.t || '')))).map(l => Math.min(...l.map(w => w.y0)));
  return ys.length ? Math.min(...ys) : H * 0.3;
}
// Słowa z nazw potraw: ozdobne pismo czytnik myli o jedną literę („Trancuska”)
const DISH = 'francuska francuski włoska włoski grecka grecki polska polski domowa domowy domowe babci kremowa kremowy tradycyjna tradycyjny klasyczna klasyczny szybka szybki pieczona pieczony pieczone zapiekana zapiekany zapiekane zapiekanka smażony smażona duszona duszony wegańska wegański wegetariańska pikantna pikantny zupa cebulowa cebulowy pomidorowa ogórkowa grzybowa dyniowa czosnkowa warzywna jarzynowa szparagowa brokułowa ziemniaczana ziemniaczane rosół barszcz żurek gulasz bigos pierogi kopytka naleśniki placki racuchy kotlety kotlet kurczak kurczakiem indyk wołowina wołowe wieprzowina schab karkówka żeberka łosoś dorsz krewetki krewetkami spaghetti bolognese carbonara lasagne makaron makaronem risotto pizza burger burgery frytki sałatka surówka hummus tortilla curry leczo ratatouille szpinakiem serem pieczarkami boczkiem warzywami owocami jabłkami truskawkami czekoladą czekoladowe czekoladowy ciasto ciasteczka sernik szarlotka brownie muffinki babka chleb bułki bułeczki drożdżowe drożdżowa tiramisu panna cotta deser omlet jajecznica szakszuka owsianka granola koktajl lemoniada'.split(' ');
const exact = t => { const d = DISH.find(x => bare(x) === bare(t)); return d && d.length === t.length ? (/^\p{Lu}/u.test(t) ? d[0].toUpperCase() + d.slice(1) : d) : t; };
const snap = t => { const b = bare(t); if (b.length < 5) return t; const d = DISH.find(x => bare(x) === b) || DISH.find(x => x.length > 5 && near1(bare(x), b)); return d ? (/^\P{Ll}/u.test(t) || /^\p{Lu}/u.test(t) ? d[0].toUpperCase() + d.slice(1) : d) : t; };
/** Głosowanie: z kilku odczytów tego samego nagłówka zostają słowa powtarzające się w tym samym miejscu. */
export function vote(reads) {
  const groups = [];
  reads.forEach((lines, r) => lines.flat().filter(w => letters(w.t) >= 2 && w.c > 20).forEach(w => {
    const t = snap(w.t.replace(/^[^\p{L}\d]+|[^\p{L}\d]+$/gu, '')), cx = (w.x0 + w.x1) / 2, cy = (w.y0 + w.y1) / 2;
    const g = groups.find(g => !g.all.some(o => o.r === r && o.x0 !== w.x0) && cx > g.x0 && cx < g.x1 && cy > g.y0 && cy < g.y1 && (w.x1 - w.x0) > (g.x1 - g.x0) * 0.6 && (w.x1 - w.x0) < (g.x1 - g.x0) * 1.6);
    (g || (groups.push({ x0: w.x0, x1: w.x1, y0: w.y0, y1: w.y1, all: [] }), groups.at(-1))).all.push({ ...w, t, r, raw: w.t });
  }));
  const words = groups.flatMap(g => {
    const by = {}; for (const w of g.all) { const e = by[bare(w.t)] ||= { n: 0, t: w.t }; e.n += w.c * (DISH.some(d => bare(d) === bare(w.t)) ? 2 : 1); }
    const e = Object.values(by).sort((a, b) => b.n - a.n)[0], same = g.all.filter(w => bare(w.t) === bare(e.t));
    return new Set(same.map(w => w.r)).size >= 2 || same.some(w => w.c >= 90 || (bare(e.t).length > 6 && DISH.some(d => bare(d) === bare(e.t)) && w.c >= (bare(w.raw) === bare(e.t) ? 25 : 60))) ? [{ t: e.t, c: Math.min(90, Math.max(45 + same.length * 12, ...same.map(w => w.c * 0.8))), x0: med(same.map(w => w.x0)), x1: med(same.map(w => w.x1)), y0: med(same.map(w => w.y0)), y1: med(same.map(w => w.y1)) }] : [];
  }).sort((a, b) => a.y0 - b.y0);
  const lines = [];
  for (const w of words) { const l = lines.find(l => Math.abs((l[0].y0 + l[0].y1) - (w.y0 + w.y1)) / 2 < (w.y1 - w.y0) * 0.5); l ? l.push(w) : lines.push([w]); }
  return lines;
}
/** Wielkość pisma niezależna od liter: „serem” jest niskie, bo nie ma liter wystających w górę ani w dół. */
const size = w => (w.y1 - w.y0) / (0.58 + (/[\p{Lu}\dbdfhkltłijćńóśźż]/u.test(w.t) ? 0.21 : 0) + (/[gjpqyąę]/.test(w.t) ? 0.21 : 0));
/** Tytuł: największe wiarygodne litery nad treścią, także w dwóch–trzech wierszach. */
export function pickTitle(lines, top) {
  const body = height(lines.flat().filter(w => w.c > 80).map(w => [w]).flat()) || 1;
  const c = lines.map(l => {
    const ws = [...l].sort((a, b) => a.x0 - b.x0).filter(w => w.y1 <= top + body);
    const ok = ws.map(w => w.c >= 55 && letters(w.t) >= 3 && letters(w.t) >= w.t.length * 0.7);
    const keep = ws.filter((w, i) => ok[i] || (w.c > 45 && /^(?:z|ze|w|i|na|po|do|ala|à|la|&|\d+)$/iu.test(w.t) && (ok[i - 1] || ok[i + 1]) && i));
    while (keep.length && letters(keep.at(-1).t) < 3) keep.pop();
    const h = Math.max(0, ...keep.filter(w => letters(w.t) >= 3).map(w => w.y1 - w.y0));
    return { big: Math.max(0, ...keep.filter(w => letters(w.t) >= 3).map(size)), ws: keep.filter(w => letters(w.t) < 3 || w.y1 - w.y0 > h * 0.5), h, y0: Math.min(...keep.map(w => w.y0)), y1: Math.max(...keep.map(w => w.y1)), c: med(keep.map(w => w.c)) };
  }).filter(l => l.ws.length && !l.ws.some(w => /^(?:porc[ji]|czas|trudno|składnik|przepis$|liczba|średni|łatw)/iu.test(w.t))).sort((a, b) => a.y0 - b.y0);
  if (!c.length) return { text: '', score: 0, sure: false };
  const best = c.reduce((a, b) => b.h * Math.min(b.c, 85) > a.h * Math.min(a.c, 85) ? b : a), i = c.indexOf(best), take = [best];
  for (const d of [-1, 1]) for (let j = i + d; c[j] && take.length < 3; j += d) { const n = d < 0 ? take[0] : take.at(-1), gap = d < 0 ? n.y0 - c[j].y1 : c[j].y0 - n.y1; if (c[j].big < best.big * 0.6 || gap > best.h * 0.9) break; d < 0 ? take.unshift(c[j]) : take.push(c[j]); }
  const t = take.map(l => l.ws.map(w => exact(w.t)).join(' ')).join(' ').replace(/(?<!\p{L})(\p{L}{3,}) (?=\1\p{L})/giu, '').replace(/(\p{L}{3,}) (\p{L}{2,})(?!\p{L})/gu, (m, a, b) => a.toLowerCase().endsWith(b.toLowerCase()) ? a : m).replace(/^[^\p{L}\d]+|[^\p{L}\d!?)]+$/gu, '');
  return { text: letters(t) >= 4 ? t.slice(0, 90) : '', score: best.h * letters(t) * best.c / 100, sure: best.c > 80 && best.h > body * 1.35 && best.h < body * 3.5 && letters(t) >= 5 };
}

/** lines: [[{t, x0, y0, x1, y1, c}]] → tekst, w którym „• ” zaczyna punkt listy, a pusty wiersz oznacza większy odstęp. */
export function layout(lines) {
  lines = lines.map(l => l.filter(w => w.t.trim() && (w.c > 25 || (w.c > 3 && /^\p{L}{2,}[.,:;!?)]*$/u.test(w.t)) || /^[\d½¼¾%]/.test(w.t)) && w.y1 > w.y0)).filter(l => l.length);
  if (!lines.length) return '';
  // Przekrzywienie kartki: nachylenie wierszy, potem obrót współrzędnych
  const k = med(lines.filter(l => l.length > 3).map(l => { const a = l[0], b = l.at(-1); return ((b.y0 + b.y1) - (a.y0 + a.y1)) / 2 / ((b.x0 + b.x1 - a.x0 - a.x1) / 2 || 1); }));
  const H = med(lines.flat().filter(w => /\p{L}{3}/u.test(w.t)).map(w => w.y1 - w.y0)) || 20;
  const segs = [];
  for (const l of lines) {
    const ws = l.map(w => { const cx = (w.x0 + w.x1) / 2, cy = (w.y0 + w.y1) / 2; return { t: w.t, c: w.c, x0: w.x0 + k * cy, x1: w.x1 + k * cy, y: cy - k * cx, h: w.y1 - w.y0 }; }).sort((a, b) => a.x0 - b.x0);
    let cur = [ws[0]];
    for (const w of ws.slice(1)) { if (w.x0 - cur.at(-1).x1 > Math.max(H, w.h) * (Math.min(w.h, cur.at(-1).h) > H * 1.25 ? 1.9 : 1.3)) { segs.push(cur); cur = [w]; } else cur.push(w); }
    segs.push(cur);
  }
  const bits = ws => ws.every(w => /^[|¦:]+$/.test(w.t) || (w.c < 45 && !/\d/.test(w.t) && letters(w.t) > 0 && letters(w.t) < 4));
  const rows = [];
  for (const s of segs.filter(s => !bits(s)).map(ws => ({ ws, x0: ws[0].x0, x1: Math.max(...ws.map(w => w.x1)), y: med(ws.map(w => w.y)) })).sort((a, b) => a.y - b.y)) {
    const r = rows.at(-1);
    if (r && Math.abs(s.y - r.y) < H * 0.55 && !r.s.some(o => o.x0 < s.x1 && s.x0 < o.x1)) r.s.push(s); else rows.push({ y: s.y, s: [s] });
  }
  rows.forEach(r => {
    r.s.sort((a, b) => a.x0 - b.x0);
    // Kawałki jednego napisu z dwóch przejść sklejamy z powrotem
    for (let i = r.s.length - 1; i > 0; i--) { const a = r.s[i - 1], b = r.s[i]; if (b.x0 - a.x1 < H * 1.3) r.s.splice(i - 1, 2, { ws: [...a.ws, ...b.ws], x0: a.x0, x1: b.x1, y: a.y }); }
  });
  const out = [];
  // Pasek informacji: „Porcje | Czas | Trudność” z wartościami w następnym wierszu
  const info = /^\P{L}*(?:porcj[ei]|liczba porcji|czas(?:\s\p{L}+){0,2}|trudność|kalorie|poziom(?: trudności)?)\P{L}*$/iu, inf = [];
  for (let i = 0; i < rows.length - 1; i++) {
    const a = rows[i].s.filter(s => text(s.ws).length < 22 && info.test(text(s.ws)) && !/\d/.test(text(s.ws)));
    if (!a.length) continue;
    for (const s of a) for (const r of rows.slice(i + 1, i + 3)) {
      const v = r.s.find(o => Math.abs((o.x0 + o.x1) - (s.x0 + s.x1)) / 2 < H * 3 && r.y - rows[i].y < H * 4 && text(o.ws).length < 25);
      if (v) { inf.push(text(s.ws).replace(/^\P{L}+|\P{L}+$/gu, '') + ': ' + text(v.ws)); r.s = r.s.filter(o => o !== v); rows[i].s = rows[i].s.filter(o => o !== s); break; }
    }
  }
  if (inf.length) out.push(...inf, '');
  for (let i = rows.length - 1; i >= 0; i--) if (!rows[i].s.length) rows.splice(i, 1);
  split(rows, H, out);
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

function split(rows, H, out) {
  let i = 0, plain = [];
  const flush = () => { if (plain.length) emit(plain, H, out); plain = []; };
  while (i < rows.length) {
    const g = gutter(rows, i, H);
    if (!g) { plain.push(rows[i++]); continue; }
    const run = rows.slice(i, g.end), side = f => run.map(r => ({ y: r.y, s: r.s.filter(f) })).filter(r => r.s.length);
    const L = side(s => s.x1 <= g.x), R = side(s => s.x0 >= g.x);
    const qtyShare = p => p.filter(r => QTY.test(text(r.s.flatMap(s => s.ws)))).length / p.length;
    const words = p => p.flatMap(r => r.s.flatMap(s => s.ws.map(w => w.t)));
    const tiny = words(L).every(t => t.length <= 3 && !/^\p{Ll}{3}$/u.test(t)) || L.every(r => r.s.every(s => text(s.ws).length <= 3));
    const both = run.filter(r => r.s.some(s => s.x1 <= g.x) && r.s.some(s => s.x0 >= g.x)).length;
    const ql = qtyShare(L), qr = qtyShare(R);
    if (tiny) { plain.push(rows[i++]); continue; }                       // numery kroków albo kropki listy, nie kolumna
    if (Math.max(ql, qr) >= 0.6 && both >= Math.min(L.length, R.length) * 0.7) { // tabela: ilość obok nazwy
      flush();
      const flip = qr > ql;
      for (const r of run) { const a = text(r.s.filter(s => s.x1 <= g.x).flatMap(s => s.ws)), b = text(r.s.filter(s => s.x0 >= g.x).flatMap(s => s.ws)); out.push('• ' + (flip && QTY.test(b) && !/^(?:do smaku|opcj)/i.test(b) ? `${b} ${a}` : `${a} ${b}`).trim()); }
      out.push('');
    } else { flush(); split(L, H, out); out.push(''); split(R, H, out); out.push(''); }
    i = g.end;
  }
  flush();
}

/** Najdłuższy ciąg wierszy od i z pionową przerwą w tym samym miejscu. */
function gutter(rows, i, H) {
  if (rows[i].s.length < 2 && !(rows[i + 1]?.s.length > 1) && !(rows[i + 2]?.s.length > 1)) return null;
  const min = Math.min(...rows.map(r => r.s[0].x0)), max = Math.max(...rows.map(r => r.s.at(-1).x1));
  let free = [[min, max]], best = null;
  const ds = rows.slice(1).map((r, n) => r.y - rows[n].y).filter(d => d > H * 0.9).sort((a, b) => a - b), pitch = ds[Math.floor(ds.length * 0.3)] || H * 1.6;
  for (let j = i; j < rows.length; j++) {
    const gaps = []; let x = -1e9;
    for (const s of rows[j].s) { gaps.push([x, s.x0]); x = s.x1; }
    gaps.push([x, 1e9]);
    free = free.flatMap(([a, b]) => gaps.map(([c, d]) => [Math.max(a, c), Math.min(b, d)])).filter(([a, b]) => b - a > H * 0.9);
    if (!free.length) break;
    // Nagłówek sekcji stojący sam w swoim pasie zaczyna nowy układ
    if (j - i >= 2 && rows[j].s.length === 1 && isHeading(text(rows[j].s[0].ws)) && rows[j].y - rows[j - 1].y > pitch * 1.15 && (!rows[j + 1] || rows[j + 1].y - rows[j].y > pitch * 1.15)) break;
    // Nowy pas strony: po obu stronach naraz duży odstęp i krótki nagłówek („Wersja 1 | Wersja 2”)
    if (j - i >= 5 && rows[j].s.length === 2 && rows[j].s.every(s => { const t = text(s.ws), up = rows.slice(i, j).findLast(r => r.s.some(o => o.x0 < s.x1 + H * 4 && s.x0 - H * 4 < o.x1)); return t.length < 45 && /^\P{L}*\p{Lu}/u.test(t) && !/^\d+\s?[.)]/.test(t) && !/[.,]$/.test(t) && (!up || rows[j].y - up.y > pitch * 1.9); })) break;
    for (const [a, b] of free) {
      const x = (a + b) / 2, run = rows.slice(i, j + 1);
      const l = run.filter(r => r.s.some(s => s.x1 <= x)).length, r = run.filter(q => q.s.some(s => s.x0 >= x)).length, last = rows[j].s;
      // Ciąg kończy się na wierszu, po którym obie strony coś miały; samotny nagłówek z jednej strony zostaje na potem.
      if (l >= 2 && r >= 2 && l + r >= 5) { const w = Math.min(l, r) * 1000 + (j - i); if (!best || w > best.w || (w >= best.w - 1000 && last.length > 1)) best = { x, end: j + 1, w }; }
    }
  }
  if (!best) return null;
  // Na końcu odcinamy wiersze-nagłówki stojące tylko po lewej, gdy po prawej nic już nie ma
  const rightLast = rows.slice(i, best.end).findLastIndex(r => r.s.some(s => s.x0 >= best.x)) + i;
  for (let j = rightLast + 1; j < best.end; j++) if (isHeading(text(rows[j].s.flatMap(s => s.ws)))) { best.end = j; break; }
  return best.end > i ? best : null;
}
export const isHeading = s => /^\P{L}*(?:\p{L}{1,2}\s+)?(?:składnik|sposób|przygotowanie|wykonanie|instrukcj|wskazówk|porad|notatk|uwagi|wartości|krok po kroku|jak (?:zrobić|przygotować))/iu.test(s) && s.length < 60;

function emit(rows, H, out) {
  const ls = rows.map(r => ({ y: r.y, ws: r.s.flatMap(s => s.ws) }));
  // Kropki, kratki i ikonki listy: krótki znak przed wspólną lewą krawędzią tekstu
  const near = (a, b) => (Math.max(a.y0, b.y0) - Math.min(a.y1, b.y1) < H * 2.6 && Math.abs(a.x0 - b.x0) < H * 0.8) || Math.abs(a - b) < H * 0.45;
  const second = ls.filter(l => l.ws.length > 1).map(l => l.ws[1].x0);
  const edge = x => ls.filter(l => l.ws[0] && near(l.ws[0].x0, x)).length + second.filter(s => near(s, x)).length;
  const digitAt = x => ls.filter(l => l.ws[0] && near(l.ws[0].x0, x) && NUMS.test(l.ws[0].t)).length;
  for (const l of ls) {
    const [a, b] = l.ws;
    const m = a.t.match(/^[([{©]?(\d{1,2})[)\]}.:]$/);
    if (/^[^\p{L}\d½¼¾⅓⅔%'’„"(]+$/u.test(a.t)) { l.ws.shift(); l.mark = '• '; }
    else if (m && b) { l.ws.shift(); l.mark = m[1] + '. '; }
    else if (b && /^[lI|]$/.test(a.t) && digitAt(a.x0) >= 1) a.t = '1';
    else if (b && a.t.length <= 2 && !NUMS.test(a.t) && !/^['%V]/.test(a.t) && !/^(?:na|do|to|po|ze|we|za|od|ok)$/i.test(a.t) && b.x0 - a.x0 > H * (/^[eo©®]$/.test(a.t) ? 0.5 : 0.8) && edge(b.x0) >= Math.max(3, ls.length * 0.45)) { l.ws.shift(); l.mark = '• '; }
  }
  const full = ls.filter(l => l.ws.length), pitch = full.slice(1).map((l, i) => l.y - full[i].y).filter(d => d > H * 0.6).sort((a, b) => a - b), p = pitch[Math.floor(pitch.length * 0.2)] || H * 1.6;
  full.forEach((l, i) => { if (i && l.y - full[i - 1].y > p * 1.18 + H * 0.08) out.push(''); out.push((l.mark || '') + text(l.ws)); });
}

/** Drobny druk albo dużo niepewnych słów: warto czytać z bliska. Przy dużych literach zbliżenie tylko dodaje śmieci. */
export function smallPrint(lines) { const w = lines.flat().filter(x => letters(x.t) > 2); return med(w.map(x => x.y1 - x.y0)) < 31 || w.filter(x => x.c < 75).length > w.length * 0.06; }
/** Zwarte bloki tekstu na stronie, do ponownego odczytu z bliska: [{x0, y0, x1, y1, h}], h to wysokość liter. */
export function textBlocks(lines, W) {
  const ok = w => w.c > 50 && (letters(w.t) > 1 || /\d/.test(w.t)), H = med(lines.flat().filter(w => w.c > 60 && letters(w.t) > 2).map(w => w.y1 - w.y0)) || 20, segs = [];
  for (const l of lines) { let cur = null; for (const w of [...l].sort((a, b) => a.x0 - b.x0)) { const h = w.y1 - w.y0; if (h > H * (w.c > 80 && letters(w.t) > 3 ? 2.3 : 1.9) || w.c < 20 || !/[\p{L}\d]/u.test(w.t)) continue; if (cur && w.x0 - cur.x1 < H * 1.6) Object.assign(cur, { x1: Math.max(cur.x1, w.x1), y0: Math.min(cur.y0, w.y0), y1: Math.max(cur.y1, w.y1), hs: [...cur.hs, h], ok: cur.ok || ok(w) }); else segs.push(cur = { x0: w.x0, y0: w.y0, x1: w.x1, y1: w.y1, hs: [h], ok: ok(w) }); } }
  let out = segs.filter(s => s.ok).sort((a, b) => a.y0 - b.y0);
  const near = (a, b) => Math.max(a.y0, b.y0) - Math.min(a.y1, b.y1) < H * 1.1 && Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > 0 && (Math.abs(a.x0 - b.x0) < H * 5 || Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > 0);
  for (let go = true; go;) { go = false; for (let i = 0; i < out.length; i++) for (let j = out.length - 1; j > i; j--) if (near(out[i], out[j])) { const a = out[i], b = out[j]; out[i] = { x0: Math.min(a.x0, b.x0), x1: Math.max(a.x1, b.x1), y0: Math.min(a.y0, b.y0), y1: Math.max(a.y1, b.y1), hs: [...a.hs, ...b.hs] }; out.splice(j, 1); go = true; } }
  out = out.filter(b => b.x1 - b.x0 > H * 2).map(b => ({ ...b, h: med(b.hs), hs: 0 }));
  // Zapas po bokach na ucięte słowa i numery, ale nie na sąsiednią kolumnę
  return out.map(b => { const by = out.filter(o => o !== b && o.y0 < b.y1 && o.y1 > b.y0), l = Math.max(0, ...by.filter(o => o.x1 <= b.x0).map(o => o.x1 + b.h * 0.4)), r = Math.min(W, ...by.filter(o => o.x0 >= b.x1).map(o => o.x0 - b.h * 0.6)); return { x0: Math.min(b.x0, Math.max(l, b.x0 - b.h * 3.5)), x1: Math.max(b.x1, Math.min(r, b.x1 + b.h * 4)), y0: b.y0 - b.h * 0.7, y1: b.y1 + b.h * 0.7, h: b.h, in0: b.x0, in1: b.x1 }; });
}
/** Zastępuje tekst bloków odczytem z bliska; o każdym słowie decyduje głosowanie. close: [{b, reads: [wiersze, …]}]. */
export function refine(all, close) {
  const over = (a, b) => Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0), same = (a, b) => Math.abs((a.y0 + a.y1) - (b.y0 + b.y1)) / 2 < Math.max(a.y1 - a.y0, b.y1 - b.y0) * 0.5 && Math.max(Math.abs(a.x0 - b.x0), Math.abs(a.x1 - b.x1)) < 0.4 * Math.max(a.y1 - a.y0, b.y1 - b.y0);
  const key = t => t.toLowerCase().replace(/^[^\p{L}\d½¼¾%(]+/u, ''), w8 = l => l.reduce((n, w) => n + Math.max(0, w.c - 35) * Math.max(1, letters(w.t)), 0), mid = l => med(l.map(w => (w.y0 + w.y1) / 2));
  let out = all;
  for (const { b, reads } of close) {
    const tidy = reads.map(ls => ls.map(l => l.filter((w, i) => (/[\p{L}\d½¼¾%–—-]/u.test(w.t) || !i) && ((w.x1 > b.in0 - b.h * 0.3 && w.x0 < b.in1 + b.h * 0.2) || (w.c >= 60 && letters(w.t) > 1) || (w.x0 < b.in0 && /^(?:\d{1,3}|\d{1,2}[.)]|[•*«»+·-]{1,2})$/.test(w.t))))).filter(l => l.some(w => w.c >= 50 && (letters(w.t) > 2 || /\d/.test(w.t)))));
    const old = [];
    for (const l of out) { let cur = null; for (const w of [...l].sort((a, b) => a.x0 - b.x0)) { if (cur && w.x0 - cur.at(-1).x1 < b.h * 1.6) cur.push(w); else old.push(cur = [w]); } }
    tidy.push(old.filter(l => { const y = mid(l); return y > b.y0 + b.h * 0.7 && y < b.y1 - b.h * 0.7 && over({ x0: l[0].x0, x1: l.at(-1).x1 }, { x0: b.in0, x1: b.in1 }) > 0; }));
    const lines = [];
    // Ten sam wiersz w kilku odczytach: wygrywa pełniejszy i pewniejszy
    tidy.forEach((ls, n) => { for (const l of ls) { const y = mid(l), i = lines.findIndex(o => Math.abs(mid(o) - y) < b.h * 0.5 && over({ x0: o[0].x0, x1: o.at(-1).x1 }, { x0: l[0].x0, x1: l.at(-1).x1 }) > 0); if (i < 0) lines.push(l); else if (w8(l) > w8(lines[i]) * (n < reads.length ? 1.02 : 1.15)) lines[i] = l; } });
    if (!lines.length) continue;
    const inside = w => { const cx = (w.x0 + w.x1) / 2, cy = (w.y0 + w.y1) / 2; return cx > b.in0 && cx < b.in1 && cy > b.y0 + b.h * 0.7 && cy < b.y1 - b.h * 0.7; };
    const voted = lines.map(l => l.map(w => {
      const c = [w, ...tidy.flat(2).filter(o => o !== w && same(o, w))]; if (c.length < 2) return w;
      const n = {}; for (const o of c) n[key(o.t)] = (n[key(o.t)] || 0) + Math.max(o.c, 12);
      const k = Object.entries(n).sort((x, y) => y[1] - x[1])[0][0], v = c.filter(o => key(o.t) === k).sort((x, y) => y.c - x.c)[0];
      return { ...w, t: v.t, c: Math.max(v.c, w.c, c.filter(o => key(o.t) === k).length > 1 && /[\p{L}\d]/u.test(k) ? 60 : 0) }; // zgodne odczyty potwierdzają słowo
    }));
    // Ze starego odczytu zostaje tylko to, czego z bliska nie widać
    const flat = voted.flat(), hit = (p, q) => over(p, q) > 0.25 * Math.min(p.x1 - p.x0, q.x1 - q.x0) && Math.min(p.y1, q.y1) - Math.max(p.y0, q.y0) > 0.3 * Math.min(p.y1 - p.y0, q.y1 - q.y0);
    out = out.map(l => l.filter(w => !flat.some(f => hit(f, w)) && (!inside(w) || (w.c > 75 && letters(w.t) > 3)))).filter(l => l.length).concat(voted);
  }
  return out;
}

/** Szuka na stronie fotografii potrawy. d: RGBA małej kopii, text: prostokąty słów w tej skali → [x0, y0, x1, y1] albo null. */
export function findPhoto(d, w, h, text) {
  const B = 6, W = Math.floor(w / B), H = Math.floor(h / B), on = new Uint8Array(W * H), col = new Float32Array(W * H);
  for (let cy = 0; cy < H; cy++) for (let cx = 0; cx < W; cx++) {
    let s = 0, s2 = 0, sat = 0, edge = 0;
    for (let y = cy * B; y < cy * B + B; y++) for (let x = cx * B; x < cx * B + B; x++) {
      const i = (y * w + x) * 4, r = d[i], g = d[i + 1], b = d[i + 2], v = (r * 3 + g * 6 + b) / 10; s += v; s2 += v * v; sat += Math.max(r, g, b) - Math.min(r, g, b);
      if (x + 1 < w) edge += Math.abs(v - (d[i + 4] * 3 + d[i + 5] * 6 + d[i + 6]) / 10);
    }
    const n = B * B, m = s / n, sd = Math.sqrt(Math.max(0, s2 / n - m * m)); sat /= n; edge /= n;
    col[cy * W + cx] = sat; on[cy * W + cx] = sat > 38 && m > 28 && m < 225 && sd > 3.5 && edge > 1.2 ? 1 : 0;
  }
  // Wygładzenie: komórka należy do zdjęcia, gdy otacza ją większość podobnych
  const soft = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let n = 0, t = 0; for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { const X = x + b, Y = y + a; if (X >= 0 && Y >= 0 && X < W && Y < H) { t++; n += on[Y * W + X]; } } soft[y * W + x] = n / t > 0.55 ? 1 : 0; }
  for (const r of text) for (let y = Math.max(0, Math.floor(r.y0 / B)); y <= Math.min(H - 1, Math.floor(r.y1 / B)); y++) for (let x = Math.max(0, Math.floor(r.x0 / B)); x <= Math.min(W - 1, Math.floor(r.x1 / B)); x++) soft[y * W + x] = 0;
  // Największy prostokąt w masce, z premią za soczysty kolor i zwykłe proporcje
  const up = new Int32Array(W); let best = null, top = 0;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) up[x] = soft[y * W + x] ? up[x] + 1 : 0;
    for (let x = 0; x < W; x++) { let low = 1e9; for (let e = x; e < W && up[e]; e++) { low = Math.min(low, up[e]); const bw = e - x + 1, ratio = bw / low; const sc = bw * low * (ratio < 0.6 || ratio > 2.6 ? 0.5 : 1); if (sc > top) { top = sc; best = [x, y - low + 1, e + 1, y + 1]; } } }
  }
  if (!best || (best[2] - best[0]) * B < w * 0.17 || (best[3] - best[1]) * B < w * 0.1) return null;
  const vals = []; for (let y = best[1]; y < best[3]; y++) for (let x = best[0]; x < best[2]; x++) vals.push(col[y * W + x]);
  return med(vals) > 45 ? best.map(v => v * B) : null;
}
