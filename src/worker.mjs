// Cloudflare: Dateien aus dist/, dazu /api/ mit einer kleinen SQLite-Datenbank in der EU.
import { DurableObject } from 'cloudflare:workers';
import { api } from './api.mjs';

export class Daten extends DurableObject {
  constructor(ctx, env) { super(ctx, env); const s = ctx.storage; this.api = api({ sql: (q, ...a) => s.sql.exec(q, ...a).toArray(), atomic: f => s.transactionSync(f), get: (...a) => fetch(...a), gid: env.GOOGLE_ID }); }
  fetch(req) { return this.api.handle(req); }
  tick() { return this.api.tick(); }
}
// Die Daten bleiben in der EU. Nur `wrangler dev` kennt das nicht: dort mit --var LOKAL:1 starten.
const daten = env => { const d = env.LOKAL ? env.DATEN : env.DATEN.jurisdiction('eu'); return d.get(d.idFromName('main')); };
export default {
  fetch(req, env) { return new URL(req.url).pathname.startsWith('/api/') ? daten(env).fetch(req) : env.ASSETS.fetch(req); },
  async scheduled(_, env) { await daten(env).tick(); }
};
