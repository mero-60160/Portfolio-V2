import portraitUrl from '../assets/portrait.webp';
import globeUrl from '../assets/globe.png';
import * as shapes from './shapes';
import { COPY, DRAW, FILM_BACK, GRAIN, KIND, QUAD, UPDATE } from './shaders';

/*
  La matière : un seul nuage de grains pour tout le site.
  N'importe quel élément de la page peut la réclamer avec l'attribut data-matter="nom".
  Le nuage rejoint l'élément le plus proche du centre de l'écran et en prend la forme.
*/

const FONT = '"Anybody Variable", sans-serif';
const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const loadImage = (src) =>
  new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });

async function readPixels(src) {
  const img = await loadImage(src);
  const c = document.createElement('canvas');
  c.width = img.naturalWidth;
  c.height = img.naturalHeight;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0);
  return ctx.getImageData(0, 0, c.width, c.height);
}

/** Rotation : d'abord autour de Y (lacet), puis de X (tangage). Rangée en colonnes pour WebGL. */
function rotation(yaw, pitch, roll = 0) {
  const [cy, sy, cx, sx, cz, sz] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch), Math.cos(roll), Math.sin(roll)];
  const m = [cy, sx * sy, -cx * sy, 0, cx, sx, sy, -sx * cy, cx * cy];
  if (!roll) return m;
  const o = [];
  for (let c = 0; c < 3; c += 1) o.push(cz * m[c * 3] - sz * m[c * 3 + 1], sz * m[c * 3] + cz * m[c * 3 + 1], m[c * 3 + 2]);
  return o;
}

