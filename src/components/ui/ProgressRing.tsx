import type { ReactNode } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { springFill } from '../../lib/motion';

type Props = {
  /** 0 to 1 */
  value: number;
  size?: number;
  stroke?: number;
  children?: ReactNode;
  label: string;
};

/** Progress ring. Fills on a critically damped spring from wherever it was. Violet is progress, not success. */
export function ProgressRing({ value, size = 72, stroke = 7, children, label }: Props) {
  const reduce = useReducedMotion();
  const r = (size - stroke) / 2;
  const clamped = Math.max(0, Math.min(1, value));

  return (
    <div
      className="cx-ring"
      style={{ width: size, height: size, position: 'relative', flexShrink: 0 }}
      role="img"
      aria-label={label}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ transform: 'rotate(-90deg)' }}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} style={{ stroke: 'var(--conx-border-secondary)' }} />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          style={{ stroke: 'var(--conx-primary)' }}
          initial={{ pathLength: reduce ? clamped : 0 }}
          animate={{ pathLength: clamped }}
          transition={reduce ? { duration: 0 } : springFill}
        />
      </svg>
      {children && (
        <div
          aria-hidden="true"
          style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', textAlign: 'center' }}
        >
          {children}
        </div>
      )}
    </div>
  );
}
