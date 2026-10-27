import { describe, expect, it } from "vitest";
import { initialWasher, transition, isLocked, type Washer, type Stage } from "@/lib/experiments/washing-machine-model";

function prepared(): Washer {
  let s = initialWasher();
  for (const type of ["door", "load", "detergent", "door", "start"] as const) s = transition(s, { type });
  return s;
}
function until(s: Washer, target: Stage): Washer {
  for (let i = 0; i < 2000 && s.stage !== target; i++) s = transition(s, { type: "tick", seconds: 0.1 });
  expect(s.stage).toBe(target);
  return s;
}

describe("Waschmaschine: Wasserwege", () => {
  it("führt Wasch- und frisches Spülwasser bilanziert durch den Behälter und wartet vor dem Schleudern", () => {
    let s = prepared();
    s = transition(s, { type: "tick", seconds: 0.1 });
    expect(s.lastFlow.inlet).toBeGreaterThan(0);
    expect(s.tray).toBe(false);
    s = until(s, "wash");
    expect(s.water).toBeCloseTo(0.25);
    expect(s.retained).toBeCloseTo(0.16);
    const firstSupply = s.supplied;
    s = until(s, "drain-wash");
    s = transition(s, { type: "tick", seconds: 0.1 });
    expect(s.lastFlow.drain).toBeGreaterThan(0);
    s = until(s, "fill-rinse");
    expect(s.water).toBeCloseTo(0);
    expect(s.drained).toBeCloseTo(0.25);
    s = until(s, "rinse");
    expect(s.supplied).toBeGreaterThan(firstSupply);
    s = until(s, "ready-spin");
    expect(s.water).toBeCloseTo(0);
    expect(s.status).toBe("paused");
    expect(s.section).toBe(0);
    expect(s.supplied).toBeCloseTo(s.drained + s.water + s.retained);
    expect(transition(s, { type: "tick", seconds: 0.1 })).toEqual(s);
    expect(isLocked(s)).toBe(true);
  });
});

describe("Waschmaschine: Schleudern", () => {
  it("befördert Wasser aus derselben Wäsche in den Behälter, dann über die Pumpe nach draußen; Restfeuchte bleibt", () => {
    let s = until(prepared(), "ready-spin");
    s = transition(s, { type: "start" });
    expect(s.stage).toBe("spin");
    s = transition(s, { type: "tick", seconds: 0.1 });
    expect(s.lastFlow.extracted).toBeGreaterThan(0);
    expect(s.water).toBeGreaterThan(0);
    expect(s.lastFlow.drain).toBe(0);
    expect(s.retained).toBeLessThan(0.16);
    expect(s.supplied).toBeCloseTo(s.drained + s.water + s.retained);
    s = until(s, "drain-spin");
    expect(s.water).toBeCloseTo(0.1);
    s = transition(s, { type: "tick", seconds: 0.1 });
    expect(s.lastFlow.drain).toBeGreaterThan(0);
    s = until(s, "finished");
    expect(s.water).toBeCloseTo(0);
    expect(s.retained).toBeCloseTo(0.06);
    expect(isLocked(s)).toBe(false);
    expect(s.status).toBe("paused");
    expect(s.supplied).toBeCloseTo(s.drained + s.retained);
    expect(transition(s, { type: "door" }).doorOpen).toBe(true);
  });
});

