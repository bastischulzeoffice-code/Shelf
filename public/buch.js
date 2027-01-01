// Detailansicht als Buch: Das Cover klappt auf, dann schreibt sich die Seite selbst.
// Alles mit data-ink wird geschrieben. Davor und danach steht dort normaler Text, die einzelnen Buchstaben gibt es nur während der Bewegung.
const FLY = 1450, WRITE = 1900, SLOW = 42;
let stop = null;
export const finish = () => stop?.();
export function play(sheet, cover) {
  finish(); if (matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  const body = sheet.querySelector('.body'), jobs = [...body.querySelectorAll('[data-ink]')].map(e => ({ e, text: e.textContent })).filter(j => j.text.trim()); let raf = 0, timer = 0, over = false;
  const fly = document.createElement('div'); fly.className = 'fly'; fly.setAttribute('aria-hidden', 'true'); fly.innerHTML = `<div class="tome"><div class="leaf"></div><div class="leaf two"></div><div class="lid3"><div class="face">${cover}</div><div class="inner"></div></div></div>`;
  const pen = document.createElement('i'); pen.className = 'pen'; pen.setAttribute('aria-hidden', 'true'); pen.innerHTML = '<svg viewBox="0 0 48 48"><path d="M3 45C10 24 22 8 44 3c1 12-4 20-12 25-6 4-13 5-19 5L6 45z" fill="#fff6df" stroke="#8a5a1c" stroke-width="1.500" stroke-linejoin="round"/><path d="M4 45C14 28 25 17 38 9" fill="none" stroke="#8a5a1c" stroke-width="1.500"/></svg>';
  sheet.append(fly); body.append(pen); sheet.classList.add('opening');
  // Wörter bleiben bis auf Bindestriche ganz, damit der Umbruch derselbe ist wie beim fertigen Text.
  const all = []; for (const j of jobs) { j.e.textContent = ''; for (const part of j.text.match(/\s+|[^\s-]*-+|[^\s-]+/g)) { if (!part.trim()) { j.e.append(part); continue; } const w = document.createElement('span'); w.className = 'word'; for (const c of part) { const s = document.createElement('span'); s.className = 'ch'; s.textContent = c; w.append(s); all.push(s); } j.e.append(w); } }
  const step = Math.min(SLOW, WRITE / (all.length || 1)); let n = 0, t0 = 0, spark = 0;
  const end = () => { if (over) return; over = true; stop = null; cancelAnimationFrame(raf); clearTimeout(timer); sheet.classList.remove('opening', 'writing'); fly.remove(); pen.remove(); body.querySelectorAll('.spark').forEach(x => x.remove()); for (const j of jobs) j.e.textContent = j.text; };
  const write = t => {
    if (!sheet.open || !body.isConnected) return end(); t0 ||= t; const to = Math.min(all.length, Math.floor((t - t0) / step) + 1); while (n < to) all[n++].classList.add('on');
    const c = all[n - 1]; if (c) { const r = c.getBoundingClientRect(), b = body.getBoundingClientRect(), x = r.right - b.left, y = r.top - b.top + r.height * .72 + Math.sin(t / 45) * 3; pen.style.transform = `translate(${x}px,${y}px)`; if (t - spark > 55) { spark = t; const s = document.createElement('i'); s.className = 'spark'; s.style.cssText = `left:${x}px;top:${y}px;--x:${Math.random() * 34 - 17}px;--y:${Math.random() * 26 + 4}px`; s.onanimationend = () => s.remove(); body.append(s); } }
    if (n < all.length) raf = requestAnimationFrame(write); else { sheet.classList.remove('writing'); timer = setTimeout(end, 950); }
  };
  stop = end; const font = document.fonts.load('600 30px Hand', 'Aä').catch(() => {});
  timer = setTimeout(async () => { await Promise.race([font, new Promise(r => setTimeout(r, 400))]); if (over) return; fly.remove(); sheet.classList.remove('opening'); sheet.classList.add('writing'); raf = requestAnimationFrame(write); }, FLY);
  // Ein Tipp überspringt alles.
  fly.onclick = e => { e.stopPropagation(); end(); };
}
