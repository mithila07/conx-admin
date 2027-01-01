/**
 * The two chart forms phase 1 needs, on Recharts (the one chart library).
 * Series 1 is --conx-primary. The comparison is always grey and dashed, so it differs by shape,
 * not colour alone (violet vs grey fails the CVD check as two fills). Bars carry value labels,
 * because the violet ink on white is 2.8:1, under the 3:1 mark-contrast floor.
 */
import { useId } from 'react';
import { useReducedMotion } from 'motion/react';
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  LabelList,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useCssVars } from '../../lib/useCssVar';
import { formatCount } from '../../lib/format';

const TOKENS = [
  '--conx-chart-series-1',
  '--conx-chart-compare',
  '--conx-chart-grid',
  '--conx-chart-axis',
  '--conx-text',
  '--conx-text-secondary',
  '--conx-surface',
  '--conx-soft-violet-ink',
  '--conx-soft-sky-ink',
  '--conx-soft-lime-ink',
  '--conx-soft-rose-ink',
] as const;

const WEEK_TOKENS = ['--conx-chart-series-1', '--conx-soft-violet-2', '--conx-chart-grid', '--conx-text', '--conx-text-secondary'] as const;

/** Which token draws the one coloured series. A chart never uses two soft inks together. */
export type SeriesInk = '--conx-chart-series-1' | '--conx-soft-violet-ink' | '--conx-soft-sky-ink' | '--conx-soft-lime-ink' | '--conx-soft-rose-ink';

type TooltipRow = { name: string; value: number; kind: 'series' | 'compare' };

function TooltipCard({ title, rows, unit, format = formatCount }: { title: string; rows: TooltipRow[]; unit?: string; format?: (n: number) => string }) {
  return (
    <div className="cx-tooltip">
      <span className="cx-tooltip__title">{title}</span>
      {rows.map((r) => (
        <span key={r.name} className="cx-tooltip__row">
          <span>
            <span className={`cx-chart__key is-${r.kind}`} aria-hidden="true" />
            {r.name}
          </span>
          <span className="cx-num">
            {format(r.value)}
            {unit ? ` ${unit}` : ''}
          </span>
        </span>
      ))}
    </div>
  );
}

/* ---------------- Weekly bars: one series, the week so far in the lighter step ---------------- */

