import {
  BackSide,
  CanvasTexture,
  CircleGeometry,
  DoubleSide,
  HalfFloatType,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  LinearFilter,
  LinearMipmapLinearFilter,
  LinearSRGBColorSpace,
  Matrix3,
  Matrix4,
  Mesh,
  MirroredRepeatWrapping,
  NoColorSpace,
  OrthographicCamera,
  PerspectiveCamera,
  PlaneGeometry,
  RepeatWrapping,
  Scene,
  ShaderMaterial,
  TextureLoader,
  TorusGeometry,
  UnsignedByteType,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderer,
  WebGLRenderTarget,
} from 'three';
import * as glsl from './shaders.js';
import { roundedBox } from './shapes.js';

const FOV = 26;
/** Distance de la caméra au plan de la page, et hauteur visible à cette distance. */
export const EYE = 14;
export const TALL = 2 * EYE * Math.tan((FOV * Math.PI) / 360);
/** Anneau : rayon et épaisseur du tore d'origine. */
export const RING = { R: 3.45, r: 0.5 };

const value = (v) => ({ value: v });

/** Le moteur de rendu : la page d'un côté, le verre de l'autre. Renvoie null sans WebGL. */
export function createStage(canvas, { samples, labels }) {
  let renderer;
  try {
    renderer = new WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
  } catch {
    return null;
  }
  renderer.outputColorSpace = LinearSRGBColorSpace;
  renderer.autoClear = false;
  renderer.debug.checkShaderErrors = import.meta.env.DEV; // cette vérification bloque la page
  renderer.setClearColor(0x000000, 0);

  // Les pages gardent des versions réduites (mipmaps) : le verre les lit là où il comprime l'image
  const target = (type, depthBuffer) => {
    const minFilter = type === HalfFloatType ? LinearFilter : LinearMipmapLinearFilter;
    const t = new WebGLRenderTarget(4, 4, { type, depthBuffer, minFilter, magFilter: LinearFilter, generateMipmaps: false });
    t.texture.wrapS = MirroredRepeatWrapping;
    t.texture.wrapT = MirroredRepeatWrapping;
    t.texture.colorSpace = NoColorSpace;
    return t;
  };
  const outside = target(UnsignedByteType, false);
  const inside = target(UnsignedByteType, false);
  const mixed = target(UnsignedByteType, true);
  const back = target(HalfFloatType, true);

  // ---- textures
  const loader = new TextureLoader();
  const image = (url, { repeat = false, straight = false, onLoad, onError } = {}) => {
    const t = loader.load(url, onLoad, undefined, onError);
    t.colorSpace = NoColorSpace;
    t.anisotropy = 8;
    t.minFilter = LinearMipmapLinearFilter;
    if (repeat) t.wrapS = RepeatWrapping;
    if (straight) t.premultiplyAlpha = false;
    return t;
  };

  // ---- caméras et scènes
  const eye = new PerspectiveCamera(FOV, 1, 0.1, 60);
  eye.position.set(0, 0, EYE);
  const flat = new OrthographicCamera(0, 1, 1, 0, -1, 1);
  const pageScene = new Scene();
  const faceScene = new Scene();
  const filmScene = new Scene();
  const glassScene = new Scene();
  const copyScene = new Scene();
  const quad = new PlaneGeometry(2, 2);

  const bands = {
    uSize: value(new Vector2()),
    uC0: value([new Vector3(), new Vector3(), new Vector3()]),
    uC1: value([new Vector3(), new Vector3(), new Vector3()]),
    uEdge: value(new Vector2()),
    uPointer: value(new Vector2()),
    uShade: value(new Vector4()),
    uShade2: value(new Vector2(1, 0)),
  };
  const flatOptions = { depthTest: false, depthWrite: false };
  const wall = new Mesh(quad, new ShaderMaterial({ uniforms: bands, vertexShader: glsl.SCREEN_VERT, fragmentShader: glsl.BANDS_FRAG, ...flatOptions }));
  wall.frustumCulled = false;
  pageScene.add(wall);

  const copyMaterial = new ShaderMaterial({ uniforms: { uMap: value(null), uDither: value(0) }, vertexShader: glsl.SCREEN_VERT, fragmentShader: glsl.COPY_FRAG, ...flatOptions });
  const copyMesh = new Mesh(quad, copyMaterial);
  copyMesh.frustumCulled = false;
  copyScene.add(copyMesh);

  const face = new Mesh(
    new PlaneGeometry(1, 1),
    new ShaderMaterial({
      uniforms: { uMap: value(null), uAlpha: value(1), uCut: value(0) },
      vertexShader: glsl.FLAT_VERT,
      fragmentShader: glsl.PORTRAIT_FRAG,
      transparent: true,
      ...flatOptions,
    }),
  );
  faceScene.add(face);

  const film = new Mesh(
    new CircleGeometry(1, 96),
    new ShaderMaterial({
      uniforms: { uMap: value(inside.texture), uRes: value(new Vector2()), uFront: value(1), uAlpha: value(1), uTime: value(0), uZoom: value(1) },
      vertexShader: glsl.FILM_VERT,
      fragmentShader: glsl.FILM_FRAG,
      transparent: true,
      side: DoubleSide,
      depthWrite: false,
      depthTest: false,
    }),
  );
  film.matrixAutoUpdate = false;
  filmScene.add(film);

  // ---- le verre
  const shared = {
    uPage: value(null),
    uBack: value(back.texture),
    uPV: value(new Matrix4()),
    uRes: value(new Vector2()),
    uFront: value(1),
    uSplit: value(0),
    uSky: value(new Vector3(0.42, 0.55, 1)),
    uGround: value(new Vector3(0.02, 0.04, 0.55)),
  };
  const glassy = (geometry, defines, extra = {}) => {
    const uniforms = { ...shared, uBright: value(1), uGap: value(2.2), uAlpha: value(1), uAbsorb: value(new Vector3(0.2, 0.1, 0.02)), ...extra };
    const front = new ShaderMaterial({ defines: { SAMPLES: samples, ...defines }, uniforms, vertexShader: glsl.GLASS_VERT, fragmentShader: glsl.GLASS_FRAG, transparent: true });
    const rear = new ShaderMaterial({ defines, uniforms, vertexShader: glsl.GLASS_VERT, fragmentShader: glsl.BACK_FRAG, side: BackSide });
    const mesh = new Mesh(geometry, front);
    mesh.frustumCulled = false;
    mesh.visible = false;
    mesh.userData = { front, rear };
    glassScene.add(mesh);
    return { mesh, u: uniforms };
  };

  const torus = new TorusGeometry(RING.R, RING.r, 72, 240);
  const hoop = () => glassy(torus, { RING: RING.r }, { uTube: value(RING.r) });
  const ring = hoop();
  const twin = hoop(); // second anneau, pour le parcours
  const blank = new CanvasTexture(document.createElement('canvas'));
  const box = roundedBox(18);
  const morph = () => ({
    uHalf: value(new Vector3(1, 1, 1)),
    uRound: value(new Vector3(1, 1, 1)),
    uAlt: value(inside.texture),
    uAltOn: value(0),
    uEmbed: value(0),
    uKind: value(0),
    uGlobe: value(0),
    uTime: value(0),
    uShotA: value(blank),
    uShotB: value(blank),
    uShotHalf: value(new Vector2(1, 1)),
    uEarth: value(blank),
    uSpin: value(new Matrix3()),
    uPlace: value(Array.from({ length: 7 }, () => new Vector3())),
    uPlaceOn: value([0, 0, 0, 0, 0, 0, 0]),
  });
  const blob = glassy(box, { BLOB: 1 }, morph());
  const drop = glassy(box, { BLOB: 1 }, morph());

  // ---- les pastilles : une géométrie, 32 exemplaires
  const pillGeometry = new InstancedBufferGeometry();
  const small = roundedBox(8);
  pillGeometry.index = small.index;
  pillGeometry.setAttribute('position', small.attributes.position);
  pillGeometry.setAttribute('normal', small.attributes.normal);
  pillGeometry.instanceCount = labels;
  const per = (name, size) => {
    const a = new InstancedBufferAttribute(new Float32Array(labels * size), size);
    pillGeometry.setAttribute(name, a);
    return a;
  };
  const atlasCanvas = document.createElement('canvas');
  const atlas = new CanvasTexture(atlasCanvas);
  atlas.minFilter = LinearMipmapLinearFilter;
  atlas.anisotropy = 8;
  const pills = {
    ...glassy(pillGeometry, { PILLS: 1 }, { uAtlas: value(atlas), uInkPill: value(new Vector3(0, 0, 0)) }),
    pos: per('aPos', 3),
    turn: per('aTurn', 3),
    half: per('aHalf', 3),
    label: per('aLabel', 4),
    on: per('aOn', 1),
    canvas: atlasCanvas,
    atlas,
  };

  let w = 1;
  let h = 1;

  const swap = (key) => glassScene.children.forEach((m) => (m.material = m.userData[key]));
  const draw = (scene, camera, into, last = false) => {
    if (into) into.texture.generateMipmaps = last;
    renderer.setRenderTarget(into);
    renderer.render(scene, camera);
  };
  const copy = (from, into, dither = 0) => {
    copyMaterial.uniforms.uMap.value = from.texture;
    copyMaterial.uniforms.uDither.value = dither;
    draw(copyScene, flat, into);
  };

  return {
    renderer,
    image,
    blank,
    eye,
    bands,
    shared,
    ring,
    twin,
    blob,
    drop,
    pills,
    face,
    film,
    /** Prépare tous les programmes d'avance : sans cela, la page saccade à la première apparition d'une forme. */
    async warm() {
      const ready = [[pageScene, flat], [faceScene, flat], [filmScene, eye], [copyScene, flat], [glassScene, eye]].map((job) => renderer.compileAsync(...job));
      swap('rear');
      ready.push(renderer.compileAsync(glassScene, eye));
      swap('front');
      await Promise.all(ready);
    },
    upload: (texture) => renderer.initTexture(texture),

    addWord: (word) => pageScene.add(word.mesh),
    removeWord: (word) => pageScene.remove(word.mesh),
    addHole: (mesh) => pageScene.add(mesh),

    resize(width, height, dpr) {
      w = width;
      h = height;
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);
      const pw = Math.floor(w * dpr);
      const ph = Math.floor(h * dpr);
      [outside, inside, mixed, back].forEach((t) => t.setSize(pw, ph));
      shared.uRes.value.set(pw, ph);
      film.material.uniforms.uRes.value.set(pw, ph);
      bands.uSize.value.set(w, h);
      eye.aspect = w / h;
      eye.updateProjectionMatrix();
      flat.right = w;
      flat.top = h;
      flat.updateProjectionMatrix();
    },

    /** Point de l'écran (pixels) vers la scène, à la profondeur z. */
    at(x, y, z, out) {
      const k = (TALL / h) * ((EYE - z) / EYE);
      return out.set((x - w / 2) * k, (h / 2 - y) * k, z);
    },
    /** Longueur en pixels vers la scène, à la profondeur z. */
    len: (px, z = 0) => px * (TALL / h) * ((EYE - z) / EYE),

    /** Dessine la page (bandes et mots déjà placés) dans la texture demandée. */
    page: (name) => draw(pageScene, flat, name === 'inside' ? inside : outside, true),

    /** Compose l'image : page, verre arrière, portrait, film, verre avant. */
    compose({ split }) {
      glassScene.updateMatrixWorld();
      eye.updateMatrixWorld();
      shared.uPV.value.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse);
      swap('rear');
      renderer.setRenderTarget(back);
      renderer.clear();
      draw(glassScene, eye, back);
      swap('front');

      let source = outside;
      shared.uSplit.value = split ? 1 : 0;
      if (split) {
        renderer.setRenderTarget(mixed);
        renderer.clear();
        copy(outside, mixed);
        shared.uPage.value = outside.texture;
        shared.uFront.value = 0;
        draw(glassScene, eye, mixed);
        const f = film.material.uniforms;
        film.visible = f.uAlpha.value > 0.001;
        face.visible = face.material.uniforms.uAlpha.value > 0.001;
        f.uFront.value = 0;
        draw(filmScene, eye, mixed);
        draw(faceScene, flat, mixed);
        f.uFront.value = 1;
        draw(filmScene, eye, mixed, true);
        source = mixed;
      }
      renderer.setRenderTarget(null);
      renderer.clear();
      copy(source, null, 1);
      shared.uPage.value = source.texture;
      shared.uFront.value = 1;
      draw(glassScene, eye, null);
    },

    destroy() {
      [outside, inside, mixed, back].forEach((t) => t.dispose());
      renderer.dispose();
    },
  };
}
