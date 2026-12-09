import { useCallback } from 'react';
import { inSentence } from '../../lib/period';
import { Link } from 'react-router-dom';
import type { LoadState, Metric } from '../../types/contract';
import { formatValue, getDelta } from '../../lib/format';
import { CountUp } from '../ui/CountUp';
import { Icon } from '../ui/Icon';
import { Skeleton } from '../ui/States';
import { Sparkline } from '../ui/Sparkline';
import './stattile.css';

type Props = {
  metric?: Metric | null;
  /** Every number shows its period: "This week". */
  periodLabel: string;
  state?: LoadState;
  /** Opens the list or report behind the number. */
  href?: string;
  icon?: string;
  /** Online and in-pharmacy income, say. Hover popover on plain tiles; always shown inline on soft tiles. */
  breakdown?: { label: string; value: string }[];
  /** Says what "not captured" means for this metric. */
  notCapturedNote?: string;
  onRetry?: () => void;
  /** Label to show while loading or on error, when there is no metric yet. */
  fallbackLabel?: string;
  /** Soft-palette identity tint. Fixed per tile; never changes with the number. */
  tint?: Tint;
  /** Trend curve under the number, from metric.history. Says its own period: "Last 8 weeks". */
  trendLabel?: string;
  trendPointLabels?: string[];
};

export type Tint = 'violet' | 'sky' | 'lime' | 'rose' | 'sun';

/** One number, its change, and what it's compared with. */
export function StatTile({
  metric,
  periodLabel,
  state = 'ready',
  href,
  icon,
  breakdown,
  notCapturedNote = "ConX doesn't record this yet.",
  onRetry,
  fallbackLabel,
  tint,
  trendLabel = 'Last 8 weeks',
  trendPointLabels,
}: Props) {
  const label = metric?.label ?? fallbackLabel ?? '';
  const unit = metric?.unit ?? 'count';
  const format = useCallback((n: number) => formatValue(n, unit), [unit]);

  let body;
  if (state === 'loading') {
    body = (
      <div role="status" aria-busy="true" className="cx-stat__loading">
        <span className="cx-visually-hidden">Loading {label}</span>
        <Skeleton width="55%" height={28} />
        <Skeleton width="80%" height={12} />
      </div>
    );
  } else if (state === 'error') {
    body = (
      <div className="cx-stat__error" role="alert">
        <p className="cx-stat__muted">
          <Icon name="triangle-warning" size={14} /> Couldn't load this number.
        </p>
        {onRetry && (
          <button type="button" className="cx-link" onClick={onRetry}>
            Try again
          </button>
        )}
      </div>
    );
  } else if (state === 'empty' || !metric || metric.value === null) {
    body = (
      <div>
        <p className="cx-stat__value cx-stat__value--none">Not captured yet</p>
        <p className="cx-stat__muted">{state === 'empty' ? `No ${label.toLowerCase()} recorded ${inSentence(periodLabel)}.` : notCapturedNote}</p>
      </div>
    );
  } else {
    const delta = getDelta(metric);
    body = (
      <>
        <p className="cx-stat__value">
          <CountUp value={metric.value} format={format} decimals={unit === 'percent' ? 1 : 0} />
        </p>
        {delta ? (
          <p className={`cx-stat__delta is-${delta.tone}`}>
            <Icon
              name={delta.direction === 'up' ? 'arrow-small-up' : delta.direction === 'down' ? 'arrow-small-down' : 'minus-small'}
              size={14}
            />
            <span aria-hidden="true">{delta.label}</span>
            <span className="cx-visually-hidden">{delta.spoken}</span>
          </p>
        ) : (
          <p className="cx-stat__muted">No {metric.compareLabel} to compare with yet</p>
        )}
      </>
    );
  }

  const content = (
    <>
      <div className="cx-stat__head">
        <span className="cx-stat__label">
          {icon &&
            (tint ? (
              <span className="cx-stat__chip" aria-hidden="true">
                <Icon name={icon} size={15} />
              </span>
            ) : (
              <Icon name={icon} size={14} className="cx-stat__icon" />
            ))}
          {label}
        </span>
        <span className="cx-stat__period">{periodLabel}</span>
      </div>
      {body}
      {tint && breakdown && state === 'ready' && (
        <dl className="cx-stat__split">
          {breakdown.map((b) => (
            <div key={b.label} className="cx-stat__split-item">
              <dt>{b.label}</dt>
              <dd className="cx-num">{b.value}</dd>
            </div>
          ))}
        </dl>
      )}
      {tint && state === 'ready' && metric?.history && metric.history.length > 1 && (
        <div className="cx-stat__trend">
          <Sparkline values={metric.history} label={`${label}, ${trendLabel.toLowerCase()}`} pointLabels={trendPointLabels} format={format} />
          <span className="cx-stat__trend-label">{trendLabel}</span>
        </div>
      )}
      {!tint && breakdown && state === 'ready' && (
        <div className="cx-stat__breakdown" role="note">
          {breakdown.map((b) => (
            <span key={b.label} className="cx-stat__breakdown-row">
              <span>{b.label}</span>
              <span className="cx-num">{b.value}</span>
            </span>
          ))}
        </div>
      )}
      {!tint && href && state === 'ready' && <Icon name="arrow-right" size={14} className="cx-stat__go" />}
    </>
  );

  const soft = tint ? `cx-stat--soft is-${tint}` : '';

  return href && state === 'ready' ? (
    <Link to={href} className={`cx-stat cx-stat--link ${soft}`}>
      {content}
    </Link>
  ) : (
    <div className={`cx-stat ${soft}`} tabIndex={!tint && breakdown && state === 'ready' ? 0 : undefined}>
      {content}
    </div>
  );
}