/** Every bar carries its own number, so there is no axis to read. The last bar is the week still running. */
export function WeekBarChart({ data, valueLabel, height = 168 }: { data: { label: string; value: number }[]; valueLabel: string; height?: number }) {
  const t = useCssVars(WEEK_TOKENS);
  const reduce = useReducedMotion();
  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer>
        <BarChart data={data} margin={{ top: 20, right: 0, bottom: 0, left: 0 }} barCategoryGap="28%">
          <XAxis dataKey="label" interval={0} tickLine={false} axisLine={{ stroke: t['--conx-chart-grid'] }} tick={{ fill: t['--conx-text-secondary'], fontSize: 12 }} />
          <Tooltip cursor={false} content={({ active, payload, label }) => (active && payload?.length ? <TooltipCard title={`Week of ${label}`} rows={[{ name: valueLabel, value: Number(payload[0]?.value), kind: 'series' }]} /> : null)} />
          <Bar dataKey="value" name={valueLabel} maxBarSize={28} radius={[4, 4, 0, 0]} isAnimationActive={!reduce} animationDuration={500}>
            {data.map((d, i) => <Cell key={d.label} fill={t[i === data.length - 1 ? '--conx-soft-violet-2' : '--conx-chart-series-1']} />)}
            <LabelList dataKey="value" position="top" fill={t['--conx-text']} fontSize={12} fontWeight={600} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/* ---------------- Comparison bars: this period (violet bar) vs comparison (grey dashed tick) ---------------- */

export type ComparisonDatum = { name: string; value: number; compare: number };

type CompareBarProps = {
  data: ComparisonDatum[];
  valueLabel: string; // "This week"
  compareLabel: string; // "Last week"
  unit?: string;
  ink?: SeriesInk;
  /** Value labels and tooltip numbers, for example £ figures. */
  format?: (n: number) => string;
};

export function ComparisonBarChart({ data, valueLabel, compareLabel, unit, ink = '--conx-chart-series-1', format = formatCount }: CompareBarProps) {
  const t = useCssVars(TOKENS);
  const reduce = useReducedMotion();
  const BAR = 14;
  const height = data.length * 36 + 8;

  // The comparison renders as a dashed tick at its value, overlapping the bar's band.
  // The value label is drawn here too, past whichever ends further right, so it never sits on the tick.
  const CompareTick = (props: {
    x?: number;
    y?: number;
    width?: number;
    height?: number;
    payload?: { value: number; compare: number };
  }) => {
    const { x = 0, y = 0, width = 0, height: h = 0, payload } = props;
    const cx = x + width;
    const value = payload?.value ?? 0;
    const compare = payload?.compare ?? 0;
    const valueEnd = compare > 0 ? x + (width * value) / compare : x;
    const labelX = Math.max(valueEnd, cx) + 8;
    return (
      <g>
        <line
          x1={cx}
          x2={cx}
          y1={y - 4}
          y2={y + h + 4}
          stroke={t['--conx-chart-compare']}
          strokeWidth={2}
          strokeDasharray="3 2"
          strokeLinecap="round"
        />
        <text x={labelX} y={y + h / 2} dy="0.35em" fill={t['--conx-text']} fontSize={12} fontWeight={600} className="cx-num">
          {format(value)}
        </text>
      </g>
    );
  };

  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer>
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 56, bottom: 4, left: 0 }} barGap={-BAR} barCategoryGap={0}>
          <CartesianGrid horizontal={false} stroke={t['--conx-chart-grid']} />
          <XAxis type="number" hide domain={[0, (max: number) => Math.ceil(max * 1.08)]} />
          <YAxis
            type="category"
            dataKey="name"
            width={150}
            tickLine={false}
            axisLine={false}
            tick={{ fill: t['--conx-text'], fontSize: 13 }}
          />
          <Tooltip
            cursor={{ fill: t['--conx-chart-grid'], opacity: 0.5 }}
            content={({ active, payload, label }) =>
              active && payload?.length ? (
                <TooltipCard
                  title={String(label)}
                  unit={unit}
                  format={format}
                  rows={[
                    { name: valueLabel, value: Number(payload[0]?.payload.value), kind: 'series' },
                    { name: compareLabel, value: Number(payload[0]?.payload.compare), kind: 'compare' },
                  ]}
                />
              ) : null
            }
          />
          <Bar
            dataKey="value"
            name={valueLabel}
            barSize={BAR}
            fill={t[ink]}
            radius={[0, 4, 4, 0]}
            isAnimationActive={!reduce}
            animationDuration={600}
            animationEasing="ease-out"
          />
          <Bar dataKey="compare" name={compareLabel} barSize={BAR} fill="transparent" shape={CompareTick} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/* ---------------- Trend line: this period (violet, 2px) vs comparison (grey dashed) ---------------- */

export type TrendDatum = { label: string; value: number; compare?: number };

type TrendProps = {
  data: TrendDatum[];
  valueLabel: string;
  compareLabel?: string;
  unit?: string;
  height?: number;
  /** Tooltip, end label and axis numbers, for example £ figures or a rate. */
  format?: (n: number) => string;
};

