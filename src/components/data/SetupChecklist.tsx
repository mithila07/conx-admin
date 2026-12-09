import { Button } from '@astryxdesign/core/Button';
import { motion, useReducedMotion } from 'motion/react';
import type { LoadState } from '../../types/contract';
import { fade, springFast, STAGGER } from '../../lib/motion';
import { Icon } from '../ui/Icon';
import { ProgressRing } from '../ui/ProgressRing';
import { ErrorView, LoadingRegion, Skeleton } from '../ui/States';
import './setup.css';

export type SetupStep = { step: string; doneOn: string | null };

type Props = {
  steps: SetupStep[];
  daysLive: number;
  /** Where each step is done. Keyed by step label. */
  actions?: Record<string, string>;
  state?: LoadState;
  onRetry?: () => void;
};

const SETUP_WINDOW_DAYS = 28;
const dateFmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });

/** A tick that draws itself. Completion is success: green, with a label. */
function DrawnTick() {
  const reduce = useReducedMotion();
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
      <motion.path
        d="M2.5 6.2 5 8.6 9.6 3.6"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={{ pathLength: reduce ? 1 : 0 }}
        animate={{ pathLength: 1 }}
        transition={reduce ? { duration: 0 } : { ...springFast, delay: 0.15 }}
      />
    </svg>
  );
}

/** First 4 weeks: the six activation steps, dates done, and the next step. Hidden once complete. */
export function SetupChecklist({ steps, daysLive, actions = {}, state = 'ready', onRetry }: Props) {
  const reduce = useReducedMotion();

  if (state === 'loading') {
    return (
      <section className="cx-card cx-setup">
        <LoadingRegion label="setup steps">
          <div className="cx-setup__top">
            <Skeleton width={72} height={72} style={{ borderRadius: 999 }} />
            <div style={{ display: 'grid', gap: 8, flex: 1 }}>
              <Skeleton width="40%" height={14} />
              <Skeleton width="65%" height={12} />
            </div>
          </div>
        </LoadingRegion>
      </section>
    );
  }
  if (state === 'error') {
    return (
      <section className="cx-card cx-setup">
        <ErrorView what="Your setup steps" onRetry={onRetry} compact />
      </section>
    );
  }

  const done = steps.filter((s) => s.doneOn).length;
  const next = steps.find((s) => !s.doneOn);
  const complete = !next;

  // Complete: the card retires from Home. It shows this once, then is hidden.
  if (complete) {
    return (
      <motion.section
        className="cx-card cx-setup cx-setup--complete"
        initial={{ opacity: 0, y: reduce ? 0 : 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={reduce ? fade : springFast}
        aria-live="polite"
      >
        <span className="cx-setup__ready-icon">
          <Icon name="badge-check" size={22} />
        </span>
        <div>
          <h2 className="cx-card__title">Ready for patients</h2>
          <p className="cx-card__subtitle">
            All {steps.length} setup steps are done. This card leaves Home from tomorrow, and your milestones keep the record.
          </p>
        </div>
      </motion.section>
    );
  }

  const daysLeft = Math.max(0, SETUP_WINDOW_DAYS - daysLive);

  return (
    <section className="cx-card cx-setup" aria-labelledby="cx-setup-title">
      <div className="cx-setup__top">
        <ProgressRing value={done / steps.length} label={`${done} of ${steps.length} setup steps done`}>
          <span className="cx-setup__ring-text cx-num">
            {done}/{steps.length}
          </span>
        </ProgressRing>
        <div className="cx-setup__intro">
          <h2 className="cx-card__title" id="cx-setup-title">
            Getting set up
          </h2>
          <p className="cx-card__subtitle">
            Day {daysLive} of your first {SETUP_WINDOW_DAYS}. Finish the {steps.length - done} remaining{' '}
            {steps.length - done === 1 ? 'step' : 'steps'} to be ready for patients
            {daysLeft > 0 ? `. This card stays on Home for ${daysLeft} more days.` : '.'}
          </p>
        </div>
        {next && (
          <div className="cx-setup__next">
            <span className="cx-setup__next-label">Next step</span>
            <Button label={next.step} variant="primary" href={actions[next.step]} />
          </div>
        )}
      </div>

      <ol className="cx-setup__steps">
        {steps.map((s, i) => {
          const isNext = s === next;
          return (
            <motion.li
              key={s.step}
              className={`cx-setup__step ${s.doneOn ? 'is-done' : ''} ${isNext ? 'is-next' : ''}`}
              initial={{ opacity: 0, y: reduce ? 0 : 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={reduce ? fade : { ...springFast, delay: i * STAGGER }}
            >
              <span className="cx-setup__mark" aria-hidden="true">
                {s.doneOn ? <DrawnTick /> : <span className="cx-num">{i + 1}</span>}
              </span>
              <span className="cx-setup__step-text">
                <span className="cx-setup__step-name">{s.step}</span>
                <span className="cx-setup__step-meta">
                  {s.doneOn ? `Done ${dateFmt.format(new Date(s.doneOn))}` : isNext ? 'Next' : 'To do'}
                </span>
              </span>
            </motion.li>
          );
        })}
      </ol>
    </section>
  );
}
