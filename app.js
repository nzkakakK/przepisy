import { CATEGORIES, guessCategory, PACES, guessPace, parseIngredient, amount, portions, planIngredients, timers, fold, tidy, stepHead } from './parse.js';
import { food, motif, catFood, foods } from './food.js';
import { checkKey, ReadError, photo, page, fromImages, fromLink, fromText, cleanUrl } from './read.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const view = $('#view'), dock = $('#dock'), sheet = $('#sheet'), full = $('#full'), cook = $('#cook'), toastEl = $('#toast'), pick = $('#pick');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const typo = s => esc(tidy(s));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const icon = p => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${p}"/></svg>`;
const I = {
  gear: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4', book: 'M12 6c-2-1.6-5-2-8-1.5v13c3-.5 6-.1 8 1.5 2-1.6 5-2 8-1.5v-13c-3-.5-6-.1-8 1.5zM12 6v13',
  plus: 'M12 5v14M5 12h14', close: 'M6 6l12 12M18 6L6 18', back: 'M15 5l-7 7 7 7', next: 'M9 5l7 7-7 7', search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16 16l4 4',
  people: 'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3.5 19c0-3.200 2.300-5 5.500-5s5.500 1.800 5.500 5M15.500 5.300a3 3 0 0 1 0 5.400M17 14.300c2.200.6 3.500 2.300 3.500 4.700',
  camera: 'M4 8h4l1.5-2.5h5L16 8h4v11H4zM12 10a3.2 3.2 0 1 0 0 6.4 3.2 3.2 0 0 0 0-6.4', link: 'M10 14a4 4 0 0 0 5.7 0l3-3A4 4 0 0 0 13 5.300l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.700l1-1',
  text: 'M5 6h14M5 10h14M5 14h14M5 18h8', pen: 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3', dots: 'M5 12h.01M12 12h.01M19 12h.01', clock: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 8v4l3 2',
  days: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4', funnel: 'M4 6h16M7 12h10M10 18h4', check: 'M5 12.500l4.5 4.500L19 7.5', trash: 'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13', up: 'M12 15V4M8 8l4-4 4 4M5 13v7h14v-7', flame: 'M12 3c1 4 5 5.5 5 10.500a5 5 0 0 1-10 0c0-2 1-3 2-4 .3 1.5 1 2 1.7 2C11 9 10.5 6 12 3z'
};

/** Numer zgodny z CACHE w sw.js. */
const VERSION = 12;

