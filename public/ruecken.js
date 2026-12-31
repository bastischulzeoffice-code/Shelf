// Fotografierter Buchrücken: vier Ecken im Foto, daraus wird ein gerades Bild.
// Punkte sind [x, y] im Bild, in der Reihenfolge oben links, oben rechts, unten rechts, unten links.
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export function size([a, b, c, d]) { const w = (dist(a, b) + dist(d, c)) / 2, h = (dist(a, d) + dist(b, c)) / 2, r = Math.min(.6, Math.max(.04, w / (h || 1))), H = Math.round(Math.min(900, Math.max(300, h))); return { w: Math.max(12, Math.round(H * r)), h: H, wide: Math.round(r * 100) }; }
// Projektive Abbildung vom Einheitsquadrat auf das Viereck.
export function mapper([p, q, r, s]) {
  const sx = p[0] - q[0] + r[0] - s[0], sy = p[1] - q[1] + r[1] - s[1], ax = q[0] - r[0], bx = s[0] - r[0], ay = q[1] - r[1], by = s[1] - r[1], n = ax * by - bx * ay || 1e-9, g = (sx * by - bx * sy) / n, h = (ax * sy - sx * ay) / n;
  return (u, v) => { const k = g * u + h * v + 1; return [((q[0] - p[0] + g * q[0]) * u + (s[0] - p[0] + h * s[0]) * v + p[0]) / k, ((q[1] - p[1] + g * q[1]) * u + (s[1] - p[1] + h * s[1]) * v + p[1]) / k]; };
}
// Die Ecken müssen ein Viereck ohne Überkreuzung bilden, sonst kippt das Bild.
export const convex = q => q.every((a, i) => { const b = q[(i + 1) % 4], c = q[(i + 2) % 4]; return (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]) > 0; });
export function straight(src, quad, w, h) {
  const { data: d, width: W, height: H } = src, out = new Uint8ClampedArray(w * h * 4), m = mapper(quad);
  for (let y = 0, o = 0; y < h; y++) for (let x = 0; x < w; x++, o += 4) {
    const [px, py] = m((x + .5) / w, (y + .5) / h), X = Math.min(W - 1.001, Math.max(0, px - .5)), Y = Math.min(H - 1.001, Math.max(0, py - .5)), i = X | 0, j = Y | 0, fx = X - i, fy = Y - j, k = (j * W + i) * 4, l = k + W * 4;
    for (let c = 0; c < 3; c++) out[o + c] = (d[k + c] * (1 - fx) + d[k + 4 + c] * fx) * (1 - fy) + (d[l + c] * (1 - fx) + d[l + 4 + c] * fx) * fy; out[o + 3] = 255;
  }
  return out;
}

// Oberfläche: Foto mit verschiebbarem Rahmen. `box` enthält canvas, svg polygon, vier .grip und .prev.
export function editor(box, photo) {
  const canvas = box.querySelector('canvas.shot'), poly = box.querySelector('polygon'), grips = [...box.querySelectorAll('.grip')], prev = box.querySelector('.prev'), area = box.querySelector('.shotbox'); let q, data, raf = 0;
  const cx = canvas.getContext('2d', { willReadFrequently: true });
  const load = (img, turn) => { const k = Math.min(1, 1600 / Math.max(img.width, img.height)), w = Math.round(img.width * k), h = Math.round(img.height * k); let s = img; if (img === canvas) { s = document.createElement('canvas'); s.width = w; s.height = h; s.getContext('2d').drawImage(canvas, 0, 0); } canvas.width = turn ? h : w; canvas.height = turn ? w : h; if (turn) { cx.translate(h, 0); cx.rotate(Math.PI / 2); } cx.drawImage(s, 0, 0, w, h); cx.setTransform(1, 0, 0, 1, 0, 0); data = cx.getImageData(0, 0, canvas.width, canvas.height); area.style.setProperty('--ar', canvas.width / canvas.height); const W = canvas.width, H = canvas.height; q = [[W * .38, H * .1], [W * .62, H * .1], [W * .62, H * .9], [W * .38, H * .9]]; draw(); };
  const make = (h) => { const s = size(q), k = h ? h / s.h : 1, w = Math.max(6, Math.round(s.w * k)), H = Math.round(s.h * k), c = document.createElement('canvas'); c.width = w; c.height = H; c.getContext('2d').putImageData(new ImageData(straight(data, q, w, H), w, H), 0, 0); return { c, wide: s.wide }; };
  const draw = () => { const W = canvas.width, H = canvas.height; poly.ownerSVGElement.setAttribute('viewBox', `0 0 ${W} ${H}`); poly.setAttribute('points', q.map(p => p.join()).join(' ')); grips.forEach((g, i) => { g.style.left = q[i][0] / W * 100 + '%'; g.style.top = q[i][1] / H * 100 + '%'; }); cancelAnimationFrame(raf); raf = requestAnimationFrame(() => prev.replaceChildren(make(200).c)); };
  const move = (from, i, dx, dy) => { const W = canvas.width, H = canvas.height, n = from.map((p, k) => i < 0 || k === i ? [p[0] + dx, p[1] + dy] : p); if (i < 0 ? n.some(p => p[0] < 0 || p[1] < 0 || p[0] > W || p[1] > H) : false) return; const c = n.map(p => [Math.min(W, Math.max(0, p[0])), Math.min(H, Math.max(0, p[1]))]); if (convex(c)) { q = c; draw(); } };
  let g = null; area.addEventListener('pointerdown', e => { const i = grips.indexOf(e.target.closest('.grip')); if (i < 0 && e.target !== poly) return; e.preventDefault(); area.setPointerCapture(e.pointerId); g = { i, x: e.clientX, y: e.clientY, q }; });
  area.addEventListener('pointermove', e => { if (!g) return; const k = canvas.width / area.clientWidth; move(g.q, g.i, (e.clientX - g.x) * k, (e.clientY - g.y) * k); }); for (const t of ['pointerup', 'pointercancel']) area.addEventListener(t, () => { g = null; });
  grips.forEach((el, i) => el.addEventListener('keydown', e => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (d) { e.preventDefault(); const s = canvas.width / 100; move(q, i, d[0] * s, d[1] * s); } }));
  load(photo); return { turn: () => load(canvas, true), result: () => make() };
}
