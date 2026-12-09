import { Button } from '@astryxdesign/core/Button';
import { motion, useReducedMotion } from 'motion/react';
import type { LoadState } from '../../types/contract';
import { fade, springFast, springFill, STAGGER } from '../../lib/motion';
import { formatCount, formatGbp } from '../../lib/format';
import { Icon } from '../ui/Icon';
import { Art3D } from '../ui/Art3D';
import { ErrorView, LoadingRegion, Skeleton } from '../ui/States';
import './goals.css';

export type Goal = { id: string; label: string; target: number; done: number; icon?: string };
/** One square per week, oldest first. The last is the week in progress. */
export type WeekMark = 'clean' | 'paused' | 'not-clean' | 'current';

type Props = {
  goals: Goal[];
  streakWeeks: number;
  weeks: WeekMark[];
  /** The next streak milestone, for example 12. */
  nextMilestoneWeeks?: number;
  state?: LoadState;
  onRetry?: () => void;
  onChooseGoals?: () => void;
  /** Money goals (pharmacy manager v2): targets in £, and the streak counts weeks with nothing left to recover. */
  money?: boolean;
};

const MAX_GOALS = 3;

/**
 * Pharmacy managers only. Rewards habits that keep patients safe and the branch paid,
 * never volume or speed. Always on, so it stays light and never blocks work.
 */
