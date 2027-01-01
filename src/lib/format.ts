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

/** Within 5% either way is Steady (sample threshold, for Product to confirm). */
export const STEADY_PCT = 5;

export type Trend = {
  direction: 'up' | 'down' | 'flat';
  word: 'Growing' | 'Steady' | 'Falling';
  /** The size of the change: "+12%", or the difference when the previous value is under 5: "+1". */
  text: string;
  tone: Extract<Tone, 'success' | 'critical' | 'neutral'>;
};

/**
 * The one way a trend is worded. Always show the arrow and the word together, never colour alone.
 * `higherIsBetter`: false for money lost, null for no judgement. `format` writes a small difference.
 */
export function trendOf(current: number, previous: number, opts: { higherIsBetter?: boolean | null; format?: (n: number) => string } = {}): Trend {
  const { higherIsBetter = true, format = (n: number) => int.format(n) } = opts;
  const diff = current - previous;
  const pct = previous === 0 ? (diff === 0 ? 0 : Math.sign(diff) * Infinity) : (diff / Math.abs(previous)) * 100;
  const direction = Math.abs(pct) <= STEADY_PCT ? 'flat' : diff > 0 ? 'up' : 'down';
  const sign = diff > 0 ? '+' : '−';
  const shown = Math.round(Math.abs(pct));
  const text = diff === 0 ? 'no change' : previous >= 5 ? (shown === 0 ? 'under 1%' : `${sign}${int.format(shown)}%`) : `${sign}${format(Math.abs(diff))}`;
  const better = higherIsBetter === null || direction === 'flat' ? null : higherIsBetter ? diff > 0 : diff < 0;
  return { direction, word: direction === 'flat' ? 'Steady' : diff > 0 ? 'Growing' : 'Falling', text, tone: better === null ? 'neutral' : better ? 'success' : 'critical' };
}

export type Delta = {
  direction: 'up' | 'down' | 'flat';
  /** Follows higherIsBetter: up isn't always good. */
  tone: Extract<Tone, 'success' | 'critical' | 'neutral'>;
  /** Always says what it's compared with: "Growing +30% vs last week", "2 pts below group average". */
  label: string;
  /** For screen readers: "9 more than last week, better" */
  spoken: string;
};

/**
 * Builds the delta line for a metric.
 * Averages read as "above/below group average"; periods read as "Growing +30% vs last week".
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
      label: isAverage ? `In line with ${compareLabel}` : `Steady, no change vs ${compareLabel}`,
      spoken: isAverage ? `In line with ${compareLabel}` : `No change compared with ${compareLabel}`,
    };
  }

  const better = higherIsBetter ? diff > 0 : diff < 0;
  const amount = formatDiff(diff, unit);
  if (!isAverage) {
    const t = trendOf(value, compareValue, { higherIsBetter });
    // A rate changes in points: a percentage of a percentage misleads
    const size = unit === 'percent' ? `${diff > 0 ? '+' : '−'}${amount}` : t.text;
    return { direction: t.direction, tone: t.tone, label: `${t.word} ${size} vs ${compareLabel}`, spoken: `${t.word}, ${amount} ${diff > 0 ? 'more than' : 'less than'} ${compareLabel}` };
  }

  return {
    direction: diff > 0 ? 'up' : 'down',
    tone: better ? 'success' : 'critical',
    label: `${amount} ${diff > 0 ? 'above' : 'below'} ${compareLabel}`,
    spoken: `${amount} ${diff > 0 ? 'more than' : 'less than'} ${compareLabel}, ${better ? 'better' : 'worse'}`,
  };
}

export const plural = (n: number, one: string, many = `${one}s`) => `${int.format(n)} ${n === 1 ? one : many}`;

export const formatCount = (n: number) => int.format(n);
export const formatGbp = (n: number) => gbp0.format(n);

/** Money that is owed, paid or refunded: always £ with 2 decimals ("£1,234.56"), never a raw number. */
export const formatMoney = (n: number) => gbp2.format(Number.isFinite(n) ? Math.round(n * 100) / 100 : 0);

export const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