/* ---------- Dane (IndexedDB tego urządzenia) ---------- */
let recipes = [];
const dbp = new Promise((ok, no) => {
  const r = indexedDB.open('przepisy', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('recipes', { keyPath: 'id' });
  r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
});
async function store(mode, fn) {
  const t = (await dbp).transaction('recipes', mode), q = fn(t.objectStore('recipes'));
  return new Promise((ok, no) => { t.oncomplete = () => ok(q?.result); t.onerror = t.onabort = () => no(t.error); });
}
const byDate = () => recipes.sort((a, b) => b.created - a.created);
async function save(r) {
  await store('readwrite', s => s.put(r));
  const i = recipes.findIndex(x => x.id === r.id);
  if (i < 0) recipes.push(r); else recipes[i] = r;
  byDate(); navigator.storage?.persist?.();
}
/* Zdjęcia, z których powstał przepis: { id przepisu, pages: [JPEG] }. Osobna baza, żeby lista przepisów nie wczytywała ich do pamięci. */
const srcDb = new Promise((ok, no) => {
  const r = indexedDB.open('przepisy-zrodla', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('pages', { keyPath: 'id' });
  r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
});
srcDb.catch(() => {});
async function sources(mode, fn) {
  const t = (await srcDb).transaction('pages', mode), q = fn(t.objectStore('pages'));
  return new Promise((ok, no) => { t.oncomplete = () => ok(q?.result); t.onerror = t.onabort = () => no(t.error); });
}
const getPages = async id => (await sources('readonly', s => s.get(id)))?.pages || [];
const setPages = (id, pages) => sources('readwrite', s => pages.length ? s.put({ id, pages }) : s.delete(id));
const JPEG = /^data:image\/jpeg;base64,[\w+/=]+$/, MAX_PAGES = 12;
const cleanPages = a => (Array.isArray(a) ? a : []).filter(p => JPEG.test(p)).slice(0, MAX_PAGES);
const text = (s, n) => String(s ?? '').slice(0, n);
const posInt = (n, max) => Number.isFinite(+n) && +n >= 1 ? Math.min(max, Math.round(+n)) : null;
/** Dni, w które przepis był robiony: 'RRRR-MM-DD', od najnowszego, bez powtórek i bez przyszłości. */
const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const dayOf = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const goodDay = k => /^\d{4}-\d\d-\d\d$/.test(k) && dayKey(dayOf(k)) === k && k >= '1950-01-01' && k <= dayKey();
const cleanDays = a => [...new Set((Array.isArray(a) ? a : []).filter(goodDay))].sort().reverse().slice(0, 1000);
function clean(r) {
  if (!r || typeof r !== 'object' || !r.title) throw new Error('recipe');
  const list = (a, n) => (Array.isArray(a) ? a : []).map(x => text(x, n).trim()).filter(Boolean).slice(0, 200);
  return {
    id: text(r.id || uid(), 40), created: +r.created || Date.now(), title: text(r.title, 160).trim(), category: CATEGORIES.includes(r.category) ? r.category : 'Inne',
    servings: posInt(r.servings, 100), minutes: posInt(r.minutes, 14400), pace: PACES[r.pace] ? r.pace : guessPace({ ...r, steps: list(r.steps, 4000) }), ing: list(r.ing, 300), steps: list(r.steps, 4000), notes: text(r.notes, 4000).trim(),
    photo: JPEG.test(r.photo) ? r.photo : null, url: /^https?:\/\//.test(r.url) ? text(r.url, 2000) : null, made: cleanDays(r.made)
  };
}
const setting = (k, v) => { try { if (v === undefined) return localStorage.getItem('przepisy.' + k); v ? localStorage.setItem('przepisy.' + k, v) : localStorage.removeItem('przepisy.' + k); } catch { return null; } };
/** Darmowy klucz Google Gemini; bez niego czyta zwykły czytnik w telefonie. */
const ai = () => setting('gemini');

/* ---------- Lista ---------- */
let query = '', cat = '', tempo = '';
const scale = {}, ticked = {};
const standalone = navigator.standalone || matchMedia('(display-mode: standalone)').matches, iOS = /iPhone|iPad|iPod/.test(navigator.userAgent);
const tile = r => `<span class="tile">${food(motif(r))}</span>`;
const pic = r => r.photo ? `<img src="${r.photo}" alt="" loading="lazy" decoding="async">` : tile(r);
const paceOf = r => PACES[r.pace] ? r.pace : guessPace(r), paceCss = k => k === 'quick' ? 'quick2' : k;
const meta = r => `<span class="pace ${paceCss(paceOf(r))}">${PACES[paceOf(r)][0]}</span>${r.servings ? `<span>${esc(portions(r.servings))}</span>` : ''}`;

function cards() {
  const q = fold(query.trim());
  const l = recipes.filter(r => (!cat || r.category === cat) && (!tempo || paceOf(r) === tempo) && (!q || fold(r.title + ' ' + r.ing.join(' ')).includes(q)));
  return l.length ? l.map(r => `<a class="card" href="#p/${esc(r.id)}"><span class="pic">${setting('miniatury') ? pic(r) : tile(r)}</span><span class="info"><strong>${typo(r.title)}</strong><small>${meta(r)}</small></span>${icon(I.next)}</a>`).join('')
    : '<p class="soft none">Nie ma takiego przepisu. Zmień słowo, kategorię albo czas.</p>';
}
/** Filtry schowane pod przyciskiem obok wyszukiwania. */
function filterSheet() {
  const has = f => recipes.some(f), n = $$('.card', view).length;
  openSheet('Filtruj', `<h3>Rodzaj</h3><div class="chips wrap">${['', ...CATEGORIES.filter(c => has(r => r.category === c))].map(c => `<button data-act="cat" data-v="${c}" aria-pressed="${c === cat}">${c ? food(catFood(c)) : ''}${c || 'Wszystkie'}</button>`).join('')}</div>
    <h3>Ile to trwa</h3><div class="chips wrap">${Object.keys(PACES).filter(k => has(r => paceOf(r) === k)).map(k => `<button data-act="tempo" data-v="${k}" aria-pressed="${k === tempo}"><i class="dot ${paceCss(k)}"></i>${PACES[k][0]}</button>`).join('')}</div>
    <button class="btn main" data-act="closesheet">Pokaż przepisy: ${n}</button>${cat || tempo ? '<button class="btn" data-act="nofilter">Wyczyść filtry</button>' : ''}`);
}
function home() {
  const used = CATEGORIES.filter(c => recipes.some(r => r.category === c));
  if (cat && !used.includes(cat)) cat = '';
  const paces = Object.keys(PACES).filter(k => recipes.some(r => paceOf(r) === k)); if (tempo && !paces.includes(tempo)) tempo = '';
  const parade = [...new Set([...recipes.map(motif), 'pizza', 'chanterelle', 'garlic', 'pasta', 'onionsoup', 'broccoli'])].slice(0, 6);
  const install = iOS && !standalone ? `<div class="note"><strong>Najpierw dodaj aplikację do ekranu początkowego.</strong> W Safari wybierz Udostępnij, a potem „Do ekranu początkowego”. Przepisy zapisane w Safari nie przejdą do aplikacji z ikony.</div>` : '';
  view.className = 'home';
  view.innerHTML = `<div class="band"><header class="top"><h1>Moje przepisy</h1>
    ${recipes.length ? `<button class="round" data-act="book" aria-label="Książka do druku (PDF)">${icon(I.book)}</button>` : ''}
    <button class="round" data-act="settings" aria-label="Ustawienia">${icon(I.gear)}</button></header><div class="parade" aria-hidden="true">${parade.map(food).join('')}</div></div>${install}
    ${recipes.length ? `<div class="find"><label class="search">${icon(I.search)}<input id="q" type="search" placeholder="Szukaj nazwy lub składnika" value="${esc(query)}" enterkeyhint="search" autocomplete="off"></label>${used.length > 1 || paces.length > 1 ? `<button class="round${cat || tempo ? ' lit' : ''}" data-act="filter" aria-label="Filtruj przepisy">${icon(I.funnel)}</button>` : ''}</div>
    ${cat || tempo ? `<div class="chips on">${[cat && ['cat', '', cat], tempo && ['tempo', tempo, PACES[tempo][0]]].filter(Boolean).map(([act, v, n]) => `<button data-act="${act}" data-v="${v}" aria-label="Wyłącz filtr: ${n}">${n}${icon(I.close)}</button>`).join('')}</div>` : ''}
    <div class="list" id="grid">${cards()}</div>`
    : `<div class="empty"><h2>Dodaj pierwszy przepis</h2>
      <p class="soft">Zrób zdjęcie kartki lub strony z książki, wybierz zrzut ekranu albo wklej link. Aplikacja sama wypełni składniki i kroki.</p>
      <button class="btn" data-act="sample">Pokaż na przykładzie</button></div>`}`;
  dock.innerHTML = `<button class="btn main" data-act="add">${icon(I.plus)}Dodaj przepis</button>`;
}

/* ---------- Przepis ---------- */
const current = () => { const m = location.hash.match(/^#p\/(.+)$/); return m && recipes.find(r => r.id === decodeURIComponent(m[1])); };
const factorOf = r => scale[r.id] == null ? 1 : r.servings ? scale[r.id] / r.servings : scale[r.id];
const times = f => f.toLocaleString('pl-PL', { maximumFractionDigits: 2 });
function scaleText(r) {
  const f = factorOf(r);
  return r.servings ? [portions(scale[r.id] ?? r.servings), Math.abs(f - 1) < 0.001 ? 'Tyle, ile w przepisie' : `${times(f)} × przepis na ${r.servings}`]
    : [`${times(f)} × przepis`, 'Nie znam liczby porcji w przepisie'];
}
function ingRow(r, line, i) {
  const p = parseIngredient(line);
  if (p.head) return `<h3>${esc(p.head)}</h3>`;
  const on = ticked[r.id]?.has(i);
  return `<button class="ing" data-act="tick" data-i="${i}" aria-pressed="${!!on}"><b data-q="${i}">${esc(amount(p, factorOf(r)))}</b><span>${typo(p.name)}</span></button>`;
}
/** Kroki bez nagłówków etapów; każdy pamięta, do którego etapu należy. */
const plan = r => { let stage = ''; return r.steps.flatMap(s => { const h = stepHead(s); if (h) { stage = h; return []; } return [{ s, stage }]; }); };
function recipe(r) {
  const todo = plan(r);
  const base = r.servings, max = base ? Math.max(12, base * 3) : 4, val = scale[r.id] ?? (base || 1), [a, b] = scaleText(r), scalable = r.ing.some(l => parseIngredient(l).qty != null);
  view.className = 'recipe';
  const panels = [['ing', 'Składniki', r.ing.length], ['steps', 'Kroki', todo.length], ['notes', 'Notatki', r.notes], ['made', 'Robione', true], ['src', 'Źródło', true]].filter(p => p[2]), tab = panels.some(p => p[0] === tabs[r.id]) ? tabs[r.id] : panels[0][0];
  const facts = [[I.people, r.servings, 'Porcje'], [I.text, todo.length, 'Kroki']].filter(x => x[1]);
  view.innerHTML = `<header class="bar"><a class="round wide" href="#" data-act="home">${icon(I.back)}Przepisy</a><button class="round" data-act="menu" aria-label="Więcej">${icon(I.dots)}</button></header>
    <div class="hero${r.photo ? '' : ' bare'}">${pic(r)}</div>
    <div class="body"><h1>${typo(r.title)}</h1><p class="soft meta"><button class="pace ${paceCss(paceOf(r))}" data-act="pace" aria-label="Czas: ${PACES[paceOf(r)][0]}. Zmień">${icon(I.clock)}${PACES[paceOf(r)][0]}</button>${esc(r.category)}</p>
    ${facts.length ? `<dl class="facts">${facts.map(([i, v, n]) => `<div>${icon(i)}<dd>${esc(v)}</dd><dt>${n}</dt></div>`).join('')}</dl>` : ''}
    ${panels.length > 1 ? `<nav class="tabs" role="tablist">${panels.map(([k, n]) => `<button role="tab" data-act="tab" data-v="${k}" aria-selected="${k === tab}">${n}</button>`).join('')}</nav>` : ''}
    ${r.ing.length ? `<section data-tab="ing" ${tab === 'ing' ? '' : 'hidden'}>${scalable ? `<div class="scale"><div><strong id="sv" class="num">${a}</strong><small id="sf">${b}</small></div>
      <button class="round" data-act="scale" data-d="-1" aria-label="Mniej">${icon('M6 12h12')}</button><button class="round" data-act="scale" data-d="1" aria-label="Więcej porcji">${icon(I.plus)}</button>
      <input id="range" type="range" min="${base ? 1 : .25}" max="${max}" step="${base ? 1 : .25}" value="${val}" aria-label="Liczba porcji" aria-valuetext="${a}" style="--p:${pct(val, base ? 1 : .25, max)}">
      ${base ? '' : `<button class="ln" data-act="edit">Wpisz liczbę porcji</button>`}</div>` : ''}
      <div class="ings">${r.ing.map((l, i) => ingRow(r, l, i)).join('')}</div></section>` : ''}
    ${todo.length ? `<section data-tab="steps" ${tab === 'steps' ? '' : 'hidden'}><ol class="steps">${todo.map(({ s, stage }, i) => `<li>${stage && stage !== todo[i - 1]?.stage ? `<h3>${typo(stage)}</h3>` : ''}<button data-act="cook" data-i="${i}" ${at[r.id] === i ? 'class="here"' : ''}><i>${i + 1}</i><span>${typo(s)}</span></button></li>`).join('')}</ol></section>` : ''}
    ${r.notes ? `<section data-tab="notes" ${tab === 'notes' ? '' : 'hidden'}><p class="notes">${typo(r.notes)}</p></section>` : ''}
    <section data-tab="made" ${tab === 'made' ? '' : 'hidden'}>${madeList(r)}</section>
    <section data-tab="src" ${tab === 'src' ? '' : 'hidden'}></section></div>`;
  drawSource(r);
  const go = at[r.id] < todo.length ? at[r.id] : 0;
  dock.innerHTML = todo.length ? `<button class="btn main" data-act="cook" data-i="${go}">${icon(I.flame)}${go ? `Wróć do kroku ${go + 1}` : 'Gotuj krok po kroku'}</button>` : '';
}
const tabs = {}, at = {};
const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return u; } };
/** Zakładka Robione: kiedy przepis był robiony. */
function ago(k) {
  const n = Math.round((dayOf(dayKey()) - dayOf(k)) / 864e5);
  if (n < 2) return n ? 'Wczoraj' : 'Dzisiaj';
  if (n < 14) return `${n} dni temu`;
  if (n < 60) { const w = Math.floor(n / 7); return `${w} ${w < 5 ? 'tygodnie' : 'tygodni'} temu`; }
  if (n < 365) { const m = Math.floor(n / 30.4); return `${m} ${m < 5 ? 'miesiące' : 'miesięcy'} temu`; }
  const y = Math.floor(n / 365), few = y % 10 > 1 && y % 10 < 5 && (y % 100 < 12 || y % 100 > 14); return y === 1 ? 'Ponad rok temu' : `Ponad ${y} ${few ? 'lata' : 'lat'} temu`;
}
const longDay = k => dayOf(k).toLocaleDateString('pl-PL', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
function madeList(r) {
  const l = cleanDays(r.made), today = l[0] === dayKey();
  return `<h3>Kiedy robione</h3>${l.length ? `<p class="soft">${l.length === 1 ? 'Robione raz' : `Robione ${l.length} razy`}</p>` : '<p class="soft">Jeszcze nic tu nie ma. Zaznacz dzień, w którym to robisz.</p>'}
    <div class="two adds"><button class="btn${today ? ' did' : ''}" data-act="madetoday" aria-pressed="${today}">${icon(today ? I.check : I.plus)}${today ? 'Dziś zrobione' : 'Dziś robione'}</button><button class="btn" data-act="madeother">${icon(I.days)}Inny dzień</button></div>
    ${l.length ? `<ul class="days">${l.map(k => `<li><span><strong>${ago(k)}</strong><small>${longDay(k)}</small></span><button class="round" data-act="unmade" data-v="${k}" aria-label="Usuń: ${longDay(k)}">${icon(I.trash)}</button></li>`).join('')}</ul>` : ''}`;
}
async function setMade(id, change) {
  const r = recipes.find(x => x.id === id); if (!r) return false;
  const n = { ...r, made: cleanDays(change(r.made || [])) };
  try { await save(n); } catch { toast('Nie udało się zapisać. Sprawdź wolne miejsce w telefonie.'); return false; }
  const box = $('[data-tab=made]', view); if (box && current()?.id === id) box.innerHTML = madeList(n);
  return true;
}
const addMade = (id, k) => setMade(id, a => [...a, k]), dropMade = (id, k) => setMade(id, a => a.filter(x => x !== k));
/** Zakładka Źródło: strona i zdjęcia, z których powstał przepis. */
let pages = [];
async function drawSource(r) {
  let list = []; try { list = await getPages(r.id); } catch { /* bez zdjęć */ }
  const box = $('[data-tab=src]', view); if (!box || current()?.id !== r.id) return;
  pages = list;
  box.innerHTML = `${r.url ? `<a class="opt" href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">${icon(I.link)}<span><strong>${esc(host(r.url))}</strong><small class="cut">${esc(r.url.replace(/^https?:\/\//, ''))}</small></span></a>` : ''}
    ${pages.length ? `<div class="pages">${pages.map((p, i) => `<button data-act="page" data-i="${i}" aria-label="Zdjęcie źródłowe ${i + 1} z ${pages.length}"><img src="${p}" alt=""></button>`).join('')}</div>` : ''}
    ${r.url || pages.length ? '' : '<p class="soft">Ten przepis nie ma zapisanego źródła. Możesz dodać zdjęcie albo link.</p>'}
    <div class="two adds"><button class="btn" data-act="addpage">${icon(I.plus)}Zdjęcie</button><button class="btn" data-act="srclink">${icon(r.url ? I.pen : I.plus)}Link</button></div>`;
}
async function changePages(r, list) {
  try { await setPages(r.id, list); } catch { toast('Nie udało się zapisać. Sprawdź wolne miejsce w telefonie.'); return false; }
  await drawSource(r); return true;
}
function showTab(k) {
  tabs[current().id] = k;
  for (const s of $$('[data-tab]', view)) s.hidden = s.dataset.tab !== k;
  for (const b of $$('.tabs button', view)) b.setAttribute('aria-selected', b.dataset.v === k);
  const t = $('.tabs', view).getBoundingClientRect(), top = $(`[data-tab=${k}]`, view).getBoundingClientRect().top;
  if (top < t.bottom) scrollBy(0, top - t.bottom - 16);
}
const pct = (v, min, max) => ((v - min) / (max - min) * 100).toFixed(1) + '%';
function setScale(v) {
  const r = current(), el = $('#range'); if (!r || !el) return;
  v = Math.min(+el.max, Math.max(+el.min, v)); scale[r.id] = v; el.value = v;
  const [a, b] = scaleText(r);
  el.style.setProperty('--p', pct(v, +el.min, +el.max)); el.setAttribute('aria-valuetext', a); $('#sv').textContent = a; $('#sf').textContent = b;
  for (const q of $$('[data-q]', view)) q.textContent = amount(parseIngredient(r.ing[q.dataset.q]), factorOf(r));
}

let last = null;
function render() {
  const r = current();
  if (location.hash && !r) { history.replaceState(null, '', location.pathname); }
  r ? recipe(r) : home();
  const now = r?.id || ''; if (last !== now) { scrollTo(0, now ? 0 : homeScroll); last = now; }
  if (!cook.open && !full.open) bars();
}
let homeScroll = 0;
addEventListener('scroll', () => { if (last === '' && !location.hash) homeScroll = scrollY; }, { passive: true });
addEventListener('hashchange', render);

/* ---------- Gotowanie krok po kroku ---------- */
let step = 0, cooking = null, path = [], needs = null, wake = null;
async function keepAwake(on) {
  try { if (on) { wake ||= await navigator.wakeLock?.request('screen'); wake?.addEventListener('release', () => { wake = null; }); } else { await wake?.release(); wake = null; } } catch { wake = null; }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && cook.open) keepAwake(true); });
function openCook(i) { cooking = current(); step = i; if (!cooking) return; path = plan(cooking); needs = planIngredients(path, cooking.ing.map(parseIngredient)); drawCook(); if (!cook.open) cook.showModal(); keepAwake(true); }
/** Ilustracja kroku: rozpoznany składnik albo motyw przepisu. */
const stepFood = (used, r) => [['egg', /^jaj/], ['tomato', /pomidor|papryk/], ['broccoli', /broku|warzyw/], ['chanterelle', /kurk/], ['mushroom', /grzyb|pieczark|boczniak/], ['garlic', /czosn/], ['dough', /drozdz/], ['pasta', /makaron|spaghetti/], ['fries', /ziemniak/], ['bread', /chleb|bulk/]].find(([, re]) => used.some(p => re.test(fold(p.name))))?.[0] || motif(r);
function drawCook(dir = 0) {
  const r = cooking, n = path.length, { s, stage } = path[step], f = factorOf(r), used = needs(step);
  const fixed = Math.abs(f - 1) > 0.001 && /\d\s*(?:g|dag|kg|ml|l|szkl|łyż|szt)/i.test(s);
  at[r.id] = step; bars(getComputedStyle(cook).backgroundColor);
  cook.innerHTML = `<div class="cook"><header><button class="round wide" data-act="endcook">${icon(I.close)}Cały przepis</button><strong>${esc(r.title)}</strong></header>
    <nav class="dots" aria-label="Kroki">${path.map((_, i) => `<button data-act="goto" data-i="${i}" class="${i < step ? 'done' : ''}" ${i === step ? 'aria-current="step"' : ''} aria-label="Krok ${i + 1}"></button>`).join('')}</nav>
    <div class="now ${dir > 0 ? 'fwd' : dir < 0 ? 'rev' : ''}" tabindex="-1"><div class="count"><span>Krok <b>${step + 1}</b> z ${n}${stage ? `<small>${typo(stage)}</small>` : ''}</span>${food(used.length ? stepFood(used, r) : motif(r))}</div><p class="say ${s.length > 260 ? 'long' : s.length > 130 ? 'mid' : ''}">${typo(s)}</p>
      ${timers(s).map(t => `<button class="timer" data-act="timer" data-s="${t.sec}">${icon(I.clock)}Minutnik ${t.label}</button>`).join('')}
      ${used.length ? `<div class="need">${used.map(p => `<div><span>${esc(p.name)}${p.from ? `<small>${esc(p.from)}</small>` : ''}</span><b>${esc(amount(p, f))}</b></div>`).join('')}</div>` : ''}
      ${fixed ? `<p class="warn">Tekst kroku podaje ilości z oryginału. Przeliczone na ${r.servings ? esc(portions(scale[r.id])) : times(f) + ' × przepis'} są na liście składników.</p>` : ''}</div>
    <div class="clocks" data-clocks></div>
    <footer><button class="btn" data-act="prev" ${step ? '' : 'disabled'} aria-label="Poprzedni krok">${icon(I.back)}</button>
      <button class="btn main" data-act="next">${step < n - 1 ? 'Następny krok' + icon(I.next) : 'Gotowe, smacznego' + icon(I.check)}</button></footer></div>`;
  clocks();
}
function move(d) {
  const n = step + d;
  if (n < 0) return; if (n >= path.length) { delete at[cooking.id]; return cook.close(); }
  step = n; drawCook(d); $('.now', cook).focus({ preventScroll: true });
}
// Wyjście z gotowania na dowolnym kroku: cały przepis otwiera się na tym samym miejscu listy kroków
cook.addEventListener('close', () => {
  keepAwake(false); bars(); if (current()) { tabs[current().id] = 'steps'; render(); }
  const el = $('.here', view); if (el) el.scrollIntoView({ block: 'center' }); else if (current()) scrollTo(0, 0);
  clocks(); update();
});
/** Kolor paska stanu telefonu taki jak ekran pod nim. */
function bars(c) { document.body.style.background = c || ''; for (const m of $$('meta[name=theme-color]')) m.content = c || '#0b0a10'; }
let touch = null;
cook.addEventListener('touchstart', e => { touch = e.touches.length === 1 ? [e.touches[0].clientX, e.touches[0].clientY] : null; }, { passive: true });
cook.addEventListener('touchend', e => {
  if (!touch) return; const dx = e.changedTouches[0].clientX - touch[0], dy = e.changedTouches[0].clientY - touch[1]; touch = null;
  if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.8 && !(dx < 0 && step === path.length - 1)) move(dx < 0 ? 1 : -1);
});
document.addEventListener('keydown', e => { if (cook.open && !sheet.open && (e.key === 'ArrowRight' || e.key === 'ArrowLeft') && !(e.key === 'ArrowRight' && step === path.length - 1)) move(e.key === 'ArrowRight' ? 1 : -1); });

/* Minutniki: liczone od godziny końca, więc nie gubią czasu, gdy ekran zgaśnie. */
let running = [], audio = null;
function startTimer(sec) {
  audio ||= new (window.AudioContext || window.webkitAudioContext)(); audio.resume();
  running.push({ id: uid(), end: Date.now() + sec * 1000, name: `Krok ${step + 1}`, rung: false }); clocks();
}
function beep() {
  if (!audio) return;
  audio.resume();
  for (let i = 0; i < 6; i++) { const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + i * 0.45; o.frequency.value = i % 2 ? 990 : 784; g.gain.setValueAtTime(0.35, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.38); o.connect(g).connect(audio.destination); o.start(t); o.stop(t + 0.4); }
}
function clocks() {
  let slot = $('[data-clocks]', cook);
  if (!cook.open) { slot = $('#clocks') || Object.assign(document.body.appendChild(document.createElement('div')), { id: 'clocks', className: 'clocks out' }); }
  else $('#clocks')?.remove();
  if (!slot) return;
  const html = running.map(t => { const s = Math.max(0, Math.ceil((t.end - Date.now()) / 1000)), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60;
    if (!s && !t.rung) { t.rung = true; beep(); }
    return `<button data-act="untimer" data-id="${t.id}" class="${s ? '' : 'ring'}" aria-label="Wyłącz minutnik">${esc(t.name)} <b class="num">${s ? (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s % 60).padStart(2, '0') : 'Czas minął'}</b>${icon(I.close)}</button>`; }).join('');
  if (slot.innerHTML !== html) slot.innerHTML = html;
}
setInterval(() => running.length && clocks(), 500);

/* ---------- Arkusz, komunikaty ---------- */
function openSheet(title, body) {
  sheet.innerHTML = `<header><h2 tabindex="-1">${esc(title)}</h2><button class="round" data-act="closesheet" aria-label="Zamknij">${icon(I.close)}</button></header>${body}`;
  if (!sheet.open) sheet.showModal(); sheet.scrollTop = 0;
}
sheet.addEventListener('click', e => { if (e.target === sheet && !busy) sheet.close(); });
sheet.addEventListener('cancel', e => { if (busy) e.preventDefault(); });
let toastT, undo = null;
function toast(msg, onUndo) {
  undo = onUndo || null;
  ([sheet, full, cook].find(d => d.open) || document.body).append(toastEl); // poza otwartym oknem przyciski są martwe
  toastEl.innerHTML = `<span>${esc(msg)}</span>${undo ? '<button data-act="undo">Cofnij</button>' : ''}`;
  if (toastEl.showPopover) { if (toastEl.matches(':popover-open')) toastEl.hidePopover(); toastEl.showPopover(); } // ponad oknami dialogowymi
  toastEl.classList.add('on'); clearTimeout(toastT);
  toastT = setTimeout(() => { toastEl.classList.remove('on'); toastEl.hidePopover?.(); }, onUndo ? 6000 : 4500);
}

/* ---------- Dodawanie ---------- */
const row = (act, ic, t, d, extra = '') => `<button class="opt" data-act="${act}" ${extra}>${icon(ic)}<span><strong>${t}</strong><small>${d}</small></span></button>`;
function addSheet() {
  openSheet('Dodaj przepis', `<div class="opts">
    ${row('photos', I.camera, 'Zdjęcie lub zrzut ekranu', 'Można wybrać kilka stron jednego przepisu')}
    ${row('link', I.link, 'Link', 'Ze strony z przepisem')}
    ${row('paste', I.text, 'Wklejony tekst', 'Np. z wiadomości lub notatki')}
    ${row('blank', I.pen, 'Wpisz samodzielnie', 'Pusty formularz')}</div>
    ${ai() ? '' : `<p class="hint">Trudne zdjęcia i pismo ręczne lepiej czyta darmowy Gemini od Google. <button class="ln" data-act="settings">Włącz Gemini</button></p>`}`);
}
function linkSheet(v = '', err = '') {
  openSheet('Przepis z linku', `<form data-form="link"><label class="f">Adres strony<input name="url" type="url" inputmode="url" value="${esc(v)}" placeholder="https://" autocomplete="off" autocapitalize="off" required></label>
    ${err ? `<p class="err">${esc(err)}</p>` : ''}<button class="btn main">Odczytaj przepis</button></form>
    <p class="hint">Stronę otwiera pośrednik (r.jina.ai lub allorigins.win), który widzi tylko ten adres. Przepisy z Instagrama i TikToka dodaj przez zrzut ekranu.</p>`);
  $('input', sheet).focus();
}
function pasteSheet(v = '', err = '') {
  openSheet('Wklej tekst przepisu', `<form data-form="paste"><label class="f">Tekst<textarea name="text" rows="9" required placeholder="Nazwa&#10;&#10;Składniki&#10;250 g mąki&#10;…&#10;&#10;Przygotowanie&#10;…">${esc(v)}</textarea></label>
    ${err ? `<p class="err">${esc(err)}</p>` : ''}<button class="btn main">Odczytaj przepis</button></form>`);
  $('textarea', sheet).focus();
}
let busy = false, job = 0;
async function read(work, retry) {
  const id = ++job; busy = true;
  const progress = m => { if (id === job && $('#prog')) $('#prog').textContent = m; };
  openSheet('Odczytuję przepis', `<div class="wait"><div class="juggle" aria-hidden="true">${['tomato', 'pizza', 'chanterelle'].map(food).join('')}</div><p id="prog" role="status">Chwileczkę…</p><button class="btn" data-act="abort">Anuluj</button></div>`);
  try {
    const r = await work(progress);
    if (id !== job) return;
    busy = false; sheet.close(); editor({ ...r, id: null }, r);
  } catch (e) {
    if (id !== job) return;
    busy = false;
    const msg = e instanceof ReadError ? e.message : 'Coś poszło nie tak. Spróbuj ponownie.';
    if (!(e instanceof ReadError)) console.error(e);
    retry(msg);
  }
}
let picking = 'scan', scans = [];
/** Po kolei, bo kilka dużych zdjęć naraz potrafi zapchać pamięć telefonu. */
async function shrink(files) { const out = []; for (const f of files) out.push(await page(f)); return out; }
function choose(mode) { picking = mode; pick.multiple = mode !== 'cover'; pick.value = ''; pick.click(); }
pick.addEventListener('change', async () => {
  const files = [...pick.files]; if (!files.length) return;
  if (picking === 'cover') {
    try { draft.photo = await photo(files[0]); drawCover(); dirty = true; } catch (e) { toast(e.message); }
    return;
  }
  if (picking === 'page') {
    const r = current(); if (!r) return;
    try {
      const old = await getPages(r.id); if (old.length + files.length > MAX_PAGES) return toast(`Jeden przepis może mieć najwyżej ${MAX_PAGES} zdjęć źródłowych.`);
      if (await changePages(r, [...old, ...await shrink(files)])) toast('Dodano do źródła.');
    } catch (e) { toast(e instanceof ReadError ? e.message : 'Nie udało się dodać zdjęcia.'); }
    return;
  }
  if (files.length > 8) return toast('Wybierz najwyżej 8 zdjęć jednego przepisu.');
  scans = files;
  read(p => fromImages(files, ai(), p).then(r => ({ ...r, scans: files })), msg => openSheet('Nie udało się', `<p class="err">${esc(msg)}</p><button class="btn main" data-act="photos">Wybierz inne zdjęcie</button><button class="btn" data-act="rescan">Spróbuj ponownie</button>`));
});

/* ---------- Formularz ---------- */
/** Nowa wersja już pobrana: odświeża ekran, gdy niczego to nie przerwie. */
let stale = false;
function update() { if (stale && !busy && !running.length && !full.open && !cook.open && !sheet.open) { stale = false; location.reload(); } }
sheet.addEventListener('close', () => update());
let draft = null, dirty = false, scanUrls = [];
const formTab = { v: 'ing' };
/** „100 g selera” → ['100 g', 'selera'], z zachowaniem oryginalnego zapisu. */
function halves(l) {
  const p = parseIngredient(l); if (p.qty == null) return ['', l];
  return l.endsWith(p.name) && l.length > p.name.length ? [l.slice(0, -p.name.length).trim(), p.name] : [amount(p).replace(/\u00a0/g, ' '), p.name];
}
function editor(r = {}, fromScan) {
  draft = { ...r, ing: [...(r.ing || [])], steps: [...(r.steps || [])], doubt: new Set(r.doubt), scan: !!fromScan }; dirty = !!fromScan; formTab.v = 'ing';
  scanUrls.forEach(URL.revokeObjectURL); scanUrls = (r.scans || []).map(f => URL.createObjectURL(f));
  const field = (n, label, i, v) => `<label class="tile2">${icon(i)}<span>${label}</span><input name="${n}" inputmode="numeric" maxlength="5" value="${esc(v)}" placeholder="–" autocomplete="off"></label>`;
  full.innerHTML = `<form data-form="recipe" novalidate><header class="fbar"><button type="button" class="round wide" data-act="cancel">${icon(I.close)}Anuluj</button><strong tabindex="-1" autofocus>${r.id ? 'Edycja' : 'Nowy przepis'}</strong><button class="b">Zapisz</button></header>
    <div class="fbody"><div id="check"></div><div id="cover"></div>
    <label class="f name">Nazwa<textarea name="title" rows="1" maxlength="160" placeholder="Np. Zupa pomidorowa">${esc(r.title)}</textarea></label>
    <div class="tiles two2">${field('servings', 'Porcje', I.people, r.servings)}<label class="tile2 kind">${icon(I.book)}<span>Kategoria</span><select name="category">${CATEGORIES.map(c => `<option${c === (r.category || 'Dania główne') ? ' selected' : ''}>${c}</option>`).join('')}</select></label></div>
    <fieldset class="pick"><legend>Ile to trwa</legend>${Object.entries(PACES).map(([k, [n]]) => `<label><input type="radio" name="pace" value="${k}" ${k === paceOf(r) ? 'checked' : ''}><span style="--c:var(--${k})"><i class="dot ${paceCss(k)}"></i>${n}</span></label>`).join('')}</fieldset>
    <nav class="tabs" role="tablist">${[['ing', 'Składniki'], ['steps', 'Kroki'], ['notes', 'Notatki']].map(([k, n]) => `<button type="button" role="tab" data-act="formtab" data-v="${k}">${n}</button>`).join('')}</nav>
    <section data-form-tab="ing"></section><section data-form-tab="steps"></section>
    <section data-form-tab="notes"><label class="f">Notatki<textarea name="notes" rows="5" placeholder="Wskazówki, zamienniki, uwagi">${esc(r.notes)}</textarea></label></section></div></form>`;
  drawCover(); drawForm(); if (!full.open) full.showModal(); $$('textarea', full).forEach(grow); full.scrollTop = 0; $('.fbar strong', full).focus({ preventScroll: true }); bars(getComputedStyle(full).backgroundColor);
}
/** Listy w formularzu wyglądają jak gotowy przepis; dotknięcie wiersza otwiera jego poprawianie. */
function drawForm() {
  const pen = icon(I.pen), item = (k, i, cls, inner) => `<button type="button" class="${cls}" data-act="item" data-k="${k}" data-i="${i}">${inner}${pen}</button>`;
  const add = (k, a, b) => `<div class="two adds"><button type="button" class="btn" data-act="additem" data-k="${k}">${icon(I.plus)}${a}</button><button type="button" class="btn" data-act="additem" data-k="${k}" data-head="1">${icon(I.plus)}${b}</button></div>`;
  $('[data-form-tab=ing]', full).innerHTML = `${draft.ing.length ? `<p class="hint top">Dotknij wiersza, aby go poprawić.</p>` : ''}<div class="erows">${draft.ing.map((l, i) => {
    const p = parseIngredient(l); if (p.head) return item('ing', i, 'erow head', `<strong>${esc(p.head)}</strong>`);
    return item('ing', i, 'erow' + (draft.doubt.has(l) ? ' odd' : ''), `<b>${esc(amount(p))}</b><span>${typo(p.name)}${draft.doubt.has(l) ? '<small>Sprawdź ilość</small>' : ''}</span>`);
  }).join('')}</div>${add('ing', 'Składnik', 'Część')}`;
  let n = 0;
  $('[data-form-tab=steps]', full).innerHTML = `${draft.steps.length ? `<p class="hint top">Dotknij kroku, aby go poprawić.</p>` : ''}<div class="erows">${draft.steps.map((s, i) => { const h = stepHead(s); return h ? item('steps', i, 'erow head', `<strong>${esc(h)}</strong>`) : item('steps', i, 'erow step', `<i>${++n}</i><span>${typo(s)}</span>`); }).join('')}</div>${add('steps', 'Krok', 'Etap')}`;
  for (const x of $$('[data-form-tab]', full)) x.hidden = x.dataset.formTab !== formTab.v;
  for (const b of $$('.tabs button', full)) b.setAttribute('aria-selected', b.dataset.v === formTab.v);
  drawCheck();
}
function drawCheck() {
  const box = $('#check', full); if (!draft.scan) return;
  const odd = draft.ing.map((l, i) => [l, i]).filter(([l]) => draft.doubt.has(l)), todo = [
    ...(full.querySelector('[name=servings]').value ? [] : [`<button type="button" data-act="fillservings">${icon(I.people)}<span>Wpisz liczbę porcji</span>${icon(I.next)}</button>`]),
    ...odd.map(([l, i]) => `<button type="button" data-act="item" data-k="ing" data-i="${i}">${icon(I.pen)}<span>${esc(l)}</span>${icon(I.next)}</button>`)];
  box.innerHTML = `<div class="check">${draft.info ? `<p>${esc(draft.info)}</p>` : ''}${todo.length ? `<strong>Do sprawdzenia: ${todo.length}</strong>${todo.join('')}` : `<strong>${icon(I.check)}Odczytane</strong><p>Przejrzyj przepis i naciśnij Zapisz.</p>`}${scanUrls.length ? `<button type="button" class="src2" data-act="showscan">${icon(I.camera)}<span>Porównaj ze zdjęciem</span>${icon(I.next)}</button>` : ''}</div>`;
}
let editing = null;
function itemSheet(k, i, head, fresh) {
  const list = draft[k], l = fresh ? '' : list[i], ing = k === 'ing'; editing = { k, i, head, fresh };
  const h = head ? 'Nazwa ' + (ing ? 'części' : 'etapu') : '', [q, n] = ing && !head ? halves(l) : [];
  const body = head ? `<label class="f">${h}<input name="v" value="${esc(l.replace(/:$/, ''))}" maxlength="70" autocomplete="off" placeholder="${ing ? 'Np. Ciasto' : 'Np. Domowy bulion'}"></label>`
    : ing ? `<div class="qn"><label class="f">Ilość<input name="q" value="${esc(q)}" autocomplete="off" autocapitalize="off" placeholder="200 g"></label><label class="f">Składnik<input name="v" value="${esc(n)}" autocomplete="off" autocapitalize="off" placeholder="mąki"></label></div>
      <div class="chips quick" aria-label="Wstaw do ilości">${['½', '¼', '¾', 'g', 'kg', 'ml', 'l', 'łyżka', 'łyżeczka', 'szklanka'].map(u => `<button type="button" class="chip" data-act="unit" data-v="${u}">${u}</button>`).join('')}</div>`
    : `<label class="f">Treść kroku<textarea name="v" rows="4">${esc(l)}</textarea></label>`;
  openSheet(fresh ? (head ? (ing ? 'Nowa część' : 'Nowy etap') : ing ? 'Nowy składnik' : 'Nowy krok') : head ? h : ing ? 'Składnik' : 'Krok', `<form data-form="item" novalidate>${body}
    <button class="btn main">Gotowe</button>${fresh ? (head ? '' : '<button type="button" class="btn" data-act="another">Dodaj i wpisz następny</button>')
    : `<div class="three"><button type="button" class="btn" data-act="moveitem" data-d="-1" ${i ? '' : 'disabled'}>Wyżej</button><button type="button" class="btn" data-act="moveitem" data-d="1" ${i < list.length - 1 ? '' : 'disabled'}>Niżej</button><button type="button" class="btn danger" data-act="dropitem">Usuń</button></div>`}</form>`);
  $$('textarea', sheet).forEach(grow); if (fresh) $('input, textarea', sheet).focus(); else $('h2', sheet).focus();
}
/** Zapisuje w szkicu to, co wpisano w okienku. Zwraca false, gdy jest puste. */
function keepItem() {
  const f = $('form', sheet), v = f.elements.v.value.replace(/\s+/g, ' ').trim(), { k, i, head, fresh } = editing; if (!v) return false;
  const t = head ? v.replace(/:+$/, '') + ':' : [f.elements.q?.value.trim(), v].filter(Boolean).join(' ');
  if (fresh) { editing.i = draft[k].push(t) - 1; editing.fresh = false; } else { draft.doubt.delete(draft[k][i]); draft[k][i] = t; }
  dirty = true; drawForm(); return true;
}
function drawCover() {
  $('#cover').innerHTML = draft.photo ? `<img src="${draft.photo}" alt="Zdjęcie potrawy"><div><button type="button" class="round" data-act="cover" aria-label="Zmień zdjęcie">${icon(I.camera)}</button><button type="button" class="round" data-act="nocover" aria-label="Usuń zdjęcie">${icon(I.trash)}</button></div>`
    : `<button type="button" class="btn" data-act="cover">${icon(I.camera)}Dodaj zdjęcie potrawy</button>`;
}
const grow = t => { t.style.height = 'auto'; t.style.height = t.scrollHeight + 2 + 'px'; };
full.addEventListener('input', e => { dirty = true; if (e.target.matches('textarea')) grow(e.target); if (e.target.name === 'servings') drawCheck(); });
sheet.addEventListener('input', e => { if (e.target.matches('textarea')) grow(e.target); });
full.addEventListener('close', () => { bars(); update(); });
full.addEventListener('cancel', e => { e.preventDefault(); cancelEdit(); });
function cancelEdit() {
  if (!dirty) return full.close();
  openSheet('Porzucić zmiany?', `<button class="btn danger" data-act="discard">Porzuć</button><button class="btn" data-act="closesheet">Wróć do edycji</button>`);
}
let saving = false;
async function submitRecipe(form) {
  if (saving) return;
  const d = new FormData(form), title = d.get('title').replace(/\s+/g, ' ').trim();
  if (!title) { toast('Wpisz nazwę przepisu.'); return form.elements.title.focus(); }
  const r = clean({ ...draft, id: draft.id || uid(), title, category: d.get('category'), servings: parseInt(d.get('servings')), pace: d.get('pace'), notes: d.get('notes') });
  if (!r.ing.length && !r.steps.length) return toast('Dodaj składniki albo kroki.');
  let lost = false; saving = true;
  try {
    if (draft.scans?.length) try { await setPages(r.id, await shrink(draft.scans)); } catch { lost = true; }
    await save(r);
  } catch { return toast('Nie udało się zapisać. Sprawdź wolne miejsce w telefonie.'); } finally { saving = false; }
  delete scale[r.id]; delete ticked[r.id]; full.close();
  if (current()?.id === r.id) render(); else location.hash = 'p/' + r.id;
  toast(lost ? 'Zapisano przepis, ale bez zdjęć źródłowych.' : 'Zapisano przepis.');
}

/* ---------- PDF i kopia ---------- */
let pdf = null, chosen = null;
function bookSheet() {
  chosen = new Set(recipes.map(r => r.id));
  openSheet('Książka do druku', `<form data-form="book"><label class="f">Tytuł na okładce<input name="title" value="${esc(setting('tytul') || 'Moja książka kucharska')}" maxlength="60" required></label>${formatField()}
    <div class="f">Przepisy<div class="picks">${recipes.map(r => `<label><input type="checkbox" name="r" value="${esc(r.id)}" checked><span>${esc(r.title)}</span></label>`).join('')}</div></div>
    <button class="btn main">Przygotuj PDF</button></form>`);
}
const formatField = () => `<fieldset class="seg"><legend>Format strony</legend>${['a4', 'a5'].map(f => `<label><input type="radio" name="format" value="${f}" ${(setting('format') || 'a4') === f ? 'checked' : ''}><span>${f.toUpperCase()}</span></label>`).join('')}</fieldset>`;
function onePdf(r) {
  openSheet('PDF przepisu', `<form data-form="one"><p class="soft" style="margin-bottom:16px">${factorOf(r) !== 1 ? `Składniki przeliczone: ${esc(scaleText(r)[0])}.` : 'Składniki jak w przepisie.'}</p>${formatField()}<button class="btn main">Przygotuj PDF</button></form>`);
}
async function runPdf(list, opt, name) {
  busy = true; const id = ++job;
  openSheet('Przygotowuję PDF', `<div class="wait"><div class="juggle" aria-hidden="true">${['tomato', 'pizza', 'chanterelle'].map(food).join('')}</div><p id="prog" role="status">Chwileczkę…</p></div>`);
  try {
    const { makePdf } = await import('./pdf.js');
    const blob = await makePdf(list, opt, m => { if ($('#prog')) $('#prog').textContent = m; });
    if (id !== job) return;
    pdf = new File([blob], name.replace(/[\\/:*?"<>|]+/g, ' ').trim() + '.pdf', { type: 'application/pdf' });
    openSheet('PDF gotowy', `<p class="soft" style="margin-bottom:16px">W menu udostępniania wybierz „Drukuj” albo „Zachowaj w Plikach”.</p><button class="btn main" data-act="sharepdf">${icon(I.up)}Drukuj lub udostępnij</button>`);
  } catch (e) { console.error(e); openSheet('Nie udało się', '<p class="err">PDF nie powstał. Przy pierwszym użyciu potrzebny jest internet. Spróbuj ponownie.</p>'); }
  finally { busy = false; }
}
async function share(file) {
  if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); return true; } catch (e) { if (e.name === 'AbortError') return false; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); return true;
}
function settingsSheet() {
  openSheet('Ustawienia', `<h3>Lepszy odczyt za darmo</h3>${ai() ? `<p class="okay">${icon(I.check)}Gemini jest włączony</p>
      <p class="soft">Czyta zdjęcia, strony i wklejony tekst. Gdy skończy się darmowy limit albo nie ma internetu, przepis odczyta zwykły czytnik.</p><button class="btn" data-act="delkey">Wyłącz i usuń klucz</button>`
    : `<p class="soft">Gemini od Google lepiej czyta trudne zdjęcia i pismo ręczne. Włączasz go raz:</p>
      <ol class="how"><li>Otwórz stronę Google i zaloguj się.<a class="btn" href="https://aistudio.google.com/app/apikey" target="_blank" rel="noopener noreferrer">Otwórz stronę Google</a></li><li>Utwórz klucz przyciskiem „Create API key” i skopiuj go. Nie włączaj tam płatności (Billing).</li><li>Wróć tutaj i wklej klucz.</li></ol>
      <form data-form="key"><label class="f">Klucz<input name="key" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" required></label><button class="btn main">Sprawdź i włącz</button></form>
      <p class="hint">Klucz zostaje w tym telefonie. Zdjęcia i teksty przepisów trafiają do Google, który w darmowym wariancie może ich używać do ulepszania swoich usług.</p>`}
    <h3>Obrazki na liście</h3><div class="chips pics">${[['', 'Ikony'], ['zdjecia', 'Zdjęcia potraw']].map(([v, n]) => `<button data-act="thumbs" data-v="${v}" aria-pressed="${v === (setting('miniatury') || '')}">${n}</button>`).join('')}</div>
    <h3>Kopia zapasowa</h3><p class="soft">Przepisy są tylko w tym telefonie. Usunięcie aplikacji je kasuje.</p>
    <div class="two"><button class="btn" data-act="export" ${recipes.length ? '' : 'disabled'}>Zapisz kopię</button><button class="btn" data-act="import">Wczytaj kopię</button></div><p class="hint">Wersja aplikacji: ${VERSION}</p>`);
}
function importBackup() {
  const i = Object.assign(document.createElement('input'), { type: 'file', accept: '.json,application/json' });
  i.onchange = async () => {
    try {
      const d = JSON.parse(await i.files[0].text()); if (d.app !== 'przepisy' || !Array.isArray(d.recipes)) throw 0;
      const l = d.recipes.map(clean); await store('readwrite', s => { l.forEach(r => s.put(r)); });
      const src = l.map(({ id }, i) => ({ id, pages: cleanPages(d.recipes[i].sources) })).filter(x => x.pages.length);
      if (src.length) await sources('readwrite', s => { src.forEach(x => s.put(x)); }).catch(() => {});
      recipes = await store('readonly', s => s.getAll()); byDate();
      sheet.close(); render(); toast(`Wczytano przepisy: ${l.length}.`);
    } catch { toast('To nie jest prawidłowa kopia przepisów.'); }
  };
  i.click();
}
const SAMPLE = {
  title: 'Naleśniki z twarogiem', category: 'Desery', servings: 4, minutes: 50,
  ing: ['Ciasto:', '250 g mąki pszennej', '2 jajka', '300 ml mleka', '200 ml wody gazowanej', '3 łyżki oleju', '1 szczypta soli', 'Nadzienie:', '500 g twarogu półtłustego', '1/2 szklanki śmietany 18%', '3 łyżki cukru', '1 łyżeczka ekstraktu z wanilii'],
  steps: ['Do miski wsyp mąkę i sól. Dodaj jajka oraz mleko i wymieszaj na gładkie ciasto bez grudek.', 'Wlej wodę gazowaną i olej, wymieszaj i odstaw na 20 minut.', 'Rozgnieć twaróg ze śmietaną, cukrem i wanilią na gładki krem.', 'Dobrze rozgrzej patelnię. Wylewaj cienką warstwę ciasta i smaż około 1 minuty z każdej strony.', 'Posmaruj naleśniki twarogiem i złóż w trójkąty. Przed podaniem możesz je podsmażyć na maśle na złoto.'],
  notes: 'Pierwszy naleśnik zwykle się nie udaje. To normalne.'
};

async function setLink(url) {
  const r = { ...current(), url };
  try { await save(r); } catch { return toast('Nie udało się zapisać.'); }
  sheet.close(); drawSource(r); toast(url ? 'Zapisano link.' : 'Usunięto link.');
}

/* ---------- Zdarzenia ---------- */
const acts = {
  add: addSheet, settings: settingsSheet, closesheet: () => sheet.close(), book: bookSheet, import: importBackup,
  cat: b => { cat = b.dataset.v; home(); if (sheet.open) filterSheet(); }, tempo: b => { tempo = tempo === b.dataset.v ? '' : b.dataset.v; home(); if (sheet.open) filterSheet(); },
  filter: filterSheet, nofilter: () => { cat = tempo = ''; home(); sheet.close(); },
  pace: () => { const now = paceOf(current()); openSheet('Ile to trwa', `<div class="opts">${Object.entries(PACES).map(([k, [n, d]]) => `<button class="opt" data-act="setpace" data-v="${k}" aria-pressed="${k === now}"><i class="dot ${paceCss(k)}"></i><span><strong>${n}</strong><small>${d}</small></span>${k === now ? icon(I.check) : ''}</button>`).join('')}</div>`); },
  madetoday: async b => { const { id } = current(), k = dayKey(), on = b.getAttribute('aria-pressed') === 'true';
    if (await (on ? dropMade : addMade)(id, k)) toast(on ? 'Odznaczono dzisiaj.' : 'Zaznaczono: dziś robione.', () => (on ? addMade : dropMade)(id, k)); },
  madeother: () => openSheet('Kiedy robione', `<form data-form="made"><label class="f">Dzień<input name="day" type="date" max="${dayKey()}" value="${dayKey()}" required></label><button class="btn main">Zapisz</button></form>`),
  unmade: async b => { const { id } = current(), k = b.dataset.v; if (await dropMade(id, k)) toast('Usunięto dzień.', () => addMade(id, k)); },
  setpace: async b => { try { await save({ ...current(), pace: b.dataset.v }); } catch { return toast('Nie udało się zapisać.'); } sheet.close(); render(); },
  thumbs: b => { setting('miniatury', b.dataset.v); render(); settingsSheet(); },
  sample: async () => { const r = clean(SAMPLE); await save(r); location.hash = 'p/' + r.id; },
  photos: () => choose('scan'), cover: () => choose('cover'), nocover: () => { draft.photo = null; dirty = true; drawCover(); },
  rescan: () => read(p => fromImages(scans, ai(), p).then(r => ({ ...r, scans })), msg => openSheet('Nie udało się', `<p class="err">${esc(msg)}</p><button class="btn main" data-act="photos">Wybierz inne zdjęcie</button>`)),
  link: () => linkSheet(), paste: () => pasteSheet(), blank: () => { sheet.close(); editor(); },
  abort: () => { job++; busy = false; sheet.close(); },
  scale: b => { const el = $('#range'); setScale(+el.value + b.dataset.d * el.step); },
  tick: b => { const s = ticked[current().id] ||= new Set(), i = +b.dataset.i; s.has(i) ? s.delete(i) : s.add(i); b.setAttribute('aria-pressed', s.has(i)); },
  cook: b => openCook(+b.dataset.i), endcook: () => cook.close(), tab: b => showTab(b.dataset.v), next: () => move(1), prev: () => move(-1), goto: b => { const i = +b.dataset.i, d = i - step; step = i; drawCook(d); },
  timer: b => startTimer(+b.dataset.s), untimer: b => { running = running.filter(t => t.id !== b.dataset.id); clocks(); },
  menu: () => openSheet(current().title, `<div class="opts">${row('edit', I.pen, 'Edytuj', 'Składniki, kroki, zdjęcie')}${row('pdf', I.book, 'PDF do druku', 'Z bieżącą liczbą porcji')}${row('delete', I.trash, 'Usuń', 'Można cofnąć zaraz po usunięciu')}</div>`),
  edit: () => { const r = current(); sheet.close(); editor(r); }, pdf: () => onePdf(current()),
  delete: async () => {
    const r = current(); sheet.close(); await store('readwrite', s => s.delete(r.id)); recipes = recipes.filter(x => x !== r);
    location.hash = ''; render(); toast('Usunięto przepis.', async () => { await save(r); render(); });
  },
  undo: () => { const u = undo; toastEl.classList.remove('on'); toastEl.hidePopover?.(); u?.(); },
  cancel: cancelEdit, discard: () => { sheet.close(); full.close(); },
  formtab: b => {
    formTab.v = b.dataset.v; drawForm(); $$('textarea', full).forEach(grow);
    const t = $('.tabs', full).getBoundingClientRect(), top = $(`[data-form-tab=${formTab.v}]`, full).getBoundingClientRect().top; if (top < t.bottom) full.scrollBy(0, top - t.bottom - 14);
  },
  item: b => { const k = b.dataset.k, i = +b.dataset.i, l = draft[k][i]; itemSheet(k, i, k === 'ing' ? !!parseIngredient(l).head : !!stepHead(l)); },
  additem: b => itemSheet(b.dataset.k, draft[b.dataset.k].length, !!b.dataset.head, true),
  another: () => { const { k } = editing; keepItem() ? itemSheet(k, draft[k].length, false, true) : toast('Najpierw coś wpisz.'); },
  moveitem: b => { if (!keepItem()) return; const { k, i, head } = editing, a = draft[k], j = i + +b.dataset.d; [a[i], a[j]] = [a[j], a[i]]; drawForm(); itemSheet(k, j, head); },
  dropitem: () => { const { k, i } = editing, [l] = draft[k].splice(i, 1); dirty = true; sheet.close(); drawForm(); toast('Usunięto.', () => { draft[k].splice(i, 0, l); drawForm(); }); },
  unit: b => { const q = $('[name=q]', sheet), v = b.dataset.v, s = q.value.trim(); q.value = /^[½¼¾]$/.test(v) ? (/^\d+$/.test(s) ? s + v : v + s.replace(/^[\d.,½¼¾\s]+/, ' ')) : (s.match(/^[\d.,½¼¾\s–-]+/)?.[0].trim() || '1') + ' ' + v; },
  fillservings: () => $('[name=servings]', full).focus(),
  showscan: () => openSheet('Twoje zdjęcie', `<div class="scans">${scanUrls.map(u => `<img src="${u}" alt="Zdjęcie źródłowe">`).join('')}</div>`),
  addpage: () => choose('page'),
  page: b => { const i = +b.dataset.i; openSheet('Zdjęcie źródłowe', `<button class="zoom" data-act="zoom" aria-label="Powiększ lub pomniejsz"><img src="${pages[i]}" alt="Zdjęcie źródłowe"></button><p class="hint">Dotknij zdjęcia, aby je powiększyć.</p><button class="btn danger" data-act="droppage" data-i="${i}">Usuń to zdjęcie</button>`); },
  zoom: (b, e) => { const im = $('img', b), q = im.getBoundingClientRect(), x = (e.clientX - q.left) / q.width, y = (e.clientY - q.top) / q.height, big = b.classList.toggle('big'), n = im.getBoundingClientRect(); if (big) { b.scrollLeft = x * n.width - b.clientWidth / 2; b.scrollTop = y * n.height - b.clientHeight / 2; } },
  droppage: async b => { const r = current(), old = pages; sheet.close(); if (await changePages(r, old.filter((_, i) => i !== +b.dataset.i))) toast('Usunięto zdjęcie.', () => changePages(r, old)); },
  srclink: () => { const u = current().url; openSheet('Link do źródła', `<form data-form="srclink" novalidate><label class="f">Adres strony<input name="url" type="url" inputmode="url" value="${esc(u || '')}" placeholder="https://" autocomplete="off" autocapitalize="off"></label><button class="btn main">Zapisz link</button></form>${u ? '<button class="btn danger" data-act="droplink">Usuń link</button>' : ''}`); if (!u) $('input', sheet).focus(); },
  droplink: () => setLink(null),
  sharepdf: () => share(pdf), delkey: () => { setting('gemini', ''); settingsSheet(); toast('Gemini wyłączony, klucz usunięty z telefonu.'); },
  export: async () => { let src = {}; try { src = Object.fromEntries((await sources('readonly', s => s.getAll())).map(x => [x.id, x.pages])); } catch { return toast('Nie udało się odczytać zdjęć źródłowych. Spróbuj ponownie.'); }
    const d = new Date().toLocaleDateString('sv'); if (await share(new File([JSON.stringify({ app: 'przepisy', recipes: recipes.map(r => ({ ...r, sources: src[r.id] })) })], `przepisy-${d}.json`, { type: 'application/json' }))) sheet.close(); }
};
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b || b.disabled) return;
  if (b.dataset.act === 'home') { e.preventDefault(); location.hash = ''; return; }
  acts[b.dataset.act]?.(b, e);
});
document.addEventListener('input', e => {
  if (e.target.id === 'range') setScale(+e.target.value);
  if (e.target.id === 'q') { query = e.target.value; $('#grid').innerHTML = cards(); }
  if (e.target.name === 'format') setting('format', e.target.value);
});
document.addEventListener('submit', e => {
  e.preventDefault(); const f = e.target, d = new FormData(f);
  ({
    recipe: () => submitRecipe(f), item: () => { if (keepItem()) sheet.close(); else toast('Wpisz treść albo usuń ten wiersz.'); },
    link: () => { const raw = d.get('url'), u = cleanUrl(raw); u ? read(p => fromLink(u, ai(), p), m => linkSheet(u, m)) : linkSheet(raw, 'To nie wygląda na adres strony.'); },
    made: async () => { const k = d.get('day'), { id } = current(); if (!goodDay(k)) return toast('Wybierz dzisiejszy albo wcześniejszy dzień.'); if (await addMade(id, k)) { sheet.close(); toast('Zapisano dzień.'); } },
    srclink: () => { const u = cleanUrl(d.get('url')); u ? setLink(u) : toast('To nie wygląda na adres strony.'); },
    paste: () => { const t = d.get('text'); read(p => fromText(t, ai(), p), m => pasteSheet(t, m)); },
    key: async () => {
      const k = d.get('key').replace(/\s+/g, ''), b = $('.main', f); if (k.length < 20) return toast('To nie wygląda na cały klucz. Skopiuj go jeszcze raz.');
      b.disabled = true; b.textContent = 'Sprawdzam…'; const err = await checkKey(k); if (!f.isConnected) return;
      if (err) { b.disabled = false; b.textContent = 'Sprawdź i włącz'; return toast(err.replace(' w ustawieniach', '')); }
      setting('gemini', k); settingsSheet(); toast('Gemini włączony.');
    },
    book: () => { const ids = d.getAll('r'), t = d.get('title').trim() || 'Książka kucharska'; if (!ids.length) return toast('Zaznacz choć jeden przepis.'); setting('tytul', t);
      const l = recipes.filter(r => ids.includes(r.id)).sort((a, b) => CATEGORIES.indexOf(a.category) - CATEGORIES.indexOf(b.category) || a.title.localeCompare(b.title, 'pl'));
      runPdf(l.map(r => ({ recipe: r, servings: r.servings })), { title: t, format: d.get('format'), book: true }, t); },
    one: () => { const r = current(); runPdf([{ recipe: r, factor: factorOf(r), servings: r.servings && (scale[r.id] ?? r.servings) }], { title: r.title, format: d.get('format') }, r.title); }
  })[f.dataset.form]?.();
});

/* ---------- Start ---------- */
setting('klucz', ''); setting('model', ''); // po dawnym płatnym odczycie
try { recipes = await store('readonly', s => s.getAll()); byDate();
  // Jednorazowo: sosy dodane, zanim powstała ich kategoria
  if (!setting('sosy')) { for (const r of recipes) if (r.category !== 'Sosy' && guessCategory(r.title) === 'Sosy') await save({ ...r, category: 'Sosy' }); setting('sosy', '1'); }
  // Zdjęcia źródłowe usuniętych przepisów (do tej pory działało „Cofnij”)
  sources('readonly', s => s.getAllKeys()).then(ids => { const gone = ids.filter(id => !recipes.some(r => r.id === id)); if (gone.length) return sources('readwrite', s => { gone.forEach(id => s.delete(id)); }); }).catch(() => {});
} catch { toast('Pamięć przeglądarki jest zablokowana, więc przepisy się nie zapiszą.'); }
render();
if ('serviceWorker' in navigator) {
  const had = navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) { stale = true; update(); } });
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(reg => document.addEventListener('visibilitychange', () => { if (!document.hidden) { reg.update().catch(() => {}); update(); } })).catch(() => {});
}