export function GoalsAndStreak({ goals, streakWeeks, weeks, nextMilestoneWeeks = 12, state = 'ready', onRetry, onChooseGoals, money = false }: Props) {
  const reduce = useReducedMotion();

  if (state === 'loading') {
    return (
      <section className="cx-card cx-goals">
        <LoadingRegion label="goals and streak">
          <Skeleton width="45%" height={14} />
          {[0, 1, 2].map((i) => (
            <div key={i} style={{ display: 'grid', gap: 6 }}>
              <Skeleton width="70%" height={12} />
              <Skeleton width="100%" height={6} />
            </div>
          ))}
        </LoadingRegion>
      </section>
    );
  }
  if (state === 'error') {
    return (
      <section className="cx-card cx-goals">
        <ErrorView what="Goals and streak" onRetry={onRetry} compact />
      </section>
    );
  }

  const noGoals = state === 'empty' || goals.length === 0;
  const doneCount = goals.filter((g) => g.done >= g.target).length;
  const toMilestone = Math.max(0, nextMilestoneWeeks - streakWeeks);
  const label = (w: WeekMark) => (money ? MONEY_WEEK_LABEL[w] : WEEK_LABEL[w]);
  const fmt = (n: number) => (money ? formatGbp(n) : formatCount(n));
  const weekWord = streakWeeks === 1 ? 'week' : 'weeks';

  return (
    <section className="cx-card cx-goals" aria-labelledby="cx-goals-title">
      <div className="cx-card__header">
        <div>
          <h2 className="cx-card__title" id="cx-goals-title">
            {money ? 'Money goals this week' : "This week's goals"}
          </h2>
          <p className="cx-card__subtitle">
            {noGoals ? 'You choose them each Monday. Up to 3.' : `${doneCount} of ${goals.length} done · resets Monday`}
            {!noGoals && goals.length < MAX_GOALS && onChooseGoals && (
              <>
                {' · '}
                <button type="button" className="cx-link" onClick={onChooseGoals}>
                  Add a goal
                </button>
              </>
            )}
          </p>
        </div>
      </div>

      {noGoals ? (
        <div className="cx-goals__empty">
          <p>
            {money
              ? 'Pick up to 3 goals in pounds for this week, such as “Recover every overdue order” or “Earn £1,000 from services”. Progress shows here.'
              : 'Pick up to 3 goals for this week, such as “Close every unsaved consultation by Friday” or “Review questionnaires within 24 hours”. Progress shows here.'}
          </p>
          <Button label="Choose this week's goals" variant="secondary" onClick={onChooseGoals} />
        </div>
      ) : (
        <ul className="cx-goals__list">
          {goals.map((g, i) => {
            const pct = Math.min(1, g.target ? g.done / g.target : 0);
            const complete = g.done >= g.target;
            return (
              <li key={g.id} className={`cx-goal ${complete ? 'is-complete' : ''}`}>
                <div className="cx-goal__body">
                  <div className="cx-goal__row">
                    <span className="cx-goal__label">{g.label}</span>
                    {complete ? (
                      <motion.span
                        className="cx-goal__done"
                        initial={{ opacity: 0, scale: reduce ? 1 : 0.8 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={reduce ? fade : { ...springFast, delay: 0.5 }}
                      >
                        <Icon name="check" size={12} /> Done
                      </motion.span>
                    ) : (
                      <span className="cx-goal__count cx-num">
                        {fmt(g.done)} of {fmt(g.target)}
                      </span>
                    )}
                  </div>
                  <div
                    className="cx-goal__track"
                    role="progressbar"
                    aria-label={g.label}
                    aria-valuemin={0}
                    aria-valuemax={g.target}
                    aria-valuenow={g.done}
                  >
                    <motion.span
                      className="cx-goal__fill"
                      initial={{ scaleX: reduce ? pct : 0 }}
                      animate={{ scaleX: pct }}
                      transition={reduce ? { duration: 0 } : { ...springFill, delay: 0.2 + i * STAGGER * 2 }}
                    />
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <div className="cx-streak" aria-labelledby="cx-streak-title">
        <div className="cx-streak__head">
          <Art3D name="flame" size={64} halo className="cx-streak__art" />
          <div>
            <p className="cx-streak__title" id="cx-streak-title">
              {money ? (
                <>
                  <span className="cx-num">{streakWeeks}</span> {weekWord} in a row with nothing left to recover
                </>
              ) : (
                <>
                  <span className="cx-num">{streakWeeks}</span> clean {weekWord} in a row
                </>
              )}
            </p>
            <p className="cx-streak__note">
              {toMilestone > 0
                ? `${toMilestone} more for the ${nextMilestoneWeeks}-week milestone.`
                : `${nextMilestoneWeeks}-week milestone reached.`}{' '}
              {money
                ? 'A week counts when it ends with no unsaved consultations, no unpaid orders overdue and every no-show rebooked.'
                : 'A clean week ends with no unsaved consultations and no questionnaire older than 24 hours.'}
            </p>
          </div>
        </div>

        <ol className="cx-streak__weeks" aria-label={`Last ${weeks.length} weeks`}>
          {weeks.map((w, i) => (
            <motion.li
              key={i}
              className={`cx-streak__week is-${w}`}
              title={label(w)}
              initial={{ opacity: 0, scale: reduce ? 1 : 0.6 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={reduce ? fade : { ...springFast, delay: 0.2 + i * 0.025 }}
            >
              <span className="cx-visually-hidden">
                {i === weeks.length - 1 ? 'This week' : `${weeks.length - 1 - i} weeks ago`}: {label(w)}
              </span>
            </motion.li>
          ))}
        </ol>
        <ul className="cx-streak__key" aria-hidden="true">
          <li>
            <span className="cx-streak__week is-clean" /> {money ? 'Nothing left to recover' : 'Clean'}
          </li>
          <li>
            <span className="cx-streak__week is-paused" /> Paused (closed or holiday)
          </li>
          <li>
            <span className="cx-streak__week is-current" /> This week
          </li>
        </ul>
      </div>
    </section>
  );
}

const WEEK_LABEL: Record<WeekMark, string> = {
  clean: 'Clean week',
  paused: 'Paused: closed or holiday',
  'not-clean': 'Not clean',
  current: 'In progress',
};

const MONEY_WEEK_LABEL: Record<WeekMark, string> = {
  clean: 'Nothing left to recover',
  paused: 'Paused: closed or holiday',
  'not-clean': 'Money left to recover',
  current: 'In progress',
};