export function createMatter(canvas, { still = false } = {}) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
  if (!gl) return null;

  /* ---------- Programmes ---------- */

  function program(vs, fs, feedback) {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    gl.bindAttribLocation(p, 0, 'aPos');
    gl.bindAttribLocation(p, 1, 'aVel');
    if (feedback) gl.transformFeedbackVaryings(p, feedback, gl.INTERLEAVED_ATTRIBS);
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {};
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i += 1) {
      const { name } = gl.getActiveUniform(p, i);
      u[name.replace('[0]', '')] = gl.getUniformLocation(p, name);
    }
    return { p, u };
  }

  let update;
  let draw;
  let back;
  let copy;
  try {
    update = program(UPDATE, '#version 300 es\nvoid main() {}', ['vPos', 'vVel']);
    draw = program(DRAW, GRAIN);
    back = program(QUAD, FILM_BACK);
    copy = program(QUAD, COPY);
  } catch (error) {
    console.warn('Matière indisponible :', error);
    return null;
  }

  /* ---------- Grains ---------- */

  const quality = new URLSearchParams(window.location.search).get('qualite');
  const small = Math.min(window.innerWidth, window.innerHeight) < 600;
  const total = quality === 'basse' ? 24000 : small ? 42000 : 96000;
  const fixed = quality === 'haute';
  let count = total;

  const buffers = [gl.createBuffer(), gl.createBuffer()];
  const arrays = [gl.createVertexArray(), gl.createVertexArray()];
  const feedbacks = [gl.createTransformFeedback(), gl.createTransformFeedback()];
  const start = new Float32Array(total * 6);
  for (let i = 0; i < total; i += 1) {
    const a = Math.random() * TAU;
    const r = 300 + 1100 * Math.random();
    start[i * 6] = Math.cos(a) * r;
    start[i * 6 + 1] = Math.sin(a) * r * 0.7;
    start[i * 6 + 2] = Math.random() * 1300 - 500;
  }
  buffers.forEach((b, i) => {
    gl.bindVertexArray(arrays[i]);
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, start, gl.DYNAMIC_COPY);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
    gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, feedbacks[i]);
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, b);
    gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, null);
  });
  gl.bindVertexArray(null);
  gl.bindBuffer(gl.ARRAY_BUFFER, null);
  const empty = gl.createVertexArray();
  let turn = 0;

  /* ---------- Formes (textures) ---------- */

  function texture(filter) {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }

  const blank = texture(gl.NEAREST);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));

  function toShape(kind, built, extra = {}) {
    if (!built) return null;
    const tex = texture(gl.NEAREST);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, shapes.WIDTH, built.rows, 0, gl.RGBA, gl.FLOAT, built.data);
    return { kind: KIND[kind], name: kind, tex, img: blank, aspect: built.aspect, cols: built.cols, ...extra };
  }

  const cache = new Map();
  const plates = new Map();
  const words = [];

  /** Rend la forme demandée, ou null tant qu'elle se prépare. */
  function shapeFor(spec) {
    if (cache.has(spec.key)) return cache.get(spec.key);
    cache.set(spec.key, null);
    const done = (shape) => {
      cache.set(spec.key, shape);
      wake();
    };
    const { name } = spec;
    if (name === 'portrait') readPixels(portraitUrl).then((img) => done(toShape(name, shapes.portrait(total, img)))).catch(() => {});
    else if (name === 'globe') readPixels(globeUrl).then((img) => done(toShape(name, shapes.globe(total, img)))).catch(() => {});
    else if (name === 'plate') {
      loadImage(spec.src).then((img) => {
        const aspect = img.naturalWidth / img.naturalHeight;
        const k = aspect.toFixed(2);
        if (!plates.has(k)) plates.set(k, toShape('plate', shapes.plate(total, aspect), { aspect }));
        const tex = texture(gl.LINEAR);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
        done({ ...plates.get(k), img: tex });
      }).catch(() => {});
    } else if (name === 'word') {
      done(toShape('word', shapes.word(total, spec.word, FONT)));
      words.push(spec.key);
      if (words.length > 10) {
        const old = words.shift();
        const shape = cache.get(old);
        if (shape && shape !== from.shape && shape !== to.shape) {
          gl.deleteTexture(shape.tex);
          cache.delete(old);
        } else words.push(old);
      }
    } else if (name === 'umlaut') done(toShape(name, shapes.umlaut(total, spec.aspect)));
    else if (shapes[name]) done(toShape(name, shapes[name](total)));
    return cache.get(spec.key);
  }

  function specOf(el, rect) {
    const name = el.dataset.matter;
    if (name === 'umlaut') {
      const aspect = Math.round(clamp(rect.width / rect.height, 0.3, 1.1) * 20) / 20;
      return { name, aspect, key: `umlaut/${aspect}` };
    }
    if (name === 'plate') return { name, src: el.dataset.src, key: `plate/${el.dataset.src}` };
    if (name === 'word') return { name, word: el.dataset.word, key: `word/${el.dataset.word}` };
    return { name, key: name };
  }

  /* ---------- État de la scène ---------- */

  const nothing = { el: null, shape: null, since: 0 };
  let from = nothing;
  let to = nothing;
  let mix = 1;
  let time = 0;
  let width = 1;
  let height = 1;
  let dpr = 1;
  let anchors = [];
  let raf = 0;
  let last = 0;
  let scroll = window.scrollY;
  let slow = 0;
  let tone = 0;
  let toneFrom = 0;
  let front = 1e5;
  let frontAt = [0, 0];
  const pointer = { x: 0, y: 0, tx: 0, ty: 0, on: 0, want: 0, hold: 0, held: false, shock: 0 };
  const lift = { key: null, sel: -1, amount: 0 };
  const spin = { lon: -0.25, lat: 0.72 };
  const small2 = { fbo: gl.createFramebuffer(), tex: texture(gl.LINEAR), w: 0, h: 0 };

  function resize() {
    const box = canvas.getBoundingClientRect();
    width = Math.max(1, box.width);
    height = Math.max(1, box.height);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    small2.w = Math.max(2, Math.round(width / 4));
    small2.h = Math.max(2, Math.round(height / 4));
    gl.bindTexture(gl.TEXTURE_2D, small2.tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, small2.w, small2.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, small2.fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, small2.tex, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    wake();
  }

  const scan = () => {
    anchors = [...document.querySelectorAll('[data-matter]')];
    wake();
  };

  /** Choisit l'élément le plus proche du centre et lance le changement de forme si besoin. */
  function choose() {
    let best = null;
    let score = Infinity;
    for (const el of anchors) {
      const rect = el.getBoundingClientRect();
      if (!rect.width || rect.bottom < -height * 0.35 || rect.top > height * 1.35) continue;
      const inside = Math.max(0, Math.min(rect.bottom, height) - Math.max(rect.top, 0));
      const d = Math.abs((rect.top + rect.bottom) / 2 - height / 2) - inside * 0.6 - (el === to.el ? 40 : 0);
      if (d < score) {
        score = d;
        best = { el, rect };
      }
    }
    if (!best) return;
    const spec = specOf(best.el, best.rect);
    if (best.el === to.el && spec.key === to.key) return;
    const shape = shapeFor(spec);
    if (!shape) return;
    const first = !to.shape;
    // Si un changement est déjà en cours, on repart de la forme vers laquelle la majorité allait
    if (first || mix > 0.45) from = first ? { el: best.el, shape, key: spec.key, since: time } : to;
    to = { el: best.el, shape, key: spec.key, since: time };
    mix = still || first ? 1 : 0;
    const next = best.el.closest('[data-tone]')?.dataset.tone === 'jour' ? 1 : 0;
    if (next !== tone) {
      toneFrom = tone;
      tone = next;
      frontAt = [best.rect.left + best.rect.width / 2 - width / 2, height / 2 - clamp(best.rect.top + best.rect.height / 2, 0, height)];
      front = still ? 1e5 : 1;
      document.documentElement.dataset.tone = next ? 'jour' : 'nuit';
    }
  }

  const rot = new Float32Array(18);
  const cen = new Float32Array(6);
  const sca = new Float32Array(6);
  const prm = new Float32Array(8);
  const kinds = new Int32Array(2);
  const cell = new Float32Array(2);

  /** Place une forme sur son élément : centre, échelle, rotation. */
  function pose(k, item) {
    if (!item.shape || !item.el) return;
    const rect = item.el.getBoundingClientRect();
    const { name, aspect } = item.shape;
    const w = rect.width;
    const h = rect.height;
    let sx = Math.min(w, h) / 2;
    let sy = sx;
    let sz = sx;
    const px = clamp((pointer.x - (rect.left + w / 2 - width / 2)) / width, -1, 1) * pointer.on;
    const py = clamp((pointer.y - (height / 2 - rect.top - h / 2)) / height, -1, 1) * pointer.on;
    const sway = still ? 0 : Math.sin(time * 0.5);
    let yaw = px * 0.7;
    let pitch = -py * 0.5;
    let roll = 0;
    let phase = 0;

    if (name === 'umlaut') {
      sx = sy = sz = (h / 2) * 0.95;
      yaw = sway * 0.42 + px * 0.5;
      pitch += 0.1 * Math.cos(time * 0.4);
    } else if (name === 'portrait') {
      sx = sy = sz = Math.min(h / 2, w / 1.606);
      yaw = 0.16 + sway * 0.15 + px * 0.6;
      pitch *= 0.6;
    } else if (name === 'invoice') {
      sx = sy = sz = sx * 0.92;
      yaw += -0.5 + sway * 0.22;
      pitch += 0.16;
    } else if (name === 'terrain') {
      sx = sy = sz = sx * 0.76;
      yaw += 0.6 + time * (still ? 0 : 0.07);
      pitch += 0.52;
    } else if (name === 'lock') {
      sx = sy = sz = sx * 0.88;
      yaw += -0.42 + sway * 0.4;
      pitch += 0.12;
    } else if (name === 'dumbbell') {
      sx = sy = sz = sx * 0.98;
      yaw += 0.7 + sway * 0.45;
      pitch += 0.15;
      roll = 0.42;
    } else if (name === 'strands') {
      sx = sz = w / 2;
      sy = h / 2;
      phase = window.scrollY * 0.0032 + (still ? 0 : time * 0.12);
      yaw *= 0.4;
      pitch = 0;
    } else if (name === 'stack') {
      sx = sy = sz = sx * 0.74;
      yaw += 0.72 + sway * 0.14;
      pitch += 0.5;
    } else if (name === 'globe') {
      sx = sy = sz = sx * 0.94;
      yaw = spin.lon + px * 0.3;
      pitch = spin.lat - py * 0.2;
    } else if (name === 'plate') {
      const s = Math.min(w / aspect, h);
      sx = (s * aspect) / 2;
      sy = s / 2;
      yaw = pitch = 0;
      cell[k] = ((sx * 2) / item.shape.cols) * 1.35 * Math.sqrt(total / count);
    } else if (name === 'word') {
      const s = Math.min(w / aspect, h);
      sx = (s * aspect) / 2;
      sy = sz = s / 2;
      yaw = px * 0.16 + sway * 0.05;
      pitch *= 0.3;
    }

    rot.set(rotation(yaw, pitch, roll), k * 9);
    cen.set([rect.left + w / 2 - width / 2, height / 2 - (rect.top + h / 2), 0], k * 3);
    sca.set([sx, sy, sz], k * 3);
    kinds[k] = item.shape.kind;
    prm.set([lift.sel, still ? 9 : time - item.since, phase, lift.amount], k * 4);
  }

  function uniforms({ u }) {
    gl.uniformMatrix3fv(u.uRot, false, rot);
    gl.uniform3fv(u.uCen, cen);
    gl.uniform3fv(u.uSca, sca);
    gl.uniform4fv(u.uPrm, prm);
    gl.uniform1iv(u.uKind, kinds);
    gl.uniform1f(u.uMix, mix * 1.01);
    gl.uniform1f(u.uT, time);
    gl.uniform2f(u.uLook, clamp((pointer.x - cen[3]) / 300, -1, 1) * pointer.on, clamp((pointer.y - cen[4]) / 300, -1, 1) * pointer.on);
    gl.uniform1i(u.uShape0, 0);
    gl.uniform1i(u.uShape1, 1);
  }

  function light({ u }) {
    gl.uniform2f(u.uTone, toneFrom, tone);
    gl.uniform3f(u.uFront, frontAt[0], frontAt[1], front);
  }

  function adapt(dt) {
    if (fixed || still || document.hidden) return;
    slow = slow * 0.96 + (dt > 0.024 ? 1 : 0) * 0.04;
    if (slow < 0.6 || time < 2.5) return;
    slow = 0;
    if (dpr > 1.25) {
      dpr = Math.max(1, dpr * 0.75);
      resize();
    } else if (count > 20000) count = Math.round(count * 0.75);
  }

  function frame(now) {
    raf = 0;
    const real = Math.min(0.1, (now - last) / 1000 || 0.016);
    last = now;
    const dt = Math.min(1 / 30, real);
    if (!still) time += dt;
    adapt(real);

    choose();
    mix = Math.min(1, mix + dt / 0.95);
    if (front < 1e4) front += dt * (700 + front * 2.1);

    pointer.x += (pointer.tx - pointer.x) * Math.min(1, dt * 14);
    pointer.y += (pointer.ty - pointer.y) * Math.min(1, dt * 14);
    pointer.on += (pointer.want - pointer.on) * Math.min(1, dt * 5);
    pointer.hold += ((pointer.held ? 1 : 0) - pointer.hold) * Math.min(1, dt * (pointer.held ? 3 : 16));

    const sel = Number(to.el?.dataset.sel ?? -1);
    if (sel >= 0) lift.sel = sel;
    lift.amount += ((sel >= 0 ? 1 : 0) - lift.amount) * (still ? 1 : Math.min(1, dt * 5));
    const aim = to.el?.dataset.aim;
    if (aim) {
      const [lon, lat] = aim.split(',').map((v) => (Number(v) * Math.PI) / 180);
      const e = still ? 1 : Math.min(1, dt * 2.2);
      spin.lon += (-lon - spin.lon) * e;
      spin.lat += (lat - spin.lat) * e;
    }

    const y = window.scrollY;
    const drift = y - scroll;
    scroll = y;

    if (to.shape) {
      pose(0, from);
      pose(1, to);
    }

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, from.shape?.tex ?? blank);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, to.shape?.tex ?? blank);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, from.shape?.img ?? blank);
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, to.shape?.img ?? blank);

    if (to.shape) {
      gl.useProgram(update.p);
      uniforms(update);
      gl.uniform1f(update.u.uDt, dt);
      gl.uniform1f(update.u.uDrift, drift);
      gl.uniform1f(update.u.uSnap, still ? 1 : 0);
      gl.uniform4f(update.u.uPtr, pointer.x, pointer.y, pointer.on, pointer.hold);
      gl.uniform3f(update.u.uShock, pointer.x, pointer.y, pointer.shock);
      pointer.shock = 0;
      gl.enable(gl.RASTERIZER_DISCARD);
      gl.bindVertexArray(arrays[turn]);
      gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, feedbacks[1 - turn]);
      gl.beginTransformFeedback(gl.POINTS);
      gl.drawArrays(gl.POINTS, 0, count);
      gl.endTransformFeedback();
      gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, null);
      gl.disable(gl.RASTERIZER_DISCARD);
      turn = 1 - turn;
    }

    // Fond, calculé en petit puis agrandi
    gl.disable(gl.BLEND);
    gl.bindVertexArray(empty);
    gl.bindFramebuffer(gl.FRAMEBUFFER, small2.fbo);
    gl.viewport(0, 0, small2.w, small2.h);
    gl.useProgram(back.p);
    light(back);
    gl.uniform2f(back.u.uRes, width, height);
    gl.uniform2f(back.u.uHalo, cen[3], cen[4]);
    gl.uniform1f(back.u.uT, time);
    gl.uniform1f(back.u.uScroll, y);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.useProgram(copy.p);
    gl.activeTexture(gl.TEXTURE4);
    gl.bindTexture(gl.TEXTURE_2D, small2.tex);
    gl.uniform1i(copy.u.uTex, 4);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    if (to.shape) {
      gl.useProgram(draw.p);
      uniforms(draw);
      light(draw);
      gl.uniform2f(draw.u.uRes, width, height);
      gl.uniform1f(draw.u.uDpr, dpr);
      gl.uniform1f(draw.u.uGrain, (small ? 1.25 : 1.5) * Math.sqrt(total / count));
      gl.uniform2fv(draw.u.uCell, cell);
      gl.uniform1i(draw.u.uImg0, 2);
      gl.uniform1i(draw.u.uImg1, 3);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.bindVertexArray(arrays[turn]);
      gl.drawArrays(gl.POINTS, 0, count);
    }
    gl.bindVertexArray(null);

    if (!still && !document.hidden) wake();
  }

  function wake() {
    if (!raf) raf = requestAnimationFrame(frame);
  }

  /* ---------- Gestes ---------- */

  const free = (e) => !e.target.closest?.('a, button, input, textarea, [data-calm]');
  const move = (e) => {
    const box = canvas.getBoundingClientRect();
    pointer.tx = e.clientX - box.left - width / 2;
    pointer.ty = height / 2 - (e.clientY - box.top);
    if (!pointer.want) {
      pointer.x = pointer.tx;
      pointer.y = pointer.ty;
    }
    pointer.want = 1;
  };
  const down = (e) => {
    if (e.button > 0) return;
    move(e);
    if (free(e)) pointer.held = true;
  };
  const up = (e) => {
    if (pointer.held && pointer.hold > 0.25) pointer.shock = 1500 * pointer.hold;
    pointer.held = false;
    if (e.pointerType === 'touch') pointer.want = 0;
  };
  const leave = () => {
    pointer.want = 0;
    pointer.held = false;
  };

  const off = new AbortController();
  const on = (target, type, fn) => target.addEventListener(type, fn, { passive: true, signal: off.signal });
  if (!still) {
    on(window, 'pointermove', move);
    on(window, 'pointerdown', down);
    on(window, 'pointerup', up);
    on(window, 'pointercancel', leave);
    on(document.documentElement, 'pointerleave', leave);
  }
  on(window, 'scroll', wake);
  on(document, 'visibilitychange', wake);
  on(canvas, 'webglcontextlost', () => document.documentElement.classList.add('sans-matiere'));

  dpr = Math.min(window.devicePixelRatio || 1, 2);
  const sizes = new ResizeObserver(resize);
  sizes.observe(canvas);
  const changes = new MutationObserver(scan);
  changes.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-matter', 'data-src', 'data-word', 'data-sel', 'data-aim'] });
  resize();
  scan();

  // Les formes suivantes se préparent pendant les temps morts
  const idle = window.requestIdleCallback ?? ((fn) => setTimeout(fn, 400));
  const queue = ['portrait', 'invoice', 'terrain', 'lock', 'dumbbell', 'strands', 'stack', 'globe'];
  const prepare = () => {
    const name = queue.shift();
    if (!name || off.signal.aborted) return;
    shapeFor({ name, key: name });
    idle(prepare);
  };
  setTimeout(() => idle(prepare), 1200);

  return {
    destroy() {
      off.abort();
      sizes.disconnect();
      changes.disconnect();
      cancelAnimationFrame(raf);
      raf = -1;
    },
  };
}
