import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { useMemo, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import type { LeakCause, LoadState, Money, PmHome } from '../../types/contract';
import { Cell } from '../../components/layout/Dashboard';
import { PageHeader } from '../../components/shell/PageHeader';
import { PeriodControl, type PeriodValue } from '../../components/shell/PeriodControl';
import { NeedsActionList } from '../../components/data/NeedsActionList';
import { ChartCard } from '../../components/data/ChartCard';
import { ComparisonBarChart } from '../../components/data/charts';
import { SetupChecklist } from '../../components/data/SetupChecklist';
import { GoalsAndStreak, type WeekMark } from '../../components/data/GoalsAndStreak';
import { MilestoneShelf } from '../../components/data/MilestoneShelf';
import { ProductBar } from '../../components/data/ProductBar';
import { recallState, sickNotesActive } from '../../lib/addons';
import { withRecall, withSickNotes } from '../../lib/products';
import { MoneySummary } from '../../components/data/MoneySummary';
import { OpportunityList } from '../../components/data/OpportunityList';
import { Icon } from '../../components/ui/Icon';
import { Basis, Gbp } from '../../components/ui/Money';
import { ErrorView, LoadingRegion, SampleDataNote, Skeleton } from '../../components/ui/States';
import { useMock } from '../../lib/useMock';
import { PRESET_LABELS, formatRange, presetRange, inSentence } from '../../lib/period';
import { formatGbp } from '../../lib/format';
import { fade, springFill, STAGGER } from '../../lib/motion';
import { sampleBranches } from '../../lib/sample';
import type { PmContext } from './PmLayout';
import { Patients, RecallDue, TeamGoals } from './PmPeople';
import { useRecall } from './recall/shared';
import type { OpportunityRow } from '../../lib/recall';

/** The Patients list's service names, for "See who" on Home's patients to contact. */
const PATIENT_SERVICE: Record<string, string> = {
  weight: 'Weight management',
  'flu-nhs': 'Flu vaccination',
  'flu-private': 'Flu vaccination',
  'bp-check': 'Blood pressure check',
  contraception: 'Contraception',
  'travel-vacc': 'Travel vaccinations',
  'ear-wax': 'Ear wax removal',
};

/** Home's patients to contact come from the same opportunities as Recall, so the two always agree. */
function toDue(rows: OpportunityRow[]): PmHome['recall'] {
  return rows
    .filter((o) => o.offered && o.contactable > 0)
    .slice(0, 5)
    .map((o) => ({
      id: o.serviceId,
      serviceId: o.serviceId,
      service: o.name,
      reason: o.rule,
      due: o.contactable,
      valueGbp: o.value,
      basis: `${o.contactable.toLocaleString('en-GB')} patients you can contact × your price of ${formatGbp(o.price)}. ${(o.dueNow - o.contactable).toLocaleString('en-GB')} more are due but have opted out, have no contact details or were contacted recently.`,
      href: `/pm/patients?view=due-back${PATIENT_SERVICE[o.serviceId] ? `&service=${encodeURIComponent(PATIENT_SERVICE[o.serviceId])}` : ''}`,
    }));
}
import './pmhome.css';

/* ---------------- Sample data helpers ----------------
 * The mock holds one branch (Riverside Pharmacy, from the usage export). The two sample branches scale its
 * £ and counts so the switcher visibly changes every number. Rates and prices stay as they are. */

const BRANCH_SCALE: Record<string, number> = { 'branch-b': 0.6, 'branch-c': 1.4 };

function forBranch(data: PmHome, branchId: string): PmHome {
  const f = BRANCH_SCALE[branchId];
  if (!f) return data;
  const n = (v: number) => Math.max(0, Math.round(v * f));
  const m = <T extends Money>(x: T): T => ({ ...x, gbp: n(x.gbp), compareGbp: x.compareGbp === null ? null : n(x.compareGbp) });
  const branch = sampleBranches.find((b) => b.id === branchId);
  const earned = m(data.money.earned);
  return {
    ...data,
    branch: { id: branchId, name: branch?.name ?? branchId },
    money: {
      earned: { ...earned, onlineGbp: n(data.money.earned.onlineGbp), inPharmacyGbp: earned.gbp - n(data.money.earned.onlineGbp) },
      lost: m(data.money.lost),
      untapped: m(data.money.untapped),
      toRecover: m(data.money.toRecover),
    },
    recover: data.recover.map((r) => ({ ...r, valueGbp: r.valueGbp && n(r.valueGbp) })),
    conxValue: { ...data.conxValue, incomeGbp: n(data.conxValue.incomeGbp) },
    leaks: data.leaks.map((l) => ({ ...l, lostGbp: n(l.lostGbp) })),
    opportunities: data.opportunities.map((o) => ({ ...o, valueGbp: n(o.valueGbp) })),
    incomeByService: data.incomeByService.map((s) => ({ ...s, thisWeek: n(s.thisWeek), lastWeek: n(s.lastWeek) })),
    goals: data.goals.map((g) => ({ ...g, targetGbp: n(g.targetGbp), doneGbp: Math.min(n(g.doneGbp), n(g.targetGbp)) })),
    patients: {
      ...data.patients,
      newCount: n(data.patients.newCount),
      returningCount: n(data.patients.returningCount),
      compareNewCount: data.patients.compareNewCount === null ? null : n(data.patients.compareNewCount),
      compareReturningCount: data.patients.compareReturningCount === null ? null : n(data.patients.compareReturningCount),
      sources: data.patients.sources.map((s) => ({ ...s, patients: n(s.patients), incomeGbp: n(s.incomeGbp) })),
    },
    recall: data.recall.map((r) => ({ ...r, due: n(r.due), valueGbp: n(r.valueGbp) })),
    teamGoals: data.teamGoals.map((g) => ({ ...g, targetGbp: n(g.targetGbp), doneGbp: n(g.doneGbp) })),
  };
}

const LEAK_LABEL: Record<LeakCause, { label: string; basis: string; icon: string; action: string; href: string }> = {
  'no-show': { label: 'No-shows', basis: 'Booked patients who didn’t attend × the price of the service they booked.', icon: 'user-time', action: 'Rebook them', href: '/pm/appointments?filter=dna' },
  'late-cancel': { label: 'Late cancellations', basis: 'Cancellations inside the cut-off × the price of the service.', icon: 'calendar-xmark', action: 'See who cancelled', href: '/pm/appointments?filter=late-cancel' },
  unsaved: { label: 'Unsaved notes', basis: 'Consultations never saved, so there is no claimable record × price.', icon: 'document', action: 'Finish the notes', href: '/pm/appointments?filter=unsaved' },
  unpaid: { label: 'Unpaid orders', basis: 'Orders written off as unpaid after the overdue limit.', icon: 'receipt', action: 'Chase payment', href: '/pm/orders?filter=overdue' },
  refund: { label: 'Refunds', basis: 'Refunds paid back to patients.', icon: 'rotate-left', action: 'See refunds', href: '/pm/payments?filter=refunds' },
};

/* ---------------- Page ---------------- */

export function PmHomePage() {
  const { branchId } = useOutletContext<PmContext>();
  const [period, setPeriod] = useState<PeriodValue>({ period: presetRange('this-week'), compare: 'previous-period' });
  const [daysOverride, setDaysOverride] = useState<number | null>(null);
  const { state, data: raw, retry } = useMock<PmHome>('pm-home', `${branchId}|${period.period.preset}|${period.period.from}`);
  const recall = useRecall();
  const dueItems = useMemo(() => toDue(recall.rows), [recall.rows]);

  const periodLabel = period.period.preset === 'custom' ? formatRange(period.period) : PRESET_LABELS[period.period.preset];
  const data = useMemo(() => (raw ? forBranch(raw, branchId) : null), [raw, branchId]);
  const loading = state === 'loading';
  const cardState: LoadState = loading ? 'loading' : state === 'empty' ? 'empty' : 'ready';

  const header = (
    <PageHeader
      title="Home"
      subtitle={`${data && !loading ? data.branch.name : 'This branch'}: what it earned, what it lost, who came in and how it could earn more.`}
      period={<PeriodControl value={period} onChange={setPeriod} compareOptions={['previous-period']} />}
    />
  );

  if (state === 'error') {
    return (
      <div className="cx-dash cx-pm">
        <ProductBar products={[]} state="error" />
        {header}
        <div className="cx-card">
          <ErrorView what="Home" onRetry={retry} />
        </div>
      </div>
    );
  }

  const daysLive = daysOverride ?? data?.daysLive ?? 60;
  const showSetup = daysLive <= 28;

  // Streak: weeks before the branch went live can't count
  const liveWeeks = Math.floor(daysLive / 7);
  const weeks: WeekMark[] = (data?.weeks ?? []).map((w, i, all) => (all.length - 1 - i > liveWeeks && w !== 'current' ? 'not-clean' : w));
  const streak = Math.min(data?.streakWeeks ?? 0, liveWeeks);

  // Income by service: price × consultations
  const services = (data?.incomeByService ?? [])
    .map((s) => ({ ...s, now: s.priceGbp * s.thisWeek, before: s.priceGbp * s.lastWeek }))
    .sort((a, b) => b.now - a.now);
  const byChange = [...services].sort((a, b) => b.now - b.before - (a.now - a.before));
  const riser = byChange[0];
  const faller = byChange[byChange.length - 1];
  const servicesTitle = !riser
    ? 'Service income'
    : riser.now > riser.before
      ? `${riser.name} rose most, up ${formatGbp(riser.now - riser.before)} on last week${faller && faller.now < faller.before ? `; ${faller.name} fell most` : ''}`
      : 'Service income held steady against last week';

  let i = 0;

  return (
    <div className="cx-dash cx-pm">
      {/* Sick notes joins the bar only while the branch doesn't have it */}
      <ProductBar products={data ? withRecall(sickNotesActive() ? data.products : withSickNotes(data.products)) : []} state={loading ? 'loading' : 'ready'} />
      {header}

      <div className="cx-dash__grid">
        {showSetup && (
          <Cell span="12" i={i++} className="cx-pm__setup">
            <SetupChecklist steps={data?.setup ?? []} daysLive={daysLive} state={loading ? 'loading' : 'ready'} />
          </Cell>
        )}

        <Cell span="12" i={i++}>
          <MoneySummary money={data?.money ?? null} periodLabel={periodLabel} state={cardState} onRetry={retry} />
        </Cell>

        <Cell span="5" i={i++}>
          <Patients
            loading={loading}
            patients={data && state === 'empty' ? { ...data.patients, newCount: 0, returningCount: 0, sources: [] } : data?.patients}
            periodLabel={periodLabel}
          />
        </Cell>

        <Cell span="7" i={i++}>
          <RecallDue
            loading={loading || recall.state === 'loading'}
            items={state === 'empty' ? [] : dueItems}
            product={data ? recallState() : undefined}
          />
        </Cell>

        <Cell span="7" i={i++}>
          <NeedsActionList
            id="recover"
            title={
              data && !loading && data.recover.length
                ? `${formatGbp(data.money.toRecover.gbp)} can still come in ${inSentence(periodLabel)}`
                : 'Recover this week'
            }
            subtitle={
              <>
                Recover this week. Biggest £ first; each opens the list that fixes it. Orders count as overdue after 14 days.
              </>
            }
            items={data?.recover ?? []}
            state={cardState}
            showValue
            allClearNote="Unpaid orders, unsaved consultations and no-shows to rebook appear here, with their £."
          />
        </Cell>

        <Cell span="5" i={i++}>
          <ConxValue loading={loading} value={data?.conxValue} periodLabel={periodLabel} />
        </Cell>

        <Cell span="7" i={i++}>
          <Leaks loading={loading} leaks={data?.leaks ?? []} periodLabel={periodLabel} />
        </Cell>

        <Cell span="5" i={i++}>
          <AgainstGroup loading={loading} group={data?.group} periodLabel={periodLabel} />
        </Cell>

        <Cell span="7" i={i++}>
          <OpportunityList items={data?.opportunities ?? []} state={cardState} limit={3} />
        </Cell>

        <Cell span="5" i={i++} className="cx-pm__goals">
          <GoalsAndStreak
            money
            goals={(data?.goals ?? []).map((g) => ({ id: g.id, label: g.label, target: g.targetGbp, done: g.doneGbp }))}
            streakWeeks={streak}
            weeks={weeks}
            state={loading ? 'loading' : 'ready'}
          />
        </Cell>

        <Cell span="12" i={i++}>
          <TeamGoals loading={loading} goals={state === 'empty' ? [] : (data?.teamGoals ?? [])} periodLabel={periodLabel} />
        </Cell>

        <Cell span="12" i={i++}>
          <ChartCard
            title={servicesTitle}
            subtitle={`Price × consultations by service, ${inSentence(periodLabel)} vs last week. Prices are sample prices.`}
            state={loading ? 'loading' : services.length ? 'ready' : 'empty'}
            emptyNote="Services appear here once they have a saved consultation this week."
            ink="violet"
            legend={[
              { label: periodLabel, kind: 'series' },
              { label: 'Last week', kind: 'compare' },
            ]}
            table={{
              columns: ['Service', 'Price', periodLabel, 'Last week'],
              rows: services.map((s) => [s.name, formatGbp(s.priceGbp), `${formatGbp(s.now)} (${s.thisWeek})`, `${formatGbp(s.before)} (${s.lastWeek})`]),
            }}
            source="ConX consultations × your price list"
            footer={
              <Link to="/pm/settings/services?show=on" className="cx-link">
                See all services <Icon name="arrow-right" size={12} />
              </Link>
            }
          >
            <ComparisonBarChart
              data={services.slice(0, 8).map((s) => ({ name: s.name, value: s.now, compare: s.before }))}
              valueLabel={periodLabel}
              compareLabel="Last week"
              ink="--conx-soft-violet-ink"
              format={formatGbp}
            />
          </ChartCard>
        </Cell>

        <Cell span="12" i={i++}>
          <MilestoneShelf
            items={data?.milestones ?? []}
            subtitle="Earned for keeping the branch paid, never for volume or speed."
            state={loading ? 'loading' : 'ready'}
          />
        </Cell>
      </div>

      <footer className="cx-dash__footer">
        <SampleDataNote>
          <span>
            Sample data for design review. All names and figures are made up. Prices and NHS fees are sample values.
          </span>
        </SampleDataNote>
        <div className="cx-dash__review" role="group" aria-label="Review: days live">
          <span>Review: days live</span>
          <SegmentedControl label="Days live" size="sm" value={String(daysLive)} onChange={(d) => setDaysOverride(Number(d))}>
            {[5, 60].map((d) => (
              <SegmentedControlItem key={d} value={String(d)} label={`Day ${d}`} />
            ))}
          </SegmentedControl>
        </div>
      </footer>
    </div>
  );
}

/* ---------------- Is ConX paying off? ---------------- */

function ConxValue({ loading, value, periodLabel }: { loading: boolean; value?: PmHome['conxValue']; periodLabel: string }) {
  const reduce = useReducedMotion();
  if (loading || !value) {
    return (
      <section className="cx-card cx-conxv">
        <LoadingRegion label="ConX value">
          <Skeleton width="60%" height={16} />
          <Skeleton height={28} />
          <Skeleton height={28} />
          <Skeleton width="80%" height={40} />
        </LoadingRegion>
      </section>
    );
  }
  const { incomeGbp, planCostGbp } = value;
  const multiple = planCostGbp > 0 ? incomeGbp / planCostGbp : 0;
  const share = incomeGbp > 0 ? Math.min(1, planCostGbp / incomeGbp) : 1;
  const net = incomeGbp - planCostGbp;
  const rows = [
    { key: 'income', label: 'Income through ConX', gbp: incomeGbp, basis: 'Saved consultations booked or delivered in ConX × your prices.' },
    { key: 'cost', label: 'ConX plan cost', gbp: planCostGbp, basis: "This branch's ConX plan from the Healthya price book, per week." },
  ];

  return (
    <section className="cx-card cx-conxv" aria-labelledby="cx-conxv-title">
      <div className="cx-card__header">
        <div>
          <h2 className="cx-card__title" id="cx-conxv-title">
            {multiple >= 1
              ? `ConX brought in ${multiple.toLocaleString('en-GB', { maximumFractionDigits: 1 })}× what it costs`
              : `ConX brought in less than it costs ${inSentence(periodLabel)}`}
          </h2>
          <p className="cx-card__subtitle">
            Is ConX paying off? {periodLabel}. Plan cost from the Healthya price book.
          </p>
        </div>
      </div>

      <div className="cx-conxv__body">
        <div
          className="cx-conxv__ring"
          role="img"
          aria-label={`Income through ConX ${formatGbp(incomeGbp)}. The plan cost of ${formatGbp(planCostGbp)} is ${Math.round(share * 100)}% of it.`}
        >
          <svg viewBox="0 0 120 120" aria-hidden="true">
            <motion.circle
              className="cx-conxv__arc is-income"
              cx="60"
              cy="60"
              r="50"
              initial={{ pathLength: reduce ? 1 : 0 }}
              animate={{ pathLength: 1 }}
              transition={reduce ? fade : { ...springFill, delay: 0.2 }}
            />
            <motion.circle
              className="cx-conxv__arc is-cost"
              cx="60"
              cy="60"
              r="50"
              initial={{ pathLength: reduce ? share : 0 }}
              animate={{ pathLength: share }}
              transition={reduce ? fade : { ...springFill, delay: 0.45 }}
            />
          </svg>
          <span className="cx-conxv__mult">
            <strong className="cx-num">{multiple.toLocaleString('en-GB', { maximumFractionDigits: 1 })}×</strong>
            <span>return</span>
          </span>
        </div>
        <ul className="cx-conxv__key">
          {rows.map((r) => (
            <li key={r.key} className={`cx-conxv__row is-${r.key}`}>
              <span className="cx-conxv__dot" aria-hidden="true" />
              <span className="cx-conxv__label">{r.label}</span>
              <Basis basis={r.basis} className="cx-conxv__gbp" label={`${r.label} ${formatGbp(r.gbp)}. How it was worked out`}>
                <Gbp value={r.gbp} />
              </Basis>
            </li>
          ))}
        </ul>
      </div>

      <p className="cx-conxv__net">
        {net >= 0 ? 'After the plan cost, ConX left you' : 'ConX cost you'}{' '}
        <Basis basis={`Income through ConX ${formatGbp(incomeGbp)} − plan cost ${formatGbp(planCostGbp)}.`}>
          <strong className="cx-num">{formatGbp(Math.abs(net))}</strong>
        </Basis>{' '}
        {net >= 0 ? `${inSentence(periodLabel)}.` : `more than it brought in ${inSentence(periodLabel)}.`}
      </p>
    </section>
  );
}

/* ---------------- Where money leaks ---------------- */

function Leaks({ loading, leaks, periodLabel }: { loading: boolean; leaks: PmHome['leaks']; periodLabel: string }) {
  const reduce = useReducedMotion();
  const sorted = [...leaks].sort((a, b) => b.lostGbp - a.lostGbp);
  const total = sorted.reduce((n, l) => n + l.lostGbp, 0);
  const pc = (v: number) => `${v.toLocaleString('en-GB', { maximumFractionDigits: 1 })}%`;

  return (
    <section className="cx-card cx-leaks" aria-labelledby="cx-leaks-title">
      <div className="cx-card__header">
        <div>
          <h2 className="cx-card__title" id="cx-leaks-title">
            {loading || sorted.length === 0
              ? 'Where money was lost'
              : total > 0
                ? `${formatGbp(total)} lost ${inSentence(periodLabel)}`
                : `Nothing lost ${inSentence(periodLabel)}`}
          </h2>
          <p className="cx-card__subtitle">Where the money went, biggest first. Each one opens the list that fixes it.</p>
        </div>
      </div>

      {loading ? (
        <LoadingRegion label="money lost">
          {[0, 1, 2, 3].map((k) => (
            <Skeleton key={k} height={36} />
          ))}
        </LoadingRegion>
      ) : sorted.length === 0 ? (
        <p className="cx-card__subtitle">Causes appear here once the branch has its first booking.</p>
      ) : (
        <ul className="cx-leaks__list">
          {sorted.map((l, k) => {
            const meta = LEAK_LABEL[l.cause];
            const side = (avg: number) => (l.rate - avg > 0.05 ? 'more' : l.rate - avg < -0.05 ? 'less' : 'same');
            const g = side(l.groupAverageRate);
            const n = side(l.nationalAverageRate);
            const worse = g === 'more' && n === 'more';
            const better = g === 'less' && n === 'less';
            const word = { more: 'More than', less: 'Less than', same: 'Same as' };
            const verdict =
              g === n
                ? `${word[g]} your group and the national average`
                : `${word[g]} your group, ${word[n].toLowerCase()} the national average`;
            return (
              <motion.li
                key={l.cause}
                className="cx-leak"
                initial={{ opacity: 0, y: reduce ? 0 : 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={reduce ? fade : { ...springFill, delay: 0.1 + k * STAGGER }}
              >
                <span className="cx-leak__icon" aria-hidden="true">
                  <Icon name={meta.icon} size={14} />
                </span>
                <span className="cx-leak__main">
                  <span className="cx-leak__name">{meta.label}</span>
                  <span className={`cx-leak__verdict ${worse ? 'is-worse' : better ? 'is-better' : ''}`}>
                    <Icon name={worse ? 'arrow-trend-up' : better ? 'check' : 'minus-small'} size={11} />
                    {verdict}
                  </span>
                </span>
                <Basis
                  basis={`${meta.basis} It happened on ${pc(l.rate)} of bookings here; your group averages ${pc(l.groupAverageRate)} and all ConX pharmacies average ${pc(l.nationalAverageRate)}.`}
                  className="cx-leak__gbp"
                  label={`${meta.label} ${formatGbp(l.lostGbp)}. How it was worked out`}
                >
                  {formatGbp(l.lostGbp)}
                </Basis>
                <Link to={meta.href} className="cx-link cx-leak__action">
                  {meta.action} <Icon name="arrow-right" size={12} />
                </Link>
              </motion.li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/* ---------------- Against your group ---------------- */

const GAUGE_ARC = 'M 10 62 A 50 50 0 0 1 110 62';

/** Half-circle gauge: violet arc for this branch, a dashed tick for the group average, a solid tick for the national average. */
function Gauge({ share, avgShare, natShare, delay, reduce }: { share: number; avgShare: number; natShare: number; delay: number; reduce: boolean }) {
  const you = Math.max(0, Math.min(1, share));
  const tick = (v: number) => {
    const angle = Math.PI * (1 - Math.max(0, Math.min(1, v)));
    const at = (r: number) => ({ x: 60 + r * Math.cos(angle), y: 62 - r * Math.sin(angle) });
    return { a: at(40), b: at(60) };
  };
  const g = tick(avgShare);
  const n = tick(natShare);
  return (
    <svg className="cx-gauge" viewBox="0 0 120 70" aria-hidden="true">
      <path className="cx-gauge__track" d={GAUGE_ARC} />
      <motion.path
        className="cx-gauge__fill"
        d={GAUGE_ARC}
        initial={{ pathLength: reduce ? you : 0 }}
        animate={{ pathLength: you }}
        transition={reduce ? fade : { ...springFill, delay }}
      />
      <line className="cx-gauge__avg" x1={g.a.x} y1={g.a.y} x2={g.b.x} y2={g.b.y} />
      <line className="cx-gauge__nat" x1={n.a.x} y1={n.a.y} x2={n.b.x} y2={n.b.y} />
    </svg>
  );
}

function AgainstGroup({ loading, group, periodLabel }: { loading: boolean; group?: PmHome['group']; periodLabel: string }) {
  const reduce = useReducedMotion();
  if (loading || !group) {
    return (
      <section className="cx-card cx-group">
        <LoadingRegion label="group comparison">
          <Skeleton width="70%" height={16} />
          <Skeleton height={56} />
          <Skeleton height={56} />
        </LoadingRegion>
      </section>
    );
  }
  const perDiff = group.incomePerConsultationGbp - group.groupAverageGbp;
  const gbp2 = (v: number) => `£${v.toFixed(2)}`;
  const pct0 = (v: number) => `${Math.round(v)}%`;
  const rows = [
    {
      key: 'per',
      label: 'Income per consultation',
      you: group.incomePerConsultationGbp,
      avg: group.groupAverageGbp,
      nat: group.nationalAverageGbp,
      max: Math.max(group.incomePerConsultationGbp, group.groupAverageGbp, group.nationalAverageGbp) * 1.2,
      fmt: gbp2,
      gap: (d: number) => gbp2(Math.abs(d)),
      basis: 'Earned from services ÷ saved consultations.',
    },
    {
      key: 'kept',
      label: 'Share of possible income kept',
      you: group.keptShare,
      avg: group.groupKeptShare,
      nat: group.nationalKeptShare,
      max: 100,
      fmt: pct0,
      gap: (d: number) => `${Math.abs(Math.round(d))} pts`,
      basis: 'Earned ÷ (earned + lost + untapped).',
    },
  ];

  return (
    <section className="cx-card cx-group" aria-labelledby="cx-group-title">
      <div className="cx-card__header">
        <div>
          <h2 className="cx-card__title" id="cx-group-title">
            {perDiff < 0
              ? `Each consultation earns £${Math.abs(perDiff).toFixed(2)} less than the group average`
              : `Each consultation earns £${perDiff.toFixed(2)} more than the group average`}
          </h2>
          <p className="cx-card__subtitle">
            Against your group and all ConX pharmacies, {inSentence(periodLabel)}. Averages only; no other pharmacy is named.
          </p>
        </div>
      </div>
      <ul className="cx-group__list">
        {rows.map((r, k) => (
          <li key={r.key} className="cx-group__row">
            <Gauge share={r.you / r.max} avgShare={r.avg / r.max} natShare={r.nat / r.max} delay={0.2 + k * 0.12} reduce={!!reduce} />
            <Basis basis={r.basis} className="cx-group__you" label={`${r.label}: ${r.fmt(r.you)}. How it was worked out`}>
              {r.fmt(r.you)}
            </Basis>
            <span className="cx-group__label">{r.label}</span>
            {[
              { name: 'group average', v: r.avg },
              { name: 'national average', v: r.nat },
            ].map((c) => {
              const d = r.you - c.v;
              return (
                <span key={c.name} className={`cx-group__diff ${d >= 0 ? 'is-better' : 'is-worse'}`}>
                  <Icon name={d >= 0 ? 'check' : 'arrow-trend-down'} size={12} />
                  {r.gap(d)} {d >= 0 ? 'above' : 'below'} {c.name} ({r.fmt(c.v)})
                </span>
              );
            })}
          </li>
        ))}
      </ul>
      <ul className="cx-group__key" aria-hidden="true">
        <li>
          <span className="cx-group__key-you" /> This branch
        </li>
        <li>
          <span className="cx-group__key-avg" /> Group average
        </li>
        <li>
          <span className="cx-group__key-nat" /> National average
        </li>
      </ul>
    </section>
  );
}
