import { BufferAttribute, BufferGeometry } from 'three';

/**
 * Gabarit de boîte arrondie. Chaque sommet connaît son coin (-1 ou 1 sur chaque axe) et la direction
 * de l'arrondi : le shader place les sommets d'après la demi-taille et le rayon demandés. Un seul
 * gabarit devient donc goutte, barre, bloc, tube ou globe, sans changer de maillage.
 */
export function roundedBox(n = 14) {
  const corner = [];
  const round = [];
  const index = [];
  const side = 2 * n + 2;

  for (let axis = 0; axis < 3; axis++) {
    const u = (axis + 1) % 3;
    const v = (axis + 2) % 3;
    for (const s of [-1, 1]) {
      const first = corner.length / 3;
      for (let j = 0; j < side; j++) {
        for (let i = 0; i < side; i++) {
          const su = i <= n ? -1 : 1;
          const sv = j <= n ? -1 : 1;
          const c = [0, 0, 0];
          c[axis] = s;
          c[u] = su;
          c[v] = sv;
          const d = [0, 0, 0];
          d[axis] = s;
          d[u] = su * Math.tan(((i <= n ? n - i : i - n - 1) / n) * (Math.PI / 4));
          d[v] = sv * Math.tan(((j <= n ? n - j : j - n - 1) / n) * (Math.PI / 4));
          const l = Math.hypot(...d);
          corner.push(...c);
          round.push(d[0] / l, d[1] / l, d[2] / l);
        }
      }
      for (let j = 0; j < side - 1; j++) {
        for (let i = 0; i < side - 1; i++) {
          const a = first + j * side + i;
          const q = [a, a + 1, a + side + 1, a, a + side + 1, a + side];
          index.push(...(s > 0 ? q : q.reverse()));
        }
      }
    }
  }

  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(corner), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(round), 3));
  g.setIndex(index);
  return g;
}
