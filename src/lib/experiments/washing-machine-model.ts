export type Stage = "preparation" | "fill" | "wash" | "drain-wash" | "fill-rinse" | "rinse" | "drain-rinse" | "ready-spin" | "spin" | "drain-spin" | "finished";
export type Section = 0 | 1 | 2;
export type Flow = { inlet: number; drain: number; extracted: number; load: boolean; detergent: boolean };
export type Washer = {
  stage: Stage; status: "ready" | "running" | "paused"; section: Section;
  view: "outside" | "inside"; doorOpen: boolean; loaded: boolean; tray: boolean;
  water: number; retained: number; supplied: number; drained: number; elapsed: number;
  angle: number; reduced: boolean; manual: boolean; lastFlow: Flow; notice: string;
};
export type Action = { type: "door" | "load" | "detergent" | "start" | "pause" | "resume" | "reset" | "step" }
  | { type: "tick"; seconds: number }
  | { type: "section"; section: Section }
  | { type: "view"; view: Washer["view"] }
  | { type: "motion"; reduced: boolean }
  | { type: "manual"; enabled: boolean }
  | { type: "preset"; preset: "wash" | "spin" };
const emptyFlow = (): Flow => ({ inlet: 0, drain: 0, extracted: 0, load: false, detergent: false });
export function initialWasher(): Washer {
  return { stage: "preparation", status: "ready", section: 0, view: "outside", doorOpen: false,
    loaded: false, tray: false, water: 0, retained: 0, supplied: 0, drained: 0,
    elapsed: 0, angle: 0, reduced: false, manual: false, lastFlow: emptyFlow(), notice: "Öffne die Tür. Die Wäsche liegt im Korb." };
}
export function isLocked(s: Washer): boolean {
  return s.stage !== "preparation" && s.stage !== "finished";
}
// Model quantities are relative, not litres. Time is an explanatory compression.
const durations: Partial<Record<Stage, number>> = { fill: 3, wash: 5, "drain-wash": 3, "fill-rinse": 3, rinse: 4, "drain-rinse": 3, spin: 5, "drain-spin": 3 };
const nextStage: Partial<Record<Stage, Stage>> = { fill: "wash", wash: "drain-wash", "drain-wash": "fill-rinse", "fill-rinse": "rinse", rinse: "drain-rinse", "drain-rinse": "ready-spin", spin: "drain-spin", "drain-spin": "finished" };
function advance(s: Washer, seconds: number): Washer {
  const duration = durations[s.stage];
  if (!duration) return s;
  const elapsed = Math.min(duration, s.elapsed + seconds);
  const portion = (elapsed - s.elapsed) / duration;
  const flow = emptyFlow();
  let water = s.water;
  let retained = s.retained;
  let angle = s.angle;
  if (s.stage === "fill" || s.stage === "fill-rinse") {
    water += 0.25 * portion;
    if (s.stage === "fill") retained += 0.16 * portion;
    flow.inlet = (s.stage === "fill" ? 0.41 : 0.25) * portion;
  } else if (s.stage === "drain-wash" || s.stage === "drain-rinse") {
    flow.drain = Math.min(water, 0.25 * portion);
    water -= flow.drain;
  } else if (s.stage === "spin") {
    flow.extracted = Math.min(Math.max(0, retained - 0.06), 0.10 * portion);
    retained -= flow.extracted;
    water += flow.extracted;
    angle = s.angle + seconds * 100;
  } else if (s.stage === "drain-spin") {
    flow.drain = Math.min(water, 0.1 * portion);
    water -= flow.drain;
  } else if (s.stage === "wash" || s.stage === "rinse") {
    angle = Math.sin(elapsed * 2.2) * 95;
  }
  const stage = elapsed >= duration - 1e-9 ? nextStage[s.stage] ?? s.stage : s.stage;
  return { ...s, stage, elapsed: stage === s.stage ? elapsed : 0, angle,
    water: Math.max(0, water), retained, supplied: s.supplied + flow.inlet,
    drained: s.drained + flow.drain, tray: s.stage === "fill" ? false : s.tray,
    status: stage === "ready-spin" || stage === "finished" ? "paused" : s.status, lastFlow: flow, notice: "" };
}
export function transition(s: Washer, a: Action): Washer {
  switch (a.type) {
    case "door": return isLocked(s) ? { ...s, notice: "Die Tür bleibt verriegelt. Auch in der Erklär-Pause." } : { ...s, doorOpen: !s.doorOpen, notice: s.doorOpen ? "Die Tür ist zu." : "Die Tür ist offen." };
    case "load":
      if (s.stage !== "preparation" || s.loaded) return { ...s, notice: "Die Wäsche ist schon in der Trommel." };
      if (!s.doorOpen) return { ...s, notice: "Zuerst die Tür öffnen." };
      return { ...s, loaded: true, lastFlow: { ...emptyFlow(), load: true }, notice: "Die Wäsche kommt aus dem Korb in die Trommel." };
    case "detergent":
      if (s.stage !== "preparation") return { ...s, notice: "Das Programm läuft bereits. Kein Waschmittel mehr zugeben." };
      return { ...s, tray: true, lastFlow: { ...emptyFlow(), detergent: true }, notice: "Waschmittel kommt aus der Flasche in das Fach." };
    case "start":
      if (s.stage === "ready-spin") return { ...s, stage: "spin", status: s.reduced || s.manual ? "paused" : "running", elapsed: 0, lastFlow: emptyFlow(), notice: "" };
      if (s.stage !== "preparation") return s;
      if (!s.loaded) return { ...s, notice: "Zuerst Wäsche einlegen." };
      if (!s.tray) return { ...s, notice: "Zuerst Waschmittel zugeben." };
      if (s.doorOpen) return { ...s, notice: "Zuerst die Tür schließen." };
      return { ...s, stage: "fill", status: s.reduced || s.manual ? "paused" : "running", notice: "", lastFlow: emptyFlow() };
    case "tick":
      if (s.status !== "running" || s.reduced || s.manual) return s;
      if (!Number.isFinite(a.seconds) || a.seconds <= 0) return s;
      if (a.seconds > 0.25) return { ...s, status: "paused" };
      return advance(s, a.seconds);
    case "section": return { ...s, section: a.section };
    case "view": return { ...s, view: a.view };
    case "reset": return { ...initialWasher(), section: s.section, view: s.view, reduced: s.reduced, manual: s.manual };
    case "preset": {
      const base = { ...initialWasher(), section: s.section, view: s.view, reduced: s.reduced, manual: s.manual, loaded: true };
      return a.preset === "wash"
        ? { ...base, tray: true, notice: "Beispiel geladen: Wäsche und Waschmittel sind drin. Jetzt Waschen starten." }
        : { ...base, stage: "ready-spin", status: "paused", retained: 0.16, supplied: 0.66, drained: 0.5, notice: "Beispiel geladen: Die Wäsche ist gespült und nass. Jetzt Schleudern starten." };
    }
    case "motion": return { ...s, reduced: a.reduced, status: s.status === "running" ? "paused" : s.status, lastFlow: emptyFlow() };
    case "manual": return { ...s, manual: a.enabled, status: s.status === "running" ? "paused" : s.status, lastFlow: emptyFlow() };
    case "step": return { ...advance(s, 0.5), status: s.stage === "preparation" ? "ready" : "paused" };
    case "resume": return durations[s.stage] && !s.reduced && !s.manual ? { ...s, status: "running", notice: "" } : s;
    case "pause": return s.status === "running" ? { ...s, status: "paused" } : s;
  }
}
