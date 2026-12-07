import { useEffect, useRef } from 'react';
import { animate, useReducedMotion } from 'motion/react';

type Props = {
  value: number;
  format: (n: number) => string;
  /** Decimal places kept while counting, so 12.4% doesn't flicker through integers. */
  decimals?: number;
};

/**
 * Counts up once on first show, then rolls from the number on screen to the new one
 * when the branch or period changes. Interruptible: a new value starts from wherever
 * the old animation got to. Screen readers get the final value only.
 */
export function CountUp({ value, format, decimals = 0 }: Props) {
  const ref = useRef<HTMLSpanElement>(null);
  const shown = useRef<number | null>(null);
  const reduce = useReducedMotion();

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const from = shown.current ?? 0;
    if (reduce || from === value) {
      shown.current = value;
      el.textContent = format(value);
      return;
    }
    const first = shown.current === null;
    const factor = 10 ** decimals;
    const controls = animate(from, value, {
      duration: first ? 0.6 : 0.35,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (v) => {
        shown.current = v;
        el.textContent = format(Math.round(v * factor) / factor);
      },
      onComplete: () => {
        shown.current = value;
        el.textContent = format(value);
      },
    });
    return () => controls.stop();
  }, [value, format, decimals, reduce]);

  return (
    <>
      <span ref={ref} className="cx-num" aria-hidden="true">
        {format(value)}
      </span>
      <span className="cx-visually-hidden">{format(value)}</span>
    </>
  );
}
