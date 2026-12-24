import type { Compare, Period } from '../types/contract';

/** Mock "today", so every sample number lines up with the brief's review date. */
export const TODAY = new Date('2026-12-03T09:00:00');

export const PRESET_LABELS: Record<Period['preset'], string> = {
  today: 'Today',
  'this-week': 'This week',
  'last-7': 'Last 7 days',
  'last-30': 'Last 30 days',
  'this-month': 'This month',
  custom: 'Custom range',
};

export const COMPARE_LABELS: Record<Compare, string> = {
  'group-average': 'Group average',
  'previous-period': 'Previous period',
  none: 'No comparison',
};

const pad = (n: number) => String(n).padStart(2, '0');
const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const addDays = (d: Date, n: number) => {
  const c = new Date(d);
  c.setDate(c.getDate() + n);
  return c;
};

export function presetRange(preset: Exclude<Period['preset'], 'custom'>, today = TODAY): Period {
  switch (preset) {
    case 'today':
      return { preset, from: iso(today), to: iso(today) };
    case 'this-week': {
      const monday = addDays(today, -((today.getDay() + 6) % 7));
      return { preset, from: iso(monday), to: iso(addDays(monday, 6)) };
    }
    case 'last-7':
      return { preset, from: iso(addDays(today, -6)), to: iso(today) };
    case 'last-30':
      return { preset, from: iso(addDays(today, -29)), to: iso(today) };
    case 'this-month': {
      const first = new Date(today.getFullYear(), today.getMonth(), 1);
      const last = new Date(today.getFullYear(), today.getMonth() + 1, 0);
      return { preset, from: iso(first), to: iso(last) };
    }
  }
}

const dayMonth = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });
const dayMonthYear = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

/** "30 Nov – 6 Dec 2026" */
export function formatRange(p: Pick<Period, 'from' | 'to'>): string {
  const from = new Date(`${p.from}T00:00:00`);
  const to = new Date(`${p.to}T00:00:00`);
  if (p.from === p.to) return dayMonthYear.format(from);
  return `${dayMonth.format(from)} – ${dayMonthYear.format(to)}`;
}

/** What "previous period" means for a preset, used in delta labels. */
export function previousLabel(preset: Period['preset']): string {
  switch (preset) {
    case 'today':
      return 'yesterday';
    case 'this-week':
      return 'last week';
    case 'this-month':
      return 'last month';
    default:
      return 'the previous period';
  }
}

/** A period label inside a sentence: "This week" becomes "this week"; "2 Nov – 15 Nov 2026" stays as it is. */
export const inSentence = (label: string) => label.charAt(0).toLowerCase() + label.slice(1);

/** The words every label uses for the page's period: "This week" and "last week". Lower-case the first with `inSentence`. */
export function periodWords(p: Period): { thisLabel: string; lastLabel: string } {
  const thisLabel = p.preset === 'custom' ? formatRange(p) : PRESET_LABELS[p.preset];
  const lastLabel = p.preset === 'last-7' ? 'the 7 days before' : p.preset === 'last-30' ? 'the 30 days before' : previousLabel(p.preset);
  return { thisLabel, lastLabel };
}

/* The period chosen last, kept for the session so every page opens on it. Storage can be blocked: then it's this week. */
const KEY = 'conx.period';
export function rememberPeriod(p: Period) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    /* Not remembered */
  }
}
/** The remembered period, when this page offers it. */
export function recalledPeriod(presets: Period['preset'][]): Period {
  try {
    const p = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as Period | null;
    if (p?.preset === 'custom' && /^\d{4}-\d\d-\d\d$/.test(p.from) && /^\d{4}-\d\d-\d\d$/.test(p.to)) return p;
    if (p && p.preset !== 'custom' && presets.includes(p.preset)) return presetRange(p.preset);
  } catch {
    /* Fall back to this week */
  }
  return presetRange('this-week');
}
