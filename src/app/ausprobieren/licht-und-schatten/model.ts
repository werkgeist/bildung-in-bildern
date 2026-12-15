export type Side = "left" | "right";
export type Height = "low" | "high";
export type Distance = "near" | "far";
export type Setup =
  | { surface: "table"; side: Side; height: Height }
  | { surface: "wall"; distance: Distance };

type Point = { x: number; y: number; z: number };
type Pixel = { x: number; y: number };

// y is height, positive z points towards the viewer. One fixed orthographic camera.
export const wallZ = -4.92;
export const cupHeight = 1.16;
export const cupRadius = 0.6;
export const scale = 125;
export const elevation = 0.4;
const vertical = Math.sqrt(1 - elevation ** 2);

export function screen({ x, y, z }: Point): Pixel {
  return { x: 683 + scale * x, y: 625 + scale * (elevation * z - vertical * y) };
}

export function positions(setup: Setup) {
  if (setup.surface === "table") {
    return {
      light: {
        x: setup.side === "left" ? -2.36 : 2.36,
        y: setup.height === "low" ? 2.27 : 3.27,
        z: -1.56,
      },
      cup: { x: 0, y: 0, z: 0 },
      handleAngle: -0.58,
    };
  }
  const light = { x: -2.8, y: 0.78, z: -0.53 };
  const z = setup.distance === "near" ? -2.32 : -2.87;
  // Slide along one ray on the table. The centre of the wall projection stays fixed.
  const cup = { x: light.x + 0.95 * (light.z - z), y: 0, z };
  return { light, cup, handleAngle: 0.15 };
}

// Coordinates for the left-hand fixture. The right-hand view mirrors it as a unit.
export function lampPose(setup: Setup) {
  const { light } = positions(setup);
  const wall = setup.surface === "wall";
  const bulb = screen({ ...light, x: -Math.abs(light.x) });
  const base = wall ? { x: 166, y: 726 } : { x: 254, y: 525 };
  const start = { x: base.x, y: base.y - 44 };
  const elbow = wall ? { x: 67, y: 598 }
    : setup.height === "high" ? { x: 196, y: 266 } : { x: 84, y: 322 };
  const angle = wall ? -18 * Math.PI / 180 : Math.atan2(625 - bulb.y, 683 - bulb.x);
  const end = { x: bulb.x - 132 * Math.cos(angle), y: bulb.y - 132 * Math.sin(angle) };
  return { base, start, elbow, end, bulb, degrees: angle * 180 / Math.PI };
}

function ray(light: Point, point: Point, factor: number): Point {
  return {
    x: light.x + factor * (point.x - light.x),
    y: light.y + factor * (point.y - light.y),
    z: light.z + factor * (point.z - light.z),
  };
}

export function onTable(light: Point, point: Point) {
  return ray(light, point, light.y / (light.y - point.y));
}

export function onWall(light: Point, point: Point) {
  return ray(light, point, (light.z - wallZ) / (light.z - point.z));
}

// A convex piece projects to the convex hull of its projected vertices.
function hull(points: Pixel[]) {
  const sorted = points.sort((a, b) => a.x - b.x || a.y - b.y);
  function chain(vertices: Pixel[]) {
    const result: Pixel[] = [];
    for (const p of vertices) {
      while (result.length > 1) {
        const a = result[result.length - 2], b = result[result.length - 1];
        if ((b.x - a.x) * (p.y - a.y) > (b.y - a.y) * (p.x - a.x)) break;
        result.pop();
      }
      result.push(p);
    }
    result.pop();
    return result;
  }
  return [...chain(sorted), ...chain(sorted.reverse())];
}

function ring(count: number, at: (angle: number) => Point) {
  return Array.from({ length: count }, (_, i) => at((i * 2 * Math.PI) / count));
}

function cupParts({ cup, handleAngle }: ReturnType<typeof positions>) {
  const body = [[0.45, 0], [0.55, 0.16], [cupRadius, cupHeight]].flatMap(([r, y]) =>
    ring(96, (a) => ({ x: cup.x + r * Math.cos(a), y, z: cup.z + r * Math.sin(a) })),
  );
  // Convex slices around a curved handle preserve the hole in its shadow.
  const c = Math.cos(handleAngle), s = Math.sin(handleAngle);
  const sections = Array.from({ length: 33 }, (_, i) => {
    const a = Math.PI * (i / 32 - 0.5);
    return ring(16, (b) => {
      const r = 0.54 + (0.56 + 0.088 * Math.cos(b)) * Math.cos(a);
      const depth = 0.088 * Math.sin(b);
      return {
        x: cup.x + r * c - depth * s,
        y: 0.61 + (0.31 + 0.088 * Math.cos(b)) * Math.sin(a),
        z: cup.z + r * s + depth * c,
      };
    });
  });
  return [body, ...sections.slice(1).map((section, i) => [...sections[i], ...section])];
}

function wallContour(light: Point, part: Point[]) {
  const contour = hull(part.map((point) => onWall(light, point)));
  // Rays below the wall meet the tabletop first. Insert each crossing exactly
  // at the seam so no straight segment cuts across the two receiving planes.
  return contour.flatMap((p, index) => {
    const q = contour[(index + 1) % contour.length];
    const hit = { ...p, z: wallZ };
    const points = [p.y < 0 ? onTable(light, hit) : hit];
    if (p.y * q.y < 0) {
      points.push({ x: p.x + (q.x - p.x) * p.y / (p.y - q.y), y: 0, z: wallZ });
    }
    return points;
  });
}

export function shadow(setup: Setup) {
  const scene = positions(setup);
  return cupParts(scene).map((part) => {
    if (setup.surface === "wall") return wallContour(scene.light, part).map(screen);
    return hull(part.map((point) => screen(onTable(scene.light, point))));
  });
}
