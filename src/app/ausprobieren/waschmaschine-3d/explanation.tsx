import { useId } from "react";
import styles from "./washer.module.css";

export type Topic = "wash" | "spin";

function Drum({ x }: { x: number }) {
  return (
    <g transform={`translate(${x} 78)`}>
      <circle r="62" fill="#d6e3dc" stroke="#245055" strokeWidth="4" />
      <circle r="51" fill="#f7faf5" stroke="#a4b8b7" strokeWidth="8" />
      <circle r="51" fill="none" stroke="#334e51" strokeWidth="2.6" strokeDasharray="2 7.15" />
    </g>
  );
}

const fabric = "M-15 4 Q-19 -3 -12 -9 L-5 -7 Q1 -14 7 -8 L11 -4 Q18 -5 17 3 Q18 10 9 9 L1 8 Q-5 13 -15 4Z";

export default function Explanation({ topic }: { topic: Topic }) {
  const id = useId();
  const arrow = `url(#${id})`;
  const wash = topic === "wash";
  const description = wash
    ? "Schema: Die Trommel nimmt die Wäsche hinauf. Die Wäsche fällt wieder nach unten."
    : "Schema: Die Wäsche liegt an der Wand. Wasser fließt durch die Löcher in den Bottich und von dort über die Pumpe nach draußen.";
  const ink = wash ? "#853b25" : "#075c8c";
  return (
    <div className={styles.explainer}>
      <svg className={styles.diagram} viewBox="0 0 354 162" role="img" aria-label={description}>
        <defs>
          <marker id={id} markerWidth="10" markerHeight="12" refX="9" refY="6" orient="auto" markerUnits="userSpaceOnUse">
            <path d="M0 0L10 6 0 12Z" fill={ink} />
          </marker>
        </defs>
        {wash ? <>
          <Drum x={92} />
          <Drum x={262} />
          <path d="M103 116 C69 122 51 96 55 71" fill="none" stroke={ink} strokeWidth="3.6" markerEnd={arrow} />
          <path d={fabric} transform="translate(70 54) rotate(-33)" fill="#f2b76e" stroke={ink} strokeWidth="2" />
          <path d={fabric} transform="translate(240 54) rotate(-33)" fill="none" stroke={ink} strokeWidth="2" strokeDasharray="3 3" />
          <path d="M241 68 Q243 91 265 99" fill="none" stroke={ink} strokeWidth="3.6" strokeDasharray="5 4" markerEnd={arrow} />
          <path d={fabric} transform="translate(274 115)" fill="#f2b76e" stroke={ink} strokeWidth="2" />
        </> : <>
          <Drum x={96} />
          <path d={fabric} transform="translate(131 77) rotate(82)" fill="#f2b76e" stroke="#853b25" strokeWidth="2" />
          <path d={fabric} transform="translate(66 100) rotate(-125)" fill="#f2b76e" stroke="#853b25" strokeWidth="2" />
          <path d={fabric} transform="translate(84 44) rotate(-22)" fill="#f2b76e" stroke="#853b25" strokeWidth="2" />
          <path d="M135 73 H153" fill="none" stroke={ink} strokeWidth="3.5" markerEnd={arrow} />
          <path d="M155 86 A59 59 0 0 1 100 137" fill="none" stroke={ink} strokeWidth="3.5" markerEnd={arrow} />
          <path d="M97 138 V151 H206 Q216 151 216 141 V124 H228" fill="none" stroke={ink} strokeWidth="3.5" markerEnd={arrow} />
          <circle cx="248" cy="124" r="15" fill="#e0edf2" stroke="#245055" strokeWidth="3" />
          <path d="M242 117 L255 124 242 131Z" fill={ink} />
          <path d="M265 124 H289 Q301 124 301 112 V82 H326" fill="none" stroke={ink} strokeWidth="3.5" markerEnd={arrow} />
        </>}
      </svg>
      {wash
        ? <p><strong>Die Trommel dreht sich langsam.</strong> Sie hebt die Wäsche an. Weiter oben fällt die Wäsche zurück.</p>
        : <p><strong>Die Trommel dreht sich schnell.</strong> Die Wäsche bleibt an der Wand. Wasser geht durch die Löcher in den Bottich. Die Pumpe leitet es nach draußen. <strong>Die Wäsche bleibt feucht.</strong></p>}
    </div>
  );
}
