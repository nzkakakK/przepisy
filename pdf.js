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
  const M = 18 * k, m1 = 13 * k, bottom = H - 20 * k;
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

  /* ---------- Jeden przepis ----------
     Nagłówek, składniki w ramce w kilku kolumnach, pod nimi kroki w dwóch. Najpierw próbny skład,
     od największego pisma: wygrywa pierwszy mieszczący się na jednej kartce, potem na dwóch. */
  const GAP = 7 * k, full = W - 2 * m1, low = H - 15 * k;

  /** Dzieli elementy na kolumny o wysokości h. Element z glue trzyma się następnego. */
  function fill(items, cols, h) {
    const out = [[]]; let y = 0, i = 0;
    while (i < items.length) {
      let j = i; while (items[j].glue && j < items.length - 1) j++;
      const run = items.slice(i, j + 1), first = out.at(-1).length ? run[0].before : 0;
      const need = run.reduce((n, it, x) => n + it.h + (x ? it.before : first), 0);
      if (y + need > h + 0.01 && out.at(-1).length) { if (out.length === cols) break; out.push([]); y = 0; continue; }
      if (need > h + 0.01) return null;
      run.forEach((it, x) => { y += x ? it.before : first; out.at(-1).push([it, y]); y += it.h; });
      i = j + 1;
    }
    return { cols: out, used: i, h: Math.max(...out.map(c => c.length ? c.at(-1)[1] + c.at(-1)[0].h : 0)) };
  }
  /** Najniższe kolumny, w których mieści się wszystko; null, gdy nie wystarcza miejsca. */
  function balance(items, cols, max) {
    const total = items.reduce((n, it) => n + it.h + it.before, 0);
    for (let h = Math.min(total / cols * 0.8, max); ; h = Math.min(h + 0.8 * k, max)) {
      const f = fill(items, cols, h); if (f?.used === items.length) return f;
      if (h >= max) return null;
    }
  }

  function layout(r, factor, servings, z, photoH) {
    const ops = [], add = (p, f) => ops.push([p, f]);
    let page = 0, y = m1;

    // Nagłówek: tytuł po lewej, zdjęcie lub ilustracja po prawej
    const m = motif(r), ph = r.photo ? photoH * k : 25 * k, pw = r.photo ? ph * 1.45 : ph, tw = full - pw - 8 * k;
    let ts = 27; font('Head', 'normal', ts); let title = wrap(r.title, tw);
    while (title.length > (r.photo ? 3 : 2) && ts > 17) { ts -= 2; font('Head', 'normal', ts); title = wrap(r.title, tw); }
    const tl = ts * k * PT * 1.08, meta = [r.category, servings ? portions(servings) : factor !== 1 ? `× ${String(factor).replace('.', ',')}` : null, r.minutes ? minutes(r.minutes) : null].filter(Boolean).join('   •   ');
    const hh = title.length * tl + 6 * k, top = y + Math.max(0, (ph - hh) / 2);
    add(0, async () => {
      if (r.photo) { try { doc.addImage(await cover(r.photo, pw, ph, 3.5 * k), 'JPEG', W - m1 - pw, m1, pw, ph); } catch { /* bez zdjęcia */ } }
      else { doc.setFillColor(...rgb(HEX[m.color])); doc.circle(W - m1 - ph / 2, m1 + ph / 2, ph / 2, 'F'); await put1(m.k, W - m1 - ph / 2 - 9.5 * k, m1 + ph / 2 - 9.5 * k, 19 * k, 5); }
      font('Head', 'normal', ts); title.forEach((l, i) => doc.text(l, m1, top + tl * (i + 0.78)));
      font('Text', 'normal', 10.5, SOFT); put(meta, m1, top + title.length * tl + 4.2 * k);
    });
    y += Math.max(ph, hh) + 5 * k;

    const size = 10.5 * z, lh = size * k * PT * 1.3, base = lh * 0.74;
    const heading = (t, w, before) => {
      font('Text', 'bold', size * 1.08); const l = wrap(t, w);
      return { h: l.length * lh * 1.08 + 0.6 * k, before, glue: true, draw: (x, at) => { font('Text', 'bold', size * 1.08, RIM); l.forEach((s, i) => doc.text(s, x, at + base + i * lh * 1.08)); } };
    };
    /** Rozkłada elementy na kolejne kartki; panel to kolorowe tło pod składnikami. */
    const flow = (items, cols, w, x0, pad, panel) => {
      for (let rest = items; rest.length;) {
        const room = low - y - 2 * pad;
        let f = room > 0 ? balance(rest, cols, room) : null;
        if (!f) { f = room > 24 * k ? fill(rest, cols, room) : null; if (!f?.used) { page++; y = m1; if (page > 40) throw new Error('pdf'); continue; } }
        const p = page, at = y;
        if (panel) add(p, () => { doc.setFillColor(243, 247, 237); doc.roundedRect(m1, at, full, f.h + 2 * pad, 4 * k, 4 * k, 'F'); });
        f.cols.forEach((c, i) => c.forEach(([it, dy]) => add(p, () => it.draw(x0 + i * (w + GAP), at + pad + dy))));
        y += f.h + 2 * pad; rest = rest.slice(f.used);
        if (rest.length) { page++; y = m1; }
      }
    };

    // Składniki: ilość pogrubiona, nazwa płynie dalej w tym samym wierszu
    if (r.ing.length) {
      const pad = 4.5 * k, cols = r.ing.length > 5 ? 3 : 2, w = (full - 2 * pad - (cols - 1) * GAP) / cols;
      const items = r.ing.map((line, i) => {
        const p = parseIngredient(line); if (p.head) return heading(p.head, w, i ? 2.4 * k * z : 0);
        const q = pdfText(amount(p, factor)); font('Text', 'bold', size); const qw = q ? doc.getTextWidth(q) + 1.3 * k : 0;
        font('Text', 'normal', size);
        const t = ['']; let left = w - qw; const inset = 3 * k;
        for (const word of pdfText(p.name).split(' ')) {
          const next = t.at(-1) ? t.at(-1) + ' ' + word : word;
          if (doc.getTextWidth(next) <= left || (!t.at(-1) && t.length > 1)) t[t.length - 1] = next; else { t.push(word); left = w - inset; }
        }
        return { h: t.length * lh, before: 0.55 * k * z, draw: (x, at) => {
          if (q) { font('Text', 'bold', size); doc.text(q, x, at + base); }
          font('Text', 'normal', size); t.forEach((l, i) => l && doc.text(l, x + (i ? inset : qw), at + base + i * lh));
        } };
      });
      // Grupy składników w całości w jednej kolumnie, o ile nie robi się przez to dużo wyżej
      const whole = items.map((it, i) => ({ ...it, glue: i < items.length - 1 && !parseIngredient(r.ing[i + 1]).head }));
      const loose = balance(items, cols, low - y - 2 * pad), tight = r.ing.some(l => parseIngredient(l).head) && balance(whole, cols, low - y - 2 * pad);
      flow(tight && loose && tight.h < loose.h * 1.3 ? whole : items, cols, w, m1 + pad, pad, true);
      y += 5.5 * k;
    }

    // Kroki i notatki
    const w = (full - GAP) / 2, inset = 6.6 * k * Math.max(z, 0.9), items = [];
    let n = 0;
    for (const s of r.steps) {
      const stage = stepHead(s); if (stage) { items.push(heading(stage, w, items.length ? 3 * k * z : 0)); continue; }
      const no = String(++n), dot = rgb(HEX[['yolk', 'pink', 'lime', 'sky', 'tomato'][(n - 1) % 5]]);
      font('Text', 'normal', size); const t = wrap(s, w - inset);
      // Bardzo długi krok może przejść do następnej kolumny
      for (let i = 0; i < t.length; i += 6) {
        const part = t.slice(i, i + 6);
        items.push({ h: part.length * lh, before: i ? 0 : 1.5 * k * z, draw: (x, at) => {
          if (!i) { const c = at + lh / 2; doc.setFillColor(...dot); doc.circle(x + 2.3 * k, c, 2.3 * k, 'F'); font('Text', 'bold', 8); doc.text(no, x + 2.3 * k, c + 1 * k, { align: 'center' }); }
          font('Text', 'normal', size); part.forEach((l, j) => doc.text(l, x + inset, at + base + j * lh));
        } });
      }
    }
    if (r.notes?.trim()) {
      items.push(heading('Notatki', w, items.length ? 3 * k * z : 0));
      for (const l of r.notes.split('\n').filter(l => l.trim())) {
        font('Text', 'normal', size * 0.95); const t = wrap(l, w);
        for (let i = 0; i < t.length; i += 6) { const part = t.slice(i, i + 6); items.push({ h: part.length * lh * 0.95, before: i ? 0 : 0.6 * k * z, draw: (x, at) => { font('Text', 'normal', size * 0.95, SOFT); part.forEach((s, j) => doc.text(s, x, at + base + j * lh * 0.95)); } }); }
      }
    }
    flow(items, 2, w, m1, 0);
    return { ops, pages: page + 1 };
  }
  function fit(r, factor, servings) {
    const least = format === 'a5' ? 0.98 : 0.84; // poniżej tego druk robi się za drobny do czytania przy kuchence
    let two, last;
    for (const z of [1.2, 1.1, 1, 0.92, 0.84].filter(z => z >= least).concat(least === 0.98 ? 0.98 : []))
      for (const ph of r.photo ? [58, 44, 34] : [0]) {
        const l = last = layout(r, factor, servings, z, ph);
        if (l.pages === 1) return l;
        if (l.pages === 2 && z <= 1.1) two ||= l;
      }
    return two || last;
  }

  for (const [n, { recipe: r, factor = 1, servings }] of list.entries()) {
    progress(`Składam ${n + 1} z ${list.length}`);
    if (n || book) doc.addPage();
    const startPage = doc.getNumberOfPages(); starts.push(startPage);
    const { ops, pages } = fit(r, factor, servings);
    for (let p = 1; p < pages; p++) doc.addPage();
    for (const [p, draw] of ops) { doc.setPage(startPage + p); await draw(); }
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
    put(wrap(t, W - 2 * M - 20)[0], m1, H - 8 * k); put(p, W - m1, H - 8 * k, { align: 'right' });
  }
  return doc.output('blob');
}
