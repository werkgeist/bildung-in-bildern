import { useId } from "react";
import { isLocked, type Washer } from "@/lib/experiments/washing-machine-model";
import styles from "./WashingMachineExperiment.module.css";

function Shirt({ x = 0, y = 0, rotation = 0 }: { x?: number; y?: number; rotation?: number }) {
  return <g transform={`translate(${x} ${y}) rotate(${rotation})`}>
    <path d="M-17-19 -33-9 -25 7 -17 3 -17 30 H17 V3 L25 7 33-9 17-19 8-22 Q0-12-8-22Z" fill="#d89a4c" stroke="#805525" strokeWidth="2" strokeLinejoin="round" />
    <path d="M-8-22 Q0-12 8-22 M-12 21 H12" fill="none" stroke="#f8d5a0" strokeWidth="3" />
    <circle cx="5" cy="2" r="5" fill="#fff2ce" />
  </g>;
}
function Sock({ x = 0, y = 0, rotation = 0 }: { x?: number; y?: number; rotation?: number }) {
  return <g transform={`translate(${x} ${y}) rotate(${rotation})`}>
    <path d="M-11-21 H10 V8 L24 13 Q33 24 20 28 H-4 Q-12 28-11 17Z" fill="#c78373" stroke="#815649" strokeWidth="2" />
    <path d="M-10-13 H10" stroke="#fce1c6" strokeWidth="5" />
  </g>;
}

