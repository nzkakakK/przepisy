/* Układ strony: ze słów z pozycjami (OCR) odtwarza kolejność czytania – kolumny, tabele, listy, odstępy. Bez DOM. */
const med = a => a.length ? [...a].sort((x, y) => x - y)[a.length >> 1] : 0;
const NUMS = /^[\d½¼¾⅓⅔⅛][\d.,/½¼¾⅓⅔⅛–-]*$/;
const QTY = /^(?:ok\.?\s*)?(?:[\d½¼¾⅓⅔⅛%][\d\s.,/½¼¾⅓⅔⅛%–-]*\s*\p{L}{0,12}\.?|[ZV]a?\s\p{L}{3,12}|do smaku|szczypta|garść|pęczek|opcjonalnie)$/iu;
const text = ws => ws.map(w => w.t).join(' ');

/** lines: [[{t, x0, y0, x1, y1, c}]] → tekst, w którym „• ” zaczyna punkt listy, a pusty wiersz oznacza większy odstęp. */
export function layout(lines) {
  lines = lines.map(l => l.filter(w => w.t.trim() && (w.c > 25 || (w.c > 3 && /^\p{L}{2,}[.,:;!]?$/u.test(w.t)) || /^[\d½¼¾%]/.test(w.t)) && w.y1 > w.y0)).filter(l => l.length);
  if (!lines.length) return '';
  // Przekrzywienie kartki: nachylenie wierszy, potem obrót współrzędnych
  const k = med(lines.filter(l => l.length > 3).map(l => { const a = l[0], b = l.at(-1); return ((b.y0 + b.y1) - (a.y0 + a.y1)) / 2 / ((b.x0 + b.x1 - a.x0 - a.x1) / 2 || 1); }));
  const H = med(lines.flat().filter(w => /\p{L}{3}/u.test(w.t)).map(w => w.y1 - w.y0)) || 20;
  const segs = [];
  for (const l of lines) {
    const ws = l.map(w => { const cx = (w.x0 + w.x1) / 2, cy = (w.y0 + w.y1) / 2; return { t: w.t, x0: w.x0 + k * cy, x1: w.x1 + k * cy, y: cy - k * cx, h: w.y1 - w.y0 }; }).sort((a, b) => a.x0 - b.x0);
    let cur = [ws[0]];
    for (const w of ws.slice(1)) { if (w.x0 - cur.at(-1).x1 > Math.max(H, w.h) * 1.3) { segs.push(cur); cur = [w]; } else cur.push(w); }
    segs.push(cur);
  }
  const rows = [];
  for (const s of segs.map(ws => ({ ws, x0: ws[0].x0, x1: Math.max(...ws.map(w => w.x1)), y: med(ws.map(w => w.y)) })).sort((a, b) => a.y - b.y)) {
    const r = rows.at(-1);
    if (r && Math.abs(s.y - r.y) < H * 0.55 && !r.s.some(o => o.x0 < s.x1 && s.x0 < o.x1)) r.s.push(s); else rows.push({ y: s.y, s: [s] });
  }
  rows.forEach(r => r.s.sort((a, b) => a.x0 - b.x0));
  const out = [];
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
  for (let j = i; j < rows.length; j++) {
    const gaps = []; let x = -1e9;
    for (const s of rows[j].s) { gaps.push([x, s.x0]); x = s.x1; }
    gaps.push([x, 1e9]);
    free = free.flatMap(([a, b]) => gaps.map(([c, d]) => [Math.max(a, c), Math.min(b, d)])).filter(([a, b]) => b - a > H * 0.9);
    if (!free.length) break;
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
  const near = (a, b) => Math.abs(a - b) < H * 0.45;
  const second = ls.filter(l => l.ws.length > 1).map(l => l.ws[1].x0);
  const edge = x => ls.filter(l => near(l.ws[0].x0, x)).length + second.filter(s => near(s, x)).length;
  const digitAt = x => ls.filter(l => near(l.ws[0].x0, x) && NUMS.test(l.ws[0].t)).length;
  for (const l of ls) {
    const [a, b] = l.ws;
    const m = a.t.match(/^[([{©]?(\d{1,2})[)\]}.:]$/);
    if (/^[^\p{L}\d½¼¾⅓⅔%'’„"(]+$/u.test(a.t)) { l.ws.shift(); l.mark = '• '; }
    else if (m && b) { l.ws.shift(); l.mark = m[1] + '. '; }
    else if (b && /^[lI|]$/.test(a.t) && digitAt(a.x0) >= 1) a.t = '1';
    else if (b && a.t.length <= 2 && !NUMS.test(a.t) && !/^['%V]/.test(a.t) && b.x0 - a.x0 > H * (/^[eo©®]$/.test(a.t) ? 0.5 : 0.8) && edge(b.x0) >= Math.max(3, ls.length * 0.45)) { l.ws.shift(); l.mark = '• '; }
  }
  const full = ls.filter(l => l.ws.length), pitch = full.slice(1).map((l, i) => l.y - full[i].y).filter(d => d > H * 0.6).sort((a, b) => a - b), p = pitch[Math.floor(pitch.length * 0.2)] || H * 1.6;
  full.forEach((l, i) => { if (i && l.y - full[i - 1].y > p * 1.18 + H * 0.08) out.push(''); out.push((l.mark || '') + text(l.ws)); });
}
