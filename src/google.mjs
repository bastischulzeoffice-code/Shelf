// Prüft das ID-Token von Google (OpenID Connect), getestet in test/google.test.mjs. Braucht nur die öffentliche Client-ID, kein Geheimnis.
const CERTS = 'https://www.googleapis.com/oauth2/v3/certs', ISS = ['https://accounts.google.com', 'accounts.google.com'];
const bytes = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)), read = s => JSON.parse(new TextDecoder().decode(bytes(s)));

export function google(id, get, now = Date.now) {
  let keys = [], at = -Infinity;
  // Google wechselt die Schlüssel. Bei einem unbekannten wird neu geladen, höchstens einmal je Minute.
  async function key(kid) {
    const find = () => keys.find(k => k.kid === kid);
    if ((!find() || now() - at > 864e5) && now() - at > 6e4) { at = now(); const r = await get(CERTS); if (!r.ok) throw new Error('Google-Schlüssel: ' + r.status); keys = (await r.json()).keys; }
    return find();
  }
  // nonce ist der Hash der Zufallszahl des Browsers. So lässt sich ein fremdes Token nicht einreichen.
  return async (token, nonce) => {
    if (!id || typeof token !== 'string') return null;
    const p = token.split('.'); if (p.length !== 3) return null;
    let head, c, sig; try { head = read(p[0]); c = read(p[1]); sig = bytes(p[2]); } catch { return null; }
    if (head?.alg !== 'RS256' || typeof head.kid !== 'string') return null; const k = await key(head.kid); if (!k) return null;
    const alg = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, pub = await crypto.subtle.importKey('jwk', { kty: k.kty, n: k.n, e: k.e }, alg, false, ['verify']);
    if (!await crypto.subtle.verify(alg, pub, sig, new TextEncoder().encode(p[0] + '.' + p[1]))) return null;
    if (!ISS.includes(c.iss) || c.aud !== id || !(c.exp * 1000 > now() - 6e4) || c.nonce !== nonce || typeof c.sub !== 'string' || !c.sub) return null;
    return { sub: c.sub, mail: c.email_verified === true && typeof c.email === 'string' ? c.email.trim().toLowerCase() : '', name: String(c.given_name || c.name || '').slice(0, 40) };
  };
}