/** Bespoke SVG. Both perspectives share exactly the same geometry and model. */
export default function WashingMachineScene({ washer: s }: { washer: Washer }) {
  const id = useId();
  const inside = s.view === "inside";
  const spinning = s.stage === "spin";
  const tumbling = s.stage === "wash" || s.stage === "rinse";
  // Paddles lift the shirt, then it falls back, rather than sticking to the wall.
  const cycle = (s.elapsed % 2.4) / 2.4;
  const lift = tumbling ? (cycle < 0.6 ? cycle / 0.6 : (1 - cycle) / 0.4) : 0;
  const shirtX = -25 - lift * 36;
  const shirtY = 57 - lift * 105;
  const waterY = 382 - s.water * 320;
  const dirty = s.stage === "wash" || s.stage === "drain-wash";
  const flowingIn = s.lastFlow.inlet > 0;
  const flowingOut = s.lastFlow.drain > 0;
  const extracting = s.lastFlow.extracted > 0;
  return <svg className={styles.scene} viewBox="0 0 840 480" role="img" aria-labelledby={`${id}-title ${id}-desc`}
    data-testid="washer-scene" data-stage={s.stage} data-view={s.view} data-locked={isLocked(s)}
    data-water={s.water} data-retained={s.retained} data-supplied={s.supplied} data-drained={s.drained}>
    <title id={`${id}-title`}>{inside ? "Innenansicht" : "Außenansicht"} derselben Waschmaschine</title>
    <desc id={`${id}-desc`}>{s.loaded ? "Das gelbe T-Shirt und die rote Socke sind in der Trommel." : "Die Wäsche liegt im Korb."} {s.doorOpen ? "Tür offen." : isLocked(s) ? "Tür verriegelt." : "Tür zu."}
      {inside && " Der äußere Behälter hält das Wasser. Nur die innere Trommel mit Löchern dreht sich."}
      {flowingIn && " Frisches Wasser fließt über das Waschmittelfach in den Behälter."}
      {flowingOut && " Die Pumpe befördert Wasser aus dem Behälter in den Ablauf."}
      {extracting && " Wasser tritt aus der Wäsche durch Trommellöcher in den äußeren Behälter."}
      {s.stage === "finished" && " Die Wäsche bleibt feucht."}</desc>
    <defs>
      <linearGradient id={`${id}-body`} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#fffefa" /><stop offset="1" stopColor="#e3e8e0" /></linearGradient>
      <linearGradient id={`${id}-steel`}><stop stopColor="#92a5a0" /><stop offset=".4" stopColor="#e5eee8" /><stop offset="1" stopColor="#8c9f98" /></linearGradient>
      <clipPath id={`${id}-tub`}><circle cx="420" cy="257" r="125" /></clipPath>
      <clipPath id={`${id}-drum`}><circle cx="420" cy="257" r="103" /></clipPath>
      <marker id={`${id}-arrow`} markerWidth="7" markerHeight="7" refX="5" refY="3" orient="auto" markerUnits="strokeWidth"><path d="M0 0 6 3 0 6" fill="none" stroke="#147889" strokeWidth="1.4" /></marker>
    </defs>
    <ellipse cx="420" cy="433" rx="216" ry="14" fill="#d7ddd3" opacity=".6" />
    <path d="M60 435 H790" stroke="#d7ddd3" strokeWidth="2" />
    <rect x="262" y="412" width="34" height="17" rx="4" fill="#7b8c80" /><rect x="544" y="412" width="34" height="17" rx="4" fill="#7b8c80" />
    <rect x="245" y="42" width="350" height="376" rx="22" fill={`url(#${id}-body)`} stroke="#8a9c90" strokeWidth="2.5" />
    <path d="M247 116 H593" stroke="#c3cfc2" strokeWidth="2" />
    <rect x="270" y="66" width="109" height="29" rx="5" fill="#edf0e7" stroke="#879b8f" strokeWidth="2" data-testid="detergent-tray" data-filled={s.tray} />
    {s.tray && <rect x="279" y="78" width="89" height="10" rx="3" fill="#a887ba" />}
    <path d="M303 71 H345" stroke="#9ba99b" strokeWidth="3" strokeLinecap="round" />
    <circle cx="548" cy="81" r="19" fill="#dce4d8" stroke="#899b8d" strokeWidth="2" /><path d="M548 67 V77" stroke="#536e60" strokeWidth="3" strokeLinecap="round" />
    <rect x="405" y="66" width="98" height="29" rx="5" fill="#304f49" /><text x="454" y="86" textAnchor="middle" fill="#f1f6df" fontSize="15">{s.stage === "finished" ? "Fertig" : isLocked(s) ? "Verriegelt" : "Bereit"}</text>
    {inside && <g>
      <path d="M755 28 H325 V127 L370 153" fill="none" stroke="#c0d1c9" strokeWidth="15" strokeLinejoin="round" />
      <path d="M420 382 V411 H750 V356" fill="none" stroke="#b8c9bf" strokeWidth="16" strokeLinejoin="round" />
      <circle data-testid="outer-tub" cx="420" cy="257" r="128" fill="#e6eee6" stroke="#607f72" strokeWidth="4" />
      <g clipPath={`url(#${id}-tub)`}>
        {s.water > 0.00001 && <g data-testid="tub-water"><rect x="286" y={waterY} width="268" height="100" fill={dirty ? "#91a9a0" : "#8bcbd1"} /><path d={`M285 ${waterY} H555`} stroke={dirty ? "#4e7e75" : "#238493"} strokeWidth="3" /></g>}
      </g>
    </g>}
    {!inside && <circle cx="420" cy="257" r="125" fill="#d6e1dc" stroke="#83988d" strokeWidth="3" />}
    <g data-testid="inner-drum" transform={`rotate(${s.angle} 420 257)`}>
      <circle cx="420" cy="257" r="109" fill={inside ? "#e7eeea" : "#c9d9d3"} fillOpacity={inside ? ".24" : ".65"} stroke="#76938a" strokeWidth="4" />
      {Array.from({ length: 24 }, (_, i) => <circle key={i} cx="420" cy="154" r="2.5" transform={`rotate(${i * 15} 420 257)`} fill="#53776d" />)}
      {[0, 120, 240].map(angle => <path key={angle} d="M413 152 420 172 427 152" fill="#8da79a" stroke="#5f8173" strokeWidth="1.5" transform={`rotate(${angle} 420 257)`} />)}
    </g>
    <g clipPath={`url(#${id}-drum)`}>
      {s.loaded && (spinning ? <g data-testid="pinned-laundry" transform={`rotate(${s.angle} 420 257)`}><Shirt x={420} y={179} rotation={180} /><Sock x={493} y={278} rotation={-75} /></g>
        : <g data-testid="tumbling-laundry"><Shirt x={420 + shirtX} y={257 + shirtY} rotation={lift * -65} /><Sock x={455 + lift * 28} y={321 - lift * 40} rotation={-28 + lift * 75} /></g>)}
      {s.loaded && s.retained > 0 && <g fill="#147889" data-testid="damp-laundry"><path d="M398 328 Q390 339 398 340 Q406 339 398 328" /><path d="M467 326 Q461 334 467 335 Q473 334 467 326" /></g>}
    </g>
    {!inside && !s.doorOpen && <g><circle cx="420" cy="257" r="120" fill="none" stroke={`url(#${id}-steel)`} strokeWidth="17" /><path d="M354 187 A94 94 0 0 1 432 165" fill="none" stroke="#f7fcf6" strokeWidth="6" opacity=".8" strokeLinecap="round" /><rect x="521" y="235" width="13" height="44" rx="5" fill="#637d70" /></g>}
    {s.doorOpen && <g data-testid="open-door"><ellipse cx="266" cy="267" rx="40" ry="115" fill="#e5ede6" fillOpacity=".65" stroke="#7d9689" strokeWidth="12" /><ellipse cx="266" cy="267" rx="28" ry="94" fill="#b9d0ca" fillOpacity=".4" stroke="#a5b7ac" strokeWidth="3" /></g>}
    <path d="M268 396 H570" stroke="#c3cec1" strokeWidth="2" />
    {inside && <g className={styles.svgLabels}>
      <path d="M55 273 H224 L293 245" fill="none" stroke="#709082" strokeWidth="1.5" /><text x="55" y="247" fontWeight="650">Äußerer Behälter</text><text x="55" y="267">hält Wasser</text>
      <path d="M546 236 625 216 H787" fill="none" stroke="#709082" strokeWidth="1.5" /><text x="644" y="192" fontWeight="650">Innere Trommel</text><text x="644" y="212">mit Löchern</text>
      <circle cx="636" cy="411" r="17" fill="#e1ebe0" stroke="#537c6c" strokeWidth="3" data-testid="drain-pump" /><path d="M627 411 H645 M636 402 V420" stroke="#537c6c" strokeWidth="3" />
      <text x="630" y="455">Pumpe → Ablauf</text>
      <text x="641" y="49">Frisches Wasser</text>
    </g>}
    {inside && flowingIn && <path data-testid="inlet-route" d="M755 28 H325 V127 L370 153" fill="none" stroke="#147889" strokeWidth="5" markerEnd={`url(#${id}-arrow)`} />}
    {inside && flowingOut && <path data-testid="drain-route" d="M420 382 V411 H750 V356" fill="none" stroke="#147889" strokeWidth="5" markerEnd={`url(#${id}-arrow)`} />}
    {inside && extracting && <g data-testid="extraction-route" fill="none" stroke="#147889" strokeWidth="3" markerEnd={`url(#${id}-arrow)`}><path d="M491 204 520 183" /><path d="M516 278 541 284" /><path d="M446 346 454 373" /></g>}
    <g data-testid="detergent-bottle" transform="translate(143 90)"><path d="M-13 14 H11 L21 38 V93 Q21 100 14 100 H-18 Q-25 100-25 93 V38Z" fill="#c3b0ce" stroke="#80698b" strokeWidth="2" /><rect x="-13" y="4" width="24" height="15" rx="3" fill="#80698b" /><rect x="-18" y="45" width="32" height="34" rx="5" fill="#f5efe4" /><path d="M-2 51 Q-15 67-2 70 Q11 67-2 51" fill="#9b7eaa" /></g>
    <text x="141" y="217" textAnchor="middle" className={styles.svgLabels}>Waschmittel</text>
    {!inside && <><text x="55" y="48" className={styles.svgLabels}>Waschmittelfach</text><path d="M187 53 268 80" stroke="#899d8e" fill="none" /></>}
    <g data-testid="laundry-basket" data-filled={!s.loaded}>
      {!s.loaded && <><Shirt x={123} y={340} rotation={-15} /><Sock x={170} y={355} rotation={15} /></>}
      <path d="M75 354 H207 L194 419 H88Z" fill="#e2c9a3" stroke="#9c8058" strokeWidth="2" /><path d="M72 354 H210" stroke="#9c8058" strokeWidth="7" strokeLinecap="round" />
      {[100, 124, 148, 172, 193].map(x => <path key={x} d={`M${x} 365 V405`} stroke="#b19570" strokeWidth="3" strokeLinecap="round" />)}
      <text x="141" y="456" textAnchor="middle" className={styles.svgLabels}>Wäschekorb</text>
    </g>
    {s.lastFlow.load && <path data-testid="load-route" d="M173 329 Q230 254 341 280" stroke="#147889" strokeWidth="3" strokeDasharray="7 6" fill="none" markerEnd={`url(#${id}-arrow)`} />}
    {s.lastFlow.detergent && <path data-testid="detergent-route" d="M160 110 Q210 68 287 81" stroke="#147889" strokeWidth="3" strokeDasharray="7 6" fill="none" markerEnd={`url(#${id}-arrow)`} />}
  </svg>;
}
