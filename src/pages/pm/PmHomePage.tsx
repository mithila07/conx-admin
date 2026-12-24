import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { useMemo, useState, type ReactNode } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import type { ConxCostLine, LoadState, Money, PmHome, RecallSettings, ServiceSetting } from '../../types/contract';
import { useSetting } from '../../lib/settings';
import { Cell } from '../../components/layout/Dashboard';
import { PageHeader } from '../../components/shell/PageHeader';
import { PeriodControl } from '../../components/shell/PeriodControl';
import { NeedsActionList } from '../../components/data/NeedsActionList';
import { ServiceHistory } from '../../components/data/ServiceHistory';
import { SetupChecklist } from '../../components/data/SetupChecklist';
import { GoalsAndStreak, type WeekMark } from '../../components/data/GoalsAndStreak';
import { MilestoneShelf } from '../../components/data/MilestoneShelf';
import { ProductBar } from '../../components/data/ProductBar';
import { recallActive, recallState, sickNotesActive } from '../../lib/addons';
import { withRecall, withSickNotes } from '../../lib/products';
import { MoneySummary } from '../../components/data/MoneySummary';
import { FreeSlots } from '../../components/data/FreeSlots';
import { availableFrom, freeSlotsBasis, freeSlotsValue } from '../../lib/freeSlots';
import { Icon } from '../../components/ui/Icon';
import { Basis, Gbp } from '../../components/ui/Money';
import { ErrorView, LoadingRegion, SampleDataNote, Skeleton } from '../../components/ui/States';
import { useMock } from '../../lib/useMock';
import { usePagePeriod } from '../../lib/usePagePeriod';
import { inSentence, periodWords } from '../../lib/period';
import { formatGbp } from '../../lib/format';
import { fade, springFill } from '../../lib/motion';
import { sampleBranches } from '../../lib/sample';
import type { PmContext } from './PmLayout';
import { Patients, TeamGoals } from './PmPeople';
import { ContactsToFix, PatientsToInvite, RecallThisWeek } from './PmRecall';
import { inToday } from '../../lib/recall';
import { useRecall } from './recall/shared';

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
    consultations: {
      ...data.consultations,
      saved: n(data.consultations.saved),
      compareDue: data.consultations.compareDue === null ? null : n(data.consultations.compareDue),
      savedGbp: n(data.consultations.savedGbp),
      unsaved: n(data.consultations.unsaved),
      unsavedGbp: n(data.consultations.unsavedGbp),
      didNotAttend: n(data.consultations.didNotAttend),
      cancelledLate: n(data.consultations.cancelledLate),
      neverStartedGbp: n(data.consultations.neverStartedGbp),
      prescriptions: n(data.consultations.prescriptions),
      bookedOnline: n(data.consultations.bookedOnline),
    },
    recover: data.recover.map((r) => ({ ...r, valueGbp: r.valueGbp && n(r.valueGbp) })),
    conxValue: (() => {
      const income = data.conxValue.income.map((l) => ({ ...l, count: n(l.count), gbp: n(l.gbp) }));
      return {
        incomeGbp: income.reduce((s, l) => s + l.gbp, 0),
        income,
        // Monthly charges stay as they are; usage scales with the branch
        costs: data.conxValue.costs.map((c) => (c.count === undefined ? c : { ...c, count: n(c.count), gbp: Math.round(n(c.count) * (c.unitGbp ?? 0) * 100) / 100 })),
      };
    })(),
    leaks: data.leaks.map((l) => ({ ...l, lostGbp: n(l.lostGbp) })),
    opportunities: data.opportunities.map((o) => ({ ...o, valueGbp: n(o.valueGbp) })),
    incomeByService: data.incomeByService.map((s) => {
      const conditions = s.conditions?.map((c) => ({ ...c, weeks: c.weeks.map(n) }));
      const weeks = s.weeks.map((w, i) => (conditions ? conditions.reduce((t, c) => t + (c.weeks[i] ?? 0), 0) : n(w)));
      return { ...s, conditions, weeks, thisWeek: weeks[weeks.length - 1] ?? 0, lastWeek: weeks[weeks.length - 2] ?? 0 };
    }),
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

