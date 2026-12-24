import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";

/**
 * 3D asset loader. Files live in public/arcade/v1 (built by scripts/arcade/build-assets.mjs from CC0 packs by
 * Kay Lousberg and Kenney). Everything is fetched once per visit and shared by all games.
 *
 * Models carry no textures: each kit has one small colour atlas loaded as a normal image, which keeps the strict
 * Content-Security-Policy (img-src 'self', connect-src 'self') unchanged.
 */
export const ARCADE_BASE = "/arcade/v1";
export type KitName = "dungeon" | "spooky" | "city" | "space" | "hex" | "kitchen" | "arms" | "race" | "fps" | "plat";
export type CharName = "knight" | "barbarian" | "mage" | "rogue" | "rogue-hooded" | "skeleton-warrior" | "skeleton-minion" | "skeleton-rogue" | "skeleton-mage";

const bufs = new Map<string, Promise<ArrayBuffer>>();
function file(name: string): Promise<ArrayBuffer> {
  let p = bufs.get(name);
  if (!p) {
    p = fetch(`${ARCADE_BASE}/${name}`).then((r) => {
      if (!r.ok) throw new Error(`${name}: ${r.status}`);
      return r.arrayBuffer();
    });
    p.catch(() => bufs.delete(name)); // a dropped connection must not poison later tries
    bufs.set(name, p);
  }
  return p;
}

const parsed = new Map<string, Promise<THREE.Group>>();
function model(name: string): Promise<THREE.Group> {
  let p = parsed.get(name);
  if (!p) {
    p = file(name).then((b) => new GLTFLoader().parseAsync(b, "")).then((g) => g.scene as unknown as THREE.Group);
    p.catch(() => parsed.delete(name));
    parsed.set(name, p);
  }
  return p;
}

const images = new Map<string, Promise<HTMLImageElement>>();
function image(atlas: string): Promise<HTMLImageElement> {
  let p = images.get(atlas);
  if (!p) {
    p = new Promise((ok, bad) => {
      const im = new Image();
      im.onload = () => ok(im);
      im.onerror = () => bad(new Error(`texture ${atlas}`));
      im.src = `${ARCADE_BASE}/tex-${atlas}.webp`;
    });
    p.catch(() => images.delete(atlas));
    images.set(atlas, p);
  }
  return p;
}

// ── animations (compact binary, see the build script) ───────────────────
let animsP: Promise<Map<string, THREE.AnimationClip>> | null = null;
export function parseAnims(buf: ArrayBuffer): Map<string, THREE.AnimationClip> {
  const headLen = new DataView(buf).getUint32(0, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, headLen))) as { n: string; d: number; k: number; t: [string, "q" | "p", number, number][] }[];
  const base = 4 + headLen;
  const out = new Map<string, THREE.AnimationClip>();
  for (const c of head) {
    const all = Float32Array.from({ length: c.k }, (_, i) => (i / (c.k - 1)) * c.d);
    const one = new Float32Array([0]);
    const tracks = c.t.map(([bone, kind, keys, at]) => {
      const node = THREE.PropertyBinding.sanitizeNodeName(bone);
      const times = keys === 1 ? one : all;
      if (kind === "p") return new THREE.VectorKeyframeTrack(`${node}.position`, times as unknown as number[], new Float32Array(buf.slice(base + at, base + at + keys * 12)) as unknown as number[]);
      const q = Float32Array.from(new Int16Array(buf.slice(base + at, base + at + keys * 8)), (v) => v / 32767);
      return new THREE.QuaternionKeyframeTrack(`${node}.quaternion`, times as unknown as number[], q as unknown as number[]);
    });
    out.set(c.n, new THREE.AnimationClip(c.n, c.d, tracks));
  }
  return out;
}
const anims = () => {
  if (!animsP) {
    animsP = file("anims.bin").then(parseAnims);
    animsP.catch(() => (animsP = null));
  }
  return animsP;
};

