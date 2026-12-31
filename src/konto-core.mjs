// Konten wie in Quitt und Musik Fortschritt: E-Mail und Passwort, ohne Mailversand.
// Das Passwort verlässt das Gerät nie: public/konto.js macht daraus mit 600.000 Runden PBKDF2 einen Schlüssel.
// Gespeichert wird davon nur ein gesalzener Hash, ebenso von Sitzungen und Wiederherstellungscodes.
const json = (body, status = 200, extra = {}) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...extra } });
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const sha = async s => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
const random = n => hex(crypto.getRandomValues(new Uint8Array(n)));
const same = (a, b) => { let d = a.length ^ b.length; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };
const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 32 Zeichen ohne I, O, 0 und 1
const newCode = () => [...crypto.getRandomValues(new Uint8Array(20))].map((b, i) => (i && i % 5 === 0 ? '-' : '') + ABC[b & 31]).join('');
const plain = c => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const MAIL = /^[^\s@]{1,64}@[^\s@]{1,180}\.[^\s@]{2,}$/, KEY = /^[0-9a-f]{64}$/;
const COOKIE = '__Host-shelf', DAY = 864e5, LIFE = 390 * DAY, WAIT = 15 * 6e4;
const cookie = (v, age) => ({ 'set-cookie': `${COOKIE}=${v}; Path=/; Max-Age=${age}; HttpOnly; Secure; SameSite=Lax` });

export const TABLES = `
CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, mail TEXT UNIQUE NOT NULL, salt TEXT NOT NULL, hash TEXT NOT NULL, code TEXT NOT NULL, at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS sessions (id TEXT PRIMARY KEY, uid TEXT NOT NULL, seen INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS sessions_uid ON sessions (uid);
CREATE TABLE IF NOT EXISTS logins (sub TEXT PRIMARY KEY, uid TEXT UNIQUE NOT NULL);
CREATE TABLE IF NOT EXISTS tries (k TEXT PRIMARY KEY, n INTEGER NOT NULL, until INTEGER NOT NULL);`;

