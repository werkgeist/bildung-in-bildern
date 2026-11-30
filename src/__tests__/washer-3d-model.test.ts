import { readFileSync } from "node:fs";
import { Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { expect, it } from "vitest";
import { bindWasher } from "@/app/ausprobieren/waschmaschine-3d/model";

it("turns both V2 drums around local +Z without moving the fixed tub, even across a view change", async () => {
  const file = readFileSync("public/waschmaschine-3d-assets/washer.glb");
  const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(file).buffer, "");
  const outside = scene.getObjectByName("Exterior")!;
  const inside = scene.getObjectByName("Cutaway")!;
  const outerDrum = outside.getObjectByName("DrumExterior")!;
  const innerDrum = inside.getObjectByName("DrumCutaway")!;
  const tub = inside.children.find((node) => node.userData.name?.startsWith("Fixed tub / thick-walled"))!;
  scene.updateMatrixWorld(true);
  const fixed = tub.matrixWorld.clone();
  const machine = bindWasher(scene);
  machine.show("outside", 0);
  expect([outside.visible, inside.visible]).toEqual([true, false]);
  machine.show("inside", Math.PI / 2);
  scene.updateMatrixWorld(true);
  expect([outside.visible, inside.visible]).toEqual([false, true]);
  for (const drum of [innerDrum, outerDrum]) {
    const axis = new Vector3(1, 0, 0).applyQuaternion(drum.quaternion);
    expect(axis.x).toBeCloseTo(0);
    expect(axis.y).toBeCloseTo(1);
    expect(axis.z).toBeCloseTo(0);
  }
  expect(tub.matrixWorld.equals(fixed)).toBe(true);
});
