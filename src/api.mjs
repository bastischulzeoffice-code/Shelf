// Alle Anfragen an /api/. sql und atomic kommen aus dem Speicher, siehe worker.mjs.
import { accounts, TABLES as KONTO } from './konto-core.mjs';
import { shelf, TABLES as REGAL } from './regal.mjs';
import { covers, TABLES as COVER } from './cover.mjs';
import { melden, TABLES as MELDEN } from './melden.mjs';
import { suche } from './suche.mjs';
import { google } from './google.mjs';
import { Bad } from '../public/core.js';
const json = (body, status = 200, extra = {}) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...extra } });

export function api({ sql, atomic, now = Date.now, get, gid = '' }) {
  for (const t of [KONTO, REGAL, COVER, MELDEN].join('').split(';')) if (t.trim()) sql(t);
  const acc = accounts(sql, now, gid, google(gid, get, now)), app = shelf(sql, atomic), pics = covers({ sql, now, get }), bell = melden({ sql, now, get, all: app.all }), find = suche({ sql, now, get });
  // Höchstens 90 neue Suchen je Konto und Minute.
  const asked = new Map(), busy = id => { const m = Math.floor(now() / 6e4), a = asked.get(id); if (a?.m !== m) { if (asked.size > 5000) asked.clear(); asked.set(id, { m, n: 1 }); return false; } return ++a.n > 90; };
  async function handle(req) {
    const u = new URL(req.url), p = u.pathname;
    // Schreiben darf nur die App selbst, keine fremde Seite.
    if (req.method !== 'GET' && req.headers.get('origin') !== u.origin) return json({ error: 'origin' }, 403);
    if (+req.headers.get('content-length') > 3_000_000) return json({ error: 'large' }, 413);
    try {
      if (p === '/api/konto') return await acc.handle(req);
      const user = await acc.user(req); if (!user) return json({ error: 'unauthorized' }, 401);
      if (p === '/api/push') return await bell.handle(req, user, u.origin);
      if (p === '/api/suche' && req.method === 'GET') return busy(user.id) ? json({ error: 'wait' }, 429) : json(await find(u.searchParams.get('q')));
      if (p.startsWith('/api/cover/') && req.method === 'GET') return await pics.show(p.slice(11), user.id, u.searchParams.has('s'));
      if (req.method !== 'POST') return json({ error: 'gone' }, 404);
      if (p === '/api/cover') return pics.put(user.id, new Uint8Array(await req.arrayBuffer()));
      if (p !== '/api/app') return json({ error: 'gone' }, 404);
      let b; try { b = JSON.parse(await req.text()); } catch { return json({ error: 'json' }, 400); }
      if (b?.op === 'sync') return json(app.sync(user.id, b), 200, user.fresh || {});
      if (b?.op === 'wipe') { atomic(() => { app.forget(user.id); pics.forget(user.id); bell.forget(user.id); acc.remove(user.id); }); return json({ ok: true }); }
      return json({ error: 'invalid' }, 400);
    } catch (e) { if (e instanceof Bad) return json({ error: e.code }, 400); console.error(e); return json({ error: 'server' }, 500); }
  }
  return { handle, tick: bell.tick };
}