describe("Waschmaschine: Betrachten und Zeitsteuerung", () => {
  it("wechselt nur den Erklärabschnitt oder die Perspektive, ohne die Maschine umzubauen", () => {
    const s = transition(prepared(), { type: "tick", seconds: 0.1 });
    const section = transition(s, { type: "section", section: 2 });
    expect(section).toEqual({ ...s, section: 2 });
    expect(transition(section, { type: "view", view: "inside" })).toEqual({ ...section, view: "inside" });
  });
  it("lädt ausdrücklich benannte Beispiele ohne Autostart und setzt ausdrücklich zurück", () => {
    let s = transition(initialWasher(), { type: "section", section: 2 });
    s = transition(s, { type: "preset", preset: "spin" });
    expect(s.stage).toBe("ready-spin");
    expect(s.section).toBe(2);
    expect(s.retained).toBe(0.16);
    expect(s.supplied).toBeCloseTo(s.drained + s.retained);
    expect(s.status).toBe("paused");
    s = transition(s, { type: "preset", preset: "wash" });
    expect(s.stage).toBe("preparation");
    expect(s.loaded && s.tray && !s.doorOpen).toBe(true);
    expect(s.status).toBe("ready");
    expect(transition(s, { type: "reset" })).toEqual({ ...initialWasher(), section: 2 });
  });
  it("respektiert Einzelbildmodus, hält Transportspuren fest und lässt Pause nie die Tür öffnen", () => {
    let s = transition(prepared(), { type: "motion", reduced: true });
    expect(s.status).toBe("paused");
    expect(transition(s, { type: "tick", seconds: 0.1 })).toEqual(s);
    s = transition(s, { type: "step" });
    expect(s.water).toBeGreaterThan(0);
    expect(s.lastFlow.inlet).toBeGreaterThan(0);
    expect(s.status).toBe("paused");
    expect(transition(s, { type: "view", view: "inside" }).lastFlow).toEqual(s.lastFlow);
    expect(transition(s, { type: "door" }).doorOpen).toBe(false);
    s = transition(s, { type: "motion", reduced: false });
    expect(s.lastFlow.inlet).toBe(0);
    s = transition(s, { type: "resume" });
    expect(s.status).toBe("running");
    s = transition(s, { type: "manual", enabled: true });
    expect(s.status).toBe("paused");
    expect(transition(s, { type: "tick", seconds: 0.1 })).toEqual(s);
    expect(transition(s, { type: "step" }).water).toBeGreaterThan(s.water);
  });
  it("startet im Einzelschrittmodus ohne laufende Modelluhr", () => {
    let s = transition(initialWasher(), { type: "manual", enabled: true });
    s = transition(s, { type: "preset", preset: "wash" });
    s = transition(s, { type: "start" });
    expect(s.stage).toBe("fill");
    expect(s.status).toBe("paused");
    s = transition(s, { type: "preset", preset: "spin" });
    s = transition(s, { type: "start" });
    expect(s.stage).toBe("spin");
    expect(s.status).toBe("paused");
  });
  it("ignoriert ungültige Zeitschritte, stoppt bei Zeitsprüngen und ist unabhängig von der Bildrate", () => {
    const s = prepared();
    for (const seconds of [NaN, Infinity, -1, 0]) expect(transition(s, { type: "tick", seconds })).toEqual(s);
    const suspended = transition(s, { type: "tick", seconds: 120 });
    expect(suspended.status).toBe("paused");
    expect(suspended.water).toBe(0);
    let fine = s;
    let coarse = s;
    for (let i = 0; i < 120; i++) fine = transition(fine, { type: "tick", seconds: 1 / 60 });
    for (let i = 0; i < 20; i++) coarse = transition(coarse, { type: "tick", seconds: 0.1 });
    expect(fine.water).toBeCloseTo(coarse.water);
    expect(fine.retained).toBeCloseTo(coarse.retained);
    expect(transition(transition(s, { type: "pause" }), { type: "tick", seconds: 0.1 }).water).toBe(0);
  });
});

describe("Waschmaschine: Vorbereitung", () => {
  it("erklärt fehlende Voraussetzungen und lädt nur durch die offene Tür", () => {
    let s = initialWasher();
    s = transition(s, { type: "start" });
    expect(s.stage).toBe("preparation");
    expect(s.notice).toMatch(/Wäsche/);
    s = transition(s, { type: "load" });
    expect(s.loaded).toBe(false);
    expect(s.notice).toMatch(/Tür öffnen/);
    s = transition(s, { type: "door" });
    s = transition(s, { type: "load" });
    expect(s.loaded).toBe(true);
    expect(s.lastFlow.load).toBe(true);
    s = transition(s, { type: "start" });
    expect(s.notice).toMatch(/Waschmittel/);
    s = transition(s, { type: "detergent" });
    expect(s.tray).toBe(true);
    expect(s.lastFlow.detergent).toBe(true);
    s = transition(s, { type: "start" });
    expect(s.notice).toMatch(/Tür schließen/);
    s = transition(s, { type: "door" });
    s = transition(s, { type: "start" });
    expect(s.stage).toBe("fill");
    expect(isLocked(s)).toBe(true);
    s = transition(s, { type: "pause" });
    s = transition(s, { type: "door" });
    expect(s.doorOpen).toBe(false);
    expect(s.notice).toMatch(/verriegelt/);
  });
});
