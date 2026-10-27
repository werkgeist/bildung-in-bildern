"use client";

import Link from "next/link";
import { useEffect, useReducer, type KeyboardEvent } from "react";
import { initialWasher, transition, isLocked, type Stage, type Section } from "@/lib/experiments/washing-machine-model";
import WashingMachineScene from "./WashingMachineScene";
import styles from "./WashingMachineExperiment.module.css";

function ignoreRepeat(event: KeyboardEvent<HTMLButtonElement>) {
  if (event.repeat && (event.key === "Enter" || event.key === " ")) event.preventDefault();
}
const sections = [
  { title: "Vorbereiten", heading: "Was kommt in die Maschine?", description: "Die Wäsche kommt in die Trommel. Das Waschmittel kommt in das Fach." },
  { title: "Waschen & Spülen", heading: "Die Trommel bewegt die Wäsche.", description: "Waschwasser fließt ab. Frisches Wasser kommt zum Spülen hinein." },
  { title: "Schleudern", heading: "Wasser verlässt die Wäsche.", description: "Die Wäsche liegt an der Trommelwand. Wasser tritt durch die Löcher nach außen." },
] as const;
const observations: Record<Stage, [string, string]> = {
  preparation: ["Bereit zum Vorbereiten", "Das gelbe T-Shirt bleibt in allen Ansichten dasselbe."],
  fill: ["Wasser und Waschmittel hinein", "Frisches Wasser spült das Waschmittel aus dem Fach in den Behälter. Die Wäsche wird nass."],
  wash: ["Die Wäsche wird gewaschen", "Die Mitnehmer in der Trommel heben die Wäsche an. Dann fällt sie ins Waschwasser zurück."],
  "drain-wash": ["Das Waschwasser fließt ab", "Die Pumpe befördert das schmutzige Wasser aus dem äußeren Behälter in den Ablauf."],
  "fill-rinse": ["Frisches Wasser hinein", "Das alte Waschwasser ist abgepumpt. Jetzt kommt frisches Wasser zum Spülen."],
  rinse: ["Die Wäsche wird gespült", "Die Trommel bewegt die Wäsche im frischen Wasser. Waschmittelreste werden ausgespült."],
  "drain-rinse": ["Das Spülwasser fließt ab", "Die Pumpe befördert auch dieses Wasser in den Ablauf. In der Wäsche bleibt noch Wasser."],
  "ready-spin": ["Gespült. Noch sehr nass.", "Die Maschine wartet. Du entscheidest, wann das Schleudern startet. Die Tür bleibt verriegelt."],
  spin: ["Wasser tritt durch die Löcher", "Die Wäsche liegt an der Trommelwand. Wasser gelangt aus ihr in den äußeren Behälter."],
  "drain-spin": ["Die Pumpe entfernt das Wasser", "Das Wasser aus der Wäsche ist im äußeren Behälter angekommen. Jetzt fließt es in den Ablauf."],
  finished: ["Fertig. Die Wäsche bleibt feucht.", "Die Trommel steht. Das Wasser ist abgepumpt. Du kannst die Tür öffnen. Eine Waschmaschine ist kein Trockner."],
};
export default function WashingMachineExperiment() {
  const [s, dispatch] = useReducer(transition, undefined, initialWasher);
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const motion = () => dispatch({ type: "motion", reduced: media.matches });
    motion();
    media.addEventListener("change", motion);
    const pause = () => dispatch({ type: "pause" });
    const visibility = () => { if (document.hidden) pause(); };
    const restore = (event: PageTransitionEvent) => { if (event.persisted) pause(); };
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("pagehide", pause);
    window.addEventListener("pageshow", restore);
    return () => {
      media.removeEventListener("change", motion);
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("pagehide", pause);
      window.removeEventListener("pageshow", restore);
    };
  }, []);
  useEffect(() => {
    if (s.status !== "running" || s.reduced || s.manual) return;
    let request = 0;
    let previous: number | undefined;
    const frame = (now: number) => {
      if (document.hidden) { dispatch({ type: "pause" }); return; }
      if (previous !== undefined) {
        const seconds = (now - previous) / 1000;
        if (seconds > 0.25) { dispatch({ type: "pause" }); return; }
        dispatch({ type: "tick", seconds });
      }
      previous = now;
      request = requestAnimationFrame(frame);
    };
    request = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(request);
  }, [s.status, s.reduced, s.manual]);
  const section = sections[s.section];
  const active = s.stage !== "preparation" && s.stage !== "ready-spin" && s.stage !== "finished";
  const [observation, explanation] = observations[s.stage];
  const manual = s.reduced || s.manual;
  const preparationHint = s.stage !== "preparation"
    ? "Mit „Innen sehen“ kannst du in die Maschine schauen."
    : !s.loaded
      ? s.doorOpen ? "Lege die Wäsche aus dem Korb in die Trommel." : "Öffne zuerst die Tür. Die Wäsche wartet im Korb."
      : !s.tray ? "Die Wäsche ist drin. Gib Waschmittel in das Fach."
        : s.doorOpen ? "Schließe die Tür. Dann kannst du starten." : "Alles ist bereit. Du kannst das Waschen starten.";
  return <main className={styles.page} lang="de" data-testid="washer-app" data-section={s.section} data-state={s.status}>
    <div className={styles.shell}>
      <Link className={styles.back} href="/">← Zur Auswahl</Link>
      <header className={styles.heading}><div><p className={styles.eyebrow}>ALLTAG VERSTEHEN · AUSPROBIEREN</p><h1>Die Waschmaschine</h1><p>Eine Maschine. Drei Blicke auf das, was passiert.</p></div><span className={styles.topicIcon} aria-hidden="true">◎</span></header>
      <nav className={styles.sections} aria-label="Erklärabschnitte">
        {sections.map((item, index) => <button key={item.title} type="button" onKeyDown={ignoreRepeat} aria-current={s.section === index ? "step" : undefined} onClick={() => dispatch({ type: "section", section: index as Section })}><span className={styles.number}>{index + 1}</span>{" "}{item.title}</button>)}
      </nav>
      <p className={styles.navHint}>Die Abschnitte wechseln nur die Erklärung. Die Maschine bleibt, wie sie ist.</p>
      <section className={styles.experiment} aria-label="Waschmaschine ausprobieren">
        <div className={styles.sceneHeader}>
          <div className={styles.perspective} role="group" aria-label="Ansicht der Maschine"><button type="button" aria-pressed={s.view === "outside"} onKeyDown={ignoreRepeat} onClick={() => dispatch({ type: "view", view: "outside" })}>Außen sehen</button><button type="button" aria-pressed={s.view === "inside"} onKeyDown={ignoreRepeat} onClick={() => dispatch({ type: "view", view: "inside" })}>Innen sehen</button></div>
          <div className={styles.scenePlayback}>
            <button type="button" disabled={!active || manual} onKeyDown={ignoreRepeat} onClick={() => dispatch({ type: s.status === "running" ? "pause" : "resume" })}>{s.status === "running" ? "Pause" : "Weiter"}</button>
            <button type="button" disabled={!active} onKeyDown={ignoreRepeat} onClick={() => dispatch({ type: "step" })}>Ein Schritt</button>
            <span className={styles.state}><span aria-hidden="true" />{s.stage === "finished" ? "Fertig" : s.stage === "preparation" ? "Bereit" : manual ? "Einzelschritte" : s.status === "running" ? "Läuft" : "Pausiert"}</span>
          </div>
        </div>
        <div className={styles.stage}>
          <div className={styles.drawing}><WashingMachineScene washer={s} /><p className={styles.drawingNote}>{s.view === "inside" ? "Schnittansicht · Der äußere Behälter dreht sich nicht." : isLocked(s) ? "Tür verriegelt · Eine Erklär-Pause öffnet die Tür nicht." : "Außenansicht · Du bedienst die Maschine mit den Knöpfen unten."}</p></div>
          <aside className={styles.explainer} aria-labelledby="washer-section-title"><p className={styles.eyebrow}>ABSCHNITT {s.section + 1} VON 3</p><h2 id="washer-section-title">{section.heading}</h2><p>{section.description}</p>
            {s.section === 0 ? <div className={styles.tip}><span aria-hidden="true">↳</span><p>{preparationHint}</p></div> : <div className={styles.preset}><p>Direkt hier ausprobieren?</p><button type="button" onKeyDown={ignoreRepeat} onClick={() => dispatch({ type: "preset", preset: s.section === 2 ? "spin" : "wash" })}>{s.section === 2 ? "Beispiel laden: gespülte Wäsche" : "Beispiel laden: waschbereite Maschine"}</button><small>Ersetzt den Zustand. Startest du selbst.</small></div>}
            {s.section === 2 && <div className={styles.comparison}><strong>Zum Vergleichen</strong><p>Waschen: anheben und fallen.<br />Schleudern: an der Wand bleiben.</p><button type="button" onKeyDown={ignoreRepeat} onClick={() => dispatch({ type: "preset", preset: "wash" })}>Waschen erneut vorbereiten</button></div>}
          </aside>
        </div>
        <div className={styles.observation}><div className={styles.observationIcon} aria-hidden="true">{s.stage === "finished" ? "✓" : "↳"}</div><div><p role="status" aria-live="polite" aria-atomic="true">{s.notice || observation}</p><p>{explanation}</p></div></div>
        <div className={styles.machineControls} role="group" aria-label="Maschine bedienen">
          <div><span>1 · Tür</span><button type="button" onKeyDown={ignoreRepeat} onClick={() => dispatch({ type: "door" })}>{s.doorOpen ? "Tür schließen" : "Tür öffnen"}</button></div>
          <div><span>2 · Wäsche</span><button type="button" disabled={s.loaded} onKeyDown={ignoreRepeat} onClick={() => dispatch({ type: "load" })}>Wäsche einlegen</button></div>
          <div><span>3 · Waschmittelfach</span><button type="button" disabled={s.tray || s.stage !== "preparation"} onKeyDown={ignoreRepeat} onClick={() => dispatch({ type: "detergent" })}>Waschmittel zugeben</button></div>
          <div><span>4 · Vereinfachtes Programm</span><button type="button" className={styles.start} disabled={active || s.stage === "finished"} onKeyDown={ignoreRepeat} onClick={() => dispatch({ type: "start" })}>{s.stage === "ready-spin" || s.stage === "spin" || s.stage === "drain-spin" ? "Schleudern starten" : "Waschen starten"}</button></div>
        </div>
      </section>
      <section className={styles.viewerControls} aria-label="Erklärung steuern"><div className={styles.playback}>
        <button type="button" aria-pressed={manual} disabled={s.reduced} onKeyDown={ignoreRepeat} onClick={() => dispatch({ type: "manual", enabled: !s.manual })}>Nur Einzelschritte</button>
      </div><button type="button" className={styles.reset} onKeyDown={ignoreRepeat} onClick={() => dispatch({ type: "reset" })}>Zurücksetzen</button></section>
      <p className={styles.timeNote}>{s.reduced ? "Reduzierte Bewegung ist aktiv. Mit „Ein Schritt“ geht es weiter. " : "Du bestimmst das Tempo. "}Zeit und Bewegung sind stark vereinfacht. Ein Spülgang statt vieler. Kein echtes Programm, keine echten Drehzahlen.</p>
      <nav className={styles.bottomNav} aria-label="Zwischen Erklärabschnitten wechseln"><button type="button" disabled={s.section === 0} onKeyDown={ignoreRepeat} onClick={() => dispatch({ type: "section", section: (s.section - 1) as Section })}>← Voriger Abschnitt</button><span>{s.section + 1} / 3</span><button type="button" disabled={s.section === 2} onKeyDown={ignoreRepeat} onClick={() => dispatch({ type: "section", section: (s.section + 1) as Section })}>Nächster Abschnitt →</button></nav>
    </div>
  </main>;
}
