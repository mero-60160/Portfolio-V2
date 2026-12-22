// Chaque forme est un nuage de points : position, normale et groupe (0 à 7) pour chaque grain.
// Les coordonnées vont de -1 à 1 ; la scène les place sur l'élément de la page qui les réclame.

export const WIDTH = 512;

const TAU = Math.PI * 2;
const { sin, cos, abs, sqrt, min, max, sign, floor, hypot, PI } = Math;

// Générateur reproductible (sfc32) : la même forme à chaque visite
function random(seed) {
  let a = seed | 0;
  let b = 0x9e3779b9 | 0;
  let c = 0x243f6a88 | 0;
  let d = 1;
  const next = () => {
    const t = (((a + b) | 0) + d) | 0;
    d = (d + 1) | 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) | 0;
    c = (((c << 21) | (c >>> 11)) + t) | 0;
    return (t >>> 0) / 4294967296;
  };
  for (let i = 0; i < 15; i += 1) next();
  return next;
}

/** Normale (octaédrique, 2 × 10 bits) et groupe (3 bits) rangés dans un seul nombre. */
function pack(nx, ny, nz, group) {
  const l = abs(nx) + abs(ny) + abs(nz) || 1;
  let u = nx / l;
  let v = ny / l;
  if (nz < 0) [u, v] = [(1 - abs(v)) * (u < 0 ? -1 : 1), (1 - abs(u)) * (v < 0 ? -1 : 1)];
  return group * 1048576 + Math.round((u * 0.5 + 0.5) * 1023) * 1024 + Math.round((v * 0.5 + 0.5) * 1023);
}

function build(count, seed, sample) {
  const rows = Math.ceil(count / WIDTH);
  const data = new Float32Array(WIDTH * rows * 4);
  const r = random(seed);
  const o = { x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 1, g: 0 };
  for (let i = 0; i < count; i += 1) {
    o.g = 0;
    sample(r, o, i);
    data[i * 4] = o.x;
    data[i * 4 + 1] = o.y;
    data[i * 4 + 2] = o.z;
    data[i * 4 + 3] = pack(o.nx, o.ny, o.nz, o.g);
  }
  return { data, rows };
}

/* ---------- Volumes de base ---------- */

function sphere(r, o, cx, cy, cz, radius) {
  const z = r() * 2 - 1;
  const a = r() * TAU;
  const s = sqrt(1 - z * z);
  o.nx = s * cos(a);
  o.ny = s * sin(a);
  o.nz = z;
  o.x = cx + o.nx * radius;
  o.y = cy + o.ny * radius;
  o.z = cz + o.nz * radius;
}

/** Tube autour d'un point d'une courbe plane (plan XY), de tangente (tx, ty). */
function tube(r, o, cx, cy, tx, ty, radius) {
  const l = hypot(tx, ty) || 1;
  const a = r() * TAU;
  o.nx = (cos(a) * ty) / l;
  o.ny = (-cos(a) * tx) / l;
  o.nz = sin(a);
  o.x = cx + o.nx * radius;
  o.y = cy + o.ny * radius;
  o.z = o.nz * radius;
}

/** Boîte aux arêtes arrondies, centrée en (cx, cy, cz), de demi-tailles (hx, hy, hz). */
function box(r, o, cx, cy, cz, hx, hy, hz, radius) {
  const ax = hy * hz;
  const ay = hx * hz;
  const az = hx * hy;
  const pick = r() * (ax + ay + az);
  const side = r() < 0.5 ? -1 : 1;
  let x = (r() * 2 - 1) * hx;
  let y = (r() * 2 - 1) * hy;
  let z = (r() * 2 - 1) * hz;
  if (pick < ax) x = side * hx;
  else if (pick < ax + ay) y = side * hy;
  else z = side * hz;
  const k = min(radius, hx, hy, hz);
  const ix = max(-hx + k, min(hx - k, x));
  const iy = max(-hy + k, min(hy - k, y));
  const iz = max(-hz + k, min(hz - k, z));
  const l = hypot(x - ix, y - iy, z - iz) || 1;
  o.nx = (x - ix) / l;
  o.ny = (y - iy) / l;
  o.nz = (z - iz) / l;
  o.x = cx + ix + o.nx * k;
  o.y = cy + iy + o.ny * k;
  o.z = cz + iz + o.nz * k;
}

