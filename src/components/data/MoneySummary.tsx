import { Button } from '@astryxdesign/core/Button';
import type { ReactNode } from 'react';
import { inSentence } from '../../lib/period';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import type { LoadState, Money, PmHome } from '../../types/contract';
import { fade, springFill } from '../../lib/motion';
import { formatGbp } from '../../lib/format';
import { Icon } from '../ui/Icon';
import { Basis, Gbp, Num } from '../ui/Money';
import { EmptyView, ErrorView, LoadingRegion, Skeleton } from '../ui/States';
import './moneysummary.css';

type Props = {
  money: PmHome['money'] | null;
  periodLabel: string; // "This week"
  state?: LoadState;
  onRetry?: () => void;
  /** Anchor or route for "To recover". */
  recoverHref?: string;
};

type Tone = 'success' | 'critical' | 'neutral';

/** "+£170 vs last week". Tone follows whether higher is better; null = no judgement (Untapped). */
export function moneyDelta(m: Money, higherIsBetter: boolean | null): { label: string; tone: Tone; icon: string } | null {
  if (m.compareGbp === null) return null;
  const diff = Math.round(m.gbp - m.compareGbp);
  if (diff === 0) return { label: `No change vs ${m.compareLabel}`, tone: 'neutral', icon: 'minus-small' };
  const better = higherIsBetter === null ? null : higherIsBetter ? diff > 0 : diff < 0;
  return {
    label: `${diff > 0 ? '+' : '−'}${formatGbp(Math.abs(diff))} vs ${m.compareLabel}`,
    tone: better === null ? 'neutral' : better ? 'success' : 'critical',
    icon: diff > 0 ? 'arrow-trend-up' : 'arrow-trend-down',
  };
}

/**
 * The page's one highlighted card: what the branch earned, lost and left untapped,
 * and how much of the possible total it kept.
 */
