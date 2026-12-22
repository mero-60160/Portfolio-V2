/* Tout est calculé dans les couleurs de l'écran (sRGB), comme en CSS : une couleur donnée ici sort telle quelle. */

export const FLAT_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
}`;

export const SCREEN_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0., 1.);
}`;

/** Fond : les bandes de couleur des sections visibles, avec l'ombre portée du verre. */
export const BANDS_FRAG = /* glsl */ `
varying vec2 vUv;
uniform vec2 uSize;
uniform vec3 uC0[3], uC1[3];
uniform vec2 uEdge;
uniform vec2 uPointer;
uniform vec4 uShade;   // centre (px) et demi-taille (px) de l'ombre
uniform vec2 uShade2;  // rayon, force
void main() {
  vec2 px = vec2(vUv.x, 1. - vUv.y) * uSize;
  vec2 q = (vUv - vec2(.5 + uPointer.x * .03, .56)) * vec2(uSize.x / uSize.y, 1.);
  float k = smoothstep(0., .95, length(q));
  vec3 c = mix(uC0[0], uC1[0], k);
  c = mix(c, mix(uC0[1], uC1[1], k), clamp(px.y - uEdge.x + .5, 0., 1.));
  c = mix(c, mix(uC0[2], uC1[2], k), clamp(px.y - uEdge.y + .5, 0., 1.));
  vec2 b = abs(px - uShade.xy) - uShade.zw + uShade2.x;
  float d = length(max(b, 0.)) + min(max(b.x, b.y), 0.) - uShade2.x;
  float s = 1. - smoothstep(-uShade2.x * .9, uShade2.x * 1.5, d);
  c *= mix(vec3(1.), vec3(.62, .66, .86), s * uShade2.y);
  gl_FragColor = vec4(c, 1.);
}`;

/** Mot : une texture blanche teintée. uCrisp = grossissement, pour garder un bord net quand on zoome. */
export const WORD_FRAG = /* glsl */ `
varying vec2 vUv;
uniform sampler2D uMap;
uniform vec3 uInk;
uniform float uAlpha, uCrisp;
void main() {
  float a = clamp((texture2D(uMap, vUv).a - .5) * uCrisp + .5, 0., 1.);
  gl_FragColor = vec4(uInk, a * uAlpha);
}`;

/** Fond d'une année du parcours, vu dans le trou du zéro précédent. Même dégradé que BANDS_FRAG dans son cadre. */
export const HOLE_FRAG = /* glsl */ `
varying vec2 vUv;
uniform vec3 uC0, uC1;
uniform vec4 uBox;    // trou : centre et rayons (px)
uniform vec4 uFrame;  // cadre de l'année : centre et taille (px)
uniform vec2 uPointer;
void main() {
  vec2 e = vUv * 2. - 1.;
  float d = length(e);
  float a = clamp((1. - d) / max(fwidth(d), 1e-5) + .5, 0., 1.);
  vec2 f = (uBox.xy + e * uBox.zw - uFrame.xy) / uFrame.zw + .5;
  vec2 q = (f - vec2(.5 + uPointer.x * .03, .56)) * vec2(uFrame.z / uFrame.w, 1.);
  gl_FragColor = vec4(mix(uC0, uC1, smoothstep(0., .95, length(q))), a);
}`;

/** Portrait en couleur, toujours tel quel : ni le pointeur ni le verre ne touchent au visage. */
export const PORTRAIT_FRAG = /* glsl */ `
varying vec2 vUv;
uniform sampler2D uMap;
uniform float uAlpha, uCut; // uCut : bas de la section, en fraction de la photo
void main() {
  if (vUv.y < uCut) discard;
  vec4 o = texture2D(uMap, vUv);
  gl_FragColor = vec4(min(o.rgb * 1.05, 1.), o.a * uAlpha);
}`;

export const COPY_FRAG = /* glsl */ `
varying vec2 vUv;
uniform sampler2D uMap;
uniform float uDither;
void main() {
  vec3 c = texture2D(uMap, vUv).rgb;
  // Un bruit d'un demi-ton évite les paliers dans les grands aplats
  float n = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5;
  gl_FragColor = vec4(c + n * uDither / 255., 1.);
}`;

