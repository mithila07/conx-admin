import { Button } from '@astryxdesign/core/Button';
import { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import type { LoadState, OpportunityKind, PmHome } from '../../types/contract';
import { fade, spring } from '../../lib/motion';
import { formatGbp } from '../../lib/format';
import { Icon } from '../ui/Icon';
import { ErrorView, LoadingRegion, Skeleton } from '../ui/States';
import './opportunitylist.css';

export type Opportunity = PmHome['opportunities'][number];

const KIND: Record<OpportunityKind, { icon: string; word: string; tint: 'violet' | 'sky' | 'lime' | 'rose' | 'sun' }> = {
  'idle-service': { icon: 'calendar-xmark', word: 'Switched on, not delivered', tint: 'violet' },
  'trending-service': { icon: 'arrow-trend-up', word: 'Trending across ConX', tint: 'sky' },
  'price-below-average': { icon: 'tags', word: 'Price below group average', tint: 'rose' },
  'free-capacity': { icon: 'clock', word: 'Free clinician hours', tint: 'lime' },
  product: { icon: 'apps', word: 'Healthya product', tint: 'sun' },
};

type Props = {
  title?: string;
  subtitle?: string;
  items: Opportunity[];
  state?: LoadState;
  onRetry?: () => void;
  /** Rows before "Show all". */
  limit?: number;
};

/**
 * Ranked ways to earn more, each with its £ and one action. Values are a floor:
 * "at least", never a promise. An opportunity without an estimate says so.
 */
export function OpportunityList({ title = 'Earn more', subtitle, items, state = 'ready', onRetry, limit = 4 }: Props) {
  const reduce = useReducedMotion();
  const [expanded, setExpanded] = useState(false);
  const ranked = [...items].sort((a, b) => b.valueGbp - a.valueGbp);
  const total = ranked.reduce((n, o) => n + o.valueGbp, 0);

  const header = (
    <div className="cx-card__header">
      <div>
        <h2 className="cx-card__title" id="cx-opps-title">
          {state === 'ready' && ranked.length ? `At least ${formatGbp(total)} a week you could add` : title}
        </h2>
        <p className="cx-card__subtitle">{subtitle ?? 'Ranked by £ a week. Estimates are a minimum, never a promise.'}</p>
      </div>
    </div>
  );

  if (state === 'loading') {
    return (
      <section className="cx-card cx-opps">
        {header}
        <LoadingRegion label="ways to earn more">
          {[0, 1, 2].map((k) => (
            <Skeleton key={k} height={64} style={{ borderRadius: 14 }} />
          ))}
        </LoadingRegion>
      </section>
    );
  }
  if (state === 'error') {
    return (
      <section className="cx-card cx-opps">
        {header}
        <ErrorView what="Earn more" onRetry={onRetry} compact />
      </section>
    );
  }
  if (state === 'empty' || ranked.length === 0) {
    return (
      <section className="cx-card cx-opps">
        {header}
        <p className="cx-opps__none">
          <Icon name="check" size={14} /> Nothing found this week. Ideas appear here when a switched-on service goes quiet, a price falls below the group
          average or the rota has free hours.
        </p>
      </section>
    );
  }

  return (
    <section className="cx-card cx-opps" aria-labelledby="cx-opps-title">
      {header}
      <ol className="cx-opps__list">
        <AnimatePresence initial={false}>
        {(expanded ? ranked : ranked.slice(0, limit)).map((o, i) => {
          const k = KIND[o.kind];
          return (
            <motion.li
              key={o.title}
              className={`cx-opp is-${k.tint}`}
              layout={reduce ? false : 'position'}
              initial={{ opacity: 0, y: reduce ? 0 : 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, transition: fade }}
              transition={reduce ? fade : { ...spring, delay: i < limit ? 0.15 + i * 0.05 : (i - limit) * 0.05 }}
            >
              <span className="cx-opp__icon" aria-hidden="true">
                <Icon name={k.icon} size={16} />
              </span>
              <span className="cx-opp__main">
                <span className="cx-opp__kind">{k.word}</span>
                <span className="cx-opp__title">{o.title}</span>
                <span className="cx-opp__basis">{o.basis}</span>
              </span>
              <span className="cx-opp__value">
                {o.valueGbp > 0 ? (
                  <>
                    <span className="cx-opp__floor">at least</span>
                    <span className="cx-num cx-opp__gbp">{formatGbp(o.valueGbp)}</span>
                    <span className="cx-opp__per">a week</span>
                  </>
                ) : (
                  <span className="cx-opp__per">Not estimated yet</span>
                )}
              </span>
              <span className="cx-opp__action">
                <Button label={o.action.label} href={o.action.href} variant={i === 0 ? 'primary' : 'secondary'} />
              </span>
            </motion.li>
          );
        })}
        </AnimatePresence>
      </ol>
      {ranked.length > limit && (
        <button type="button" className="cx-link cx-opps__more" onClick={() => setExpanded((e) => !e)} aria-expanded={expanded}>
          {expanded ? 'Show fewer' : `Show all ${ranked.length}`}
          <Icon name={expanded ? 'angle-small-up' : 'angle-small-down'} size={14} />
        </button>
      )}
    </section>
  );
}
