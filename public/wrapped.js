// Shelf Wrapped: das Lesejahr als Folge ganzer Seiten, jede wie ein Leineneinband. Die Zahlen kommen aus core.js (wrapped).
// h = Helfer aus app.js: esc, nf, pl, cover, tone, ink, MON, owl.
const CLOTH = { rot: '#741d2a', gruen: '#1b4a39', blau: '#22375f', ocker: '#874a13', pflaume: '#552a55', petrol: '#134b54', rost: '#7f3318' };
const big = (n, h) => `<div class="wbig" data-n="${n}">${h.nf(n)}</div>`;
export function slides(w, h) {
  const { esc, nf, pl, cover, tone, ink, MON } = h, out = [], add = (c, html) => out.push({ c: CLOTH[c], html }), pics = (l, n, cls = '') => `<div class="wpics ${cls}">${l.slice(0, n).map((b, i) => `<div style="--i:${i}">${cover(b)}</div>`).join('')}</div>`, back = (b, i, k) => { const t = tone(b); return `<i style="--i:${i};--t:${t};--k:${k}"><span style="color:${ink(t)}">${esc(b.title)}</span></i>`; };
  add('rot', `<p class="wlab">Shelf Wrapped</p><h2>Dein Lesejahr ${w.year}</h2><p>${w.open ? 'Stand heute. ' : ''}Tippe zum Umblättern.</p><div class="wspines">${w.read.slice(0, 9).map((b, i) => back(b, i, 55 + (i * 37) % 45)).join('')}</div>`);
  add('gruen', `<p class="wlab">Ausgelesen</p>${big(w.books, h)}<h3>${w.books === 1 ? 'Buch' : 'Bücher'} in einem Jahr</h3>${w.goal ? `<p>${w.books >= w.goal ? `Dein Ziel von ${pl(w.goal, 'Buch', 'Büchern')} ist geschafft.` : `Dein Ziel waren ${pl(w.goal, 'Buch', 'Bücher')}.`}</p>` : ''}${pics(w.read, 12, 'many')}`);
  if (w.pages) add('blau', `<p class="wlab">Umgeblättert</p>${big(w.pages, h)}<h3>Seiten</h3>${w.cm >= 3 ? `<p>Aufeinandergelegt ein Papierstapel von etwa ${w.cm >= 100 ? (w.cm / 100).toLocaleString('de-DE', { maximumFractionDigits: 1 }) + ' m' : w.cm + ' cm'}${w.than ? `, höher als ${w.than}` : ''}.</p>` : ''}<div class="wstack">${w.read.slice(0, 9).map((b, i) => back(b, i, 62 + (i * 29) % 34)).join('')}</div>`);
  if (w.month) { const mx = Math.max(...w.months.map(m => m.n)); add('ocker', `<p class="wlab">Dein stärkster Monat</p><h2 class="wname">${MON[w.month.i]}</h2><p>${pl(w.month.n, 'Buch', 'Bücher')}${w.month.pages ? ` mit ${pl(w.month.pages, 'Seite', 'Seiten')}` : ''}</p><div class="wcols" aria-hidden="true">${w.months.map((m, i) => `<div class="${i === w.month.i ? 'peak' : ''}"><i style="--i:${i};height:${m.n / mx * 100}%"></i>${MON[i][0]}</div>`).join('')}</div>`); }
  if (w.genres.length) add('pflaume', `<p class="wlab">Dein Genre</p><h2 class="wname">${esc(w.genres[0][0])}</h2><p>${w.genres.length > 1 ? `${nf(w.genres[0][1])} von ${pl(w.read.length, 'Buch', 'Büchern')}` : 'Dabei bist du geblieben.'}</p>${w.genres.length > 1 ? `<ol class="wbars">${w.genres.slice(0, 5).map(([g, n], i) => `<li style="--i:${i}"><span>${esc(g)}</span><b>${n}</b><i style="width:${n / w.genres[0][1] * 100}%"></i></li>`).join('')}</ol>` : pics(w.read, 3)}`);
  if (w.author) add('petrol', `<p class="wlab">Am häufigsten gelesen</p><h2 class="wname">${esc(w.author.name)}</h2><p>${pl(w.author.books.length, 'Buch', 'Bücher')} in diesem Jahr</p>${pics(w.author.books, 4, w.author.books.length > 3 ? 'four' : '')}`);
  if (w.days >= 5) add('rost', `<p class="wlab">Lesetage</p>${big(w.days, h)}<h3>Tage mit einem Buch</h3><p>Deine längste Serie: ${pl(w.streak, 'Tag', 'Tage')} am Stück.${w.min >= 60 ? ` Die Leseuhr lief ${pl(Math.round(w.min / 60), 'Stunde', 'Stunden')}.` : ''}</p><div class="wdays" aria-hidden="true">${w.dots.map(x => `<i class="${x ? 'on' : ''}"></i>`).join('')}</div>`);
  if (w.longest && w.fastest) add('gruen', `<p class="wlab">Zwei Rekorde</p><div class="wtwo"><div style="--i:0">${cover(w.longest)}<b>Das dickste</b><span>${pl(w.longest.pages, 'Seite', 'Seiten')}</span></div><div style="--i:2">${cover(w.fastest.b)}<b>Das schnellste</b><span>${w.fastest.days === 1 ? 'an einem Tag' : `in ${nf(w.fastest.days)} Tagen`}</span></div></div>`);
  if (w.best.length) add('rot', `<p class="wlab">Deine Lieblinge</p><ol class="wbest">${w.best.map((b, i) => `<li style="--i:${i}"><em>${i + 1}</em>${cover(b)}<div><b>${esc(b.title)}</b><span>${esc(b.author)}</span></div></li>`).join('')}</ol>`);
  add('blau', `<p class="wlab">Dein Lesetyp</p><div class="wowl">${h.owl}</div><h2 class="wname">${esc(w.type.name)}</h2><p>${esc(w.type.text)}</p>`);
  out.push({ c: '#190d06', last: true, html: `<canvas class="wposter" width="1080" height="1920" role="img" aria-label="Mein Lesejahr ${w.year}: ${w.books} Bücher, ${nf(w.pages)} Seiten"></canvas><button class="btn" data-w="share" disabled>Bild teilen</button>` });
  return out;
}

