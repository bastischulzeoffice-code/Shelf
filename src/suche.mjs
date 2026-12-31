// Buchvorschläge schon ab ein paar Buchstaben. Quellen ohne Schlüssel: Open Library und Deutsche Nationalbibliothek (DNB).
// Die Quellen sehen nur den Suchtext und unseren Server, nie das Gerät. Getestet in test/suche.test.mjs.
import { GENRES } from '../public/core.js';
export const TABLE = 'CREATE TABLE IF NOT EXISTS such (q TEXT PRIMARY KEY, at INTEGER NOT NULL, d TEXT NOT NULL)';
const KEEP = 14 * 864e5, UA = { 'user-agent': 'Shelf/1.0 (private book shelf)' };
export const fold = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const RULES = [['Comic und Manga', /comic|manga|graphic novel/], ['Kinder und Jugend', /kinder|jugend|juvenile|children|young adult/], ['Krimi und Thriller', /krimi|thriller|detective|mystery|crime|kriminal/], ['Science-Fiction', /science.?fiction|dystop/], ['Fantasy', /fantas|magic|wizard/], ['Horror', /horror|ghost stor/], ['Liebe', /romance|love stor|liebes/], ['Historisch', /historical fiction|historischer roman/], ['Biografie', /biogra|memoir|autobio/], ['Ratgeber', /self-help|ratgeber|cook|koch/], ['Lyrik und Drama', /poetry|lyrik|drama|plays/], ['Roman', /fiction|roman|novel|erzähl|belletristik/], ['Sachbuch', /history|science|psycholog|philosoph|econom|politic|sachbuch|business|geschichte/]];
export const genre = list => { const s = list.join(' | ').toLowerCase(); return RULES.find(([, r]) => r.test(s))?.[0] || ''; };
console.assert(RULES.every(([g]) => GENRES.includes(g)));
const isbn13 = l => (l || []).map(x => String(x).replace(/[^\dX]/gi, '').toUpperCase()).find(x => /^97[89]\d{10}$/.test(x)) || (l || []).map(x => String(x).replace(/[^\dX]/gi, '').toUpperCase()).find(x => /^\d{9}[\dX]$/.test(x)) || '';

