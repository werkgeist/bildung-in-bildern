import {
  BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, ConeGeometry, CylinderGeometry,
  DoubleSide, Group, Line, LineBasicMaterial, LineLoop, Mesh, MeshBasicMaterial, MeshStandardMaterial,
  PlaneGeometry, Quaternion, SphereGeometry, TubeGeometry, Vector3,
} from "three";
import { PHYSICS_HZ, TURN, type ClothDrum } from "./cloth-physics";
import { WATER_Y, type createSpinWater, type createWashWater } from "./water-model";

const COLORS = [0xe76b56, 0xf3b332, 0x40b797];
const HEMS = [0x843d35, 0xaa711c, 0x1d665b];

export function createFabricLayer(parent: Group, pieces: ClothDrum["pieces"]) {
  const layer = new Group();
  parent.add(layer);
  const meshes = pieces.map(({ columns, rows }, index) => {
    const geometry = new BufferGeometry();
    const points = new Float32Array(columns * rows * 3);
    const colors = new Float32Array(points.length);
    const indices = [];
    for (let i = 0; i < columns; i++) {
      for (let j = 0; j < rows; j++) {
        const a = i * rows + j; // Rapier's cloth stores (i, j) at i * nv + j.
        if (i + 1 < columns && j + 1 < rows) indices.push(a, a + rows, a + 1, a + 1, a + rows, a + rows + 1);
        const stripe = index === 0 && (j === 1 || j === rows - 2);
        const color = new Color(COLORS[index]).multiplyScalar(stripe ? .64 : .93 + .07 * Math.cos(i * 2 + j));
        color.toArray(colors, a * 3);
      }
    }
    geometry.setAttribute("position", new BufferAttribute(points, 3));
    geometry.setAttribute("color", new BufferAttribute(colors, 3));
    geometry.setIndex(indices);
    const mesh = new Mesh(geometry, new MeshStandardMaterial({ vertexColors: true, side: DoubleSide, roughness: .92, envMapIntensity: .35 }));
    mesh.frustumCulled = false;
    layer.add(mesh);

    const perimeter: number[] = [];
    for (let i = 0; i < columns; i++) perimeter.push(i * rows);
    for (let j = 1; j < rows; j++) perimeter.push((columns - 1) * rows + j);
    for (let i = columns - 2; i >= 0; i--) perimeter.push(i * rows + rows - 1);
    for (let j = rows - 2; j > 0; j--) perimeter.push(j);
    const edgeGeometry = new BufferGeometry();
    const edgePoints = new Float32Array(perimeter.length * 3);
    edgeGeometry.setAttribute("position", new BufferAttribute(edgePoints, 3));
    const edge = new LineLoop(edgeGeometry, new LineBasicMaterial({ color: HEMS[index] }));
    edge.frustumCulled = false;
    layer.add(edge);
    return { mesh, points, edge, edgePoints, perimeter };
  });
  return {
    draw(drum: ClothDrum) {
      layer.rotation.z = drum.mode === "spin" ? drum.angle : 0;
      meshes.forEach(({ mesh, points, edge, edgePoints, perimeter }, i) => {
        points.set(drum.pieces[i].positions());
        mesh.geometry.attributes.position.needsUpdate = true;
        mesh.geometry.computeVertexNormals();
        perimeter.forEach((v, j) => edgePoints.set(points.subarray(v * 3, v * 3 + 3), j * 3));
        edge.geometry.attributes.position.needsUpdate = true;
      });
    },
  };
}

const WATER_X = Math.sqrt(.796 ** 2 - WATER_Y ** 2);
const FRONT = .657;
const BACK = -.397;

