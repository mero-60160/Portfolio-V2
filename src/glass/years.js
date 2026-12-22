import { Mesh, PlaneGeometry, ShaderMaterial, Vector2, Vector3, Vector4 } from 'three';
import { FLAT_VERT, HOLE_FRAG } from './shaders.js';
import { RING } from './stage.js';
import { glyphBox } from './words.js';

const { abs, hypot, max, min, sin } = Math;
const clamp = (x, a = 0, b = 1) => min(b, max(a, x));
const smooth = (x) => x * x * (3 - 2 * x);

/** Épaisseur du verre par rapport au rayon de l'anneau, puis taille du trou par rapport au zéro. */
const TUBE = 0.27;
const HOLE = 0.56;
/** Défilement, en hauteurs d'écran : l'arrêt sur une année, puis la plongée (voir .path dans styles.css). */
const REST = 0.4;
const DIVE = 0.6;
/** Une plongée laissée en plan se termine toute seule après ce délai, en secondes. */
const IDLE = 0.12;

/**
 * Le parcours est un zoom sans fin. Le zéro de chaque année est un anneau de verre, et dans son trou se
 * trouve l'année précédente, en petit. Défiler fait plonger dedans. Le dernier zéro ouvre sur les outils.
 *
 * L'anneau grandit plus vite que ce qu'on voit derrière, comme une porte dont on s'approche.
 * `go` fait défiler la page jusqu'à une hauteur donnée.
 */