export function openlib(d) {
  return (d?.docs || []).map(x => {
    const e = x.editions?.docs?.[0] || {}, title = e.title || x.title; if (!title) return null; const isbn = isbn13(e.isbn) || (e.title ? '' : isbn13(x.isbn)), pic = e.cover_i || x.cover_i;
    return { title: String(title), author: (x.author_name || []).slice(0, 2).join(', '), year: x.first_publish_year || 0, pages: x.number_of_pages_median || 0, isbn, cover: pic > 0 ? 'ol-' + pic : isbn ? 'isbn-' + isbn : '', genre: genre(x.subject || []), hits: x.edition_count || 1 };
  }).filter(Boolean);
}
const unxml = s => s.replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
// MARC21-XML der DNB. Nur gedruckte und digitale Bücher mit Seitenzahl, sonst kämen auch Hörbücher und Noten.
export function dnb(xml) {
  return [...String(xml).matchAll(/<record [^>]*type="Bibliographic"[^>]*>([\s\S]*?)<\/record>/g)].map(([, r]) => {
    const f = t => [...r.matchAll(new RegExp(`<datafield tag="${t}"[^>]*>([\\s\\S]*?)</datafield>`, 'g'))].map(m => m[1]), s = (x, c) => { const m = x && new RegExp(`<subfield code="${c}">([\\s\\S]*?)</subfield>`).exec(x); return m ? unxml(m[1]).replace(/[\u0080-\u009f]/g, '').normalize('NFC').trim() : ''; };
    const t = f(245)[0], title = s(t, 'a').replace(/\s*[\/:;=]\s*$/, ''), part = s(t, 'p'), pages = +(/(\d{2,5})\s*(?:Seiten|S\b)/.exec(s(f(300)[0], 'a'))?.[1] || 0); if (!title || !pages) return null;
    const who = s(f(100)[0], 'a') || f(700).filter(x => s(x, '4') === 'aut').map(x => s(x, 'a'))[0] || '', year = +(/\d{4}/.exec(s(f(264)[0] || f(260)[0], 'c'))?.[0] || 0), isbn = isbn13(f('020').flatMap(x => [s(x, 'a'), s(x, '9')]));
    return { title: (part ? `${title}: ${part}` : title).replace(/\s*\([^()]*\d\)$/, ''), author: who.replace(/^([^,]+),\s*(.+)$/, '$2 $1'), year, pages, isbn, cover: isbn ? 'isbn-' + isbn : '', genre: genre([...f(655), ...f(650), ...f(689)].map(x => s(x, 'a')).concat(s(t, 'b'))), hits: 1 };
  }).filter(Boolean);
}
// Gleiche Bücher aus mehreren Quellen und Ausgaben werden eins. Fehlendes füllt der nächste Treffer auf.
export function merge(q, lists) {
  const f = fold(q), words = f.split(' '), seen = new Map();
  const score = b => { const t = fold(b.title), a = fold(b.author), hay = (t + ' ' + a).split(' '), hit = words.filter(w => hay.some(h => h.startsWith(w))).length; return { hit: hit / words.length, s: hit / words.length * 10 + (t.startsWith(f) ? 4 : t.split(' ').slice(1).join(' ').startsWith(f) ? 3 : 0) + (t === f ? 1 : 0) + Math.min(4, Math.log2(1 + b.hits)) + (b.cover.startsWith('ol-') ? 1.5 : b.cover ? .5 : 0) - (b.author ? 0 : 4) }; };
  for (const b of lists.flat()) {
    const k = fold(b.title).split(' ').slice(0, 8).join(' ') + '|' + (fold(b.author.split(',')[0]).split(' ').at(-1) || ''); let o = seen.get(k); if (!o) seen.set(k, o = { ...b, hits: 0, sizes: [], alt: [], kinds: {} });
    o.hits += b.hits; if (b.pages) o.sizes.push(b.pages); if (b.genre) o.kinds[b.genre] = (o.kinds[b.genre] || 0) + 1; if (b.isbn && !o.alt.includes(b.isbn) && o.alt.length < 5) o.alt.push(b.isbn);
    for (const p of ['isbn', 'year', 'author']) o[p] ||= b[p]; if (b.year && b.year < o.year) o.year = b.year; if (!o.cover || (o.cover.startsWith('isbn') && b.cover.startsWith('ol-'))) o.cover = b.cover || o.cover;
  }
  // Genre: das häufigste, bei Gleichstand das zuerst genannte (DNB). Seitenzahl: mittlere Ausgabe, damit Schulhefte und Großdruck nicht den Ausschlag geben. alt = weitere Ausgaben, falls zur ersten das Cover fehlt.
  for (const o of seen.values()) { o.pages = o.sizes.sort((a, z) => a - z)[o.sizes.length >> 1] || 0; o.genre = Object.entries(o.kinds).sort((a, z) => z[1] - a[1])[0]?.[0] || ''; delete o.sizes; delete o.kinds; o.alt = o.alt.map(i => 'isbn-' + i).filter(c => c !== o.cover); }
  const isbn = /^[\dX]{10,13}$/i.test(q.replace(/[\s-]/g, ''));
  return [...seen.values()].map(b => ({ b, ...score(b) })).filter(x => isbn || x.hit >= .6).sort((a, z) => z.s - a.s).slice(0, 12).map(({ b: { hits, ...b } }) => b);
}
// Die DNB antwortet meist nach einer Sekunde, Open Library manchmal erst nach fünf. Nach slow ms kommt deshalb, was schon da ist, mit more: true.
// Der Rest läuft weiter und liegt bei der nächsten Anfrage im Speicher.
export function suche({ sql, now = Date.now, get, slow = 1200 }) {
  sql(TABLE); const running = new Map();
  const load = async (u, as, ms) => { const r = await get(u, { headers: UA, signal: AbortSignal.timeout(ms) }); if (!r.ok) throw new Error(new URL(u).host + ': ' + r.status); return r[as](); };
  const olUrl = q => 'https://openlibrary.org/search.json?' + new URLSearchParams({ q, lang: 'de', limit: '12', fields: 'title,author_name,first_publish_year,cover_i,number_of_pages_median,edition_count,isbn,subject,editions,editions.title,editions.cover_i,editions.isbn' });
  const dnbUrl = (query, n) => 'https://services.dnb.de/sru/dnb?' + new URLSearchParams({ version: '1.1', operation: 'searchRetrieve', recordSchema: 'MARC21-xml', maximumRecords: String(n), query: query + ' and MAT=books' });
  function start(q, f) {
    const num = q.replace(/[\s-]/g, '').toUpperCase(), isbn = /^(\d{9}[\dX]|\d{13})$/.test(num) ? num : '', w = f.split(' '), end = w.at(-1), rest = w.slice(0, -1), dn = (u, n) => load(dnbUrl(u, n), 'text', 9000).then(dnb), all = [...rest.map(x => 'WOE=' + x), `WOE=${end}*`].join(' and ');
    // DNB zweimal: Titel, die so weitergehen, und alles mit diesen Wörtern (auch Namen).
    const jobs = isbn ? [dn('NUM=' + isbn, 5), load(olUrl('isbn:' + isbn), 'json', 9000).then(openlib)] : [dn(rest.length ? `TIT="${rest.join(' ')}" and TIT=${end}*` : `TST=${end}*`, 60), end.length > 1 || rest.length ? dn(all, 40) : [], load(olUrl([...rest, end + '*'].join(' ')), 'json', 9000).then(openlib)];
    const got = [], run = { got, first: Promise.all(jobs.slice(0, -1).map(j => Promise.resolve(j).catch(() => {}))) }; jobs.forEach((j, i) => Promise.resolve(j).then(r => { got[i] = r; }, () => {}));
    run.all = Promise.allSettled(jobs).then(res => {
      for (const r of res) if (r.status === 'rejected') console.warn('Suche', String(r.reason)); running.delete(f); const ok = res.filter(r => r.status === 'fulfilled'); if (!ok.length) return { books: [], error: 'sources' }; const books = merge(q, ok.map(r => r.value));
      // Fehlt eine Quelle, gilt das Ergebnis nur zehn Minuten.
      sql('DELETE FROM such WHERE at < ?', now() - KEEP); if (sql('SELECT count(*) AS n FROM such')[0].n < 20000) sql('INSERT OR REPLACE INTO such (q, at, d) VALUES (?, ?, ?)', f, ok.length === res.length ? now() : now() - KEEP + 6e5, JSON.stringify(books)); return { books };
    });
    running.set(f, run); return run;
  }
  return async raw => {
    const q = String(raw || '').replace(/\s+/g, ' ').trim().slice(0, 100), f = fold(q); if (f.length < 2) return { books: [] };
    const hit = sql('SELECT at, d FROM such WHERE q = ?', f)[0]; if (hit && now() - hit.at < KEEP) return { books: JSON.parse(hit.d) };
    const run = running.get(f) || start(q, f), part = run.first.then(() => new Promise(r => setTimeout(r, slow))).then(() => { const l = run.got.filter(Boolean); return l.length ? { books: merge(q, l), more: true } : run.all; });
    return Promise.race([run.all, part]);
  };
}
