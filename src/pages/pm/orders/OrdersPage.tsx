import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useOutletContext, useParams, useSearchParams } from 'react-router-dom';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { MoreMenu } from '@astryxdesign/core/MoreMenu';
import { Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow } from '@astryxdesign/core/Table';
import type { DiscountCode, MedicinePricing, NotificationSettings, Order, OrdersPage as OrdersData, PaymentMethods } from '../../../types/contract';
import { StatusBadge } from '../../../components/data/StatusBadge';
import { FilterBar, type FilterDef, type FilterValue } from '../../../components/patients/FilterBar';
import { SavedViews } from '../../../components/patients/Tabs';
import { SummaryTile, Toast, type ToastData } from '../../../components/patients/bits';
import { PageHeader } from '../../../components/shell/PageHeader';
import { PeriodControl } from '../../../components/shell/PeriodControl';
import { ExportCsv } from '../../../components/ui/ExportCsv';
import { Icon } from '../../../components/ui/Icon';
import { SettingsLink, restoreSettingsReturn } from '../../../components/ui/SettingsLink';
import { EmptyView, ErrorView, SampleDataNote, Skeleton } from '../../../components/ui/States';
import { formatMoney, plural } from '../../../lib/format';
import { fmtDate } from '../../../lib/patients';
import { PRESET_LABELS, formatRange, inSentence, previousLabel } from '../../../lib/period';
import { STAGE, STAGE_VIEWS, STEP_LABEL, applyOrderChanges, inStage, itemsText, nextStep, overdueDays, owes, paymentText, sortForStage, useOrderChanges, type StageView } from '../../../lib/orders';
import { sampleBranches } from '../../../lib/sample';
import { useSetting } from '../../../lib/settings';
import { useMock } from '../../../lib/useMock';
import { usePagePeriod } from '../../../lib/usePagePeriod';
import { inRange, previousRange } from '../../../lib/appointments';
import type { PmContext } from '../PmLayout';
import { OrderDetail, refundable, type OrderAction } from './OrderDetail';
import '../patients.css';
import './orders.css';

const FILTER_KEYS = ['pay', 'method', 'date', 'q'];
const ORDER_SETTINGS = '/pm/settings?only=shop-products,medicine-pricing,document-fees,payment-methods,refund-rules,discount-codes,notifications,team-alerts&for=orders';