// sql(text, ...werte) liefert ein Array von Zeilen und arbeitet ohne Unterbrechung.
// Konten nur mit Google haben einen leeren hash, darauf passt kein Passwort.
export function accounts(sql, now = Date.now, gid = '', verify = async () => null) {
  const view = id => { const u = sql("SELECT u.id, u.mail, u.hash <> '' AS pw, l.sub IS NOT NULL AS g FROM users u LEFT JOIN logins l ON l.uid = u.id WHERE u.id = ?", id)[0]; return { id: u.id, email: u.mail, pw: !!u.pw, google: !!u.g }; };
  const token = req => new RegExp(`(?:^|;\\s*)${COOKIE}=([0-9a-f]{64})(?:;|$)`).exec(req.headers.get('cookie') || '')?.[1];
  async function user(req) {
    const t = token(req); if (!t) return null;
    const s = await sha(t), r = sql('SELECT u.id, u.mail, s.seen FROM sessions s JOIN users u ON u.id = s.uid WHERE s.id = ? AND s.seen > ?', s, now() - LIFE)[0];
    if (!r) return null;
    const old = now() - r.seen > DAY; if (old) sql('UPDATE sessions SET seen = ? WHERE id = ?', now(), s);
    return { id: r.id, email: r.mail, fresh: old ? cookie(t, LIFE / 1000) : null };
  }
  async function start(u, more = {}) {
    const t = random(32), s = await sha(t); sql('DELETE FROM sessions WHERE seen < ?', now() - LIFE);
    sql('INSERT INTO sessions (id, uid, seen) VALUES (?, ?, ?)', s, u.id, now());
    return json({ user: view(u.id), ...more }, 200, cookie(t, LIFE / 1000));
  }
  // Zählt jeden Versuch sofort, damit gleichzeitige Anfragen die Grenze nicht umgehen.
  function blocked(k, max) {
    sql('DELETE FROM tries WHERE until < ?', now());
    sql('INSERT INTO tries (k, n, until) VALUES (?, 1, ?) ON CONFLICT (k) DO UPDATE SET n = n + 1', k, now() + WAIT);
    return sql('SELECT n FROM tries WHERE k = ?', k)[0].n > max;
  }
  const drop = uid => sql('DELETE FROM push WHERE uid = ?', uid);
  async function handle(req) {
    if (req.method === 'GET') { const u = await user(req); return json({ user: u && view(u.id), google: gid || null }, 200, u?.fresh || {}); }
    if (req.method !== 'POST') return json({ error: 'method' }, 405);
    let b; try { const t = await req.text(); if (t.length > 5000) return json({ error: 'invalid' }, 400); b = JSON.parse(t); } catch { return json({ error: 'json' }, 400); }
    if (b?.op === 'logout') { const t = token(req); if (t) sql('DELETE FROM sessions WHERE id = ?', await sha(t)); return json({ ok: true }, 200, cookie('', 0)); }
    if (b?.op === 'code') {
      const u = await user(req); if (!u) return json({ error: 'unauthorized' }, 401);
      const c = newCode(); sql('UPDATE users SET code = ? WHERE id = ?', await sha(plain(c)), u.id); return json({ code: c });
    }
    // Google: anmelden, neues Konto anlegen oder (link) mit dem angemeldeten Konto verbinden.
    if (b?.op === 'google') {
      if (blocked('google:' + await sha('ip:' + (req.headers.get('cf-connecting-ip') || '')), 60)) return json({ error: 'wait' }, 429);
      const me = b.link ? await user(req) : null; if (b.link && !me) return json({ error: 'unauthorized' }, 401);
      const c = KEY.test(b.nonce) ? await verify(b.token, await sha(b.nonce)) : null; if (!c) return json({ error: 'google' }, 403);
      const has = sql('SELECT u.id, u.mail FROM logins l JOIN users u ON u.id = l.uid WHERE l.sub = ?', c.sub)[0];
      if (me) { if (has && has.id !== me.id) return json({ error: 'googleused' }, 409); sql('INSERT OR REPLACE INTO logins (sub, uid) VALUES (?, ?)', c.sub, me.id); return json({ user: view(me.id) }); }
      if (has) return start(has);
      if (!MAIL.test(c.mail)) return json({ error: 'google' }, 403);
      // Nie von selbst mit einem Passwort-Konto verbinden: Dessen E-Mail ist nicht geprüft, es könnte jemand anderem gehören.
      if (sql('SELECT 1 AS x FROM users WHERE mail = ?', c.mail).length) return json({ error: 'googlemail' }, 409);
      const u = { id: 'k' + random(12), mail: c.mail }; sql("INSERT INTO users (id, mail, salt, hash, code, at) VALUES (?, ?, '', '', '', ?)", u.id, u.mail, now()); sql('INSERT INTO logins (sub, uid) VALUES (?, ?)', c.sub, u.id);
      return start(u, { name: c.name });
    }
    if (b?.op === 'ungoogle') {
      const u = await user(req); if (!u) return json({ error: 'unauthorized' }, 401); if (!view(u.id).pw) return json({ error: 'needpw' }, 409);
      sql('DELETE FROM logins WHERE uid = ?', u.id); return json({ user: view(u.id) });
    }
    // Neues Passwort mit dem alten. Alle anderen Geräte werden abgemeldet, dieses bleibt angemeldet.
    if (b?.op === 'password') {
      const u = await user(req); if (!u) return json({ error: 'unauthorized' }, 401);
      if (!KEY.test(b.old) || !KEY.test(b.key)) return json({ error: 'invalid' }, 400);
      const k = 'pw:' + u.id; if (blocked(k, 10)) return json({ error: 'wait' }, 429);
      const r = sql('SELECT salt, hash FROM users WHERE id = ?', u.id)[0]; if (!r || !same(await sha(r.salt + b.old), r.hash)) return json({ error: 'wrong' }, 403);
      const salt = random(16), hash = await sha(salt + b.key), me = await sha(token(req));
      sql('UPDATE users SET salt = ?, hash = ? WHERE id = ?', salt, hash, u.id); sql('DELETE FROM sessions WHERE uid = ? AND id <> ?', u.id, me); drop(u.id); sql('DELETE FROM tries WHERE k = ?', k);
      return json({ ok: true });
    }
    const mail = typeof b?.mail === 'string' ? b.mail.trim().toLowerCase() : '';
    if (!['signup', 'login', 'recover'].includes(b?.op) || !MAIL.test(mail) || !KEY.test(b.key)) return json({ error: 'invalid' }, 400);
    const ip = await sha('ip:' + (req.headers.get('cf-connecting-ip') || '')), who = await sha('mail:' + mail);
    if (b.op === 'signup') {
      if (blocked('neu:' + ip, 20)) return json({ error: 'wait' }, 429);
      const salt = random(16), hash = await sha(salt + b.key), c = newCode(), code = await sha(plain(c)), u = { id: 'k' + random(12), mail };
      if (sql('SELECT 1 AS x FROM users WHERE mail = ?', mail).length) return json({ error: 'exists' }, 409);
      sql('INSERT INTO users (id, mail, salt, hash, code, at) VALUES (?, ?, ?, ?, ?, ?)', u.id, mail, salt, hash, code, now());
      return start(u, { code: c });
    }
    const pair = `${b.op}:${who}:${ip}`;
    if (blocked(pair, 10) | blocked(`${b.op}:${ip}`, 60)) return json({ error: 'wait' }, 429);
    const u = sql('SELECT * FROM users WHERE mail = ?', mail)[0];
    if (b.op === 'login') {
      if (!u || !same(await sha(u.salt + b.key), u.hash)) return json({ error: 'wrong' }, 403);
      sql('DELETE FROM tries WHERE k = ?', pair); return start(u);
    }
    if (!u || !same(await sha(plain(b.code)), u.code)) return json({ error: 'wrong' }, 403);
    // Der Code gilt nur einmal. Alle anderen Geräte werden abgemeldet, auch Google wird getrennt.
    const salt = random(16), c = newCode(), hash = await sha(salt + b.key), code = await sha(plain(c));
    sql('UPDATE users SET salt = ?, hash = ?, code = ? WHERE id = ?', salt, hash, code, u.id); sql('DELETE FROM sessions WHERE uid = ?', u.id); sql('DELETE FROM logins WHERE uid = ?', u.id); drop(u.id); sql('DELETE FROM tries WHERE k = ?', pair);
    return start(u, { code: c });
  }
  const remove = id => { drop(id); sql('DELETE FROM logins WHERE uid = ?', id); sql('DELETE FROM sessions WHERE uid = ?', id); sql('DELETE FROM users WHERE id = ?', id); };
  return { handle, user, remove };
}
