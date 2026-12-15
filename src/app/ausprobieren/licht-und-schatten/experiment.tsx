"use client";

import Link from "next/link";
import { useEffect, useState, type KeyboardEvent } from "react";
import Illustration from "./illustration";
import type { Height, Side, Distance, Setup } from "./model";
import styles from "./scene.module.css";

const directions = {
  left: { text: "Links", arrow: "←" },
  right: { text: "Rechts", arrow: "→" },
  low: { text: "Tief", arrow: "↓" },
  high: { text: "Hoch", arrow: "↑" },
  near: { text: "Näher zur Lampe", arrow: "←" },
  far: { text: "Weiter weg", arrow: "→" },
};

function describe(setup: Setup) {
  if (setup.surface === "wall") {
    return setup.distance === "near"
      ? "Die Tasse steht nah an der Lampe. Der Schatten an der Wand ist groß."
      : "Die Tasse steht weiter von der Lampe weg. Der Schatten an der Wand ist klein.";
  }
  const left = setup.side === "left";
  const low = setup.height === "low";
  return `Die Lampe steht ${left ? "links" : "rechts"} und ${low ? "tief" : "hoch"}. Der ${low ? "lange" : "kurze"} Schatten fällt nach ${left ? "rechts" : "links"} auf den Tisch.`;
}

export default function Experiment() {
  const [surface, setSurface] = useState<Setup["surface"]>("table");
  const [side, setSide] = useState<Side>("left");
  const [height, setHeight] = useState<Height>("low");
  const [distance, setDistance] = useState<Distance>("far");
  const wall = surface === "wall";
  const setup: Setup = wall ? { surface, distance } : { surface, side, height };
  const description = describe(setup);

  function reset() {
    setSurface("table");
    setSide("left");
    setHeight("low");
    setDistance("far");
  }

  useEffect(() => {
    function move(event: globalThis.KeyboardEvent) {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.defaultPrevented) return;
      if (event.target !== document.body && !(event.target instanceof HTMLButtonElement)) return;
      const key = event.key;
      if (key === "ArrowLeft" || key === "ArrowRight") {
        event.preventDefault();
        if (event.repeat) return;
        const left = key === "ArrowLeft";
        if (wall) setDistance(left ? "near" : "far");
        else setSide(left ? "left" : "right");
      } else if (!wall && (key === "ArrowDown" || key === "ArrowUp")) {
        event.preventDefault();
        if (!event.repeat) setHeight(key === "ArrowUp" ? "high" : "low");
      }
    }
    window.addEventListener("keydown", move);
    return () => window.removeEventListener("keydown", move);
  }, [wall]);

  function ignoreRepeat(event: KeyboardEvent<HTMLElement>) {
    if (event.repeat && (event.key === "Enter" || event.key === " ")) event.preventDefault();
  }

  function choice<T extends keyof typeof directions>(value: T, active: T, select: (next: T) => void) {
    const { text, arrow } = directions[value];
    return (
      <button type="button" aria-pressed={active === value} onClick={() => select(value)}>
        <span aria-hidden="true">{arrow}</span> {text}
      </button>
    );
  }

  return (
    <main lang="de" className={styles.page} onKeyDown={ignoreRepeat}>
      <div className={styles.shell}>
        <header className={styles.header}>
          <Link href="/" prefetch={false}><span aria-hidden="true">←</span> Zurück</Link>
          <h1>Licht und Schatten</h1>
          <button type="button" onClick={reset}><span aria-hidden="true">↺</span> Zurücksetzen</button>
        </header>
        <div className={styles.stage}>
          <Illustration setup={setup} description={description} />
          <p role="status" className="sr-only">{description}</p>
        </div>
        <div className={styles.controls}>
          <div className={styles.surfaces} role="group" aria-label="Schatten">
            <h2>Schatten</h2>
            <div className={styles.pair}>
              <button type="button" aria-pressed={!wall} onClick={() => setSurface("table")}>Tisch</button>
              <button type="button" aria-pressed={wall} onClick={() => setSurface("wall")}>Wand</button>
            </div>
          </div>
          <div role="group" aria-label={wall ? "Tasse" : "Lampe"}>
            <h2>{wall ? "Tasse" : "Lampe"}</h2>
            {wall ? (
              <div className={styles.pair}>
                {choice("near", distance, setDistance)}
                {choice("far", distance, setDistance)}
              </div>
            ) : (
              <div className={styles.lamp}>
                <div className={styles.pair}>
                  {choice("left", side, setSide)}
                  {choice("right", side, setSide)}
                </div>
                <div className={styles.pair}>
                  {choice("low", height, setHeight)}
                  {choice("high", height, setHeight)}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
