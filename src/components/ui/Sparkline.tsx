import { useId, useMemo, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import './sparkline.css';

/**
 * A small trend curve: smooth line, soft gradient fill, drawn left to right.
 * Adapted from the 21st.dev "KPI Stat Card" sparkline. The colour comes from the parent's
 * `color` (a soft-palette ink set in CSS), so no colour lives here.
 * Pointer or arrow keys show each point's value.
 */
type Props = {
  values: number[];
  /** Says what the curve covers: "Consultations, last 8 weeks". */
  label: string;
  /** Labels for each point, oldest first: "w/c 12 Oct". */
  pointLabels?: string[];
  format?: (n: number) => string;
};

const W = 240;
const H = 56;
const PAD_T = 6;
const PAD_B = 4;

/** Catmull-Rom to cubic Bézier: passes through every point, no overshoot at the ends. */
function smoothPath(pts: { x: number; y: number }[]) {
  if (!pts.length) return '';
  let d = `M ${pts[0].x} ${pts[0].y}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] ?? p2;
    d += ` C ${p1.x + (p2.x - p0.x) / 6} ${p1.y + (p2.y - p0.y) / 6}, ${p2.x - (p3.x - p1.x) / 6} ${p2.y - (p3.y - p1.y) / 6}, ${p2.x} ${p2.y}`;
  }
  return d;
}

export function Sparkline({ values, label, pointLabels, format = String }: Props) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const reduce = useReducedMotion();
  const [hover, setHover] = useState<number | null>(null);

  const points = useMemo(() => {
    if (values.length < 2) return [];
    const min = Math.min(...values);
    const max = Math.max(...values);
    const span = max - min || 1;
    return values.map((v, i) => ({
      x: (i / (values.length - 1)) * W,
      y: PAD_T + (1 - (v - min) / span) * (H - PAD_T - PAD_B),
    }));
  }, [values]);

  if (!points.length) return null;

  const line = smoothPath(points);
  const area = `${line} L ${W} ${H} L 0 ${H} Z`;
  const last = points[points.length - 1];
  const hp = hover !== null ? points[hover] : null;

  const onPointer = (e: PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.min(Math.max((e.clientX - rect.left) / rect.width, 0), 1);
    setHover(Math.round(ratio * (values.length - 1)));
  };

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') {
      if (e.key === 'Escape') setHover(null);
      return;
    }
    e.preventDefault();
    const dir = e.key === 'ArrowRight' ? 1 : -1;
    setHover((h) => Math.min(Math.max((h ?? (dir > 0 ? -1 : values.length)) + dir, 0), values.length - 1));
  };

  const spoken = `${label}: ${values.map(format).join(', ')}`;

  return (
    <div
      className="cx-spark"
      role="img"
      tabIndex={0}
      aria-label={`${spoken}. Use the arrow keys to read each point.`}
      onPointerMove={onPointer}
      onPointerLeave={() => setHover(null)}
      onKeyDown={onKey}
      onBlur={() => setHover(null)}
    >
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id={`${uid}-fill`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="currentColor" stopOpacity={0.28} />
            <stop offset="100%" stopColor="currentColor" stopOpacity={0} />
          </linearGradient>
          <clipPath id={`${uid}-reveal`}>
            <motion.rect
              x={-4}
              y={-8}
              height={H + 16}
              initial={{ width: reduce ? W + 8 : 0 }}
              animate={{ width: W + 8 }}
              transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1], delay: 0.1 }}
            />
          </clipPath>
        </defs>
        <g clipPath={`url(#${uid}-reveal)`}>
          <path d={area} fill={`url(#${uid}-fill)`} />
          <path d={line} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        </g>
      </svg>
      {/* End point and hover point are HTML, so they stay round when the SVG stretches */}
      <span className="cx-spark__dot is-end" style={{ left: `${(last.x / W) * 100}%`, top: `${(last.y / H) * 100}%` }} />
      {hp && hover !== null && (
        <>
          <span className="cx-spark__rule" style={{ left: `${(hp.x / W) * 100}%` }} />
          <span className="cx-spark__dot" style={{ left: `${(hp.x / W) * 100}%`, top: `${(hp.y / H) * 100}%` }} />
          <span className="cx-spark__tip cx-num" style={{ left: `${Math.min(Math.max((hp.x / W) * 100, 14), 86)}%` }}>
            {pointLabels?.[hover] && <span className="cx-spark__tip-label">{pointLabels[hover]}</span>}
            {format(values[hover])}
          </span>
        </>
      )}
    </div>
  );
}
