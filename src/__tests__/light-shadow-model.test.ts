import { describe, expect, it } from "vitest";
import {
  cupHeight, cupRadius, lampPose, onTable, onWall, positions, scale, screen, shadow, wallZ,
  type Setup, type Side,
} from "@/app/ausprobieren/licht-und-schatten/model";

function bounds(setup: Setup) {
  const vertices = shadow(setup).flat();
  const xs = vertices.map((p) => p.x);
  const ys = vertices.map((p) => p.y);
  return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
}

describe("Punktlicht an der Birne", () => {
  it.each<Side>(["left", "right"])("projects away from %s with decreasing length for a higher light", (side) => {
    const low: Setup = { surface: "table", side, height: "low" };
    const high: Setup = { ...low, height: "high" };
    const { cup, light } = positions(low);
    const raised = positions(high);
    expect(raised.light).toEqual({ ...light, y: expect.any(Number) });
    expect(raised.light.y).toBeGreaterThan(light.y);
    expect(raised.cup).toEqual(cup);
    const sign = side === "left" ? 1 : -1;
    const length = (setup: Setup) => {
      const extents = bounds(setup);
      const { light } = positions(setup);
      const hit = onTable(light, { ...cup, x: sign * cupRadius, y: cupHeight });
      expect(hit.y).toBeCloseTo(0);
      expect(hit.x * light.x).toBeLessThan(0);
      const tip = side === "left" ? extents.right : extents.left;
      const length = sign * (tip - screen(cup).x);
      // Similar triangles, from the opposite lip to the edge of the shadow.
      const extra = (Math.abs(light.x) + cupRadius) * cupHeight / (light.y - cupHeight);
      expect(length).toBeCloseTo(scale * (cupRadius + extra));
      expect(tip).toBeCloseTo(screen(hit).x);
      return length;
    };
    expect(length(low)).toBeGreaterThan(length(high));
  });

  it("only flips the light's x coordinate when changing sides", () => {
    const a = positions({ surface: "table", side: "left", height: "low" });
    const b = positions({ surface: "table", side: "right", height: "low" });
    expect(b).toEqual({ ...a, light: { ...a.light, x: -a.light.x } });
  });

  it("keeps the lamp upright, aimed at the wall and fixed while the cup moves", () => {
    const far: Setup = { surface: "wall", distance: "far" };
    const pose = lampPose(far);
    expect(lampPose({ surface: "wall", distance: "near" })).toEqual(pose);
    expect(pose.bulb).toEqual(screen(positions(far).light));
    expect(pose.base.y).toBeGreaterThan(pose.start.y);
    expect(pose.start.y).toBeGreaterThan(pose.elbow.y);
    expect(pose.elbow.y).toBeGreaterThan(pose.end.y);
    expect(pose.end.y).toBeGreaterThan(pose.bulb.y);
    expect(pose.degrees).toBeLessThan(0);
  });

  it("moves only the cup along a ray, enlarging the wall silhouette in both dimensions", () => {
    const near: Setup = { surface: "wall", distance: "near" };
    const far: Setup = { surface: "wall", distance: "far" };
    const { light, cup } = positions(near);
    const distant = positions(far);
    expect(distant.light).toEqual(light);
    expect(distant.cup.z).toBeLessThan(cup.z);
    const centre = onWall(light, { ...cup, y: light.y });
    expect(centre.z).toBeCloseTo(wallZ);
    expect(centre.x).toBeCloseTo(onWall(light, { ...distant.cup, y: light.y }).x);
    const large = bounds(near), small = bounds(far);
    expect(large.right - large.left).toBeGreaterThan(small.right - small.left);
    expect(large.top).toBeLessThan(small.top);
    for (const setup of [near, far]) {
      const { cup } = positions(setup);
      expect(cup.z - cupRadius).toBeGreaterThan(wallZ);
      expect(cup.z + cupRadius).toBeLessThan(light.z);
      const rim = { ...cup, y: cupHeight, z: cup.z + cupRadius };
      const magnification = (light.z - wallZ) / (light.z - rim.z);
      const tip = onWall(light, rim);
      expect(tip.y).toBeCloseTo(light.y + magnification * (cupHeight - light.y));
      expect(bounds(setup).top).toBeCloseTo(screen(tip).y);
      const seam = screen({ x: 0, y: 0, z: wallZ }).y;
      expect(shadow(setup)[0].filter((p) => p.y === seam)).toHaveLength(2);
      const wallEdge = shadow(setup)[0].filter((p) => p.y <= seam);
      expect(Math.min(...wallEdge.map((p) => p.x))).toBeGreaterThan(screen(cup).x + scale * cupRadius);
    }
  });

  it("keeps every shadow inside the frame and above the table edge", () => {
    const setups: Setup[] = [{ surface: "wall", distance: "near" }, { surface: "wall", distance: "far" }];
    for (const side of ["left", "right"] as const) {
      setups.push({ surface: "table", side, height: "low" }, { surface: "table", side, height: "high" });
    }
    for (const setup of setups) {
      const b = bounds(setup);
      expect(b.left).toBeGreaterThan(0);
      expect(b.right).toBeLessThan(1366);
      expect(b.top).toBeGreaterThan(0);
      expect(b.bottom).toBeLessThan(798);
    }
  });
});
