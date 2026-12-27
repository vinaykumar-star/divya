import { Scene } from "@babylonjs/core/scene";
import type { AbstractEngine } from "@babylonjs/core/Engines/abstractEngine";
import { Vector3 as V, Quaternion } from "@babylonjs/core/Maths/math.vector";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color";
import { FreeCamera } from "@babylonjs/core/Cameras/freeCamera";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { MeshBuilder as B } from "@babylonjs/core/Meshes/meshBuilder";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import { ImportMeshAsync } from "@babylonjs/core/Loading/sceneLoader";
import "@babylonjs/loaders/glTF/2.0";
import "@babylonjs/loaders/glTF/glTFFileLoader";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight";
import { PointLight } from "@babylonjs/core/Lights/pointLight";
import { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator";
import "@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent";
import { ParticleSystem } from "@babylonjs/core/Particles/particleSystem";
import {
  type Tile,
  clamp,
  tileX,
  tileY,
  ringAngle,
  cords,
} from "../levels/route";
import { Arjun } from "../animation/pose";
import { Physics, getHavok } from "../physics/havok";
import { rgb, texture, stone, icon } from "./art";
import type { Run } from "../physics/traverse";

type Mat = StandardMaterial;
const up = V.Up(),
  v = (x: number, y: number, z: number) => new V(x, y, z);
export class World {
  scene: Scene;
  cam: FreeCamera;
  hero!: Arjun;
  physics!: Physics;
  mats = new Map<string, Mat>();
  assets = new Map<string, TransformNode>();
  tiles: TransformNode[] = [];
  sun: DirectionalLight;
  hemi: HemisphericLight;
  shadow?: ShadowGenerator;
  lamps: TransformNode[] = [];
  flames: Mesh[] = [];
  light: PointLight;
  waterfalls: V[] = [];
  changes: ((time: number) => void)[] = [];
  time = 0;
  groundShadow!: Mesh;
  orb!: Mesh;
  lastClose = 0;
  puzzleData: number[] = [];
  pendingPour = false;
  rocks = new Set<number>();
  banner!: Mat;
  glow!: Mat;
  stone!: Mat;
  wood!: Mat;
  sky!: Mesh;
  caster!: Mesh;
  vessel!: Mesh;
  constructor(
    public engine: AbstractEngine,
    public s: Run,
    public quality: number,
  ) {
    const c = s.level,
      scene = (this.scene = new Scene(engine));
    this.cam = new FreeCamera("Follow", v(0, 3, -4), scene);
    this.cam.minZ = 0.07;
    this.cam.maxZ = 360;
    this.cam.inputs.clear();
    scene.skipPointerMovePicking = true;
    scene.fogMode = Scene.FOGMODE_EXP2;
    scene.fogColor = rgb(["ffdfaf", "bfd1db", "397282", "edddbb", "df9369"][c]);
    scene.clearColor = Color4.FromColor3(scene.fogColor);
    scene.fogDensity = [0.021, 0.012, 0.034, 0.014, 0.016][c];
    this.sun = new DirectionalLight(
      "Morning",
      v(-0.55, -0.96, 0.54).normalize(),
      scene,
    );
    this.sun.diffuse = rgb(
      ["ffe1a9", "fff1d6", "acdffe", "ffe4ac", "ffb573"][c],
    );
    this.sun.intensity = c === 2 ? 0.58 : 1.35;
    this.sun.position = v(12, 24, -15);
    this.hemi = new HemisphericLight("Sky", up, scene);
    this.hemi.diffuse = rgb(c === 2 ? "79c3fa" : "fff5ee");
    this.hemi.groundColor = rgb(c === 2 ? "26384a" : "9d8380");
    this.hemi.intensity = 0.89;
    this.light = new PointLight("Brass glow", v(0, 2, 8), scene);
    this.light.diffuse = rgb("ff9736");
    this.light.range = 8;
    this.light.intensity = 4;
    if (quality > 0) {
      this.sun.autoUpdateExtends = false;
      this.sun.shadowFrustumSize = 31;
      this.sun.shadowMinZ = 1;
      this.sun.shadowMaxZ = 85;
      this.shadow = new ShadowGenerator(quality === 2 ? 2048 : 1024, this.sun);
      this.shadow.usePoissonSampling = true;
      this.shadow.bias = 0.001;
      this.shadow.normalBias = 0.028;
      this.shadow.setDarkness(0.35);
    }
  }
  mat(hex: string, emit = 0) {
    const key = hex + emit;
    if (this.mats.has(key)) return this.mats.get(key)!;
    const m = new StandardMaterial(key, this.scene);
    m.diffuseColor = rgb(hex);
    m.specularColor = rgb("20170d");
    m.emissiveColor = rgb(hex).scale(emit);
    this.mats.set(key, m);
    return m;
  }
  block(
    parent: TransformNode | null,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    m: Mat | string,
    solid = false,
  ) {
    const ob = B.CreateBox(
      "Stone",
      { width: w, height: h, depth: d },
      this.scene,
    );
    ob.parent = parent;
    ob.position.set(x, y, z);
    ob.material = typeof m === "string" ? this.mat(m) : m;
    ob.receiveShadows = true;
    if (solid) {
      ob.computeWorldMatrix(true);
      this.physics.solid(ob);
    }
    return ob;
  }
  ball(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    m: Mat | string,
    p: TransformNode | null = null,
  ) {
    const ob = B.CreateSphere(
      "Detail",
      { segments: 6, diameterX: w, diameterY: h, diameterZ: d },
      this.scene,
    );
    ob.parent = p;
    ob.position.set(x, y, z);
    ob.material = typeof m === "string" ? this.mat(m) : m;
    return ob;
  }
  model(key: string, x: number, y: number, z: number, scale = 1) {
    const a = this.assets.get(key)!,
      node = new TransformNode(key, this.scene);
    node.position.set(x, y, z);
    node.scaling.setAll(scale);
    const root = a.clone(key, node, false)!;
    root.setEnabled(true);
    for (const m of root.getChildMeshes()) {
      m.receiveShadows = true;
      if (key === "pillar" && this.quality === 2)
        this.shadow?.addShadowCaster(m, false);
    }
    return node;
  }
  async load() {
    const s = this.s,
      c = s.level,
      scene = this.scene;
    const models = [
      "arjun",
      "pillar",
      "vimana",
      "diya",
      "bell",
      ...(c === 0 ? ["banyan"] : []),
    ];
    const [hp] = await Promise.all([
      getHavok(),
      Promise.all(
        models.map(async (key) => {
          const file = await ImportMeshAsync("/models/" + key + ".glb", scene);
          const node = file.meshes[0] as TransformNode;
          if (key === "arjun") {
            this.hero = new Arjun(scene, node);
            for (const m of file.meshes)
              if (m.getTotalVertices()) this.shadow?.addShadowCaster(m, false);
          } else {
            this.assets.set(key, node);
            node.setEnabled(false);
          }
        }),
      ),
    ]);
    this.physics = new Physics(scene, hp);
    this.stone = this.mat("ddd5c3");
    this.stone.diffuseTexture = stone(scene);
    this.wood = this.mat("d4ab82");
    this.wood.diffuseTexture = stone(scene, true);
    this.banner = icon(scene, c);
    this.glow = new StandardMaterial("Aureole", scene);
    this.glow.diffuseTexture = texture(
      scene,
      "Halo",
      128,
      (g) => {
        const f = g.createRadialGradient(64, 64, 0, 64, 64, 64);
        f.addColorStop(0, "#ffefb0");
        f.addColorStop(0.23, "#ff9a2470");
        f.addColorStop(1, "#ff8e1800");
        g.fillStyle = f;
        g.fillRect(0, 0, 128, 128);
      },
      true,
    );
    this.glow.useAlphaFromDiffuseTexture = true;
    this.glow.disableLighting = true;
    this.glow.emissiveColor = Color3.White();
    const shade = this.mat("1f1810");
    shade.diffuseTexture = this.glow.diffuseTexture;
    shade.useAlphaFromDiffuseTexture = true;
    shade.alpha = 0.94;
    shade.emissiveColor = rgb("211509");
    this.groundShadow = B.CreateGround(
      "Footing",
      { width: 1.75, height: 1.2 },
      scene,
    );
    this.groundShadow.material = shade;
    this.vessel = this.ball(0, 0, 0, 0.33, 0.4, 0.33, "c48735");
    this.orb = this.ball(0, 0, 0, 0.15, 0.15, 0.15, this.mat("ffc559", 1));
    this.landscape();
    s.tiles.forEach((t, i) => this.section(t, i));
    this.update(0.016, "menu", 0, 0, "", 0, false);
  }
  lamp(x: number, y: number, z: number, k = 1) {
    const node = this.model("diya", x, y, z, k);
    this.lamps.push(node);
    const gl = B.CreatePlane("Light", { size: 1.75 }, this.scene);
    gl.material = this.glow;
    gl.parent = node;
    gl.position.y = 1.09;
    gl.billboardMode = Mesh.BILLBOARDMODE_ALL;
    this.flames.push(gl);
  }
  gate(x: number, y: number, z: number, tower = true) {
    for (const a of [-1, 1]) {
      this.model("pillar", x + a * 4.55, y, z, 1.38);
      this.model("pillar", x + a * 4.55, y, z + 2, 1.38);
      const coll = this.block(
        null,
        x + a * 4.55,
        y + 2.9,
        z + 1,
        1.24,
        5.8,
        3.4,
        "76654d",
        true,
      );
      coll.isVisible = false;
      this.lamp(x + a * 3.5, y, z - 1.1, 1.35);
      this.flag(x + a * 4.6, y + 7.1, z);
    }
    for (let i = 0; i < 4; i++)
      this.block(
        null,
        x,
        y + 6.15 + i * 0.33,
        z + 1,
        12.8 - 0.7 * i,
        0.36,
        5 - i * 0.32,
        i % 2 ? "b89964" : this.stone,
      );
    if (tower) this.model("vimana", x, y + 7.23, z + 1, 0.94);
    for (let i = -3; i <= 3; i++)
      this.model(
        "bell",
        x + i * 1.05,
        y + 5.18,
        z - 0.44,
        i === 0 ? 1.33 : 0.87,
      );
  }
  flag(x: number, y: number, z: number) {
    this.block(null, x, y + 1.92, z, 0.075, 4, 0.075, "a67733");
    const cloth = this.block(
      null,
      x + 1,
      y + 3.33,
      z,
      2.07,
      0.87,
      0.04,
      this.s.level === 3 ? "245595" : "db4819",
    );
    this.changes.push((t) => {
      cloth.rotation.y = Math.sin(t * 4.4 + z) * 0.28;
      cloth.position.z = -Math.sin(cloth.rotation.y) + z;
      cloth.rotation.z = 0.08 * Math.cos(t * 5 + z);
    });
  }
  landscape() {
    const scene = this.scene,
      c = this.s.level;
    this.sky = B.CreateSphere(
      "Dawn",
      { diameter: 500, segments: 32, sideOrientation: Mesh.BACKSIDE },
      scene,
    );
    const skyMat = this.mat("ffffff", 0.001);
    skyMat.disableLighting = true;
    skyMat.emissiveColor = Color3.White();
    skyMat.emissiveTexture = texture(scene, "Sky", 512, (g) => {
      const gradient = g.createLinearGradient(0, 0, 0, 512);
      gradient.addColorStop(0, "#19334e");
      gradient.addColorStop(
        0.28,
        ["#67999f", "#42698b", "#132d47", "#60869e", "#582f53"][c],
      );
      gradient.addColorStop(0.49, scene.fogColor.toHexString());
      gradient.addColorStop(0.65, "#86786e");
      g.fillStyle = gradient;
      g.fillRect(0, 0, 512, 512);
    });
    this.sky.material = skyMat;
    this.sky.applyFog = false;
    this.sky.infiniteDistance = true;
    const end = this.s.tiles.at(-1)!;
    let seed = c + 47;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const peak = (x: number, z: number, r: number, h: number, base: number) => {
      const mesh = new Mesh("Devagiri", scene),
        d = new VertexData(),
        pos: number[] = [],
        idx: number[] = [],
        norm: number[] = [];
      const lean = rand() - 0.5;
      for (let j = 0; j <= 9; j++)
        for (let i = 0; i < 22; i++) {
          const f = j / 9,
            ang = (i * Math.PI) / 11,
            k = Math.pow(1 - 0.998 * f, 0.72) * r * (0.72 + rand() * 0.52);
          pos.push(
            x + k * Math.cos(ang) + f * lean * r,
            base + h * (f + (0.5 - rand()) * 0.13 * (1 - f)),
            z + k * Math.sin(ang),
          );
          if (j) {
            const b = (j - 1) * 22 + i,
              a = (j - 1) * 22 + ((i + 1) % 22);
            idx.push(b, a, b + 22, b + 22, a, a + 22);
          }
        }
      VertexData.ComputeNormals(pos, idx, norm);
      d.positions = pos;
      d.indices = idx;
      d.normals = norm;
      d.applyToMesh(mesh);
      mesh.material = this.mat(
        c === 2 ? "264457" : c === 0 ? "455c43" : "635c5b",
      );
      mesh.material.backFaceCulling = false;
    };
    for (let a of [-1, 1])
      for (let i = -2; i < end.b / 18 + 4; i++) {
        peak(
          a * (38 + rand() * 17),
          i * 18,
          24 + rand() * 8,
          46 + rand() * 54,
          -43,
        );
        peak(
          a * (20 + rand() * 9),
          i * 18,
          10 + rand() * 5,
          22 + rand() * 26,
          -25,
        );
        if (c === 0)
          for (let j = 0; j <= this.quality; j++)
            this.model(
              "banyan",
              a * (12 + rand() * 6),
              -2.6,
              i * 18 + rand() * 14,
              1.35 + rand() * 0.54,
            );
      }
    for (let i = 0; i < 9; i++)
      peak((i - 4) * 18, end.b + 47, 24, 58 + rand() * 46, -43);
    const river = this.mat(c === 4 ? "614256" : "296575");
    const surface = texture(scene, "Ripples", 512, (g) => {
      g.fillStyle = "#467787";
      g.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 1900; i++) {
        g.fillStyle = "rgba(212,254,255," + rand() * 0.4 + ")";
        g.fillRect(rand() * 512, rand() * 512, rand() * 50, rand() * 3);
      }
    });
    surface.uScale = 11;
    surface.vScale = 34;
    river.diffuseTexture = surface;
    river.specularColor = rgb("b7dfed");
    river.emissiveColor = rgb(c === 2 ? "124553" : "0f3239");
    const water = B.CreateGround(
      "Lake",
      { width: 150, height: end.b + 180 },
      scene,
    );
    water.position.set(0, c === 1 || c === 4 ? -18 : -1.45, end.b / 2);
    water.material = river;
    this.changes.push((t) => {
      surface.vOffset = t * 0.062;
      water.position.y =
        (c === 1 || c === 4 ? -18 : -1.45) + 0.05 * Math.sin(t * 2.8);
    });
    for (let i = 0; i < 5; i++) {
      const dx = (i % 2 ? -1 : 1) * 14,
        z = 23 + i * 45;
      if (c === 1 || c === 2) {
        const wall = this.block(
          null,
          dx,
          3,
          z,
          1,
          44,
          9,
          this.mat("80bfce", 0.26),
        );
        this.waterfalls.push(v(dx, 2, z));
        for (let j = 0; j < 12; j++) {
          const stream = this.block(
            null,
            dx - Math.sign(dx) * (0.61 + rand() * 0.31),
            2,
            z - 4 + rand() * 8,
            0.14,
            8 + rand() * 19,
            0.22,
            this.mat("caf5f3", 0.44),
          );
          this.changes.push(
            (t) => (stream.position.y = 18 - ((j * 3 + t * 13) % 31)),
          );
        }
        this.block(null, dx + Math.sign(dx) * 4.4, 1.8, z, 8, 46, 14, "364758");
        wall.visibility = 0.83;
      }
    }
    if (c === 2)
      for (let z = 0; z < end.b; z += 17)
        this.ball(0, 19 + rand() * 2, z, 51, 15, 24, "203848");
    for (let i = -2; i <= 2; i++)
      this.model(
        "vimana",
        end.x + i * 14,
        end.h - 4,
        end.b + 17 + Math.abs(i) * 5,
        i === 0 ? 2.87 : 1.6 - 0.28 * Math.abs(i),
      );
    const dust = new ParticleSystem("Incense", 80 + this.quality * 120, scene);
    dust.particleTexture = this.glow.diffuseTexture!;
    dust.emitter = this.cam.position;
    dust.minEmitBox = v(-12, -4, -8);
    dust.maxEmitBox = v(12, 6, 17);
    dust.minLifeTime = 2;
    dust.maxLifeTime = 4;
    dust.emitRate = 50 + this.quality * 20;
    dust.minSize = 0.025;
    dust.maxSize = 0.103;
    dust.direction1 = v(-0.4, 0.1, -0.1);
    dust.direction2 = v(0.67, 0.33, 0.1);
    dust.start();
  }
  section(t: Tile, i: number) {
    const { x, h, w, kind: k } = t,
      l = t.b - t.a,
      z = (t.a + t.b) / 2,
      c = this.s.level;
    const node = new TransformNode(k, this.scene);
    node.position.set(x, h, z);
    this.tiles.push(node);
    const wood = ["drift", "break", "bridge", "beam"].includes(k);
    if (k === "rings") {
      for (let ring = 0; ring < 3; ring++) {
        const disk = new TransformNode("Chakra", this.scene);
        disk.parent = node;
        const half = Math.acos(-0.42) / 4,
          r = 4.3 + 3 * ring;
        for (let j = 0; j < 4; j++)
          for (let a = 0; a < 6; a++) {
            const q = (j * Math.PI) / 2 - half + (half * (a + 0.5)) / 3;
            const sector = this.block(
              disk,
              Math.sin(q) * r,
              -0.19,
              Math.cos(q) * r,
              ((r + 1.55) * half) / 3,
              0.38,
              3.05,
              a === 0 || a === 5 ? "d09138" : this.stone,
            );
            sector.rotation.y = q;
          }
        this.changes.push(
          () => (disk.rotation.y = ringAngle(ring, this.s.time)),
        );
      }
      const hub = B.CreateCylinder(
        "Centre",
        { diameter: 5.65, height: 0.5 },
        this.scene,
      );
      hub.parent = node;
      hub.position.y = -0.25;
      hub.material = this.mat("bf9148");
    } else if (t.rise) {
      for (let j = 0; j < 16; j++) {
        const high = (t.rise * (j + 0.5)) / 16;
        this.block(
          node,
          0,
          (high - 0.65) / 2,
          -l / 2 + (l * (j + 0.5)) / 16,
          w,
          high + 0.65,
          l / 16 + 0.02,
          this.stone,
        );
      }
    } else {
      this.block(node, 0, -0.32, 0, w, 0.64, l, wood ? this.wood : this.stone);
      for (let a of [-1, 1])
        this.block(
          node,
          a * (w / 2 - 0.085),
          -0.14,
          0,
          0.15,
          0.31,
          l,
          wood ? "53362a" : "b89c71",
        );
      if (k === "spin")
        this.changes.push((t) => (node.rotation.y = 0.16 * Math.sin(t * 1.7)));
      if (["swing", "spin", "drift"].includes(k))
        this.changes.push(() => (node.position.x = tileX(t, this.s.time)));
    }
    if (!wood && !["rings", "spin", "swing", "hop"].includes(k))
      this.block(node, 0, -13, 0, w * 0.92, 24.76, l * 0.97, "63564d");
    if (t.gap) {
      const prev = this.s.tiles[i - 1];
      this.block(
        this.tiles[i - 1],
        0,
        prev.rise + 0.016,
        (prev.b - prev.a) / 2 - 0.39,
        prev.w,
        0.04,
        0.16,
        this.mat("ffc150", 0.63),
      );
      this.block(
        node,
        0,
        0.016,
        -l / 2 + 0.16,
        w,
        0.045,
        0.18,
        this.mat("e8a44d", 0.4),
      );
    }
    if (k === "slide") {
      this.block(node, 0, 2.23, 0, w + 0.5, 1.46, 1.33, this.wood);
      for (let a of [-1, 1])
        this.block(node, a * w * 0.48, 1, 0, 0.3, 2, 0.92, "50372c");
    }
    if (k === "wall")
      this.block(
        null,
        x - 2.56,
        h + 1.48,
        t.a - 2.8,
        0.63,
        5.34,
        7,
        this.stone,
      );
    if (k === "swing")
      for (const anchor of cords(t)) {
        this.block(null, x, h + 5.93, anchor, 10, 0.38, 0.51, this.wood);
        for (const a of [-1, 1])
          this.block(
            null,
            x + a * 4.5,
            h - 2,
            anchor,
            0.38,
            16,
            0.43,
            this.wood,
          );
        const rope = this.block(null, x, 0, anchor, 0.094, 1, 0.094, "e9b96c");
        this.changes.push((time) => {
          const root = v(x, h + 5.93, anchor);
          const tip =
            this.s.mode === "rope" && this.s.anchor === anchor
              ? v(this.s.x, this.s.y + 2.08, this.s.z)
              : v(x, h + 1.32, anchor - 3.23 + 0.34 * Math.sin(time * 2));
          rope.position.copyFrom(V.Center(root, tip));
          rope.scaling.y = V.Distance(root, tip);
          rope.rotationQuaternion = Quaternion.FromUnitVectorsToRef(
            up,
            root.subtract(tip).normalize(),
            new Quaternion(),
          );
        });
      }
    if (k === "wind")
      for (const a of [-1, 1]) {
        const flag = this.block(
          node,
          a * 1.54,
          1.48,
          0,
          1,
          0.49,
          0.06,
          "ee6728",
        );
        this.block(node, a * 1.54, 0.9, 0, 0.06, 1.8, 0.06, "885632");
        this.changes.push(() => {
          flag.scaling.x = Math.max(0.05, Math.abs(this.s.wind) * 0.69);
          flag.position.x = a * 1.54 + this.s.wind * 0.34;
        });
      }
    if (k === "pendulum") {
      const rock = this.ball(x, h + 0.89, z, 1.53, 1.53, 1.53, "5b4540");
      const shaft = this.block(null, x, h + 3.62, z, 0.13, 5.8, 0.13, "5b4233");
      this.changes.push(() => {
        const dx = 3.6 * Math.sin(this.s.time * 2.25);
        rock.position.x = x + dx;
        rock.position.y = h + 0.89 + 0.055 * dx * dx;
        shaft.position.x = x + dx * 0.5;
        shaft.rotation.z = Math.asin(dx / 5.8);
      });
    }
    if (k === "entry" || k === "hall" || k === "shrine" || k === "final")
      this.gate(x, h, z + (k === "entry" ? 2.7 : 0), k !== "hall");
    if (t.station) {
      const plaque = B.CreatePlane(
        "Inscription",
        { width: 3.3, height: 3.3, sideOrientation: Mesh.DOUBLESIDE },
        this.scene,
      );
      plaque.position.set(x, h + 2.95, z + 4.69);
      plaque.material = this.banner;
      const seal = this.block(node, 0, 2.7, 4.83, 10.3, 5.4, 0.27, this.stone);
      const table = this.block(node, 0, 0.43, 2.16, 4.8, 0.86, 1.69, "775842");
      const items: TransformNode[] = [table];
      if (k === "lamps" || k === "shrine" || k === "final")
        for (let j = 0; j < 7; j++) {
          const lamp = this.model(
            "diya",
            x + (j - 3) * 0.61,
            h + 0.86,
            z + 2.2,
            0.68,
          );
          items.push(lamp);
          if (k === "lamps") {
            for (const mesh of lamp
              .getChildMeshes()
              .filter((m) => m.material?.name === "flame"))
              this.changes.push(
                () =>
                  (mesh.isVisible =
                    this.puzzleData.includes(j) ||
                    this.s.done.includes("lamps")),
              );
          }
        }
      else if (k === "balance") {
        items.push(this.block(node, 0, 1.35, 2.16, 5.4, 0.16, 0.46, "c79049"));
        for (const a of [-1, 1])
          items.push(
            this.block(
              node,
              a * 1.88,
              1.77,
              2.16,
              0.75,
              0.74,
              0.78,
              this.stone,
            ),
          );
      } else if (k === "pour") {
        items.push(this.ball(0, 1.56, 2.16, 0.83, 1.67, 0.83, "1b2832", node));
        items.push(this.ball(0, 0.95, 2.16, 1.88, 0.34, 1.31, "263543", node));
      } else
        for (let j = -1; j <= 1; j++)
          items.push(
            this.ball(1.35 * j, 1.12, 2.16, 1.09, 0.54, 1.09, "cc9147", node),
          );
      const gate = (value: number) => {
        seal.position.y = 2.7 + 6 * value;
        plaque.position.y = h + 2.95 + 6 * value;
        for (const item of items) item.setEnabled(value < 0.9);
      };
      let open = Number(this.s.done.includes(t.station));
      gate(open);
      if (k === "pour") {
        const stream = this.block(
          node,
          0.22,
          1.45,
          1,
          0.062,
          1.35,
          2.53,
          this.mat("92e2ff", 0.44),
        );
        stream.rotation.x = 0.26;
        stream.scaling.y = 0.065;
        this.changes.push(() => {
          stream.isVisible = this.s.done.includes("pour") && open === 0;
        });
      }
      if (k === "final") {
        const heart = this.ball(
          x,
          h + 2.35,
          z + 2.2,
          0.65,
          1.68,
          0.65,
          this.mat("ffc046", 1.25),
        );
        const halo = B.CreatePlane("Restored flame", { size: 6 }, this.scene);
        halo.material = this.glow;
        halo.billboardMode = Mesh.BILLBOARDMODE_ALL;
        halo.position.copyFrom(heart.position);
        this.changes.push((t) => {
          heart.isVisible = halo.isVisible =
            this.s.done.includes("final") || this.puzzleData.length >= 3;
          heart.scaling.y = 0.92 + 0.1 * Math.cos(9 * t);
          heart.rotation.z = 0.08 * Math.cos(7 * t);
          halo.scaling.setAll(0.91 + 0.13 * Math.sin(8 * t));
        });
      }
      this.changes.push(() => {
        if (
          k !== "final" &&
          this.s.done.includes(t.station!) &&
          open < 1 &&
          !(k === "pour" && this.pendingPour)
        ) {
          open = Math.min(1, open + 0.028);
          gate(open);
        }
      });
      for (const a of [-1, 1]) {
        this.model("pillar", x + a * 5, h, z + 4.55, 1.26);
        this.lamp(x + a * 2.94, h, z + 1.42, 1.24);
      }
    }
    if (t.safe)
      for (const a of [-1, 1])
        for (const j of [0.13, 0.79]) {
          const at = t.a + l * j;
          this.lamp(x + a * (w / 2 - 0.44), tileY(t, at), at, 0.91);
        }
    if (k === "final")
      for (let a of [-1, 1])
        for (let j = 0; j < 60; j++) {
          const point = this.ball(
            x + a * (3.85 + (j % 3) * 0.55),
            h + 0.22,
            t.a + Math.floor(j / 3) * 0.72,
            0.14,
            0.43,
            0.14,
            this.mat("ffb432", 1),
          );
          this.changes.push(() =>
            point.setEnabled(
              this.s.done.includes("final") && j < this.lastClose * 18,
            ),
          );
        }
  }
  update(
    dt: number,
    mode: string,
    yaw: number,
    pitch: number,
    ritual: string,
    finish: number,
    focus: boolean,
  ) {
    this.time += dt;
    const t = this.time,
      s = this.s,
      c = s.level;
    this.scene.fogDensity =
      mode === "menu" ? 0.009 : [0.018, 0.012, 0.034, 0.014, 0.016][c];
    this.lastClose = finish;
    this.pendingPour = ritual === "pour";
    for (const action of this.changes) action(t);
    this.hero.animate(
      s,
      dt,
      t,
      ritual,
      s.done.includes("jugs") && !s.done.includes("pour"),
    );
    this.hero.root.setEnabled(mode !== "menu");
    this.vessel.setEnabled(
      s.done.includes("jugs") &&
        (!s.done.includes("pour") || ritual === "pour"),
    );
    this.vessel.position.set(
      s.x + 0.27,
      s.y + (ritual === "pour" ? 1.86 : 1.12),
      s.z + 0.42,
    );
    this.vessel.rotation.x = ritual === "pour" ? 1.39 : 0;
    this.orb.setEnabled(!!s.station);
    this.orb.position.set(
      s.t.x,
      s.t.h + 2.08 + 0.12 * Math.sin(t * 3),
      s.t.a + 10.63,
    );
    this.groundShadow.position.set(s.x, s.y + 0.026, s.z);
    this.groundShadow.setEnabled(s.ground && !s.t.rise);
    if (mode !== "menu")
      for (let j = 0; j < this.tiles.length; j++) {
        const piece = this.tiles[j],
          q = s.tiles[j];
        if (q.kind === "break") {
          const since =
            s.time - (s.broken.get(j) ?? Infinity) - (s.hard ? 1.68 : 2.5);
          piece.position.y = q.h - 4.905 * clamp(since, 0, 3) ** 2;
          piece.rotation.z = clamp(since, 0, 2) * 0.48;
          if (since > 0 && !this.rocks.has(j)) {
            this.rocks.add(j);
            for (let i = 0; i < 6; i++) {
              const stone = this.block(
                null,
                q.x - 1.5 + Math.random() * 3,
                q.h - 0.5,
                q.a + Math.random() * 6,
                0.32,
                0.3,
                0.34,
                "685346",
              );
              this.physics
                .solid(stone, 3)
                .body.setLinearVelocity(
                  v(Math.random() * 5 - 2.5, 1 + Math.random(), 1),
                );
              setTimeout(() => {
                if (!stone.isDisposed()) stone.dispose();
              }, 2800);
            }
          }
        }
      }
    let eye: V, look: V;
    if (mode === "menu") {
      const e = s.tiles.at(-1)!;
      eye = v(e.x - 15 + Math.sin(t * 0.13) * 2.3, e.h + 14.6, e.b - 19);
      look = v(e.x - 12, e.h + 11.8, e.b + 15);
      this.cam.fov = 1.04;
    } else if (mode === "end" || mode === "victory") {
      const q = s.tiles.at(-1)!,
        f = clamp(finish / 8, 0, 1);
      eye = v(q.x + 4 + f * 23, q.h + 2.7 + f * 19, q.a + 4 - f * 14);
      look = v(q.x, q.h + 1.9 + f * 10, q.a + 10 + f * 20);
      this.sun.intensity = 1.35 + f * 0.69;
      this.scene.fogColor = Color3.Lerp(rgb("df9369"), rgb("ffdfa3"), f);
    } else {
      const centre = v(s.x, s.y + 1.26, s.z);
      const forward = v(Math.sin(yaw), 0, Math.cos(yaw));
      const dist = focus ? 2.55 : 4.13 + s.pace * 0.12;
      eye = centre.subtract(forward.scale(Math.cos(pitch) * dist));
      eye.y += Math.sin(pitch) * dist - 0.09 * s.impact;
      eye = this.physics.sweep(centre, eye);
      look = centre.add(forward.scale(1.46));
      look.y += s.ground ? 0 : -0.49;
      this.cam.fov +=
        ((focus ? 0.84 : 1.13 + 0.15 * Math.max(0, (s.pace - 3.5) / 3)) -
          this.cam.fov) *
        (1 - Math.exp(-dt * 5));
      if (focus) this.cam.fov = 0.84;
    }
    const smooth = dt > 0.12 || mode === "menu" ? 1 : 1 - Math.exp(-dt * 15);
    this.cam.position.copyFrom(V.Lerp(this.cam.position, eye, smooth));
    this.cam.setTarget(look);
    this.sun.position.copyFrom(look.subtract(this.sun.direction.scale(33)));
    const near = this.lamps.reduce((best, q) =>
      V.DistanceSquared(q.position, look) <
      V.DistanceSquared(best.position, look)
        ? q
        : best,
    );
    this.light.position.copyFrom(near.position).y += 1.32;
    this.light.intensity = 3.2 + Math.sin(t * 11) * 0.46;
    this.flames.forEach((f, j) =>
      f.scaling.setAll(0.83 + 0.14 * Math.sin(t * 8 + j)),
    );
  }
  dispose() {
    this.scene.dispose();
  }
}