export function TrendLineChart({ data, valueLabel, compareLabel, unit, height = 220, format = formatCount }: TrendProps) {
  const t = useCssVars(TOKENS);
  const reduce = useReducedMotion();
  const last = data[data.length - 1];

  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer>
        <LineChart data={data} margin={{ top: 8, right: 52, bottom: 0, left: -12 }}>
          <CartesianGrid vertical={false} stroke={t['--conx-chart-grid']} />
          <XAxis
            dataKey="label"
            tickLine={false}
            axisLine={{ stroke: t['--conx-chart-grid'] }}
            tick={{ fill: t['--conx-text-secondary'], fontSize: 12 }}
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            allowDecimals={false}
            tickFormatter={(n: number) => format(n)}
            width={format === formatCount ? 60 : 72}
            tick={{ fill: t['--conx-text-secondary'], fontSize: 12 }}
          />
          <Tooltip
            cursor={{ stroke: t['--conx-chart-axis'], strokeWidth: 1 }}
            content={({ active, payload, label }) =>
              active && payload?.length ? (
                <TooltipCard
                  title={String(label)}
                  unit={unit}
                  format={format}
                  rows={[
                    { name: valueLabel, value: Number(payload[0]?.payload.value), kind: 'series' as const },
                    ...(compareLabel && payload[0]?.payload.compare !== undefined
                      ? [{ name: compareLabel, value: Number(payload[0]?.payload.compare), kind: 'compare' as const }]
                      : []),
                  ]}
                />
              ) : null
            }
          />
          {compareLabel && (
            <Line
              type="linear"
              dataKey="compare"
              name={compareLabel}
              stroke={t['--conx-chart-compare']}
              strokeWidth={2}
              strokeDasharray="4 4"
              dot={false}
              activeDot={false}
              isAnimationActive={!reduce}
            />
          )}
          <Line
            type="linear"
            dataKey="value"
            name={valueLabel}
            stroke={t['--conx-chart-series-1']}
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            dot={false}
            activeDot={{ r: 5, stroke: t['--conx-surface'], strokeWidth: 2, fill: t['--conx-chart-series-1'] }}
            isAnimationActive={!reduce}
            animationDuration={700}
          >
            {/* Value at the end of the line only */}
            <LabelList
              dataKey="value"
              content={({ x, y, index }) =>
                index === data.length - 1 && last ? (
                  <text x={Number(x) + 8} y={Number(y) + 4} fill={t['--conx-text']} fontSize={12} fontWeight={600}>
                    {format(last.value)}
                  </text>
                ) : null
              }
            />
          </Line>
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

/* ---------------- Curve: one smooth hatched area vs a grey dashed comparison ---------------- */

export type CurveDatum = { label: string; value: number | null; compare: number };

type CurveProps = {
  data: CurveDatum[];
  valueLabel: string; // "This week"
  compareLabel: string; // "Last week"
  unit?: string;
  ink?: SeriesInk;
  height?: number;
  /** Marks a point on the x axis, for example today. */
  marker?: { label: string; at: string };
};

function PillTooltip({
  title,
  value,
  compare,
  valueLabel,
  compareLabel,
  unit,
}: {
  title: string;
  value: number | null;
  compare: number;
  valueLabel: string;
  compareLabel: string;
  unit?: string;
}) {
  const diff = value === null ? null : value - compare;
  return (
    <div className="cx-pill-tip">
      <span className="cx-pill-tip__title">{title}</span>
      <span className="cx-pill-tip__row">
        <span className="cx-pill-tip__key is-series" aria-hidden="true" />
        {valueLabel}
        <strong className="cx-num">{value === null ? 'Not yet' : `${formatCount(value)}${unit ? ` ${unit}` : ''}`}</strong>
      </span>
      <span className="cx-pill-tip__row">
        <span className="cx-pill-tip__key is-compare" aria-hidden="true" />
        {compareLabel}
        <strong className="cx-num">{formatCount(compare)}</strong>
      </span>
      {diff !== null && diff !== 0 && (
        <span className="cx-pill-tip__diff cx-num">
          {diff > 0 ? '+' : '−'}
          {formatCount(Math.abs(diff))} vs {compareLabel.toLowerCase()}
        </span>
      )}
    </div>
  );
}

/**
 * Smooth area for this period, with a fine vertical hatch that fades downwards, and the comparison as a
 * grey dashed curve. Days not reached yet stay empty rather than dropping to zero.
 */
export function CurveAreaChart({
  data,
  valueLabel,
  compareLabel,
  unit,
  ink = '--conx-soft-violet-ink',
  height = 240,
  marker,
}: CurveProps) {
  const t = useCssVars(TOKENS);
  const reduce = useReducedMotion();
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const color = t[ink];
  const lastIndex = data.reduce((acc, d, i) => (d.value !== null ? i : acc), -1);

  return (
    <div className="cx-curve" style={{ width: '100%', height }}>
      <ResponsiveContainer>
        <ComposedChart data={data} margin={{ top: 28, right: 12, bottom: 0, left: -18 }}>
          <defs>
            {/* Fade: strong under the curve, gone at the baseline */}
            <linearGradient id={`${uid}-fade`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.55} />
              <stop offset="100%" stopColor={color} stopOpacity={0.02} />
            </linearGradient>
            <linearGradient id={`${uid}-wash`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.16} />
              <stop offset="100%" stopColor={color} stopOpacity={0} />
            </linearGradient>
            {/* Hatch: one thin vertical line every 5px, each carrying the fade */}
            <pattern id={`${uid}-hatch`} width={5} height={height} patternUnits="userSpaceOnUse">
              <rect x={0} y={0} width={1.4} height={height} fill={`url(#${uid}-fade)`} />
            </pattern>
          </defs>
          <CartesianGrid vertical={false} stroke={t['--conx-chart-grid']} strokeDasharray="3 5" />
          <XAxis
            dataKey="label"
            tickLine={false}
            axisLine={false}
            tick={{ fill: t['--conx-text-secondary'], fontSize: 12 }}
            dy={6}
          />
          <YAxis tickLine={false} axisLine={false} tick={{ fill: t['--conx-chart-axis'], fontSize: 11 }} allowDecimals={false} width={40} />
          {marker && (
            <ReferenceLine
              x={marker.at}
              stroke={t['--conx-chart-axis']}
              strokeDasharray="2 4"
              label={{ value: marker.label, position: 'insideTopRight', fill: t['--conx-text-secondary'], fontSize: 11 }}
            />
          )}
          <Tooltip
            cursor={{ stroke: color, strokeOpacity: 0.35, strokeWidth: 1 }}
            content={({ active, payload, label }) =>
              active && payload?.length ? (
                <PillTooltip
                  title={String(label)}
                  value={(payload[0]?.payload as CurveDatum).value}
                  compare={(payload[0]?.payload as CurveDatum).compare}
                  valueLabel={valueLabel}
                  compareLabel={compareLabel}
                  unit={unit}
                />
              ) : null
            }
          />
          {/* Wash under the hatch, so the shape reads as one soft surface */}
          <Area type="monotone" dataKey="value" stroke="none" fill={`url(#${uid}-wash)`} isAnimationActive={false} connectNulls={false} />
          <Area
            type="monotone"
            dataKey="value"
            name={valueLabel}
            stroke={color}
            strokeWidth={2.5}
            fill={`url(#${uid}-hatch)`}
            connectNulls={false}
            isAnimationActive={!reduce}
            animationDuration={900}
            animationEasing="ease-out"
            dot={(p: { cx?: number; cy?: number; index?: number }) =>
              p.index === lastIndex && p.cx !== undefined && p.cy !== undefined ? (
                <g key="end">
                  <circle cx={p.cx} cy={p.cy} r={11} fill={color} fillOpacity={0.16} />
                  <circle cx={p.cx} cy={p.cy} r={5} fill={color} stroke={t['--conx-surface']} strokeWidth={2} />
                </g>
              ) : (
                <g key={p.index} />
              )
            }
            activeDot={{ r: 6, fill: color, stroke: t['--conx-surface'], strokeWidth: 2 }}
          />
          <Line
            type="monotone"
            dataKey="compare"
            name={compareLabel}
            stroke={t['--conx-chart-compare']}
            strokeWidth={1.75}
            strokeDasharray="5 4"
            dot={false}
            activeDot={false}
            isAnimationActive={false}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

/* ---------------- History: one smooth area, one point per week, a week can be picked ---------------- */

type HistoryProps = {
  data: { label: string; value: number }[];
  valueLabel: string;
  average: number;
  /** Index of the picked week. */
  selected: number;
  onSelect: (index: number) => void;
  format?: (n: number) => string;
  height?: number;
};

/** The axis labels live outside (the week picker), so each point sits in the middle of an equal column. */
export function HistoryAreaChart({ data, valueLabel, average, selected, onSelect, format = formatCount, height = 216 }: HistoryProps) {
  const t = useCssVars(TOKENS);
  const reduce = useReducedMotion();
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const color = t['--conx-soft-violet-ink'];
  const averageText = format(average);

  return (
    <div style={{ width: '100%', height }} role="img" aria-label={`${valueLabel} by week: ${data.map((d) => `${d.label} ${format(d.value)}`).join(', ')}. Average ${averageText}.`}>
      <ResponsiveContainer>
        <ComposedChart
          data={data}
          accessibilityLayer={false}
          margin={{ top: 28, right: 0, bottom: 4, left: 0 }}
          onClick={(s) => {
            const i = Number(s?.activeTooltipIndex);
            if (s?.activeTooltipIndex != null && Number.isInteger(i)) onSelect(i);
          }}
        >
          <defs>
            <linearGradient id={`${uid}-wash`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.34} />
              <stop offset="100%" stopColor={color} stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke={t['--conx-chart-grid']} strokeDasharray="3 5" />
          <XAxis dataKey="label" hide scale="band" />
          <YAxis tickLine={false} axisLine={false} allowDecimals={false} width={40} tickCount={4} tickFormatter={(n: number) => format(n)} tick={{ fill: t['--conx-text-secondary'], fontSize: 11 }} />
          <Tooltip
            cursor={{ fill: color, fillOpacity: 0.08 }}
            content={({ active, payload, label }) =>
              active && payload?.length ? (
                <TooltipCard
                  title={String(label)}
                  format={format}
                  rows={[
                    { name: valueLabel, value: Number(payload[0]?.payload.value), kind: 'series' },
                    { name: 'Average', value: average, kind: 'compare' },
                  ]}
                />
              ) : null
            }
          />
          {/* An invisible bar makes each week one full-height column to hover and click */}
          <Bar dataKey="value" fill="transparent" isAnimationActive={false} />
          <Area
            type="monotone"
            dataKey="value"
            stroke={color}
            strokeWidth={2.5}
            fill={`url(#${uid}-wash)`}
            isAnimationActive={!reduce}
            animationDuration={450}
            animationEasing="ease-out"
            dot={(p: { cx?: number; cy?: number; index?: number; value?: unknown }) => {
              const { cx, cy, index = 0 } = p;
              if (cx === undefined || cy === undefined) return <g key={index} />;
              const on = index === selected;
              return (
                <g key={index}>
                  {on && <circle cx={cx} cy={cy} r={11} fill={color} fillOpacity={0.18} />}
                  <circle cx={cx} cy={cy} r={on ? 5.5 : 4} fill={on ? color : t['--conx-surface']} stroke={on ? t['--conx-surface'] : color} strokeWidth={2} />
                  <text x={cx} y={cy - 14} textAnchor="middle" fill={on ? t['--conx-text'] : t['--conx-text-secondary']} fontSize={on ? 14 : 12} fontWeight={on ? 700 : 500}>
                    {format(data[index]?.value ?? 0)}
                  </text>
                </g>
              );
            }}
            activeDot={false}
          />
          <ReferenceLine
            y={average}
            stroke={t['--conx-chart-compare']}
            strokeDasharray="5 4"
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