export function createWashVisual(parent: Group) {
  const group = new Group();
  parent.add(group);
  const surface = new Mesh(new PlaneGeometry(WATER_X * 2, FRONT - BACK), new MeshBasicMaterial({
    color: 0x54cce9, side: DoubleSide, transparent: true, opacity: .43, depthWrite: false, toneMapped: false,
  }));
  surface.rotation.x = -Math.PI / 2;
  surface.position.set(0, WATER_Y, (FRONT + BACK) / 2);
  group.add(surface);

  // Shallow chord across the drum, with the curved front profile of the visible pool.
  const vertices = [0, WATER_Y, FRONT], indices = [];
  const arc = Math.acos(-WATER_Y / .796);
  for (let i = 0; i <= 24; i++) {
    const a = (2 * i / 24 - 1) * arc;
    vertices.push(.796 * Math.sin(a), -.796 * Math.cos(a), FRONT);
    if (i) indices.push(0, i, i + 1);
  }
  const frontGeometry = new BufferGeometry();
  frontGeometry.setAttribute("position", new BufferAttribute(new Float32Array(vertices), 3));
  frontGeometry.setIndex(indices);
  group.add(new Mesh(frontGeometry, new MeshBasicMaterial({ color: 0x1381a8, side: DoubleSide,
    transparent: true, opacity: .36, depthWrite: false, toneMapped: false })));
  const highlight = new Line(new BufferGeometry().setFromPoints([
    new Vector3(-WATER_X, WATER_Y, FRONT + .002), new Vector3(WATER_X, WATER_Y, FRONT + .002),
  ]), new LineBasicMaterial({ color: 0xaaf4f7, transparent: true, opacity: .9, depthWrite: false, toneMapped: false }));
  highlight.renderOrder = 2;
  group.add(highlight);

  const rings = [0, 1].map(() => {
    const p = new Float32Array(32 * 3);
    const g = new BufferGeometry().setAttribute("position", new BufferAttribute(p, 3));
    const ring = new LineLoop(g, new LineBasicMaterial({ color: 0xd7fcff, transparent: true, depthWrite: false, toneMapped: false }));
    ring.frustumCulled = false;
    ring.renderOrder = 3;
    group.add(ring);
    return { ring, p };
  });
  const splashes = Array.from({ length: 5 }, () => {
    const drop = new Mesh(new SphereGeometry(.018, 8, 6), new MeshBasicMaterial({ color: 0x9be8f9, toneMapped: false }));
    group.add(drop);
    return drop;
  });
  return {
    group,
    draw(impact: ReturnType<typeof createWashWater>["impact"]) {
      const age = impact ? impact.age / PHYSICS_HZ : Infinity;
      rings.forEach(({ p, ring }, i) => {
        const progress = age - i * .12;
        ring.visible = impact !== null && progress >= 0;
        if (!impact || !ring.visible) return;
        const r = .035 + progress * .66;
        for (let j = 0; j < 32; j++) {
          const a = j * TURN / 32;
          p[j * 3] = Math.max(-WATER_X, Math.min(WATER_X, impact.x + r * Math.cos(a)));
          p[j * 3 + 1] = WATER_Y + .008;
          p[j * 3 + 2] = Math.max(BACK, Math.min(FRONT, impact.z + r * Math.sin(a)));
        }
        ring.geometry.attributes.position.needsUpdate = true;
        ring.material.opacity = (.9 - age * 1.5) * impact.strength;
      });
      splashes.forEach((drop, i) => {
        drop.visible = !!impact && age < .30;
        if (!impact || !drop.visible) return;
        const a = i * TURN / splashes.length;
        const p = age / .30;
        drop.position.set(impact.x + Math.cos(a) * age * .44,
          WATER_Y + .025 + (.1 + .12 * impact.strength) * 4 * p * (1 - p),
          Math.min(FRONT, impact.z + Math.sin(a) * age * .44));
        drop.scale.setScalar(1 - p * .55);
      });
    },
  };
}

function point(r: number, a: number, z: number) {
  return new Vector3(r * Math.cos(a), r * Math.sin(a), z);
}

