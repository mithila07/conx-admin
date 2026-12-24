import { List, ListItem } from '@astryxdesign/core/List';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { LoadState, PmHome } from '../../types/contract';
import { formatCount, formatGbp, trendOf } from '../../lib/format';
import { Icon } from '../ui/Icon';
import { Gbp, Num } from '../ui/Money';
import { Trend } from '../ui/Trend';
import { ChartCard } from './ChartCard';
import { HistoryAreaChart } from './charts';
import { FundingBadge } from './FundingBadge';
import './servicehistory.css';

type Props = {
  services: PmHome['incomeByService'];
  /** Mondays, oldest first. The last one is the current week. */
  weeks: string[];
  state?: LoadState;
};

type Row = { id: string; parent: string | null; name: string; priceGbp: number; funding?: 'nhs' | 'private'; counts: number[]; income: number[]; hasConditions: boolean };

const dayMonth = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });
const ALL = 'all';

/**
 * How each service has moved over the last weeks. Pick a service on the right to chart it (one with
 * conditions opens to show them), pick a week under the chart to read the list for that week.
 */
export function ServiceHistory({ services, weeks, state = 'ready' }: Props) {
  const last = weeks.length - 1;
  const [picked, setPicked] = useState(ALL);
  const [week, setWeek] = useState<number | null>(null);
  const [measure, setMeasure] = useState<'count' | 'gbp'>('gbp');

  const at = Math.min(week ?? last, last);
  const labels = weeks.map((w, i) => (i === last ? 'This week' : dayMonth.format(new Date(`${w}T00:00:00`))));
  const first = labels[0];

  const parents: Row[] = services
    .map((s) => ({ id: s.id, parent: null, name: s.name, priceGbp: s.priceGbp, funding: s.funding, counts: s.weeks, income: s.weeks.map((n) => n * s.priceGbp), hasConditions: !!s.conditions?.length }))
    .sort((a, b) => (b.counts[last] ?? 0) - (a.counts[last] ?? 0));
  const conditions: Row[] = services.flatMap((s) =>
    (s.conditions ?? []).map((c) => ({ id: `${s.id}/${c.name}`, parent: s.id, name: c.name, priceGbp: s.priceGbp, counts: c.weeks, income: c.weeks.map((n) => n * s.priceGbp), hasConditions: false })),
  );
  const sum = (pick: (r: Row) => number[]) => weeks.map((_, i) => parents.reduce((t, r) => t + (pick(r)[i] ?? 0), 0));
  const all: Row = { id: ALL, parent: null, name: 'All services', priceGbp: 0, counts: sum((r) => r.counts), income: sum((r) => r.income), hasConditions: false };

  const row = [all, ...parents, ...conditions].find((r) => r.id === picked) ?? all;
  const open = row.parent ?? row.id;
  const rows = [all, ...parents.flatMap((p) => [p, ...(p.id === open ? conditions.filter((c) => c.parent === p.id) : [])])];

  const series = (r: Row) => (measure === 'count' ? r.counts : r.income);
  const fmt = measure === 'count' ? formatCount : formatGbp;
  const values = series(row);
  const now = values[at] ?? 0;
  const before = at > 0 ? (values[at - 1] ?? 0) : null;
  const since = trendOf(values[last] ?? 0, values[0] ?? 0, { format: fmt });
  const start = values[0] ?? 0;
  const end = values[last] ?? 0;
  const best = Math.max(0, ...values);
  const bestAt = values.lastIndexOf(best);
  const total = series(all)[at] ?? 0;
  const mean = values.length ? values.reduce((t, v) => t + v, 0) / values.length : 0;
  const average = measure === 'count' ? Math.round(mean * 10) / 10 : Math.round(mean);
  const what = measure === 'count' ? 'consultations' : 'income';

  // The finding is about the services, not the current pick, so the title stays put while exploring
  const growth = (r: Row) => (r.counts[last] ?? 0) - (r.counts[0] ?? 0);
  const riser = [...parents].sort((a, b) => growth(b) - growth(a))[0];
  const title =
    riser && growth(riser) > 0 ? `${riser.name} is growing most: ${riser.counts[0]} to ${riser.counts[last]} a week since ${first}` : `No service has grown since ${first}`;

  const weekName = at === last ? 'this week' : `week of ${labels[at]}`;

  return (
    <ChartCard
      title={title}
      subtitle={`Service history, last ${weeks.length} weeks. Pick a service to see how it has moved.`}
      state={state === 'ready' && !parents.length ? 'empty' : state}
      emptyNote="Services appear here once they have a saved consultation."
      ink="violet"
      className="cx-history"
      table={{
        columns: ['Service', ...labels],
        rows: [all, ...parents].map((r) => [r.name, ...series(r).map(fmt)]),
      }}
      source="ConX consultations × your price list"
      footer={
        <Link to="/pm/settings/services?show=on" className="cx-link cx-history__all">
          See all services <Icon name="arrow-right" size={12} />
        </Link>
      }
    >
      <div className="cx-history__body">
        <div className="cx-history__main">
          <div className="cx-history__head">
            <div aria-live="polite">
              <h3 className="cx-history__name">
                {row.name}, {weekName}
              </h3>
              <p className="cx-history__now">
                <strong>{measure === 'count' ? <Num value={now} /> : <Gbp value={now} />}</strong>
                {before !== null && (
                  <Trend t={trendOf(now, before, { format: fmt })} vs="the week before" className="cx-history__diff" />
                )}
              </p>
            </div>
            <SegmentedControl label="Show" size="sm" value={measure} onChange={(v) => setMeasure(v as typeof measure)}>
              <SegmentedControlItem value="gbp" label="Income" />
              <SegmentedControlItem value="count" label="Consultations" />
            </SegmentedControl>
          </div>

          <HistoryAreaChart
            data={labels.map((label, i) => ({ label, value: values[i] ?? 0 }))}
            valueLabel={measure === 'count' ? 'Consultations' : 'Income'}
            average={average}
            selected={at}
            onSelect={setWeek}
            format={fmt}
          />
          <div className="cx-history__weeks">
            <SegmentedControl label="Week" size="sm" layout="fill" value={String(at)} onChange={(v) => setWeek(Number(v))}>
              {labels.map((l, i) => (
                <SegmentedControlItem key={l} value={String(i)} label={l} />
              ))}
            </SegmentedControl>
          </div>

          <ul className="cx-history__facts">
            <li>
              <Icon name={since.direction === 'up' ? 'arrow-trend-up' : since.direction === 'down' ? 'arrow-trend-down' : 'minus-small'} size={14} />
              <span>
                {since.direction === 'flat' ? (
                  <>
                    <strong>Steady</strong> at {fmt(end)} since {first}
                  </>
                ) : (
                  <>
                    <strong>{since.word}:</strong> {fmt(start)} to {fmt(end)} since {first}
                  </>
                )}
              </span>
            </li>
            <li>
              <Icon name="calendar-star" size={14} />
              <span>
                <strong>Best week:</strong> {fmt(best)}, {bestAt === last ? 'this week' : `week of ${labels[bestAt]}`}
              </span>
            </li>
            <li>
              <span className="cx-chart__key is-compare" aria-hidden="true" />
              <span>
                <strong>Average week:</strong> {fmt(average)}
              </span>
            </li>
          </ul>
        </div>

        <div className="cx-history__side">
          <div className="cx-history__cols" aria-hidden="true">
            <span>Service</span>
            <span>Done · £</span>
            <span>Share</span>
          </div>
          <List density="balanced" aria-label={`Services, ${what} ${weekName}. Pick one to chart it`} className="cx-history__list">
            {rows.map((r) => {
              const v = series(r)[at] ?? 0;
              return (
                <ListItem
                  key={r.id}
                  className={r.parent ? 'is-condition' : undefined}
                  isSelected={r.id === row.id}
                  aria-current={r.id === row.id ? 'true' : undefined}
                  onClick={() => setPicked(r.id)}
                  label={
                    <span className="cx-history__label">
                      {r.name}
                      {r.funding && <FundingBadge funding={r.funding} />}
                      {r.hasConditions && <Icon name={r.id === open ? 'angle-small-up' : 'angle-small-down'} size={12} />}
                    </span>
                  }
                  endContent={
                    <span className="cx-history__nums cx-num">
                      <strong aria-hidden="true">
                        {formatCount(r.counts[at] ?? 0)} · {formatGbp(r.income[at] ?? 0)}
                      </strong>
                      <span className="cx-visually-hidden">
                        {formatCount(r.counts[at] ?? 0)} done, {formatGbp(r.income[at] ?? 0)}
                      </span>
                      <span>{total > 0 ? Math.round((v / total) * 100) : 0}%</span>
                    </span>
                  }
                />
              );
            })}
          </List>
        </div>
      </div>
    </ChartCard>
  );
}