/** Le film tendu dans l'anneau : on y voit la page suivante. */
export const FILM_VERT = /* glsl */ `
varying vec2 vUv;
varying float vZ;
void main() {
  vUv = uv * 2. - 1.;
  vec4 w = modelMatrix * vec4(position, 1.);
  vZ = w.z;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

export const FILM_FRAG = /* glsl */ `
varying vec2 vUv;
varying float vZ;
uniform sampler2D uMap;
uniform vec2 uRes;
uniform float uFront, uAlpha, uTime, uZoom;
void main() {
  if ((vZ > 0.) != (uFront > .5)) discard;
  float r = length(vUv);
  vec2 s = gl_FragCoord.xy / uRes;
  s = (s - .5) / uZoom + .5;
  // Près du bord, le film se courbe et s'irise comme une bulle de savon
  float rim = smoothstep(.72, 1., r);
  s -= vUv / max(r, .001) * rim * rim * .035;
  vec3 c = texture2D(uMap, s).rgb;
  float a = atan(vUv.y, vUv.x);
  vec3 soap = .5 + .5 * cos(vec3(0., 2.1, 4.2) + r * 26. + sin(a * 3. + uTime * .6) * 1.2);
  c = mix(c, c * .8 + soap * .32, rim * .55);
  gl_FragColor = vec4(c, uAlpha);
}`;

const SPIN = /* glsl */ `
mat3 spin(vec3 r) {
  vec3 c = cos(r), s = sin(r);
  return mat3(c.z, s.z, 0., -s.z, c.z, 0., 0., 0., 1.)
       * mat3(c.y, 0., -s.y, 0., 1., 0., s.y, 0., c.y)
       * mat3(1., 0., 0., 0., c.x, s.x, 0., -s.x, c.x);
}`;

/**
 * Sommets du verre. Trois variantes :
 * RING (tore de three.js), PILLS (32 pastilles instanciées) ou, par défaut, l'objet qui se transforme.
 */
export const GLASS_VERT = /* glsl */ `
${SPIN}
#ifdef PILLS
attribute vec3 aPos, aTurn, aHalf;
attribute vec4 aLabel;
attribute float aOn;
varying vec4 vLabel;
varying float vOn;
#endif
#ifdef RING
uniform float uTube;
#else
uniform vec3 uHalf, uRound;
#endif
varying vec3 vN, vW, vHalf;
varying mat3 vInv;
varying vec3 vO;
void main() {
#ifdef RING
  vec3 p = position + normal * (uTube - RING), n = normal;
  vHalf = vec3(1.);
#else
  #ifdef PILLS
  vec3 h = aHalf, r = vec3(min(aHalf.y, aHalf.z));
  r.xy = vec2(aHalf.y);
  vLabel = aLabel;
  vOn = aOn;
  #else
  vec3 h = uHalf, r = min(uRound, uHalf);
  #endif
  vec3 p = position * (h - r) + normal * r;
  vec3 n = normalize(normal / r);
  vHalf = h;
#endif
#ifdef PILLS
  mat3 m = spin(aTurn);
  vec3 w = m * p + aPos;
  vN = m * n;
  vInv = transpose(m);
  vO = aPos;
#else
  mat3 m = mat3(modelMatrix);
  vec3 w = (modelMatrix * vec4(p, 1.)).xyz;
  vN = transpose(inverse(m)) * n;
  vInv = inverse(m);
  vO = modelMatrix[3].xyz;
#endif
  vW = w;
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);
}`;

/** Première passe : normale et distance de la face arrière, pour savoir où la lumière ressort. */
export const BACK_FRAG = /* glsl */ `
varying vec3 vN, vW;
void main() {
  gl_FragColor = vec4(normalize(vN), distance(vW, cameraPosition));
}`;

/**
 * Le verre. Le rayon entre par la face avant, traverse l'objet, ressort par la face arrière et va lire
 * la page derrière lui. On le fait pour plusieurs longueurs d'onde : chacune dévie un peu différemment,
 * ce qui donne les franges de couleur d'un vrai prisme.
 */
export const GLASS_FRAG = /* glsl */ `
${SPIN}
varying vec3 vN, vW, vHalf;
varying mat3 vInv;
varying vec3 vO;
#ifdef PILLS
varying vec4 vLabel;
varying float vOn;
uniform sampler2D uAtlas;
uniform vec3 uInkPill;
#endif
uniform sampler2D uPage, uBack;
uniform mat4 uPV;
uniform vec2 uRes;
uniform float uFront, uSplit, uGap, uAlpha, uBright;
uniform vec3 uAbsorb, uSky, uGround;
#ifdef BLOB
uniform sampler2D uAlt, uShotA, uShotB, uEarth;
uniform float uAltOn, uEmbed, uGlobe, uTime;
uniform int uKind;          // 0 vide, 1 capture d'écran, 2 Terre
uniform vec2 uShotHalf;
uniform mat3 uSpin;
uniform vec3 uPlace[7];
uniform float uPlaceOn[7];
#endif

