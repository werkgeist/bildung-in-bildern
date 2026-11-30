"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import type { View } from "./model";
import { ASSETS, createViewer, type Viewer } from "./viewer";
import Explanation, { type Topic } from "./explanation";
import styles from "./washer.module.css";

const TURN = 2 * Math.PI;
const MOTION_PREFERENCE = "(prefers-reduced-motion: reduce)";

function ignoreRepeat(event: KeyboardEvent<HTMLDivElement>) {
  if (event.repeat && (event.key === "Enter" || event.key === " ")) event.preventDefault();
}

export default function Washer3d() {
  const [view, setView] = useState<View>("outside");
  const [status, setStatus] = useState<"loading" | "ready" | "still">("loading");
  const [playing, setPlaying] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [topic, setTopic] = useState<Topic | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const viewer = useRef<Viewer | null>(null);
  const activeView = useRef<View>("outside");
  const angle = useRef(0);
  const frame = useRef<number | null>(null);
  const inside = view === "inside";
  const ready = status === "ready";

  const draw = useCallback(() => viewer.current?.draw(activeView.current, angle.current), []);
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
      viewer.current?.dispose();
      viewer.current = null;
      setStatus("still");
    };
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
    void createViewer(canvas, controller.signal).then((next) => {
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
  }, [draw, stop]);

  function selectView(next: View) {
    if (next === "outside") stop();
    activeView.current = next;
    setView(next);
    draw();
  }

  function position(next: number) {
    stop();
    angle.current = next % TURN;
    draw();
  }

  function togglePlay() {
    if (frame.current !== null) {
      stop();
      return;
    }
    if (!ready || window.matchMedia(MOTION_PREFERENCE).matches || document.hidden) return;
    let last: number | undefined;
    function tick(now: number) {
      if (last !== undefined) {
        const elapsed = Math.min(now - last, 100);
        angle.current = (angle.current - elapsed * TURN / 7200) % TURN;
        draw();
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
              {!ready && <Image width={1080} height={1080} className={styles.still}
                src={`${ASSETS}/${inside ? "schnitt" : "aussen"}.png`} alt={description} />}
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
                <button type="button" aria-disabled={!ready} onClick={() => { if (ready) position(angle.current - TURN / 12); }}>Ein Schritt</button>
                <button type="button" aria-disabled={!ready} onClick={() => { if (ready) position(0); }}>Zurücksetzen</button>
              </div>
              <p className={styles.hint} role="status">{status === "loading" ? "Das 3D-Modell lädt …"
                : status === "still" ? "Standbilder: Das 3D-Modell ist hier nicht verfügbar."
                : reduced ? "Weniger Bewegung: Die Trommel lässt sich nur in Einzelschritten bewegen."
                : null}</p>
              {ready && <p className={styles.hint}>Im Modell dreht die Wäsche fest mit. Die Zeichnungen zeigen, was wirklich passiert.</p>}
              <div className={styles.topics}>
                <h3>Was passiert mit der Wäsche?</h3>
                <div className={styles.buttons} role="group" aria-label="Waschgang vergleichen" onKeyDown={ignoreRepeat}>
                  <button type="button" aria-pressed={topic === "wash"} onClick={() => { stop(); setTopic("wash"); }}>Waschen</button>
                  <button type="button" aria-pressed={topic === "spin"} onClick={() => { stop(); setTopic("spin"); }}>Schleudern</button>
                </div>
                {topic && <Explanation topic={topic} />}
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
