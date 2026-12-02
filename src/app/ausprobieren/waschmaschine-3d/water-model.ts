import { PHYSICS_HZ, type ClothDrum } from "./cloth-physics";

export const WATER_Y = -.553;
const RIPPLE_TICKS = Math.round(.55 * PHYSICS_HZ);

type Impact = { x: number; z: number; age: number; strength: number };

export function createWashWater(pieces: ClothDrum["pieces"]) {
  const previous = pieces.map(({ positions }) => positions().filter((_, j) => j % 3 === 1));
  let impact: Impact | null = null;
  return {
    get impact() { return impact; },
    step() {
      if (impact) {
        impact.age++;
        if (impact.age >= RIPPLE_TICKS) impact = null;
      }
      let strongest: { x: number; z: number; speed: number } | null = null;
      pieces.forEach(({ positions }, i) => {
        const p = positions(), heights = previous[i];
        for (let j = 0; j < heights.length; j++) {
          const y = p[j * 3 + 1];
          const speed = (heights[j] - y) * PHYSICS_HZ;
          if (y <= WATER_Y && heights[j] > WATER_Y && speed > .65 && speed > (strongest?.speed ?? 0)) {
            strongest = { x: p[j * 3], z: p[j * 3 + 2], speed };
          }
          heights[j] = y;
        }
      });
      if (strongest && (!impact || impact.age > RIPPLE_TICKS / 2)) {
        const { x, z, speed } = strongest;
        impact = { x, z, age: 0, strength: Math.min(1, speed / 2.4) };
      }
    },
  };
}

export function createSpinWater() {
  // Normalized teaching quantities, not calibrated moisture or flow rates.
  const state = { cloth: 1, tub: 0, drained: 0, released: 0, pumped: 0 };
  let ticks = 0;
  return {
    state,
    step() {
      ticks++;
      state.pumped = ticks > .95 * PHYSICS_HZ ? Math.min(state.tub, .28 / PHYSICS_HZ) : 0;
      state.released = ticks > .35 * PHYSICS_HZ ? Math.min(Math.max(0, state.cloth - .28), .30 / PHYSICS_HZ) : 0;
      state.cloth -= state.released;
      state.tub = state.tub - state.pumped + state.released;
      state.drained += state.pumped;
    },
  };
}
