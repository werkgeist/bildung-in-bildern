import { expect, it } from "vitest";
import { createClothDrum, PHYSICS_HZ } from "@/app/ausprobieren/waschmaschine-3d/cloth-physics";
import { createSpinWater, createWashWater, WATER_Y } from "@/app/ausprobieren/waschmaschine-3d/water-model";

it("keeps the water level shallow and reacts only as Rapier cloth hits it", async () => {
  const drum = await createClothDrum("wash");
  try {
    const water = createWashWater(drum.pieces);
    expect(WATER_Y).toBeLessThan(-.5);
    expect(water.impact).toBeNull();
    let contact = false;
    for (let i = 0; i < PHYSICS_HZ; i++) {
      drum.step();
      const submerged = drum.pieces.some(({ positions }) => positions().some((y, j) => j % 3 === 1 && y < WATER_Y));
      water.step();
      if (!submerged && !contact) expect(water.impact).toBeNull();
      if (water.impact) {
        expect(submerged).toBe(true);
        expect(water.impact.strength).toBeGreaterThan(0);
        contact = true;
        break;
      }
    }
    expect(contact).toBe(true);
  } finally {
    drum.dispose();
  }
});

it("moves water through the fixed tub before pumping it out, leaving damp cloth", () => {
  const water = createSpinWater();
  let firstTub = -1, firstDrain = -1;
  for (let i = 0; i < PHYSICS_HZ * 10; i++) {
    water.step();
    const { cloth, tub, drained } = water.state;
    expect(cloth + tub + drained).toBeCloseTo(1, 12);
    if (tub > 0 && firstTub < 0) firstTub = i;
    if (drained > 0 && firstDrain < 0) firstDrain = i;
  }
  expect(firstTub).toBeGreaterThanOrEqual(0);
  expect(firstDrain).toBeGreaterThan(firstTub);
  expect(water.state.cloth).toBeGreaterThan(.2);
  expect(water.state.drained).toBeGreaterThan(.6);
  expect(water.state.tub).toBe(0);
});
