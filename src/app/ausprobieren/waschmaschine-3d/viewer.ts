import {
  ACESFilmicToneMapping, CanvasTexture, DirectionalLight, Group, HemisphereLight, Line, Mesh,
  MeshBasicMaterial, Object3D, OrthographicCamera, PerspectiveCamera, PlaneGeometry,
  PMREMGenerator, Scene, WebGLRenderer,
} from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { bindWasher, type View } from "./model";
import { loadClothFactory } from "./cloth-physics";
import { createFabricLayer, createSpinVisual, createWashVisual } from "./effects";
import { createSpinWater, createWashWater } from "./water-model";
import type { Topic } from "./explanation";

const ASSETS = "/waschmaschine-3d-assets";
export type WasherAsset = "washer.glb" | "schnitt.png" | "aussen.png";
export type WasherAssets = Readonly<Record<WasherAsset, string>>;
export const LOCAL_ASSETS: WasherAssets = {
  "washer.glb": `${ASSETS}/washer.glb`, "schnitt.png": `${ASSETS}/schnitt.png`, "aussen.png": `${ASSETS}/aussen.png`,
};
export type Viewer = Awaited<ReturnType<typeof createViewer>>;

function disposeMeshes(root: Object3D) {
  root.traverse((object) => {
    if (!(object instanceof Mesh || object instanceof Line)) return;
    object.geometry.dispose();
    for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
      material.dispose();
    }
  });
}

function contactShadow() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Schatten konnte nicht erstellt werden.");
  const gradient = ctx.createRadialGradient(64, 64, 22, 64, 64, 63);
  gradient.addColorStop(0, "rgba(53,32,23,.60)");
  gradient.addColorStop(.55, "rgba(53,32,23,.31)");
  gradient.addColorStop(1, "rgba(53,32,23,0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  const map = new CanvasTexture(canvas);
  const shadow = new Mesh(new PlaneGeometry(4.3, 3.25), new MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(.13, -.01, -.09);
  return { shadow, map };
}

export async function createViewer(canvas: HTMLCanvasElement, signal: AbortSignal, assets = LOCAL_ASSETS) {
  const context = canvas.getContext("webgl2", { alpha: true, antialias: true });
  if (!context) throw new Error("WebGL 2 ist nicht verfügbar.");
  const [response, createDrum] = await Promise.all([fetch(assets["washer.glb"], { signal }), loadClothFactory()]);
  if (!response.ok) throw new Error("Das 3D-Modell konnte nicht geladen werden.");
  const { scene: model } = await new GLTFLoader().parseAsync(await response.arrayBuffer(), "");
  let renderer: WebGLRenderer | undefined;
  function createRun(mode: Topic) {
    const drum = createDrum(mode);
    return mode === "wash"
      ? { mode, drum, water: createWashWater(drum.pieces) }
      : { mode, drum, water: createSpinWater() };
  }
  let run: ReturnType<typeof createRun> | undefined;
  try {
    signal.throwIfAborted();
    const machine = bindWasher(model);
    let active = run = createRun("wash");
    const chamber = new Group();
    chamber.position.copy(machine.axleOrigin);
    machine.cutaway.add(chamber);
    const cloth = createFabricLayer(chamber, active.drum.pieces);
    const wash = createWashVisual(chamber);
    const spin = createSpinVisual(chamber);
    const render = renderer = new WebGLRenderer({ canvas, context, alpha: true, antialias: true });
    render.toneMapping = ACESFilmicToneMapping;
    render.toneMappingExposure = .88;
    render.transmissionResolutionScale = .5;

    const scene = new Scene();
    const pmrem = new PMREMGenerator(render);
    const room = new RoomEnvironment();
    const studio = pmrem.fromScene(room, .04);
    room.dispose();
    pmrem.dispose();
    scene.environment = studio.texture;
    scene.environmentIntensity = .73;
    scene.add(model, new HemisphereLight(0xfff3e5, 0x786457, .44));
    const key = new DirectionalLight(0xffead6, 1.45);
    key.position.set(-3.7, 7.4, 4.9);
    const fill = new DirectionalLight(0xe1efff, .57);
    fill.position.set(4.1, 4.1, 3.5);
    const { shadow, map } = contactShadow();
    scene.add(key, fill, shadow);

    const outside = new PerspectiveCamera(29, 1, .1, 40);
    outside.position.set(4.28, 4.10, 7.81);
    outside.lookAt(0, 1.56, 0);
    const halfSize = 2.00;
    const inside = new OrthographicCamera(-halfSize, halfSize, halfSize, -halfSize, .1, 40);
    inside.position.set(2.05, 3.44, 8.4);
    inside.lookAt(0, 1.57, 0);

    let width = 0;
    let height = 0;
    return {
      step(count: number) {
        for (let i = 0; i < count; i++) {
          active.drum.step();
          active.water.step();
        }
      },
      replace(mode: Topic) {
        const next = createRun(mode);
        active.drum.dispose();
        active = next;
      },
      draw(view: View) {
        const w = canvas.clientWidth;
        const h = canvas.clientHeight;
        if (!w || !h) return;
        if (w !== width || h !== height) {
          width = w;
          height = h;
          render.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
          render.setSize(w, h, false);
          const ratio = w / h;
          outside.aspect = ratio;
          outside.fov = ratio >= 1 ? 29 : 2 * Math.atan(Math.tan(29 * Math.PI / 360) / ratio) * 180 / Math.PI;
          outside.updateProjectionMatrix();
          inside.left = -halfSize * Math.max(1, ratio);
          inside.right = -inside.left;
          inside.top = halfSize * Math.max(1, 1 / ratio);
          inside.bottom = -inside.top;
          inside.updateProjectionMatrix();
        }
        const { drum } = active;
        if (view === "inside") {
          cloth.draw(drum);
          wash.group.visible = active.mode === "wash";
          spin.group.visible = active.mode === "spin";
          if (active.mode === "wash") wash.draw(active.water.impact);
          else spin.draw(drum, active.water.state);
          canvas.dataset.physicsTick = String(drum.ticks);
          canvas.dataset.water = active.mode === "wash" ? active.water.impact ? "impact" : "pool"
            : active.water.state.pumped > 0 ? "drain" : active.water.state.tub > 0 ? "tub" : "damp";
        }
        machine.show(view, drum.angle);
        render.render(scene, view === "inside" ? inside : outside);
      },
      dispose() {
        active.drum.dispose();
        disposeMeshes(model);
        disposeMeshes(shadow);
        map.dispose();
        studio.dispose();
        render.dispose();
      },
    };
  } catch (error) {
    run?.drum.dispose();
    disposeMeshes(model);
    renderer?.dispose();
    throw error;
  }
}
