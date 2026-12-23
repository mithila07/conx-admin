import { Button } from '@astryxdesign/core/Button';
import { motion, useReducedMotion } from 'motion/react';
import type { LoadState, PmHome, StaffMilestones } from '../../types/contract';
import { TeamMilestones } from './TeamMilestones';
import { BADGES } from './badges';
import { fade, springFast, springFill, STAGGER } from '../../lib/motion';
import { Icon } from '../ui/Icon';
import { ErrorView, Skeleton } from '../ui/States';
import './milestoneshelf.css';

export type Milestone = NonNullable<PmHome['milestones']>[number];


const dateFmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

/** "4 of 12 weeks" → { done: 4, total: 12 }. Anything else is a plain note. */
function parseProgress(p?: string) {
  const m = p?.match(/^(\d+)\s+of\s+(\d+)/);
  if (!m || Number(m[2]) <= 0) return null;
  return { done: Math.min(Number(m[1]), Number(m[2])), total: Number(m[2]) };
}

type Props = {
  items: Milestone[];
  /** Each team member's own milestones, shown under the branch's. */
  staff?: StaffMilestones[];
  state?: LoadState;
  onRetry?: () => void;
};

/**
 * Milestones as badges, one each. The essential steps come first, in the order they are done, with
 * the next one named and linked; the money milestones follow. Earned badges are in full colour with
 * a date; badges still to earn are the same art in grey with a lock.
 */
export function MilestoneShelf({ items, staff = [], state = 'ready', onRetry }: Props) {
  const essential = items.filter((m) => m.group === 'essential');
  const later = items.filter((m) => m.group !== 'essential');
  const next = essential.find((m) => !m.earnedOn);
  const earned = items.filter((m) => m.earnedOn).length;
  const ready = state === 'ready' && items.length > 0;

  return (
    <section className="cx-card cx-shelf" aria-labelledby="cx-shelf-title">
      <div className="cx-card__header cx-shelf__header">
        <div>
          <h2 className="cx-card__title" id="cx-shelf-title">
            Milestones
          </h2>
          <p className="cx-card__subtitle">The steps every branch needs, the money milestones that follow, and each team member's own.</p>
        </div>
        {ready && (
          <span className="cx-shelf__score cx-num">
            <Icon name="trophy" size={14} />
            <span>
              <strong>{earned}</strong> of {items.length} earned
            </span>
          </span>
        )}
      </div>

      {state === 'loading' ? (
        <div className="cx-shelf__row" role="status" aria-busy="true">
          <span className="cx-visually-hidden">Loading milestones</span>
          {[0, 1, 2, 3, 4, 5].map((k) => (
            <Skeleton key={k} height={168} style={{ borderRadius: 16 }} />
          ))}
        </div>
      ) : state === 'error' ? (
        <ErrorView what="milestones" onRetry={onRetry} />
      ) : !ready ? (
        <p className="cx-shelf__empty">Milestones appear here once the branch is set up.</p>
      ) : (
        <>
          {essential.length > 0 && (
            <div className="cx-shelf__group">
              <GroupTitle id="cx-shelf-essential" title="Get started" items={essential} />
              <ul className="cx-shelf__row" aria-labelledby="cx-shelf-essential">
                {essential.map((m, i) => (
                  <Badge key={m.id} m={m} i={i} isNext={m === next} />
                ))}
              </ul>
              {next && (
                <div className="cx-shelf__next">
                  <p>
                    <strong>Next: {next.label.charAt(0).toLowerCase() + next.label.slice(1)}.</strong> {next.why}
                  </p>
                  {next.href && next.action && <Button label={next.action} variant="secondary" size="sm" href={next.href} />}
                </div>
              )}
            </div>
          )}
          {later.length > 0 && (
            <div className="cx-shelf__group">
              <GroupTitle id="cx-shelf-later" title="Further along" items={later} />
              <ul className="cx-shelf__row is-later" aria-labelledby="cx-shelf-later">
                {later.map((m, i) => (
                  <Badge key={m.id} m={m} i={essential.length + i} isNext={false} />
                ))}
              </ul>
            </div>
          )}
          {staff.length > 0 && <TeamMilestones staff={staff} />}
        </>
      )}
    </section>
  );
}

function GroupTitle({ id, title, items }: { id: string; title: string; items: Milestone[] }) {
  return (
    <div className="cx-shelf__group-title">
      <h3 id={id}>{title}</h3>
      <span className="cx-num">
        {items.filter((m) => m.earnedOn).length} of {items.length}
      </span>
    </div>
  );
}

function Badge({ m, i, isNext }: { m: Milestone; i: number; isNext: boolean }) {
  const reduce = useReducedMotion();
  const src = BADGES[m.icon];
  const p = m.earnedOn ? null : parseProgress(m.progress);
  const date = m.earnedOn ? dateFmt.format(new Date(m.earnedOn)) : null;

  return (
    <motion.li
      className={`cx-badge ${date ? 'is-earned' : 'is-locked'}`}
      initial={{ opacity: 0, y: reduce ? 0 : 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={reduce ? fade : { ...springFast, delay: 0.05 + i * STAGGER }}
    >
      <span className="cx-badge__stage" aria-hidden="true">
        {src ? (
          <img className="cx-badge__art" src={src} alt="" width={96} height={96} draggable={false} />
        ) : (
          <span className="cx-badge__fallback">
            <Icon name={m.icon} size={32} />
          </span>
        )}
        {!date && (
          <span className="cx-badge__lock">
            <Icon name="lock" size={12} />
          </span>
        )}
      </span>
      <span className="cx-badge__text">
        <span className="cx-badge__label">{m.label}</span>
        <span className="cx-badge__meta cx-num">
          {date ? (
            <>
              <span className="cx-visually-hidden">Earned </span>
              {date}
            </>
          ) : isNext ? (
            <span className="cx-badge__tag">Next up</span>
          ) : (
            (m.progress ?? 'Not earned yet')
          )}
        </span>
        {p && (
          <span className="cx-badge__track" aria-hidden="true">
            <motion.span
              className="cx-badge__fill"
              initial={{ scaleX: reduce ? p.done / p.total : 0 }}
              animate={{ scaleX: p.done / p.total }}
              transition={reduce ? fade : { ...springFill, delay: 0.3 }}
            />
          </span>
        )}
      </span>
    </motion.li>
  );
}
