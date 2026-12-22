export const KIND = {
  umlaut: 0,
  portrait: 1,
  invoice: 2,
  terrain: 3,
  lock: 4,
  dumbbell: 5,
  strands: 6,
  stack: 7,
  globe: 8,
  plate: 9,
  word: 10,
};

const DISTANCE = '1100.0'; // distance de la caméra, en pixels CSS

/* Interférences d'une pellicule mince (nacre, huile sur l'eau) : `d` est le trajet optique en nanomètres. */
const FILM = `
vec3 film(float d) { return 0.5 + 0.5 * cos(6.28318 * d / vec3(650.0, 532.0, 450.0)); }
`;

/* Le passage de la nuit à la nacre est un front qui se propage depuis un point de la page. */
const TONE = `
uniform vec2 uTone;    // teinte de départ, teinte d'arrivée (0 = pétrole, 1 = nacre)
uniform vec3 uFront;   // centre du front, rayon
float toneAt(vec2 p) {
  float d = distance(p, uFront.xy);
  return mix(uTone.y, uTone.x, smoothstep(uFront.z - 50.0, uFront.z, d));
}
`;

const SHAPES = `
uniform sampler2D uShape0, uShape1;
uniform mat3 uRot[2];
uniform vec3 uCen[2];
uniform vec3 uSca[2];
uniform vec4 uPrm[2];  // sélection, âge en secondes, phase, intensité de la sélection
uniform int uKind[2];
uniform float uMix, uT;
uniform vec2 uLook;

float hash(uint n) {
  n = (n << 13U) ^ n;
  n = n * (n * n * 15731U + 789221U) + 1376312589U;
  return float(n & 0x7fffffffU) / float(0x7fffffff);
}

float swell(vec2 p) {
  float y = 0.07 * sin(p.x * 5.0 + uT * 1.1 + p.y * 2.0) + 0.05 * sin(p.y * 9.0 - uT * 0.8 + p.x * 3.0);
  vec2 c = vec2(0.32 * sin(uT * 0.35), 0.18 * cos(uT * 0.27));
  float beat = 0.72 + 0.28 * sin(uT * 1.7);
  return y + beat * 0.95 * exp(-dot(p - c, p - c) * 26.0) + 0.3 * exp(-dot(p + vec2(0.55, 0.3), p + vec2(0.55, 0.3)) * 22.0);
}

void place(int k, vec4 raw, out vec3 p, out vec3 n, out int g) {
  p = raw.xyz;
  uint w = uint(raw.w);
  g = int(w >> 20U);
  vec2 e = vec2(float((w >> 10U) & 1023U), float(w & 1023U)) / 1023.0 * 2.0 - 1.0;
  n = vec3(e, 1.0 - abs(e.x) - abs(e.y));
  if (n.z < 0.0) n.xy = (1.0 - abs(n.yx)) * vec2(n.x < 0.0 ? -1.0 : 1.0, n.y < 0.0 ? -1.0 : 1.0);
  n = normalize(n);
  int kind = uKind[k];
  vec4 prm = uPrm[k];

  if (kind == 0 && g > 0) {
    p.xy += uLook * vec2(0.09, 0.05);
    p.y += 0.018 * sin(uT * 1.6 + float(g) * 1.3);
  } else if (kind == 3) {
    p.y = swell(p.xz);
    float h = 0.02;
    n = normalize(vec3(p.y - swell(p.xz + vec2(h, 0.0)), h, p.y - swell(p.xz + vec2(0.0, h))));
    p.y -= 0.3;
  } else if (kind == 4 && g == 1) {
    p.y += 0.24 * (1.0 - smoothstep(1.5, 1.72, prm.y));
  } else if (kind == 6) {
    float a = p.y * 3.1 + prm.z;
    mat2 r = mat2(cos(a), sin(a), -sin(a), cos(a));
    p.xz = r * p.xz;
    n.xz = r * n.xz;
  } else if (kind == 7) {
    float on = float(g) == prm.x ? prm.w : 0.0;
    p.xz *= 1.0 + 0.16 * on;
    float gap = float(g) - prm.x;
    p.y += -sign(gap) * 0.085 * prm.w * step(0.5, abs(gap)) * exp(-(abs(gap) - 1.0) * 0.8);
  }
  p = uRot[k] * p * uSca[k] + uCen[k];
  n = uRot[k] * n;
}

// Chaque grain change de forme à son tour : la matière se détache d'un bord puis de l'autre
int pick(vec4 a, float r) {
  float th = 0.8 * clamp(a.x * 0.5 + 0.5, 0.0, 1.0) + 0.2 * r;
  return uMix > th ? 1 : 0;
}
`;

