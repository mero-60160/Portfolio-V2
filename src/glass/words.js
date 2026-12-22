import { CanvasTexture, DoubleSide, LinearFilter, LinearMipmapLinearFilter, Mesh, PlaneGeometry, ShaderMaterial, Vector3 } from 'three';
import { FLAT_VERT, WORD_FRAG } from './shaders.js';

const STRETCH = { '75%': 'condensed', '87.5%': 'semi-condensed', '100%': 'normal', '112.5%': 'semi-expanded', '125%': 'expanded' };
const pen = document.createElement('canvas').getContext('2d');

const fontOf = (style, size = style.fontSize) => `${style.fontWeight} ${STRETCH[style.fontStretch] ?? 'normal'} ${size} ${style.fontFamily}`;
const cased = (text, style) => (style.textTransform === 'uppercase' ? text.toLocaleUpperCase('fr') : text);

/** Règle la taille d'un mot pour que son encre remplisse exactement la largeur disponible. */
export function fitWord(el) {
  const width = el.clientWidth;
  if (!width) return;
  el.style.fontSize = '100px';
  el.style.textIndent = '0';
  const range = document.createRange();
  range.selectNodeContents(el);
  const advance = range.getBoundingClientRect().width;
  const style = getComputedStyle(el);
  const text = cased(el.textContent, style);
  pen.font = fontOf(style);
  const first = pen.measureText(text[0]);
  const last = pen.measureText(text.at(-1));
  const spacing = parseFloat(style.letterSpacing) || 0;
  const left = -first.actualBoundingBoxLeft;
  const right = last.width - last.actualBoundingBoxRight + spacing;
  const cap = pen.measureText('H').actualBoundingBoxAscent / 100;
  const max = (parseFloat(style.getPropertyValue('--cap-max')) / 100) * window.innerHeight;
  let size = (100 * width) / (advance - left - right);
  if (max) size = Math.min(size, max / cap);
  el.style.fontSize = `${size}px`;
  el.style.textIndent = `${(-left * size) / 100}px`;
}

/** Dessine un texte de la page lettre par lettre, exactement là où le navigateur l'a posé. `hollow` laisse la place du zéro. */
function rasterize(el, canvas, dpr, hollow) {
  const style = getComputedStyle(el);
  const size = parseFloat(style.fontSize);
  const pad = Math.ceil(size * 0.3);
  const box = el.getBoundingClientRect();
  const w = box.width + pad * 2;
  const h = box.height + pad * 2;
  canvas.width = Math.ceil(w * dpr);
  canvas.height = Math.ceil(h * dpr);
  const g = canvas.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.font = fontOf(style);
  g.fillStyle = '#fff';
  const m = g.measureText('H');
  const rise = m.fontBoundingBoxAscent / (m.fontBoundingBoxAscent + m.fontBoundingBoxDescent);
  const range = document.createRange();
  const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) {
    const node = walk.currentNode;
    if (hollow && node.parentNode.hasAttribute('data-zero')) continue;
    for (let i = 0; i < node.length; i++) {
      if (!node.data[i].trim()) continue;
      range.setStart(node, i);
      range.setEnd(node, i + 1);
      const r = range.getBoundingClientRect();
      g.fillText(cased(node.data[i], style), r.left - box.left + pad, r.top - box.top + pad + r.height * rise);
    }
  }
  return { w: canvas.width / dpr, h: canvas.height / dpr, pad };
}

const plane = new PlaneGeometry(1, 1);

/**
 * Un mot de la page, dessiné dans la scène pour que le verre puisse le déformer.
 * `hollow` : sans son zéro, remplacé par l'anneau. `tiny` : se voit aussi en tout petit.
 */
