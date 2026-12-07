import type { PointerEvent } from 'react';
import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from 'motion/react';
import type { LoadState } from '../../types/contract';
import { fade, springFast, springFill, STAGGER } from '../../lib/motion';
import { Icon } from '../ui/Icon';
import { ErrorView, Skeleton } from '../ui/States';
import { ART as ART_IMG, hasArt } from '../ui/Art3D';
import './milestoneshelf.css';

export type Milestone = { id: string; label: string; icon: string; earnedOn: string | null; progress?: string };

/* Each badge has a fixed identity tint; tints never mean "good". */
const TINT: Record<string, 'violet' | 'sky' | 'rose' | 'sun' | 'lime'> = {
  stethoscope: 'violet',
  'badge-check': 'lime',
  flame: 'rose',
  megaphone: 'sky',
  coins: 'sun',
};

const dateFmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

/** "4 of 12 weeks" → { done: 4, total: 12, unit: 'weeks' }. Anything else is a plain note. */
function parseProgress(p?: string) {
  const m = p?.match(/^(\d+)\s+of\s+(\d+)\s*(.*)$/);
  if (!m) return null;
  const done = Number(m[1]);
  const total = Number(m[2]);
  return total > 0 ? { done: Math.min(done, total), total, unit: m[3] } : null;
}

type Props = {
  items: Milestone[];
  subtitle?: string;
  state?: LoadState;
  onRetry?: () => void;
};

/**
 * Milestones as a trophy shelf: real firsts and long habits, never daily counts or speed.
 * Earned badges glow in their own tint with the date; locked ones sit greyed with a lock and,
 * where there is one, a progress bar. The nearest measurable one is marked "Next up".
 */
export function MilestoneShelf({ items, subtitle = 'Earned for habits that keep patients safe, never for volume or speed.', state = 'ready', onRetry }: Props) {
  const reduce = useReducedMotion();
  const earned = items.filter((m) => m.earnedOn).length;
  const next = items
    .filter((m) => !m.earnedOn)
    .map((m) => ({ m, p: parseProgress(m.progress) }))
    .filter((x) => x.p)
    .sort((a, b) => b.p!.done / b.p!.total - a.p!.done / a.p!.total)[0]?.m.id;

  return (
    <section className="cx-card cx-shelf" aria-labelledby="cx-shelf-title">
      <div className="cx-card__header cx-shelf__header">
        <div>
          <h2 className="cx-card__title" id="cx-shelf-title">
            Milestones
          </h2>
          <p className="cx-card__subtitle">{subtitle}</p>
        </div>
        {state === 'ready' && items.length > 0 && (
          <div className="cx-shelf__score">
            <span className="cx-shelf__score-text">
              <Icon name="trophy" size={14} />
              <span className="cx-num">
                <strong>{earned}</strong> of {items.length} earned
              </span>
            </span>
            <span className="cx-shelf__segments" aria-hidden="true">
              {items.map((m, i) => (
                <motion.span
                  key={m.id}
                  className={`cx-shelf__segment ${i < earned ? 'is-on' : ''}`}
                  initial={{ scaleX: reduce || i >= earned ? 1 : 0 }}
                  animate={{ scaleX: 1 }}
                  transition={reduce ? fade : { ...springFill, delay: 0.3 + i * STAGGER * 2 }}
                />
              ))}
            </span>
          </div>
        )}
      </div>

      {state === 'loading' ? (
        <div className="cx-shelf__grid" role="status" aria-busy="true">
          <span className="cx-visually-hidden">Loading milestones</span>
          {[0, 1, 2, 3].map((k) => (
            <Skeleton key={k} height={208} style={{ borderRadius: 16 }} />
          ))}
        </div>
      ) : state === 'error' ? (
        <ErrorView what="milestones" onRetry={onRetry} />
      ) : items.length === 0 || state === 'empty' ? (
        <p className="cx-shelf__empty">Milestones appear here once the branch takes its first booking.</p>
      ) : (
        <ul className="cx-shelf__grid">
          {[...items]
            .sort((a, b) => Number(!!b.earnedOn) - Number(!!a.earnedOn))
            .map((m, i) => (
              <Badge key={m.id} m={m} i={i} isNext={m.id === next} reduce={!!reduce} />
            ))}
        </ul>
      )}
    </section>
  );
}

function Badge({ m, i, isNext, reduce }: { m: Milestone; i: number; isNext: boolean; reduce: boolean }) {
  const earned = !!m.earnedOn;
  const art = hasArt(m.icon) ? { src: ART_IMG[m.icon], tint: TINT[m.icon] ?? 'violet' } : null;
  const p = earned ? null : parseProgress(m.progress);

  // Pointer tilt: a few degrees, critically damped, so the badge feels like an object on a shelf
  const px = useMotionValue(0);
  const py = useMotionValue(0);
  const sx = useSpring(px, { bounce: 0, duration: 0.4 });
  const sy = useSpring(py, { bounce: 0, duration: 0.4 });
  const rotateY = useTransform(sx, [-0.5, 0.5], [-7, 7]);
  const rotateX = useTransform(sy, [-0.5, 0.5], [6, -6]);

  const onMove = (e: PointerEvent<HTMLLIElement>) => {
    if (reduce || e.pointerType !== 'mouse') return;
    const r = e.currentTarget.getBoundingClientRect();
    px.set((e.clientX - r.left) / r.width - 0.5);
    py.set((e.clientY - r.top) / r.height - 0.5);
  };
  const onLeave = () => {
    px.set(0);
    py.set(0);
  };

  const status = earned
    ? `Earned ${dateFmt.format(new Date(m.earnedOn!))}`
    : p
      ? `${p.done} of ${p.total} ${p.unit}`.trim()
      : (m.progress ?? 'Not yet');

  return (
    <motion.li
      className={`cx-badge is-${art?.tint ?? 'violet'} ${earned ? 'is-earned' : 'is-locked'} ${isNext ? 'is-next' : ''}`}
      style={reduce ? undefined : { rotateX, rotateY, transformPerspective: 700 }}
      initial={{ opacity: 0, y: reduce ? 0 : 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={reduce ? fade : { ...springFast, delay: 0.1 + i * STAGGER }}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
      aria-label={`${m.label}. ${earned ? status : `Locked. ${status}`}`}
    >
      {isNext && <span className="cx-badge__tag">Next up</span>}

      <span className="cx-badge__stage" aria-hidden="true">
        <span className="cx-badge__halo" />
        {art ? (
          <img className="cx-badge__art" src={art.src} alt="" width={96} height={96} draggable={false} />
        ) : (
          <span className="cx-badge__fallback">
            <Icon name={m.icon} size={32} />
          </span>
        )}
        {!earned && (
          <span className="cx-badge__lock">
            <Icon name="lock" size={12} />
          </span>
        )}
      </span>

      <span className="cx-badge__label">{m.label}</span>

      {earned ? (
        <span className="cx-badge__earned">
          <Icon name="medal" size={12} />
          {status}
        </span>
      ) : p ? (
        <span className="cx-badge__progress">
          <span className="cx-badge__track">
            <motion.span
              className="cx-badge__fill"
              initial={{ scaleX: reduce ? p.done / p.total : 0 }}
              animate={{ scaleX: p.done / p.total }}
              transition={reduce ? fade : { ...springFill, delay: 0.4 + i * STAGGER }}
            />
          </span>
          <span className="cx-badge__meta cx-num">{status}</span>
        </span>
      ) : (
        <span className="cx-badge__meta">{status}</span>
      )}
    </motion.li>
  );
}
