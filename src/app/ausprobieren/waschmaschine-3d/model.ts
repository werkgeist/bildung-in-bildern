import type { Object3D } from "three";

export type View = "outside" | "inside";

export function bindWasher(root: Object3D) {
  function variant(name: string) {
    const body = root.children.find((child) => child.name === name);
    const drum = body?.children.find((child) => child.name === `Drum${name}`);
    if (!body || !drum) throw new Error(`Fehlende Modellgruppe: ${name}`);
    return { body, drum, rest: drum.quaternion.clone() };
  }
  const outside = variant("Exterior");
  const inside = variant("Cutaway");
  // The cutaway uses simulated fabric; keep the closed exterior's original appearance.
  inside.drum.traverse((node) => {
    if (node.userData.name?.startsWith("Laundry /")) node.visible = false;
  });

  return {
    cutaway: inside.body,
    axleOrigin: inside.drum.position.clone(),
    show(view: View, angle: number) {
      outside.body.visible = view === "outside";
      inside.body.visible = view === "inside";
      for (const { drum, rest } of [outside, inside]) {
        drum.quaternion.copy(rest);
        drum.rotateZ(angle);
      }
    },
  };
}
