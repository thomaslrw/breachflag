import type { CSSProperties } from "react";

// The BreachFlag mark: three matching chevrons in the site's red (Tailwind
// red-600), fading out towards the back so they sink into the black.
const RED = "#dc2626";
const PIECES: [number, string][] = [
  [16.5, "0.35"],
  [32, "0.65"],
  [47.5, "1"],
];

// While animating, each chevron rests a little dimmer (still fading towards the
// back) so the front one has somewhere to light up from.
const FLOW_REST = ["0.3", "0.45", "0.6"];

// With "animate" (the default), the chevrons light up back to front in turn,
// like a road sign arrow, then settle back to their resting fade.
export function LogoMark({ height = 16, className, animate = true }: { height?: number; className?: string; animate?: boolean }) {
  const width = (height * 55) / 32;
  return (
    <svg aria-hidden="true" viewBox="4.5 16 55 32" width={width} height={height} className={className}>
      {PIECES.map(([a, opacity], i) => (
        <polygon
          key={a}
          points={`${a},16 ${a + 12},16 ${a},32 ${a + 12},48 ${a},48 ${a - 12},32`}
          fill={RED}
          opacity={opacity}
          className={animate ? "chevron-flow" : undefined}
          style={animate ? ({ "--rest": FLOW_REST[i], animationDelay: `${i * 0.25}s` } as CSSProperties) : undefined}
        />
      ))}
    </svg>
  );
}
