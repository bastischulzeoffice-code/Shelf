// Anmeldung im Browser. Gegenstück ist src/konto-core.mjs. Runden und Salz nie ändern, sonst passt kein Passwort mehr.
(() => {
  // Das Passwort bleibt auf dem Gerät, verschickt wird nur der daraus berechnete Schlüssel.
  async function key(mail, pw) {
    const e = new TextEncoder(), k = await crypto.subtle.importKey('raw', e.encode(pw.normalize('NFC')), 'PBKDF2', false, ['deriveBits']);
    const b = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: e.encode('shelf:' + mail), iterations: 600000 }, k, 256);
    return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
  }
  async function call(body) {
    const r = await fetch('/api/konto', body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : { cache: 'no-store' });
    const d = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(d.error || r.status), { code: d.error, status: r.status }); return d;
  }
  const enter = async (op, mail, pw, more) => { mail = mail.trim().toLowerCase(); const d = await call({ op, mail, key: await key(mail, pw), ...more }); return { ...d.user, code: d.code }; };
  // Google: hin mit einer Zufallszahl, zurück kommt ein Token hinter dem # der Adresse. Es wird nur angenommen, wenn dieses Gerät die Anmeldung begonnen hat.
  const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''), rnd = () => hex(crypto.getRandomValues(new Uint8Array(32))), G = 'shelf-google';
  async function toGoogle(link) {
    const raw = rnd(), state = rnd(); localStorage.setItem(G, JSON.stringify({ raw, state, link, at: Date.now() }));
    location.href = 'https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({ client_id: window.Konto.google, redirect_uri: location.origin, response_type: 'id_token', scope: 'openid email profile', prompt: 'select_account', state, nonce: hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw))) });
  }
  const back = (() => {
    const h = new URLSearchParams(location.hash.slice(1)), state = h.get('state'); if (!state || !(h.has('id_token') || h.has('error'))) return null;
    history.replaceState(null, '', location.pathname + location.search); let w = null; try { w = JSON.parse(localStorage.getItem(G)); } catch { } localStorage.removeItem(G);
    if (!w || w.state !== state || Date.now() - w.at > 36e5) return { error: 'google' };
    return h.has('error') ? { error: h.get('error') === 'access_denied' ? '' : 'google' } : { token: h.get('id_token'), nonce: w.raw, link: !!w.link };
  })();
  window.Konto = {
    google: null, back, toGoogle, withGoogle: async ({ token, nonce, link }) => call({ op: 'google', token, nonce, link }), ungoogle: async () => (await call({ op: 'ungoogle' })).user,
    login: (m, p) => enter('login', m, p), signup: (m, p) => enter('signup', m, p), recover: (m, code, p) => enter('recover', m, p, { code }),
    password: async (m, old, pw) => { m = m.trim().toLowerCase(); const [a, b] = await Promise.all([key(m, old), key(m, pw)]); return call({ op: 'password', old: a, key: b }); },
    newCode: async () => (await call({ op: 'code' })).code, logout: () => call({ op: 'logout' }),
    getUser: async () => { const d = await call(); window.Konto.google = d.google; return d.user; }
  };
})();
