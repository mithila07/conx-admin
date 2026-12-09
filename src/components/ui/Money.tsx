import { useRef, type ReactNode } from 'react';
import { Tooltip } from '@astryxdesign/core/Tooltip';
import NumberFlow, { type NumberFlowProps } from '@number-flow/react';
import './money.css';

type Format = NonNullable<NumberFlowProps['format']>;

const GBP0: Format = { style: 'currency', currency: 'GBP', maximumFractionDigits: 0 };
const GBP2: Format = { style: 'currency', currency: 'GBP', minimumFractionDigits: 2, maximumFractionDigits: 2 };

/**
 * A £ figure that rolls digit by digit (NumberFlow) when the branch or period changes.
 * NumberFlow honours reduced motion on its own and exposes the final value to screen readers.
 */
export function Gbp({ value, pence = false, className = '' }: { value: number; pence?: boolean; className?: string }) {
  return (
    <NumberFlow
      className={`cx-gbp cx-num ${className}`}
      value={value}
      locales="en-GB"
      format={pence ? GBP2 : GBP0}
      spinTiming={{ duration: 650, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }}
      transformTiming={{ duration: 650, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }}
    />
  );
}

/** A plain rolling number, for percentages and counts beside £ figures. */
export function Num({ value, suffix, decimals = 0, className = '' }: { value: number; suffix?: string; decimals?: number; className?: string }) {
  return (
    <NumberFlow
      className={`cx-num ${className}`}
      value={value}
      locales="en-GB"
      format={{ maximumFractionDigits: decimals, minimumFractionDigits: decimals }}
      suffix={suffix}
    />
  );
}

/**
 * Every £ shows how it was worked out. The figure is a real button, so the explanation
 * opens on hover and on keyboard focus, in an Astryx tooltip anchored to it.
 */
export function Basis({ basis, children, label, className = '' }: { basis: ReactNode; children: ReactNode; label?: string; className?: string }) {
  const ref = useRef<HTMLButtonElement>(null);
  // Sibling mode (anchorRef): Tooltip doesn't wrap the button in a <div>, so Basis can sit inside a sentence
  return (
    <>
      <button type="button" ref={ref} className={`cx-basis ${className}`} aria-label={label}>
        {children}
      </button>
      <Tooltip anchorRef={ref} content={basis} />
    </>
  );
}
