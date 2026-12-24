import { Button } from '@astryxdesign/core/Button';
import { IconButton } from '@astryxdesign/core/IconButton';
import { OverflowList } from '@astryxdesign/core/OverflowList';
import { Popover } from '@astryxdesign/core/Popover';
import { useState, type ReactNode } from 'react';
import { DropdownMenu } from '@astryxdesign/core/DropdownMenu';
import NumberFlow from '@number-flow/react';
import { inSentence } from '../../lib/period';
import { Link } from 'react-router-dom';
import type { LoadState, Money, PmHome } from '../../types/contract';
import { formatGbp } from '../../lib/format';
import { Icon } from '../ui/Icon';
import { Basis, Gbp } from '../ui/Money';
import { EmptyView, ErrorView, LoadingRegion, Skeleton } from '../ui/States';
import './moneysummary.css';

const MODE_LABEL = { face: 'Face to face', video: 'Video', phone: 'Phone' } as const;

type Props = {
  money: PmHome['money'] | null;
  /** How the appointments became consultations. Left out: only the £ figures show. */
  consultations?: PmHome['consultations'];
  /** What was delivered, for the counts by service. */
  services?: { name: string; thisWeek: number }[];
  /** Things on the Recover list. */
  recoverCount?: number;
  periodLabel: string; // "This week"
  state?: LoadState;
  onRetry?: () => void;
  /** Free slots, next 7 days (home-free-slots.md §2). Always looks forward from today. */
  free?: { count: number; aboutGbp: number; lastWeek: number; basis: string };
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
 * The page's one highlighted card: how the appointments became consultations and what each step
 * was worth, then what the branch earned, lost and can still get back.
 */
export function MoneySummary({ money, consultations, services = [], recoverCount, periodLabel, state = 'ready', onRetry, recoverHref = '#recover', free }: Props) {
  const [mode, setMode] = useState<'all' | 'face' | 'video' | 'phone'>('all');
  if (state === 'loading' || (state === 'ready' && !money)) {
    return (
      <section className="cx-money">
        <LoadingRegion label="money this week">
          <Skeleton width="30%" height={16} />
          <div className="cx-money__figures">
            {[0, 1, 2, 3].map((k) => (
              <div key={k} className="cx-money__fig">
                <Skeleton width="40%" height={12} />
                <Skeleton width="70%" height={40} />
                <Skeleton width="55%" height={12} />
              </div>
            ))}
          </div>
          <Skeleton width="40%" height={16} />
          <Skeleton height={132} />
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
          body="Every £ on Home is your price × what was delivered. Once your services have prices, what you earned and lost shows here."
          action={<Button label="Set prices" variant="primary" href="/pm/settings/consultation-prices" />}
        />
      </section>
    );
  }

  const { earned, lost } = money;
  const modes = consultations?.byMode ?? [];
  const totalCount = modes.reduce((s, m) => s + m.count, 0);
  const picked = modes.find((m) => m.mode === mode);
  const avg = { averageMins: mode === 'all' || !picked ? (consultations?.averageMins ?? 0) : picked.averageMins };
  const used = services.filter((s) => s.thisWeek > 0).sort((a, b) => b.thisWeek - a.thisWeek);

  return (
    <section className="cx-money" aria-labelledby="cx-money-title">
      <div className="cx-money__head">
        <div>
          <h2 className="cx-money__title" id="cx-money-title">
            Money {inSentence(periodLabel)}
          </h2>
          <p className="cx-money__sub">Your prices × what was delivered, compared with {earned.compareLabel}. Hover a £ to see how it was worked out.</p>
        </div>
        {consultations && (
          <dl className="cx-money__facts">
            <div>
              <dt>Average time</dt>
              <dd className="cx-money__avg">
                <strong className="cx-num">{avg.averageMins} min</strong>
                {consultations.byMode?.length ? (
                  <DropdownMenu
                    menuWidth={190}
                    renderTrigger={(props) => (
                      <button type="button" className="cx-money__mode" aria-label={`How the consultation was held: ${mode === 'all' ? 'all' : MODE_LABEL[mode]}`} {...props}>
                        {mode === 'all' ? 'all consultations' : MODE_LABEL[mode].toLowerCase()}
                        <Icon name="angle-small-down" size={14} />
                      </button>
                    )}
                    items={[
                      { label: `All (${totalCount})`, onClick: () => setMode('all'), endContent: mode === 'all' ? <Icon name="check" size={14} /> : undefined },
                      ...consultations.byMode
                        .filter((m) => m.count > 0)
                        .map((m) => ({ label: `${MODE_LABEL[m.mode]} (${m.count})`, onClick: () => setMode(m.mode), endContent: mode === m.mode ? <Icon name="check" size={14} /> : undefined })),
                    ]}
                  />
                ) : (
                  <span>{consultations.remote === 0 ? 'all face to face' : `${consultations.remote} by video or phone`}</span>
                )}
              </dd>
            </div>
            <div>
              <dt>PGD services used</dt>
              <dd>
                <strong className="cx-num">{used.length}</strong> of {consultations.servicesOn} switched on
              </dd>
            </div>
          </dl>
        )}
      </div>

      {consultations && <Week c={consultations} services={used} periodLabel={periodLabel} />}

      <div className="cx-money__figures">
        <Figure
          kind="earned"
          label="Earned"
          money={earned}
          delta={moneyDelta(earned, true)}
          extra={
            consultations && (
              <span className="cx-money__split cx-num">
                {formatGbp(consultations.savedGbp)} consultations, {formatGbp(earned.gbp - consultations.savedGbp)} orders
              </span>
            )
          }
          go={
            <Link to="/pm/reports/money" className="cx-link cx-money__go">
              See in Reports <Icon name="arrow-right" size={12} />
            </Link>
          }
        />
        <Figure
          kind="lost"
          label="Lost"
          money={lost}
          delta={moneyDelta(lost, false)}
          extra={
            <>
              <span className="cx-money__split">
                {consultations
                  ? `${consultations.didNotAttend + consultations.cancelledLate} no-shows, ${consultations.unsaved} ${consultations.unsaved === 1 ? 'note' : 'notes'} not finished`
                  : 'No-shows and notes not finished'}
              </span>
              <a
                href={recoverHref}
                className="cx-link cx-money__go"
                onClick={(e) => {
                  if (!recoverHref.startsWith('#')) return;
                  e.preventDefault();
                  document.getElementById(recoverHref.slice(1))?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }}
              >
                Do these now{recoverCount !== undefined ? ` (${recoverCount})` : ''} <Icon name="arrow-down" size={12} />
              </a>
            </>
          }
        />
        {free && (
          <div className="cx-money__fig is-free">
            <span className="cx-money__label">
              <span className="cx-money__dot is-free" aria-hidden="true" />
              Empty slots, next 7 days
            </span>
            <span className="cx-money__value">
              <NumberFlow className="cx-gbp cx-num" value={free.count} locales="en-GB" />
              <span className="cx-money__prefix">still empty</span>
            </span>
            {free.count !== free.lastWeek && (
              <span className={`cx-money__delta ${free.count > free.lastWeek ? 'is-critical' : 'is-success'}`}>
                <Icon name={free.count > free.lastWeek ? 'arrow-trend-up' : 'arrow-trend-down'} size={12} />
                {`${free.count > free.lastWeek ? '+' : '−'}${Math.abs(free.count - free.lastWeek)} vs last week`}
              </span>
            )}
            <span className="cx-money__split">
              <Basis basis={free.basis} label={`About ${formatGbp(free.aboutGbp)} you could miss. How it was worked out`}>
                <strong className="cx-num cx-money__miss">About {formatGbp(free.aboutGbp)}</strong>
              </Basis>{' '}
              you'll miss if they stay empty
            </span>
            <a
              href="#free-slots"
              className="cx-link cx-money__go"
              onClick={(e) => {
                e.preventDefault();
                document.getElementById('free-slots')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }}
            >
              Fill them <Icon name="arrow-down" size={12} />
            </a>
          </div>
        )}
      </div>
    </section>
  );
}

/* ---------------- How the appointments became consultations ---------------- */

function Week({ c, services, periodLabel }: { c: PmHome['consultations']; services: NonNullable<Props['services']>; periodLabel: string }) {
  const neverStarted = c.didNotAttend + c.cancelledLate;
  const started = c.saved + c.unsaved;
  const due = started + neverStarted;
  const diff = c.compareDue === null ? null : due - c.compareDue;
  const share = (n: number) => `${due > 0 ? Math.round((n / due) * 100) : 0}% of the ${due}`;

  const steps: { key: string; count: number; label: string; share: string; note?: string; loss?: { gbp: number; basis: string; text: string; link: string; href: string } }[] = [
    {
      key: 'due',
      count: due,
      label: 'Appointments scheduled',
      share: `Booked for ${inSentence(periodLabel)}`,
      note: `${c.bookedOnline} online, ${due - c.bookedOnline} in the pharmacy`,
    },
    {
      key: 'started',
      count: started,
      label: 'Consultations started',
      share: share(started),
      note: 'Every appointment started',
      loss: neverStarted
        ? {
            gbp: c.neverStartedGbp,
            basis: `The price of the ${neverStarted} that never started: ${c.didNotAttend} didn’t attend and ${c.cancelledLate} cancelled late.`,
            text: `lost: ${neverStarted} didn’t come`,
            link: 'Rebook',
            href: '/pm/appointments?view=list&v=rebook',
          }
        : undefined,
    },
    {
      key: 'saved',
      count: c.saved,
      label: 'Completed and saved',
      share: share(c.saved),
      note: 'Every consultation was saved',
      loss: c.unsaved
        ? {
            gbp: c.unsavedGbp,
            basis: `The price of the ${c.unsaved} started and not saved. Without saved notes there is nothing to claim.`,
            text: `waiting: ${c.unsaved} not saved`,
            link: 'Finish notes',
            href: '/pm/appointments?view=list&v=past',
          }
        : undefined,
    },
    {
      key: 'prescription',
      count: c.prescriptions,
      label: 'Prescriptions issued',
      share: `From the ${c.saved} completed`,
      note: 'No fee of their own',
    },
  ];

  return (
    <div className="cx-week">
      <ol className="cx-week__steps" aria-label={`Consultations ${inSentence(periodLabel)}`}>
        {steps.map((s) => (
          <li key={s.key} className="cx-step">
            <strong className="cx-step__count cx-num">{s.count}</strong>
            <span className="cx-step__what">
              <span className="cx-step__label">{s.label}</span>
              {s.key === 'due' && diff !== null ? (
                <span className={`cx-money__delta cx-num is-${diff > 0 ? 'success' : diff < 0 ? 'critical' : 'neutral'}`}>
                  <Icon name={diff > 0 ? 'arrow-trend-up' : diff < 0 ? 'arrow-trend-down' : 'minus-small'} size={12} />
                  {diff === 0 ? `No change vs ${c.compareLabel}` : `${diff > 0 ? '+' : '−'}${Math.abs(diff)} vs ${c.compareLabel}`}
                </span>
              ) : (
                <span className="cx-step__share cx-num">{s.share}</span>
              )}
            </span>
            <span className="cx-step__line">
              {s.loss ? (
                <>
                  <span className="cx-step__loss">
                    <Basis basis={s.loss.basis} label={`${formatGbp(s.loss.gbp)} ${s.loss.text}. How it was worked out`}>
                      <strong className="cx-num">{formatGbp(s.loss.gbp)}</strong>
                    </Basis>{' '}
                    {s.loss.text}
                  </span>
                  <Link to={s.loss.href} className="cx-link cx-money__go">
                    {s.loss.link} <Icon name="arrow-right" size={12} />
                  </Link>
                </>
              ) : (
                <span className="cx-step__share">{s.note}</span>
              )}
            </span>
          </li>
        ))}
      </ol>

      {services.length > 0 && (
        <div className="cx-week__foot">
          <span className="cx-step__share">Completed by service</span>
          {/* One line: services that don't fit go behind the three-dot button */}
          <OverflowList
            className="cx-week__services"
            gap={2}
            minVisibleItems={1}
            overflowRenderer={(hidden) => (
              <Popover
                label="More services"
                alignment="end"
                content={
                  <ul className="cx-week__more">
                    {hidden.map(({ index }) => (
                      <li key={services[index].name}>
                        {services[index].name} <strong className="cx-num">{services[index].thisWeek}</strong>
                      </li>
                    ))}
                  </ul>
                }
              >
                <IconButton label={`Show ${hidden.length} more ${hidden.length === 1 ? 'service' : 'services'}`} icon={<Icon name="menu-dots" size={14} />} variant="secondary" size="sm" />
              </Popover>
            )}
          >
            {services.map((s) => (
              <span key={s.name} className="cx-week__pill">
                {s.name} <strong className="cx-num">{s.thisWeek}</strong>
              </span>
            ))}
          </OverflowList>
        </div>
      )}
    </div>
  );
}

function Figure({
  kind,
  label,
  prefix,
  money,
  delta,
  extra,
  go,
}: {
  kind: 'earned' | 'lost' | 'recover' | 'untapped';
  label: string;
  prefix?: string;
  money: Money;
  delta: ReturnType<typeof moneyDelta>;
  extra?: ReactNode;
  go?: ReactNode;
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
      {go}
    </div>
  );
}