vec2 proj(vec3 p) { vec4 c = uPV * vec4(p, 1.); return c.xy / c.w * .5 + .5; }

float softbox(vec3 d, vec3 c, vec3 up, vec2 s, float soft) {
  vec3 x = normalize(cross(up, c)), y = cross(c, x);
  float k = dot(d, c);
  if (k <= 0.) return 0.;
  vec2 q = abs(vec2(dot(d, x), dot(d, y)) / k) - s;
  return smoothstep(soft, -soft, max(q.x, q.y));
}

/** Studio photo : un dégradé et quatre panneaux de lumière, c'est ce qui se reflète dans le verre. */
vec3 studio(vec3 d) {
  vec3 c = mix(uGround, uSky, smoothstep(-.6, 1., d.y));
  c += vec3(3.4) * softbox(d, normalize(vec3(-.5, .75, .55)), vec3(0., 1., .1), vec2(.55, .22), .03);
  c += vec3(2.6, 2.45, 2.3) * softbox(d, normalize(vec3(.95, .1, .35)), vec3(0., 1., 0.), vec2(.10, .9), .03);
  c += vec3(1.5, .55, .35) * softbox(d, normalize(vec3(-.9, -.35, .3)), vec3(0., 1., 0.), vec2(.25, .5), .18);
  c += vec3(.2, 1.1, 1.4) * softbox(d, normalize(vec3(.3, -.9, .3)), vec3(0., 0., 1.), vec2(.7, .2), .15);
  return c;
}

/** La page vue au point uv. Plus le verre la comprime, plus on la lit floue : les bords restent propres. */
vec3 see(vec2 uv, float blur) {
  vec3 c = textureLod(uPage, uv, blur).rgb;
#ifdef BLOB
  if (uAltOn > .001) c = mix(c, textureLod(uAlt, uv, blur).rgb, uAltOn);
#endif
  return c;
}

/** Trajet du rayon dans le verre pour un indice donné : point de sortie, puis point lu sur la page. */
vec2 through(vec3 V, vec3 N, float th, float ior, out vec3 a) {
  a = refract(V, N, 1. / ior);
  vec3 pe = vW + a * th * .9;
  vec4 bk = texture2D(uBack, proj(pe));
  vec3 Nb = bk.a > 0. ? normalize(bk.xyz) : -N;
  vec3 o = refract(a, -Nb, ior);
  if (dot(o, o) < .01) o = reflect(a, -Nb);
  return proj(pe + o * (uGap / max(.25, -o.z)));
}

#ifdef BLOB
vec3 earth(vec3 n, vec3 rd) {
  vec3 g = uSpin * n;
  vec2 uv = vec2(atan(g.x, g.z) / 6.2831853 + .5, asin(clamp(g.y, -1., 1.)) / 3.14159265 + .5);
  vec3 c = textureLod(uEarth, uv, 0.).rgb;
  float sun = smoothstep(-.25, .75, dot(n, normalize(vec3(-.55, .55, .75))));
  c = c * (.10 + 1.35 * sun);
  float rim = pow(1. - max(dot(-rd, n), 0.), 2.6);
  c = mix(c, vec3(.35, .62, 1.) * (.35 + sun), rim * .85);
  for (int i = 0; i < 7; i++) {
    float a = distance(g, uPlace[i]);
    float dot_ = smoothstep(.030, .022, a);
    float halo = smoothstep(.012, .0, abs(a - .05 - .10 * fract(uTime * .45))) * (1. - fract(uTime * .45)) * uPlaceOn[i];
    c = mix(c, mix(vec3(1.), vec3(1., .42, .12), uPlaceOn[i]), max(dot_, halo));
  }
  return c;
}
#endif

