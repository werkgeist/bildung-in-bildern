import { expect, it } from "vitest";
import { createClothDrum, PHYSICS_HZ } from "@/app/ausprobieren/waschmaschine-3d/cloth-physics";

function sample(positions: Float32Array) {
  const count = positions.length / 3;
  let y = 0, radial = 0, maxRadial = 0, minZ = Infinity, maxZ = -Infinity;
  for (let i = 0; i < positions.length; i += 3) {
    const r = Math.hypot(positions[i], positions[i + 1]);
    y += positions[i + 1] / count;
    radial += r / count;
    maxRadial = Math.max(maxRadial, r);
    minZ = Math.min(minZ, positions[i + 2]);
    maxZ = Math.max(maxZ, positions[i + 2]);
  }
  const diagonal = Math.hypot(positions.at(-3)! - positions[0], positions.at(-2)! - positions[1], positions.at(-1)! - positions[2]);
  return { y, radial, maxRadial, minZ, maxZ, diagonal };
}

it("starts the wash with the cloth load already sagging into the bottom of the drum", async () => {
  const drum = await createClothDrum("wash");
  try {
    expect(drum.ticks).toBe(0);
    expect(drum.angle).toBeCloseTo(0);
    const centers = drum.pieces.map(({ positions }) => sample(positions()).y);
    expect(centers.every((y) => y < -.32), JSON.stringify(centers)).toBe(true);
    const diagonals = drum.pieces.map(({ positions }) => sample(positions()).diagonal);
    expect(Math.max(...diagonals) - Math.min(...diagonals)).toBeGreaterThan(.07);
  } finally {
    drum.dispose();
  }
});

it("lifts and releases three unpinned Rapier cloths independently during a sustained wash", async () => {
  const drum = await createClothDrum("wash");
  try {
    expect(drum.pieces).toHaveLength(3);
    const previous = drum.pieces.map(({ positions }) => positions());
    const start = previous.map(sample);
    const traces = start.map(() => [] as number[]);
    const fallTimes = start.map(() => -1);
    const history = start.map(() => ({ min: Infinity, lift: -Infinity, deformation: 0, largestJump: 0 }));
    for (let step = 1; step <= PHYSICS_HZ * 28; step++) {
      drum.step();
      drum.pieces.forEach(({ positions }, i) => {
        const p = positions();
        const s = sample(p);
        if (!(s.maxRadial < .823 && s.minZ > -.429 && s.maxZ < .693)) {
          throw new Error(`Stoff ${i}, Schritt ${step}: ${JSON.stringify(s)}`);
        }
        const h = history[i];
        const last = previous[i];
        for (let j = 0; j < p.length; j += 3) {
          h.largestJump = Math.max(h.largestJump, Math.hypot(p[j] - last[j], p[j + 1] - last[j + 1], p[j + 2] - last[j + 2]));
        }
        previous[i] = p;
        h.min = Math.min(h.min, s.y);
        if (h.min < -.43) h.lift = Math.max(h.lift, s.y);
        h.deformation = Math.max(h.deformation, Math.abs(s.diagonal - start[i].diagonal));
        if (step % 12 === 0) {
          const trace = traces[i];
          // From a lifted position, a large downward travel follows while no wall can support this sheet.
          if (step > PHYSICS_HZ && trace.at(-4)! > -.18 && s.y < trace.at(-4)! - .23 && s.radial < .67 && fallTimes[i] < 0) fallTimes[i] = step;
          trace.push(s.y);
        }
      });
    }
    expect(history.every((h) => h.min < -.48 && h.lift > -.03 && h.deformation > .065), JSON.stringify(history)).toBe(true);
    expect(fallTimes.every((step) => step > 0) && new Set(fallTimes).size >= 2, JSON.stringify(fallTimes)).toBe(true);
    expect(history.every((h) => h.largestJump < .19), JSON.stringify(history)).toBe(true);
  } finally {
    drum.dispose();
  }
}, 30_000);

it("uses a faster rotating frame in which three live cloths stay against the wall during spin", async () => {
  const wash = await createClothDrum("wash");
  const spin = await createClothDrum("spin");
  try {
    const start = spin.pieces.map(({ positions }) => positions());
    for (let step = 1; step <= PHYSICS_HZ * 5; step++) {
      spin.step();
      if (step <= PHYSICS_HZ / 2) wash.step();
      if (step === PHYSICS_HZ / 2) expect(Math.abs(spin.angle)).toBeGreaterThan(2 * Math.abs(wash.angle));
      if (step > PHYSICS_HZ / 2) {
        spin.pieces.forEach(({ positions }, i) => {
          const s = sample(positions());
          expect(s.radial, `Stoff ${i}, Schritt ${step}`).toBeGreaterThan(.67);
          expect(s.maxRadial).toBeLessThan(.823);
          expect(s.minZ).toBeGreaterThan(-.429);
          expect(s.maxZ).toBeLessThan(.693);
        });
      }
    }
    spin.pieces.forEach(({ positions }, i) => expect(positions()).not.toEqual(start[i]));
  } finally {
    wash.dispose();
    spin.dispose();
  }
}, 15_000);