/** Orders: get paid, get orders out, clear what's stuck, refund correctly (orders-design.md). */
export function OrdersPage() {
  const { branchId } = useOutletContext<PmContext>();
  const { id } = useParams();
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const [params, setParams] = useSearchParams();
  const [period, setPeriod] = usePagePeriod();
  const { state, data, retry } = useMock<OrdersData>('orders', branchId);
  const codes = useSetting<DiscountCode[]>('discount-codes', branchId);
  const notes = useSetting<NotificationSettings>('notifications', branchId);
  const methods = useSetting<PaymentMethods>('payment-methods', branchId);
  const pricing = useSetting<MedicinePricing>('medicine-pricing', branchId);
  const changes = useOrderChanges();
  const [toast, setToast] = useState<ToastData | null>(null);
  const toastDone = useCallback(() => setToast(null), []);

  const branch = sampleBranches.find((b) => b.id === branchId)?.name ?? 'This branch';
  const loading = state === 'loading';
  const now = useMemo(() => new Date(data?.now ?? '2026-12-03T11:20:00'), [data]);
  const after = data?.overdueAfterDays ?? 14;
  const all = useMemo(() => (data && state === 'ready' ? applyOrderChanges(data.orders, changes) : []), [data, state, changes]);
  const periodLabel = period.period.preset === 'custom' ? formatRange(period.period) : PRESET_LABELS[period.period.preset];
  const prev = previousRange(period.period);
  const prevLabel = period.period.preset === 'custom' ? 'the period before' : previousLabel(period.period.preset);

  // Stage, filters and search live in the URL, so Exit settings comes back to the same list
  const view = (STAGE_VIEWS.find((v) => v.id === params.get('stage'))?.id ?? 'all') as StageView;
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
    document.title = id ? `Order #${id} · Orders · ConX admin` : 'Orders · ConX admin';
  }, [id]);
  useEffect(() => {
    if (state === 'ready') restoreSettingsReturn(pathname + search);
    // Only once the list has drawn
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  const filters: FilterDef[] = [
    {
      id: 'pay',
      label: 'Payment',
      kind: 'multi',
      value: list('pay'),
      options: [
        { value: 'unpaid', label: 'Owes us' },
        { value: 'paid', label: 'Paid' },
        { value: 'refunded', label: 'Refunded or part refunded' },
      ],
    },
    {
      id: 'method',
      label: 'Method',
      kind: 'multi',
      value: list('method'),
      options: [
        { value: 'online', label: 'Online' },
        { value: 'in-pharmacy', label: 'In pharmacy' },
      ],
    },
    {
      id: 'date',
      label: 'Order date',
      kind: 'single',
      value: params.get('date') ?? '',
      options: [
        { value: '7', label: 'Last 7 days' },
        { value: '30', label: 'Last 30 days' },
        { value: '90', label: 'Last 3 months' },
        { value: 'older', label: 'Over 3 months ago' },
      ],
    },
  ];
  const onFilter = (fid: string, v: FilterValue) => update({ [fid]: Array.isArray(v) ? v.join(',') || null : v || null });
  const clear = () => update(Object.fromEntries(FILTER_KEYS.map((k) => [k, null])));
  const filtersOn = FILTER_KEYS.some((k) => params.get(k));

  const inPeriod = useCallback((o: Order) => inRange(o.payment.paidAt && o.stage === 'collected' ? o.payment.paidAt : o.createdAt, period.period), [period.period]);

  const filtered = useMemo(() => {
    const [pay, method] = [list('pay'), list('method')];
    const date = params.get('date');
    return all.filter((o) => {
      const days = (now.getTime() - new Date(o.createdAt).getTime()) / 86400000;
      const p = o.payment.status === 'part-refunded' || o.payment.status === 'refunded' ? 'refunded' : owes(o) ? 'unpaid' : o.payment.status === 'paid' ? 'paid' : 'unpaid';
      return (
        (!q || o.number.includes(q) || o.id.includes(q) || o.patient.name.toLowerCase().includes(q) || o.patient.id.includes(q) || o.items.some((i) => i.shortName.toLowerCase().includes(q) || i.fullName.toLowerCase().includes(q))) &&
        (!pay.length || pay.includes(p)) &&
        (!method.length || (o.payment.method !== null && method.includes(o.payment.method))) &&
        (!date || (date === 'older' ? days > 90 : days <= Number(date)))
      );
    });
    // list() reads params
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [all, params, q, now]);

  const rows = useMemo(() => sortForStage(filtered.filter((o) => inStage(o, view, inPeriod)), view), [filtered, view, inPeriod]);
  const count = (v: StageView) => all.filter((o) => inStage(o, v, inPeriod)).length;
  const meta = STAGE_VIEWS.find((v) => v.id === view)!;

  /* Summary: from the same rows as the list and the tabs */
  const unpaid = all.filter(owes);
  const overdue = unpaid.filter((o) => overdueDays(o, now, after) !== null);
  const sum = (xs: Order[], f: (o: Order) => number) => xs.reduce((n, o) => n + f(o), 0);
  const collectedIn = (p: { from: string; to: string }, m: 'online' | 'in-pharmacy') => sum(all.filter((o) => o.payment.paidAt && o.payment.method === m && inRange(o.payment.paidAt, p)), (o) => o.payment.paidGbp - o.payment.refundedGbp);
  const online = collectedIn(period.period, 'online');
  const inPharmacy = collectedIn(period.period, 'in-pharmacy');
  const before = collectedIn(prev, 'online') + collectedIn(prev, 'in-pharmacy');

  const ctx = {
    now,
    overdueAfter: after,
    codes: codes.value ?? [],
    notes: notes.value,
    methods: methods.value,
    toast: (text: string) => setToast({ text }),
  };
  const open = all.find((o) => o.id === id) ?? null;
  const action = (params.get('do') as OrderAction | null) ?? null;
  const goOrder = (o: Order, a?: OrderAction) => navigate({ pathname: `/pm/orders/${o.id}`, search: setParam(search, 'do', a ?? null) });
  const closeOrder = () => navigate({ pathname: '/pm/orders', search: setParam(search, 'do', null) });

  return (
    <div className="cx-pt cx-or">
      <PageHeader
        title="Orders"
        subtitle={`${branch} · Medicines and products patients buy after a consultation or from the shop`}
        period={<PeriodControl value={period} onChange={setPeriod} presets={['this-week', 'last-30', 'this-month']} compareOptions={['previous-period']} />}
        actions={
          <MoreMenu label="More for orders" variant="secondary" items={[{ label: 'Order settings', href: ORDER_SETTINGS, icon: <Icon name="settings" size={14} /> }]} />
        }
      />

      {pricing.state === 'ready' && pricing.value && pricing.value.bands.length === 0 && (
        <Banner status="warning" title="Medicine pricing isn't set, so orders use the cost price plus the minimum price." endContent={<SettingsLink to="medicine-pricing">Medicine pricing</SettingsLink>} />
      )}

      {state === 'error' ? (
        <div className="cx-pt__card">
          <ErrorView what="Orders" onRetry={retry} />
        </div>
      ) : state === 'empty' ? (
        <div className="cx-pt__card">
          <EmptyView icon="box-open" title="No orders yet" body="Orders appear after consultations and shop purchases." action={<SettingsLink to="shop-products">Shop products</SettingsLink>} />
        </div>
      ) : (
        <>
          <div className="cx-pt__tiles">
            <SummaryTile
              label="Not paid yet"
              loading={loading}
              value={formatMoney(sum(unpaid, (o) => o.payment.balanceGbp))}
              basis="Order totals less what's been paid, for every order not paid yet, whatever its date."
              sub={
                <>
                  <span>{plural(unpaid.length, 'order')}, any date</span>
                  <button type="button" className="cx-link" onClick={() => update({ stage: 'to-pay' })}>
                    To pay <Icon name="arrow-right" size={11} />
                  </button>
                </>
              }
            />
            <SummaryTile
              label="Overdue"
              loading={loading}
              tone={overdue.length ? 'critical' : 'neutral'}
              value={formatMoney(sum(overdue, (o) => o.payment.balanceGbp))}
              basis={`Not paid for more than ${after} days, counted from the order date.`}
              sub={
                <>
                  <span>
                    {plural(overdue.length, 'order')} · overdue after {after} days
                  </span>
                  <button type="button" className="cx-link" onClick={() => update({ stage: 'to-pay' })}>
                    Oldest first <Icon name="arrow-right" size={11} />
                  </button>
                </>
              }
            />
            <SummaryTile
              label="Ready for collection"
              loading={loading}
              value={String(count('ready'))}
              basis="Dispensed and waiting at the counter, any date."
              sub={
                <>
                  <span>{plural(all.filter((o) => o.stage === 'ready' && owes(o)).length, 'order')} still to pay</span>
                  <button type="button" className="cx-link" onClick={() => update({ stage: 'ready' })}>
                    Ready <Icon name="arrow-right" size={11} />
                  </button>
                </>
              }
            />
            <SummaryTile
              label={`Collected ${inSentence(periodLabel)}`}
              loading={loading}
              value={formatMoney(online + inPharmacy)}
              basis="Money paid in the period, less refunds. Online and in pharmacy are counted apart."
              sub={
                <>
                  <span className="cx-num">
                    {formatMoney(online)} online · {formatMoney(inPharmacy)} in pharmacy
                  </span>
                  <span className="cx-num">
                    {formatMoney(before)} {prevLabel}
                  </span>
                </>
              }
            />
          </div>

          <section className="cx-pt__card cx-pt__list" aria-label="Orders list">
            <SavedViews
              label="Stage"
              controls="cx-or-panel"
              current={view}
              onChange={(v) => update({ stage: v === 'all' ? null : v })}
              items={STAGE_VIEWS.map((v) => ({ id: v.id, label: v.label, count: loading ? undefined : count(v.id), warn: v.warn }))}
            />
            <FilterBar
              search={params.get('q') ?? ''}
              onSearch={(v) => update({ q: v || null })}
              searchLabel="Search orders"
              searchPlaceholder="Search patient, order number or product"
              filters={filters}
              onChange={onFilter}
              onClear={clear}
              resultLabel={loading ? undefined : plural(rows.length, 'order')}
            />
            <div id="cx-or-panel" role="tabpanel" aria-label={meta.label} className="cx-pt__panel">
              <div className="cx-pt__viewhead">
                <p className="cx-pt__viewnote">
                  {meta.note}
                  {meta.inPeriod && ` Period: ${inSentence(periodLabel)}.`}
                </p>
                {!loading && rows.length > 0 && (
                  <ExportCsv
                    list="Orders"
                    head={['Order', 'Date', 'Patient', 'Items', 'Total (GBP)', 'Payment', 'Stage']}
                    rows={() => rows.map((o) => [o.number, o.createdAt.slice(0, 10), o.patient.name, itemsText(o), o.totalGbp.toFixed(2), paymentText(o), STAGE[o.stage].label])}
                  />
                )}
              </div>
              {!loading && rows.length === 0 ? (
                <EmptyView
                  icon={filtersOn ? 'search' : 'box-open'}
                  title={filtersOn ? 'No orders match' : meta.empty.split('. ')[0] + '.'}
                  body={filtersOn ? 'Try the order number, or clear filters.' : meta.empty.split('. ').slice(1).join('. ')}
                  action={filtersOn ? <Button label="Clear filters" variant="secondary" onClick={clear} /> : undefined}
                  compact
                />
              ) : (
                <div className="cx-ptable__wrap" aria-busy={loading}>
                  <Table aria-label={`Orders: ${meta.label}`} hasHover verticalAlign="top" className="cx-otable">
                    <TableHeader>
                      <TableRow isHeaderRow>
                        <TableHeaderCell scope="col">Order</TableHeaderCell>
                        <TableHeaderCell scope="col">Patient</TableHeaderCell>
                        <TableHeaderCell scope="col">Items</TableHeaderCell>
                        <TableHeaderCell scope="col" className="cx-table__num">
                          Total
                        </TableHeaderCell>
                        <TableHeaderCell scope="col">Payment</TableHeaderCell>
                        <TableHeaderCell scope="col">Stage</TableHeaderCell>
                        <TableHeaderCell scope="col">Next step</TableHeaderCell>
                        <TableHeaderCell scope="col">
                          <span className="cx-visually-hidden">More actions</span>
                        </TableHeaderCell>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {loading
                        ? Array.from({ length: 8 }, (_, i) => (
                            <TableRow key={i}>
                              {[70, 120, 150, 60, 90, 80, 100, 24].map((w, j) => (
                                <TableCell key={j}>
                                  <span className="cx-ptable__cell">
                                    <Skeleton width={w} height={12} />
                                    {j < 3 && <Skeleton width={w * 0.7} height={10} />}
                                  </span>
                                </TableCell>
                              ))}
                            </TableRow>
                          ))
                        : rows.map((o) => {
                            const step = nextStep(o);
                            const od = overdueDays(o, now, after);
                            const one = o.items.length === 1 ? o.items[0] : null;
                            return (
                              <TableRow
                                key={o.id}
                                className="cx-ptable__row"
                                onClick={(e) => {
                                  if (!(e.target as HTMLElement).closest('a, button, [role="menu"]')) goOrder(o);
                                }}
                              >
                                <TableCell>
                                  <span className="cx-ptable__cell">
                                    <Link to={{ pathname: `/pm/orders/${o.id}`, search: setParam(search, 'do', null) }} className="cx-ptable__name cx-num">
                                      {o.number}
                                    </Link>
                                    <span className="cx-ptable__sub cx-num">{fmtDate(o.createdAt)}</span>
                                  </span>
                                </TableCell>
                                <TableCell>
                                  <span className="cx-ptable__cell">
                                    <Link to={`/pm/patients/${o.patient.id}`} className="cx-link cx-or__patient">
                                      {o.patient.name}
                                    </Link>
                                    <span className="cx-ptable__sub cx-num">Patient ID #{o.patient.id}</span>
                                  </span>
                                </TableCell>
                                <TableCell>
                                  <span className="cx-ptable__cell">
                                    <span className="cx-or__item">{itemsText(o)}</span>
                                    <span className="cx-ptable__sub">{o.prescriber ? `Prescribed by ${o.prescriber.name}` : 'Online shop'}</span>
                                  </span>
                                </TableCell>
                                <TableCell className="cx-table__num">
                                  <span className="cx-ptable__cell is-num">
                                    <span className="cx-num cx-or__total">{formatMoney(o.totalGbp)}</span>
                                    <span className="cx-ptable__sub cx-num">{one ? `${one.qty} × ${formatMoney(one.unitPriceGbp)}` : `${o.items.length} items`}</span>
                                  </span>
                                </TableCell>
                                <TableCell>
                                  <span className="cx-ptable__cell">
                                    <span className={owes(o) ? 'cx-or__due' : ''}>{paymentText(o)}</span>
                                    {owes(o) && o.payment.paidGbp > 0 && <span className="cx-ptable__sub cx-num">{formatMoney(o.payment.balanceGbp)} to pay</span>}
                                  </span>
                                </TableCell>
                                <TableCell>
                                  <span className="cx-ptable__cell cx-or__badges">
                                    <StatusBadge tone={STAGE[o.stage].tone} label={STAGE[o.stage].label} />
                                    {o.stage === 'collected' && owes(o) && <StatusBadge tone="warning" label="Collected, not paid" />}
                                    {od !== null && <StatusBadge tone="critical" label={`Overdue · ${od} days`} />}
                                  </span>
                                </TableCell>
                                <TableCell>
                                  <span className="cx-ptable__cell">{step ? <Button label={STEP_LABEL[step]} variant="secondary" size="sm" onClick={() => goOrder(o, step)} /> : <span className="cx-ptable__none">—</span>}</span>
                                </TableCell>
                                <TableCell>
                                  <span className="cx-ptable__cell cx-ptable__menu">
                                    <MoreMenu
                                      label={`More actions for order ${o.number}`}
                                      variant="ghost"
                                      size="sm"
                                      items={[
                                        { label: 'Open order', onClick: () => goOrder(o) },
                                        { label: 'Preview receipt', onClick: () => goOrder(o, 'receipt') },
                                        { label: 'Print receipt', onClick: () => goOrder(o, 'receipt') },
                                        ...(o.stage === 'ready' ? [{ label: 'Resend “ready” message', onClick: () => goOrder(o, 'resend') }] : []),
                                        ...(refundable(o) > 0 ? [{ label: 'Refund', onClick: () => goOrder(o, 'refund') }] : []),
                                        ...(o.stage !== 'cancelled' && o.stage !== 'collected' ? [{ label: 'Cancel order', variant: 'destructive' as const, onClick: () => goOrder(o, 'cancel') }] : []),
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
          <span>
            Sample data for design review. All names and figures are made up. An order not paid yet is overdue after {after} days. Online and in-pharmacy payments are counted apart; refunds are for online payments only.
          </span>
        </SampleDataNote>
      </footer>

      {id && state === 'ready' && (open ? <OrderDetail order={open} action={action} onAction={(a) => goOrder(open, a ?? undefined)} onClose={closeOrder} ctx={ctx} /> : <MissingOrder onClose={closeOrder} />)}
      <Toast toast={toast} onDone={toastDone} />
    </div>
  );
}

function MissingOrder({ onClose }: { onClose: () => void }) {
  useEffect(() => onClose(), [onClose]);
  return null;
}

/** The current search, with one key set or removed. */
function setParam(search: string, key: string, value: string | null) {
  const p = new URLSearchParams(search);
  if (value) p.set(key, value);
  else p.delete(key);
  const s = p.toString();
  return s ? `?${s}` : '';
}