export function MoneySummary({ money, periodLabel, state = 'ready', onRetry, recoverHref = '#recover' }: Props) {
  const reduce = useReducedMotion();

  if (state === 'loading' || (state === 'ready' && !money)) {
    return (
      <section className="cx-money">
        <LoadingRegion label="money this week">
          <Skeleton width="30%" height={16} />
          <div className="cx-money__figures">
            {[0, 1, 2].map((k) => (
              <div key={k} className="cx-money__fig">
                <Skeleton width="40%" height={12} />
                <Skeleton width="70%" height={40} />
                <Skeleton width="55%" height={12} />
              </div>
            ))}
          </div>
          <Skeleton height={14} />
        </LoadingRegion>
      </section>
    );
  }
  if (state === 'error') {
    return (
      <section className="cx-money">
        <ErrorView what="Money this week" onRetry={onRetry} />
      </section>
    );
  }
  if (state === 'empty' || !money) {
    return (
      <section className="cx-money" aria-labelledby="cx-money-title">
        <h2 className="cx-money__title" id="cx-money-title">
          Money {inSentence(periodLabel)}
        </h2>
        <EmptyView
          icon="tags"
          title="Set your prices to see what the branch earned"
          body="Every £ on Home is your price × what was delivered. Once your services have prices, what you earned, lost and could earn shows here."
          action={<Button label="Set prices" variant="primary" href="/pm/settings/consultation-prices" />}
        />
      </section>
    );
  }

  const { earned, lost, untapped, toRecover } = money;
  const possible = earned.gbp + lost.gbp + untapped.gbp;
  const kept = possible > 0 ? (earned.gbp / possible) * 100 : 0;
  const segs = [
    { key: 'earned', label: 'Earned', gbp: earned.gbp },
    { key: 'lost', label: 'Lost', gbp: lost.gbp },
    { key: 'untapped', label: 'You could earn, at least', gbp: untapped.gbp },
  ];

  return (
    <section className="cx-money" aria-labelledby="cx-money-title">
      <div className="cx-money__head">
        <div>
          <h2 className="cx-money__title" id="cx-money-title">
            Money {inSentence(periodLabel)}
          </h2>
          <p className="cx-money__sub">Your prices × what was delivered, compared with {earned.compareLabel}. Hover a figure to see how it was worked out.</p>
        </div>
        <Link to={recoverHref} className="cx-money__recover">
          <span className="cx-money__recover-icon" aria-hidden="true">
            <Icon name="hand-holding-usd" size={16} />
          </span>
          <span>
            <span className="cx-money__recover-value cx-num">{formatGbp(toRecover.gbp)}</span> still to recover
          </span>
          <Icon name="arrow-small-right" size={14} className="cx-money__recover-go" />
        </Link>
      </div>

      <div className="cx-money__figures">
        <Figure
          kind="earned"
          label="Earned"
          money={earned}
          delta={moneyDelta(earned, true)}
          extra={
            <span className="cx-money__split cx-num">
              Online {formatGbp(earned.onlineGbp)} · In pharmacy {formatGbp(earned.inPharmacyGbp)}
            </span>
          }
        />
        <Figure kind="lost" label="Lost" money={lost} delta={moneyDelta(lost, false)} extra={<span className="cx-money__split">Money that's gone</span>} />
        <Figure
          kind="untapped"
          label="Untapped"
          prefix="at least"
          money={untapped}
          delta={moneyDelta(untapped, null)}
          extra={<span className="cx-money__split">A minimum, never a promise</span>}
        />
      </div>

      <div className="cx-money__kept">
        <p className="cx-money__kept-line">
          Kept{' '}
          <strong>
            <Num value={kept} decimals={0} suffix="%" />
          </strong>{' '}
          of what the branch could have earned {inSentence(periodLabel)}
        </p>
        <div
          className="cx-money__bar"
          role="img"
          aria-label={`Earned ${formatGbp(earned.gbp)}, lost ${formatGbp(lost.gbp)}, could earn at least ${formatGbp(untapped.gbp)}. Kept ${Math.round(kept)}%.`}
        >
          {segs.map((s, i) => (
            <motion.span
              key={s.key}
              className={`cx-money__seg is-${s.key}`}
              style={{ flexGrow: s.gbp, flexBasis: 0 }}
              initial={{ scaleX: reduce ? 1 : 0, opacity: reduce ? 0 : 1 }}
              animate={{ scaleX: 1, opacity: 1 }}
              transition={reduce ? fade : { ...springFill, delay: 0.25 + i * 0.12 }}
            />
          ))}
        </div>
        <ul className="cx-money__key" aria-hidden="true">
          {segs.map((s) => (
            <li key={s.key}>
              <span className={`cx-money__dot is-${s.key}`} />
              {s.label} <strong className="cx-num">{formatGbp(s.gbp)}</strong>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function Figure({
  kind,
  label,
  prefix,
  money,
  delta,
  extra,
}: {
  kind: 'earned' | 'lost' | 'untapped';
  label: string;
  prefix?: string;
  money: Money;
  delta: ReturnType<typeof moneyDelta>;
  extra?: ReactNode;
}) {
  return (
    <div className={`cx-money__fig is-${kind}`}>
      <span className="cx-money__label">
        <span className={`cx-money__dot is-${kind}`} aria-hidden="true" />
        {label}
      </span>
      <span className="cx-money__value">
        {prefix && <span className="cx-money__prefix">{prefix}</span>}
        <Basis basis={money.basis} label={`${label}${prefix ? `, ${prefix}` : ''} ${formatGbp(money.gbp)}. How it was worked out`}>
          <Gbp value={money.gbp} />
        </Basis>
      </span>
      {delta && (
        <span className={`cx-money__delta is-${delta.tone}`}>
          <Icon name={delta.icon} size={12} />
          {delta.label}
        </span>
      )}
      {extra}
    </div>
  );
}
