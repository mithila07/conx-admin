import { motion, useReducedMotion } from 'motion/react';
import type { JourneyStage, LoadState } from '../../types/contract';
import { formatCount } from '../../lib/format';
import { STAGGER, springFill } from '../../lib/motion';
import { Icon } from '../ui/Icon';
import { ErrorView, LoadingRegion, Skeleton, EmptyView } from '../ui/States';
import './funnel.css';

export type FunnelStage = { stage: JourneyStage; count: number | null };

const STAGE_LABEL: Record<JourneyStage, string> = {
  booked: 'Booked',
  attended: 'Attended',
  saved: 'Notes saved',
  outcome: 'Outcome recorded',
  'follow-up': 'Follow-up',
};

const DROP_LABEL: Record<JourneyStage, string> = {
  booked: '',
  attended: "didn't attend",
  saved: 'not saved',
  outcome: 'no outcome recorded',
  'follow-up': 'no follow-up',
};

export type WeakestStep = { stage: JourneyStage; label: string; lost: number; rate: number };

/** The step that loses the largest share of the patients who reached it. */
export function weakestStep(stages: FunnelStage[]): WeakestStep | null {
  let worst: WeakestStep | null = null;
  for (let i = 1; i < stages.length; i++) {
    const prev = stages[i - 1].count;
    const cur = stages[i].count;
    if (prev === null || cur === null || prev === 0) continue;
    const lost = prev - cur;
    const rate = lost / prev;
    if (lost > 0 && (!worst || rate > worst.rate)) {
      worst = { stage: stages[i].stage, label: STAGE_LABEL[stages[i].stage], lost, rate };
    }
  }
  return worst;
}

type Props = {
  stages: FunnelStage[];
  /** Group average, as a share of booked (0 to 1) per stage. */
  compare?: Partial<Record<JourneyStage, number>>;
  compareLabel?: string;
  state?: LoadState;
  onRetry?: () => void;
};

/** Appointment journey: booked, attended, saved, outcome recorded. Follow-up shows as not captured yet. */
export function FunnelChart({ stages, compare, compareLabel = 'Group average', state = 'ready', onRetry }: Props) {
  const reduce = useReducedMotion();

  if (state === 'loading') {
    return (
      <LoadingRegion label="appointment journey">
        {[100, 92, 84, 70].map((w, i) => (
          <div key={i} className="cx-funnel__row">
            <Skeleton width={90} height={12} />
            <Skeleton width={`${w}%`} height={20} />
          </div>
        ))}
      </LoadingRegion>
    );
  }
  if (state === 'error') return <ErrorView what="The appointment journey" onRetry={onRetry} compact />;

  const top = stages[0]?.count ?? 0;
  if (state === 'empty' || !top) {
    return (
      <EmptyView
        icon="calendar-clock"
        title="No appointments booked in this period"
        body="The journey fills in from the first booking: booked, attended, notes saved and outcome recorded."
        compact
      />
    );
  }

  const weakest = weakestStep(stages);

  return (
    <div className="cx-funnel">
      {compare && (
        <ul className="cx-chart__legend" aria-label="Legend">
          <li>
            <span className="cx-chart__key is-series" aria-hidden="true" />
            This branch
          </li>
          <li>
            <span className="cx-chart__key is-compare" aria-hidden="true" />
            {compareLabel}
          </li>
        </ul>
      )}
      <ol className="cx-funnel__list">
        {stages.map((s, i) => {
          const prev = i > 0 ? stages[i - 1].count : null;
          const share = s.count === null ? 0 : s.count / top;
          const lost = s.count !== null && prev !== null ? prev - s.count : 0;
          const isWeakest = weakest?.stage === s.stage;
          const cmp = compare?.[s.stage];

          if (s.count === null) {
            return (
              <li key={s.stage} className="cx-funnel__row is-missing">
                <span className="cx-funnel__label">{STAGE_LABEL[s.stage]}</span>
                <span className="cx-funnel__track">
                  <span className="cx-funnel__missing">Not captured yet</span>
                </span>
                <span className="cx-funnel__value">–</span>
              </li>
            );
          }

          return (
            <li key={s.stage} className={`cx-funnel__row ${isWeakest ? 'is-weakest' : ''}`}>
              <span className="cx-funnel__label">{STAGE_LABEL[s.stage]}</span>
              <span className="cx-funnel__track">
                <motion.span
                  className="cx-funnel__bar"
                  initial={{ scaleX: reduce ? 1 : 0 }}
                  animate={{ scaleX: 1 }}
                  transition={reduce ? { duration: 0 } : { ...springFill, delay: i * STAGGER * 2 }}
                  style={{ width: `${share * 100}%` }}
                />
                {cmp !== undefined && (
                  <span
                    className="cx-funnel__compare"
                    style={{ left: `${cmp * 100}%` }}
                    title={`${compareLabel}: ${Math.round(cmp * 100)}% of booked`}
                  />
                )}
              </span>
              <span className="cx-funnel__value cx-num">
                {formatCount(s.count)}
                {i > 0 && <span className="cx-funnel__pct">{Math.round(share * 100)}%</span>}
              </span>
              {lost > 0 && (
                <span className={`cx-funnel__drop ${isWeakest ? 'is-weakest' : ''}`}>
                  {isWeakest && <Icon name="triangle-warning" size={12} />}
                  {formatCount(lost)} {DROP_LABEL[s.stage]}
                  {isWeakest && <strong> · weakest step</strong>}
                </span>
              )}
            </li>
          );
        })}
      </ol>
      {/* Screen readers get the full story in one sentence */}
      <p className="cx-visually-hidden">
        {stages
          .map((s) => `${STAGE_LABEL[s.stage]}: ${s.count === null ? 'not captured yet' : s.count}`)
          .join('. ')}
        .{weakest ? ` Weakest step: ${weakest.label}, ${weakest.lost} lost.` : ''}
      </p>
    </div>
  );
}
