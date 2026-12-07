import type { ReactNode } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { fade, spring, STAGGER } from '../../lib/motion';
import './dashboard.css';

/**
 * Shared dashboard layout for both Homes: a 12-column grid of glass cards on a soft wash.
 * Wrap the page in `.cx-dash`, the grid in `.cx-dash__grid`, and each widget in a Cell.
 */
export function Cell({ span, i, children, className = '' }: { span: '3' | '4' | '5' | '7' | '8' | '12'; i: number; children: ReactNode; className?: string }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={`cx-dash__cell cx-dash__cell--${span} ${className}`}
      initial={{ opacity: 0, y: reduce ? 0 : 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={reduce ? fade : { ...spring, delay: i * STAGGER }}
    >
      {children}
    </motion.div>
  );
}
