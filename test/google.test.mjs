import test from 'node:test'; import assert from 'node:assert/strict'; import { DatabaseSync } from 'node:sqlite'; import { api } from '../src/api.mjs';
const X = 'https://x.test', ID = 'app.apps.googleusercontent.com', NOW = Date.parse('2026-05-05T10:00:00Z'), K = 'a'.repeat(64), N = 'b'.repeat(64);
const enc = x => Buffer.from(typeof x === 'string' ? x : JSON.stringify(x)).toString('base64url'), sha = async s => Buffer.from(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))).toString('hex');
const RSA = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]) }, own = await crypto.subtle.generateKey(RSA, true, ['sign', 'verify']), alien = await crypto.subtle.generateKey(RSA, true, ['sign', 'verify']);
const CERT = { keys: [{ ...(await crypto.subtle.exportKey('jwk', own.publicKey)), kid: 'k1' }] };
async function token(o = {}, { head = { alg: 'RS256', kid: 'k1' }, key = own } = {}) { const p = enc(head) + '.' + enc({ iss: 'https://accounts.google.com', aud: ID, sub: '111', email: 'Anna@Gmail.com', email_verified: true, given_name: 'Änna', nonce: await sha(N), exp: NOW / 1000 + 3600, ...o }); return p + '.' + Buffer.from(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key.privateKey, Buffer.from(p))).toString('base64url'); }
function app(gid = ID) {
  const db = new DatabaseSync(':memory:'), sql = (q, ...a) => db.prepare(q).all(...a), n = { get: 0 }, run = api({ sql, atomic: f => f(), now: () => NOW, gid, get: async () => { n.get++; return Response.json(CERT); } }).handle;
  return { n, sql, web: () => { let c = ''; return async b => { const r = await run(new Request(X + (b?.path || '/api/konto'), { method: b ? 'POST' : 'GET', body: b ? JSON.stringify(b) : undefined, headers: { cookie: c, origin: X } })), s = r.headers.get('set-cookie'); if (s) c = s.split(';')[0]; return { status: r.status, ...(await r.json()) }; }; } };
}
const go = async (w, o, more, h) => w({ op: 'google', token: await token(o, h), nonce: N, ...more });
test('Neues Konto mit Google, danach dasselbe Konto', async () => {
  const a = app(), w = a.web(), r = await go(w); assert.equal(r.status, 200); assert.equal(r.name, 'Änna'); assert.deepEqual([r.user.email, r.user.pw, r.user.google], ['anna@gmail.com', false, true]);
  const s = await w(); assert.equal(s.user.id, r.user.id); assert.equal(s.google, ID); const again = await go(a.web(), { email: 'neu@gmail.com' }); assert.equal(again.user.id, r.user.id); assert.equal(again.name, undefined); assert.equal(a.n.get, 1);
  for (const key of [K, 'c'.repeat(64)]) assert.equal((await a.web()({ op: 'login', mail: 'anna@gmail.com', key })).status, 403); assert.equal((await a.web()({ op: 'recover', mail: 'anna@gmail.com', key: K, code: '' })).status, 403);
  assert.equal((await w({ op: 'ungoogle' })).error, 'needpw'); const { code } = await w({ op: 'code' }), b = a.web(), u = (await b({ op: 'recover', mail: 'anna@gmail.com', key: K, code })).user; assert.deepEqual([u.id, u.pw, u.google], [r.user.id, true, false]);
});
test('Gefälschte und fremde Token werden abgelehnt', async () => {
  const a = app(); for (const [o, h] of [[{ aud: 'andere' }], [{ iss: 'https://evil.test' }], [{ exp: NOW / 1000 - 3600 }], [{ exp: undefined }], [{ nonce: await sha('x') }], [{ nonce: undefined }], [{ email_verified: false }], [{ email: undefined }], [{ sub: '' }], [{}, { key: alien }], [{}, { head: { alg: 'none', kid: 'k1' } }], [{}, { head: { alg: 'HS256', kid: 'k1' } }], [{}, { head: { alg: 'RS256', kid: 'zz' } }]]) assert.equal((await go(a.web(), o, {}, h)).status, 403, JSON.stringify([o, h?.head]));
  const [x, , z] = (await token()).split('.'), forged = `${x}.${enc({ iss: 'https://accounts.google.com', aud: ID, sub: '9', email: 'a@b.de', email_verified: true, nonce: await sha(N), exp: NOW })}.${z}`;
  for (const t of [forged, '', 'a.b.c', null, {}, '...']) assert.equal((await a.web()({ op: 'google', token: t, nonce: N })).status, 403); assert.equal(a.sql('SELECT * FROM users').length, 0); assert.ok(a.n.get <= 2);
  assert.equal((await go(app('').web())).status, 403); assert.equal((await app('').web()()).google, null);
});
test('Ein Passwort-Konto wird nie von selbst übernommen, nur angemeldet verbunden', async () => {
  const a = app(), w = a.web(), id = (await w({ op: 'signup', mail: 'anna@gmail.com', key: K })).user.id; assert.equal((await go(a.web())).error, 'googlemail'); assert.equal((await go(a.web(), {}, { link: true })).status, 401);
  const r = await go(w, { email: 'privat@gmail.com' }, { link: true }); assert.deepEqual([r.user.id, r.user.email, r.user.google], [id, 'anna@gmail.com', true]); assert.equal((await go(a.web())).user.id, id);
  const o = a.web(); await o({ op: 'signup', mail: 'ben@x.test', key: K }); assert.equal((await go(o, {}, { link: true })).error, 'googleused');
  assert.equal((await w({ op: 'ungoogle' })).user.google, false); assert.equal((await go(a.web())).error, 'googlemail'); await go(w, {}, { link: true }); await w({ path: '/api/app', op: 'wipe' }); assert.equal(a.sql('SELECT * FROM logins').length, 0);
});
