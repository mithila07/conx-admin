import type { ReportId, ReportWeek } from '../types/contract';

/*
 * The rules for Reports (reports-design.md). Home shows this week; Reports answer the longer
 * questions. Every report has one period control and one comparison, and works from the same
 * weekly figures, so the headline tiles and the charts always agree.
 */

export type ReportPreset = 'last-4-weeks' | 'last-3-months' | 'last-12-months' | 'this-year' | 'custom';
export type ReportCompare = 'previous-period' | 'group-average' | 'none';
export type ReportPeriod = { preset: ReportPreset; from: string; to: string };

export const REPORT_PRESETS: { value: ReportPreset; label: string }[] = [
  { value: 'last-4-weeks', label: 'Last 4 weeks' },
  { value: 'last-3-months', label: 'Last 3 months' },
  { value: 'last-12-months', label: 'Last 12 months' },
  { value: 'this-year', label: 'This year' },
  { value: 'custom', label: 'Custom range' },
];

export const REPORT_COMPARE: { value: ReportCompare; label: string }[] = [
  { value: 'previous-period', label: 'Previous period' },
  { value: 'group-average', label: 'Group average' },
  { value: 'none', label: 'No comparison' },
];

export const REPORTS: { id: ReportId; title: string; question: string; icon: string; ready: boolean }[] = [
  { id: 'money', title: 'Money', question: 'What did we earn, from which services, and what did we lose?', icon: 'coins', ready: true },
  { id: 'clinical-quality', title: 'Clinical quality', question: 'Are patients seen on time, do they turn up, and is the work recorded?', icon: 'shield-check', ready: true },
  { id: 'health-assessments', title: 'Health assessments', question: 'Who uses our health checks, and what do they show?', icon: 'heart-rate', ready: true },
  { id: 'feedback', title: 'Patient feedback', question: 'What do patients say about us?', icon: 'comment', ready: false },
  { id: 'group', title: 'Compared with your group', question: 'How does this branch compare with the group average?', icon: 'chart-histogram', ready: true },
];

const DAY = 86400000;
const iso = (d: Date) => d.toISOString().slice(0, 10);
const parse = (s: string) => new Date(`${s}T00:00:00Z`);

/** The last full week in the data ends on this Sunday. */
export function periodFor(preset: Exclude<ReportPreset, 'custom'>, weeks: ReportWeek[]): ReportPeriod {
  const lastStart = parse(weeks[weeks.length - 1].week);
  const to = iso(new Date(lastStart.getTime() + 6 * DAY));
  const back = (n: number) => iso(new Date(lastStart.getTime() - (n - 1) * 7 * DAY));
  switch (preset) {
    case 'last-4-weeks':
      return { preset, from: back(4), to };
    case 'last-3-months':
      return { preset, from: back(13), to };
    case 'last-12-months':
      return { preset, from: back(52), to };
    case 'this-year':
      return { preset, from: `${to.slice(0, 4)}-01-01`, to };
  }
}

/** Weeks that start inside the period, and the same number of weeks just before it. */
export function windowOf(weeks: ReportWeek[], p: ReportPeriod) {
  const cur = weeks.filter((w) => w.week >= p.from && w.week <= p.to);
  if (p.preset === 'this-year') {
    // A year compares with the same weeks of the year before
    const lastYear = (s: string) => `${Number(s.slice(0, 4)) - 1}${s.slice(4)}`;
    const prev = weeks.filter((w) => w.week >= lastYear(p.from) && w.week <= lastYear(p.to));
    return { cur, prev };
  }
  const first = weeks.indexOf(cur[0]);
  const prev = first > 0 ? weeks.slice(Math.max(0, first - cur.length), first) : [];
  return { cur, prev };
}

/** Weekly points for up to 16 weeks; monthly beyond that. */
export const isMonthly = (cur: ReportWeek[]) => cur.length > 16;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const short = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });

export function buckets(cur: ReportWeek[]): { label: string; long: string; weeks: ReportWeek[] }[] {
  if (!isMonthly(cur)) return cur.map((w) => ({ label: short.format(parse(w.week)), long: `Week of ${short.format(parse(w.week))}`, weeks: [w] }));
  const by = new Map<string, ReportWeek[]>();
  cur.forEach((w) => {
    const k = w.week.slice(0, 7);
    by.set(k, [...(by.get(k) ?? []), w]);
  });
  return [...by.entries()].map(([k, ws]) => ({ label: MONTHS[Number(k.slice(5)) - 1], long: `${MONTHS[Number(k.slice(5)) - 1]} ${k.slice(0, 4)}`, weeks: ws }));
}

export const sum = (ws: ReportWeek[], f: (w: ReportWeek) => number) => ws.reduce((n, w) => n + f(w), 0);
export const mean = (ws: ReportWeek[], f: (w: ReportWeek) => number) => (ws.length ? sum(ws, f) / ws.length : 0);
export const income = (w: ReportWeek) => w.onlineGbp + w.inPharmacyGbp;
export const lostOf = (w: ReportWeek) => Object.values(w.lost).reduce((a, b) => a + b, 0);
export const dnaRate = (ws: ReportWeek[]) => (sum(ws, (w) => w.appointments) ? (sum(ws, (w) => w.dna) / sum(ws, (w) => w.appointments)) * 100 : 0);
export const savedRate = (ws: ReportWeek[]) => (sum(ws, (w) => w.attended) ? (sum(ws, (w) => w.saved) / sum(ws, (w) => w.attended)) * 100 : 0);
export const outcomeRate = (ws: ReportWeek[]) => (sum(ws, (w) => w.attended) ? (sum(ws, (w) => w.outcome) / sum(ws, (w) => w.attended)) * 100 : 0);

export const round1 = (n: number) => Math.round(n * 10) / 10;

const RANGE = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
export const rangeText = (p: ReportPeriod) => `${RANGE.format(parse(p.from))} – ${RANGE.format(parse(p.to))}`;
export const presetLabel = (p: ReportPeriod) => REPORT_PRESETS.find((x) => x.value === p.preset)!.label;

/** "last 3 months" inside a sentence; a custom range stays as dates. */
export const periodWords = (p: ReportPeriod) => (p.preset === 'custom' ? rangeText(p) : presetLabel(p).toLowerCase());
export const previousWords = (p: ReportPeriod) =>
  p.preset === 'this-year' ? 'the same weeks last year' : p.preset === 'custom' ? 'the weeks before' : `the ${presetLabel(p).toLowerCase().replace('last ', '')} before`;

/** CSV of a chart's table, every chart in one file. */
export function reportCsv(tables: { title: string; columns: string[]; rows: (string | number)[][] }[]) {
  const cell = (v: string | number) => {
    const s = String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return tables.map((t) => [cell(t.title), t.columns.map(cell).join(','), ...t.rows.map((r) => r.map(cell).join(','))].join('\r\n')).join('\r\n\r\n');
}
