import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link, useOutletContext, useParams, useSearchParams } from 'react-router-dom';
import { DateRangeInput } from '@astryxdesign/core/DateRangeInput';
import { DropdownMenu } from '@astryxdesign/core/DropdownMenu';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { Selector } from '@astryxdesign/core/Selector';
import type { LoadState, Metric, PmHome, ReportId, ReportsData, ReportWeek } from '../../../types/contract';
import { ChartCard } from '../../../components/data/ChartCard';
import { OpportunityList } from '../../../components/data/OpportunityList';
import { ComparisonBarChart, TrendLineChart, type SeriesInk } from '../../../components/data/charts';
import { StatTile } from '../../../components/data/StatTile';
import { Icon } from '../../../components/ui/Icon';
import { SettingsLink } from '../../../components/ui/SettingsLink';
import { EmptyView, ErrorView, SampleDataNote, Skeleton } from '../../../components/ui/States';
import { formatCount, formatGbp, formatMoney, formatValue } from '../../../lib/format';
import { sickNotesActive } from '../../../lib/addons';
import { downloadText } from '../../../lib/payments';
import {
  REPORTS,
  REPORT_COMPARE,
  REPORT_PRESETS,
  buckets,
  dnaRate,
  income,
  isMonthly,
  lostOf,
  mean,
  outcomeRate,
  periodFor,
  periodWords,
  presetLabel,
  previousWords,
  rangeText,
  reportCsv,
  round1,
  savedRate,
  sum,
  windowOf,
  type ReportCompare,
  type ReportPeriod,
  type ReportPreset,
} from '../../../lib/reports';
import { sampleBranches } from '../../../lib/sample';
import { useMock } from '../../../lib/useMock';
import type { PmContext } from '../PmLayout';
import '../patients.css';
import './reports.css';

const CONX_UNSAVED = 'https://conx.example.com/consultations?saved=no';
const pct = (n: number) => `${round1(n)}%`;
const days = (n: number) => `${round1(n)} ${round1(n) === 1 ? 'day' : 'days'}`;
const change = (a: number, b: number) => (b ? Math.round(((a - b) / b) * 100) : 0);

/** A chart, its table and its finding. Drawn only when there are enough points to mean something. */
type ChartSpec = {
  id: string;
  title: string;
  subtitle: string;
  kind: 'trend' | 'bars';
  trend?: { label: string; value: number; compare?: number }[];
  bars?: { name: string; value: number; compare: number }[];
  valueLabel: string;
  compareLabel?: string;
  format?: (n: number) => string;
  ink?: SeriesInk;
  table: { columns: string[]; rows: (string | number)[][] };
  footer?: ReactNode;
  source?: string;
  points?: number;
  minPoints?: number;
};

type Built = { tiles: Metric[]; charts: ChartSpec[]; extra?: ReactNode };

/** Reports: the index of report cards, or one report (reports-design.md). */
export function ReportsPage() {
  const { id } = useParams();
  const { branchId } = useOutletContext<PmContext>();
  const { state, data, retry } = useMock<ReportsData>('reports', branchId);
  const [params, setParams] = useSearchParams();
  const branch = sampleBranches.find((b) => b.id === branchId)?.name ?? 'This branch';
  const report = REPORTS.find((r) => r.id === id);

  // Period and comparison live in the URL, so Exit settings comes back to the same view
  const preset = (REPORT_PRESETS.find((p) => p.value === params.get('p'))?.value ?? 'last-3-months') as ReportPreset;
  const compare = (REPORT_COMPARE.find((c) => c.value === params.get('c'))?.value ?? 'previous-period') as ReportCompare;
  const period: ReportPeriod | null = data
    ? preset === 'custom' && params.get('from') && params.get('to')
      ? { preset, from: params.get('from')!, to: params.get('to')! }
      : periodFor(preset === 'custom' ? 'last-3-months' : preset, data.weeks)
    : null;
  const set = (c: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    Object.entries(c).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    setParams(next, { replace: true });
  };

  useEffect(() => {
    document.title = `${report ? `${report.title} · ` : ''}Reports · ConX admin`;
  }, [report]);

  if (id && !report) {
    return (
      <div className="cx-pt cx-rp">
        <div className="cx-pt__card">
          <EmptyView icon="search" title="No report at this address" body="It may have moved." action={<Link to="/pm/reports" className="cx-link">All reports</Link>} />
        </div>
      </div>
    );
  }

  const controls = (
    <div className="cx-rp__controls" role="group" aria-label="Period and comparison">
      <Selector label="Period" isLabelHidden value={preset} width="10.5rem" onChange={(v: string) => set({ p: v === 'last-3-months' ? null : v, ...(v !== 'custom' ? { from: null, to: null } : {}) })} options={REPORT_PRESETS.filter((p) => p.value !== 'custom' || id).map((p) => ({ value: p.value, label: p.label }))} />
      {preset === 'custom' && period ? (
        <DateRangeInput label="Dates" isLabelHidden value={{ start: period.from, end: period.to } as never} onChange={(r) => r && (r as { start: string; end: string }).start && set({ from: (r as { start: string }).start, to: (r as { end: string }).end })} />
      ) : (
        period && <span className="cx-rp__dates cx-num">{rangeText(period)}</span>
      )}
      {id && id !== 'group' && (
        <span className="cx-rp__compare">
          <span aria-hidden="true">Compare with</span>
          <Selector label="Compare with" isLabelHidden width="10.5rem" value={compare} onChange={(v: string) => set({ c: v === 'previous-period' ? null : v })} options={REPORT_COMPARE.map((c) => ({ value: c.value, label: c.label }))} />
        </span>
      )}
    </div>
  );

  if (!report) return <ReportIndex state={state} data={data} period={period} branch={branch} retry={retry} controls={controls} />;

  return <Report id={report.id} title={report.title} question={report.question} state={state} data={data} period={period} compare={compare} branch={branch} retry={retry} controls={controls} />;
}

