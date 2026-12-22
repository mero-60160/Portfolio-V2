// Ligne élastique : chaque lettre a sa propre largeur, et la ligne remplit toujours tout l'espace.
// Quand une lettre s'élargit (pointeur, défilement), ses voisines se serrent pour lui faire de la place.

const STOPS = [50, 100, 150];
const WEIGHT = 800;
const widths = new Map(); // caractère → avance en em, pour chaque largeur de STOPS

function measure(chars) {
  const missing = [...new Set(chars)].filter((c) => !widths.has(c));
  if (!missing.length) return;
  const box = document.createElement('div');
  box.style.cssText = `position:absolute;visibility:hidden;white-space:pre;font:${WEIGHT} 200px "Anybody Variable",sans-serif`;
  const probes = missing.map((c) =>
    STOPS.map((stop) => {
      const s = document.createElement('span');
      s.style.cssText = `display:inline-block;font-stretch:${stop}%`;
      s.textContent = c;
      box.append(s);
      return s;
    }),
  );
  document.body.append(box);
  missing.forEach((c, i) => widths.set(c, probes[i].map((s) => s.getBoundingClientRect().width / 200)));
  box.remove();
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const advance = ([a, b, c], s) => (s < 100 ? a + ((b - a) * (s - 50)) / 50 : b + ((c - b) * (s - 100)) / 50);
const ease = (t) => 1 - (1 - t) ** 4;

const lines = new Set();
let raf = 0;
let last = 0;
let scroll = 0;
let velocity = 0;

function tick(now) {
  raf = 0;
  const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
  last = now;
  const y = window.scrollY;
  const v = clamp((y - scroll) / dt / 3000, -1, 1);
  scroll = y;
  velocity += (v - velocity) * Math.min(1, dt * 9);
  let busy = Math.abs(velocity) > 0.004;
  for (const line of lines) if (line.visible) busy = line.step(dt, velocity) || busy;
  if (busy) wake();
}

function wake() {
  if (raf) return;
  last = performance.now();
  raf = requestAnimationFrame(tick);
}

let listening = false;
function listen() {
  if (listening) return;
  listening = true;
  scroll = window.scrollY;
  window.addEventListener('scroll', wake, { passive: true });
  window.addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType === 'touch') return;
      for (const line of lines) if (line.visible) line.point(e.clientX, e.clientY);
      wake();
    },
    { passive: true },
  );
}

/** `fill` : la hauteur de la ligne vient aussi de l'élément (affiche d'accueil). */
export function elastic(el, letters, { fill = false, still = false } = {}) {
  const chars = letters.map((l) => l.textContent);
  let size = 0;
  let room = 0;
  let table = [];
  let shown = still ? 1 : 0;
  let entering = false;
  let pull = 0;
  let want = 0;
  let px = 0;
  let previous = '';

  function fit() {
    measure(chars);
    table = chars.map((c) => widths.get(c));
    room = el.clientWidth;
    if (!room) return;
    el.style.fontSize = '';
    // En portrait, l'affiche ne remplit que la largeur : le corps vient du style
    const tall = window.matchMedia('(max-aspect-ratio: 1 / 1)').matches;
    size = fill && !tall ? el.clientHeight / 0.71 : parseFloat(getComputedStyle(el).fontSize);
    // Trop long même serré : on réduit le corps pour garder un peu de souplesse
    const tight = table.reduce((s, w) => s + advance(w, 62), 0);
    size = Math.min(size, room / tight);
    // Trop court même étiré : on l'agrandit un peu
    const loose = table.reduce((s, w) => s + w[2], 0);
    if ((!fill || tall) && size * loose < room) size = Math.min(size * 1.35, room / loose);
    el.style.fontSize = `${size.toFixed(2)}px`;
    previous = '';
    paint(0);
  }

  function paint(speed) {
    if (!room) return;
    const n = letters.length;
    const goal = room / size;
    const wish = table.map((_, i) => {
      const at = (i + 0.5) / n;
      const near = Math.exp(-(((at - px) / 0.17) ** 2));
      return 85 * pull * near + speed * 70 * (at - 0.5);
    });
    let lo = -120;
    let hi = 260;
    for (let k = 0; k < 16; k += 1) {
      const mid = (lo + hi) / 2;
      const sum = table.reduce((s, w, i) => s + advance(w, clamp(mid + wish[i], 50, 150)), 0);
      if (sum < goal) lo = mid;
      else hi = mid;
    }
    const out = table.map((_, i) => {
      const s = clamp(lo + wish[i], 50, 150);
      const t = ease(clamp(shown * 1.5 - (i / n) * 0.5, 0, 1));
      return (50 + (s - 50) * t).toFixed(1);
    });
    const key = out.join();
    if (key === previous) return;
    previous = key;
    letters.forEach((l, i) => {
      l.style.fontStretch = `${out[i]}%`;
    });
  }

  const line = {
    visible: false,
    point(x, y) {
      const r = el.getBoundingClientRect();
      want = y > r.top - 60 && y < r.bottom + 60 ? 1 : 0;
      if (want) px = clamp((x - r.left) / r.width, 0, 1);
    },
    step(dt, speed) {
      if (entering && shown < 1) shown = Math.min(1, shown + dt / 1.1);
      pull += (want - pull) * Math.min(1, dt * 7);
      paint(speed);
      return shown < 1 || Math.abs(want - pull) > 0.004;
    },
  };

  const seen = new IntersectionObserver(([entry]) => {
    line.visible = entry.isIntersecting;
    if (entry.isIntersecting) {
      entering = true;
      if (!still) wake();
    }
  });
  const sizes = new ResizeObserver(fit);

  let dead = false;
  document.fonts.load(`${WEIGHT} 40px "Anybody Variable"`, chars.join('')).finally(() => {
    if (dead) return;
    fit();
    sizes.observe(el);
    if (still) return;
    listen();
    lines.add(line);
    seen.observe(el);
  });

  return () => {
    dead = true;
    lines.delete(line);
    seen.disconnect();
    sizes.disconnect();
  };
}
