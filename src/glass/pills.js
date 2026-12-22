/**
 * Physique des pastilles : des capsules en 2D qui tombent, s'empilent et se poussent.
 * Méthode des positions (XPBD) : on déplace, on corrige les chevauchements, on déduit la vitesse.
 * Unités : pixels, y vers le bas.
 */
const STEPS = 7;
const GRAVITY = 2600;
const GRIP = 0.45;

export function createPile(sizes) {
  const bodies = sizes.map((s, i) => ({ i, x: 0, y: 0, a: 0, px: 0, py: 0, pa: 0, vx: 0, vy: 0, va: 0, l: s.l, r: s.r, m: 1, k: 1, held: false, live: false }));
  let calm = 0;

  const resize = (next) => {
    bodies.forEach((b, i) => {
      b.l = next[i].l;
      b.r = next[i].r;
      const area = 4 * b.l * b.r + Math.PI * b.r * b.r;
      b.m = 4000 / area;
      b.k = b.m / ((b.l * 2 + b.r * 2) ** 2 / 12 + b.r * b.r * 0.2);
    });
  };
  resize(sizes);

  /** Écarte deux points de contact le long de n, avec un peu de frottement. b peut être un mur (null). */
  const push = (a, ax, ay, b, bx, by, nx, ny, depth) => {
    const ra = (ax - a.x) * ny - (ay - a.y) * nx;
    const rb = b ? (bx - b.x) * ny - (by - b.y) * nx : 0;
    const wa = a.held ? 0 : a.m + ra * ra * a.k;
    const wb = b && !b.held ? b.m + rb * rb * b.k : 0;
    if (wa + wb === 0) return;
    const j = depth / (wa + wb);
    if (!a.held) {
      a.x += nx * j * a.m;
      a.y += ny * j * a.m;
      a.a += ra * j * a.k;
    }
    if (b && !b.held) {
      b.x -= nx * j * b.m;
      b.y -= ny * j * b.m;
      b.a -= rb * j * b.k;
    }
    const tx = -ny;
    const ty = nx;
    const slip = (o, x, y) => (o ? (o.x - o.px - (y - o.y) * (o.a - o.pa)) * tx + (o.y - o.py + (x - o.x) * (o.a - o.pa)) * ty : 0);
    const s = slip(a, ax, ay) - slip(b, bx, by);
    const ta = (ax - a.x) * ty - (ay - a.y) * tx;
    const tb = b ? (bx - b.x) * ty - (by - b.y) * tx : 0;
    const va = a.held ? 0 : a.m + ta * ta * a.k;
    const vb = b && !b.held ? b.m + tb * tb * b.k : 0;
    const f = Math.max(-GRIP * j, Math.min(GRIP * j, -s / (va + vb)));
    if (!a.held) {
      a.x += tx * f * a.m;
      a.y += ty * f * a.m;
      a.a += ta * f * a.k;
    }
    if (b && !b.held) {
      b.x -= tx * f * b.m;
      b.y -= ty * f * b.m;
      b.a -= tb * f * b.k;
    }
  };

  /** Deux capsules croisées en X : on fait ressortir l'extrémité la moins enfoncée. */
  const crossed = (a, b) => {
    const ax = Math.cos(a.a) * a.l;
    const ay = Math.sin(a.a) * a.l;
    const bx = Math.cos(b.a) * b.l;
    const by = Math.sin(b.a) * b.l;
    const det = ax * by - ay * bx;
    if (Math.abs(det) < 1e-3) return false;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const s = (dx * by - dy * bx) / det;
    const t = (dx * ay - dy * ax) / det;
    if (Math.abs(s) >= 1 || Math.abs(t) >= 1) return false;
    // Distance de chaque extrémité à la droite de l'autre capsule
    const da = ((1 - Math.abs(s)) * Math.abs(det)) / b.l;
    const db = ((1 - Math.abs(t)) * Math.abs(det)) / a.l;
    const [p, q, k, out] = da < db ? [a, b, s, da] : [b, a, t, db];
    const side = k > 0 ? 1 : -1;
    const ex = p.x + Math.cos(p.a) * p.l * side;
    const ey = p.y + Math.sin(p.a) * p.l * side;
    let nx = -Math.sin(q.a);
    let ny = Math.cos(q.a);
    if ((ex - q.x) * nx + (ey - q.y) * ny > 0) {
      nx = -nx;
      ny = -ny;
    }
    push(p, ex, ey, q, ex, ey, nx, ny, Math.min(out + p.r + q.r, 6));
    return true;
  };

  /** Contact entre une extrémité de a et le segment de b. */
  const tip = (a, sign, b) => {
    const ex = a.x + Math.cos(a.a) * a.l * sign;
    const ey = a.y + Math.sin(a.a) * a.l * sign;
    const cx = Math.cos(b.a);
    const cy = Math.sin(b.a);
    const t = Math.max(-b.l, Math.min(b.l, (ex - b.x) * cx + (ey - b.y) * cy));
    const qx = b.x + cx * t;
    const qy = b.y + cy * t;
    let nx = ex - qx;
    let ny = ey - qy;
    const d = Math.hypot(nx, ny);
    const min = a.r + b.r;
    if (d >= min) return;
    if (d < 0.01) {
      nx = 0;
      ny = -1;
    } else {
      nx /= d;
      ny /= d;
    }
    push(a, ex - nx * a.r, ey - ny * a.r, b, qx + nx * b.r, qy + ny * b.r, nx, ny, min - d);
  };

  const wall = (b, room) => {
    for (const s of [-1, 1]) {
      const ex = b.x + Math.cos(b.a) * b.l * s;
      const ey = b.y + Math.sin(b.a) * b.l * s;
      if (ey + b.r > room.floor) push(b, ex, ey + b.r, null, 0, 0, 0, -1, ey + b.r - room.floor);
      if (ex - b.r < room.left) push(b, ex - b.r, ey, null, 0, 0, 1, 0, room.left - ex + b.r);
      if (ex + b.r > room.right) push(b, ex + b.r, ey, null, 0, 0, -1, 0, ex + b.r - room.right);
    }
  };

  return {
    bodies,
    resize,
    wake() {
      calm = 0;
    },
    step(dt, room, finger) {
      if (finger) calm = 0;
      if (calm > 40) return;
      const h = dt / STEPS;
      const on = bodies.filter((b) => b.live);
      for (let n = 0; n < STEPS; n++) {
        for (const b of on) {
          b.px = b.x;
          b.py = b.y;
          b.pa = b.a;
          if (b.held) continue;
          b.vy += GRAVITY * h;
          b.x += b.vx * h;
          b.y += b.vy * h;
          b.a += b.va * h;
        }
        for (let i = 0; i < on.length; i++) {
          const a = on[i];
          if (a.held) continue;
          for (let k = i + 1; k < on.length; k++) {
            const b = on[k];
            if (b.held) continue;
            const reach = a.l + a.r + b.l + b.r;
            if (Math.abs(a.x - b.x) > reach || Math.abs(a.y - b.y) > reach) continue;
            if (crossed(a, b)) continue;
            tip(a, -1, b);
            tip(a, 1, b);
            tip(b, -1, a);
            tip(b, 1, a);
          }
          if (finger) {
            // Le pointeur est un galet invisible
            const cx = Math.cos(a.a);
            const cy = Math.sin(a.a);
            const t = Math.max(-a.l, Math.min(a.l, (finger.x - a.x) * cx + (finger.y - a.y) * cy));
            const nx = a.x + cx * t - finger.x;
            const ny = a.y + cy * t - finger.y;
            const d = Math.hypot(nx, ny) || 1;
            const min = a.r + finger.r;
            if (d < min) push(a, a.x + cx * t, a.y + cy * t, null, 0, 0, nx / d, ny / d, (min - d) * 0.35);
          }
          wall(a, room);
        }
        for (const b of on) {
          if (b.held) continue;
          b.vx = ((b.x - b.px) / h) * 0.9985;
          b.vy = ((b.y - b.py) / h) * 0.9985;
          b.va = ((b.a - b.pa) / h) * 0.997;
        }
      }
      const fast = on.reduce((v, b) => Math.max(v, b.held ? 0 : Math.hypot(b.vx, b.vy)), 0);
      calm = on.length && fast < 14 ? calm + 1 : 0;
    },
  };
}