export function createWord(el, { hollow = false, tiny = hollow } = {}) {
  const canvas = document.createElement('canvas');
  const map = new CanvasTexture(canvas);
  map.minFilter = tiny ? LinearMipmapLinearFilter : LinearFilter;
  map.magFilter = LinearFilter;
  map.generateMipmaps = tiny;
  const material = new ShaderMaterial({
    uniforms: { uMap: { value: map }, uInk: { value: new Vector3(1, 1, 1) }, uAlpha: { value: 1 }, uCrisp: { value: 1 } },
    vertexShader: FLAT_VERT,
    fragmentShader: WORD_FRAG,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    side: DoubleSide,
  });
  const mesh = new Mesh(plane, material);
  mesh.visible = false;
  mesh.renderOrder = 2;
  let size = null;

  return {
    el,
    mesh,
    ink: material.uniforms.uInk.value,
    alpha: material.uniforms.uAlpha,
    band: el.closest('[data-level], [data-band]'),
    level: el.closest('[data-level]'),
    held: false, // vrai quand le parcours s'occupe de le placer
    pin: el.closest('.pin'),
    lang: el.dataset.lang,
    stale() {
      size = null;
    },
    ready: () => size !== null,
    /** Centre et taille de l'encre du mot dans la fenêtre, sans l'interligne. */
    inked() {
      const style = getComputedStyle(el);
      const box = el.getBoundingClientRect();
      const range = document.createRange();
      range.selectNodeContents(el);
      const text = range.getBoundingClientRect();
      pen.font = fontOf(style);
      const cap = pen.measureText('H').actualBoundingBoxAscent;
      return { x: text.left + text.width / 2, y: box.top + box.height / 2, w: text.width, h: box.height - parseFloat(style.lineHeight) + cap };
    },
    draw(dpr) {
      size = rasterize(el, canvas, dpr, hollow);
      map.dispose();
      map.needsUpdate = true;
    },
    /** Pose le mot à sa place dans la page ; faux s'il est hors de l'écran. */
    place(viewH, shift = 0) {
      if (!size) return false;
      const r = el.getBoundingClientRect();
      const top = r.top + shift - size.pad;
      if (top > viewH || top + size.h < 0) return false;
      mesh.scale.set(size.w, size.h, 1);
      mesh.position.set(r.left - size.pad + size.w / 2, viewH - top - size.h / 2, 0);
      material.uniforms.uCrisp.value = 1;
      return true;
    },
    /** Pose le mot à une échelle donnée, à partir de son coin haut gauche ; y part du bas de l'écran (parcours). */
    pose(x, y, scale) {
      if (!size) return;
      mesh.scale.set(size.w * scale, size.h * scale, 1);
      mesh.position.set(x + (size.w / 2 - size.pad) * scale, y - (size.h / 2 - size.pad) * scale, 0);
      material.uniforms.uCrisp.value = Math.max(1, scale);
    },
    dispose() {
      map.dispose();
      material.dispose();
    },
  };
}

/** Mesure le tréma du Ö dans la police : centre et demi-taille d'un point, pour une taille de 1 px. */
let umlaut = null;
function measureUmlaut(style) {
  if (umlaut) return umlaut;
  const canvas = document.createElement('canvas');
  canvas.width = 400;
  canvas.height = 300;
  const g = canvas.getContext('2d', { willReadFrequently: true });
  g.font = fontOf(style, '200px');
  g.fillText('Ö', 40, 240);
  const rows = 240 - Math.ceil(g.measureText('O').actualBoundingBoxAscent) - 2;
  const { data } = g.getImageData(0, 0, 400, rows);
  const box = { x0: 400, x1: 0, y0: 300, y1: 0 };
  const middle = 40 + (g.measureText('O').actualBoundingBoxRight - g.measureText('O').actualBoundingBoxLeft) / 2;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < middle; x++) {
      if (data[(y * 400 + x) * 4 + 3] < 128) continue;
      box.x0 = Math.min(box.x0, x);
      box.x1 = Math.max(box.x1, x + 1);
      box.y0 = Math.min(box.y0, y);
      box.y1 = Math.max(box.y1, y + 1);
    }
  }
  umlaut = { x: (middle - (box.x0 + box.x1) / 2) / 200, y: (240 - (box.y0 + box.y1) / 2) / 200, w: (box.x1 - box.x0) / 400, h: (box.y1 - box.y0) / 400 };
  return umlaut;
}

/** Centre et rayons d'un caractère rond (O ou 0) posé dans la page, en pixels dans la fenêtre. */
export function glyphBox(el, char) {
  const r = el.getBoundingClientRect();
  pen.font = fontOf(getComputedStyle(el));
  const o = pen.measureText(char);
  const line = r.top + (r.height * o.fontBoundingBoxAscent) / (o.fontBoundingBoxAscent + o.fontBoundingBoxDescent);
  const rx = (o.actualBoundingBoxRight + o.actualBoundingBoxLeft) / 2;
  const ry = (o.actualBoundingBoxAscent + o.actualBoundingBoxDescent) / 2;
  return { x: r.left - o.actualBoundingBoxLeft + rx, y: line + o.actualBoundingBoxDescent - ry, rx, ry, line };
}

/** Place de l'anneau et des deux gouttes pour former le Ö d'un élément, en pixels dans la fenêtre. */
export function letterBox(el) {
  const style = getComputedStyle(el);
  const size = parseFloat(style.fontSize);
  const dots = measureUmlaut(style);
  const box = glyphBox(el, 'O');
  return { ...box, dotX: dots.x * size, dotY: box.line - dots.y * size, dotW: dots.w * size, dotH: dots.h * size };
}
