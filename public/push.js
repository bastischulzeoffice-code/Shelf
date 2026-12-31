// Benachrichtigungen auf diesem Gerät an- und abmelden. Der Server dazu ist src/melden.mjs.
const LSK = 'shelf-push', can = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const call = async b => { const r = await fetch('/api/push', b && { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) }), d = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(d.error || 'server'), { code: d.error }); return d; };
const bytes = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)), cur = async () => (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription();
const zone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
export const info = () => call(), pref = p => call({ op: 'prefs', ...p, tz: zone() }), test = () => call({ op: 'test' });
export const state = () => { const ios = /iPhone|iPad/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); return !can() ? ios && !navigator.standalone ? 'home' : 'none' : Notification.permission === 'denied' ? 'denied' : localStorage.getItem(LSK) && Notification.permission === 'granted' ? 'on' : 'off'; };
async function join(key) { const reg = await navigator.serviceWorker.ready, s = await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key) }); await call({ op: 'on', sub: s.toJSON(), tz: zone() }); localStorage.setItem(LSK, '1'); }
// Muss direkt aus einem Tippen kommen, sonst fragt das iPhone nicht.
export async function on(key) { if (await Notification.requestPermission() !== 'granted') return false; await join(key); return true; }
export async function off(tell = true) { localStorage.removeItem(LSK); if (!can()) return; const s = await cur(); if (!s) return; if (tell) await call({ op: 'off', ep: s.endpoint }).catch(() => {}); await s.unsubscribe(); }
// Bei jedem Start: Das Gerät kann eine neue Adresse bekommen haben oder vom Server vergessen worden sein.
export async function renew() { if (state() === 'on') await join((await call()).key); }