/** Every "vs last week" names the period before the one picked. */
function comparedWith(d: PmHome, compareLabel: string): PmHome {
  const { earned, lost, untapped, toRecover } = d.money;
  return {
    ...d,
    money: { earned: { ...earned, compareLabel }, lost: { ...lost, compareLabel }, untapped: { ...untapped, compareLabel }, toRecover: { ...toRecover, compareLabel } },
    consultations: { ...d.consultations, compareLabel },
    patients: { ...d.patients, compareLabel },
  };
}

/* ---------------- Page ---------------- */

export function PmHomePage() {
  const { branchId } = useOutletContext<PmContext>();
  const [period, setPeriod] = usePagePeriod();
  const [daysOverride, setDaysOverride] = useState<number | null>(null);
  const { state, data: raw, retry } = useMock<PmHome>('pm-home', `${branchId}|${period.period.preset}|${period.period.from}`);
  const recall = useRecall();
  const recallRow = recallActive() && recall.state !== 'error' && recall.state !== 'empty';

  const periodLabel = periodWords(period.period).thisLabel;
  const autoFill = useSetting<RecallSettings>('recall', branchId).saved?.fillQuiet ?? false;
  const services = useSetting<ServiceSetting[]>('services', branchId);
  const { lastLabel } = periodWords(period.period);
  const data = useMemo(() => (raw ? comparedWith(forBranch(raw, branchId), lastLabel) : null), [raw, branchId, lastLabel]);
  const loading = state === 'loading';
  const cardState: LoadState = loading ? 'loading' : state === 'empty' ? 'empty' : 'ready';

  const header = (
    <PageHeader
      title="Home"
      subtitle={`${data && !loading ? data.branch.name : 'This branch'}: what you delivered, what it was worth and what can still come in.`}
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

  // Day 5 review: a branch still being set up has earned nothing yet
  const milestones = (data?.milestones ?? []).map((m) => (showSetup ? { ...m, earnedOn: null, progress: undefined } : m));

  // Review: ?slots=few (nearly fully booked) or ?slots=norota
  const slotsReview = new URLSearchParams(window.location.search).get('slots');
  const available = data?.freeSlots && availableFrom(data.freeSlots, services.saved);
  const freeSlots =
    available && slotsReview === 'few'
      ? { ...available, days: available.days.map((d, k) => ({ ...d, booked: d.booked + d.free - (k === 0 ? 3 : k === 3 ? 1 : 0), free: k === 0 ? 3 : k === 3 ? 1 : 0, noNames: false })), free48h: 3 }
      : available && slotsReview === 'norota'
        ? { ...available, rotaSet: false }
        : available;
  const slotsLoading = loading || services.state === 'loading';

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
          <MoneySummary
            money={data?.money ?? null}
            consultations={data?.consultations}
            services={data?.incomeByService}
            recoverCount={data?.recover.length}
            periodLabel={periodLabel}
            state={cardState}
            onRetry={retry}
            free={
              freeSlots && freeSlots.rotaSet
                ? {
                    count: freeSlotsValue(freeSlots).free,
                    aboutGbp: freeSlotsValue(freeSlots).about,
                    lastWeek: freeSlots.lastWeekFree,
                    basis: freeSlotsBasis(freeSlots),
                  }
                : undefined
            }
          />
        </Cell>

        {/* Free slots always look forward from today, whatever the page period */}
        <Cell span="12" i={i++}>
          <FreeSlots data={freeSlots} state={slotsLoading ? 'loading' : 'ready'} recallOn={recallState() === 'in-use'} autoFill={autoFill} />
        </Cell>

        <Cell span="12" i={i++}>
          <ServiceHistory services={state === 'empty' ? [] : (data?.incomeByService ?? [])} weeks={data?.serviceWeeks ?? []} state={loading ? 'loading' : 'ready'} />
        </Cell>

        {/* Patients and the two Recall cards share one row and one height; without Recall it is two cards */}
        <Cell span={recallRow ? '4' : '5'} i={i++}>
          <Patients
            loading={loading}
            patients={data && state === 'empty' ? { ...data.patients, newCount: 0, returningCount: 0, sources: [] } : data?.patients}
            periodLabel={periodLabel}
          />
        </Cell>

        <Cell span={recallRow ? '4' : '7'} i={i++}>
          <PatientsToInvite r={recall} loading={loading || recall.state === 'loading'} isEmpty={state === 'empty'} />
        </Cell>

        {recallRow && (
          <Cell span="4" i={i++}>
            <RecallThisWeek r={recall} period={period.period} />
          </Cell>
        )}

        {recallRow && inToday(recall.data) > 0 && (
          <Cell span="12" i={i++}>
            <ContactsToFix r={recall} />
          </Cell>
        )}

        {/* Do these now (the four recover items, each with its £ and a button), then the branch’s money goals and the team’s, beside the ConX value and group cards */}
        <Cell span="7" i={i++} className="cx-pm__stack">
          <NeedsActionList
            id="recover"
            title={
              data && !loading && data.recover.length
                ? `${formatGbp(data.money.toRecover.gbp)} can still come in ${inSentence(periodLabel)}`
                : 'Do these now'
            }
            subtitle={
              <>
                Do these now. Biggest £ first; each opens the list that fixes it. Orders count as overdue after 14 days.
              </>
            }
            items={data?.recover ?? []}
            state={cardState}
            showValue
            allClearNote="Orders not paid, unfinished notes and no-shows to rebook appear here, with their £."
            limit={Infinity}
          />
          <div className="cx-pm__goals">
            <GoalsAndStreak
              money
              goals={(data?.goals ?? []).map((g) => ({ id: g.id, label: g.label, target: g.targetGbp, done: g.doneGbp }))}
              streakWeeks={streak}
              weeks={weeks}
              state={loading ? 'loading' : 'ready'}
            />
          </div>
          <TeamGoals loading={loading} goals={state === 'empty' ? [] : (data?.teamGoals ?? [])} periodLabel={periodLabel} />
        </Cell>

        <Cell span="5" i={i++} className="cx-pm__stack">
          <ConxValue loading={loading} value={data?.conxValue} periodLabel={periodLabel} />
          <AgainstGroup loading={loading} group={data?.group} periodLabel={periodLabel} />
        </Cell>



        <Cell span="12" i={i++}>
          <MilestoneShelf
            items={milestones}
            staff={(data?.staffMilestones ?? []).map((p) => (showSetup ? { ...p, items: p.items.map((m) => ({ ...m, earnedOn: null, progress: undefined })) } : p))}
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
  const { incomeGbp, income, costs } = value;
  const planCostGbp = Math.round(costs.reduce((s, c) => s + c.gbp, 0) * 100) / 100;
  const multiple = planCostGbp > 0 ? incomeGbp / planCostGbp : 0;
  const share = incomeGbp > 0 ? Math.min(1, planCostGbp / incomeGbp) : 1;
  const net = incomeGbp - planCostGbp;
  const rows = [
    { key: 'income', label: 'Income through ConX', gbp: incomeGbp, pence: false, basis: 'Saved consultations booked or delivered in ConX × your prices.' },
    { key: 'cost', label: 'What ConX cost', gbp: planCostGbp, pence: true, basis: 'Your ConX prices from Settings › Plan and billing, before VAT. Monthly charges are one week\'s share.' },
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
            Is ConX paying off? {periodLabel}, before VAT, at the prices on Plan and billing.
          </p>
        </div>
      </div>

      <div className="cx-conxv__body">
        <div
          className="cx-conxv__ring"
          role="img"
          aria-label={`Income through ConX ${formatGbp(incomeGbp)}. The plan cost of ${gbp2(planCostGbp)} is ${Math.round(share * 100)}% of it.`}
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
                <Gbp value={r.gbp} pence={r.pence} />
              </Basis>
            </li>
          ))}
        </ul>
      </div>

      <Breakdown
        title="What came in"
        total={formatGbp(incomeGbp)}
        scale={incomeGbp}
        reduce={!!reduce}
        lines={income.map((l, i) => ({ id: l.id, label: l.label, detail: `${l.count.toLocaleString('en-GB')} saved, at your prices`, gbp: l.gbp, amount: formatGbp(l.gbp), tone: `in-${i}` }))}
      />
      <Breakdown
        title="What ConX cost"
        total={gbp2(planCostGbp)}
        scale={incomeGbp}
        reduce={!!reduce}
        note={incomeGbp > 0 ? `Drawn to the same scale: ${Math.max(1, Math.round((planCostGbp / incomeGbp) * 100))}p of every £1 that came in.` : undefined}
        lines={costs.map((c, i) => ({ id: c.id, label: c.label, detail: <CostDetail c={c} />, gbp: c.gbp, amount: c.unitGbp === null ? 'No charge' : gbp2(c.gbp), tone: c.unitGbp === null ? 'free' : `cost-${i}` }))}
        more={
          <Link className="cx-link cx-conxv__more" to="/pm/settings/plan-and-billing?tab=usage">
            See this month on Plan and billing
          </Link>
        }
      />

      <p className="cx-conxv__net">
        {net >= 0 ? 'After the plan cost, ConX left you' : 'ConX cost you'}{' '}
        <Basis basis={`Income through ConX ${formatGbp(incomeGbp)} − plan cost ${gbp2(planCostGbp)}.`}>
          <strong className="cx-num">{gbp2(Math.abs(net))}</strong>
        </Basis>{' '}
        {net >= 0 ? `${inSentence(periodLabel)}.` : `more than it brought in ${inSentence(periodLabel)}.`}
      </p>
    </section>
  );
}

