import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useOutletContext, useParams, useSearchParams } from 'react-router-dom';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { MoreMenu } from '@astryxdesign/core/MoreMenu';
import { Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow } from '@astryxdesign/core/Table';
import type { AppointmentsPage as AppointmentsData, OrdersPage as OrdersData, PaymentMethods, PaymentsExtra, RefundRules, SickNotesData } from '../../../types/contract';
import { StatusBadge } from '../../../components/data/StatusBadge';
import { FilterBar, type FilterDef, type FilterValue } from '../../../components/patients/FilterBar';
import { SavedViews } from '../../../components/patients/Tabs';
import { SummaryTile, Toast, type ToastData } from '../../../components/patients/bits';
import { PageHeader } from '../../../components/shell/PageHeader';
import { PeriodControl } from '../../../components/shell/PeriodControl';
import { Icon } from '../../../components/ui/Icon';
import { Trend } from '../../../components/ui/Trend';
import { SettingsLink, restoreSettingsReturn } from '../../../components/ui/SettingsLink';
import { EmptyView, ErrorView, SampleDataNote, Skeleton } from '../../../components/ui/States';
import { formatMoney, plural, trendOf } from '../../../lib/format';
import { fmtDateTime } from '../../../lib/patients';
import { inSentence, periodWords, presetRange } from '../../../lib/period';
import { applyChanges, inRange, previousRange, useAppointmentChanges } from '../../../lib/appointments';
import { applyOrderChanges, useOrderChanges } from '../../../lib/orders';
import { FOR_LABEL, METHOD_LABEL, PAY_STATUS, PAY_VIEWS, amountText, buildLedger, counts, downloadText, inPayView, isRefund, isTaken, ledgerCsv, sourceHref, type LedgerRow, type PayView } from '../../../lib/payments';
import { sampleBranches } from '../../../lib/sample';
import { useSetting } from '../../../lib/settings';
import { useMock } from '../../../lib/useMock';
import { usePagePeriod } from '../../../lib/usePagePeriod';
import type { PmContext } from '../PmLayout';
import { PaymentDetail, type PayAction } from './PaymentDetail';
import '../patients.css';
import '../orders/orders.css';
import './payments.css';

const FILTER_KEYS = ['for', 'status', 'amount', 'q'];
const PAYMENT_SETTINGS = '/pm/settings?only=payment-methods,refund-rules,discount-codes,document-fees&for=payments';