/** Cylindre couché sur l'axe X, avec ses deux faces. */
function cylinderX(r, o, cx, half, radius) {
  const a = r() * TAU;
  if (r() < radius / (radius + 2 * half)) {
    const d = radius * sqrt(r());
    const s = r() < 0.5 ? -1 : 1;
    o.x = cx + s * half;
    o.y = d * cos(a);
    o.z = d * sin(a);
    o.nx = s;
    o.ny = 0;
    o.nz = 0;
  } else {
    o.x = cx + (r() * 2 - 1) * half;
    o.y = radius * cos(a);
    o.z = radius * sin(a);
    o.nx = 0;
    o.ny = cos(a);
    o.nz = sin(a);
  }
}

const power = (v, e) => sign(v) * abs(v) ** e;

/* ---------- Les formes du site ---------- */

/** Le Ö de Ömer : un anneau et ses deux points. `aspect` = largeur / hauteur de l'emplacement. */
export function umlaut(count, aspect = 1) {
  const thick = min(0.235, aspect * 0.26);
  const hx = aspect - thick - 0.02;
  const hy = 0.74 - thick;
  const cy = -0.2;
  const dot = min(0.17, aspect * 0.24);
  const shape = min(1, 0.62 + 0.25 * min(aspect, 1.2)); // plus l'emplacement est étroit, plus l'anneau est carré
  return build(count, 11, (r, o) => {
    if (r() < 0.2) {
      const s = r() < 0.5 ? -1 : 1;
      sphere(r, o, s * hx * 0.62, 0.8, 0, dot);
      o.g = s < 0 ? 1 : 2;
      return;
    }
    const t = r() * TAU;
    const c = cos(t);
    const s = sin(t);
    const e = 0.0005;
    const x = hx * power(c, shape);
    const y = hy * power(s, shape);
    const x2 = hx * power(cos(t + e), shape);
    const y2 = hy * power(sin(t + e), shape);
    tube(r, o, x, cy + y, x2 - x, y2 - y, thick);
  });
}

/** Portrait en relief : plus la photo est claire, plus il y a de grains. */
export function portrait(count, image) {
  const { width, height, data } = image; // à gauche la lumière, à droite le relief
  const w = width / 2;
  const cdf = new Float32Array(w * height);
  let sum = 0;
  for (let y = 0; y < height; y += 1) {
    const fade = min(1, (height - y) / (height * 0.34));
    for (let x = 0; x < w; x += 1) {
      const l = data[(y * width + x) * 4] / 255;
      const side = min(1, min(x, w - x) / (w * 0.14));
      sum += l < 0.03 ? 0 : (0.05 + l ** 1.7) * fade * fade * side;
      cdf[y * w + x] = sum;
    }
  }
  const at = (x, y) => data[(y * width + w + x) * 4] / 255;
  return build(count, 23, (r, o) => {
    const goal = r() * sum;
    let lo = 0;
    let hi = cdf.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (cdf[mid] < goal) lo = mid + 1;
      else hi = mid;
    }
    const px = lo % w;
    const py = floor(lo / w);
    const z = at(px, py);
    const dx = (at(min(w - 1, px + 3), py) - at(max(0, px - 3), py)) * 9;
    const dy = (at(px, min(height - 1, py + 3)) - at(px, max(0, py - 3))) * 9;
    const l = hypot(dx, dy, 1);
    o.x = ((px + r()) / w) * 2 - 1;
    o.y = 1 - ((py + r()) / height) * 2;
    o.x *= w / height;
    o.z = z * 0.8 - 0.42;
    o.nx = -dx / l;
    o.ny = dy / l;
    o.nz = 1 / l;
    o.g = min(7, floor((data[lo % w * 4 + py * width * 4] / 256) * 8));
  });
}

