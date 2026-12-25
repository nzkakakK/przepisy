/* Ilustracje jedzenia: jeden styl (płaskie kolory, ciemny kontur), rysowane jako SVG. */
const K = '#17382c', R = '#f4472b', Y = '#ffc72c', G = '#2fae62', L = '#a8dc5a', W = '#fff', C = '#ffe9b8', B = '#e39a47', D = '#8a4b2a', P = '#ff9fc4', O = '#ff8a2a';
const p = (d, f = 'none', x = '') => `<path d="${d}" fill="${f}" ${x}/>`, c = (x, y, r, f) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}"/>`, e = (x, y, a, b, f) => `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${f}"/>`;
const ART = {
  pizza: p('M9 17Q32 4 55 17L33 58q-1.5 2.5-3 0z', Y) + p('M7 20Q5 14 10 12 32 1 54 12q5 2 3 8-3 3-6 1Q32 12 13 21q-4 2-6-1z', B) + c(25, 26, 4.5, R) + c(40, 27, 4.5, R) + c(32, 41, 4, R) + p('M31 31q4-4 7 1-4 3-7-1z', G),
  burger: p('M8 28Q9 9 32 9t24 19z', B) + p('M22 17l2 1M32 14l2 1M42 18l2 1M29 21l2 1', 'none', 'stroke="#fff4d6"') + p('M6 32q4-5 8.5 0t8.5 0 9 0 9 0 8.5 0 8.5 0l-2 6H8z', L) + p('M10 36h44l-9 7-6-7z', Y) + p('M8 38h48q2 9-5 9H13q-7 0-5-9z', D) + p('M10 47h44q0 9-9 9H19q-9 0-9-9z', B),
  fries: p('M17 30L13 11l6-1 3 18zM24 28l-1-21h6l1 21zM32 28l2-22 6 1-2 22zM40 29l5-19 6 2-6 20z', Y) + p('M11 27q10 8 21 8t21-8l-5 29q0 2-3 2H19q-3 0-3-2z', R) + p('M25 45q7 6 14 0', 'none', 'stroke="#fff"'),
  pasta: p('M11 33q-2-12 8-12 1-9 12-8 9-4 14 4 11 0 8 16z', Y) + p('M17 32q-1-7 5-6t4 6M27 31q-3-10 5-11t6 10M39 32q-1-8 5-8t4 8M25 19q5-2 8 1') + c(28, 17, 4.5, R) + c(39, 21, 4.5, R) + p('M33 12q1-6 8-6-1 7-8 6z', G) + p('M6 32h52q0 15-13 22H19Q6 47 6 32z', W) + p('M12 40h40', 'none', `stroke="${R}"`),
  soup: p('M23 17q-4-5 0-10M33 17q-4-5 0-10M43 17q-4-5 0-10') + e(32, 30, 26, 8, O) + p('M22 29q4-3 7 0M36 31q3-3 7-1', 'none', `stroke="${W}"`) + p('M6 30q0 8 26 8t26-8q0 17-14 24H20Q6 47 6 30z', G),
  salad: p('M9 33Q6 20 17 21q1-12 13-9 9-8 15 3 13-1 10 18z', L) + p('M20 31q-1-6-5-8M33 31q0-9-4-13M45 31q0-7 4-10') + c(25, 26, 5, R) + c(41, 26, 5, R) + p('M6 33h52q0 14-13 22H19Q6 47 6 33z', P),
  avocado: p('M32 5q8 0 11 12 2 7 7 14 5 9 0 17-6 11-18 11T14 48q-5-8 0-17 5-7 7-14Q24 5 32 5z', G) + p('M32 12q5 0 6.5 8 2 8 6 14 4 7 0 12-4 7-12.5 7T19.5 46q-4-5 0-12 4-6 6-14Q27 12 32 12z', '#e6f3a3') + c(32, 41, 8, D),
  egg: p('M20 12q9-8 19-2 7 4 12 10 9 10 3 20-3 5-10 6-3 9-14 8-8 0-11-6-13-2-13-14 0-7 6-11 2-7 8-11z', W) + c(32, 31, 10, Y) + p('M27 29q1-4 5-4', 'none', 'stroke="#fff"'),
  pancakes: e(32, 50, 27, 6, W) + p('M9 42h46v4q0 5-23 5T9 46zM9 35h46v5q0 5-23 5T9 40z', B) + p('M9 32q0-7 23-7t23 7v2q0 6-23 6T9 34z', '#f3b765') + p('M17 30q4-4 15-4t16 4q2 3-2 3-2 0-2 4t-3 4-3-5-5-3-4 2-5 0-4 3-4-3 0-5z', R) + p('M26 18h12v8q-6 3-12 0z', C),
  cake: p('M13 36h38l-5 20q0 2-3 2H21q-3 0-3-2z', '#7fd3ef') + p('M23 38l2 18M32 38v18M41 38l-2 18') + p('M10 36q-4-9 5-12 1-9 11-9 4-6 11-2 9 1 10 10 11 3 7 13z', P) + c(33, 10, 5, R) + p('M22 26l2 2M34 22l1 3M43 29l-2 2', 'none', `stroke="${W}"`),
  bread: p('M9 45Q3 38 8 28 16 12 34 11t23 13q3 10-5 16-8 12-24 14T9 45z', B) + p('M20 24q7 3 8 12M31 18q7 4 8 13M42 16q6 4 6 11', 'none', 'stroke="#fff0cf"'),
  drink: p('M38 21L45 5h8') + p('M13 20h38l-5 36q0 2-3 2H21q-3 0-3-2z', W) + p('M15 30h34l-4 24H20z', Y) + p('M27 38l6-2 2 6-6 2zM35 46l5-3 3 5-5 3z', W) + c(15, 19, 8, L) + p('M15 12v14M8 19h14M10 14l10 10M20 14L10 24', 'none', `stroke="${W}" stroke-width="1.5"`) + `<circle cx="15" cy="19" r="8" fill="none"/>`,
  jar: p('M14 21h36q4 4 4 9v20q0 8-8 8H18q-8 0-8-8V30q0-5 4-9z', R) + p('M15 8h34q2 0 2 2v9q0 2-2 2H15q-2 0-2-2v-9q0-2 2-2z', G) + p('M10 32h44v15H10z', W) + p('M32 44q-7-4-6-7 2-4 6 0 4-4 6 0 1 3-6 7z', R),
  broccoli: p('M25 34h14l-1 14q5 2 4 9H22q-1-7 4-9z', L) + p('M12 35q-8-3-5-11 2-5 7-5 1-11 12-11 4-5 11-2 8 1 9 9 10 0 11 9 0 10-9 11-4 6-10 2-6 5-12 0-8 5-14-2z', G) + p('M20 22q2-4 6-3M35 17q4-1 6 3M27 30q4 2 7-1'),
  tomato: p('M32 17q24-5 25 17-1 22-25 23Q8 56 7 34 8 12 32 17z', R) + p('M32 18q-9 7-14 1 5-3 9-4-3-5-2-8 5 1 7 5 3-6 8-6 0 5-3 8 6 1 9 5-7 5-14-1z', G) + p('M15 34q0-6 5-8', 'none', 'stroke="#fff"'),
  fish: p('M6 33q12-19 32-16 6 1 11 8l10-7q-4 14 0 28l-10-8q-6 9-17 10Q15 49 6 33z', '#ff9b7c') + p('M22 21q7 12 0 25M33 26q4 7 0 14') + c(15, 31, 2, K)
};
const COLOR = { pizza: 'pink', burger: 'sky', fries: 'lime', pasta: 'tomato', soup: 'yolk', salad: 'yolk', avocado: 'pink', egg: 'tomato', pancakes: 'sky', cake: 'yolk', bread: 'lime', drink: 'pink', jar: 'lime', broccoli: 'yolk', tomato: 'lime', fish: 'sky' };
export const HEX = { pink: '#ffc4db', sky: '#b5e5f7', lime: '#cdee86', yolk: '#ffd95a', tomato: '#ff8d72' };
const svg = (k, size) => `<svg class="food" viewBox="0 0 64 64" ${size ? `xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"` : 'aria-hidden="true"'}><g stroke="${K}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round">${ART[k]}</g></svg>`;
export const food = k => svg(k), foodUri = (k, size = 512) => 'data:image/svg+xml,' + encodeURIComponent(svg(k, size)), foods = Object.keys(ART);

const WORDS = [['pizza', /pizz|calzone|focacc/], ['burger', /burger|kanapk|tost|wrap|kebab/], ['fries', /frytk|ziemnia|batat|placki z/], ['pasta', /makaron|spag|pasta |penne|lasag|tagliat|carbonar|bologn|ramen|noodle|kluski|gnocchi/],
  ['soup', /zup|rosol|barszcz|zurek|krem z|gulasz|curry|bigos|chili/], ['pancakes', /nalesni|pancake|placki|placuszk|racuch|gofr/], ['cake', /muffin|babeczk|tort|sernik|deser|lody|tiramisu|krem|brown/], ['bread', /chleb|bulk|bagiet|rogal|croiss|szarlot|ciast|drozdz|piernik/],
  ['fish', /ryb|losos|dorsz|sushi|tunczyk|krewet/], ['egg', /jaj|omlet|szakszuk|frittat/], ['avocado', /awokado|guacamole|hummus/], ['salad', /salat|surowk|bowl/], ['drink', /koktajl|smoothie|lemoniad|kompot|herbat|napoj|drink|sok /], ['jar', /dzem|konfitur|ogork|marynow|kiszon|pesto|sos /], ['broccoli', /broku|wega|wege|warzyw|kalafior/], ['tomato', /pomidor|leczo|papryk/]];
const BY_CAT = { 'Śniadania': 'egg', 'Zupy': 'soup', 'Dania główne': 'pasta', 'Sałatki': 'salad', 'Przekąski': 'fries', 'Desery': 'cake', 'Wypieki': 'bread', 'Napoje': 'drink', 'Przetwory': 'jar', 'Inne': 'avocado' };
export const catFood = c => BY_CAT[c] || 'avocado';
/** Motyw dla przepisu: najpierw nazwa, potem kategoria. */
export function motif(r) {
  const t = r.title.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ł/g, 'l') + ' ';
  const k = WORDS.find(([, re]) => re.test(t))?.[0] || catFood(r.category);
  return { k, color: COLOR[k] };
}