/** Recolour part of an atlas: [x0,y0,x1,y1] in 0..1, multiplied by / mixed with a colour. */
export interface Tint { box: [number, number, number, number]; color: string; mix?: number }

export interface LoadedAssets {
  kits: Map<KitName, THREE.Group>;
  chars: Map<CharName, THREE.Group>;
  clips: Map<string, THREE.AnimationClip>;
  images: Map<string, HTMLImageElement>;
}

const atlasOf = (c: CharName) => (c.startsWith("skeleton") ? "skeleton" : c.split("-")[0]!);

export async function loadAssets(kits: readonly KitName[], chars: readonly CharName[], onProgress?: (done: number, total: number) => void): Promise<LoadedAssets> {
  const out: LoadedAssets = { kits: new Map(), chars: new Map(), clips: new Map(), images: new Map() };
  const jobs: Promise<unknown>[] = [];
  const texs = new Set<string>();
  for (const k of new Set(kits)) {
    jobs.push(model(`kit-${k}.glb`).then((g) => out.kits.set(k, g)));
    texs.add(k === "arms" ? "skeleton" : k);
  }
  for (const c of new Set(chars)) {
    jobs.push(model(`ch-${c}.glb`).then((g) => out.chars.set(c, g)));
    texs.add(atlasOf(c));
  }
  if (chars.length) jobs.push(anims().then((a) => (out.clips = a)));
  for (const t of texs) jobs.push(image(t).then((im) => out.images.set(t, im)));
  let done = 0;
  for (const j of jobs) void j.then(() => onProgress?.(++done, jobs.length), () => {});
  await Promise.all(jobs);
  return out;
}

/** Creates materials + instances for one stage (materials belong to a renderer, so they are disposed with it). */
export class Library {
  private mats = new Map<string, THREE.Material>();
  private texs = new Map<string, THREE.Texture>();
  private nodes = new Map<string, THREE.Object3D>();
  constructor(readonly assets: LoadedAssets, readonly lite: boolean) {}

  texture(atlas: string, tints: Tint[] = [], key = ""): THREE.Texture | null {
    const id = `${atlas}|${key}`;
    const hit = this.texs.get(id);
    if (hit) return hit;
    const im = this.assets.images.get(atlas);
    if (!im) return null;
    let src: HTMLImageElement | HTMLCanvasElement = im;
    if (tints.length) {
      const cv = document.createElement("canvas");
      cv.width = im.width;
      cv.height = im.height;
      const c = cv.getContext("2d")!;
      c.drawImage(im, 0, 0);
      for (const t of tints) {
        const [x0, y0, x1, y1] = t.box;
        const box = [x0 * cv.width, y0 * cv.height, (x1 - x0) * cv.width, (y1 - y0) * cv.height] as const;
        if (t.mix !== undefined) { c.globalAlpha = t.mix; c.globalCompositeOperation = "source-over"; }
        else c.globalCompositeOperation = "multiply";
        c.fillStyle = t.color;
        c.fillRect(...box);
        c.globalAlpha = 1;
        c.globalCompositeOperation = "source-over";
      }
      src = cv;
    }
    const tex = new THREE.Texture(src);
    tex.flipY = false;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    this.texs.set(id, tex);
    return tex;
  }

