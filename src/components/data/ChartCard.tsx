import { Icon } from '../ui/Icon';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import type { LoadState } from '../../types/contract';
import { fade } from '../../lib/motion';
import { EmptyView, ErrorView, LoadingRegion, Skeleton } from '../ui/States';
import './chartcard.css';

export type LegendEntry = { label: string; kind: 'series' | 'compare' };

type Props = {
  /** States the finding, not the topic: "Pharmacy First drove this week's rise". */
  title: string;
  /** What's plotted and the period: "Consultations by service, this week vs last week". */
  subtitle: string;
  state?: LoadState;
  onRetry?: () => void;
  /** Says what will appear and when. */
  emptyNote?: string;
  /** Shown for two or more series. */
  legend?: LegendEntry[];
  /** Every chart has a table view, so no value depends on colour. */
  table: { columns: string[]; rows: (string | number)[][] };
  source?: string;
  footer?: ReactNode;
  /** A SettingsCog for the setting behind the chart, at the end of the header. */
  settings?: ReactNode;
  /** Soft-palette ink for the legend key; match the chart's `ink`. */
  ink?: 'violet' | 'sky' | 'lime' | 'rose' | 'sun';
  className?: string;
  children: ReactNode;
};

export function ChartCard({ title, subtitle, state = 'ready', onRetry, emptyNote, legend, table, source, footer, settings, ink, className = '', children }: Props) {
  const [view, setView] = useState<'chart' | 'table'>('chart');

  let body: ReactNode;
  if (state === 'loading') {
    body = (
      <LoadingRegion label={subtitle}>
        <div className="cx-chart__skeleton">
          {[72, 58, 44, 36, 22].map((w, i) => (
            <Skeleton key={i} width={`${w}%`} height={14} />
          ))}
        </div>
      </LoadingRegion>
    );
  } else if (state === 'error') {
    body = <ErrorView what="This chart" onRetry={onRetry} compact />;
  } else if (state === 'empty') {
    body = (
      <EmptyView
        icon="chart-histogram"
        title="Nothing to chart yet"
        body={emptyNote ?? 'This fills in once the first appointments of the period are recorded.'}
        compact
      />
    );
  } else {
    body = (
      <AnimatePresence mode="wait" initial={false}>
        {view === 'chart' ? (
          <motion.div key="chart" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={fade}>
            {legend && legend.length > 1 && (
              <ul className="cx-chart__legend" aria-label="Legend">
                {legend.map((l) => (
                  <li key={l.label}>
                    <span className={`cx-chart__key is-${l.kind}`} aria-hidden="true" />
                    {l.label}
                  </li>
                ))}
              </ul>
            )}
            <div className="cx-chart__plot">{children}</div>
          </motion.div>
        ) : (
          <motion.div key="table" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={fade}>
            <div className="cx-chart__table-wrap">
              <table className="cx-chart__table">
                <caption className="cx-visually-hidden">{subtitle}</caption>
                <thead>
                  <tr>
                    {table.columns.map((c, i) => (
                      <th key={c} scope="col" className={i > 0 ? 'is-num' : undefined}>
                        {c}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {table.rows.map((r, ri) => (
                    <tr key={ri}>
                      {r.map((cell, ci) =>
                        ci === 0 ? (
                          <th key={ci} scope="row">
                            {cell}
                          </th>
                        ) : (
                          <td key={ci} className="is-num cx-num">
                            {cell}
                          </td>
                        ),
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    );
  }

  return (
    <section className={`cx-card cx-chart ${ink ? `is-ink-${ink}` : ''} ${className}`} aria-label={title}>
      <div className="cx-card__header">
        <div>
          <h2 className="cx-card__title">{state === 'ready' ? title : subtitle}</h2>
          {state === 'ready' && <p className="cx-card__subtitle">{subtitle}</p>}
        </div>
        {state === 'ready' && (
          <div className="cx-chart__toggle">
            <SegmentedControl label="View" size="sm" value={view} onChange={(v) => setView(v as typeof view)}>
              <SegmentedControlItem value="chart" label="Chart" icon={<Icon name="chart-histogram" size={12} />} />
              <SegmentedControlItem value="table" label="Table" icon={<Icon name="table-list" size={12} />} />
            </SegmentedControl>
            {settings}
          </div>
        )}
      </div>
      {body}
      {(source || footer) && state === 'ready' && (
        <div className="cx-chart__footer">
          {footer}
          {source && <p className="cx-chart__source">Source: {source}</p>}
        </div>
      )}
    </section>
  );
}
