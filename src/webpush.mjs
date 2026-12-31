// Web Push ohne Paket: Verschlüsselung nach RFC 8291 und Absenderschlüssel nach RFC 8292, getestet mit dem Beispiel aus dem Standard.
const te = new TextEncoder(), b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const raw = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const join = (...a) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };
const EC = { name: 'ECDH', namedCurve: 'P-256' }, DSA = { name: 'ECDSA', namedCurve: 'P-256' };
const hkdf = async (salt, key, info, n) => new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, await crypto.subtle.importKey('raw', key, 'HKDF', false, ['deriveBits']), n * 8));

export async function seal(sub, text, { pair, salt = crypto.getRandomValues(new Uint8Array(16)) } = {}) {
  pair ||= await crypto.subtle.generateKey(EC, true, ['deriveBits']);
  const ua = raw(sub.p256dh), as = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey)), pub = await crypto.subtle.importKey('raw', ua, EC, false, []);
  const ikm = await hkdf(raw(sub.auth), new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: pub }, pair.privateKey, 256)), join(te.encode('WebPush: info\0'), ua, as), 32);
  const key = await crypto.subtle.importKey('raw', await hkdf(salt, ikm, te.encode('Content-Encoding: aes128gcm\0'), 16), 'AES-GCM', false, ['encrypt']), iv = await hkdf(salt, ikm, te.encode('Content-Encoding: nonce\0'), 12);
  return join(salt, new Uint8Array([0, 0, 16, 0, 65]), as, new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, join(te.encode(text), new Uint8Array([2])))));
}
export async function newKeys() { const k = await crypto.subtle.generateKey(DSA, true, ['sign', 'verify']); return { pub: b64(await crypto.subtle.exportKey('raw', k.publicKey)), jwk: await crypto.subtle.exportKey('jwk', k.privateKey) }; }
export async function sender({ pub, jwk }, endpoint, contact, now) {
  const enc = o => b64(te.encode(JSON.stringify(o))), t = enc({ typ: 'JWT', alg: 'ES256' }) + '.' + enc({ aud: new URL(endpoint).origin, exp: Math.floor(now / 1000) + 12 * 3600, sub: contact });
  const key = await crypto.subtle.importKey('jwk', jwk, DSA, false, ['sign']); return `vapid t=${t}.${b64(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, te.encode(t)))}, k=${pub}`;
}