void main() {
  bool front = vW.z > 0.;
  if (uSplit > .5 && (uFront > .5) != front) discard;

  vec2 s = gl_FragCoord.xy / uRes;
  vec3 N = normalize(vN), V = normalize(vW - cameraPosition);
  float nv = dot(N, V);
  // Bord net sans anti-crénelage matériel : la couverture se déduit de la pente au contour
  float edge = clamp(abs(nv) / max(fwidth(nv), 1e-4) * .5, 0., 1.);
  if (nv > 0.) N = -N;

  float th = clamp(texture2D(uBack, s).a - distance(vW, cameraPosition), 0., 6.);
  float F = .04 + .96 * pow(1. - clamp(abs(nv), 0., 1.), 5.);
  float j = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);

  vec3 ro = vInv * (vW - vO);
#ifdef BLOB
  vec2 dx = dFdx(ro.xy / uShotHalf * .5), dy = dFdy(ro.xy / uShotHalf * .5);
#endif
#ifdef PILLS
  vec2 span = vHalf.xy;
  vec2 dx = dFdx(ro.xy / span * .5) * vLabel.zw, dy = dFdy(ro.xy / span * .5) * vLabel.zw;
#endif

  vec3 a;
  vec2 mid = through(V, N, th, 1.365, a) * uRes;
  vec2 spread = vec2(length(dFdx(mid)), length(dFdy(mid)));
  // Loin du contour, un très grand écart n'est pas une compression mais un saut entre deux chemins de lumière
  spread *= step(spread, vec2(mix(1., .1, smoothstep(.15, .45, abs(nv))) * uRes.x));
  float blur = spread == vec2(0.) ? 3. : clamp(log2(max(max(spread.x, spread.y), 1.)) - .3, 0., 7.);

  vec3 acc = vec3(0.), wt = vec3(0.);
  for (int i = 0; i < SAMPLES; i++) {
    float l = (float(i) + j) / float(SAMPLES);
    float ior = 1.30 + .13 * l;
    vec2 far = through(V, N, th, ior, a);
    vec3 col = vec3(0.);
    bool hit = false;

#ifdef BLOB
    vec3 rd = vInv * a;
    if (uKind == 1) {
      float t = -ro.z / rd.z;
      vec2 q = (ro.xy + rd.xy * t) / uShotHalf;
      if (t > 0. && t < th * 1.6 + .05 && max(abs(q.x), abs(q.y)) < 1.) {
        bool back = rd.z > 0.;
        vec2 uv = q * vec2(back ? -.5 : .5, .5) + .5;
        col = back ? textureGrad(uShotB, uv, dx, dy).rgb : textureGrad(uShotA, uv, dx, dy).rgb;
        hit = true;
      }
    } else if (uKind == 2) {
      float b = dot(ro, rd), c = dot(ro, ro) - uGlobe * uGlobe, h = b * b - c;
      if (h > 0. && uGlobe > .01) {
        vec3 n = normalize(ro + rd * (-b - sqrt(h)));
        col = earth(transpose(vInv) * n, a);
        hit = true;
      }
    }
#endif
#ifdef PILLS
    vec3 rd = vInv * a;
    float t = -ro.z / rd.z;
    vec2 q = (ro.xy + rd.xy * t) / span;
    float ink = 0.;
    if (t > 0. && max(abs(q.x), abs(q.y)) < 1.) ink = textureGrad(uAtlas, vLabel.xy + (q * .5 + .5) * vLabel.zw, dx, dy).a;
#endif

    float see_ = 1.;
#ifdef BLOB
    see_ = hit ? 1. - uEmbed : 1.;
#endif
    if (see_ > .001) {
      vec3 p = see(far, blur) * exp(-th * uAbsorb);
      col = hit ? mix(p, col, 1. - see_) : p;
    }
#ifdef PILLS
    col = mix(col, mix(uInkPill, col, .14), vOn);
    col = mix(col, mix(uInkPill, vec3(1.), vOn), ink);
#endif
    vec3 k = clamp(vec3(1.5 - abs(4. * l - .6), 1.6 - abs(4. * l - 2.), 1.5 - abs(4. * l - 3.4)), 0., 1.);
    acc += col * k;
    wt += k;
  }

  vec3 T = acc / wt;
  vec3 c = mix(T, studio(reflect(V, N)) * uBright, F);
  c += studio(reflect(V, N)) * .05 * uBright;
  vec3 bn = texture2D(uBack, s).xyz;
  if (dot(bn, bn) > .1) c += studio(reflect(refract(V, N, .71), -normalize(bn))) * .07 * uBright;
  gl_FragColor = vec4(c, edge * uAlpha);
}`;