type BreakdownLine = { id: string; label: string; detail: ReactNode; gbp: number; amount: string; tone: string };

/**
 * One side of the ConX sum: a bar split into its parts, then the parts with the same swatches.
 * Both bars share one scale (what came in), so the cost bar shows how small it is beside the income.
 */
function Breakdown({ title, total, scale, lines, note, more, reduce }: { title: string; total: string; scale: number; lines: BreakdownLine[]; note?: string; more?: ReactNode; reduce: boolean }) {
  return (
    <section className="cx-conxv__part" aria-label={`${title}, ${total}`}>
      <h3 className="cx-conxv__subhead">
        <span>{title}</span>
        <strong className="cx-num">{total}</strong>
      </h3>
      <div className="cx-conxv__bar" aria-hidden="true">
        {lines
          .filter((l) => l.gbp > 0)
          .map((l, i) => (
            <motion.span
              key={l.id}
              className={`cx-conxv__seg is-${l.tone}`}
              initial={{ width: reduce ? `${(l.gbp / scale) * 100}%` : 0 }}
              animate={{ width: `${(l.gbp / scale) * 100}%` }}
              transition={reduce ? fade : { ...springFill, delay: 0.3 + i * 0.06 }}
            />
          ))}
      </div>
      {note && <p className="cx-conxv__note">{note}</p>}
      <ul className="cx-conxv__lines">
        {lines.map((l) => (
          <li key={l.id}>
            <span className={`cx-conxv__swatch is-${l.tone}`} aria-hidden="true" />
            <span className="cx-conxv__what">
              {l.label}
              <span className="cx-conxv__detail cx-num">{l.detail}</span>
            </span>
            <span className={`cx-conxv__amt cx-num${l.tone === 'free' ? ' is-free' : ''}`}>{l.amount}</span>
          </li>
        ))}
      </ul>
      {more}
    </section>
  );
}

