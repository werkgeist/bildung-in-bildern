import { cupHeight, cupRadius, elevation, lampPose, positions, scale, screen, shadow, wallZ, type Setup } from "./model";

const ink = "#163643";
const seam = screen({ x: 0, y: 0, z: wallZ }).y;
const rim = screen({ x: 0, y: cupHeight, z: 0 }).y - 625;
const radius = cupRadius * scale;

function Cup({ right, wall }: { right: boolean; wall: boolean }) {
  const handle = wall
    ? "M67 -101 C165 -124 165 -11 66 -30"
    : "M65 -140 C149 -184 140 -76 66 -53";
  return (
    <g>
      <ellipse rx="107" ry="48" fill="url(#contact)" />
      <path d={handle} fill="none" stroke={ink} strokeWidth="28" />
      <path d={handle} fill="none" stroke={right ? "#ff8e46" : "#cd4c2b"} strokeWidth="22" />
      <path d={handle} fill="none" stroke="#f77939" strokeWidth="9" transform="translate(0 -5)" />
      <g transform={right ? "scale(-1 1)" : undefined}>
        <path d={`M-75 ${rim} h150 L69 -22 Q68 22 0 22 Q-68 22 -69 -22Z`}
          fill="#cc4c2c" stroke={ink} strokeWidth="3.5" />
        <path d="M-73 -130 L-28 -117 L-25 -9 Q-27 13 -59 -1 Q-66 -8 -67 -22Z" fill="#fa7637" />
        <rect x="-47" y="-89" width="11" height="28" rx="5.5" fill="#ffd18d" />
        <g transform={`translate(0 ${rim})`}>
          <ellipse rx={radius} ry={radius * elevation} fill="#fff2cb" stroke={ink} strokeWidth="3.5" />
          <ellipse rx="67" ry="24" fill="#ffdfae" />
          <path d="M5 -23.93 A67 24 0 1 0 5 23.93Z" fill="#d99869" />
        </g>
      </g>
    </g>
  );
}

function Joint({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle r="26" fill="#284556" stroke={ink} strokeWidth="4" />
      <circle cy="3" r="20" fill="#229598" />
      <circle cy="3" r="10" fill="#ffc253" />
    </g>
  );
}

function Lamp({ base, start, elbow, end, bulb, degrees }: ReturnType<typeof lampPose>) {
  const arm = `M${start.x} ${start.y} L${elbow.x} ${elbow.y} L${end.x} ${end.y}`;
  return (
    <g>
      <g transform={`translate(${base.x} ${base.y})`}>
        <ellipse rx="149" ry="68" fill="url(#contact)" />
        <ellipse cy="-7" rx="106" ry="46" fill="#1e9496" stroke={ink} strokeWidth="4" />
        <ellipse cy="-13" rx="102" ry="39" fill="#59c6b6" />
        <path d="M30 22 Q64 12 86 -2 Q74 15 30 22" fill="#bef4dc" />
        <ellipse cy="-24" rx="42" ry="17" fill="#229598" />
        <ellipse cx="46" cy="-13" rx="13" ry="8" fill="#ffc55a" stroke={ink} strokeWidth="4" />
      </g>
      <path d={arm} strokeLinejoin="round" fill="none" stroke={ink} strokeWidth="24" />
      <path d={arm} strokeLinejoin="round" fill="none" stroke="#3b5969" strokeWidth="16" />
      <path d={`M${start.x} ${start.y} L${elbow.x} ${elbow.y}`} stroke="#92b9b9" strokeWidth="5" />
      <Joint {...start} />
      <Joint {...elbow} />
      <Joint {...end} />
      <g transform={`translate(${bulb.x} ${bulb.y}) rotate(${degrees})`}>
        <rect x="-127" y="-26" width="60" height="52" rx="9" fill="#ffc656" stroke={ink} strokeWidth="4" />
        <path d="M-10 -92 L-72 -67 Q-107 -54 -107 -20 V20 Q-107 54 -72 67 L-10 92Z"
          fill="#209598" stroke={ink} strokeWidth="4" />
        <path d="M-13 -89 L-71 -65 Q-90 -58 -98 -42 L-10 -58Z" fill="#59c7b7" />
        <path d="M-98 42 Q-90 58 -71 65 L-13 89 L-10 58Z" fill="#11616b" />
        <path d="M-76 -53 L-36 -66" stroke="#baf0d7" strokeWidth="10" strokeLinecap="round" />
        <ellipse cx="-8" rx="24" ry="92" fill="#ffdc79" stroke={ink} strokeWidth="4" />
        <circle r="33" fill="#ffffef" stroke="#ffe77a" strokeWidth="2" />
      </g>
    </g>
  );
}