/** CRM : trois devis en éventail, avec leurs lignes et leur total. */
export function invoice(count) {
  return build(count, 31, (r, o) => {
    const k = r();
    const sheet = k < 0.6 ? 0 : k < 0.82 ? 1 : 2;
    if (sheet === 0 && r() < 0.62) {
      const q = r();
      if (q < 0.13) box(r, o, -0.27, 0.6, 0.05, 0.17, 0.085, 0.02, 0.02);
      else if (q < 0.7) {
        const line = floor(r() * 5);
        const y = 0.3 - line * 0.155;
        if (r() < 0.72) box(r, o, -0.14, y, 0.045, 0.3 - (line % 3) * 0.05, 0.026, 0.012, 0.012);
        else box(r, o, 0.36, y, 0.045, 0.1, 0.026, 0.012, 0.012);
      } else {
        box(r, o, 0.24, -0.62, 0.06, 0.24, 0.1, 0.03, 0.03);
        o.g = 2;
        return;
      }
      o.g = 1;
      return;
    }
    box(r, o, 0, 0, 0, 0.6, 0.86, 0.018, 0.018);
    if (sheet) {
      const a = sheet * -0.15;
      const { x, y, nx, ny } = o;
      o.x = x * cos(a) - y * sin(a) + sheet * 0.1;
      o.y = x * sin(a) + y * cos(a) + sheet * 0.03;
      o.nx = nx * cos(a) - ny * sin(a);
      o.ny = nx * sin(a) + ny * cos(a);
      o.z -= sheet * 0.2;
      o.g = 3;
    }
  });
}

/** Monitoring : une nappe de mesures. Le relief est calculé en direct par la carte graphique. */
export function terrain(count) {
  return build(count, 41, (r, o) => {
    const line = floor(r() * 34);
    const along = r() < 0.72;
    const a = r() * 2 - 1;
    const b = (line / 33) * 2 - 1;
    o.x = along ? a : b;
    o.z = along ? b : a;
    o.y = 0;
    o.nx = 0;
    o.ny = 1;
    o.nz = 0;
  });
}

/** Mac-Locker : un cadenas, dont l'anse se ferme. */
export function lock(count) {
  return build(count, 53, (r, o) => {
    if (r() < 0.3) {
      const legs = 0.36;
      const arc = PI * 0.4;
      const t = r() * (arc + 2 * legs);
      if (t < arc) {
        const a = t / 0.4;
        tube(r, o, 0.4 * cos(a), 0.36 + 0.4 * sin(a), -sin(a), cos(a), 0.1);
      } else {
        const u = t - arc;
        tube(r, o, u < legs ? 0.4 : -0.4, u < legs ? 0.36 - u : 0.36 - (u - legs), 0, 1, 0.1);
      }
      o.g = 1;
      return;
    }
    box(r, o, 0, -0.38, 0, 0.66, 0.52, 0.27, 0.13);
    const hole = hypot(o.x, o.y + 0.3) < 0.115 || (abs(o.x) < 0.05 && o.y < -0.3 && o.y > -0.6);
    if (o.nz > 0.9 && hole) o.g = 2;
  });
}

/** ONSET : une haltère. */
export function dumbbell(count) {
  return build(count, 61, (r, o) => {
    const k = r();
    const s = r() < 0.5 ? -1 : 1;
    if (k < 0.16) cylinderX(r, o, 0, 0.44, 0.075);
    else if (k < 0.56) {
      cylinderX(r, o, s * 0.55, 0.085, 0.52);
      o.g = 1;
    } else if (k < 0.9) {
      cylinderX(r, o, s * 0.755, 0.075, 0.4);
      o.g = 2;
    } else cylinderX(r, o, s * 0.9, 0.06, 0.12);
  });
}

/** Parcours : deux brins, les études et le terrain, qui s'enroulent l'un autour de l'autre. */
export function strands(count) {
  return build(count, 71, (r, o) => {
    const k = r();
    const a = r() * TAU;
    if (k < 0.86) {
      const s = k < 0.43 ? 1 : -1;
      const radius = 0.13 * sqrt(0.55 + 0.45 * r());
      o.y = r() * 2.3 - 1.15;
      o.nx = cos(a);
      o.ny = 0;
      o.nz = sin(a);
      o.x = s * 0.72 + o.nx * radius;
      o.z = o.nz * radius;
      o.g = s > 0 ? 0 : 1;
    } else {
      const step = 2.3 / 26;
      o.y = -1.15 + (floor(r() * 26) + 0.5) * step + (r() - 0.5) * 0.008;
      o.x = (r() * 2 - 1) * 0.68;
      o.z = (r() - 0.5) * 0.03;
      o.nx = 0;
      o.ny = 0;
      o.nz = 1;
      o.g = 2;
    }
  });
}

