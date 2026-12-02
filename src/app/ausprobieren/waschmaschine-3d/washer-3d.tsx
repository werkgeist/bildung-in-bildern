"use client";

import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import { PHYSICS_HZ } from "./cloth-physics";
import type { View } from "./model";
import { createViewer, LOCAL_ASSETS, type Viewer, type WasherAssets } from "./viewer";
import Explanation, { type Topic } from "./explanation";
import styles from "./washer.module.css";

const STEP_MS = 1000 / PHYSICS_HZ;
const MANUAL_STEPS = PHYSICS_HZ / 4;
const MOTION_PREFERENCE = "(prefers-reduced-motion: reduce)";

function ignoreRepeat(event: KeyboardEvent<HTMLDivElement>) {
  if (event.repeat && (event.key === "Enter" || event.key === " ")) event.preventDefault();
}

export default function Washer3d({ assets = LOCAL_ASSETS }: { assets?: WasherAssets }) {
  const [view, setView] = useState<View>("outside");
  const [status, setStatus] = useState<"loading" | "ready" | "still">("loading");
  const [playing, setPlaying] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [topic, setTopic] = useState<Topic | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const viewer = useRef<Viewer | null>(null);
  const activeView = useRef<View>("outside");
  const switchToStills = useRef<(() => void) | null>(null);
  const frame = useRef<number | null>(null);
  const inside = view === "inside";
  const ready = status === "ready";
  const mode = topic ?? "wash";

  const draw = useCallback(() => viewer.current?.draw(activeView.current), []);
  const stop = useCallback(() => {
    if (frame.current === null) return;
    cancelAnimationFrame(frame.current);
    frame.current = null;
    setPlaying(false);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const controller = new AbortController();
    const resize = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(draw);
    const fallback = () => {
      if (controller.signal.aborted) return;
      controller.abort();
      stop();
      const current = viewer.current;
      viewer.current = null;
      current?.dispose();
      setStatus("still");
    };
    switchToStills.current = fallback;
    const media = window.matchMedia(MOTION_PREFERENCE);
    const applyPreference = () => {
      setReduced(media.matches);
      if (media.matches) stop();
    };
    const onVisibility = () => { if (document.hidden) stop(); };
    applyPreference();
    media.addEventListener("change", applyPreference);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", stop);
    canvas.addEventListener("webglcontextlost", fallback);
    resize?.observe(canvas);
    void createViewer(canvas, controller.signal, assets).then((next) => {
      if (controller.signal.aborted) {
        next.dispose();
        return;
      }
      viewer.current = next;
      draw();
      setStatus("ready");
    }).catch(fallback);
    return () => {
      controller.abort();
      switchToStills.current = null;
      if (frame.current !== null) cancelAnimationFrame(frame.current);
      frame.current = null;
      media.removeEventListener("change", applyPreference);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", stop);
      resize?.disconnect();
      canvas.removeEventListener("webglcontextlost", fallback);
      viewer.current?.dispose();
      viewer.current = null;
    };
  }, [assets, draw, stop]);

  function selectView(next: View) {
    if (next === "outside") stop();
    activeView.current = next;
    setView(next);
    draw();
  }

  function run(action: (current: Viewer) => void) {
    const current = viewer.current;
    if (!current) return false;
    try {
      action(current);
      draw();
      return true;
    } catch (error) {
      console.warn("Waschmaschine 3D: Simulation gestoppt.", error);
      switchToStills.current?.();
      return false;
    }
  }

  function selectMode(next: Topic) {
    if (status === "loading") return;
    stop();
    if (ready && next !== mode) run((current) => current.replace(next));
    setTopic(next);
  }

  function togglePlay() {
    if (frame.current !== null) {
      stop();
      return;
    }
    if (!ready || window.matchMedia(MOTION_PREFERENCE).matches || document.hidden) return;
    let last: number | undefined;
    let remainder = 0;
    function tick(now: number) {
      if (last !== undefined) {
        // Drop long gaps; a stopped or background tab never catches up.
        remainder += Math.min(now - last, 100);
        const count = Math.floor(remainder / STEP_MS + 1e-8);
        remainder -= count * STEP_MS;
        if (count && !run((current) => current.step(count))) return;
      }
      last = now;
      frame.current = requestAnimationFrame(tick);
    }
    frame.current = requestAnimationFrame(tick);
    setPlaying(true);
  }

  const description = inside
    ? "Schnitt: Die gelochte Trommel sitzt im dunklen Bottich."
    : "Geschlossene Waschmaschine von vorn und von der Seite.";

  return (
    <main className={styles.page} lang="de">
      <div className={styles.shell}>
        <p className={styles.label}>Bildung in Bildern</p>
        <h1 className={styles.heading}>Die Waschmaschine von innen</h1>
        <div className={styles.layout}>
          <figure className={styles.stage}>
            <div className={styles.window}>
              {!ready && (
                // Static fallback, also used in a file:// build without the Next.js image runtime.
                // eslint-disable-next-line @next/next/no-img-element
                <img width={1080} height={1080} className={styles.still}
                  src={assets[inside ? "schnitt.png" : "aussen.png"]} alt={description} />
              )}
              <canvas ref={canvasRef} className={styles.canvas} data-ready={ready}
                role="img" aria-hidden={!ready} aria-label={`3D-Modell. ${description}`} />
            </div>
            <figcaption>{inside ? "Schnittansicht: Ein Teil des Gehäuses ist weggelassen." : "Außenansicht: Die Tür ist geschlossen."}</figcaption>
          </figure>
          <section className={styles.panel} aria-label="Waschmaschine erkunden">
            <div className={styles.buttons} role="group" aria-label="Ansicht" onKeyDown={ignoreRepeat}>
              <button type="button" aria-pressed={!inside} onClick={() => selectView("outside")}>Außen</button>
              <button type="button" aria-pressed={inside} onClick={() => selectView("inside")}>Innen</button>
            </div>
            {inside ? <>
              <h2>Eine Trommel im Bottich</h2>
              <p><strong>Die silberne Trommel</strong> hat Löcher und dreht sich.</p>
              <p><strong>Der dunkle Bottich</strong> um die Trommel dreht sich nicht mit.</p>
              <div className={`${styles.buttons} ${styles.motion}`} role="group" aria-label="Trommel bewegen" onKeyDown={ignoreRepeat} hidden={status === "still"}>
                <button type="button" aria-disabled={!ready || reduced} onClick={togglePlay}>{playing ? "Pause" : "Drehen"}</button>
                <button type="button" aria-disabled={!ready} onClick={() => { stop(); run((current) => current.step(MANUAL_STEPS)); }}>Ein Schritt</button>
                <button type="button" aria-disabled={!ready} onClick={() => { stop(); run((current) => current.replace(mode)); }}>Zurücksetzen</button>
              </div>
              <p className={styles.hint} role="status">{status === "loading" ? "Das 3D-Modell lädt …"
                : status === "still" ? "Standbilder: Das 3D-Modell ist hier nicht verfügbar."
                : reduced ? "Weniger Bewegung: Die Trommel lässt sich nur in Einzelschritten bewegen."
                : null}</p>
              <div className={styles.topics}>
                <h3>Was passiert mit der Wäsche?</h3>
                <div className={styles.buttons} role="group" aria-label="Waschgang vergleichen" onKeyDown={ignoreRepeat}>
                  <button type="button" aria-disabled={status === "loading"} aria-pressed={(ready ? mode : topic) === "wash"} onClick={() => selectMode("wash")}>Waschen</button>
                  <button type="button" aria-disabled={status === "loading"} aria-pressed={(ready ? mode : topic) === "spin"} onClick={() => selectMode("spin")}>Schleudern</button>
                </div>
                {ready ? <div className={styles.explainer}>
                  {mode === "wash"
                    ? <p>Die Rippen heben die Wäsche an. Dann fällt sie wieder ins Wasser.</p>
                    : <p>Die Wäsche liegt an der Trommelwand. Wasser geht durch die Löcher in den festen Bottich. Die Pumpe leitet es zum Ablauf. <strong>Die Wäsche bleibt feucht.</strong></p>}
                  <p className={styles.hint}>{mode === "wash" ? "Das Wasser ist vereinfacht dargestellt." : "Schleudertempo, Anliegen und Wasserweg sind vereinfacht."} Der Moduswechsel lädt ein neues Startbild und startet nicht.</p>
                </div> : topic && <Explanation topic={topic} />}
              </div>
            </> : <>
              <h2>Hinter der runden Tür</h2>
              <p>Durch die Tür kommt die Wäsche in die Trommel. Wähle <strong>Innen</strong>, um hineinzuschauen.</p>
            </>}
          </section>
        </div>
      </div>
    </main>
  );
}