export function createSpinVisual(parent: Group) {
  const group = new Group();
  parent.add(group);
  const flow = new MeshBasicMaterial({ color: 0x167dac, toneMapped: false, depthTest: false });
  const outline = new MeshBasicMaterial({ color: 0xcdf9fe, toneMapped: false, depthTest: false });
  const dropletInk = new MeshBasicMaterial({ color: 0x93f1ff, toneMapped: false, depthTest: false });
  const up = new Vector3(0, 1, 0);
  const rotation = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), Math.PI / 2);
  // Schematic path drawn on the visible cut surface. It does not rotate with the steel drum.
  const inletAngle = -2.13;
  const nearRow = .64825;
  const pipe = new CatmullRomCurve3([
    point(.98, inletAngle, nearRow), point(1.015, -1.88, nearRow), point(1.015, -1.61, nearRow),
    point(1.015, -1.31, .644), new Vector3(.40, -1.011, .635), new Vector3(.76, -1.053, .622),
    new Vector3(1.03, -1.134, .60), new Vector3(1.30, -1.16, .60), new Vector3(1.52, -1.10, .60),
  ]);
  const shroud = new Mesh(new TubeGeometry(pipe, 32, .030, 8), outline);
  const channel = new Mesh(new TubeGeometry(pipe, 32, .019, 8), flow);
  shroud.renderOrder = 4;
  channel.renderOrder = 5;
  group.add(shroud, channel);
  const arrow = new Mesh(new ConeGeometry(.064, .14, 14), flow);
  arrow.position.copy(pipe.getPoint(1));
  arrow.quaternion.setFromUnitVectors(up, pipe.getTangent(1).normalize());
  arrow.renderOrder = 6;
  group.add(arrow);
  const pump = new Mesh(new CylinderGeometry(.093, .093, .038, 18), outline);
  pump.quaternion.copy(rotation);
  pump.position.copy(pipe.getPoint(.69));
  pump.renderOrder = 6;
  group.add(pump);
  const pumpCenter = new Mesh(new CylinderGeometry(.067, .067, .04, 18), flow);
  pumpCenter.position.copy(pump.position);
  pumpCenter.quaternion.copy(rotation);
  pumpCenter.renderOrder = 7;
  group.add(pumpCenter);
  const pumpMark = new Mesh(new ConeGeometry(.031, .057, 3), outline);
  pumpMark.rotation.z = -Math.PI / 2;
  pumpMark.position.copy(pump.position).add(new Vector3(0, 0, .027));
  pumpMark.renderOrder = 8;
  group.add(pumpMark);

  function drops(count: number, radius: number) {
    return Array.from({ length: count }, () => {
      const d = new Mesh(new SphereGeometry(radius, 8, 6), dropletInk);
      d.renderOrder = 8;
      group.add(d);
      return d;
    });
  }
  const crossing = drops(3, .021);
  const crossingShaft = new Mesh(new CylinderGeometry(.009, .009, 1, 8), flow);
  const crossingHead = new Mesh(new ConeGeometry(.034, .065, 12), flow);
  crossingShaft.renderOrder = crossingHead.renderOrder = 7;
  group.add(crossingShaft, crossingHead);
  const outgoing = drops(5, .020);
  const tubWater = new Mesh(new SphereGeometry(.06, 10, 8), flow);
  tubWater.position.copy(pipe.getPoint(.38));
  tubWater.renderOrder = 6;
  group.add(tubWater);

  return {
    group,
    draw(drum: ClothDrum, water: ReturnType<typeof createSpinWater>["state"]) {
      const time = drum.ticks / PHYSICS_HZ;
      // Closest wet textile in the exposed sector; choose the nearest hole in the front row.
      const pitch = TURN / 64;
      const offset = .34 * pitch;
      const drumAngle = drum.angle;
      const cos = Math.cos(drumAngle), sin = Math.sin(drumAngle);
      let wetAngle = inletAngle;
      let distance = .30;
      let sourceRadius = 0;
      for (const piece of drum.pieces) {
        const p = piece.positions();
        for (let j = 0; j < p.length; j += 3) {
          const x = p[j] * cos - p[j + 1] * sin;
          const y = p[j] * sin + p[j + 1] * cos;
          const a = Math.atan2(y, x);
          const dist = Math.abs(a - inletAngle);
          if (dist >= distance || p[j + 2] < .39) continue;
          wetAngle = a;
          sourceRadius = Math.hypot(x, y);
          distance = dist;
        }
      }
      // Draw only a short emission so the steel-to-tub jump is readable as a separate transfer.
      const active = water.released > 0 && sourceRadius > 0;
      const hole = drumAngle + offset + Math.round((wetAngle - drumAngle - offset) / pitch) * pitch;
      const source = Math.max(.69, sourceRadius - .015);
      crossingShaft.visible = crossingHead.visible = active;
      if (active) {
        const direction = point(1, hole, 0);
        crossingShaft.quaternion.setFromUnitVectors(up, direction);
        crossingShaft.scale.y = .94 - source;
        crossingShaft.position.copy(point((.94 + source) / 2, hole, nearRow));
        crossingHead.quaternion.copy(crossingShaft.quaternion);
        crossingHead.position.copy(point(.953, hole, nearRow));
      }
      crossing.forEach((d, i) => {
        d.visible = active;
        const progress = (time * 2.4 + i / crossing.length) % 1;
        d.position.copy(point(source + progress * (.93 - source), hole, nearRow));
      });
      outgoing.forEach((d, i) => {
        const progress = (time * 1.1 + i / outgoing.length) % 1;
        d.visible = water.pumped > 0 || (progress < .57 && water.tub > 0);
        d.position.copy(pipe.getPoint(progress));
      });
      tubWater.visible = water.tub > .002;
      tubWater.scale.set(1 + 3 * water.tub, .40 + 1.8 * water.tub, .86);
    },
  };
}
