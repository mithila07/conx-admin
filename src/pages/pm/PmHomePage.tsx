import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { useMemo, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import type { LoadState, Money, PmHome } from '../../types/contract';
import { Cell } from '../../components/layout/Dashboard';
import { PageHeader } from '../../components/shell/PageHeader';
import { PeriodControl, type PeriodValue } from '../../components/shell/PeriodControl';
import { NeedsActionList } from '../../components/data/NeedsActionList';
import { SetupChecklist } from '../../components/data/SetupChecklist';
import { ProductBar } from '../../components/data/ProductBar';
import { recallState, sickNotesActive } from '../../lib/addons';
import { withRecall, withSickNotes } from '../../lib/products';
import { MoneySummary } from '../../components/data/MoneySummary';
import { ErrorView, SampleDataNote } from '../../components/ui/States';
import { useMock } from '../../lib/useMock';
import { PRESET_LABELS, formatRange, presetRange } from '../../lib/period';
import { formatGbp } from '../../lib/format';
import { sampleBranches } from '../../lib/sample';
import type { PmContext } from './PmLayout';
import { RecallDue } from './PmPeople';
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
      period={<PeriodControl value={period} onChange={setPeriod} compareOptions={[]} />}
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

        <Cell span="7" i={i++}>
          <NeedsActionList
            id="recover"
            title="Do these now"
            items={data?.recover ?? []}
            state={cardState}
            showValue
            limit={5}
            allClearNote="Notes to finish, orders to chase and no-shows to rebook appear here."
          />
        </Cell>

        <Cell span="5" i={i++}>
          <RecallDue
            loading={loading || recall.state === 'loading'}
            items={state === 'empty' ? [] : dueItems}
            product={data ? recallState() : undefined}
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

