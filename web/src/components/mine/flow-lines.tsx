import { cn } from "@/lib/utils"

/**
 * FlowLines: decorative inline SVG of stepped, rounded connector routes, in the
 * spirit of cantor8.io's "flow" graphic. Pure SVG (no image): stroked paths with
 * rounded corners baked into the geometry.
 *
 * Most routes are faint white hairlines (inherit `currentColor`); ONE route +
 * pulse use the Kideco `--signal` red, keeping red a sparing accent. Two pulses
 * travel the routes via the `.flow-pulse` keyframe (index.css).
 *
 * Drop as the first child of a `relative` dark panel; it is `aria-hidden` and
 * `pointer-events-none`, so real content layered above stays interactive.
 */

type Point = readonly [number, number]

/** Build an SVG path `d` from a polyline, rounding each interior corner by `r`. */
function roundedPath(points: readonly Point[], r: number): string {
  if (points.length < 2) return ""
  const [first] = points
  let d = `M ${first[0]} ${first[1]}`
  for (let i = 1; i < points.length - 1; i++) {
    const [px, py] = points[i - 1]
    const [cx, cy] = points[i]
    const [nx, ny] = points[i + 1]
    // Entry/exit points pulled back from the corner by min(r, half-segment).
    const inLen = Math.hypot(cx - px, cy - py)
    const outLen = Math.hypot(nx - cx, ny - cy)
    const ri = Math.min(r, inLen / 2, outLen / 2)
    const ex = cx - ((cx - px) / inLen) * ri
    const ey = cy - ((cy - py) / inLen) * ri
    const sx = cx + ((nx - cx) / outLen) * ri
    const sy = cy + ((ny - cy) / outLen) * ri
    d += ` L ${ex.toFixed(1)} ${ey.toFixed(1)} Q ${cx} ${cy} ${sx.toFixed(1)} ${sy.toFixed(1)}`
  }
  const last = points[points.length - 1]
  d += ` L ${last[0]} ${last[1]}`
  return d
}

/** A route + its echo (a parallel copy offset diagonally for the doubled look). */
const ROUTES: { points: Point[]; accent?: boolean }[] = [
  {
    points: [
      [360, -30],
      [360, 80],
      [420, 80],
      [420, 200],
      [480, 200], // exit right
    ],
  },
  {
    accent: true,
    points: [
      [-30, 480], // enter left higher up
      [180, 480],
      [180, 600],
      [320, 600],
      [320, 850], // exit bottom
    ],
  },
  {
    points: [
      [360, -30],
      [360, 50],
      [450, 50],
      [450, 180],
      [480, 180], // exit right
    ],
  },
]

const ECHO: Point = [14, 14]
const RADIUS = 26

const LABELS: { at: Point; text: string }[] = [
  { at: [370, 72], text: "INGEST" },
  { at: [190, 592], text: "SCORE" },
]

export function FlowLines({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 480 800"
      preserveAspectRatio="xMidYMid slice"
      className={cn(
        "pointer-events-none absolute inset-0 size-full text-primary-foreground",
        "[mask-image:linear-gradient(to_bottom,transparent,black_5%,black_95%,transparent),linear-gradient(to_right,transparent,black_5%,black_95%,transparent)]",
        className
      )}
    >
      {ROUTES.map((route, i) => {
        const d = roundedPath(route.points, RADIUS)
        const echo = roundedPath(
          route.points.map(([x, y]) => [x + ECHO[0], y + ECHO[1]] as Point),
          RADIUS
        )
        const strokeMain = route.accent ? "var(--signal)" : "currentColor"
        const strokeEcho = "currentColor" // Keep echo faint white always

        return (
          <g key={i} fill="none">
            {/* echo (fainter) */}
            <path
              d={echo}
              stroke={strokeEcho}
              strokeWidth={0.3}
              opacity={route.accent ? 0.12 : 0.08}
            />
            {/* main line */}
            <path
              d={d}
              stroke={strokeMain}
              strokeWidth={0.4}
              opacity={route.accent ? 0.5 : 0.16}
            />
          </g>
        )
      })}

      {/* Travelling pulses: animated via pure CSS keyframes. */}
      <path
        d={roundedPath(ROUTES[0].points, RADIUS)}
        fill="none"
        stroke="currentColor"
        strokeWidth={0.8}
        strokeLinecap="round"
        strokeDasharray="80 2000"
        className="flow-pulse"
        style={{ "--pulse-color": "currentColor" } as React.CSSProperties}
      />
      <path
        d={roundedPath(ROUTES[1].points, RADIUS)}
        fill="none"
        stroke="var(--signal)"
        strokeWidth={0.8}
        strokeLinecap="round"
        strokeDasharray="80 2000"
        className="flow-pulse"
        style={{ animationDelay: "2.4s", "--pulse-color": "var(--signal)" } as React.CSSProperties}
      />
      <path
        d={roundedPath(ROUTES[2].points, RADIUS)}
        fill="none"
        stroke="currentColor"
        strokeWidth={0.8}
        strokeLinecap="round"
        strokeDasharray="80 2000"
        className="flow-pulse"
        style={{ animationDelay: "1.4s" }}
      />

      {/* Pipeline labels, anchored at route nodes. */}
      {LABELS.map((l) => (
        <text
          key={l.text}
          x={l.at[0]}
          y={l.at[1]}
          className="font-mono uppercase"
          fill="currentColor"
          fontSize={11}
          letterSpacing={1.5}
          opacity={0.6}
        >
          {l.text}
        </text>
      ))}
    </svg>
  )
}