/** Payments: one ledger for every pound in or out (payments-design.md). */
export function PaymentsPage() {
  const { branchId } = useOutletContext<PmContext>();
  const { id } = useParams();
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const [params, setParams] = useSearchParams();
  const [period, setPeriod] = usePagePeriod();
  const appts = useMock<AppointmentsData>('appointments', branchId);
  const orders = useMock<OrdersData>('orders', branchId);
  const notes = useMock<SickNotesData>('sick-notes', branchId);
  const extra = useMock<PaymentsExtra>('payments', branchId);
  const methods = useSetting<PaymentMethods>('payment-methods', branchId);
  const rules = useSetting<RefundRules>('refund-rules', branchId);
  const apChanges = useAppointmentChanges();
  const orChanges = useOrderChanges();
  const [toast, setToast] = useState<ToastData | null>(null);
  const toastDone = useCallback(() => setToast(null), []);

  const sources = [appts, orders, notes, extra];
  const state = sources.some((s) => s.state === 'error') ? 'error' : sources.some((s) => s.state === 'loading') ? 'loading' : sources.some((s) => s.state === 'empty') ? 'empty' : 'ready';
  const retry = () => sources.forEach((s) => s.state === 'error' && s.retry());
  const loading = state === 'loading';
  const branch = sampleBranches.find((b) => b.id === branchId)?.name ?? 'This branch';
  const now = useMemo(() => new Date(appts.data?.now ?? '2026-12-03T11:20:00'), [appts.data]);

  const all = useMemo<LedgerRow[]>(() => {
    if (state !== 'ready') return [];
    return buildLedger(applyChanges(appts.data!.appointments, apChanges), applyOrderChanges(orders.data!.orders, orChanges), notes.data!.requests, extra.data!.extra);
  }, [state, appts.data, orders.data, notes.data, extra.data, apChanges, orChanges]);

  const { thisLabel: periodLabel, lastLabel } = periodWords(period.period);
  // Like for like: the same number of days into the period before, so 3 days of December meet 1 to 3 November
  const prevFull = previousRange(period.period);
  const today = presetRange('today').from;
  const end = period.period.to < today ? period.period.to : today;
  const days = Math.round((Date.parse(end) - Date.parse(period.period.from)) / 86400000);
  const prevEndDate = new Date(Date.parse(prevFull.from) + days * 86400000).toISOString().slice(0, 10);
  const prev = { from: prevFull.from, to: prevEndDate < prevFull.to ? prevEndDate : prevFull.to };
  const short = (d: string) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  // Part-way through, say which days it's compared with
  const prevLabel = end === period.period.to ? lastLabel : `${short(prev.from)} to ${short(prev.to)}`;

  const view = (PAY_VIEWS.find((v) => v.id === params.get('view'))?.id ?? 'all') as PayView;
  const meta = PAY_VIEWS.find((v) => v.id === view)!;
  const q = (params.get('q') ?? '').trim().toLowerCase();
  const list = (k: string) => (params.get(k) ? params.get(k)!.split(',') : []);
  const update = (c: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(c)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    setParams(next, { replace: true });
  };

  useEffect(() => {
    document.title = id ? 'Payment · Payments · ConX admin' : 'Payments · ConX admin';
  }, [id]);
  useEffect(() => {
    if (state === 'ready') restoreSettingsReturn(pathname + search);
    // Only once the list has drawn
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  const amount = params.get('amount')?.split('-') ?? ['', ''];
  const filters: FilterDef[] = [
    {
      id: 'for',
      label: 'For',
      kind: 'multi',
      value: list('for'),
      options: (Object.keys(FOR_LABEL) as (keyof typeof FOR_LABEL)[]).map((k) => ({ value: k, label: FOR_LABEL[k] })),
    },
    {
      id: 'status',
      label: 'Status',
      kind: 'multi',
      value: list('status'),
      options: (Object.keys(PAY_STATUS) as (keyof typeof PAY_STATUS)[]).map((k) => ({ value: k, label: PAY_STATUS[k].label })),
    },
    { id: 'amount', label: 'Amount (£)', kind: 'range', min: 0, max: 10000, value: [amount[0] ?? '', amount[1] ?? ''] },
  ];
  const onFilter = (fid: string, v: FilterValue) => {
    if (fid === 'amount') {
      const [lo, hi] = v as [string, string];
      update({ amount: lo || hi ? `${lo}-${hi}` : null });
    } else update({ [fid]: Array.isArray(v) ? v.join(',') || null : v || null });
  };
  const clear = () => update(Object.fromEntries(FILTER_KEYS.map((k) => [k, null])));
  const filtersOn = FILTER_KEYS.some((k) => params.get(k));

  const inPeriod = useCallback((r: LedgerRow) => inRange(r.at, period.period), [period.period]);

  const filtered = useMemo(() => {
    const [kinds, statuses] = [list('for'), list('status')];
    const [lo, hi] = amount.map((x) => (x === '' || x === undefined ? null : Number(x)));
    return all.filter(
      (r) =>
        (!q || r.ref.toLowerCase().includes(q) || r.for.label.toLowerCase().includes(q) || (r.patient?.name.toLowerCase().includes(q) ?? false)) &&
        (!kinds.length || kinds.includes(r.for.kind)) &&
        (!statuses.length || statuses.includes(r.status)) &&
        (lo === null || Math.abs(r.amountGbp) >= lo) &&
        (hi === null || Math.abs(r.amountGbp) <= hi),
    );
    // list() and amount read params
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [all, params, q]);

  const viewRows = (v: PayView, rows: LedgerRow[]) => rows.filter((r) => inPayView(r, v) && (PAY_VIEWS.find((x) => x.id === v)!.allTime || inPeriod(r)));
  const rows = useMemo(() => {
    const r = viewRows(view, filtered);
    return view === 'unpaid' ? [...r].reverse() : r;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filtered, view, inPeriod]);
  const count = (v: PayView) => viewRows(v, all).length;

  /* Summary: the same rows as the list */
  const sum = (xs: LedgerRow[]) => xs.reduce((n, r) => n + r.amountGbp, 0);
  const takenIn = (p: { from: string; to: string }, m?: 'online' | 'in-pharmacy') => sum(all.filter((r) => isTaken(r) && inRange(r.at, p) && (!m || r.method === m)));
  const refundsIn = (p: { from: string; to: string }) => all.filter((r) => counts(r) && isRefund(r) && inRange(r.at, p));
  const taken = takenIn(period.period);
  const online = takenIn(period.period, 'online');
  const till = takenIn(period.period, 'in-pharmacy');
  const refunded = -sum(refundsIn(period.period));
  const refundCount = refundsIn(period.period).length;
  const unpaid = all.filter((r) => r.status === 'unpaid');
  const net = taken - refunded;
  const takenBefore = takenIn(prev);
  const refundedBefore = -sum(refundsIn(prev));
  const netBefore = takenBefore - refundedBefore;
  const trend = (now: number, was: number, higherIsBetter: boolean | null = true) => <Trend t={trendOf(now, was, { higherIsBetter, format: formatMoney })} vs={prevLabel} className="cx-ptile__delta" />;

  const open = all.find((r) => r.id === id) ?? null;
  const action = (params.get('do') as PayAction | null) ?? null;
  const goRow = (r: LedgerRow, a?: PayAction) => navigate({ pathname: `/pm/payments/${r.id}`, search: setParam(search, 'do', a ?? null) });
  const closeRow = () => navigate({ pathname: '/pm/payments', search: setParam(search, 'do', null) });

  const exportCsv = () => {
    downloadText(`payments-${period.period.from}-to-${period.period.to}${view === 'all' ? '' : `-${view}`}.csv`, ledgerCsv(rows));
    setToast({ text: `${plural(rows.length, 'row')} downloaded as CSV: the list as filtered on screen.` });
  };

  const viewLink =
    view === 'online' || view === 'in-pharmacy' ? (
      <SettingsLink to="payment-methods" reason="Which ways you take payment">
        Payment methods
      </SettingsLink>
    ) : view === 'refunds' ? (
      <SettingsLink to="refund-rules" reason="How refund amounts are worked out">
        Refund rules
      </SettingsLink>
    ) : null;

  return (
    <div className="cx-pt cx-pay">
      <PageHeader
        title="Payments"
        subtitle={`${branch} · Every pound in and out: appointments, orders, document fees and sick notes`}
        period={<PeriodControl value={period} onChange={setPeriod} presets={['this-week', 'last-30', 'this-month']} compareOptions={['previous-period']} />}
        actions={
          <MoreMenu label="More for payments" variant="secondary" items={[{ label: 'Payment settings', href: PAYMENT_SETTINGS, icon: <Icon name="settings" size={14} /> }]} />
        }
      />

      {methods.state === 'ready' && methods.value?.online.status === 'not-connected' && (
        <Banner status="warning" title="Online payments aren’t set up, so patients can’t pay when they book." endContent={<SettingsLink to="payment-methods">Payment methods</SettingsLink>} />
      )}

      {state === 'error' ? (
        <div className="cx-pt__card">
          <ErrorView what="Payments" onRetry={retry} />
        </div>
      ) : state === 'empty' ? (
        <div className="cx-pt__card">
          <EmptyView icon="credit-card" title={`No payments ${inSentence(periodLabel)}`} body="Payments appear here as patients pay for appointments, orders and sick notes." action={<SettingsLink to="payment-methods">Payment methods</SettingsLink>} />
        </div>
      ) : (
        <>
          <div className="cx-pt__tiles">
            <SummaryTile
              label={`Taken ${inSentence(periodLabel)}`}
              loading={loading}
              value={formatMoney(taken)}
              basis="Payments in the period, before refunds. Online and in pharmacy are counted apart. Failed attempts are left out."
              sub={
                <>
                  {trend(taken, takenBefore)}
                  <span className="cx-num">
                    {formatMoney(online)} online · {formatMoney(till)} in pharmacy
                  </span>
                </>
              }
            />
            <SummaryTile
              label="Refunded"
              loading={loading}
              value={formatMoney(refunded)}
              basis="Refunds made in the period, whenever the payment was taken."
              sub={
                <>
                  {trend(refunded, refundedBefore, false)}
                  <span>{plural(refundCount, 'refund')}</span>
                  <button type="button" className="cx-link" onClick={() => update({ view: 'refunds' })}>
                    Refunds <Icon name="arrow-right" size={11} />
                  </button>
                </>
              }
            />
            <SummaryTile
              label="Patients owe"
              loading={loading}
              tone="neutral"
              value={formatMoney(sum(unpaid))}
              basis="Owed by patients for appointments and orders, whatever the date. NHS services aren’t included: the NHS pays those."
              sub={
                <>
                  <span>{plural(unpaid.length, 'payment')} owed, any date</span>
                  <button type="button" className="cx-link" onClick={() => update({ view: 'unpaid' })}>
                    Owes us <Icon name="arrow-right" size={11} />
                  </button>
                </>
              }
            />
            <SummaryTile
              label="Net"
              loading={loading}
              value={formatMoney(net)}
              basis="Taken less refunded, in the period. Compared with the same days of the period before."
              sub={
                <>
                  {trend(net, netBefore)}
                  <span className="cx-num">{formatMoney(netBefore)} then</span>
                </>
              }
            />
          </div>

          <section className="cx-pt__card cx-pt__list" aria-label="Payments list">
            <SavedViews
              label="Payments"
              controls="cx-pay-panel"
              current={view}
              onChange={(v) => update({ view: v === 'all' ? null : v })}
              items={PAY_VIEWS.map((v) => ({ id: v.id, label: v.label, count: loading ? undefined : count(v.id), warn: v.warn }))}
            />
            <FilterBar
              search={params.get('q') ?? ''}
              onSearch={(v) => update({ q: v || null })}
              searchLabel="Search payments"
              searchPlaceholder="Search patient, payment or order ref"
              filters={filters}
              onChange={onFilter}
              onClear={clear}
              resultLabel={loading ? undefined : plural(rows.length, 'row')}
            />
            <div id="cx-pay-panel" role="tabpanel" aria-label={meta.label} className="cx-pt__panel">
              <div className="cx-pt__viewhead">
                <p className="cx-pt__viewnote">
                  {meta.note}
                  {!meta.allTime && ` Period: ${inSentence(periodLabel)}.`}
                  {viewLink && <> {viewLink}</>}
                </p>
                {!loading && rows.length > 0 && <MoreMenu label="More for payments list" variant="ghost" size="sm" items={[{ label: 'Export (CSV)', icon: <Icon name="download" size={14} />, onClick: exportCsv }]} />}
              </div>
              {!loading && rows.length === 0 ? (
                <EmptyView
                  icon={filtersOn ? 'search' : 'credit-card'}
                  title={filtersOn ? 'No payments match' : view === 'unpaid' ? 'Nothing owed' : `No payments ${inSentence(periodLabel)}`}
                  body={filtersOn ? 'Try the payment ref or the patient’s name, or clear filters.' : view === 'unpaid' ? 'Every appointment and order is paid for.' : 'Try a longer period.'}
                  action={filtersOn ? <Button label="Clear filters" variant="secondary" onClick={clear} /> : undefined}
                  compact
                />
              ) : (
                <div className="cx-ptable__wrap" aria-busy={loading}>
                  <Table aria-label={`Payments: ${meta.label}`} hasHover verticalAlign="top" className="cx-paytable">
                    <TableHeader>
                      <TableRow isHeaderRow>
                        <TableHeaderCell scope="col">Date</TableHeaderCell>
                        <TableHeaderCell scope="col">Patient</TableHeaderCell>
                        <TableHeaderCell scope="col">For</TableHeaderCell>
                        <TableHeaderCell scope="col">Method</TableHeaderCell>
                        <TableHeaderCell scope="col" className="cx-table__num">
                          Amount
                        </TableHeaderCell>
                        <TableHeaderCell scope="col">Status</TableHeaderCell>
                        <TableHeaderCell scope="col">
                          <span className="cx-visually-hidden">More actions</span>
                        </TableHeaderCell>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {loading
                        ? Array.from({ length: 8 }, (_, i) => (
                            <TableRow key={i}>
                              {[110, 120, 170, 90, 70, 70, 24].map((w, j) => (
                                <TableCell key={j}>
                                  <span className="cx-ptable__cell">
                                    <Skeleton width={w} height={12} />
                                    {j < 3 && <Skeleton width={w * 0.6} height={10} />}
                                  </span>
                                </TableCell>
                              ))}
                            </TableRow>
                          ))
                        : rows.map((r) => {
                            const href = sourceHref(r);
                            return (
                              <TableRow
                                key={r.id}
                                className="cx-ptable__row"
                                onClick={(e) => {
                                  if (!(e.target as HTMLElement).closest('a, button, [role="menu"]')) goRow(r);
                                }}
                              >
                                <TableCell>
                                  <span className="cx-ptable__cell">
                                    <Link to={{ pathname: `/pm/payments/${r.id}`, search: setParam(search, 'do', null) }} className="cx-ptable__name cx-num">
                                      {fmtDateTime(r.at)}
                                    </Link>
                                    <span className="cx-ptable__sub cx-num">{r.ref}</span>
                                  </span>
                                </TableCell>
                                <TableCell>
                                  <span className="cx-ptable__cell">
                                    {r.patient ? (
                                      <Link to={`/pm/patients/${r.patient.id}`} className="cx-link">
                                        {r.patient.name}
                                      </Link>
                                    ) : (
                                      <span className="cx-ptable__none">—</span>
                                    )}
                                  </span>
                                </TableCell>
                                <TableCell>
                                  <span className="cx-ptable__cell">
                                    {href ? (
                                      <Link to={href} className="cx-link">
                                        {r.for.label}
                                      </Link>
                                    ) : (
                                      <span>{r.for.label}</span>
                                    )}
                                    <span className="cx-ptable__sub">{isRefund(r) ? `Refund · ${r.reason ?? 'Refunded'}` : FOR_LABEL[r.for.kind]}</span>
                                  </span>
                                </TableCell>
                                <TableCell>
                                  <span className="cx-ptable__cell">
                                    <span>{r.method ? METHOD_LABEL[r.method] : 'Not paid yet'}</span>
                                    {r.card && <span className="cx-ptable__sub cx-num">{`${r.card.brand} ending ${r.card.last4}`}</span>}
                                  </span>
                                </TableCell>
                                <TableCell className="cx-table__num">
                                  <span className={`cx-ptable__cell is-num cx-num ${isRefund(r) ? 'cx-pay__refund' : ''} ${r.flagged ? 'cx-pay__flag' : ''}`}>{amountText(r)}</span>
                                </TableCell>
                                <TableCell>
                                  <span className="cx-ptable__cell">
                                    {r.flagged ? <StatusBadge tone="critical" label="Check this amount" /> : <StatusBadge tone={PAY_STATUS[r.status].tone} label={PAY_STATUS[r.status].label} />}
                                  </span>
                                </TableCell>
                                <TableCell>
                                  <span className="cx-ptable__cell cx-ptable__menu">
                                    <MoreMenu
                                      label={`More actions for ${r.ref}`}
                                      variant="ghost"
                                      size="sm"
                                      items={[
                                        { label: 'Open', onClick: () => goRow(r) },
                                        ...(r.refundableGbp > 0 ? [{ label: 'Refund', onClick: () => goRow(r, 'refund') }] : []),
                                        ...(r.status !== 'unpaid' && r.status !== 'failed' && !r.flagged ? [{ label: 'Receipt', onClick: () => goRow(r, 'receipt') }] : []),
                                      ]}
                                    />
                                  </span>
                                </TableCell>
                              </TableRow>
                            );
                          })}
                    </TableBody>
                  </Table>
                </div>
              )}
            </div>
          </section>
        </>
      )}

      <footer className="cx-pt__footer">
        <SampleDataNote>
          <span>Sample data for design review. All names and figures are made up. Online and in-pharmacy payments are counted apart; refunds here are for online payments only. NHS fees aren’t patient payments, so they aren’t listed.</span>
        </SampleDataNote>
      </footer>

      {id && state === 'ready' && (open ? <PaymentDetail row={open} all={all} action={action} rules={rules.value} now={now} onAction={(a) => goRow(open, a ?? undefined)} onClose={closeRow} toast={(text) => setToast({ text })} /> : <Missing onClose={closeRow} />)}
      <Toast toast={toast} onDone={toastDone} />
    </div>
  );
}

function Missing({ onClose }: { onClose: () => void }) {
  useEffect(() => onClose(), [onClose]);
  return null;
}

function setParam(search: string, key: string, value: string | null) {
  const p = new URLSearchParams(search);
  if (value) p.set(key, value);
  else p.delete(key);
  const s = p.toString();
  return s ? `?${s}` : '';
}
