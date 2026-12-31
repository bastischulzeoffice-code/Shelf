// Alle Regeln: Prüfen, Fortschritt, Statistik, Punkte. Läuft im Browser und auf dem Server, getestet in test/core.test.mjs.
export class Bad extends Error { constructor(code = 'invalid') { super(code); this.code = code; } }
export const STATES = { liest: 'Lese ich', gelesen: 'Gelesen', will: 'Will ich lesen', weg: 'Abgebrochen' };
export const GENRES = ['Roman', 'Krimi und Thriller', 'Fantasy', 'Science-Fiction', 'Liebe', 'Historisch', 'Horror', 'Kinder und Jugend', 'Comic und Manga', 'Biografie', 'Sachbuch', 'Ratgeber', 'Lyrik und Drama', 'Anderes'];
// Ansichten der Regalseite. VIEW gilt für alle, die in den Einstellungen nichts gewählt haben.
export const VIEWS = { regal: 'Regal', fotos: 'Fotos' }, VIEW = 'regal';
export const DAY = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/, ID = /^[a-z0-9]{6,24}$/, COVER = /^(ol-\d{1,12}|isbn-\d{9}[\dX]|isbn-\d{13}|eig-[0-9a-f]{32})$/;
const text = (v, n) => typeof v === 'string' ? v.replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f]/g, '').trim().slice(0, n) : '';
const int = (v, lo, hi) => { const n = Math.round(+v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : lo; };
const day = v => typeof v === 'string' && DAY.test(v) && !Number.isNaN(Date.parse(v)) ? v : '';

// ---- Prüfen: gespeichert wird nur, was hier herauskommt ----
export function cleanBook(b) {
  if (!b || typeof b !== 'object' || !ID.test(b.id)) throw new Bad(); const title = text(b.title, 200); if (!title) throw new Bad('title');
  const state = b.state in STATES ? b.state : 'will', pages = int(b.pages, 0, 20000), done = (Array.isArray(b.done) ? b.done : []).slice(0, 50).map(day).sort();
  if (state === 'gelesen' && !done.length) done.push(''); // '' = gelesen, Datum unbekannt
  return { id: b.id, title, author: text(b.author, 200), year: int(b.year, 0, 2200), pages, isbn: /^(\d{9}[\dX]|\d{13})$/.test(b.isbn) ? b.isbn : '', cover: COVER.test(b.cover) ? b.cover : '', back: /^eig-[0-9a-f]{32}$/.test(b.back) ? b.back : '', wide: int(b.wide, 0, 60), tone: /^#[0-9a-f]{6}$/.test(b.tone) ? b.tone : '', genre: GENRES.includes(b.genre) ? b.genre : '',
    state, page: int(b.page, 0, pages || 20000), start: day(b.start), done, stars: int(b.stars, 0, 5), note: text(b.note, 5000), at: int(b.at, 0, 1e14) };
}
export const logId = (book, d) => book + '-' + d.replaceAll('-', '');
export function cleanLog(l) { if (!l || !ID.test(l.book) || !day(l.day)) throw new Bad(); return { id: logId(l.book, l.day), book: l.book, day: l.day, pages: int(l.pages, 0, 5000), min: int(l.min, 0, 1440) }; }
export function cleanSet(s) { if (!s || typeof s !== 'object') throw new Bad(); return { id: 'ich', name: text(s.name, 40), goal: int(s.goal, 0, 999), daily: int(s.daily, 0, 2000), view: Object.hasOwn(VIEWS, s.view) ? s.view : '', seen: [...new Set((Array.isArray(s.seen) ? s.seen : []).filter(x => typeof x === 'string' && /^[a-z0-9-]{1,24}$/.test(x)))].slice(0, 200) }; }
export const CLEAN = { book: cleanBook, log: cleanLog, set: cleanSet };

// ---- Tage und Wochen ----
export const plus = (d, n) => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
export const between = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
export const monday = d => plus(d, -((new Date(d + 'T12:00:00Z').getUTCDay() + 6) % 7));

// ---- Fortschritt ----
// Neuer Stand im Buch: liefert das geänderte Buch und den Eintrag des Tages. Rückwärts korrigiert auch den heutigen Eintrag.
export function advance(book, page, d, old, min = 0) {
  const top = book.pages || 20000, to = Math.min(top, Math.max(0, Math.round(page) || 0)), was = book.state === 'gelesen' ? 0 : book.page;
  const log = { id: logId(book.id, d), book: book.id, day: d, pages: Math.max(0, (old?.pages || 0) + to - was), min: (old?.min || 0) + Math.max(0, Math.round(min)) };
  return { book: { ...book, state: 'liest', page: to, start: book.start || d }, log };
}
export const finish = (book, d) => ({ ...book, state: 'gelesen', page: book.pages, done: [...book.done, d] });
// Vom Regal in einen anderen Zustand, ohne Fortschritt zu zählen. „Noch mal lesen“ behält die früheren Male.
export function move(book, state, d) {
  if (state === 'liest') return { ...book, state, page: book.state === 'gelesen' ? 0 : book.page, start: book.state === 'weg' && book.start ? book.start : d };
  if (state === 'gelesen') return finish(book, d);
  return { ...book, state };
}
export const times = b => b.state === 'gelesen' ? Math.max(1, b.done.length) : b.done.length;
export const readPages = b => times(b) * b.pages + (b.state === 'liest' || b.state === 'weg' ? b.page : 0);

// ---- Serie ----
export function readDays(books, logs) { const s = new Set(); for (const l of logs) if (l.pages || l.min) s.add(l.day); for (const b of books) for (const d of b.done) if (d) s.add(d); return s; }
export function streak(days, today) {
  let n = 0, d = days.has(today) ? today : plus(today, -1); while (days.has(d)) { n++; d = plus(d, -1); }
  let best = 0, run = 0, last = ''; for (const x of [...days].sort()) { run = last && plus(last, 1) === x ? run + 1 : 1; best = Math.max(best, run); last = x; }
  return { now: n, best, today: days.has(today) };
}

// ---- Wochenaufgaben: für alle gleich, aus der Nummer der Woche ----
export function quests(week) {
  const n = Math.round(Date.parse(week) / 6048e5);
  return [{ k: 'pages', of: [100, 150, 200][n % 3], name: x => `${x} Seiten lesen` }, { k: 'days', of: [3, 4, 5][(n >> 1) % 3], name: x => `An ${x} Tagen lesen` },
    [{ k: 'done', of: 1, name: () => 'Ein Buch auslesen' }, { k: 'big', of: 40, name: x => `${x} Seiten an einem Tag` }, { k: 'min', of: 90, name: x => `${x} Minuten mit der Leseuhr` }][n % 3]].map(q => ({ ...q, name: q.name(q.of) }));
}
export function weekOf(books, logs, week) {
  const end = plus(week, 7), inn = d => d >= week && d < end, ls = logs.filter(l => inn(l.day)), per = {}; for (const l of ls) per[l.day] = (per[l.day] || 0) + l.pages;
  return { pages: ls.reduce((n, l) => n + l.pages, 0), min: ls.reduce((n, l) => n + l.min, 0), days: [...readDays(books, ls)].filter(inn).length, done: books.reduce((n, b) => n + b.done.filter(inn).length, 0), big: Math.max(0, ...Object.values(per)) };
}
const QXP = 40;

// ---- Erfolge, Punkte, Level ----
export function badges(books, logs, days, today) {
  const read = books.filter(b => times(b)), n = read.reduce((s, b) => s + times(b), 0), pages = books.reduce((s, b) => s + readPages(b), 0), st = streak(days, today), per = {}; for (const l of logs) per[l.day] = (per[l.day] || 0) + l.pages;
  const by = f => { const c = {}; for (const b of read) { const k = f(b); if (k) c[k] = (c[k] || 0) + 1; } return Object.values(c); }, max = a => Math.max(0, ...a), mins = logs.reduce((s, l) => s + l.min, 0), month = {}; for (const b of books) for (const d of b.done) if (d) month[d.slice(0, 7)] = (month[d.slice(0, 7)] || 0) + 1;
  const B = (id, name, text, v, of) => ({ id, name, text, n: Math.min(v, of), of, got: v >= of });
  return [
    B('b1', 'Erstes Buch', 'Lies ein Buch aus', n, 1), B('b10', 'Zehn Bücher', 'Lies 10 Bücher aus', n, 10), B('b25', 'Volles Brett', 'Lies 25 Bücher aus', n, 25), B('b50', 'Volles Regal', 'Lies 50 Bücher aus', n, 50), B('b100', 'Bibliothek', 'Lies 100 Bücher aus', n, 100),
    B('s7', 'Eine Woche am Stück', 'Lies 7 Tage hintereinander', st.best, 7), B('s30', 'Ein Monat am Stück', 'Lies 30 Tage hintereinander', st.best, 30), B('s100', 'Hundert Tage', 'Lies 100 Tage hintereinander', st.best, 100),
    B('p1000', '1.000 Seiten', 'Lies insgesamt 1.000 Seiten', pages, 1000), B('p10000', '10.000 Seiten', 'Lies insgesamt 10.000 Seiten', pages, 10000), B('p50000', '50.000 Seiten', 'Lies insgesamt 50.000 Seiten', pages, 50000),
    B('d100', 'Lange Nacht', 'Lies 100 Seiten an einem Tag', max(Object.values(per)), 100), B('m4', 'Voller Monat', 'Lies 4 Bücher in einem Monat aus', max(Object.values(month)), 4), B('w600', 'Wälzer', 'Lies ein Buch mit 600 Seiten', max(read.map(b => b.pages)), 600),
    B('g5', 'Querbeet', 'Lies Bücher aus 5 Genres', by(b => b.genre).length, 5), B('a3', 'Stammgast', 'Lies 3 Bücher von derselben Person', max(by(b => b.author.toLowerCase())), 3), B('r2', 'Wiedersehen', 'Lies ein Buch zum zweiten Mal', max(read.map(times)), 2), B('k10', 'Kritik', 'Bewerte 10 Bücher', books.filter(b => b.stars).length, 10), B('t10', 'Zehn Stunden', 'Lies 10 Stunden mit der Leseuhr', Math.floor(mins / 60), 10), B('y1900', 'Klassiker', 'Lies ein Buch von vor 1900', read.some(b => b.year > 0 && b.year < 1900) ? 1 : 0, 1)
  ];
}
const total = l => 100 * l * (l - 1); // Punkte, ab denen Level l gilt
export function game(books, logs, today) {
  const days = readDays(books, logs), list = badges(books, logs, days, today), week = monday(today), weeks = new Set([...days].map(monday)); let solved = 0;
  for (const w of weeks) { const v = weekOf(books, logs, w); solved += quests(w).filter(q => v[q.k] >= q.of).length; }
  const now = weekOf(books, logs, week), xp = books.reduce((s, b) => s + readPages(b) + 50 * times(b), 0) + list.filter(b => b.got).length * 100 + solved * QXP;
  let level = 1; while (total(level + 1) <= xp) level++;
  return { xp, level, from: total(level), to: total(level + 1), badges: list, streak: streak(days, today), week: now, days, quests: quests(week).map(q => ({ ...q, n: Math.min(now[q.k], q.of), got: now[q.k] >= q.of, xp: QXP })) };
}

// ---- Statistik ---- year = '2026' oder '' für alles
export function stats(books, logs, year = '') {
  const inn = d => year ? d.startsWith(year + '-') : true, runs = books.flatMap(b => (b.state === 'gelesen' && !b.done.length ? [''] : b.done).filter(inn).map((d, i, a) => ({ b, d, last: i === a.length - 1 }))), uniq = [...new Set(runs.map(r => r.b))];
  const months = Array.from({ length: 12 }, () => ({ n: 0, pages: 0 })); for (const { b, d } of runs) if (d) { const m = months[+d.slice(5, 7) - 1]; m.n++; m.pages += b.pages; }
  const rank = f => { const c = {}; for (const b of uniq) { const k = f(b); if (k) c[k] = (c[k] || 0) + 1; } return Object.entries(c).sort((a, z) => z[1] - a[1] || a[0].localeCompare(z[0], 'de')); };
  const ls = logs.filter(l => inn(l.day)), perDay = {}; for (const l of ls) perDay[l.day] = (perDay[l.day] || 0) + l.pages;
  const rated = uniq.filter(b => b.stars), sized = uniq.filter(b => b.pages), span = uniq.filter(b => b.start && b.done.at(-1) >= b.start && inn(b.done.at(-1))).map(b => ({ b, days: between(b.start, b.done.at(-1)) + 1 })), top = [...sized].sort((a, z) => z.pages - a.pages), avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
  return { books: runs.length, pages: runs.reduce((n, r) => n + r.b.pages, 0), months, genres: rank(b => b.genre), authors: rank(b => b.author), stars: [1, 2, 3, 4, 5].map(s => rated.filter(b => b.stars === s).length), avgStars: avg(rated.map(b => b.stars)), avgPages: avg(sized.map(b => b.pages)), avgDays: avg(span.map(s => s.days)), fastest: span.sort((a, z) => a.days - z.days)[0] || null, longest: top[0] || null, shortest: top.length > 1 ? top.at(-1) : null, best: rated.filter(b => b.stars === 5), min: ls.reduce((n, l) => n + l.min, 0), perDay, undated: runs.filter(r => !r.d).length };
}
export const years = books => [...new Set(books.flatMap(b => b.done).filter(Boolean).map(d => d.slice(0, 4)))].sort().reverse();

// ---- Shelf Wrapped: das Lesejahr zum Durchblättern ----
const TYPES = { 'Roman': ['Die Geschichtenseele', 'Du willst wissen, was Menschen bewegt.'], 'Krimi und Thriller': ['Die Spürnase', 'Du ahnst es meistens schon auf Seite 50.'], 'Fantasy': ['Das Drachenherz', 'Andere Welten sind dein zweites Zuhause.'], 'Science-Fiction': ['Der Sternenkopf', 'Du bist gern schon morgen.'], 'Liebe': ['Das große Herz', 'Du liest für das Kribbeln im Bauch.'], 'Historisch': ['Die Zeitreise', 'Dich zieht es dorthin, wo es noch keine Handys gab.'], 'Horror': ['Nerven aus Stahl', 'Du liest auch nachts, wenn es knarrt.'], 'Kinder und Jugend': ['Das junge Herz', 'Gute Geschichten kennen für dich kein Alter.'], 'Comic und Manga': ['Das Bilderauge', 'Du liest auch, was zwischen den Bildern steht.'], 'Biografie': ['Die Menschenkenntnis', 'Echte Leben sind dir spannend genug.'], 'Sachbuch': ['Der Wissensdurst', 'Du schlägst lieber einmal mehr nach.'], 'Ratgeber': ['Der gute Vorsatz', 'Du machst nach dem letzten Kapitel erst richtig los.'], 'Lyrik und Drama': ['Das Sprachgefühl', 'Dir kommt es auf jedes Wort an.'], 'Anderes': ['Der Freigeist', 'Du passt in keine Schublade.'] };
// Papier: zwei Seiten sind ein Blatt, ein Blatt etwa 0,1 mm dick. Zum Vergleich Höhen in cm.
const HIGH = [[10, 'eine Kaffeetasse'], [30, 'ein Schullineal'], [45, 'die Sitzfläche eines Stuhls'], [75, 'ein Esstisch'], [105, 'eine Türklinke'], [200, 'eine Zimmertür'], [305, 'ein Basketballkorb'], [550, 'eine Giraffe']];
export function wrapped(books, logs, year, today, goal = 0) {
  const s = stats(books, logs, year); if (!year || !s.books) return null; const inn = d => d.startsWith(year + '-'), last = b => b.done.filter(inn).at(-1) || '';
  const read = books.filter(last).sort((a, z) => last(z).localeCompare(last(a))), days = new Set(logs.filter(l => inn(l.day) && (l.pages || l.min)).map(l => l.day)), n = s.months.filter(m => m.n).length, i = s.months.reduce((b, m, k, a) => m.n > a[b].n || m.n === a[b].n && m.pages > a[b].pages ? k : b, 0);
  const cm = Math.round(s.pages / 200), [name, k] = s.authors[0] || [], g = s.genres, mixed = g.length >= 5 && g[0][1] / read.length < .25, first = year + '-01-01';
  const [t, x] = mixed ? ['Die bunte Mischung', `${g.length} Genres in einem Jahr, und keins davon gewinnt klar.`] : TYPES[g[0]?.[0]] || ['Der Freigeist', 'Du passt in keine Schublade.'], size = s.avgPages >= 450 ? ' Und dicke Wälzer schrecken dich nicht.' : s.avgPages && s.avgPages <= 220 ? ' Und du magst es kurz und gut.' : '';
  return { year, open: today.startsWith(year) && !today.endsWith('-12-31'), goal: today.startsWith(year) ? goal : 0, books: s.books, pages: s.pages, read, months: s.months, month: n > 1 ? { i, ...s.months[i] } : null, genres: g, author: k > 1 ? { name, books: read.filter(b => b.author === name) } : null, cm, than: HIGH.filter(h => h[0] < cm).at(-1)?.[1] || '',
    days: days.size, streak: streak(days, today).best, min: s.min, dots: days.size < 5 ? [] : Array.from({ length: between(first, year + '-12-31') + 1 }, (_, d) => days.has(plus(first, d))), longest: s.longest, fastest: s.fastest, best: read.filter(b => b.stars >= 4).sort((a, z) => z.stars - a.stars || last(z).localeCompare(last(a))).slice(0, 5), type: { name: t, text: x + size } };
}
