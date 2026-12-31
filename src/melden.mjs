// Push-Nachrichten: Leseerinnerung, Wochenrückblick, liegen gebliebene Bücher. Alle 15 Minuten ruft der Zeitplan tick auf. Getestet in test/melden.test.mjs.
import { readDays, streak, monday, plus, between, weekOf } from '../public/core.js';
import { seal, newKeys, sender } from './webpush.mjs';
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
// Nur echte Push-Dienste, damit niemand den Server andere Adressen aufrufen lässt.
const HOSTS = /^(fcm\.googleapis\.com|([\w-]+\.)*push\.apple\.com|updates\.push\.services\.mozilla\.com|([\w-]+\.)*notify\.windows\.com)$/;
const goodSub = s => { try { const u = new URL(s.endpoint); return u.protocol === 'https:' && !u.port && HOSTS.test(u.hostname) && s.endpoint.length < 1000 && /^[\w-]{87}=?$/.test(s.keys.p256dh) && /^[\w-]{22}(==)?$/.test(s.keys.auth); } catch { return false; } };
const goodZone = z => { try { if (typeof z !== 'string' || z.length > 60) return ''; new Intl.DateTimeFormat('de', { timeZone: z }); return z; } catch { return ''; } };
export const TABLES = `
CREATE TABLE IF NOT EXISTS push (ep TEXT PRIMARY KEY, uid TEXT NOT NULL, p256dh TEXT NOT NULL, auth TEXT NOT NULL, at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS push_uid ON push (uid);
CREATE TABLE IF NOT EXISTS prefs (uid TEXT PRIMARY KEY, lesen INTEGER NOT NULL, woche INTEGER NOT NULL, liegt INTEGER NOT NULL, uhr TEXT NOT NULL, tz TEXT NOT NULL, d1 TEXT NOT NULL, d2 TEXT NOT NULL, d3 TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT NOT NULL);`;
const mins = t => +t.slice(0, 2) * 60 + +t.slice(3), pl = (n, a, b) => `${n.toLocaleString('de-DE')} ${n === 1 ? a : b}`;

