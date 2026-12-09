import { useMemo, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import type { ActionItem, AdminHome, Metric, Tone } from '../../types/contract';
import { Cell } from '../../components/layout/Dashboard';
import { PageHeader } from '../../components/shell/PageHeader';
import { PeriodControl, type PeriodValue } from '../../components/shell/PeriodControl';
import { StatTile, type Tint } from '../../components/data/StatTile';
import { NeedsActionList } from '../../components/data/NeedsActionList';
import { DataTable, type Column } from '../../components/data/DataTable';
import { StatusBadge } from '../../components/data/StatusBadge';
import { Icon } from '../../components/ui/Icon';
import { CountUp } from '../../components/ui/CountUp';
import { ErrorView, SampleDataNote, Skeleton } from '../../components/ui/States';
import { useMock } from '../../lib/useMock';
import { PRESET_LABELS, formatRange, presetRange, inSentence } from '../../lib/period';
import { formatCount, formatGbp, getDelta } from '../../lib/format';
import { fade, springFill, STAGGER } from '../../lib/motion';
import type { AdminContext } from './AdminLayout';
import './adminhome.css';

/* ---------------- Sample data helpers ----------------
 * The mock holds the whole platform. Picking one client keeps that client's own rows (new
 * clients, health, failed payments) and scales the platform counts by its share of live
 * branches, so the switcher visibly changes every number. Sample data only. */

const SINGULAR: [RegExp, string][] = [
  [/\bpayments\b/, 'payment'],
  [/\balerts\b/, 'alert'],
  [/\bsetups\b/, 'setup'],
  [/\brequests\b/, 'request'],
  [/\bbranches\b/, 'branch'],
];

function retitle(item: ActionItem, count: number): ActionItem {
  let title = item.title.replace(/^\d+/, String(count));
  if (count === 1) for (const [re, one] of SINGULAR) title = title.replace(re, one);
  return { ...item, count, title };
}

function forClient(data: AdminHome, clientId: string): AdminHome {
  const c = data.clients.find((x) => x.id === clientId);
  if (!c) return data;
  const totalLive = data.clients.reduce((n, x) => n + (x.branchesLive ?? 0), 0) || 1;
  const f = (c.branchesLive ?? 0) / totalLive;
  const n = (v: number) => Math.round(v * f);
  const failed = (data.finance.failed ?? []).filter((x) => x.clientId === clientId);
  const newClients = data.newClients.filter((x) => x.id === clientId);
  const own: Record<string, number> = { s1: failed.length, s3: newClients.filter((x) => x.stalled).length };

  const seatsShift = (c.seatsUsedPct ?? 0) - (data.metrics.find((m) => m.id === 'seats-used')?.value ?? 0);
  const metrics = data.metrics.map((m): Metric => {
    switch (m.id) {
      case 'active-clients':
        return { ...m, id: 'branches-signed', label: 'Branches signed', value: c.branches ?? null, compareValue: c.branches ?? null, history: undefined };
      case 'branches-live':
        return { ...m, value: c.branchesLive ?? null, compareValue: Math.min(n(m.compareValue ?? 0), c.branchesLive ?? 0), history: m.history?.map(n) };
      case 'seats-used':
        return { ...m, value: c.seatsUsedPct ?? null, compareValue: (m.compareValue ?? 0) + seatsShift, history: m.history?.map((v) => Math.max(0, v + seatsShift)) };
      default:
        return { ...m, value: m.value === null ? null : n(m.value), compareValue: m.compareValue === null ? null : n(m.compareValue), history: m.history?.map(n) };
    }
  });

  return {
    ...data,
    needsAction: data.needsAction.map((a) => retitle(a, own[a.id] ?? n(a.count))).filter((a) => a.count > 0),
    support: {
      ...data.support,
      openIssues: n(data.support.openIssues),
      contactsThisWeek: n(data.support.contactsThisWeek),
      contactsLastWeek: data.support.contactsLastWeek === undefined ? undefined : n(data.support.contactsLastWeek),
      oldestOpenDays: n(data.support.openIssues) ? data.support.oldestOpenDays : 0,
      byAge: data.support.byAge?.map((b) => ({ ...b, count: n(b.count) })),
    },
    metrics,
    newClients,
    finance: {
      ...data.finance,
      failed,
      failedPayments: failed.length,
      invoicesDueThisWeek: Math.max(1, n(data.finance.invoicesDueThisWeek)),
      invoicesDueGbp: data.finance.invoicesDueGbp === undefined ? undefined : n(data.finance.invoicesDueGbp),
    },
    health: data.health.filter((h) => h.clientId === clientId),
    dataHealth: { recordingGaps: n(data.dataHealth.recordingGaps), testAccounts: n(data.dataHealth.testAccounts) },
  };
}

/* ---------------- Look ---------------- */

const TILE_LOOK: Record<string, { tint: Tint; icon: string; href: string }> = {
  'active-clients': { tint: 'violet', icon: 'building', href: '/admin/clients' },
  'branches-signed': { tint: 'violet', icon: 'building', href: '/admin/clients' },
  'branches-live': { tint: 'sky', icon: 'store-alt', href: '/admin/clients?view=branches' },
  'seats-used': { tint: 'lime', icon: 'users', href: '/admin/clients?sort=seats' },
  consultations: { tint: 'rose', icon: 'stethoscope', href: '/admin/reports' },
};

/** Six monthly points ending this month: "Jul", "Aug" ... */
function monthLabels(count: number) {
  const now = new Date();
  return Array.from({ length: count }, (_, i) =>
    new Date(now.getFullYear(), now.getMonth() - (count - 1 - i), 1).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' }),
  );
}

/** The six activation steps, in order, as the pharmacy manager's setup checklist shows them. */
const SETUP_STEPS = ['Add your team', 'Set opening hours', 'Set up rota and rooms', 'Switch on services', 'Sign PGDs in iLM', 'Take your first booking'];

/* Health: words with every tone, never colour alone. Thresholds are still to confirm. */
const HEALTH_LABEL: Record<Tone, string> = {
  critical: 'Act now',
  warning: 'Watch',
  success: 'On track',
  info: 'Setting up',
  neutral: 'No data yet',
};
const HEALTH_RANK: Record<Tone, number> = { critical: 3, warning: 2, info: 1, neutral: 1, success: 0 };
type HealthRow = AdminHome['health'][number] & { branches?: number; branchesLive?: number };
const healthScore = (h: HealthRow) => HEALTH_RANK[h.setup] + HEALTH_RANK[h.usage] + HEALTH_RANK[h.payment] + HEALTH_RANK[h.support];
const worstTone = (h: HealthRow): Tone =>
  (['critical', 'warning', 'success'] as Tone[]).find((t) => [h.setup, h.usage, h.payment, h.support].includes(t)) ?? 'info';

/* ---------------- Page ---------------- */

export function AdminHomePage() {
  const { clientId } = useOutletContext<AdminContext>();
  const [period, setPeriod] = useState<PeriodValue>({ period: presetRange('this-week'), compare: 'previous-period' });
  const { state, data: raw, retry } = useMock<AdminHome>('admin-home', `${clientId}|${period.period.preset}|${period.period.from}`);

  const periodLabel = period.period.preset === 'custom' ? formatRange(period.period) : PRESET_LABELS[period.period.preset];
  const data = useMemo(() => (raw ? (clientId === 'all' ? raw : forClient(raw, clientId)) : null), [raw, clientId]);
  const loading = state === 'loading';
  const empty = state === 'empty';
  const clientName = data?.clients.find((c) => c.id === clientId)?.name;

  const header = (
    <PageHeader
      title="Home"
      subtitle={
        clientName
          ? `${clientName}: what needs us today, and which team should act.`
          : 'Which clients need us today, and which team should act.'
      }
      period={
        <PeriodControl
          value={period}
          onChange={setPeriod}
          presets={['today', 'this-week', 'last-30', 'this-month']}
          compareOptions={['previous-period']}
        />
      }
    />
  );

  if (state === 'error') {
    return (
      <div className="cx-dash cx-admin">
        {header}
        <div className="cx-card">
          <ErrorView what="Home" onRetry={retry} />
        </div>
      </div>
    );
  }

  const months = monthLabels(6);
  const health: HealthRow[] = (data?.health ?? [])
    .map((h) => {
      const c = data?.clients.find((x) => x.id === h.clientId);
      return { ...h, branches: c?.branches, branchesLive: c?.branchesLive };
    })
    .sort((a, b) => healthScore(b) - healthScore(a) || a.name.localeCompare(b.name));
  let i = 0;

  return (
    <div className="cx-dash cx-admin">
      {header}

      <div className="cx-dash__grid">
        <Cell span="7" i={i++}>
          <NeedsActionList
            title="Needs action today"
            subtitle="Urgent first, then oldest first. Each opens the list that fixes it."
            items={empty ? [] : (data?.needsAction ?? [])}
            state={loading ? 'loading' : 'ready'}
            rankBy="severity"
            teamFilter
            limit={6}
            allClearNote="Failed payments, stalled setups, product requests, safety alerts and quiet branches appear here."
          />
        </Cell>

        <Cell span="5" i={i++}>
          <SupportLoad loading={loading} support={empty ? null : (data?.support ?? null)} periodLabel={periodLabel} />
        </Cell>

        {(data?.metrics ?? ['active-clients', 'branches-live', 'seats-used', 'consultations'].map((id) => ({ id }) as Metric)).map((m) => {
          const look = TILE_LOOK[m.id] ?? TILE_LOOK.consultations;
          return (
            <Cell span="3" i={i++} key={m.id}>
              <StatTile
                metric={loading ? null : m}
                state={loading ? 'loading' : empty ? 'empty' : 'ready'}
                fallbackLabel={{ 'active-clients': 'Active clients', 'branches-live': 'Branches live', 'seats-used': 'Seats used', consultations: 'Consultations' }[m.id]}
                periodLabel={periodLabel}
                icon={look.icon}
                tint={look.tint}
                href={look.href}
                trendLabel="Last 6 months"
                trendPointLabels={months}
                notCapturedNote="Not recorded for this client yet."
              />
            </Cell>
          );
        })}

        <Cell span="7" i={i++} className="cx-admin__new">
          <NewClients loading={loading} rows={empty ? [] : (data?.newClients ?? [])} clientName={clientName} />
        </Cell>

        <Cell span="5" i={i++}>
          <Finance loading={loading} finance={empty ? null : (data?.finance ?? null)} />
        </Cell>

        <Cell span="12" i={i++}>
          <ClientHealth loading={loading} rows={empty ? [] : health} single={!!clientName} />
        </Cell>

        <Cell span="12" i={i++}>
          <DataHealth loading={loading} health={empty ? null : (data?.dataHealth ?? null)} />
        </Cell>
      </div>

      <footer className="cx-dash__footer">
        <SampleDataNote>
          Sample data for design review. Every client name and figure is made up.
          Test accounts are left out of every number.
        </SampleDataNote>
      </footer>
    </div>
  );
}

/* ---------------- Support load ---------------- */

function SupportLoad({ loading, support, periodLabel }: { loading: boolean; support: AdminHome['support'] | null; periodLabel: string }) {
  const reduce = useReducedMotion();
  const contacts: Metric | null = support
    ? {
        id: 'contacts',
        label: 'Contacts',
        value: support.contactsThisWeek,
        unit: 'count',
        higherIsBetter: false,
        compareValue: support.contactsLastWeek ?? null,
        compareLabel: 'last week',
      }
    : null;
  const delta = contacts ? getDelta(contacts) : null;
  const ages = support?.byAge ?? [];
  const totalAged = ages.reduce((n, a) => n + a.count, 0);

  return (
    <section className="cx-card cx-support" aria-labelledby="cx-support-title">
      <div className="cx-card__header">
        <div>
          <h2 className="cx-card__title" id="cx-support-title">
            {loading || !support
              ? 'Support load'
              : support.openIssues === 0
                ? 'No open support issues'
                : `${support.openIssues} open ${support.openIssues === 1 ? 'issue' : 'issues'}, oldest ${support.oldestOpenDays} ${support.oldestOpenDays === 1 ? 'day' : 'days'}`}
          </h2>
          <p className="cx-card__subtitle">Open now, oldest first in the queue</p>
        </div>
        <span className="cx-support__badge" aria-hidden="true">
          <Icon name="headset" size={18} />
        </span>
      </div>

      {loading ? (
        <div className="cx-support__loading" role="status" aria-busy="true">
          <span className="cx-visually-hidden">Loading support load</span>
          <Skeleton height={52} />
          <Skeleton height={14} />
          <Skeleton height={44} />
        </div>
      ) : !support ? (
        <p className="cx-card__subtitle">Nothing recorded for this period.</p>
      ) : (
        <>
          <div className="cx-support__figures">
            <div className="cx-support__figure">
              <span className="cx-support__value cx-num">
                <CountUp value={support.openIssues} format={formatCount} />
              </span>
              <span className="cx-support__label">open issues, now</span>
            </div>
            <div className="cx-support__figure">
              <span className="cx-support__value cx-num">
                <CountUp value={support.contactsThisWeek} format={formatCount} />
              </span>
              <span className="cx-support__label">contacts, {inSentence(periodLabel)}</span>
              {delta && (
                <span className={`cx-support__delta is-${delta.tone}`}>
                  <Icon name={delta.direction === 'up' ? 'arrow-small-up' : delta.direction === 'down' ? 'arrow-small-down' : 'minus-small'} size={12} />
                  <span aria-hidden="true">{delta.label}</span>
                  <span className="cx-visually-hidden">{delta.spoken}</span>
                </span>
              )}
            </div>
          </div>

          {totalAged > 0 && (
            <div className="cx-support__ages">
              <p className="cx-support__ages-title">Open issues by age</p>
              <div className="cx-support__bar" role="img" aria-label={ages.map((a) => `${a.label}: ${a.count}`).join(', ')}>
                {ages.map((a, k) =>
                  a.count ? (
                    <motion.span
                      key={a.label}
                      className={`cx-support__seg is-${k}`}
                      style={{ flexGrow: a.count }}
                      initial={{ scaleX: reduce ? 1 : 0 }}
                      animate={{ scaleX: 1 }}
                      transition={reduce ? fade : { ...springFill, delay: 0.2 + k * STAGGER }}
                    />
                  ) : null,
                )}
              </div>
              <ul className="cx-support__key">
                {ages.map((a, k) => (
                  <li key={a.label}>
                    <span className={`cx-support__dot is-${k}`} aria-hidden="true" />
                    {a.label} <strong className="cx-num">{a.count}</strong>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <Link to="/admin/support-help-desk" className="cx-link cx-support__go">
            Open the issue queue <Icon name="arrow-right" size={12} />
          </Link>
        </>
      )}
    </section>
  );
}

/* ---------------- Clients in their first 4 weeks ---------------- */

function NewClients({ loading, rows, clientName }: { loading: boolean; rows: AdminHome['newClients']; clientName?: string }) {
  const reduce = useReducedMotion();
  const stalled = rows.filter((r) => r.stalled).length;
  return (
    <section className="cx-card cx-newc" aria-labelledby="cx-newc-title">
      <div className="cx-card__header">
        <div>
          <h2 className="cx-card__title" id="cx-newc-title">
            {loading
              ? 'Clients in their first 4 weeks'
              : rows.length === 0
                ? 'No clients in their first 4 weeks'
                : stalled
                  ? `${stalled} of ${rows.length} new ${rows.length === 1 ? 'client has' : 'clients have'} stalled in setup`
                  : `${rows.length} new ${rows.length === 1 ? 'client is' : 'clients are'} moving through setup`}
          </h2>
          <p className="cx-card__subtitle">
            Clients in their first 4 weeks, as of today. Stalled means no new setup step for 5 days.
          </p>
        </div>
      </div>

      {loading ? (
        <div className="cx-newc__list" role="status" aria-busy="true">
          <span className="cx-visually-hidden">Loading new clients</span>
          <Skeleton height={76} />
          <Skeleton height={76} />
        </div>
      ) : rows.length === 0 ? (
        <p className="cx-newc__empty">
          <Icon name="rocket-lunch" size={16} />
          {clientName ? `${clientName} is past its first 4 weeks.` : 'New clients appear here from the day their first branch goes live.'}
        </p>
      ) : (
        <ul className="cx-newc__list">
          {rows.map((r, k) => {
            const at = Math.max(0, SETUP_STEPS.indexOf(r.setupStep));
            return (
              <li key={r.id}>
                <Link to={`/admin/support-setup?client=${r.id}`} className={`cx-newc__row ${r.stalled ? 'is-stalled' : ''}`}>
                  <span className="cx-newc__top">
                    <span className="cx-newc__name">{r.name}</span>
                    {r.stalled ? <StatusBadge tone="warning" label="Stalled" /> : <StatusBadge tone="info" label="Moving" />}
                  </span>
                  <span className="cx-newc__steps" aria-hidden="true">
                    {SETUP_STEPS.map((s, j) => (
                      <motion.span
                        key={s}
                        className={`cx-newc__step ${j < at ? 'is-done' : j === at ? 'is-current' : ''}`}
                        initial={{ scaleX: reduce || j > at ? 1 : 0 }}
                        animate={{ scaleX: 1 }}
                        transition={reduce ? fade : { ...springFill, delay: 0.2 + k * STAGGER + j * 0.04 }}
                      />
                    ))}
                  </span>
                  <span className="cx-newc__meta">
                    <span>
                      Step {at + 1} of {SETUP_STEPS.length}: <strong>{r.setupStep}</strong>
                    </span>
                    <span className="cx-num">
                      Day {r.daysLive} of 28 · {r.supportContacts} support {r.supportContacts === 1 ? 'contact' : 'contacts'}
                    </span>
                  </span>
                  <span className="cx-visually-hidden">
                    {r.name}: step {at + 1} of {SETUP_STEPS.length}, {r.setupStep}. Day {r.daysLive} live. {r.stalled ? 'Stalled.' : ''}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/* ---------------- Finance ---------------- */

const retryDate = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });

function Finance({ loading, finance }: { loading: boolean; finance: AdminHome['finance'] | null }) {
  const failed = finance?.failed ?? [];
  const usedUp = failed.filter((f) => f.retry === 'used-up').length;
  return (
    <section className="cx-card cx-finance" aria-labelledby="cx-finance-title">
      <div className="cx-card__header">
        <div>
          <h2 className="cx-card__title" id="cx-finance-title">
            {loading || !finance
              ? 'Finance'
              : finance.failedPayments === 0
                ? 'No failed payments'
                : `${finance.failedPayments} failed ${finance.failedPayments === 1 ? 'payment' : 'payments'}${usedUp ? `, ${usedUp} out of retries` : ''}`}
          </h2>
          <p className="cx-card__subtitle">Failed payments open now, with retry status</p>
        </div>
      </div>

      {loading ? (
        <div className="cx-finance__list" role="status" aria-busy="true">
          <span className="cx-visually-hidden">Loading finance</span>
          {[0, 1, 2].map((k) => (
            <Skeleton key={k} height={40} />
          ))}
        </div>
      ) : !finance ? (
        <p className="cx-card__subtitle">Nothing recorded for this period.</p>
      ) : (
        <>
          {failed.length > 0 ? (
            <ul className="cx-finance__list">
              {[...failed]
                .sort((a, b) => Number(b.retry === 'used-up') - Number(a.retry === 'used-up') || b.amountGbp - a.amountGbp)
                .map((f) => (
                  <li key={f.id} className="cx-finance__row">
                    <span className="cx-finance__client">{f.client}</span>
                    <span className="cx-finance__amount cx-num">{formatGbp(f.amountGbp)}</span>
                    {f.retry === 'used-up' ? (
                      <StatusBadge tone="critical" label="Retries used up" />
                    ) : (
                      <StatusBadge tone="info" label={`Retrying ${f.nextRetryOn ? retryDate.format(new Date(f.nextRetryOn)) : 'soon'}`} />
                    )}
                  </li>
                ))}
            </ul>
          ) : (
            <p className="cx-finance__clear">
              <Icon name="check" size={14} /> All payments collected
            </p>
          )}
          <div className="cx-finance__due">
            <Icon name="file-invoice-dollar" size={16} />
            <span>
              <strong className="cx-num">{finance.invoicesDueThisWeek}</strong> {finance.invoicesDueThisWeek === 1 ? 'invoice' : 'invoices'} due
              this week
              {finance.invoicesDueGbp !== undefined && <span className="cx-num"> · {formatGbp(finance.invoicesDueGbp)}</span>}
            </span>
          </div>
          <Link to="/admin/finance" className="cx-link">
            Open Finance <Icon name="arrow-right" size={12} />
          </Link>
        </>
      )}
    </section>
  );
}

/* ---------------- Client health ---------------- */

function ClientHealth({ loading, rows, single }: { loading: boolean; rows: HealthRow[]; single: boolean }) {
  const reduce = useReducedMotion();
  const groups = (['critical', 'warning', 'success'] as Tone[])
    .map((t) => ({ tone: t, count: rows.filter((r) => worstTone(r) === t).length }))
    .concat([{ tone: 'info', count: rows.filter((r) => !['critical', 'warning', 'success'].includes(worstTone(r))).length }])
    .filter((g) => g.count > 0);
  const needAct = rows.filter((r) => worstTone(r) === 'critical').length;

  const toneCol = (id: 'setup' | 'usage' | 'payment' | 'support', header: string): Column<HealthRow> => ({
    id,
    header,
    render: (r) => <StatusBadge tone={r[id]} label={HEALTH_LABEL[r[id]]} />,
    sortValue: (r) => HEALTH_RANK[r[id]],
  });

  const columns: Column<HealthRow>[] = [
    {
      id: 'name',
      header: 'Client',
      render: (r) => (
        <span className="cx-health__client">
          <span className="cx-health__name">{r.name}</span>
          {r.branches !== undefined && (
            <span className="cx-health__sub cx-num">
              {r.branchesLive} of {r.branches} {r.branches === 1 ? 'branch' : 'branches'} live
            </span>
          )}
        </span>
      ),
      sortValue: (r) => r.name,
    },
    toneCol('setup', 'Setup'),
    toneCol('usage', 'Usage'),
    toneCol('payment', 'Payment'),
    toneCol('support', 'Support'),
  ];

  return (
    <section className="cx-card cx-health" aria-labelledby="cx-health-title">
      <div className="cx-card__header">
        <div>
          <h2 className="cx-card__title" id="cx-health-title">
            {loading
              ? 'Client health'
              : rows.length === 0
                ? 'Client health'
                : single
                  ? `Client health: ${HEALTH_LABEL[worstTone(rows[0])].toLowerCase()}`
                  : needAct
                    ? `${needAct} of ${rows.length} clients need action now`
                    : `No client needs action now`}
          </h2>
          <p className="cx-card__subtitle">
            {single ? 'As of today.' : 'Every client, worst first, as of today.'} At risk means setup or usage below 50%, or a payment more than 14 days late. Counts
            only, never patient names.
          </p>
        </div>
      </div>

      {!loading && !single && groups.length > 0 && (
        <div className="cx-health__summary">
          <div className="cx-health__bar" role="img" aria-label={groups.map((g) => `${HEALTH_LABEL[g.tone]}: ${g.count}`).join(', ')}>
            {groups.map((g, k) => (
              <motion.span
                key={g.tone}
                className={`cx-health__seg is-${g.tone}`}
                style={{ flexGrow: g.count }}
                initial={{ scaleX: reduce ? 1 : 0 }}
                animate={{ scaleX: 1 }}
                transition={reduce ? fade : { ...springFill, delay: 0.2 + k * STAGGER }}
              />
            ))}
          </div>
          <ul className="cx-health__key">
            {groups.map((g) => (
              <li key={g.tone}>
                <StatusBadge tone={g.tone} label={HEALTH_LABEL[g.tone]} /> <strong className="cx-num">{g.count}</strong>{' '}
                {g.count === 1 ? 'client' : 'clients'}
              </li>
            ))}
          </ul>
        </div>
      )}

      <DataTable
        caption="Client health"
        columns={columns}
        rows={rows}
        rowKey={(r) => r.clientId}
        rowAction={{ label: (r) => `Open ${r.name}`, href: (r) => `/admin/clients/${r.clientId}` }}
        state={loading ? 'loading' : rows.length ? 'ready' : 'empty'}
        emptyTitle="No clients yet"
        emptyBody="Clients appear here as soon as their contract is signed."
      />
    </section>
  );
}

/* ---------------- Data health ---------------- */

function DataHealth({ loading, health }: { loading: boolean; health: AdminHome['dataHealth'] | null }) {
  return (
    <section className="cx-card cx-datah" aria-labelledby="cx-datah-title">
      <div className="cx-datah__intro">
        <span className="cx-datah__badge" aria-hidden="true">
          <Icon name="database" size={18} />
        </span>
        <div>
          <h2 className="cx-card__title" id="cx-datah-title">
            Data health
          </h2>
          <p className="cx-card__subtitle">As of today. Test data never counts in any number on this page.</p>
        </div>
      </div>
      {loading ? (
        <div className="cx-datah__items">
          <Skeleton height={56} />
          <Skeleton height={56} />
        </div>
      ) : !health ? (
        <p className="cx-card__subtitle">Nothing recorded for this period.</p>
      ) : (
        <ul className="cx-datah__items">
          <li>
            <Link to="/admin/client-operations?filter=recording-gaps" className="cx-datah__item">
              <span className="cx-datah__value cx-num">{health.recordingGaps}</span>
              <span className="cx-datah__label">
                {health.recordingGaps === 1 ? 'branch has' : 'branches have'} gaps in recording
                <span className="cx-datah__go">
                  Review <Icon name="arrow-right" size={12} />
                </span>
              </span>
            </Link>
          </li>
          <li>
            <Link to="/admin/client-operations?filter=test-accounts" className="cx-datah__item">
              <span className="cx-datah__value cx-num">{health.testAccounts}</span>
              <span className="cx-datah__label">
                test {health.testAccounts === 1 ? 'account' : 'accounts'}, left out of every number
                <span className="cx-datah__go">
                  Review <Icon name="arrow-right" size={12} />
                </span>
              </span>
            </Link>
          </li>
        </ul>
      )}
    </section>
  );
}