function Gradients() {
  return (
    <defs>
      <radialGradient id="sky">
        <stop stopColor="#e4f0e2" />
        <stop offset="1" stopColor="#aed2d0" />
      </radialGradient>
      <linearGradient id="wood" x2="0" y2="1">
        <stop stopColor="#edcfa6" />
        <stop offset=".42" stopColor="#f8e1b5" />
        <stop offset="1" stopColor="#edcfa6" />
      </linearGradient>
      <radialGradient id="contact">
        <stop stopColor="#452625" stopOpacity=".6" />
        <stop offset="1" stopColor="#452625" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="pool">
        <stop offset=".83" stopColor="#fff8ce" />
        <stop offset="1" stopColor="#fff8ce" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="beam">
        <stop stopColor="#fffcc2" stopOpacity=".8" />
        <stop offset="1" stopColor="#fffcc2" stopOpacity="0" />
      </linearGradient>
      <clipPath id="wall"><rect width="1366" height={seam} /></clipPath>
    </defs>
  );
}

export default function Illustration({ setup, description }: { setup: Setup; description: string }) {
  const { light, cup } = positions(setup);
  const lamp = lampPose(setup);
  const base = screen(cup);
  const right = light.x > 0;
  const wall = setup.surface === "wall";
  const contour = shadow(setup).map((part) =>
    "M" + part.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join("L") + "Z",
  ).join("");
  return (
    <svg viewBox="0 0 1366 820" role="img" aria-label={description} xmlns="http://www.w3.org/2000/svg">
      <Gradients />
      <rect width="1366" height={seam + 1} fill="url(#sky)" />
      <rect y={seam} width="1366" height={820 - seam} fill="url(#wood)" />
      <g transform={right ? "translate(1366 0) scale(-1 1)" : undefined}>
        {wall ? (
          <>
            <g clipPath="url(#wall)">
              <ellipse cx="941" cy="331" rx="523" ry="322" fill="url(#pool)" />
            </g>
            <path d={`M${lamp.bulb.x - 34} ${lamp.bulb.y - 80} L720 195 L1366 ${seam} L${lamp.bulb.x + 19} ${lamp.bulb.y + 85}Z`}
              fill="#fff9c9" opacity=".8" />
          </>
        ) : (
          <>
            <ellipse cx="914" cy="691" rx="545" ry="203" fill="url(#pool)" />
            <path key="table-beam" transform={`translate(${lamp.bulb.x} ${lamp.bulb.y}) rotate(${lamp.degrees})`}
              d="M-8 -86 L590 -213 V213 L-8 86Z" fill="url(#beam)" />
          </>
        )}
        <Lamp {...lamp} />
      </g>
      <path d={contour} fill={wall ? "#8f807a" : "#505469"} />
      {wall && <path d={contour} clipPath="url(#wall)" fill="#383c55" />}
      <g transform={`translate(${base.x} ${base.y})`}>
        <Cup right={right} wall={wall} />
      </g>
      <path d="M0 798H1366V820H0Z" fill="#d4ab88" />
      <path d="M0 798H1366" stroke="#fff1d2" strokeWidth="5" />
    </svg>
  );
}