export function melden({ sql, now = Date.now, get, all, contact = 'https://github.com' }) {
  const one = (q, ...a) => sql(q, ...a)[0];
  const keep = uid => { sql("INSERT OR IGNORE INTO prefs (uid, lesen, woche, liegt, uhr, tz, d1, d2, d3) VALUES (?, 1, 1, 1, '20:00', 'Europe/Berlin', '', '', '')", uid); return one('SELECT * FROM prefs WHERE uid = ?', uid); };
  // Der Absenderschlüssel entsteht beim ersten Mal und bleibt. Ein neuer würde alle Geräte abmelden.
  async function keys() { const r = () => one("SELECT v FROM meta WHERE k = 'vapid'")?.v; if (!r()) sql("INSERT OR IGNORE INTO meta (k, v) VALUES ('vapid', ?)", JSON.stringify(await newKeys())); return JSON.parse(r()); }
  async function push(uid, msg, origin = one("SELECT v FROM meta WHERE k = 'site'")?.v || contact) {
    const subs = sql('SELECT * FROM push WHERE uid = ?', uid); if (!subs.length) return 0; const k = await keys(); msg.body = [...msg.body].slice(0, 300).join('');
    return (await Promise.all(subs.map(async s => {
      try {
        const r = await get(s.ep, { method: 'POST', headers: { authorization: await sender(k, s.ep, origin, now()), 'content-encoding': 'aes128gcm', 'content-type': 'application/octet-stream', ttl: '14400', urgency: 'normal' }, body: await seal(s, JSON.stringify(msg)) });
        if (r.status === 404 || r.status === 410) sql('DELETE FROM push WHERE ep = ?', s.ep); else if (!r.ok) console.warn('Push', r.status, await r.text()); return r.ok ? 1 : 0;
      } catch (e) { console.warn('Push', String(e)); return 0; }
    }))).reduce((a, b) => a + b, 0);
  }
  const local = tz => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now()).map(x => [x.type, x.value])); return { day: `${p.year}-${p.month}-${p.day}`, min: +p.hour * 60 + +p.minute }; };
  // Was für ein Konto gerade fällig ist. Gemerkt wird vor dem Senden, damit nichts doppelt kommt.
  function dueFor(p) {
    const { day, min } = local(p.tz), out = [], mark = (c, v) => sql(`UPDATE prefs SET ${c} = ? WHERE uid = ?`, v, p.uid), at = (t, len = 120) => min >= mins(t) && min < mins(t) + len;
    const want1 = p.lesen && p.d1 !== day && at(p.uhr), sunday = plus(monday(day), 6) === day, want2 = p.woche && sunday && p.d2 !== day && at('18:00'), want3 = p.liegt && at('17:00') && (!p.d3 || between(p.d3, day) >= 10); if (!want1 && !want2 && !want3) return out;
    const books = all(p.uid, 'book'), logs = all(p.uid, 'log'), days = readDays(books, logs), st = streak(days, day), cur = books.filter(b => b.state === 'liest'), last = b => logs.filter(l => l.book === b.id).reduce((m, l) => l.day > m ? l.day : m, b.start || '');
    cur.sort((a, z) => last(z).localeCompare(last(a)));
    if (want1) { mark('d1', day); if (!st.today) { const b = cur[0]; out.push({ title: st.now ? `${pl(st.now, 'Tag', 'Tage')} am Stück` : 'Zeit zum Lesen', body: (st.now ? 'Lies heute noch ein paar Seiten, dann geht deine Serie weiter. ' : '') + (b ? `„${b.title}“${b.page ? ` wartet auf Seite ${b.page}.` : ' wartet auf dich.'}` : 'Welches Buch fängst du als Nächstes an?'), tag: 'lesen', go: 'lesen' }); } }
    if (want2) { mark('d2', day); const w = weekOf(books, logs, monday(day)); if (w.days) out.push({ title: 'Deine Lesewoche', body: `${[w.pages && pl(w.pages, 'Seite', 'Seiten'), `an ${pl(w.days, 'Tag', 'Tagen')} gelesen`].filter(Boolean).join(' ')}${w.done ? `, ${pl(w.done, 'Buch', 'Bücher')} ausgelesen` : ''}.`, tag: 'woche', go: 'statistik' }); }
    if (want3) { const b = cur.find(x => last(x) && between(last(x), day) >= 10); if (b) { mark('d3', day); out.push({ title: `„${b.title}“ liegt noch da`, body: `Seit ${between(last(b), day)} Tagen nicht weitergelesen${b.pages && b.page ? `, noch ${pl(b.pages - b.page, 'Seite', 'Seiten')}` : ''}.`, tag: 'liegt', go: 'buch/' + b.id }); } }
    return out;
  }
  async function tick() { const jobs = []; for (const p of sql('SELECT * FROM prefs WHERE uid IN (SELECT uid FROM push)')) try { for (const m of dueFor(p)) jobs.push(push(p.uid, m)); } catch (e) { console.error(e); } await Promise.all(jobs); return jobs.length; }
  async function handle(req, u, origin) {
    const view = async () => { const p = keep(u.id); return json({ key: (await keys()).pub, prefs: { lesen: !!p.lesen, woche: !!p.woche, liegt: !!p.liegt, uhr: p.uhr } }); };
    if (req.method === 'GET') return view(); let b; try { const t = await req.text(); if (t.length > 3000) throw 0; b = JSON.parse(t); } catch { return json({ error: 'json' }, 400); }
    const tz = goodZone(b?.tz); if (tz) { keep(u.id); sql('UPDATE prefs SET tz = ? WHERE uid = ?', tz, u.id); }
    if (b?.op === 'on') {
      if (!goodSub(b.sub)) return json({ error: 'invalid' }, 400); keep(u.id); sql("INSERT OR REPLACE INTO meta (k, v) VALUES ('site', ?)", origin);
      sql('INSERT OR REPLACE INTO push (ep, uid, p256dh, auth, at) VALUES (?, ?, ?, ?, ?)', b.sub.endpoint, u.id, b.sub.keys.p256dh.replace(/=/g, ''), b.sub.keys.auth.replace(/=/g, ''), now());
      sql('DELETE FROM push WHERE uid = ? AND ep NOT IN (SELECT ep FROM push WHERE uid = ? ORDER BY at DESC, rowid DESC LIMIT 8)', u.id, u.id); return view();
    }
    if (b?.op === 'off') { sql('DELETE FROM push WHERE uid = ? AND ep = ?', u.id, String(b.ep)); return view(); }
    if (b?.op === 'prefs') {
      keep(u.id); for (const k of ['lesen', 'woche', 'liegt']) if (typeof b[k] === 'boolean') sql(`UPDATE prefs SET ${k} = ? WHERE uid = ?`, b[k] ? 1 : 0, u.id);
      if (/^([01]\d|2[0-3]):[0-5]\d$/.test(b.uhr)) sql("UPDATE prefs SET uhr = ?, d1 = '' WHERE uid = ?", b.uhr, u.id); return view();
    }
    if (b?.op === 'test') return json({ sent: await push(u.id, { title: 'Es klappt', body: 'So sehen deine Benachrichtigungen aus.', tag: 'test', go: 'lesen' }, origin) });
    return json({ error: 'invalid' }, 400);
  }
  return { tick, handle, forget: uid => { sql('DELETE FROM push WHERE uid = ?', uid); sql('DELETE FROM prefs WHERE uid = ?', uid); } };
}
