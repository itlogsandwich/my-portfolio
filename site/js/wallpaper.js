// Wallpaper: the banner's eye over faint survey contours (canvas artboard W4, a W2 + W3 mix).
// It starts shut and opens as the visitor discovers things (see exposure.js); fully perceived,
// its redacted pupil follows the pointer.

const NS = 'http://www.w3.org/2000/svg';
const OPENNESS = [0, 0.12, 0.45, 0.8, 1]; // per stage: shut, slit, half, open, perceived
const C = { x: 890, y: 470 };
const LEFT = 520;
const RIGHT = 1260;
const LIFT = 300; // lid height at fully open

const node = (tag, attrs = {}, parent) => {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  parent?.append(n);
  return n;
};

const almond = o =>
  `M${LEFT} ${C.y} Q ${C.x} ${C.y - LIFT * o} ${RIGHT} ${C.y} Q ${C.x} ${C.y + LIFT * o} ${LEFT} ${C.y} Z`;

function contours() {
  const rings = [];
  for (const [ox, oy, n, first, step] of [[C.x, C.y, 12, 218, 48], [180, 820, 5, 60, 60]]) {
    for (let i = 1; i <= n; i++) {
      const base = first + (i - 1) * step;
      const pts = [];
      for (let k = 0; k <= 40; k++) {
        const a = (k / 40) * Math.PI * 2;
        const wob = 1 + 0.15 * Math.sin(a * 3 + i * 0.7) + 0.07 * Math.cos(a * 5 + i);
        pts.push([ox + Math.cos(a) * base * 1.35 * wob, oy + Math.sin(a) * base * wob]);
      }
      rings.push({
        d: pts.map((p, k) => `${k ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ') + ' Z',
        red: i % 4 === 0,
      });
    }
  }
  return rings;
}

export function mountWallpaper(el, exposure, { reduced = false, coarse = false } = {}) {
  const svg = node('svg', { viewBox: '0 0 1440 900', preserveAspectRatio: 'xMidYMid slice', width: '100%', height: '100%', 'aria-hidden': 'true', focusable: 'false' });
  const defs = node('defs', {}, svg);
  const clip = node('clipPath', { id: 'eye-lids' }, defs);
  const clipPath = node('path', {}, clip);
  const grad = node('radialGradient', { id: 'eye-glow' }, defs);
  node('stop', { offset: '0', 'stop-color': '#e0262b' }, grad);
  node('stop', { offset: '1', 'stop-color': '#e0262b', 'stop-opacity': '0' }, grad);

  for (const r of contours()) {
    node('path', { d: r.d, fill: 'none', stroke: r.red ? 'rgba(224,38,43,0.16)' : 'rgba(150,150,160,0.08)', 'stroke-width': '1' }, svg);
  }
  const glow = node('circle', { cx: C.x, cy: C.y, r: '260', fill: 'url(#eye-glow)' }, svg);
  const inside = node('g', { 'clip-path': 'url(#eye-lids)' }, svg);
  const iris = node('g', { class: 'iris' }, inside);
  node('circle', { cx: C.x, cy: C.y, r: '150', fill: 'none', stroke: 'rgba(224,38,43,0.25)', 'stroke-width': '2' }, iris);
  node('circle', { cx: C.x, cy: C.y, r: '118', fill: 'none', stroke: 'rgba(224,38,43,0.13)', 'stroke-width': '1' }, iris);
  node('circle', { cx: C.x, cy: C.y, r: '62', fill: '#040404', stroke: 'rgba(224,38,43,0.4)', 'stroke-width': '1.5' }, iris);
  node('rect', { x: C.x - 45, y: C.y - 12, width: '90', height: '24', fill: 'rgba(224,38,43,0.6)' }, iris);
  const outline = node('path', { fill: 'none', stroke: 'rgba(201,201,201,0.14)', 'stroke-width': '2' }, svg);
  const lashes = node('path', {
    d: [[640, 18, -10, 22], [760, 26, -4, 24], [890, 28, 0, 24], [1020, 26, 4, 24], [1140, 18, 10, 22]]
      .map(([x, dy, lx, ly]) => `M${x} ${C.y + dy} l ${lx} ${ly}`).join(' '),
    fill: 'none', stroke: 'rgba(201,201,201,0.08)', 'stroke-width': '1.5',
  }, svg);
  el.replaceChildren(svg);

  let open = 0;
  let anim = 0;
  function draw(o) {
    open = o;
    const d = almond(o);
    clipPath.setAttribute('d', d);
    outline.setAttribute('d', d);
    lashes.style.display = o < 0.02 ? '' : 'none';
    glow.setAttribute('opacity', (0.05 + 0.25 * o).toFixed(3));
    svg.dataset.open = o.toFixed(2);
  }

  function show() {
    const stage = exposure.stage();
    svg.dataset.stage = String(stage);
    const target = OPENNESS[stage];
    cancelAnimationFrame(anim);
    if (reduced) { draw(target); return; }
    const from = open;
    const t0 = performance.now();
    const step = now => {
      const t = Math.min(1, (now - t0) / 1200);
      const ease = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
      draw(from + (target - from) * ease);
      if (t < 1) anim = requestAnimationFrame(step);
    };
    anim = requestAnimationFrame(step);
    if (stage < 4) iris.removeAttribute('transform');
  }

  // Fully perceived: the pupil looks at the pointer.
  document.addEventListener('pointermove', e => {
    if (reduced || coarse || exposure.stage() < 4) return;
    const ctm = svg.getScreenCTM();
    if (!ctm) return;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse());
    const dx = p.x - C.x;
    const dy = p.y - C.y;
    const len = Math.hypot(dx, dy) || 1;
    const k = Math.min(1, len / 600);
    iris.setAttribute('transform', `translate(${((dx / len) * 70 * k).toFixed(1)} ${((dy / len) * 45 * k).toFixed(1)})`);
  });

  draw(0);
  exposure.onChange(show);
  show();
}

/** The bar's launcher button: a small eye that mirrors the wallpaper's stage (and glances at the pointer when perceived). */
export function mountBarEye(button, exposure, { reduced = false, coarse = false } = {}) {
  // Drawn for ~30x18 px: thick strokes and a solid pupil; fine detail turns to mush at this size.
  const W = 30;
  const H = 18;
  const mid = { x: W / 2, y: H / 2 };
  const svg = node('svg', { viewBox: `0 0 ${W} ${H}`, width: String(W), height: String(H), 'aria-hidden': 'true', focusable: 'false' });
  const id = `bar-eye-${Math.random().toString(36).slice(2, 8)}`;
  const clipPath = node('path', {}, node('clipPath', { id }, node('defs', {}, svg)));
  const iris = node('g', {}, node('g', { 'clip-path': `url(#${id})` }, svg));
  node('circle', { cx: mid.x, cy: mid.y, r: '3.8', fill: '#e0262b' }, iris);
  node('rect', { x: mid.x - 3.8, y: mid.y - 0.8, width: '7.6', height: '1.6', fill: '#0c0c0e' }, iris); // the redacted pupil
  const outline = node('path', { fill: 'none', stroke: '#e0262b', 'stroke-width': '2', 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, svg);
  const lashes = node('path', {
    d: `M9 12.6 l-1.4 2.6 M${mid.x} 13.6 l0 2.8 M21 12.6 l1.4 2.6`,
    fill: 'none', stroke: '#e0262b', 'stroke-width': '1.6', 'stroke-linecap': 'round',
  }, svg);
  button.replaceChildren(svg);

  const draw = () => {
    const stage = exposure.stage();
    const lift = 14 * OPENNESS[stage]; // a quadratic peaks at half its control height: 7 px when fully open
    const shut = lift < 0.5;
    // shut: one lid curving down over the eye, lashes under it; otherwise an almond that widens
    const d = shut
      ? `M3 ${mid.y} Q ${mid.x} ${mid.y + 7} ${W - 3} ${mid.y}`
      : `M2 ${mid.y} Q ${mid.x} ${mid.y - lift} ${W - 2} ${mid.y} Q ${mid.x} ${mid.y + lift} 2 ${mid.y} Z`;
    clipPath.setAttribute('d', shut ? 'M0 0' : d);
    outline.setAttribute('d', d);
    lashes.style.display = shut ? '' : 'none';
    svg.dataset.stage = String(stage);
    if (stage < 4) iris.removeAttribute('transform');
    // the browser tab shows the same eye, padded to a square
    const icon = document.querySelector('link[rel="icon"]');
    if (icon) {
      const square = svg.cloneNode(true);
      square.setAttribute('viewBox', `0 ${(H - W) / 2} ${W} ${W}`);
      square.setAttribute('width', '32');
      square.setAttribute('height', '32');
      icon.href = 'data:image/svg+xml,' + encodeURIComponent(new XMLSerializer().serializeToString(square));
    }
  };
  document.addEventListener('pointermove', e => {
    if (reduced || coarse || exposure.stage() < 4) return;
    const r = button.getBoundingClientRect();
    const dx = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / 300));
    const dy = Math.max(-1, Math.min(1, (e.clientY - (r.top + r.height / 2)) / 300));
    iris.setAttribute('transform', `translate(${(dx * 3).toFixed(2)} ${(dy * 1.5).toFixed(2)})`);
  });
  exposure.onChange(draw);
  draw();
}