/** Compétences : une pile de six couches, une par famille d'outils. */
export function stack(count) {
  return build(count, 83, (r, o) => {
    const layer = floor(r() * 6);
    box(r, o, 0, 0.8 - layer * 0.32, 0, 0.74, 0.055, 0.74, 0.05);
    o.g = layer;
  });
}

/** Globe : les terres, et les pays visités dans leur propre groupe (1 à 7). */
export function globe(count, image) {
  const { width, height, data } = image;
  const group = (lon, lat) => {
    const x = min(width - 1, floor(((lon / TAU + 0.5) % 1) * width));
    const y = min(height - 1, floor((0.5 - lat / PI) * height));
    return Math.round(data[(y * width + x) * 4] / 30); // 0 mer, 1 terre, 2 à 8 pays visités
  };
  const near = { x: cos(0.75) * sin(0.3), y: sin(0.75), z: cos(0.75) * cos(0.3) };
  return build(count, 97, (r, o) => {
    for (let tries = 0; tries < 60; tries += 1) {
      sphere(r, o, 0, 0, 0, 1);
      // L'Europe est dessinée plus finement que le reste
      const close = o.x * near.x + o.y * near.y + o.z * near.z;
      if (r() > 0.06 + 0.94 * max(0, close) ** 7) continue;
      const kind = group(Math.atan2(o.x, o.z), Math.asin(o.y));
      if (kind === 0 && r() > 0.09) continue;
      if (kind === 1 && r() > 0.6) continue;
      if (kind === 0) {
        o.x *= 0.985;
        o.y *= 0.985;
        o.z *= 0.985;
      }
      o.g = max(0, kind - 1);
      return;
    }
  });
}

/** Image plate : la matière se range en grille pour imprimer une capture d'écran. */
export function plate(count, aspect) {
  const cols = Math.round(sqrt(count * aspect));
  const rows = floor(count / cols);
  const total = cols * rows;
  const order = new Uint32Array(total);
  const r = random(107);
  for (let i = 0; i < total; i += 1) order[i] = i;
  for (let i = total - 1; i > 0; i -= 1) {
    const j = floor(r() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  const shape = build(count, 109, (rnd, o, i) => {
    const cell = order[i % total];
    o.x = (((cell % cols) + 0.5) / cols) * 2 - 1;
    o.y = 1 - ((floor(cell / cols) + 0.5) / rows) * 2;
    o.z = 0;
    o.nx = 0;
    o.ny = 0;
    o.nz = 1;
  });
  return { ...shape, cols };
}

/** N'importe quel mot, écrit par la matière. */
export function word(count, text, font) {
  const lines = text.length > 13 && text.includes(' ') ? split(text) : [text];
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const size = 150;
  const setup = () => {
    ctx.font = `800 ${size}px ${font}`;
    ctx.fontStretch = 'expanded';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
  };
  setup();
  canvas.width = Math.ceil(max(...lines.map((l) => ctx.measureText(l).width))) + 20;
  canvas.height = lines.length * size * 0.95 + size * 0.42;
  setup();
  lines.forEach((l, i) => ctx.fillText(l, canvas.width / 2, size * 1.08 + i * size * 0.95));
  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const ink = [];
  for (let i = 0; i < data.length; i += 4) if (data[i + 3] > 128) ink.push(i / 4);
  if (!ink.length) return null;
  const aspect = canvas.width / canvas.height;
  // Une graine par mot : d'un mot à l'autre, les grains se redistribuent vraiment
  const seed = Array.from(text).reduce((h, c) => Math.imul(h, 31) + c.codePointAt(0), 7);
  const shape = build(count, seed, (r, o) => {
    const p = ink[floor(r() * ink.length)];
    o.x = ((p % canvas.width) + r()) / canvas.width * 2 - 1;
    o.y = 1 - ((floor(p / canvas.width) + r()) / canvas.height) * 2;
    o.z = (r() - 0.5) * 0.12;
    o.nx = (r() - 0.5) * 0.5;
    o.ny = (r() - 0.5) * 0.5;
    o.nz = 1;
  });
  return { ...shape, aspect };
}

function split(text) {
  const words = text.split(' ');
  let best = 1;
  let gap = Infinity;
  for (let i = 1; i < words.length; i += 1) {
    const d = abs(words.slice(0, i).join(' ').length - words.slice(i).join(' ').length);
    if (d < gap) [gap, best] = [d, i];
  }
  return [words.slice(0, best).join(' '), words.slice(best).join(' ')];
}
