import test from 'node:test'; import assert from 'node:assert/strict'; import * as K from '../public/core.js';
const B = o => K.cleanBook({ id: 'buch01', title: 'Momo', author: 'Michael Ende', pages: 300, ...o });
test('Prüfen: nur Bekanntes kommt durch', () => {
  const b = B({ x: 1, stars: 9, page: 999, cover: '../x', tone: 'red', done: ['2026-02-31x', '2026-05-01'], genre: 'Quatsch' }); assert.deepEqual([b.x, b.stars, b.page, b.cover, b.tone, b.genre, b.done], [undefined, 5, 300, '', '', '', ['', '2026-05-01']]);
  assert.deepEqual(B({ state: 'gelesen' }).done, ['']); assert.throws(() => K.cleanBook({ id: 'buch01', title: ' ' })); assert.throws(() => K.cleanBook({ id: 'A', title: 'x' })); assert.throws(() => K.cleanLog({ book: 'buch01', day: 'x' })); assert.equal(K.cleanLog({ book: 'buch01', day: '2026-05-01', pages: 5 }).id, 'buch01-20260501');
});
test('Fortschritt: Tagesseiten summieren sich, Korrektur nimmt sie zurück', () => {
  let { book, log } = K.advance(B({ state: 'will' }), 40, '2026-05-01'); assert.deepEqual([book.state, book.page, book.start, log.pages], ['liest', 40, '2026-05-01', 40]);
  ({ book, log } = K.advance(book, 60, '2026-05-01', log, 30)); assert.deepEqual([log.pages, log.min], [60, 30]); ({ book, log } = K.advance(book, 50, '2026-05-01', log)); assert.equal(log.pages, 50); assert.equal(K.advance(book, 9999, '2026-05-02').book.page, 300);
  const f = K.finish(book, '2026-05-03'); assert.equal(K.readPages(f), 300); const re = K.move(f, 'liest', '2026-06-01'); assert.deepEqual([re.page, K.times(re), K.readPages({ ...re, page: 20 })], [0, 1, 320]);
});
test('Serie zählt bis gestern weiter und bricht danach', () => {
  const d = new Set(['2026-02-27', '2026-02-28', '2026-03-01', '2026-01-01']); assert.deepEqual(K.streak(d, '2026-03-01'), { now: 3, best: 3, today: true }); assert.deepEqual(K.streak(d, '2026-03-02'), { now: 3, best: 3, today: false }); assert.equal(K.streak(d, '2026-03-03').now, 0);
  assert.equal(K.monday('2026-03-01'), '2026-02-23'); assert.equal(K.monday('2026-03-02'), '2026-03-02');
});
test('Statistik: Jahre, Monate, ohne Datum', () => {
  const l = [B({ state: 'gelesen', done: ['2025-03-01', '2026-03-02'], stars: 4, genre: 'Roman' }), B({ id: 'buch02', title: 'B', state: 'gelesen', pages: 100, start: '2026-03-01', done: ['2026-03-03'], stars: 5 }), B({ id: 'buch03', title: 'C', state: 'gelesen', done: [''] }), B({ id: 'buch04', title: 'D', state: 'will' })], s = K.stats(l, [], '2026'), a = K.stats(l, []);
  assert.deepEqual([s.books, s.pages, s.months[2], s.avgStars, s.avgDays, s.longest.title, s.shortest.title], [2, 400, { n: 2, pages: 400 }, 4.5, 3, 'Momo', 'B']); assert.deepEqual([a.books, a.undated], [4, 1]); assert.deepEqual(K.years(l), ['2026', '2025']); assert.equal(K.stats([], []).books, 0);
});
test('Punkte und Lesezeichen', () => {
  const g0 = K.game([], [], '2026-05-05'); assert.deepEqual([g0.xp, g0.level, g0.quests.length], [0, 1, 3]); const g = K.game([B({ state: 'gelesen', done: ['2026-05-04'] })], [], '2026-05-05'); assert.equal(g.badges.find(b => b.id === 'b1').got, true); assert.ok(g.xp >= 450); assert.equal(g.level, 2); assert.equal(g.streak.now, 1);
  assert.equal(new Set(g.badges.map(b => b.id)).size, g.badges.length); for (let i = 0; i < 60; i++) for (const q of K.quests(K.plus('2026-01-05', i * 7))) assert.ok(q.name && q.of > 0);
});
test('Ansicht: nur bekannte, sonst gilt der Standard', () => { assert.equal(K.cleanSet({ view: 'fotos' }).view, 'fotos'); for (const view of ['x', 'constructor', undefined]) assert.equal(K.cleanSet({ view }).view, ''); assert.ok(K.VIEWS[K.VIEW]); });
test('Beispielbücher sind vollständig und gültig', async () => { const l = JSON.parse(await (await import('node:fs/promises')).readFile(new URL('../public/beispiele.json', import.meta.url))); assert.equal(l.length, 50); assert.equal(new Set(l.map(b => b.id)).size, 50); for (const b of l) { const c = K.cleanBook(b); for (const k of ['title', 'author', 'pages', 'cover', 'genre', 'state', 'year']) assert.equal(c[k], b[k], b.title + ' ' + k); assert.ok(c.pages && c.cover && /^beispiel\d\d$/.test(b.id)); } });
test('Buchrücken: schräges Viereck wird gerade', async () => {
  const R = await import('../public/ruecken.js'), q = [[10, 5], [40, 12], [44, 90], [6, 96]], m = R.mapper(q); [[0, 0], [1, 0], [1, 1], [0, 1]].forEach(([u, v], i) => m(u, v).forEach((x, k) => assert.ok(Math.abs(x - q[i][k]) < 1e-6)));
  assert.ok(R.convex(q)); assert.ok(!R.convex([q[1], q[0], q[2], q[3]])); assert.equal(R.size([[0, 0], [100, 0], [100, 500], [0, 500]]).wide, 20);
  const W = 60, H = 100, data = new Uint8ClampedArray(W * H * 4); for (let i = 0; i < W * H; i++) data[i * 4] = i % W < 30 ? 0 : 200; const o = R.straight({ data, width: W, height: H }, [[20, 0], [40, 0], [40, 100], [20, 100]], 20, 50); assert.deepEqual([o[8], o[17 * 4], o[3]], [0, 200, 255]);
  const id = 'eig-' + 'a'.repeat(32); assert.deepEqual([B({ back: id, wide: 18 }).back, B({ back: 'ol-5' }).back, B({ wide: 900 }).wide <= 60], [id, '', true]);
});
test('Wrapped: nur das eine Jahr, leere Seiten entfallen', () => {
  const l = [B({ id: 'aaaaaa', state: 'gelesen', done: ['2026-03-05'], stars: 5, genre: 'Fantasy' }), B({ id: 'bbbbbb', state: 'gelesen', done: ['2025-02-01', '2026-03-20'], stars: 3, genre: 'Fantasy' }), B({ id: 'cccccc', state: 'gelesen', done: ['2026-05-01'], stars: 4, author: 'X' }), B({ id: 'dddddd', state: 'gelesen', done: ['2025-05-01'], stars: 5 }), B({ id: 'eeeeee', state: 'gelesen' })], w = K.wrapped(l, [], '2026', '2026-12-31', 3);
  assert.deepEqual([w.books, w.pages, w.month.i, w.month.n, w.author.name, w.author.books.length, w.best.map(b => b.id), w.type.name, w.goal, w.open], [3, 900, 2, 2, 'Michael Ende', 2, ['aaaaaa', 'cccccc'], 'Das Drachenherz', 3, false]);
  assert.equal(K.wrapped(l, [], '2024', '2026-12-31'), null); const o = K.wrapped(l, [], '2025', '2026-01-10', 3); assert.deepEqual([o.books, o.goal, o.days, o.dots.length], [2, 0, 0, 0]);
  const logs = ['01', '02', '03', '05', '06'].map(d => K.cleanLog({ book: 'aaaaaa', day: '2026-03-' + d, pages: 9 })), z = K.wrapped(l, logs, '2026', '2027-01-02'); assert.deepEqual([z.days, z.streak, z.dots.length], [5, 3, 365]); for (const g of K.GENRES) assert.ok(K.wrapped([{ ...l[0], genre: g }], [], '2026', '2026-12-31').type.text);
});