const gbp2 = (v: number) => v.toLocaleString('en-GB', { style: 'currency', currency: 'GBP', minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** How a ConX charge was worked out: a week's share of a monthly price, or count × price (a discount shows the old price struck through). */
function CostDetail({ c }: { c: ConxCostLine }) {
  if (c.monthlyGbp !== undefined) return <>{formatGbp(c.monthlyGbp)} a month, a week&rsquo;s share</>;
  if (c.unitGbp === null) return <>{c.count?.toLocaleString('en-GB')}, free on your plan</>;
  return (
    <>
      {c.count?.toLocaleString('en-GB')} × {c.wasUnitGbp !== undefined && <s aria-label={`was ${gbp2(c.wasUnitGbp)}`}>{gbp2(c.wasUnitGbp)}</s>} {gbp2(c.unitGbp!)}
    </>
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
      basis: 'Earned ÷ (earned + lost + could earn).',
    },
  ];

  return (
    <section className="cx-card cx-group" aria-labelledby="cx-group-title">
      <div className="cx-card__header">
        <div>
          <h2 className="cx-card__title" id="cx-group-title">
            {perDiff < 0 ? (
              <>
                Each consultation earns £{Math.abs(perDiff).toFixed(2)} less than the group average.{' '}
                <Link to="/pm/settings/consultation-prices" className="cx-link">
                  Review your prices <Icon name="arrow-right" size={12} />
                </Link>
              </>
            ) : (
              `Each consultation earns £${perDiff.toFixed(2)} more than the group average`
            )}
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
                  {/* A gap to an average, not a trend: no arrow */}
                  <Icon name={d >= 0 ? 'check' : 'minus-small'} size={12} />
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
