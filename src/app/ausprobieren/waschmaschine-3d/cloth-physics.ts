import type { Vector } from "@dimforge/rapier3d-compat";
import type { Topic } from "./explanation";

export const PHYSICS_HZ = 120;
export const TURN = 2 * Math.PI;
const WASH_SPEED = 1.63;
const SPIN_SPEED = 3.8;
const PARTICLE_MASS = .02;
const WASH_LOAD = [
  { origin: { x: -.47, y: -.22, z: .20 }, du: { x: .098, y: .036, z: .012 }, dv: { x: .006, y: .023, z: .093 }, columns: 6, rows: 5 },
  { origin: { x: .10, y: -.14, z: .21 }, du: { x: .078, y: -.024, z: -.015 }, dv: { x: -.021, y: .029, z: .111 }, columns: 5, rows: 4 },
  { origin: { x: -.34, y: .16, z: .11 }, du: { x: .105, y: .048, z: -.016 }, dv: { x: -.028, y: -.04, z: .093 }, columns: 7, rows: 6 },
];

export type ClothDrum = Awaited<ReturnType<typeof createClothDrum>>;
type Engine = typeof import("@dimforge/rapier3d-compat").default;

function axleRotation(angle: number) {
  return { x: 0, y: 0, z: Math.sin(angle / 2), w: Math.cos(angle / 2) };
}

let engine: Promise<Engine> | undefined;
export async function loadClothFactory() {
  const rapier = await (engine ??= import("@dimforge/rapier3d-compat").then(async ({ default: rapier }) => {
    await rapier.init();
    return rapier;
  }));
  return (mode: Topic) => instantiateDrum(rapier, mode);
}

export async function createClothDrum(mode: Topic) {
  const create = await loadClothFactory();
  return create(mode);
}

function instantiateDrum(rapier: Engine, mode: Topic) {
  const spin = mode === "spin";
  const speed = spin ? SPIN_SPEED : WASH_SPEED;
  const world = new rapier.World({ x: 0, y: spin ? 0 : -4, z: 0 });
  world.timestep = 1 / PHYSICS_HZ;
  try {
    const drum = world.createRigidBody(rapier.RigidBodyDesc.kinematicPositionBased());
    function box(x: number, y: number, z: number, half: Vector, angle = 0) {
      world.createCollider(rapier.ColliderDesc.cuboid(half.x, half.y, half.z)
        .setTranslation(x, y, z).setRotation(axleRotation(angle)).setFriction(.85), drum);
    }
    // One inward-facing ring, with shared vertices and no holes or overlapping box seams.
    const sides = 32;
    const vertices: number[] = [];
    const triangles: number[] = [];
    for (let i = 0; i < sides; i++) {
      const a = i * TURN / sides;
      const x = .801 * Math.cos(a), y = .801 * Math.sin(a);
      vertices.push(x, y, -.51, x, y, .76);
      const j = 2 * i, next = 2 * ((i + 1) % sides);
      triangles.push(j, j + 1, next, next, j + 1, next + 1);
    }
    world.createCollider(rapier.ColliderDesc.trimesh(new Float32Array(vertices), new Uint32Array(triangles),
      rapier.TriMeshFlags.FIX_INTERNAL_EDGES).setFriction(.85), drum);
    box(0, 0, .761, { x: .96, y: .96, z: .1 });
    box(0, 0, -.505, { x: .96, y: .96, z: .1 });
    for (let i = 0; i < 3; i++) {
      const a = .66 + i * TURN / 3; // Formwerk V2 paddle azimuths, +Z axle
      box(.748 * Math.cos(a), .748 * Math.sin(a), .075, { x: .069, y: .092, z: .428 }, a - Math.PI / 2);
    }
    const bodies = WASH_LOAD.map(({ origin, du, dv, columns, rows }, i) => {
      if (spin) {
        const a = .66 + (i + .5) * TURN / 3;
        const c = Math.cos(a), s = Math.sin(a);
        const half = .05 * (columns - 1);
        origin = { x: .70 * c + half * s, y: .70 * s - half * c, z: .14 };
        du = { x: -.10 * s, y: .10 * c, z: 0 };
        dv = { x: 0, y: 0, z: .46 / (rows - 1) };
      }
      return world.createSoftBody(rapier.SoftBodyDesc.cloth(origin, du, dv, columns, rows)
        .setSoftness(24, .65).setParticleMass(PARTICLE_MASS).setParticleRadius(.035)
        .setLinearDamping(spin ? 2 : .27).setCanSleep(false));
    });
    const pieces = bodies.map((body, i) => ({
      positions: () => body.particlePositions(),
      columns: WASH_LOAD[i].columns,
      rows: WASH_LOAD[i].rows,
    }));
    function solveStep() {
      world.step();
      // Cloth contacts can push a vertex across a thin collision surface in one solver step.
      // An analytic backstop corrects only escapes, not lifting, falling, or cloth folds.
      for (const body of bodies) {
        const p = body.particlePositions();
        for (let j = 0; j < p.length; j += 3) {
          const x = p[j], y = p[j + 1], z = p[j + 2];
          const r = Math.hypot(x, y);
          if (!Number.isFinite(r + z)) throw new Error("Ungültiger Stoffzustand");
          if (r <= .802 && z >= -.405 && z <= .661) continue;
          const scale = r > .802 ? .788 / r : 1;
          const index = j / 3;
          const v = body.particleVelocity(index);
          const outward = scale < 1 ? Math.max(0, (v.x * x + v.y * y) / r) : 0;
          body.setParticlePosition(index, { x: x * scale, y: y * scale, z: Math.max(-.398, Math.min(.654, z)) });
          body.setParticleVelocity(index, { x: v.x - outward * x / (r || 1), y: v.y - outward * y / (r || 1), z: z < -.405 || z > .661 ? 0 : v.z });
        }
      }
    }
    // Build the paused wash preset with gravity before exposing any frame to the learner.
    if (!spin) {
      for (let i = 0; i < .74 * PHYSICS_HZ; i++) solveStep();
    }
    let ticks = 0;
    const angle = () => -ticks * speed / PHYSICS_HZ % TURN;
    return {
      mode, pieces,
      get ticks() { return ticks; },
      get angle() { return angle(); },
      step() {
        ticks++;
        if (spin) {
          // Quasi-steady spin: the solver follows the drum. Outward accelerations approximate
          // fast spin while the visible drum rotates more slowly. No pins, spin-up, or transients.
          for (const body of bodies) {
            const p = body.particlePositions();
            body.resetForces(false);
            for (let j = 0; j < p.length; j += 3) {
              body.addParticleForce(j / 3, { x: .48 * p[j], y: .48 * p[j + 1], z: 0 }, false);
            }
          }
        } else {
          // Rapier derives angular velocity from consecutive quaternions. Wrapping at 2π
          // flips the quaternion sign and caused a large contact impulse at each full turn.
          drum.setNextKinematicRotation(axleRotation(-ticks * speed / PHYSICS_HZ));
        }
        solveStep();
      },
      dispose() { world.free(); },
    };
  } catch (error) {
    world.free();
    throw error;
  }
}
