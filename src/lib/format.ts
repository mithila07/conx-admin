import type { Metric, Tone } from '../types/contract';

const gbp0 = new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP', maximumFractionDigits: 0 });
const gbp2 = new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP', minimumFractionDigits: 2 });
const int = new Intl.NumberFormat('en-GB');
const pct1 = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 1 });

export function formatValue(value: number, unit: Metric['unit']): string {
  switch (unit) {
    case 'gbp':
      return Math.abs(value) >= 1000 || Number.isInteger(value) ? gbp0.format(value) : gbp2.format(value);
    case 'percent':
      return `${pct1.format(value)}%`;
    case 'days':
      return `${int.format(value)} ${Math.abs(value) === 1 ? 'day' : 'days'}`;
    default:
      return int.format(value);
  }
}

/** Unit-aware absolute difference, without sign: "9", "£120", "2.1 pts", "3 days". */
function formatDiff(diff: number, unit: Metric['unit']): string {
  const abs = Math.abs(diff);
  switch (unit) {
    case 'gbp':
      return gbp0.format(abs);
    case 'percent':
      return `${pct1.format(abs)} ${abs === 1 ? 'pt' : 'pts'}`;
    case 'days':
      return `${int.format(abs)} ${abs === 1 ? 'day' : 'days'}`;
    default:
      return int.format(abs);
  }
}

export type Delta = {
  direction: 'up' | 'down' | 'flat';
  /** Follows higherIsBetter: up isn't always good. */
  tone: Extract<Tone, 'success' | 'critical' | 'neutral'>;
  /** Always says what it's compared with: "+9 vs last week", "2 pts below group average". */
  label: string;
  /** For screen readers: "9 more than last week, better" */
  spoken: string;
};

/**
 * Builds the delta line for a metric.
 * Averages read as "above/below group average"; periods read as "+9 vs last week".
 */
export function getDelta(metric: Metric): Delta | null {
  const { value, compareValue, compareLabel, unit, higherIsBetter } = metric;
  if (value === null || compareValue === null) return null;

  const diff = value - compareValue;
  const isAverage = /average/i.test(compareLabel);
  const roundedZero = unit === 'percent' ? Math.abs(diff) < 0.05 : diff === 0;

  if (roundedZero) {
    return {
      direction: 'flat',
      tone: 'neutral',
      label: isAverage ? `In line with ${compareLabel}` : `No change vs ${compareLabel}`,
      spoken: isAverage ? `In line with ${compareLabel}` : `No change compared with ${compareLabel}`,
    };
  }

  const direction = diff > 0 ? 'up' : 'down';
  const better = higherIsBetter ? diff > 0 : diff < 0;
  const amount = formatDiff(diff, unit);
  const label = isAverage
    ? `${amount} ${diff > 0 ? 'above' : 'below'} ${compareLabel}`
    : `${diff > 0 ? '+' : '−'}${amount} vs ${compareLabel}`;

  return {
    direction,
    tone: better ? 'success' : 'critical',
    label,
    spoken: `${amount} ${diff > 0 ? 'more than' : 'less than'} ${compareLabel}, ${better ? 'better' : 'worse'}`,
  };
}

export const plural = (n: number, one: string, many = `${one}s`) => `${int.format(n)} ${n === 1 ? one : many}`;

export const formatCount = (n: number) => int.format(n);
export const formatGbp = (n: number) => gbp0.format(n);

/** Money that is owed, paid or refunded: always £ with 2 decimals ("£1,234.56"), never a raw number. */
export const formatMoney = (n: number) => gbp2.format(Number.isFinite(n) ? Math.round(n * 100) / 100 : 0);