export function createYears(stage, section, words, exit, go) {
  const pin = section.querySelector('.pin');
  const plane = new PlaneGeometry(1, 1);
  const { uPointer } = stage.bands;
  const levels = [...words, exit].map((word, i) => {
    const uniforms = { uC0: { value: new Vector3() }, uC1: { value: new Vector3() }, uBox: { value: new Vector4() }, uFrame: { value: new Vector4() }, uPointer };
    const hole = new Mesh(plane, new ShaderMaterial({ uniforms, vertexShader: FLAT_VERT, fragmentShader: HOLE_FRAG, transparent: true, depthTest: false, depthWrite: false }));
    hole.visible = false;
    hole.renderOrder = 10 + i * 2;
    word.mesh.renderOrder = 11 + i * 2;
    stage.addHole(hole);
    const el = word.level;
    return {
      word,
      hole,
      uniforms,
      color: { el: word.band },
      zero: el?.querySelector('[data-zero]'),
      dive: el?.querySelector('.year__dive'),
      text: el?.querySelector('.year__steps'),
      steps: [...(el?.querySelectorAll('.step') ?? [])],
      c: new Vector2(), // centre du zéro
      m: new Vector2(), // centre du mot
      at: { x: 0, y: 0, s: 1 },
    };
  });
  const end = levels.length - 1;
  let w = 1;
  let h = 1; // hauteur dessinée : tout l'écran, barre d'adresse du téléphone comprise
  let span = 1; // défilement total, en pixels
  let one = false; // petit écran : une seule étape de l'année à la fois
  let total = 1;
  let heading = 1; // sens du dernier défilement
  let lastY = 0;
  let still = 0; // secondes sans défilement
  let fingers = 0;

  const rest = (l) => REST * (one ? l.steps.length : 1);

  /** Où l'on en est : `cur` est l'étape affichée, `k` l'avancée dans son arrêt, `u` celle de la plongée vers la suivante. */
  const read = () => {
    let x = clamp(-section.getBoundingClientRect().top / span) * total;
    for (let i = 0; i < end; i++) {
      const stop = rest(levels[i]);
      if (x < stop + DIVE) return { cur: i, u: smooth(clamp((x - stop) / DIVE)), k: clamp(x / stop) };
      x -= stop + DIVE;
    }
    return { cur: end, u: 0, k: 0 };
  };

  /** Hauteur de page où l'on lit une étape. */
  const stopOf = (i) => {
    const x = levels.slice(0, i).reduce((sum, l) => sum + rest(l) + DIVE, i < end ? REST * 0.3 : 0);
    return section.getBoundingClientRect().top + window.scrollY + (x / total) * span;
  };

  const placeRing = ({ mesh, u }, l, top, t, pointer, near) => {
    const s = l.at.s;
    const unit = stage.len(l.ry * s * 0.8) / RING.R;
    stage.at(l.at.x + l.c.x * s, top + l.at.y + l.c.y * s, 0, mesh.position);
    mesh.rotation.set(sin(t * 0.7) * 0.1 - pointer.y * 0.2, pointer.x * 0.26, 0);
    mesh.scale.set((unit * l.rx) / l.ry, unit, unit);
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    mesh.matrixWorldNeedsUpdate = true;
    mesh.visible = true;
    u.uTube.value = RING.R * TUBE;
    u.uGap.value = 0.5 + near * 1.6;
  };

  /** Place le fond de l'étape l dans le trou de la précédente. */
  const placeHole = (l, { at, c, rx, ry }, top) => {
    const { uC0, uC1, uBox, uFrame } = l.uniforms;
    // Le bord du disque se cache derrière le verre
    const a = rx * at.s * (HOLE + 0.14);
    const b = ry * at.s * (HOLE + 0.14);
    const x = at.x + c.x * at.s;
    const y = h - (top + at.y + c.y * at.s);
    l.hole.position.set(x, y, 0);
    l.hole.scale.set(a * 2, b * 2, 1);
    uBox.value.set(x, y, a, b);
    uFrame.value.set(l.at.x + (w / 2) * l.at.s, h - (top + l.at.y + (h / 2) * l.at.s), w * l.at.s, h * l.at.s);
    uC0.value.copy(l.color.t0);
    uC1.value.copy(l.color.t1);
    l.hole.visible = true;
  };

  /**
   * Le texte d'une année suit son cadre. Sur petit écran, ses étapes se succèdent pendant l'arrêt.
   * Un texte caché devient seulement transparent : les lecteurs d'écran lisent toutes les années.
   */
  const placeText = (l, seen, k) => {
    if (!seen && l.seen === 0) return;
    l.seen = seen;
    l.text.style.opacity = seen;
    l.text.toggleAttribute('data-on', seen > 0.5);
    l.dive.style.visibility = seen > 0.9 ? 'visible' : 'hidden';
    if (!seen) return;
    l.text.style.transform = `matrix(${l.at.s}, 0, 0, ${l.at.s}, ${l.at.x}, ${l.at.y})`;
    const n = l.steps.length;
    l.steps.forEach((step, i) => {
      const x = k * n - i;
      const on = !one ? 1 : min(i ? smooth(clamp(x / 0.22)) : 1, i < n - 1 ? 1 - smooth(clamp((x - 0.78) / 0.22)) : 1);
      step.style.opacity = on;
      step.style.pointerEvents = on > 0.5 ? '' : 'none';
      step.style.transform = on < 1 ? `translateY(${(x < 0.5 ? 1 - on : on - 1) * 18}px)` : 'none';
    });
  };

  // Un clic sur l'anneau fait plonger aussi
  const clicks = levels.slice(0, end).map((l, i) => () => go(stopOf(i + 1)));
  levels.slice(0, end).forEach((l, i) => l.dive.addEventListener('click', clicks[i]));
  const touch = (e) => (fingers = e.touches.length);
  for (const type of ['touchstart', 'touchend', 'touchcancel']) window.addEventListener(type, touch, { passive: true });

  const clear = () => {
    stage.twin.mesh.visible = false;
    for (const l of levels) {
      l.hole.visible = false;
      l.word.mesh.visible = false;
      l.word.held = l !== levels[end];
    }
  };

  return {
    levels,
    /** Hors du parcours : plus rien à l'écran. Le premier anneau reste atteignable au clavier. */
    hide() {
      clear();
      for (const l of levels) if (l.text) placeText(l, 0);
      levels[0].dive.style.visibility = 'visible';
    },
    /** Termine une plongée commencée, dans le sens du défilement. */
    settle(dt, moving) {
      const y = window.scrollY;
      if (abs(y - lastY) > 0.5) heading = Math.sign(y - lastY);
      lastY = y;
      const { cur, u } = read();
      still = u > 0 && u < 1 && !moving && !fingers ? still + dt : 0;
      if (still < IDLE) return;
      still = 0;
      go(stopOf(heading > 0 ? cur + 1 : cur));
    },
    /** Relève la place des années et de leur zéro, après un changement de taille. */
    measure(viewH) {
      const box = pin.getBoundingClientRect();
      w = box.width;
      h = viewH;
      span = max(1, section.offsetHeight - box.height);
      one = getComputedStyle(section).getPropertyValue('--one').trim() === '1';
      total = levels.slice(0, end).reduce((sum, l) => sum + rest(l) + DIVE, 0);
      levels.forEach((l, i) => {
        const frame = i === end ? l.word.pin.getBoundingClientRect() : box;
        const r = l.word.el.getBoundingClientRect();
        const ink = l.word.inked();
        l.x = r.left - frame.left;
        l.y = r.top - frame.top;
        l.m.set(ink.x - frame.left, ink.y - frame.top);
        if (i) {
          // En petit, le mot tient dans le trou, d'un coin à l'autre
          const { rx, ry } = levels[i - 1];
          l.thumb = 0.93 / hypot(ink.w / (2 * rx * HOLE), ink.h / (2 * ry * HOLE));
        }
        if (!l.zero) return;
        const o = glyphBox(l.zero, '0');
        l.rx = o.rx;
        l.ry = o.ry;
        l.c.set(o.x - box.left, o.y - box.top);
        // À la fin de la plongée, le trou dépasse tout juste les coins de l'écran
        l.grow = hypot(w / (2 * o.rx * HOLE), h / (2 * o.ry * HOLE));
        Object.assign(l.dive.style, { left: `${l.c.x - o.rx}px`, top: `${l.c.y - o.ry}px`, width: `${o.rx * 2}px`, height: `${o.ry * 2}px` });
      });
    },
    /** L'étape qui remplit l'écran, et celle dont on lit le texte. */
    look() {
      const { cur, u } = read();
      return { wall: levels[cur], front: levels[u > 0.6 ? cur + 1 : cur] };
    },
    /** Place les étapes visibles, leurs anneaux et leurs textes. */
    pose(t, pointer) {
      clear();
      const { top } = pin.getBoundingClientRect();
      const { cur, u, k } = read();
      const first = levels[cur];
      const next = levels[cur + 1];

      // L'anneau grandit et se centre
      const s = u ? first.grow ** u : 1;
      const off = u ? (first.grow - s) / (first.grow - 1) : 1;
      first.at.s = s;
      first.at.x = w / 2 + (first.c.x - w / 2) * off - first.c.x * s;
      first.at.y = h / 2 + (first.c.y - h / 2) * off - first.c.y * s;

      for (let i = cur; i <= end; i++) {
        const l = levels[i];
        if (i > cur) {
          const before = levels[i - 1];
          const { at, c } = before;
          const arrive = i === cur + 1 ? u : 0;
          l.at.s = l.thumb ** (1 - arrive) * (i === cur + 1 ? 1 : at.s);
          const home = arrive ? (l.at.s - l.thumb) / (1 - l.thumb) : 0;
          // Le fond du trou bouge un peu à l'opposé de la souris : on sent la profondeur
          const drift = l.at.s * (1 - arrive) * 60;
          l.at.x = at.x + c.x * at.s + (l.m.x - w / 2) * home - l.m.x * l.at.s - pointer.x * drift;
          l.at.y = at.y + c.y * at.s + (l.m.y - h / 2) * home - l.m.y * l.at.s + pointer.y * drift;
          placeHole(l, before, top);
        }
        l.word.held = true;
        l.word.pose(l.at.x + l.x * l.at.s, h - top - l.at.y - l.y * l.at.s, l.at.s);
        l.word.ink.copy(l.color.ink);
        l.word.mesh.visible = l.word.ready() && w * l.at.s > 6;
      }
      if (first.zero && u < 0.995) placeRing(stage.ring, first, top, t, pointer, u);
      if (next?.zero) placeRing(stage.twin, next, top, t, pointer, 0);

      levels.forEach((l, i) => {
        if (l.text) placeText(l, i === cur || i === cur + 1 ? 1 - smooth(clamp(abs(cur + u - i) / 0.24)) : 0, i === cur ? k : 0);
      });
    },
    destroy() {
      for (const type of ['touchstart', 'touchend', 'touchcancel']) window.removeEventListener(type, touch);
      levels.slice(0, end).forEach((l, i) => l.dive.removeEventListener('click', clicks[i]));
      for (const l of levels) {
        l.hole.removeFromParent();
        l.hole.material.dispose();
        l.text?.removeAttribute('data-on');
        for (const el of [l.text, l.dive, ...l.steps]) el?.removeAttribute('style');
      }
      plane.dispose();
    },
  };
}
