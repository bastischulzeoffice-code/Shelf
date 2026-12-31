// Buchcover: kommen einmal von Open Library oder Google Books und liegen danach hier. Eigene Fotos sieht nur, wer sie hochgeladen hat.
import { COVER } from '../public/core.js';
export const TABLES = `
CREATE TABLE IF NOT EXISTS cover (id TEXT PRIMARY KEY, uid TEXT, type TEXT NOT NULL, at INTEGER NOT NULL, data BLOB NOT NULL);
CREATE INDEX IF NOT EXISTS cover_uid ON cover (uid);
CREATE TABLE IF NOT EXISTS nocover (id TEXT PRIMARY KEY, at INTEGER NOT NULL);`;
const no = (error, status) => new Response(JSON.stringify({ error }), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const pic = (type, data, age = 31536000) => new Response(data, { headers: { 'content-type': type, 'cache-control': `private, max-age=${age}`, 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'" } });
// Graue Platzhalter von Google für Bücher ohne Cover (Größen 1, 3 und 5), Anfang ihres SHA-256.
const GREY = ['a9af512c1e52ed9cafd0', '5e7f0425abc77878f2a1', '866b9098a2f83585c641'], print = async d => [...new Uint8Array(await crypto.subtle.digest('SHA-256', d))].slice(0, 10).map(b => b.toString(16).padStart(2, '0')).join('');
const BIG = 900_000, OWN = 400_000, MAX = 30000, AGAIN = 7 * 864e5;

export function covers({ sql, now = Date.now, get, wait = 10_000 }) {
  const busy = new Map();
  async function fetchPic(url, png) {
    const r = await get(url, { signal: AbortSignal.timeout(wait) }).catch(() => null); if (!r) return undefined; if (r.status === 404) return null; if (!r.ok) return undefined;
    const type = (r.headers.get('content-type') || '').split(';')[0]; if (!/^image\/(jpeg|png|webp|gif)$/.test(type)) return null;
    // Google schickt statt eines fehlenden Covers ein PNG „image not available“, echte Cover sind JPEG.
    if (type === 'image/png' && !png) return null; const data = new Uint8Array(await r.arrayBuffer().catch(() => new ArrayBuffer(0))); return data.length > 900 && data.length <= BIG && (png || !GREY.includes(await print(data))) ? { type, data } : null;
  }
  async function load(id, small) {
    const [kind, v] = id.split('-'); if (kind === 'ol') return fetchPic(`https://covers.openlibrary.org/b/id/${v}-${small ? 'M' : 'L'}.jpg?default=false`, true);
    // Über die ISBN erlaubt Open Library nur wenige Abrufe, deshalb Google zuerst.
    let odd = false; const g = async z => { const r = await fetchPic(`https://books.google.com/books/content?vid=ISBN${v}&printsec=frontcover&img=1&zoom=${z}`, false); odd ||= r === undefined; return r; };
    const b = small ? await g(5) : await g(3) || await g(1); if (b) return b;
    const c = await fetchPic(`https://covers.openlibrary.org/b/isbn/${v}-${small ? 'M' : 'L'}.jpg?default=false`, true); return c || (odd || c === undefined ? undefined : null);
  }
  async function show(id, uid, small) {
    if (!COVER.test(id)) return no('invalid', 400);
    const x = sql('SELECT uid, type, data FROM cover WHERE id = ?', id)[0]; if (x && (!x.uid || x.uid === uid)) return pic(x.type, x.data); if (x || id.startsWith('eig-')) return no('none', 404);
    if (sql('SELECT 1 AS x FROM nocover WHERE id = ? AND at > ?', id, now() - AGAIN).length) return no('none', 404);
    const k = id + small; if (!busy.has(k)) busy.set(k, load(id, small).finally(() => busy.delete(k)));
    const y = await busy.get(k); if (y === undefined) return no('upstream', 502);
    if (y === null) { sql('INSERT OR REPLACE INTO nocover (id, at) VALUES (?, ?)', id, now()); return no('none', 404); }
    // Vorschaubilder der Suche werden nicht aufgehoben, nur Cover von Büchern im Regal.
    if (!small && sql('SELECT count(*) AS n FROM cover')[0].n < MAX) sql('INSERT OR REPLACE INTO cover (id, uid, type, at, data) VALUES (?, NULL, ?, ?, ?)', id, y.type, now(), y.data);
    return pic(y.type, y.data.slice(0), small ? 86400 : undefined);
  }
  function put(uid, data) {
    const jpg = data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff; if (!jpg || data.length > OWN) return no('invalid', 400);
    if (sql('SELECT count(*) AS n FROM cover WHERE uid = ?', uid)[0].n >= 1000) return no('full', 413);
    const id = 'eig-' + [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join(''); sql('INSERT INTO cover (id, uid, type, at, data) VALUES (?, ?, ?, ?, ?)', id, uid, 'image/jpeg', now(), data);
    return new Response(JSON.stringify({ id }), { headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
  }
  return { show, put, forget: uid => sql('DELETE FROM cover WHERE uid = ?', uid) };
}
