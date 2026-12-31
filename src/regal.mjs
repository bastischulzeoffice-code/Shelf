// Bücher, Lesetage und Einstellungen eines Kontos. Das Gerät schickt seine Änderungen und bekommt alles, was neuer ist als sein Stand.
// Der letzte Schreiber gewinnt je Eintrag. sql arbeitet ohne Unterbrechung, getestet in test/regal.test.mjs.
import { Bad, CLEAN } from '../public/core.js';
const LIMIT = { book: 5000, log: 60000, set: 1 }, BATCH = 1000;
export const TABLES = `
CREATE TABLE IF NOT EXISTS items (uid TEXT NOT NULL, k TEXT NOT NULL, id TEXT NOT NULL, rev INTEGER NOT NULL, gone INTEGER NOT NULL, d TEXT NOT NULL, PRIMARY KEY (uid, k, id));
CREATE INDEX IF NOT EXISTS items_rev ON items (uid, rev);
CREATE TABLE IF NOT EXISTS stand (uid TEXT PRIMARY KEY, rev INTEGER NOT NULL);`;

export function shelf(sql, atomic = f => f()) {
  const one = (q, ...a) => sql(q, ...a)[0], rev = uid => one('SELECT rev FROM stand WHERE uid = ?', uid)?.rev || 0;
  function sync(uid, b) {
    const list = b?.items ?? []; if (!Array.isArray(list) || list.length > BATCH || !Number.isInteger(b.since) || b.since < 0) throw new Bad();
    return atomic(() => {
      let r = rev(uid); const bad = [];
      if (list.length) {
        r++; sql('INSERT OR REPLACE INTO stand (uid, rev) VALUES (?, ?)', uid, r);
        for (const x of list) {
          // Ein unlesbarer Eintrag darf den Abgleich der übrigen nicht aufhalten.
          try {
            const f = Object.hasOwn(CLEAN, x?.k) && CLEAN[x.k]; if (!f) throw new Bad();
            const d = f(x.d), old = one('SELECT 1 AS x FROM items WHERE uid = ? AND k = ? AND id = ?', uid, x.k, d.id);
            if (!old && one('SELECT count(*) AS n FROM items WHERE uid = ? AND k = ?', uid, x.k).n >= LIMIT[x.k]) throw new Bad('full');
            sql('INSERT OR REPLACE INTO items (uid, k, id, rev, gone, d) VALUES (?, ?, ?, ?, ?, ?)', uid, x.k, d.id, r, x.gone ? 1 : 0, JSON.stringify(d));
          } catch (e) { if (!(e instanceof Bad)) throw e; bad.push({ k: x?.k, id: x?.d?.id, error: e.code }); }
        }
      }
      return { rev: r, bad, items: sql('SELECT k, gone, d FROM items WHERE uid = ? AND rev > ?', uid, b.since).map(x => ({ k: x.k, gone: x.gone, d: JSON.parse(x.d) })) };
    });
  }
  const all = (uid, k) => sql('SELECT d FROM items WHERE uid = ? AND k = ? AND gone = 0', uid, k).map(x => JSON.parse(x.d));
  const forget = uid => { sql('DELETE FROM items WHERE uid = ?', uid); sql('DELETE FROM stand WHERE uid = ?', uid); };
  return { sync, all, forget };
}