// Das Bild zum Teilen, 1080 mal 1920 für Storys.
export async function poster(c, w, h) {
  const x = c.getContext('2d'), W = 1080, serif = 'ui-serif, "New York", Georgia, serif', gold = '#f0c56a', cream = '#fbeed2';
  const text = (t, X, Y, size, color, font = serif, weight = 700, max = 900, align = 'center') => { let s = size; do { x.font = `${weight} ${s}px ${font}`; s -= 2; } while (x.measureText(t).width > max && s > 26); while (x.measureText(t).width > max && t.length > 4) t = t.slice(0, -2).trimEnd() + '…'; x.fillStyle = color; x.textAlign = align; x.fillText(t, X, Y); };
  const one = id => new Promise(r => { const i = new Image(), z = setTimeout(() => r(null), 5000); i.onload = () => { clearTimeout(z); r(i); }; i.onerror = () => { clearTimeout(z); r(null); }; i.src = '/api/cover/' + id; }), load = async b => b.cover && await one(b.cover) || (b.cover.startsWith('ol-') && b.isbn ? one('isbn-' + b.isbn) : null);
  const list = [...new Set([...w.best, ...w.read])], n = list.length >= 8 ? 8 : list.length >= 4 ? 4 : list.length, l = list.slice(0, n), imgs = await Promise.all(l.map(load));
  x.fillStyle = CLOTH.rot; x.fillRect(0, 0, W, 1920); x.fillStyle = 'rgba(0,0,0,.07)'; for (let i = 0; i < 1920; i += 6) x.fillRect(0, i, W, 2); for (let i = 0; i < W; i += 6) x.fillRect(i, 0, 2, 1920);
  const g = x.createLinearGradient(0, 0, 90, 0); g.addColorStop(0, 'rgba(0,0,0,.45)'); g.addColorStop(.6, 'rgba(255,255,255,.08)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 90, 1920);
  x.strokeStyle = gold; x.lineWidth = 5; x.strokeRect(44, 44, W - 88, 1832); x.lineWidth = 2; x.strokeRect(58, 58, W - 116, 1804);
  text('Shelf Wrapped', W / 2, 168, 44, gold); text(`Mein Lesejahr ${w.year}`, W / 2, 268, 88, cream);
  const cols = Math.min(4, n), cw = n <= 3 ? 250 : 206, ch = cw * 1.5, gap = 24, x0 = (W - cols * cw - (cols - 1) * gap) / 2, rows = Math.ceil(n / 4), y0 = 340 + (rows < 2 ? 120 : 0);
  l.forEach((b, i) => { const X = x0 + i % 4 * (cw + gap), Y = y0 + (i / 4 | 0) * (ch + gap), m = imgs[i]; x.save(); x.shadowColor = 'rgba(0,0,0,.5)'; x.shadowBlur = 24; x.shadowOffsetY = 12; x.fillStyle = h.tone(b); x.beginPath(); x.roundRect(X, Y, cw, ch, 8); x.fill(); x.restore(); x.save(); x.clip(); if (m) { const k = Math.max(cw / m.width, ch / m.height), a = cw / k, z = ch / k; x.drawImage(m, (m.width - a) / 2, (m.height - z) / 2, a, z, X, Y, cw, ch); } else { x.fillStyle = h.ink(h.tone(b)); x.textAlign = 'left'; x.font = `700 28px ${serif}`; let line = '', yy = Y + 44; for (const t of b.title.split(' ')) { if (line && x.measureText(line + ' ' + t).width > cw - 32) { x.fillText(line, X + 16, yy, cw - 32); line = t; yy += 34; if (yy > Y + ch - 30) break; } else line = line ? line + ' ' + t : t; } if (yy <= Y + ch - 30) x.fillText(line, X + 16, yy, cw - 32); } x.restore(); });
  text(h.nf(w.books), 310, 1190, 150, gold, serif, 700, 400); text(w.books === 1 ? 'Buch' : 'Bücher', 310, 1250, 44, cream, 'system-ui', 500); text(h.nf(w.pages), 770, 1190, 150, gold, serif, 700, 460); text('Seiten', 770, 1250, 44, cream, 'system-ui', 500);
  x.fillStyle = gold; x.fillRect(140, 1310, W - 280, 2);
  const r = [w.genres[0] && ['Lieblingsgenre', w.genres[0][0]], w.author && ['Am häufigsten gelesen', w.author.name], w.month && ['Stärkster Monat', h.MON[w.month.i]], ['Lesetyp', w.type.name]].filter(Boolean); r.forEach(([a, b], i) => { const Y = 1395 + i * 116; text(a, 140, Y, 34, gold, 'system-ui', 500, 800, 'left'); text(b, 140, Y + 54, 52, cream, serif, 700, 800, 'left'); });
}

export function play(box, w, h) {
  const l = slides(w, h); let i = -1, raf = 0, press = null, file = null;
  box.innerHTML = `<div class="wstage"><div class="wtop" aria-hidden="true">${l.map(() => '<span><i></i></span>').join('')}</div><button class="wx" data-w="close" aria-label="Schließen">✕</button><div class="wpage" aria-live="polite"></div></div>`;
  const page = box.querySelector('.wpage'), stage = box.querySelector('.wstage'), bars = [...box.querySelectorAll('.wtop span')], still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  for (const b of w.read.slice(0, 12)) if (b.cover) new Image().src = '/api/cover/' + b.cover;
  const count = () => { const e = page.querySelector('.wbig'); if (!e || still) return; const n = +e.dataset.n, t0 = performance.now(), f = t => { const k = Math.min(1, (t - t0) / 1300), v = Math.round(n * (1 - (1 - k) ** 4)); e.textContent = h.nf(v); if (k < 1) raf = requestAnimationFrame(f); }; e.textContent = '0'; raf = requestAnimationFrame(f); };
  async function share() { if (!file) return; try { if (navigator.canShare?.({ files: [file] })) return await navigator.share({ files: [file] }); } catch (e) { if (e.name === 'AbortError') return; } const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
  function show(n) {
    if (n < 0) n = 0; if (n >= l.length || n === i) return; i = n; cancelAnimationFrame(raf); stage.style.setProperty('--c', l[i].c); page.className = 'wpage'; void page.offsetWidth; page.className = 'wpage in' + (l[i].last ? ' last' : ''); page.innerHTML = l[i].html; bars.forEach((b, k) => { b.className = k < i ? 'done' : k === i && !l[i].last ? 'cur' : k === i ? 'done' : ''; }); count();
    if (l[i].last) { const c = page.querySelector('canvas'), b = page.querySelector('[data-w=share]'); poster(c, w, h).then(() => new Promise(r => c.toBlob(r, 'image/jpeg', .9))).then(x => { file = new File([x], `shelf-wrapped-${w.year}.jpg`, { type: 'image/jpeg' }); b.disabled = false; }).catch(e => console.error(e)); }
  }
  // Tippen links blättert zurück, sonst weiter. Halten hält an, nach unten wischen schließt.
  box.onpointerdown = e => { if (e.target.closest('[data-w]')) return; press = { x: e.clientX, y: e.clientY, t: performance.now() }; stage.classList.add('hold'); };
  box.onpointerup = e => { stage.classList.remove('hold'); const p = press; press = null; if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; if (dy > 90 && dy > Math.abs(dx)) return box.close(); if (Math.abs(dx) > 50) return show(i + (dx < 0 ? 1 : -1)); if (performance.now() - p.t < 350 && Math.hypot(dx, dy) < 12) { const r = stage.getBoundingClientRect(); show(i + (e.clientX - r.left < r.width * .32 ? -1 : 1)); } };
  box.onpointercancel = () => { press = null; stage.classList.remove('hold'); };
  box.onclick = e => { const a = e.target.closest('[data-w]')?.dataset.w; if (a === 'close') box.close(); if (a === 'share') share(); };
  box.onkeydown = e => { if (e.key === 'ArrowRight') show(i + 1); if (e.key === 'ArrowLeft') show(i - 1); }; box.oncontextmenu = e => e.preventDefault();
  box.onanimationend = e => { if (e.animationName === 'wbar') show(i + 1); }; box.onclose = () => { cancelAnimationFrame(raf); box.innerHTML = ''; };
  box.showModal(); show(0);
}