export const UPDATE = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
in vec3 aPos;
in vec3 aVel;
out vec3 vPos;
out vec3 vVel;
uniform float uDt, uDrift, uSnap;
uniform vec4 uPtr;     // position, présence, appui maintenu
uniform vec3 uShock;   // position, force
${SHAPES}
void main() {
  uint id = uint(gl_VertexID);
  ivec2 at = ivec2(int(id & 511U), int(id >> 9U));
  float r1 = hash(id);
  float r2 = hash(id + 977131U);
  float r3 = hash(id + 3911U);
  vec4 a = texelFetch(uShape0, at, 0);
  int k = pick(a, r1);
  vec3 goal, n;
  int g;
  place(k, k == 0 ? a : texelFetch(uShape1, at, 0), goal, n, g);

  if (uSnap > 0.5) {
    vPos = goal;
    vVel = vec3(0.0);
    return;
  }

  vec3 pos = aPos;
  vec3 vel = aVel;
  pos.y += uDrift;

  float K = 24.0 * (0.5 + r2);
  vec3 d = goal - pos;
  float far = length(d);
  vec3 acc = d * K - vel * 1.75 * sqrt(K);

  // En vol, les grains tournent autour de leur trajectoire au lieu d'aller tout droit
  vec3 axis = normalize(vec3(r1, r2, r3) * 2.0 - 1.0 + 0.001);
  acc += cross(axis, d) * K * 0.75 * smoothstep(30.0, 260.0, far);

  float s = ${DISTANCE} / (${DISTANCE} - min(pos.z, 900.0));
  vec2 away = pos.xy * s - uPtr.xy;
  float dist = length(away) + 0.001;
  float reach = 1.0 - smoothstep(0.0, 120.0, dist);
  acc.xy += (away / dist + vec2(-away.y, away.x) / dist * 0.7) * reach * reach * 5200.0 * uPtr.z * (1.0 - uPtr.w);
  acc.z += reach * reach * 3000.0 * uPtr.z * (r3 - 0.3);

  // Appui maintenu : la matière tombe vers le doigt et se met en orbite
  float pull = uPtr.w * exp(-dist / 420.0);
  vec2 orbit = vec2(-away.y, away.x) / dist;
  acc.xy += pull * (-away * K * 2.6 + orbit * 5200.0 * (0.4 + r3));
  acc.z += pull * ((r1 - 0.5) * 420.0 - pos.z) * K;

  // Relâchement : onde de choc
  vel.xy += away / dist * uShock.z * exp(-dist / 300.0) * (0.4 + r2);
  vel.z += (r3 - 0.35) * uShock.z * 0.9 * exp(-dist / 300.0);

  vel += acc * uDt;
  pos += vel * uDt;
  vPos = pos;
  vVel = vel;
}`;

export const DRAW = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
in vec3 aPos;
in vec3 aVel;
out vec4 vCol;
uniform vec2 uRes;
uniform float uDpr, uGrain;
uniform vec2 uCell;    // taille d'un grain quand il imprime une image
uniform sampler2D uImg0, uImg1;
${SHAPES}
${FILM}
${TONE}
void main() {
  uint id = uint(gl_VertexID);
  ivec2 at = ivec2(int(id & 511U), int(id >> 9U));
  float r1 = hash(id);
  float r2 = hash(id + 977131U);
  vec4 a = texelFetch(uShape0, at, 0);
  int k = pick(a, r1);
  vec4 raw = k == 0 ? a : texelFetch(uShape1, at, 0);
  vec3 goal, n;
  int g;
  place(k, raw, goal, n, g);
  int kind = uKind[k];
  vec4 prm = uPrm[k];
  float gf = float(g);

  float z = min(aPos.z, 900.0);
  float s = ${DISTANCE} / (${DISTANCE} - z);
  vec2 xy = aPos.xy * s;
  gl_Position = vec4(xy / (uRes * 0.5), 0.0, 1.0);

  float away = length(goal - aPos);
  float flight = smoothstep(8.0, 160.0, away);
  float speed = min(length(aVel), 2400.0);
  float light = toneAt(xy);

  float dif = max(dot(n, normalize(vec3(-0.45, 0.75, 0.55))), 0.0);
  float spec = pow(max(dot(n, normalize(vec3(-0.45, 0.75, 1.55))), 0.0), 26.0);
  float path = 330.0 + 520.0 * (1.0 - abs(n.z)) + 130.0 * sin(xy.x * 0.0045 + xy.y * 0.003 + uT * 0.35) + speed * 0.22;
  float glow = 1.0;   // présence du grain
  float size = 1.0;
  float hue = 0.62;   // part d'irisation
  float solid = 1.0;  // 1 : volume opaque, ses faces cachées s'effacent

  if (kind == 0) { glow = 1.35; hue = 0.72; path += g > 0 ? 210.0 : 90.0 * sin(raw.y * 4.0 + uT * 0.6); }
  else if (kind == 1) { glow = 0.3 + 0.95 * gf / 7.0; dif = 0.66 + 0.34 * dif; hue = 0.46; solid = 0.0; spec *= 0.3; size = 0.86; }
  else if (kind == 2) { if (g == 0 || g == 3) glow = g == 0 ? 0.62 : 0.42; else { glow = 1.35; hue = g == 2 ? 1.0 : 0.35; path += g == 2 ? 260.0 : 0.0; dif = max(dif, 0.8); } }
  else if (kind == 3) { float y = swell(raw.xz); float hot = smoothstep(0.3, 0.62, y); path = 420.0 + y * 900.0; glow = 0.38 + 0.25 * dif + 1.3 * hot; hue = 0.5 + 0.5 * hot; dif = 0.8; solid = 0.0; size = 0.9 + 0.5 * hot; }
  else if (kind == 4) { if (g == 1) path += 230.0; if (g == 2) glow = 0.05; }
  else if (kind == 5) { path += gf * 130.0; }
  else if (kind == 6) { path = g == 0 ? 560.0 + 90.0 * n.z : 860.0 + 90.0 * n.z; hue = 0.85; if (g == 2) { glow = 0.35; hue = 0.1; } solid = 0.55; }
  else if (kind == 7) { float on = gf == prm.x ? 1.0 : 0.0; path = 400.0 + gf * 95.0 + 180.0 * (1.0 - abs(n.z)); glow = mix(1.0, mix(0.6, 1.7, on), prm.w) * (abs(n.y) < 0.7 ? 1.7 : 1.0); hue = 0.72; dif = 0.35 + 0.65 * dif; size = 1.15; }
  else if (kind == 8) {
    float sea = step(length(raw.xyz), 0.993);
    float on = gf == prm.x && g > 0 ? 1.0 : 0.0;
    glow = g > 0 ? 1.15 + 0.5 * on : mix(0.62, 0.24, sea);
    hue = g > 0 ? 1.0 : 0.12;
    path = g > 0 ? 470.0 + gf * 62.0 : 400.0;
    dif = 0.55 + 0.45 * dif;
    size = 0.92 + 0.5 * on * (1.0 + 0.4 * sin(uT * 4.0));
    spec *= 0.2;
  }
  else if (kind == 10) { hue = 0.55; path = 380.0 + 330.0 * (0.5 + 0.5 * sin(raw.x * 2.4 - uT * 0.7)) + 160.0 * raw.y; dif = 0.95; spec = 0.0; solid = 0.0; }

  vec3 f = film(path);
  float shade = 0.13 + 0.92 * dif;
  vec3 night = mix(vec3(0.93, 0.95, 0.91), f * 1.12, hue) * shade + spec * 0.75;
  vec3 day = mix(vec3(0.03, 0.17, 0.19), f * vec3(0.72, 0.62, 0.72), hue * 0.85) * (1.12 - 0.5 * dif);
  vec3 col = mix(night, day, light);
  float back = mix(1.0, mix(0.1, 1.0, smoothstep(-0.12, 0.28, n.z)), solid * (1.0 - flight));
  float cover = light;
  float alpha = glow * back * mix(0.62, 0.8, light);
  col += flight * f * 0.35 * (1.0 - light);

  // Profondeur de champ : hors du plan net, le grain grossit et pâlit
  float focus = uSca[k].z * (kind == 8 ? 0.86 : 0.4) * (1.0 - flight);
  float coc = min(abs(z - focus) / 460.0, 1.5);
  float base = uGrain * size * s * (0.75 + 0.5 * r2);
  float blur = coc * coc * 13.0;

  if (kind == 9) {
    vec2 uv = vec2(raw.x, -raw.y) * 0.5 + 0.5;
    vec3 img = (k == 0 ? texture(uImg0, uv) : texture(uImg1, uv)).rgb;
    col = mix(img, col, flight * 0.6);
    base = mix(uCell[k], base, flight);
    alpha = mix(1.0, 0.7, flight);
    cover = 1.0;
  }

  float px = base + blur;
  gl_PointSize = clamp(px * uDpr, 1.0, 64.0);
  alpha *= pow(base / px, 1.7);
  alpha = min(alpha, 1.4);
  vCol = vec4(col * alpha, min(alpha, 1.0) * cover);
}`;

