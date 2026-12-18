import { Button } from '@astryxdesign/core/Button';
import type { LoadState, Money, PmHome } from '../../types/contract';
import { formatGbp } from '../../lib/format';
import { Basis, Gbp } from '../ui/Money';
import { EmptyView, ErrorView, LoadingRegion, Skeleton } from '../ui/States';
import './moneysummary.css';

type Props = {
  money: PmHome['money'] | null;
  periodLabel: string; // "This week"
  state?: LoadState;
  onRetry?: () => void;
};

type Tone = 'success' | 'critical' | 'neutral';

/** "+£170 vs last week". Tone follows whether higher is better; null = no judgement (Untapped). */
export function moneyDelta(m: Money, higherIsBetter: boolean | null): { label: string; tone: Tone; icon: string } | null {
  if (m.compareGbp === null) return null;
  const diff = Math.round(m.gbp - m.compareGbp);
  if (diff === 0) return { label: `Same as ${m.compareLabel}`, tone: 'neutral', icon: 'minus-small' };
  const better = higherIsBetter === null ? null : higherIsBetter ? diff > 0 : diff < 0;
  return {
    label: `${diff > 0 ? '↑' : '↓'} ${formatGbp(Math.abs(diff))} on ${m.compareLabel}`,
    tone: better === null ? 'neutral' : better ? 'success' : 'critical',
    icon: diff > 0 ? 'arrow-trend-up' : 'arrow-trend-down',
  };
}

/**
 * The page's one highlighted card: what the branch earned, lost and left untapped,
 * and how much of the possible total it kept.
 */
export function MoneySummary({ money, periodLabel, state = 'ready', onRetry }: Props) {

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
              </div>
            ))}
          </div>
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
          {periodLabel}’s money
        </h2>
        <EmptyView
          icon="tags"
          title="Set your prices to see what the branch earned"
          body="Every £ on Home is your price × what was delivered."
          action={<Button label="Set prices" variant="primary" href="/pm/settings/consultation-prices" />}
        />
      </section>
    );
  }

  const { earned, lost, untapped } = money;

  // Three big numbers, one line each (pharmacy counter pass): no bar, no split, no kept %
  return (
    <section className="cx-money" aria-labelledby="cx-money-title">
      <h2 className="cx-money__title" id="cx-money-title">
        {periodLabel}’s money
      </h2>
      <div className="cx-money__figures">
        <Figure kind="earned" label="Earned" money={earned} delta={moneyDelta(earned, true)} />
        <Figure kind="lost" label="Lost" money={lost} delta={moneyDelta(lost, false)} />
        <Figure kind="untapped" label="You could earn" money={untapped} delta={null} />
      </div>
    </section>
  );
}

function Figure({
  kind,
  label,
  money,
  delta,
}: {
  kind: 'earned' | 'lost' | 'untapped';
  label: string;
  money: Money;
  delta: ReturnType<typeof moneyDelta>;
}) {
  return (
    <div className={`cx-money__fig is-${kind}`}>
      <span className="cx-money__label">
        <span className={`cx-money__dot is-${kind}`} aria-hidden="true" />
        {label}
      </span>
      <span className="cx-money__value">
        <Basis basis={money.basis} label={`${label} ${formatGbp(money.gbp)}. How it was worked out`}>
          <Gbp value={money.gbp} />
        </Basis>
      </span>
      {delta && (
        <span className="cx-money__delta">
          {delta.label}
        </span>
      )}
    </div>
  );
}
