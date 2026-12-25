/* Skład książki do druku: prawdziwy, wektorowy PDF z osadzonymi polskimi krojami. */
import { parseIngredient, amount, portions, minutes, tidy, stepHead } from './parse.js';
import { loadImage } from './read.js';
import { motif, foodUri, HEX } from './food.js';

const INK = [23, 56, 44], RIM = [214, 55, 23], SOFT = [84, 105, 95], LINE = [214, 225, 208];
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const pdfText = s => tidy(s).replace(/(\d)?⅓/g, (m, d) => (d ? d + ' ' : '') + '1/3').replace(/(\d)?⅔/g, (m, d) => (d ? d + ' ' : '') + '2/3').replace(/⅙/g, '1/6')
  .replace(/[\u202f\u2009]/g, '\u00a0').replace(/→/g, '->').replace(/[^\u0020-\u017f\u2013\u2014\u2018-\u201e\u2022\u2026\u20ac\u215b-\u215e]/g, '');

let fonts;
async function b64(file) {
  const u = new Uint8Array(await (await fetch(new URL('fonts/' + file, import.meta.url))).arrayBuffer());
  let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192));
  return btoa(s);
}
/** Przycina zdjęcie do proporcji ramki, z rogami na biało (JPEG nie ma przezroczystości). */
async function cover(src, w, h, r) {
  const img = await loadImage(src), px = 150 / 25.4 * 1.35, W = Math.round(w * px), H = Math.round(h * px);
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d'), k = Math.max(W / img.naturalWidth, H / img.naturalHeight);
  x.fillStyle = '#fff'; x.fillRect(0, 0, W, H);
  x.beginPath(); x.roundRect(0, 0, W, H, r * px); x.clip();
  x.drawImage(img, (W - img.naturalWidth * k) / 2, (H - img.naturalHeight * k) / 2, img.naturalWidth * k, img.naturalHeight * k);
  return c.toDataURL('image/jpeg', 0.86);
}

/** Ilustracja jako PNG na podanym tle. */
const pngs = {};
async function sticker(k, turn) {
  const id = k + turn; if (pngs[id]) return pngs[id];
  const img = await loadImage(foodUri(k, 420)), c = document.createElement('canvas'); c.width = c.height = 480;
  const x = c.getContext('2d'); x.translate(240, 240); x.rotate(-turn * Math.PI / 180); x.drawImage(img, -210, -210, 420, 420);
  return pngs[id] = c.toDataURL('image/png');
}