export const GRAIN = `#version 300 es
precision mediump float;
in vec4 vCol;
out vec4 o;
void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float a = 1.0 - smoothstep(0.55, 1.0, dot(p, p));
  o = vCol * a;
}`;

export const QUAD = `#version 300 es
out vec2 vUv;
void main() {
  vUv = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(vUv * 2.0 - 1.0, 0.0, 1.0);
}`;

/* Le fond : une pellicule d'huile sur du pétrole, ou l'intérieur d'un coquillage. */
export const FILM_BACK = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 o;
uniform vec2 uRes, uHalo;
uniform float uT, uScroll;
${FILM}
${TONE}
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) { v += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.3; a *= 0.5; }
  return v;
}
void main() {
  vec2 px = (vUv - 0.5) * uRes;
  vec2 q = px * 0.0019;
  q.y -= uScroll * 0.0006;
  float a = fbm(q + vec2(uT * 0.018, 0.0));
  float b = fbm(q * 1.3 + a * 2.6 + vec2(0.0, uT * 0.022));
  vec3 f = film(260.0 + 1250.0 * b);
  float patchy = smoothstep(0.38, 0.72, a);

  float halo = exp(-distance(px, uHalo) / 340.0);
  vec3 night = vec3(0.028, 0.125, 0.14) * (0.5 + 0.8 * a);
  night += (f - 0.3) * (0.055 * patchy + 0.045 * halo) + vec3(0.01, 0.03, 0.032) * halo;
  vec3 day = vec3(0.955, 0.951, 0.947) - (1.0 - f) * (0.01 + 0.07 * patchy * patchy);

  vec3 col = mix(night, day, toneAt(px));
  float rim = distance(px, uFront.xy) - uFront.z + 60.0 * (a - 0.5);
  float edge = exp(-rim * rim / 5200.0) * step(1.0, uFront.z) * abs(uTone.x - uTone.y);
  col = mix(col, film(500.0 + rim * 5.0 + 500.0 * b), edge * 0.85);
  o = vec4(col, 1.0);
}`;

export const COPY = `#version 300 es
precision mediump float;
in vec2 vUv;
out vec4 o;
uniform sampler2D uTex;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  o = vec4(texture(uTex, vUv).rgb + (hash(gl_FragCoord.xy) - 0.5) / 200.0, 1.0);
}`;
