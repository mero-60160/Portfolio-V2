import Lenis from 'lenis';
import { Matrix4, Vector3 } from 'three';
import { live } from './live.js';
import { createPile } from './pills.js';
import { createStage, EYE, RING } from './stage.js';
import { createWord, fitWord, letterBox } from './words.js';
import { createYears } from './years.js';

const { PI, abs, cos, exp, hypot, max, min, sin } = Math;
const all = (query) => [...document.querySelectorAll(query)].filter((el) => el.getClientRects().length);
const clamp = (x, a = 0, b = 1) => min(b, max(a, x));
const mix = (a, b, k) => a + (b - a) * k;
const smooth = (x) => x * x * (3 - 2 * x);
const ease = (x) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2);
const RAD = PI / 180;

/** Hauteur de défilement d'un passage à travers l'anneau, en hauteurs d'écran (voir .hero et .world dans styles.css). */
const PASSAGE = 1.2;
const VEIL = 0.55;

const ink = document.createElement('canvas').getContext('2d');
/** Couleur CSS en vecteur. Le canvas remet d'abord au format #rrggbb : la version construite abrège (#fff). */
const hex = (s) => {
  ink.fillStyle = s.trim();
  const n = parseInt(ink.fillStyle.slice(1), 16);
  return new Vector3((n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
};

/**
 * Un corps de verre qui change de forme. Chaque forme donne ses mesures exactes ; au changement,
 * l'écart avec la forme précédente se referme comme un ressort amorti.
 */
function createBody(part) {
  const off = {};
  const vel = {};
  let now = null;
  let last = null;
  return {
    part,
    form: null,
    kind: 0,
    embed: 0,
    get now() {
      return now;
    },
    follow(form, goal, dt, speed) {
      if (now && form !== last) {
        for (const k in goal) {
          off[k] = now[k] - goal[k];
          vel[k] ??= 0;
        }
      }
      last = form;
      const e = exp(-speed * dt);
      now = {};
      for (const k in goal) {
        const o = off[k] ?? 0;
        const v = vel[k] ?? 0;
        const c = v + speed * o;
        off[k] = (o + c * dt) * e;
        vel[k] = (v - speed * c * dt) * e;
        now[k] = goal[k] + off[k];
      }
      return now;
    },
  };
}

/** Relie le défilement, le pointeur et la page au verre. Renvoie null si WebGL est indisponible. */
export function createStory(canvas, { still, skills, places, art, shots, onReady, onSlow }) {
  const root = document.documentElement;
  const touch = window.matchMedia('(pointer: coarse)').matches;
  const names = skills.flatMap((s, group) => s.items.map((text) => ({ text, group })));
  const stage = createStage(canvas, { samples: touch ? 5 : 8, labels: names.length });
  if (!stage) return null;
  root.classList.add('gl');
  root.classList.toggle('passages', !still);

  const { ring, film, face, shared, bands: wall } = stage;
  const blob = createBody(stage.blob);
  const drop = createBody(stage.drop);
  const portrait = document.querySelector('[data-portrait]');
  const letter = document.querySelector('[data-letter]');
  const nav = document.querySelector('[data-nav]');
  const scenes = all('[data-scene]').map((el) => ({ id: el.id, el, pin: el.querySelector('.pin'), top: 0, shift: 0 }));
  const sceneOf = (el) => scenes.find((s) => s.el === el.closest('[data-scene]'));
  const byId = (id) => scenes.find((s) => s.id === id);
  const forms = all('[data-glass]').map((el) => ({ el, kind: el.dataset.glass, shot: el.dataset.shot, scene: sceneOf(el) }));
  const extras = all('[data-glass2]').map((el) => ({ el, kind: el.dataset.glass2, scene: sceneOf(el) }));
  // Le parcours : un zoom sans fin d'année en année, ou une bande par année si les animations sont réduites
  const colors = all(still ? '[data-band]:not(#parcours), [data-level]' : '[data-band]').map((el) => ({ el, scene: sceneOf(el), c0: null, c1: null }));
  const words = all('[data-word]').map((el) => createWord(el, still ? {} : { hollow: Boolean(el.closest('[data-level]')), tiny: Boolean(el.closest('[data-level], #outils')) }));
  words.forEach(stage.addWord);
  const years = still ? null : createYears(stage, byId('parcours').el, words.filter((word) => word.level), words.find((word) => word.pin?.closest('#outils')), (y) => lenis.scrollTo(y, { duration: 1.2 }));

  // ---- images
  // Une image arrivée est envoyée à la carte graphique entre deux images de l'animation, avant qu'on en ait besoin
  const arrivals = [];
  const image = (url, options) => {
    const texture = stage.image(url, {
      ...options,
      onLoad() {
        arrivals.push(texture);
        if (still) once();
      },
    });
    return texture;
  };
  const portraitReady = new Promise((done) => {
    const texture = stage.image(art.face, { straight: true, onLoad: () => done(stage.upload(texture)), onError: done });
    face.material.uniforms.uMap.value = texture;
  });
  const pictures = shots.map((s) => ({ ...s, map: null }));
  const picture = (i) => (pictures[i].map ??= image(pictures[i].src));
  const globe = stage.blob.u;
  const pointOf = ([lon, lat]) => new Vector3(cos(lat * RAD) * sin(lon * RAD), sin(lat * RAD), cos(lat * RAD) * cos(lon * RAD));
  globe.uPlace.value = places.map(pointOf);

  // ---- état
  let w = 1;
  let h = 1;
  let dpr = 1;
  let quality = 1;
  let raf = 0;
  let last = 0;
  let intro = still || window.scrollY > 40 ? 1 : 0;
  let alt = 0;
  const slab = { front: -1, back: -1, turn: 0, dir: 1 };
  const spin = { lon: 14, lat: 40 };
  const pointer = { x: 0, y: 0, tx: 0, ty: 0, px: 0, py: 0, seen: -9, inside: false };
  const turnA = new Matrix4();
  const turnB = new Matrix4();
  const lenis = still ? null : new Lenis({ autoRaf: false, anchors: true, lerp: 0.11 });

  const readColors = () => {
    for (const b of [...colors, ...(years?.levels.map((l) => l.color) ?? [])]) {
      const s = getComputedStyle(b.el);
      b.t0 = hex(s.getPropertyValue('--c0'));
      b.t1 = hex(s.getPropertyValue('--c1'));
      b.ink = hex(s.getPropertyValue('--ink'));
      b.text = hex(s.getPropertyValue('--text') || s.getPropertyValue('--ink'));
      b.c0 ??= b.t0.clone();
      b.c1 ??= b.t1.clone();
      b.light = b.t0.dot(new Vector3(0.3, 0.59, 0.11)) > 0.72;
    }
  };
  readColors();
  scenes.forEach((s) => (s.color = colors.find((c) => c.el === s.el)));
  const watcher = new MutationObserver(readColors);
  colors.forEach((b) => watcher.observe(b.el, { attributes: true, attributeFilter: ['class', 'data-state'] }));

  // ---- pastilles
  const area = document.querySelector('[data-pills]');
  const shelf = document.querySelector('[data-shelf]');
  const pile = createPile(names.map(() => ({ l: 40, r: 20 })));
  const lift = names.map(() => ({ k: 0, x: 0, y: 0, over: 0 }));
  let poured = 0;
  let pourClock = 0;
  let pillSize = 20;

  const labelPills = () => {
    pillSize = w < 700 ? clamp(w * 0.042, 14, 20) : clamp(h * 0.03, 17, 30);
    const { canvas: sheet, atlas, half, label } = stage.pills;
    const d = min(2.5, dpr * 1.25);
    const g = sheet.getContext('2d');
    const font = `650 semi-expanded ${pillSize * 0.86}px "Mona Sans Variable"`;
    g.font = font;
    const sizes = names.map((n) => ({ l: g.measureText(n.text).width / 2 + pillSize * 0.05, r: pillSize }));
    const W = 2048;
    let x = 0;
    let y = 0;
    const row = Math.ceil(pillSize * 2 * d) + 4;
    const spots = sizes.map((s) => {
      const wide = Math.ceil((s.l + s.r) * 2 * d);
      if (x + wide > W) {
        x = 0;
        y += row;
      }
      const at = { x, y, wide };
      x += wide + 4;
      return at;
    });
    sheet.width = W;
    sheet.height = y + row;
    g.font = font;
    g.fillStyle = '#fff';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    names.forEach((n, i) => {
      const s = spots[i];
      const tall = pillSize * 2 * d;
      g.setTransform(d, 0, 0, d, s.x + s.wide / 2, s.y + tall / 2);
      g.fillText(n.text, 0, pillSize * 0.06);
      half.setXYZ(i, stage.len(sizes[i].l + sizes[i].r), stage.len(pillSize), stage.len(pillSize * 0.6));
      label.setXYZW(i, s.x / W, 1 - (s.y + tall) / sheet.height, s.wide / W, tall / sheet.height);
    });
    atlas.dispose();
    atlas.needsUpdate = true;
    half.needsUpdate = true;
    label.needsUpdate = true;
    pile.resize(sizes);
    pile.wake();
  };

  // ---- taille
  const resize = () => {
    w = root.clientWidth;
    h = canvas.clientHeight; // tout l'écran, même sous la barre d'adresse d'un téléphone
    dpr = min(window.devicePixelRatio, touch ? 2 : 1.6);
    stage.resize(w, h, dpr * quality);
    all('.word').forEach(fitWord);
    words.forEach((word) => word.stale());
    years?.measure(h);
    labelPills();
  };

  /** Avancée d'un passage : 0 avant, 1 quand la section d'arrivée tient l'écran. */
  let leaving = 0;
  // 0 = pas commencé, 1 = fini. L'arrondi évite de rester bloqué à 0,999 sur une fraction de pixel
  const passage = (scene) => {
    const q = clamp(1 - scene.top / (h * PASSAGE));
    return q > 0.998 ? 1 : q;
  };

  const showPage = (name, bands, wordOn, inkOf) => {
    const { uC0, uC1, uEdge } = wall;
    for (let i = 0; i < 3; i++) {
      const b = bands[min(i, bands.length - 1)];
      uC0.value[i].copy(b.a0 ?? b.c0);
      uC1.value[i].copy(b.a1 ?? b.c1);
    }
    uEdge.value.set(bands[1]?.y ?? 1e5, bands[2]?.y ?? 1e5);
    for (const word of words) {
      if (word.held) continue;
      const scene = word.scene;
      word.mesh.visible = wordOn(word) && word.place(h, scene.shift);
      if (word.mesh.visible) {
        word.ink.copy(inkOf?.(word) ?? word.color.ink);
        word.alpha.value = word.pin && scene.id === 'accueil' ? smooth(clamp(intro * 2.4 - 0.7)) : 1;
      }
    }
    stage.page(name);
  };

  /** Mesures d'une forme, à partir de l'emplacement réservé dans la page. */
  const measure = (form, t) => {
    const r = form.el.getBoundingClientRect();
    const top = r.top + form.scene.shift;
    const x = r.left + r.width / 2;
    const y = top + r.height / 2;
    const base = { x, y, z: 0.6, ax: 0, ay: 0, az: 0, gap: 2.2, shade: 0 };
    const ball = (s) => ({ hx: s, hy: s, hz: s, rx: s, ry: s, rz: s });
    const sway = still ? 0 : 1;

    if (form.kind === 'drop') {
      const s = r.width / 2;
      return { ...base, x: x + sin(t * 0.6) * s * 0.3 * sway + pointer.x * s * 0.25, y: y + cos(t * 0.8) * s * 0.3 * sway - pointer.y * s * 0.25, ...ball(s) };
    }
    if (form.kind === 'bar') {
      const phrase = form.scene.el;
      const q = still ? 0 : clamp(-form.scene.top / max(1, phrase.offsetHeight - h) / 0.86);
      // La barre s'arrête sur chaque ligne, puis glisse vers la suivante
      const rows = Math.round(r.height / parseFloat(getComputedStyle(form.el).lineHeight));
      const row = r.height / rows;
      const step = min(rows - 1, q * rows);
      const line = top + row * (Math.floor(step) + smooth(clamp((step % 1) / 0.45 - 1.2)) + 0.5);
      const hy = row * 0.72;
      const awake = pointer.inside && t - pointer.seen < 2.6 && !touch;
      barY += ((awake ? clamp(pointer.py, top + row / 2, top + r.height - row / 2) : line) - barY) * (still ? 1 : 1 - exp(-lastDt * 7));
      const hz = hy * 0.3;
      return { ...base, y: barY, z: 0.9, hx: r.width / 2 + hz * 1.6, hy, hz, rx: hz, ry: hz, rz: hz, ax: -pointer.y * 0.16 + sin(t * 0.7) * 0.03 * sway, ay: pointer.x * 0.09 + sin(t * 0.5) * 0.025 * sway, az: sin(t * 0.4) * 0.008 * sway, gap: 0.7, shade: 0.5 };
    }
    if (form.kind === 'slab') {
      const fit = (i) => {
        const a = pictures[i].w / pictures[i].h;
        const hx = min(r.width / 2, (r.height / 2) * a);
        return [hx, hx / a];
      };
      const a = fit(slab.front < 0 ? 0 : slab.front);
      const b = slab.turn ? fit(slab.back) : a;
      const k = smooth(clamp((slab.turn - 0.35) / 0.3));
      const hz = clamp(min(r.width, r.height) * 0.042, 9, 26);
      const flip = slab.dir * PI * ease(slab.turn);
      return { ...base, z: 0.5, hx: mix(a[0], b[0], k) + hz * 0.75, hy: mix(a[1], b[1], k) + hz * 0.75, hz, rx: hz, ry: hz, rz: hz, ax: -pointer.y * 0.16 + sin(t * 0.6) * 0.035 * sway + 0.03, ay: flip + pointer.x * 0.24 - 0.17 + sin(t * 0.45) * 0.05 * sway, az: -0.025 + sin(t * 0.5) * 0.01 * sway, gap: 1.5, shade: 0.75 };
    }
    if (form.kind === 'globe') return { ...base, z: 0, ...ball(r.width / 2), gap: 2 };
    if (form.kind === 'dot') {
      const box = letterBox(letter);
      const side = form.el.dataset.side === 'left' ? -1 : 1;
      const [hx, hy] = [box.dotW * 1.1, box.dotH * 1.16];
      return { ...base, x: box.x + side * box.dotX, y: box.dotY + form.scene.shift, z: 0.2, hx, hy, hz: hy, rx: hx, ry: hy, rz: hy, ax: -pointer.y * 0.18, ay: pointer.x * 0.22, gap: 0.5 };
    }
    return { ...base, y: -h * 0.35, ...ball(24) }; // au-dessus de l'écran
  };
  let barY = 0;
  let lastDt = 0.016;

  /** Fin du site : l'anneau part du bord de l'écran et rétrécit jusqu'à la place du O. */
  const exitRing = (leave) => {
    const box = letterBox(letter);
    const k = smooth(clamp(leave / 0.94));
    const start = hypot(w, h) * 0.66;
    return { box, k, R: start * ((box.ry * 0.8) / start) ** k, x: mix(w / 2, box.x, k), y: mix(h / 2, box.y + byId('contact').shift, k) };
  };

  const poseBody = (body, form, t, dt, gone) => {
    const goal = measure(form, t);
    if (form.kind === 'globe' && leaving > 0) {
      // La Terre reste au centre de l'anneau et rétrécit avec lui
      const o = exitRing(leaving);
      const s = min(1, (o.R * 0.6) / goal.hx);
      for (const key of ['hx', 'hy', 'hz', 'rx', 'ry', 'rz']) goal[key] *= s;
      goal.x += o.x - w / 2;
      goal.y += o.y - h / 2;
    }
    if (gone) Object.assign(goal, { hx: 0, hy: 0, hz: 0, rx: 0, ry: 0, rz: 0 });
    if (body === blob && intro < 1) Object.assign(goal, opening(goal, 1));
    if (body === drop && intro < 1) Object.assign(goal, opening(goal, -1));
    const n = body.follow(gone ? null : form, goal, dt, still ? 1e3 : 6.5);
    const { mesh, u } = body.part;
    stage.at(n.x, n.y, n.z, mesh.position);
    mesh.rotation.set(n.ax, n.ay, n.az);
    u.uHalf.value.set(stage.len(n.hx, n.z), stage.len(n.hy, n.z), stage.len(n.hz, n.z));
    u.uRound.value.set(stage.len(n.rx, n.z), stage.len(n.ry, n.z), stage.len(n.rz, n.z));
    u.uGap.value = n.gap;
    mesh.visible = n.hx > 0.5 && n.y + n.hy > -40 && n.y - n.hy < h + 40;
    return n;
  };

  /** Ouverture du site : l'anneau et les deux gouttes forment le Ö avant de s'envoler. */
  const opening = (goal, side) => {
    const k = ease(clamp((intro - 0.28) / 0.72));
    const R = min(w, h) * 0.17;
    const s = R * 0.3;
    const from = { x: w / 2 + side * R * 0.52, y: h * 0.53 - R * 1.62, hx: s, hy: s, hz: s, rx: s, ry: s, rz: s };
    const o = {};
    for (const key in from) o[key] = mix(from[key], goal[key], k);
    return o;
  };

  const poseRing = (enter, leave, t) => {
    const { mesh, u } = ring;
    const { uAlpha, uZoom, uTime } = film.material.uniforms;
    uTime.value = t;
    mesh.visible = false;
    uAlpha.value = 0;
    const sway = still ? 0 : 1;
    let R;
    let tube = RING.r;
    let x;
    let y;
    let z;
    let rx;
    let rz = 0;
    let wide = 1;

    if (enter < 1) {
      const p = portrait.getBoundingClientRect();
      R = min(p.width * 0.5, w * 0.415);
      const k = ease(clamp(enter / 0.62));
      x = mix(p.left + p.width * 0.52, w / 2, k);
      // Quoi que fasse la souris, l'anneau reste sous le menton : le visage n'est jamais vu à travers le verre
      y = mix(p.top + p.height * (0.573 - (0.176 * R) / p.width), h / 2, k);
      rx = mix(-1.32 + sin(t * 0.5) * 0.04 * sway - pointer.y * (pointer.y > 0 ? 0.04 : 0.12), -PI, k);
      rz = mix(0.17 + sin(t * 0.4) * 0.05 * sway - pointer.x * 0.06, 0, k);
      if (intro < 1) {
        const q = ease(clamp((intro - 0.28) / 0.72));
        const small = min(w, h) * 0.17;
        x = mix(w / 2, x, q);
        y = mix(h * 0.53, y, q);
        rx = mix(0, rx, q);
        rz = mix(0, rz, q);
        tube = mix(RING.r * 2.1, RING.r, q);
        R = mix(small, R, q);
      }
      // L'anneau avance jusqu'à ce que son trou couvre tout l'écran
      const near = min(EYE, (EYE * R * 0.84) / (hypot(w, h) * 0.56));
      const go = clamp((enter - 0.16) / 0.84);
      z = EYE - EYE * (near / EYE) ** (go * go * (2 - go));
      uAlpha.value = rx < -PI / 2 ? 1 : 0;
      uZoom.value = mix(0.86, 1, enter);
    } else if (leave > 0) {
      const o = exitRing(leave);
      const { box, k } = o;
      ({ R, x, y } = o);
      rx = PI * ease(clamp((leave - 0.2) / 0.66)) + (sin(t * 0.7) * 0.1 - pointer.y * 0.18) * k * sway;
      tube = mix(RING.r, RING.R * 0.3, k);
      wide = mix(1, box.rx / box.ry, k);
      z = 0.6 * (1 - k);
      uAlpha.value = rx < PI / 2 ? 1 : 0;
      uZoom.value = 1;
    } else return;

    // À l'accueil, l'anneau garde sa taille et s'approche : c'est la perspective qui l'agrandit
    const s = stage.len(R, enter < 1 ? 0 : z) / RING.R;
    stage.at(x, y, z, mesh.position);
    mesh.rotation.set(rx, enter < 1 ? 0 : pointer.x * 0.22 * smooth(leave), 0);
    mesh.scale.set(s * wide, s, s);
    u.uTube.value = tube;
    u.uGap.value = enter < 1 ? 2.2 : mix(2.2, 0.55, smooth(clamp(leave * 2 - 1)));
    mesh.updateMatrix();
    if (rz) mesh.matrix.premultiply(turnA.makeTranslation(-mesh.position.x, -mesh.position.y, -mesh.position.z)).premultiply(turnB.makeRotationZ(rz)).premultiply(turnA.makeTranslation(mesh.position.x, mesh.position.y, mesh.position.z));
    mesh.matrixAutoUpdate = false;
    mesh.matrixWorldNeedsUpdate = true;
    mesh.visible = true;
    const inner = RING.R - tube * 0.35;
    film.matrix.copy(mesh.matrix).scale(new Vector3(inner, inner, 1));
    film.matrixWorldNeedsUpdate = true;
  };

  let shown = 0;
  const posePills = (t, dt, here) => {
    const { mesh, pos, turn, on, u } = stage.pills;
    const scene = byId('outils');
    const box = area.getBoundingClientRect();
    shown = still ? 1 : clamp(shown + (here ? dt : -dt) / 0.25);
    u.uAlpha.value = shown;
    mesh.visible = shown > 0 && box.top < h && box.bottom > 0;
    if (!mesh.visible) return;
    const room = { floor: box.height - (w < 700 ? 74 : 26), left: 18, right: w - 18 };
    const active = live.tool;

    // Les pastilles tombent une à une, toutes les 45 ms
    if (here && scene.top < h * 0.5 && poured < names.length) {
      if (still) {
        while (poured < names.length) pour(poured++, w);
        for (let i = 0; i < 260; i++) pile.step(1 / 60, room, null);
      } else {
        pourClock += dt;
        while (pourClock > 0.045 && poured < names.length) {
          pourClock -= 0.045;
          pour(poured++, w);
        }
      }
    }

    // Rangement des pastilles choisies
    const s = shelf.getBoundingClientRect();
    const grow = 1.18;
    let sx = 0;
    let sy = 0;
    names.forEach((n, i) => {
      const b = pile.bodies[i];
      const l = lift[i];
      const chosen = n.group === active && b.live;
      if (chosen) {
        const wide = (b.l + b.r) * 2 * grow;
        if (sx > 0 && sx + wide > s.width) {
          sx = 0;
          sy += pillSize * 2 * grow + 14;
        }
        l.gx = s.left + sx + wide / 2;
        l.gy = s.top - box.top + sy + pillSize * grow;
        sx += wide + 12;
        if (!b.held) {
          b.held = true;
          l.x = b.x;
          l.y = b.y;
          pile.wake();
        }
      } else if (b.held) {
        b.held = false;
        b.x = l.x;
        b.y = l.y;
        b.vx = 0;
        b.vy = 0;
        b.va = 0;
        pile.wake();
      }
      const rate = still ? 1 : 1 - exp(-dt * 8);
      l.k += ((chosen ? 1 : 0) - l.k) * rate;
      if (b.held) {
        l.x += (l.gx - l.x) * rate;
        l.y += (l.gy - l.y) * rate;
        b.a += (Math.round(b.a / PI) * PI - b.a) * rate;
        b.x = l.x;
        b.y = l.y;
      }
    });

    const finger = pointer.inside && !touch && abs(pointer.vx) + abs(pointer.vy) > 0.2 ? { x: pointer.px, y: pointer.py - box.top, r: 46 } : null;
    if (!still) pile.step(min(dt, 1 / 30), room, finger);

    const spot = new Vector3();
    pile.bodies.forEach((b, i) => {
      const z = 0.05 + (i % 7) * 0.012 + lift[i].k * 0.7;
      stage.at(b.x, b.y + box.top, z, spot);
      if (!b.live) spot.y = 40;
      pos.setXYZ(i, spot.x, spot.y, spot.z);
      const calm = 1 - lift[i].k;
      // Une pastille retournée remet son texte à l'endroit
      if (cos(b.a + lift[i].over) < -0.25) lift[i].over += PI;
      turn.setXYZ(i, sin(i * 2.1) * 0.22 * calm + pointer.y * 0.1, cos(i * 1.7) * 0.12 * calm - pointer.x * 0.1, -b.a - lift[i].over);
      on.setX(i, lift[i].k);
    });
    pos.needsUpdate = true;
    turn.needsUpdate = true;
    on.needsUpdate = true;
    u.uGap.value = 1.4;
    u.uInkPill.value.copy(byId('outils').color.ink);
  };
  const pour = (i, width) => {
    const b = pile.bodies[i];
    const lane = clamp(width * 0.5 + sin(i * 2.4) * width * 0.34, b.l + b.r + 20, width - b.l - b.r - 20);
    Object.assign(b, { live: true, x: lane, y: -60 - (still ? i * 50 : 0), a: sin(i * 5.3) * 0.9, vx: 0, vy: 200, va: 0 });
    pile.wake();
  };

  let seen = Infinity;
  let stopped = false;
  let inYears = false;
  const tick = (t, dt) => {
    lastDt = dt;
    const k = still ? 1 : 1 - exp(-dt * 6);
    const ox = pointer.x;
    const oy = pointer.y;
    pointer.x += (pointer.tx - pointer.x) * k;
    pointer.y += (pointer.ty - pointer.y) * k;
    pointer.vx = ((pointer.x - ox) * w) / max(dt, 0.001) / 1000;
    pointer.vy = ((pointer.y - oy) * h) / max(dt, 0.001) / 1000;
    wall.uPointer.value.set(pointer.x, pointer.y);
    // L'ouverture suit le temps réel : elle dure autant sur une machine lente
    if (intro < 1) intro = window.scrollY > h * 0.4 ? 1 : min(1, intro + clamp(t - seen, dt, 0.25) / 2.3);
    seen = t;

    const profil = byId('profil');
    const contact = byId('contact');
    const accueil = byId('accueil');
    const ailleurs = byId('ailleurs');
    for (const s of scenes) s.top = s.el.getBoundingClientRect().top;
    // Animations réduites : pas de passage à travers l'anneau, les sections se suivent simplement
    const enter = still ? Number(accueil.el.getBoundingClientRect().bottom <= 0) : passage(profil);
    const leave = still ? Number(contact.top < h) : passage(contact);
    profil.shift = !still && enter < 1 ? -profil.pin.getBoundingClientRect().top : 0;
    leaving = still ? 0 : leave;
    contact.shift = !still && leave > 0 && leave < 1 ? -contact.pin.getBoundingClientRect().top : 0;

    const parcours = byId('parcours');
    const outils = byId('outils');
    inYears = years && parcours.top < h && outils.top > 0.5; // tant que la plongée vers les outils n'est pas finie

    let scene = scenes[0];
    for (const s of scenes) if (s === profil && !still ? enter > 0.93 : s === outils && years ? !inYears && s.top < 1 : s.top <= h * VEIL) scene = s;

    // ---- couleurs
    let year = null; // l'année du parcours qu'on lit : c'est elle qui éclaire le verre
    for (const b of colors) {
      if (inYears && b.scene === parcours) {
        // La bande du parcours a la couleur de l'année qui remplit l'écran
        const { wall: { color }, front } = years.look();
        year = front.color;
        Object.assign(b, { t0: color.t0, t1: color.t1, text: year.text });
        b.c0.copy(b.t0);
        b.c1.copy(b.t1);
      }
      b.c0.lerp(b.t0, still ? 1 : 1 - exp(-dt * 7));
      b.c1.lerp(b.t1, still ? 1 : 1 - exp(-dt * 7));
      b.y = b.el.getBoundingClientRect().top;
    }
    // Parcours sans animations : pas de bande commune, on prend celle de l'année affichée
    const band = (scene === parcours && year) || colors.findLast((b) => b.el.contains(scene.el)) || colors.findLast((b) => b.scene === scene && b.y <= h * VEIL);
    const air = band.light ? [0.8, 0.86, 1, 0.1, 0.16, 0.9] : [mix(band.c0.x, 1, 0.3), mix(band.c0.y, 1, 0.3), mix(band.c0.z, 1, 0.3), band.c1.x * 0.35, band.c1.y * 0.35, band.c1.z * 0.5];
    const drift = still ? 1 : 1 - exp(-dt * 5);
    shared.uSky.value.lerp(new Vector3(air[0], air[1], air[2]), drift);
    shared.uGround.value.lerp(new Vector3(air[3], air[4], air[5]), drift);
    const tint = band.light ? [0.6, 0.4, 0.03] : [0.16, 0.1, 0.05];
    for (const g of [stage.blob, stage.drop, ring, stage.twin, stage.pills]) g.u.uAbsorb.value.lerp(new Vector3(...tint), drift);

    // ---- le verre
    const form = forms.findLast((f) => scenes.indexOf(f.scene) <= scenes.indexOf(scene));
    const extra = extras.findLast((f) => scenes.indexOf(f.scene) <= scenes.indexOf(scene));
    const b = stage.blob.u;
    const wish = { slab: 1, globe: 2 }[form.kind] ?? 0;
    if (blob.kind !== wish) {
      blob.embed = still ? 0 : max(0, blob.embed - dt / 0.16);
      if (blob.embed === 0) blob.kind = wish;
    } else blob.embed = still ? 1 : min(1, blob.embed + dt / 0.4);
    b.uKind.value = blob.kind;
    b.uEmbed.value = smooth(blob.embed);
    b.uTime.value = t;
    b.uBright.value = blob.kind === 2 ? 0.55 : 1;

    if (form.kind === 'slab') {
      const want = shots.findIndex((s) => s.project === form.shot) + (live.shots[form.shot] ?? 0);
      if (slab.front < 0 || blob.kind !== 1 || blob.embed < 0.05 || still) {
        slab.front = want;
        slab.turn = 0;
        b.uShotA.value = picture(want);
      } else if (!slab.turn && want !== slab.front) {
        slab.back = want;
        slab.turn = 0.0001;
        slab.dir = want > slab.front ? 1 : -1;
        b.uShotB.value = picture(want);
      }
    }
    if (slab.turn) {
      slab.turn += dt / 1.05;
      if (slab.turn >= 1) {
        slab.front = slab.back;
        slab.turn = 0;
        b.uShotA.value = picture(slab.front);
      }
    }
    const n = poseBody(blob, form, t, dt);
    if (blob.kind === 1) b.uShotHalf.value.set(stage.len(n.hx - n.hz * 0.75, n.z), stage.len(n.hy - n.hz * 0.75, n.z));
    if (form.kind === 'globe') {
      const [lon, lat] = places[live.place];
      const glide = still ? 1 : 1 - exp(-dt * 2.6);
      spin.lon += (lon - spin.lon) * glide;
      spin.lat += (lat - spin.lat) * glide;
      turnA.makeRotationY((spin.lon - pointer.x * 14 + sin(t * 0.3) * 3 * (still ? 0 : 1)) * RAD).multiply(turnB.makeRotationX(-(spin.lat - 12 + pointer.y * 8) * RAD));
      b.uSpin.value.setFromMatrix4(turnA);
      b.uPlaceOn.value = places.map((_, i) => (i === live.place ? 1 : 0));
    }
    b.uGlobe.value = blob.kind === 2 ? stage.len(n.hx, n.z) * 0.84 : 0;
    poseBody(drop, extra, t, dt, extra.scene !== scene);
    poseRing(enter, leave, t);
    if (inYears) years.pose(t, pointer);
    else years?.hide();
    posePills(t, dt, !inYears);

    // ---- l'ombre du verre sur la page
    wall.uShade.value.set(n.x + n.hz * 0.4, n.y + n.hz * 1.7, n.hx, n.hy);
    wall.uShade2.value.set(max(n.hz * 2, 18), n.shade * (band.light ? 0.75 : 1));

    // ---- la page
    const french = (word) => !word.lang;
    if (!still && enter < 1) {
      if (enter > 0.2) showPage('inside', colors.filter((c) => c.scene === profil), (x) => x.scene === profil && french(x));
      showPage('outside', colors.filter((c) => c.scene === accueil), (x) => x.scene === accueil);
    } else if (leave > 0 && leave < 1) {
      showPage('inside', [colors.findLast((c) => c.scene === ailleurs)], (x) => x.scene === ailleurs);
      showPage('outside', [colors.findLast((c) => c.scene === contact)], (x) => x.scene === contact);
    } else {
      const seen = colors
        .filter((c) => !(inYears && c.scene === outils) && (still || (c.scene !== accueil && (leave < 1 ? c.scene !== contact : c.scene === contact))) && c.y < h && c.y + c.el.offsetHeight > 0)
        .sort((p, q) => p.y - q.y);
      const wantAlt = form.kind === 'bar' ? 1 : 0;
      alt = still ? wantAlt : clamp(alt + ((wantAlt ? 1 : -1) * dt) / 0.3);
      const here = (word) => seen.includes(word.color);
      if (alt > 0) {
        const profile = colors.find((c) => c.scene === profil);
        const flipped = { ...profile, a0: profile.ink, a1: profile.ink };
        showPage('inside', seen.map((c) => (c === profile ? flipped : c)), (x) => here(x) && (x.scene === profil ? x.lang === live.lang : french(x)), (x) => (x.scene === profil ? profile.c0 : null));
      }
      showPage('outside', seen, (x) => here(x) && french(x));
    }
    if (enter < 1) alt = 0;
    b.uAltOn.value = alt;

    // ---- portrait
    const f = face.material.uniforms;
    f.uAlpha.value = enter < 1 ? smooth(clamp(intro * 2.2 - 0.9)) : 0;
    if (enter < 1) {
      const p = portrait.getBoundingClientRect();
      const rise = (1 - ease(clamp((intro - 0.35) / 0.65))) * 90;
      face.scale.set(p.width, p.height, 1);
      face.position.set(p.left + p.width / 2, h - p.top - p.height / 2 - rise, 0);
      f.uCut.value = still ? (p.bottom - accueil.el.getBoundingClientRect().bottom) / p.height : 0;
    }

    // ---- la page HTML suit
    accueil.el.toggleAttribute('data-on', enter < 0.1 && intro > 0.62);
    profil.el.toggleAttribute('data-on', enter > 0.94);
    parcours.el.toggleAttribute('data-on', inYears && parcours.top < 1);
    outils.el.toggleAttribute('data-on', !inYears);
    contact.el.toggleAttribute('data-on', leave > 0.9);
    const under = still ? colors.findLast((c) => c.y <= 44) : enter < 0.74 ? colors[0] : leave > 0.12 ? colors.at(-1) : colors.findLast((c) => c.y <= 44 && c.scene !== contact && !(inYears && c.scene === outils));
    const tone = under?.text.x > 0.8 ? 'clair' : 'fonce';
    if (nav && nav.dataset.tone !== tone) nav.dataset.tone = tone;

    stage.compose({ split: enter < 1 || leave > 0 });
  };

  // ---- mots et images : un seul à la fois, ceux de l'écran d'abord
  const visible = (word) => {
    const r = word.el.getBoundingClientRect();
    return r.bottom > 0 && r.top < h;
  };
  const drawWords = () => {
    const waiting = words.filter((word) => !word.ready());
    if (waiting.length) (waiting.find(visible) ?? waiting[0]).draw(dpr);
    else if (arrivals.length) stage.upload(arrivals.shift());
    else if (intro === 1 && stage.blob.u.uEarth.value === stage.blank) stage.blob.u.uEarth.value = image(art.earth, { repeat: true });
    else if (intro === 1) pictures.find((p, i) => !p.map && picture(i));
    return waiting.length > 1;
  };

  // ---- finesse automatique
  const STEP = 0.82;
  const LOW = 0.5;
  let pace = 1 / 60; // durée moyenne d'une image
  let before = 0; // cette durée avant la dernière baisse
  let age = 0; // secondes depuis le dernier changement
  let settled = false;
  const sharpen = (q) => {
    quality = q;
    age = 0;
    stage.resize(w, h, dpr * quality);
  };
  const tune = (real) => {
    const span = min(real, 0.4);
    pace += (span - pace) * (1 - exp(-span / 0.4));
    age += span;
    if (age < 2.5) return;
    if (pace > 0.11) {
      // Moins de 9 images par seconde : finesse minimale, puis version sans verre si cela ne suffit pas
      if (quality > LOW) sharpen(LOW);
      else onSlow();
    } else if (before) {
      // Baisser n'a rien changé : la limite vient d'ailleurs (économie d'énergie), on rend la finesse
      if (pace > before * 0.9) {
        settled = true;
        sharpen(min(1, quality / STEP));
      }
      before = 0;
    } else if (!settled && intro === 1 && pace > 0.0225 && quality > LOW) {
      before = pace;
      sharpen(max(LOW, quality * STEP));
    }
  };

  // ---- boucle
  const loop = (now) => {
    raf = requestAnimationFrame(loop);
    lenis?.raf(now);
    const real = (now - last) / 1000;
    last = now;
    if (inYears) years.settle(min(real, 0.05), lenis.isScrolling);
    tune(real); // avant le dessin : changer la finesse efface le canvas
    if (stopped) return;
    drawWords();
    tick(now / 1000, min(real, 0.05));
  };

  // ---- écouteurs
  const move = (e) => {
    pointer.tx = (e.clientX / w) * 2 - 1;
    pointer.ty = 1 - (e.clientY / h) * 2;
    pointer.px = e.clientX;
    pointer.py = e.clientY;
    pointer.seen = performance.now() / 1000;
    pointer.inside = e.pointerType !== 'touch';
  };
  const out = () => (pointer.inside = false);
  // Au clavier : un élément encore caché dans une section épinglée amène la page jusqu'à lui
  const focus = (e) => {
    const scene = scenes.find((s) => s.pin?.contains(e.target));
    if (still || !scene || scene.el.hasAttribute('data-on')) return;
    lenis.scrollTo(scene.el.getBoundingClientRect().top + window.scrollY, { immediate: true, force: true });
  };
  let wide = 0;
  const measureAll = () => {
    // Sur mobile, la barre d'adresse change la hauteur sans changer la largeur : inutile de tout refaire
    if (touch && root.clientWidth === wide && abs(canvas.clientHeight - h) < 140) return;
    wide = root.clientWidth;
    resize();
    // Le canvas vient d'être effacé : on redessine avant l'affichage
    if (still) paint();
    else if (raf) tick(seen, 1 / 60);
  };
  const paint = () => {
    while (drawWords());
    tick(0, 1 / 60);
    tick(0, 1 / 60);
  };
  let queued = 0;
  const once = () => {
    cancelAnimationFrame(queued);
    queued = requestAnimationFrame(paint);
  };

  words.forEach((word) => {
    word.scene = sceneOf(word.el);
    word.color = colors.find((c) => c.el === word.band);
  });
  measureAll();
  const sizes = new ResizeObserver(() => measureAll());
  sizes.observe(document.body);
  window.addEventListener('resize', measureAll);
  window.addEventListener('pointermove', move, { passive: true });
  document.addEventListener('pointerleave', out);
  document.addEventListener('focusin', focus);
  if (still) {
    // Animations réduites : une image fixe, redessinée seulement quand quelque chose change
    window.addEventListener('scroll', once, { passive: true });
    window.addEventListener('verre', once);
  }

  // ---- départ, quand le verre et le portrait sont prêts (ou après 4 s)
  Promise.race([Promise.all([stage.warm(), portraitReady]), new Promise((done) => setTimeout(done, 4000))]).then(() => {
    if (stopped) return;
    if (still) paint();
    else {
      drawWords();
      tick(performance.now() / 1000, 1 / 60);
      last = performance.now();
      raf = requestAnimationFrame(loop);
    }
    onReady();
  });

  return {
    stage,
    tick,
    drawWords,
    get size() {
      return { w, h, dpr };
    },
    finishIntro() {
      intro = 1;
    },
    stop() {
      stopped = true;
      cancelAnimationFrame(raf);
    },
    destroy() {
      stopped = true;
      cancelAnimationFrame(raf);
      cancelAnimationFrame(queued);
      watcher.disconnect();
      sizes.disconnect();
      lenis?.destroy();
      years?.destroy();
      window.removeEventListener('resize', measureAll);
      window.removeEventListener('pointermove', move);
      document.removeEventListener('pointerleave', out);
      document.removeEventListener('focusin', focus);
      window.removeEventListener('scroll', once);
      window.removeEventListener('verre', once);
      words.forEach((word) => {
        stage.removeWord(word);
        word.dispose();
      });
      stage.destroy();
      root.classList.remove('gl', 'passages');
    },
  };
}