/** list: [{recipe, factor, servings}]; opt: {title, format: 'a4'|'a5', book} → Blob */
export async function makePdf(list, { title = 'Książka kucharska', format = 'a4', book = false } = {}, progress = () => {}) {
  const [{ jsPDF }, f] = await Promise.all([import('./vendor/jspdf.js'),
    fonts ||= Promise.all(['bricolage.ttf', 'figtree-400.ttf', 'figtree-700.ttf'].map(b64)).catch(e => { fonts = null; throw e; })]);
  const doc = new jsPDF({ unit: 'mm', format, compress: true });
  [['Head', 'normal'], ['Text', 'normal'], ['Text', 'bold']].forEach(([n, s], i) => { doc.addFileToVFS(`f${i}.ttf`, f[i]); doc.addFont(`f${i}.ttf`, n, s); });
  doc.setProperties({ title });
  const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(), k = format === 'a5' ? 0.8 : 1;
  const M = 18 * k, bottom = H - 20 * k;
  const PT = 0.3528;
  const font = (n, s, size, col = INK) => { doc.setFont(n, s); doc.setFontSize(size * k); doc.setTextColor(...col); };
  const wrap = (t, w) => doc.splitTextToSize(pdfText(t), w);
  const put = (t, x, y, o) => doc.text(typeof t === 'string' ? pdfText(t) : t, x, y, o);

  const put1 = async (kind, x, y, size, turn = 0) => doc.addImage(await sticker(kind, turn), 'PNG', x, y, size, size, kind + turn, 'FAST');
  if (book) {
    // Okładka: kolorowa plama, tytuł i ilustracje; rogi strony zostają białe, więc drukuje się na każdej drukarce
    const m = 9 * k, cw = W - 2 * m;
    doc.setFillColor(...rgb(HEX.yolk)); doc.roundedRect(m, m, cw, H - 2 * m, 10 * k, 10 * k, 'F');
    font('Head', 'normal', 50);
    let y = m + 34 * k; for (const l of wrap(title, cw - 28 * k)) { put(l, m + 13 * k, y); y += 50 * k * PT * 1.02; }
    font('Text', 'normal', 15);
    const n = list.length, d = n % 10, h = n % 100;
    put(`${n} ${n === 1 ? 'przepis' : d >= 2 && d <= 4 && !(h >= 12 && h <= 14) ? 'przepisy' : 'przepisów'}`, m + 13.5 * k, y);
    // Najpierw motywy z tej książki, potem stałe
    const kinds = [...new Set([...list.map(x => motif(x.recipe).k), 'pizza', 'burger', 'avocado', 'fries', 'pasta', 'tomato', 'cake', 'broccoli', 'drink'])].slice(0, 9);
    const size = 44 * k, top = H - m - 3 * size - 26 * k;
    for (const [i, kind] of kinds.entries()) await put1(kind, m + 12 * k + (i % 3) * ((cw - 24 * k - size) / 2), top + Math.floor(i / 3) * (size + 7 * k) + (i % 3 === 1 ? 4 * k : 0), size, [6, -5, 7][i % 3]);
  }
  // Spis treści: miejsce rezerwowane przed przepisami, numery stron wpisywane na końcu
  const rowH = 8.4 * k, tocTop = M + 24 * k, perPage = Math.floor((bottom - tocTop) / rowH), tocPages = book ? Math.ceil(list.length / perPage) : 0;
  for (let i = 0; i < tocPages; i++) doc.addPage();
  const starts = [], owner = {};

  for (const [n, { recipe: r, factor = 1, servings }] of list.entries()) {
    progress(`Składam ${n + 1} z ${list.length}`);
    if (n || book) doc.addPage();
    const startPage = doc.getNumberOfPages(); starts.push(startPage);
    let y = M + 4 * k;
    if (r.photo) {
      const h = 74 * k;
      try { doc.addImage(await cover(r.photo, W - 2 * M, h, 4 * k), 'JPEG', M, M - 4 * k, W - 2 * M, h); y = M - 4 * k + h + 15 * k; } catch { /* bez zdjęcia */ }
    }
    // Bez zdjęcia: ilustracja na kolorowym kole przy tytule
    const m = motif(r), bare = y < M + 10 * k, tw = W - 2 * M - (bare ? 46 * k : 0);
    if (bare) { doc.setFillColor(...rgb(HEX[m.color])); doc.circle(W - M - 19 * k, M + 13 * k, 19 * k, 'F'); await put1(m.k, W - M - 33 * k, M - 1 * k, 28 * k, 5); y += 5 * k; }
    font('Head', 'normal', 30);
    for (const l of wrap(r.title, tw)) { put(l, M, y); y += 30 * k * PT * 1.06; }
    const meta = [r.category, servings ? portions(servings) : factor !== 1 ? `× ${String(factor).replace('.', ',')}` : null, r.minutes ? minutes(r.minutes) : null].filter(Boolean).join('   •   ');
    font('Text', 'normal', 10.5, SOFT); put(meta, M, y - 1.5 * k); y += 5 * k; if (bare) y = Math.max(y, M + 37 * k);
    y += 5 * k;

    // Dwie niezależne kolumny; każda sama przechodzi na następną stronę
    const colW = 56 * k, gap = 10 * k, x2 = M + colW + gap, w2 = W - M - x2, top2 = M + 6 * k;
    const column = () => { let p = startPage, cy = y; return {
      room(h) { doc.setPage(p); if (cy + h > bottom) { p++; if (p > doc.getNumberOfPages()) doc.addPage(); doc.setPage(p); cy = top2; } return cy; },
      down(h) { cy += h; } }; };
    const L = column();
    font('Head', 'normal', 16); put('Składniki', M, L.room(5)); L.down(7 * k);
    for (const line of r.ing) {
      const p = parseIngredient(line);
      if (p.head) { L.down(2 * k); const at = L.room(12 * k); font('Text', 'bold', 11); put(p.head, M, at); L.down(6 * k); continue; }
      // Ilość pogrubiona, nazwa płynie dalej w tym samym wierszu
      const q = pdfText(amount(p, factor)), lh = 5.1 * k;
      font('Text', 'bold', 11); const qw = q ? doc.getTextWidth(q) + 1.8 * k : 0;
      font('Text', 'normal', 11);
      const words = pdfText(p.name).split(' '), t = ['']; let room = colW - qw;
      for (const w of words) {
        const next = t.at(-1) ? t.at(-1) + ' ' + w : w;
        if (doc.getTextWidth(next) <= room || (!t.at(-1) && t.length > 1)) t[t.length - 1] = next; else { t.push(w); room = colW; }
      }
      const h = t.length * lh;
      let at = L.room(h);
      if (q) { font('Text', 'bold', 11); put(q, M, at); }
      font('Text', 'normal', 11);
      t.forEach((l, i) => { if (l) doc.text(l, M + (i ? 0 : qw), at); at += lh; });
      doc.setDrawColor(...LINE); doc.setLineWidth(0.2); doc.line(M, at - lh + 2 * k, M + colW, at - lh + 2 * k);
      L.down(h + 2.4 * k);
    }
    const R = column();
    font('Head', 'normal', 16); put('Przygotowanie', x2, R.room(5)); R.down(8 * k);
    const lh = 6 * k;
    let i = -1, first = true;
    for (const s of r.steps) {
      const stage = stepHead(s);
      if (stage) { if (!first) R.down(2 * k); font('Text', 'bold', 12.5); const t = wrap(stage, w2); R.room((t.length + 2) * lh); for (const l of t) { put(l, x2, R.room(lh)); R.down(lh); } R.down(1.5 * k); first = false; continue; }
      i++; first = false;
      font('Text', 'normal', 12); const t = wrap(s, w2 - 11 * k);
      const at = R.room(Math.min(t.length, 3) * lh);
      doc.setFillColor(...rgb(HEX[['yolk', 'pink', 'lime', 'sky', 'tomato'][i % 5]])); doc.circle(x2 + 3.6 * k, at - 1.4 * k, 3.7 * k, 'F');
      font('Head', 'normal', 11.5); put(String(i + 1), x2 + 3.6 * k, at + 0.05 * k, { align: 'center' });
      font('Text', 'normal', 12);
      for (const l of t) { put(l, x2 + 11 * k, R.room(lh)); R.down(lh); }
      R.down(4 * k);
    }
    if (r.notes) {
      font('Text', 'normal', 10, SOFT); const t = r.notes.split('\n').filter(l => l.trim()).flatMap(l => wrap(l, w2 - 11 * k));
      R.down(1 * k); R.room(Math.min(t.length + 1, 4) * 5 * k);
      font('Text', 'bold', 10, SOFT); put('Notatki', x2 + 11 * k, R.room(5 * k)); R.down(5 * k); font('Text', 'normal', 10, SOFT);
      for (const l of t) { put(l, x2 + 11 * k, R.room(5 * k)); R.down(5 * k); }
    }
    for (let p = startPage; p <= doc.getNumberOfPages(); p++) owner[p] = r.title;
    doc.setPage(doc.getNumberOfPages());
  }

  for (let i = 0; i < tocPages; i++) {
    doc.setPage(2 + i);
    font('Head', 'normal', 30); put('Spis treści', M, M + 8 * k);
    list.slice(i * perPage, (i + 1) * perPage).forEach(({ recipe }, j) => {
      const at = tocTop + j * rowH, page = starts[i * perPage + j];
      font('Text', 'normal', 11.5); const name = wrap(recipe.title, W - 2 * M - 16 * k)[0];
      put(name, M, at); font('Text', 'bold', 11.5, RIM); put(String(page), W - M, at, { align: 'right' });
      doc.setDrawColor(...LINE); doc.setLineWidth(0.2); doc.line(M, at + 2.6 * k, W - M, at + 2.6 * k);
      doc.link(M, at - 5 * k, W - 2 * M, rowH, { pageNumber: page });
    });
  }
  const total = doc.getNumberOfPages();
  for (const [p, t] of Object.entries(owner)) {
    if (total === 1) break;
    doc.setPage(+p); font('Text', 'normal', 9, SOFT);
    put(wrap(t, W - 2 * M - 20)[0], M, H - 10 * k); put(p, W - M, H - 10 * k, { align: 'right' });
  }
  return doc.output('blob');
}