  material(atlas: string, tints: Tint[] = [], key = "", extra: { emissive?: number; emissiveIntensity?: number } = {}): THREE.Material {
    const id = `${atlas}|${key}|${extra.emissive ?? ""}`;
    let m = this.mats.get(id);
    if (!m) {
      const map = this.texture(atlas, tints, key);
      m = this.lite
        ? new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide, emissive: extra.emissive ?? 0, emissiveMap: extra.emissive ? map : null, emissiveIntensity: extra.emissiveIntensity ?? 1 })
        : new THREE.MeshStandardMaterial({ map, roughness: 0.82, metalness: 0, side: THREE.DoubleSide, emissive: extra.emissive ?? 0, emissiveMap: extra.emissive ? map : null, emissiveIntensity: extra.emissiveIntensity ?? 1 });
      this.mats.set(id, m);
    }
    return m;
  }

  private source(kit: KitName, name: string): THREE.Object3D {
    const id = `${kit}/${name}`;
    let n = this.nodes.get(id);
    if (!n) {
      const root = this.assets.kits.get(kit);
      // the loader renames duplicates but keeps the original name in userData
      n = root?.children.find((c) => c.userData.name === name) ?? root?.children.find((c) => c.name === THREE.PropertyBinding.sanitizeNodeName(name));
      if (!n) throw new Error(`Model ${id} not found`);
      this.nodes.set(id, n);
    }
    return n;
  }

  /** A copy of a prop. Geometry is shared; `mat` replaces the kit's material. */
  prop(kit: KitName, name: string, opts: { scale?: number; mat?: THREE.Material; shadow?: boolean } = {}): THREE.Object3D {
    const o = this.source(kit, name).clone(true);
    const mat = opts.mat ?? this.material(kit === "arms" ? "skeleton" : kit);
    o.traverse((c) => {
      const m = c as THREE.Mesh;
      if (!m.isMesh) return;
      m.material = mat;
      m.castShadow = opts.shadow ?? true;
      m.receiveShadow = true;
    });
    o.position.set(0, 0, 0);
    if (opts.scale) o.scale.setScalar(opts.scale);
    return o;
  }

  /** Many copies of one prop in a single draw call. */
  instances(kit: KitName, name: string, places: { x: number; y?: number; z: number; ry?: number; s?: number }[], opts: { shadow?: boolean; mat?: THREE.Material } = {}): THREE.Group {
    const g = new THREE.Group();
    if (!places.length) return g;
    const src = this.source(kit, name);
    src.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(src.parent ? src.parent.matrixWorld : new THREE.Matrix4()).invert();
    const mat = opts.mat ?? this.material(kit === "arms" ? "skeleton" : kit);
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    src.traverse((c) => {
      const m = c as THREE.Mesh;
      if (!m.isMesh) return;
      const local = new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld);
      // the holder itself sits at the origin
      const im = new THREE.InstancedMesh(m.geometry, mat, places.length);
      places.forEach((p, i) => {
        q.setFromAxisAngle(up, p.ry ?? 0);
        m4.compose(new THREE.Vector3(p.x, p.y ?? 0, p.z), q, new THREE.Vector3(p.s ?? 1, p.s ?? 1, p.s ?? 1)).multiply(local);
        im.setMatrixAt(i, m4);
      });
      im.castShadow = opts.shadow ?? true;
      im.receiveShadow = true;
      im.computeBoundingSphere();
      g.add(im);
    });
    return g;
  }

  character(name: CharName, tints: Tint[] = [], key = "", hide: readonly string[] = [], glow = 0): THREE.Object3D {
    const src = this.assets.chars.get(name);
    if (!src) throw new Error(`Character ${name} not loaded`);
    const o = cloneSkinned(src);
    const mat = this.material(atlasOf(name), tints, key, glow ? { emissive: 0xffffff, emissiveIntensity: glow } : {});
    const gone = hide.map((h) => THREE.PropertyBinding.sanitizeNodeName(h));
    o.traverse((c) => {
      const m = c as THREE.Mesh;
      if (gone.some((h) => c.name === h || c.name.startsWith(`${h}_`))) c.visible = false;
      if (!m.isMesh) return;
      m.material = mat;
      m.castShadow = true;
      m.receiveShadow = false;
      m.frustumCulled = false;
    });
    return o;
  }

  clip(name: string) {
    return this.assets.clips.get(name) ?? null;
  }

  dispose() {
    for (const m of this.mats.values()) m.dispose();
    for (const t of this.texs.values()) t.dispose();
    this.mats.clear();
    this.texs.clear();
  }
}