/* ---------------- Index ---------------- */

function ReportIndex({ state, data, period, branch, retry, controls }: { state: LoadState; data: ReportsData | null; period: ReportPeriod | null; branch: string; retry: () => void; controls: ReactNode }) {
  const [search] = useSearchParams();
  const qs = search.toString() ? `?${search.toString()}` : '';
  const head = (rid: ReportId): { value: string; line: string } | null => {
    if (!data || !period) return null;
    const { cur } = windowOf(data.weeks, period);
    switch (rid) {
      case 'money':
        return { value: formatGbp(sum(cur, income)), line: `earned, ${periodWords(period)}` };
      case 'clinical-quality':
        return { value: pct(dnaRate(cur)), line: 'no-shows' };
      case 'health-assessments':
        return { value: formatCount(sum(cur, (w) => w.assessments)), line: 'health assessments' };
      case 'group': {
        const r = data.group.branches.findIndex((b) => b.current) + 1;
        return { value: `${r} of ${data.group.branches.length}`, line: 'your branches, by quality score' };
      }
      default:
        return null;
    }
  };
  return (
    <div className="cx-pt cx-rp">
      <div className="cx-page-header">
        <div className="cx-page-header__text">
          <h1 className="cx-page-header__title">Reports</h1>
          <p className="cx-page-header__subtitle">{branch} · How the branch is trending, where it’s slipping, and how it compares with your group</p>
        </div>
        <div className="cx-page-header__controls">{controls}</div>
      </div>
      {state === 'error' ? (
        <div className="cx-pt__card">
          <ErrorView what="Reports" onRetry={retry} />
        </div>
      ) : (
        <ul className="cx-rp__cards">
          {REPORTS.map((r) => {
            const h = head(r.id);
            const body = (
              <>
                <span className="cx-rp__icon" aria-hidden="true">
                  <Icon name={r.icon} size={16} />
                </span>
                <span className="cx-rp__name">{r.title}</span>
                <span className="cx-rp__q">{r.question}</span>
                {!r.ready ? (
                  <span className="cx-rp__none">Not set up yet: ConX doesn’t collect patient feedback.</span>
                ) : state === 'loading' || !h ? (
                  <span className="cx-rp__fig">
                    <Skeleton width="40%" height={20} />
                  </span>
                ) : (
                  <span className="cx-rp__fig">
                    <strong className="cx-num">{h.value}</strong> {h.line}
                  </span>
                )}
              </>
            );
            return (
              <li key={r.id}>
                {r.ready ? (
                  <Link to={`/pm/reports/${r.id}${qs}`} className="cx-rp__card">
                    {body}
                    <Icon name="arrow-right" size={14} className="cx-rp__go" />
                  </Link>
                ) : (
                  <div className="cx-rp__card is-off">{body}</div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <footer className="cx-pt__footer">
        <SampleDataNote />
      </footer>
    </div>
  );
}

/* ---------------- One report ---------------- */

type ReportProps = { id: ReportId; title: string; question: string; state: LoadState; data: ReportsData | null; period: ReportPeriod | null; compare: ReportCompare; branch: string; retry: () => void; controls: ReactNode };

function Report({ id, title, question, state, data, period, compare, branch, retry, controls }: ReportProps) {
  const [tab, setTab] = useState<'demographics' | 'bmi' | 'cardio' | 'metabolic'>('demographics');
  const built = useMemo<Built | null>(() => {
    if (!data || !period || state !== 'ready') return null;
    switch (id) {
      case 'money':
        return money(data, period, compare);
      case 'clinical-quality':
        return clinical(data, period, compare);
      case 'health-assessments':
        return health(data, period, compare, tab);
      case 'group':
        return group(data, period);
      default:
        return null;
    }
  }, [id, data, period, compare, state, tab]);

  const exportCsv = () => {
    if (!built || !period) return;
    downloadText(`${id}-${period.from}-to-${period.to}.csv`, reportCsv(built.charts.map((c) => ({ title: c.title, ...c.table }))));
  };
  const periodLabel = period ? (period.preset === 'custom' ? rangeText(period) : presetLabel(period)) : '';

  return (
    <div className="cx-pt cx-rp">
      <div className="cx-page-header">
        <div className="cx-page-header__text">
          <Link to={{ pathname: '/pm/reports', search: window.location.search }} className="cx-rp__back">
            <Icon name="angle-small-left" size={14} /> Reports
          </Link>
          <h1 className="cx-page-header__title">{title}</h1>
          <p className="cx-page-header__subtitle">
            {branch} · {question}
          </p>
        </div>
        <div className="cx-page-header__controls">
          {controls}
          <DropdownMenu
            hasChevron
            button={{ label: 'Export', variant: 'secondary', icon: <Icon name="download" size={14} />, isDisabled: !built }}
            items={[
              { label: 'Download as CSV', description: 'Every chart’s figures, as on screen', onClick: exportCsv },
              { label: 'Download as PDF', description: 'Print this page, then save as PDF', onClick: () => window.print() },
            ]}
          />
        </div>
      </div>

      {id === 'health-assessments' && state !== 'error' && state !== 'empty' && (
        <SegmentedControl label="Health assessments" value={tab} onChange={(v) => setTab(v as typeof tab)}>
          <SegmentedControlItem value="demographics" label="Demographics" />
          <SegmentedControlItem value="bmi" label="BMI" />
          <SegmentedControlItem value="cardio" label="Cardio" />
          <SegmentedControlItem value="metabolic" label="Metabolic" />
        </SegmentedControl>
      )}

      {state === 'error' ? (
        <div className="cx-pt__card">
          <ErrorView what={title} onRetry={retry} />
        </div>
      ) : state === 'empty' ? (
        <div className="cx-pt__card">
          {id === 'health-assessments' ? (
            <EmptyView icon="heart-rate" title="No health assessments in this period" body="Patients take them on your website. They appear here as soon as the first one is done." />
          ) : (
            <EmptyView icon="chart-histogram" title="Nothing to report for this period yet" body="Try a longer period." />
          )}
        </div>
      ) : (
        <>
          <div className={`cx-rp__tiles ${built && built.tiles.length === 3 ? 'is-three' : ''}`}>
            {(built?.tiles ?? Array.from({ length: 4 }, () => null)).map((m, i) => (
              <StatTile key={m?.id ?? i} metric={m} periodLabel={periodLabel} state={built ? 'ready' : 'loading'} fallbackLabel=" " />
            ))}
          </div>
          {built?.extra}
          {id === 'money' && <WaysToGrow />}
          <div className="cx-rp__charts">
            {(built?.charts ?? Array.from({ length: 2 }, (_, i): ChartSpec => ({ id: `s${i}`, title: '', subtitle: 'Loading', kind: 'trend', valueLabel: '', table: { columns: [], rows: [] } }))).map((c) => {
              const short = c.minPoints !== undefined && (c.points ?? 0) < c.minPoints;
              return (
                <ChartCard
                  key={c.id}
                  title={c.title}
                  subtitle={c.subtitle}
                  state={!built ? 'loading' : short ? 'empty' : 'ready'}
                  emptyNote={short ? `Not enough data yet: ${c.points} of ${c.minPoints} ${isMonthlySpec(c) ? 'months' : 'weeks'} needed. Try a longer period.` : undefined}
                  legend={c.compareLabel ? [{ label: c.valueLabel, kind: 'series' }, { label: c.compareLabel, kind: 'compare' }] : undefined}
                  table={c.table}
                  footer={c.footer}
                  source={c.source}
                >
                  {c.kind === 'trend' && c.trend ? <TrendLineChart data={c.trend} valueLabel={c.valueLabel} compareLabel={c.compareLabel} format={c.format} /> : c.bars ? <ComparisonBarChart data={c.bars} valueLabel={c.valueLabel} compareLabel={c.compareLabel ?? ''} format={c.format} ink={c.ink} /> : null}
                </ChartCard>
              );
            })}
          </div>
        </>
      )}

      <footer className="cx-pt__footer">
        <SampleDataNote>
          <span>Sample data for design review. All figures are made up. Benchmarks are averages only: the group is the pharmacies on your account, national is every pharmacy on ConX. No other pharmacy is named.</span>
        </SampleDataNote>
      </footer>
    </div>
  );
}

const isMonthlySpec = (c: ChartSpec) => /month/i.test(c.subtitle);

/* ---------------- Shared builders ---------------- */

function compareWords(compare: ReportCompare, p: ReportPeriod) {
  return compare === 'group-average' ? 'group average' : compare === 'previous-period' ? previousWords(p) : '';
}

function metric(id: string, label: string, value: number, unit: Metric['unit'], higherIsBetter: boolean, compareValue: number | null, compareLabel: string): Metric {
  return { id, label, value, unit, higherIsBetter, compareValue, compareLabel };
}

/** A weekly or monthly line, with the comparison series lined up by position. */
function series(cur: ReportWeek[], prev: ReportWeek[], compare: ReportCompare, value: (ws: ReportWeek[]) => number, group: (ws: ReportWeek[]) => number) {
  const bs = buckets(cur);
  const pb = buckets(prev);
  return bs.map((b, i) => ({
    label: b.label,
    long: b.long,
    value: round1(value(b.weeks)),
    compare: compare === 'none' ? undefined : compare === 'group-average' ? round1(group(b.weeks)) : pb[i] ? round1(value(pb[i].weeks)) : undefined,
  }));
}

/* ---------------- Money › Ways to grow ----------------
 * Moved from Home (home-free-slots.md §2): services switched on but not selling, trending services,
 * price gaps and WebX. One number for it, in one place, from the same data Home used. */

function WaysToGrow() {
  const { branchId } = useOutletContext<PmContext>();
  const { state, data, retry } = useMock<PmHome>('pm-home', branchId);
  return (
    <div className="cx-rp__ways">
      <OpportunityList title="Ways to grow" items={data?.opportunities ?? []} state={state} onRetry={retry} limit={Infinity} />
    </div>
  );
}

/* ---------------- Money ---------------- */

function money(d: ReportsData, p: ReportPeriod, compare: ReportCompare): Built {
  const { cur, prev } = windowOf(d.weeks, p);
  const words = compareWords(compare, p);
  const earned = sum(cur, income);
  const earnedBefore = sum(prev, income);
  const groupEarned = sum(cur, (w) => w.groupIncomeGbp);
  const nationalEarned = sum(cur, (w) => w.nationalIncomeGbp);
  const lost = sum(cur, lostOf);
  const lostBefore = sum(prev, lostOf);
  const cmp = (a: number, g: number) => (compare === 'none' ? null : compare === 'group-average' ? g : a);
  const line = series(cur, prev, compare, (ws) => sum(ws, income), (ws) => sum(ws, (w) => w.groupIncomeGbp));
  const monthly = isMonthly(cur);
  const unit = monthly ? 'month' : 'week';
  const pc = change(earned, compare === 'group-average' ? groupEarned : earnedBefore);
  const causes: [keyof ReportWeek['lost'], string][] = [
    ['no-show', 'No-show'],
    ['late-cancel', 'Cancelled late'],
    ['unsaved', 'Notes not finished'],
    ['unpaid', 'Orders not paid'],
    ['refund', 'Refunds'],
  ];
  const lostRows = causes.map(([k, name]) => ({ name, value: Math.round(sum(cur, (w) => w.lost[k])), compare: Math.round(sum(prev, (w) => w.lost[k])) })).sort((a, b) => b.value - a.value);
  const services = d.services.map((s) => ({ name: s.name, value: Math.round(earned * s.share), compare: Math.round(earnedBefore * s.share) })).sort((a, b) => b.value - a.value);
  const notes = d.sickNotesByMonth.filter((m) => m.month >= p.from.slice(0, 7) && m.month <= p.to.slice(0, 7));
  const n = { requests: notes.reduce((a, m) => a + m.requests, 0), issued: notes.reduce((a, m) => a + m.issued, 0), refunded: notes.reduce((a, m) => a + m.refunded, 0), share: notes.reduce((a, m) => a + m.shareGbp, 0) };

  const charts: ChartSpec[] = [
    {
      id: 'income',
      title: compare === 'none' ? `You earned ${formatGbp(earned)}, ${periodWords(p)}` : `Income ${pc >= 0 ? 'rose' : 'fell'} ${Math.abs(pc)}% against ${words}, to ${formatGbp(earned)}`,
      subtitle: `Earned by ${unit}, online and in pharmacy${words ? `, against ${words}` : ''}${compare === 'group-average' ? `. National average ${formatGbp(nationalEarned)}` : ''}`,
      kind: 'trend',
      trend: line,
      valueLabel: 'This branch',
      compareLabel: compare === 'none' ? undefined : compare === 'group-average' ? 'Group average' : 'Previous period',
      format: formatGbp,
      points: line.length,
      minPoints: monthly ? 3 : 4,
      table: {
        columns: [monthly ? 'Month' : 'Week', 'Online', 'In pharmacy', 'Earned', ...(compare === 'none' ? [] : [compare === 'group-average' ? 'Group average' : 'Previous period'])],
        rows: buckets(cur).map((b, i) => [b.long, formatGbp(sum(b.weeks, (w) => w.onlineGbp)), formatGbp(sum(b.weeks, (w) => w.inPharmacyGbp)), formatGbp(sum(b.weeks, income)), ...(line[i].compare !== undefined ? [formatGbp(line[i].compare!)] : compare === 'none' ? [] : ['—'])]),
      },
      footer: <Link to="/pm/payments" className="cx-link">Every payment in Payments</Link>,
      source: 'Payments taken online and in pharmacy, before refunds',
    },
    {
      id: 'services',
      title: `${services[0].name} earned the most: ${formatGbp(services[0].value)}`,
      subtitle: `Earned by service, ${periodWords(p)}, against ${previousWords(p)}`,
      kind: 'bars',
      bars: services,
      valueLabel: 'This period',
      compareLabel: 'Previous period',
      format: formatGbp,
      table: { columns: ['Service', 'This period', 'Previous period'], rows: services.map((s) => [s.name, formatGbp(s.value), formatGbp(s.compare)]) },
      footer: <SettingsLink to="consultation-prices" reason="What each service costs">Consultation prices</SettingsLink>,
    },
    {
      id: 'lost',
      title: `${lostRows[0].name} cost the most: ${formatGbp(lostRows[0].value)}`,
      subtitle: `Money lost by cause, ${periodWords(p)}, against ${previousWords(p)}`,
      kind: 'bars',
      bars: lostRows,
      valueLabel: 'This period',
      compareLabel: 'Previous period',
      format: formatGbp,
      ink: '--conx-soft-rose-ink',
      table: { columns: ['Cause', 'This period', 'Previous period'], rows: lostRows.map((s) => [s.name, formatGbp(s.value), formatGbp(s.compare)]) },
      footer: <SettingsLink to="refund-rules" reason="What patients get back">Refund rules</SettingsLink>,
    },
  ];
  if (sickNotesActive()) {
    const bars = [
      { name: 'Requested', value: n.requests, compare: 0 },
      { name: 'Issued', value: n.issued, compare: 0 },
      { name: 'Refunded', value: n.refunded, compare: 0 },
    ];
    charts.push({
      id: 'sick-notes',
      title: n.issued ? `Sick notes earned you ${formatMoney(n.share)} from ${n.issued} notes` : 'No sick notes issued in this period yet',
      subtitle: `Sick note requests, ${periodWords(p)}. Started November 2026`,
      kind: 'bars',
      bars,
      valueLabel: 'Requests',
      format: formatCount,
      table: { columns: ['Month', 'Requested', 'Issued', 'Refunded', 'Your share'], rows: notes.map((m) => [m.month, m.requests, m.issued, m.refunded, formatMoney(m.shareGbp)]) },
      footer: <Link to="/pm/sick-notes" className="cx-link">Sick notes</Link>,
    });
  }
  return {
    tiles: [
      metric('earned', 'Earned', Math.round(earned), 'gbp', true, cmp(Math.round(earnedBefore), Math.round(groupEarned)), words),
      metric('lost', 'Lost', Math.round(lost), 'gbp', false, compare === 'none' ? null : Math.round(lostBefore), previousWords(p)),
      metric('kept', 'Share of income kept', round1((earned / (earned + lost)) * 100), 'percent', true, compare === 'none' ? null : round1((earnedBefore / (earnedBefore + lostBefore)) * 100), previousWords(p)),
      metric('per-week', `Earned per ${unit}`, Math.round(earned / line.length), 'gbp', true, compare === 'none' ? null : Math.round(earnedBefore / Math.max(1, buckets(prev).length)), previousWords(p)),
    ],
    charts,
  };
}

/* ---------------- Clinical quality ---------------- */

function clinical(d: ReportsData, p: ReportPeriod, compare: ReportCompare): Built {
  const { cur, prev } = windowOf(d.weeks, p);
  const words = compareWords(compare, p);
  const monthly = isMonthly(cur);
  const min = monthly ? 3 : 4;
  const by = buckets(cur);
  const cmp = (a: number, g: number) => (compare === 'none' ? null : compare === 'group-average' ? round1(g) : round1(a));
  const dna = series(cur, prev, compare, dnaRate, (ws) => mean(ws, (w) => w.groupDnaRate) * 100);
  const wait = series(cur, prev, compare, (ws) => mean(ws, (w) => w.waitMedianDays), (ws) => mean(ws, (w) => w.groupWaitMedianDays));
  const saved = series(cur, prev, compare, savedRate, () => 92);
  const outcome = series(cur, prev, compare, outcomeRate, () => 88);
  const lab = compare === 'none' ? undefined : compare === 'group-average' ? 'Group average' : 'Previous period';
  const nowDna = dnaRate(cur);
  const natDna = mean(cur, (w) => w.nationalDnaRate) * 100;
  const quiet = [...d.capacity].sort((a, b) => b.bookableHours - b.bookedHours - (a.bookableHours - a.bookedHours))[0];
  const slowest = [...d.turnaround].sort((a, b) => b.medianHours - b.groupHours - (a.medianHours - a.groupHours))[0];
  const longest = [...d.lengths].sort((a, b) => b.medianMins - a.medianMins)[0];

  const trendTable = (rows: typeof dna, f: (n: number) => string) => ({
    columns: [monthly ? 'Month' : 'Week', 'This branch', ...(lab ? [lab] : [])],
    rows: rows.map((r) => [r.long, f(r.value), ...(lab ? [r.compare !== undefined ? f(r.compare) : '—'] : [])]),
  });

  return {
    tiles: [
      metric('dna', 'No-show', round1(nowDna), 'percent', false, cmp(dnaRate(prev), mean(cur, (w) => w.groupDnaRate) * 100), words),
      metric('wait', 'Wait for an appointment', round1(mean(cur, (w) => w.waitMedianDays)), 'days', false, cmp(mean(prev, (w) => w.waitMedianDays), mean(cur, (w) => w.groupWaitMedianDays)), words),
      metric('saved', 'Notes saved', round1(savedRate(cur)), 'percent', true, cmp(savedRate(prev), 92), words),
      metric('outcome', 'Outcome recorded', round1(outcomeRate(cur)), 'percent', true, cmp(outcomeRate(prev), 88), words),
    ],
    charts: [
      {
        id: 'dna',
        title: `No-shows ${dna.length > 1 && dna[dna.length - 1].value <= dna[0].value ? 'fell' : 'rose'} to ${pct(dna[dna.length - 1]?.value ?? nowDna)} in ${by[by.length - 1]?.long.replace('Week of ', 'the week of ') ?? 'the period'}`,
        subtitle: `% of appointments not attended, by ${monthly ? 'month' : 'week'}${words ? `, against ${words}` : ''}. National average ${pct(natDna)}`,
        kind: 'trend',
        trend: dna,
        valueLabel: 'This branch',
        compareLabel: lab,
        format: pct,
        points: dna.length,
        minPoints: min,
        table: trendTable(dna, pct),
        footer: <SettingsLink to="notifications" reason="Reminders cut no-shows">Patient messages</SettingsLink>,
      },
      {
        id: 'wait',
        title: `Patients waited ${days(mean(cur, (w) => w.waitMedianDays))} for an appointment, typically`,
        subtitle: `Median days from booking to appointment, by ${monthly ? 'month' : 'week'}${words ? `, against ${words}` : ''}. The table adds the slowest 1 in 10`,
        kind: 'trend',
        trend: wait,
        valueLabel: 'This branch',
        compareLabel: lab,
        format: (n) => `${round1(n)}`,
        points: wait.length,
        minPoints: min,
        table: { columns: [monthly ? 'Month' : 'Week', 'Median days', 'Slowest 1 in 10', ...(lab ? [lab] : [])], rows: by.map((b, i) => [b.long, round1(mean(b.weeks, (w) => w.waitMedianDays)), round1(mean(b.weeks, (w) => w.waitP90Days)), ...(lab ? [wait[i].compare ?? '—'] : [])]) },
        footer: (
          <span className="cx-rp__links">
            <SettingsLink to="services" reason="How far ahead patients can book">Booking rules</SettingsLink>
            <Link to="/pm/appointments?view=rota" className="cx-link">Rota</Link>
          </span>
        ),
      },
      {
        id: 'capacity',
        title: `${quiet.day} has the most unbooked time: ${quiet.bookableHours - quiet.bookedHours} hours a week`,
        subtitle: 'Hours booked against hours open for booking, by day of the week, a typical week in the period',
        kind: 'bars',
        bars: d.capacity.map((c) => ({ name: c.day, value: c.bookedHours, compare: c.bookableHours })),
        valueLabel: 'Booked hours',
        compareLabel: 'Bookable hours',
        format: (n) => `${n} h`,
        table: { columns: ['Day', 'Booked hours', 'Bookable hours'], rows: d.capacity.map((c) => [c.day, c.bookedHours, c.bookableHours]) },
        footer: (
          <span className="cx-rp__links">
            <Link to="/pm/appointments?view=rota" className="cx-link">Rota</Link>
            <SettingsLink to="opening-hours">Opening hours</SettingsLink>
          </span>
        ),
      },
      {
        id: 'length',
        title: `${longest.clinician}’s consultations run longest: ${longest.medianMins} minutes, typically`,
        subtitle: `Median consultation length by clinician, against the branch’s ${d.branchMedianMins} minutes`,
        kind: 'bars',
        bars: d.lengths.map((l) => ({ name: l.clinician, value: l.medianMins, compare: d.branchMedianMins })),
        valueLabel: 'Median minutes',
        compareLabel: 'Branch average',
        format: (n) => `${n} min`,
        table: { columns: ['Clinician', 'Median minutes', 'Branch average'], rows: d.lengths.map((l) => [l.clinician, l.medianMins, d.branchMedianMins]) },
        footer: <SettingsLink to="services" reason="Consultation length per service">Who and how</SettingsLink>,
      },
      {
        id: 'saved',
        title: `${pct(savedRate(cur))} of attended consultations had notes saved`,
        subtitle: `% with notes saved in ConX, by ${monthly ? 'month' : 'week'}${words ? `, against ${words}` : ''}`,
        kind: 'trend',
        trend: saved,
        valueLabel: 'This branch',
        compareLabel: lab,
        format: pct,
        points: saved.length,
        minPoints: min,
        table: trendTable(saved, pct),
        footer: (
          <a href={CONX_UNSAVED} target="_blank" rel="noreferrer" className="cx-link">
            Notes not finished in ConX <Icon name="arrow-up-right-from-square" size={11} />
          </a>
        ),
      },
      {
        id: 'outcome',
        title: `${pct(outcomeRate(cur))} of attended consultations had an outcome recorded`,
        subtitle: `% with an outcome recorded, by ${monthly ? 'month' : 'week'}${words ? `, against ${words}` : ''}`,
        kind: 'trend',
        trend: outcome,
        valueLabel: 'This branch',
        compareLabel: lab,
        format: pct,
        points: outcome.length,
        minPoints: min,
        table: trendTable(outcome, pct),
      },
      {
        id: 'turnaround',
        title: `${slowest.kind} take longest against the group: ${slowest.medianHours} hours, typically`,
        subtitle: 'Median hours to complete each kind of request, against the group average',
        kind: 'bars',
        bars: d.turnaround.map((t) => ({ name: t.kind, value: t.medianHours, compare: t.groupHours })),
        valueLabel: 'This branch',
        compareLabel: 'Group average',
        format: (n) => `${n} h`,
        table: { columns: ['Request', 'Median hours', 'Group average'], rows: d.turnaround.map((t) => [t.kind, t.medianHours, t.groupHours]) },
      },
    ],
  };
}

/* ---------------- Health assessments ---------------- */

function health(d: ReportsData, p: ReportPeriod, compare: ReportCompare, tab: 'demographics' | 'bmi' | 'cardio' | 'metabolic'): Built {
  const { cur, prev } = windowOf(d.weeks, p);
  const monthly = isMonthly(cur);
  const total = sum(cur, (w) => w.assessments);
  const before = sum(prev, (w) => w.assessments);
  const people = sum(cur, (w) => w.people);
  const back = sum(cur, (w) => w.returning);
  const pb = sum(prev, (w) => w.people);
  const none = compare === 'none';
  const mix = (k: keyof ReportsData['assessmentMix'], name: string, title: (top: { name: string; value: number }) => string): ChartSpec => {
    const rows = d.assessmentMix[k].map((m) => ({ name: m.name, value: Math.round(total * m.share), compare: Math.round(before * m.share) }));
    const top = [...rows].sort((a, b) => b.value - a.value)[0];
    return {
      id: k,
      title: title(top),
      subtitle: `${name}, ${periodWords(p)}, against ${previousWords(p)}`,
      kind: 'bars',
      bars: rows,
      valueLabel: 'This period',
      compareLabel: 'Previous period',
      table: { columns: [name.split(' by ')[1] ?? name, 'This period', 'Previous period'], rows: rows.map((r) => [r.name, r.value, r.compare]) },
    };
  };
  const line = series(cur, prev, compare === 'group-average' ? 'previous-period' : compare, (ws) => sum(ws, (w) => w.assessments), () => 0);
  const charts: ChartSpec[] =
    tab === 'demographics'
      ? [
          mix('gender', 'Assessments by gender', (t) => `Most assessments were for ${t.name.toLowerCase()}: ${t.value}`),
          mix('age', 'Assessments by age', (t) => `People aged ${t.name} took the most: ${t.value}`),
          {
            id: 'by-date',
            title: `${formatCount(total)} assessments, ${periodWords(p)}`,
            subtitle: `Assessments by ${monthly ? 'month' : 'week'}${none ? '' : `, against ${previousWords(p)}`}`,
            kind: 'trend',
            trend: line,
            valueLabel: 'This period',
            compareLabel: none ? undefined : 'Previous period',
            points: line.length,
            minPoints: monthly ? 3 : 4,
            table: { columns: [monthly ? 'Month' : 'Week', 'Assessments', ...(none ? [] : ['Previous period'])], rows: line.map((r) => [r.long, r.value, ...(none ? [] : [r.compare ?? '—'])]) },
          },
        ]
      : tab === 'bmi'
        ? [mix('bmi', 'Assessments by BMI', (t) => `Most people had a BMI of ${t.name}: ${t.value}`)]
        : tab === 'cardio'
          ? [mix('cardio', 'Assessments by blood pressure', (t) => `${t.name} was the most common result: ${t.value}`)]
          : [mix('metabolic', 'Assessments by diabetes risk', (t) => `${t.name} was the most common result: ${t.value}`)];
  return {
    tiles: [
      metric('assessments', 'Assessments', total, 'count', true, none ? null : before, previousWords(p)),
      metric('people', 'People assessed', people, 'count', true, none ? null : pb, previousWords(p)),
      metric('back', 'Came back', round1((back / Math.max(1, people)) * 100), 'percent', true, none ? null : round1((sum(prev, (w) => w.returning) / Math.max(1, pb)) * 100), previousWords(p)),
      metric('per-person', 'Assessments per person', round1(total / Math.max(1, people)), 'count', true, none ? null : round1(before / Math.max(1, pb)), previousWords(p)),
    ],
    charts,
  };
}

/* ---------------- Compared with your group ---------------- */

function group(d: ReportsData, p: ReportPeriod): Built {
  const g = d.group;
  const single = g.branches.length < 2;
  const fmt = (v: number, unit: 'gbp' | 'percent' | 'days' | 'count') => (unit === 'gbp' ? formatMoney(v) : formatValue(v, unit));
  const better = g.metrics.filter((m) => (m.higherIsBetter ? m.value > m.group : m.value < m.group));
  return {
    tiles: [],
    charts: [],
    extra: (
      <>
        <section className="cx-pt__card cx-rp__group" aria-labelledby="rp-g">
          <div className="cx-rp__ghead">
            <h2 id="rp-g" className="cx-card__title">
              Better than your group on {better.length} of {g.metrics.length} measures
            </h2>
            <p className="cx-card__subtitle">
              This branch, {periodWords(p)}, against the {single ? 'national average (every pharmacy on ConX)' : 'group average (the pharmacies on your account) and the national average (every pharmacy on ConX)'}. Averages only; no pharmacy is named.
            </p>
          </div>
          <ul className="cx-rp__gl">
            {g.metrics.map((m) => {
              const max = Math.max(m.value, m.group, m.national) * 1.15;
              const ahead = m.higherIsBetter ? m.value >= m.group : m.value <= m.group;
              return (
                <li key={m.id} className="cx-rp__grow">
                  <span className="cx-rp__glabel">{m.label}</span>
                  <span className="cx-rp__track" role="img" aria-label={`${m.label}: this branch ${fmt(m.value, m.unit)}, group average ${fmt(m.group, m.unit)}, national average ${fmt(m.national, m.unit)}`}>
                    <span className="cx-rp__bar" style={{ width: `${(m.value / max) * 100}%` }} />
                    {!single && <span className="cx-rp__tick is-group" style={{ left: `${(m.group / max) * 100}%` }} />}
                    <span className="cx-rp__tick is-national" style={{ left: `${(m.national / max) * 100}%` }} />
                  </span>
                  <span className="cx-rp__gval cx-num">
                    <strong>{fmt(m.value, m.unit)}</strong>
                    <span>
                      {!single && `Group ${fmt(m.group, m.unit)} · `}National {fmt(m.national, m.unit)}
                    </span>
                  </span>
                  <span className={`cx-rp__verdict ${ahead ? 'is-ahead' : 'is-behind'}`}>{ahead ? `Better than ${single ? 'average' : 'your group'}` : `Behind ${single ? 'average' : 'your group'}`}</span>
                </li>
              );
            })}
          </ul>
          <ul className="cx-rp__key" aria-label="Key">
            <li>
              <span className="cx-rp__keybar" aria-hidden="true" /> This branch
            </li>
            {!single && (
              <li>
                <span className="cx-rp__keytick is-group" aria-hidden="true" /> Group average
              </li>
            )}
            <li>
              <span className="cx-rp__keytick is-national" aria-hidden="true" /> National average
            </li>
          </ul>
        </section>

        {!single && (
          <section className="cx-pt__card cx-rp__rank" aria-labelledby="rp-r">
            <h2 id="rp-r" className="cx-card__title">
              Your branches by quality score
            </h2>
            <p className="cx-card__subtitle">Only branches on your own account. The score combines no-shows, wait, notes saved and outcomes recorded, out of 100.</p>
            <ol className="cx-rp__ranks">
              {g.branches.map((b, i) => (
                <li key={b.name} className={b.current ? 'is-current' : ''}>
                  <span className="cx-rp__pos cx-num">{i + 1}</span>
                  <span className="cx-rp__bname">
                    {b.name}
                    {b.current && <span className="cx-rp__you"> · this branch</span>}
                  </span>
                  <span className="cx-num cx-rp__score">{b.score}</span>
                </li>
              ))}
            </ol>
          </section>
        )}
      </>
    ),
  };
}
