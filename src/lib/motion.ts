/**
 * Motion presets, after Apple's fluid-interface guidance:
 * critically damped springs by default (no overshoot), animate from the current value,
 * interruptible, and a plain cross-fade when the user asks for reduced motion.
 */
import type { Transition } from 'motion/react';

/** Default UI spring: damping 1.0, response ~0.35 s. Moves, markers, rings. */
export const spring: Transition = { type: 'spring', bounce: 0, duration: 0.35 };

/** Faster spring for small things: chevrons, ticks, tile press. */
export const springFast: Transition = { type: 'spring', bounce: 0, duration: 0.22 };

/** Progress that fills (rings, bars). Slightly longer so the change is readable. */
export const springFill: Transition = { type: 'spring', bounce: 0, duration: 0.7 };

/** Fade used for content swaps, and for everything when reduced motion is on. */
export const fade: Transition = { duration: 0.18, ease: [0.22, 1, 0.36, 1] };

/** Stagger between list rows or chart bars appearing. */
export const STAGGER = 0.04;
