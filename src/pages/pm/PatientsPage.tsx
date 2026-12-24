import { openInvite } from '../../lib/inviteSheet';
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useOutletContext, useSearchParams } from 'react-router-dom';
import { Button } from '@astryxdesign/core/Button';
import { DueTop } from './recall/WhosDue';
import { ReachList, useRecallFor } from './recall/shared';
import { recallActive } from '../../lib/addons';
import { kindOf } from '../../lib/recall';
import { MoreMenu } from '@astryxdesign/core/MoreMenu';
import { Pagination } from '@astryxdesign/core/Pagination';
import { Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow } from '@astryxdesign/core/Table';
import type { PatientRow, PatientViewId, PatientsPage as PatientsData } from '../../types/contract';
import { StatusBadge } from '../../components/data/StatusBadge';
import { PageHeader } from '../../components/shell/PageHeader';
import { PeriodControl } from '../../components/shell/PeriodControl';
import { Icon } from '../../components/ui/Icon';
import { EmptyView, ErrorView, SampleDataNote, Skeleton } from '../../components/ui/States';
import { AddPatientModal } from '../../components/patients/AddPatient';
import { FilterBar, type FilterDef, type FilterValue } from '../../components/patients/FilterBar';
import { SavedViews } from '../../components/patients/Tabs';
import { SummaryTile, Toast, type ToastData } from '../../components/patients/bits';
import { formatCount, formatValue, getDelta, plural } from '../../lib/format';
import {
  ACCOUNT,
  CONX_URL,
  NOMINATION,
  VIEWS,
  actions,
  applyStore,
  fmtDate,
  fmtMobile,
  fmtMoney,
  inView,
  matchesLastVisit,
  matchesSearch,
  resetViewLog,
  sortForView,
  usePatientStore,
  type LastVisitFilter,
  fmtDateTime,
} from '../../lib/patients';
import { inSentence, periodWords } from '../../lib/period';
import { pmUser, sampleBranches } from '../../lib/sample';
import { useMock } from '../../lib/useMock';
import { usePagePeriod } from '../../lib/usePagePeriod';
import type { PmContext } from './PmLayout';
import './patients.css';

const PAGE_SIZE = 15;
const LIST = ['account', 'service', 'pay', 'sex', 'nom'] as const;
const FILTER_KEYS = ['account', 'nom', 'last', 'service', 'pay', 'ageMin', 'ageMax', 'sex', 'pc', 'contact'];
type SortId = 'name' | 'last' | 'visits' | 'spend' | 'owes';

const SORTS: Record<SortId, (r: PatientRow) => string | number> = {
  name: (r) => r.name.toLowerCase(),
  last: (r) => r.lastVisit?.date ?? '',
  visits: (r) => r.visits,
  spend: (r) => r.lifetimeSpendGbp,
  owes: (r) => r.owesGbp,
};

/** The sample branches reuse the mock: each shows a different slice so the switcher changes the list. */
const forBranch = (rows: PatientRow[], branchId: string) =>
  branchId === 'branch-b' ? rows.filter((_, i) => i % 2 === 0) : branchId === 'branch-c' ? rows.filter((_, i) => i % 3 !== 0) : rows;

export function PatientsPage() {
  const { branchId } = useOutletContext<PmContext>();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [period, setPeriod] = usePagePeriod();
  const { state, data, retry } = useMock<PatientsData>('patients', `${branchId}|${period.period.preset}`);
  const store = usePatientStore();
  const [adding, setAdding] = useState(false);
  const [toast, setToast] = useState<ToastData | null>(null);

  const branch = sampleBranches.find((b) => b.id === branchId)?.name ?? data?.branch.name ?? 'This branch';
  const { thisLabel: periodLabel, lastLabel } = periodWords(period.period);
  const recall = useRecallFor(branchId);
  const loading = state === 'loading';
  const all = useMemo(() => (data && state === 'ready' ? forBranch(applyStore(data.rows, store), branchId) : []), [data, state, store, branchId]);

  // The view and every filter live in the URL, so a filtered list can be bookmarked
  const view = (VIEWS.find((v) => v.id === params.get('view'))?.id ?? 'all') as PatientViewId;
  const q = params.get('q') ?? '';
  const list = (k: string) => (params.get(k) ? params.get(k)!.split(',') : []);
  const page = Math.max(1, Number(params.get('page')) || 1);
  const [sortId, sortDir] = (params.get('sort') ?? '').split('.') as [SortId | '', 'asc' | 'desc' | undefined];

  const update = (changes: Record<string, string | null>, keepPage = false) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(changes)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    if (!keepPage) next.delete('page');
    setParams(next, { replace: true });
  };

  const filters: FilterDef[] = [
    { id: 'account', label: 'Account', kind: 'multi', value: list('account'), options: Object.entries(ACCOUNT).map(([value, a]) => ({ value, label: a.label })) },
    { id: 'nom', label: 'EPS nomination', kind: 'multi', value: list('nom'), options: Object.entries(NOMINATION).map(([value, label]) => ({ value, label })) },
    {
      id: 'last',
      label: 'Last visit',
      kind: 'single',
      value: params.get('last') ?? '',
      options: [
        { value: '30', label: 'Last 30 days' },
        { value: '90', label: 'Last 3 months' },
        { value: '365', label: 'Last 12 months' },
        { value: 'over', label: 'Over 12 months ago' },
        { value: 'never', label: 'Never' },
      ],
    },
    { id: 'service', label: 'Service', kind: 'multi', searchable: true, value: list('service'), options: (data?.services ?? []).map((s) => ({ value: s, label: s })) },
    {
      id: 'pay',
      label: 'Payment',
      kind: 'multi',
      value: list('pay'),
      options: [
        { value: 'online', label: 'Paid online' },
        { value: 'in-pharmacy', label: 'Paid in pharmacy' },
        { value: 'owes', label: 'Owes us' },
      ],
    },
    { id: 'age', label: 'Age', kind: 'range', min: 0, max: 120, value: [params.get('ageMin') ?? '', params.get('ageMax') ?? ''] },
    { id: 'sex', label: 'Sex', kind: 'multi', value: list('sex'), options: [...new Set(all.map((r) => r.sex))].sort().map((s) => ({ value: s, label: s })) },
    { id: 'pc', label: 'Postcode area', kind: 'text', value: params.get('pc') ?? '', placeholder: 'NB1', help: 'The first part of the postcode.' },
    {
      id: 'contact',
      label: 'Contact details',
      kind: 'single',
      value: params.get('contact') ?? '',
      options: [
        { value: 'none', label: 'No mobile or email' },
        { value: 'no-mobile', label: 'No mobile' },
        { value: 'no-email', label: 'No email' },
      ],
    },
  ];

  const onFilter = (id: string, v: FilterValue) => {
    if (id === 'age') update({ ageMin: (v as string[])[0] || null, ageMax: (v as string[])[1] || null });
    else update({ [id]: Array.isArray(v) ? v.join(',') || null : v || null });
  };
  const clearFilters = () => update(Object.fromEntries([...FILTER_KEYS, 'q'].map((k) => [k, null])));

  const filtered = useMemo(() => {
    const [account, service, pay, sex, nom] = LIST.map((k) => (params.get(k) ? params.get(k)!.split(',') : []));
    const last = (params.get('last') ?? '') as LastVisitFilter;
    const min = Number(params.get('ageMin')) || 0;
    const max = Number(params.get('ageMax')) || 200;
    const pc = (params.get('pc') ?? '').replace(/\s/g, '').toUpperCase();
    const contact = params.get('contact') ?? '';
    return all.filter(
      (r) =>
        matchesSearch(r, q) &&
        (!account.length || account.includes(r.account)) &&
        matchesLastVisit(r, last) &&
        (!service.length || service.some((s) => r.services.includes(s))) &&
        (!pay.length || pay.some((p) => (p === 'owes' ? r.owesGbp > 0 : r.paid.includes(p as 'online')))) &&
        r.age >= min &&
        r.age <= max &&
        (!sex.length || sex.includes(r.sex)) &&
        (!nom.length || nom.includes(r.nomination)) &&
        (!pc || r.postcode.replace(/\s/g, '').toUpperCase().startsWith(pc)) &&
        (!contact || (contact === 'none' ? !r.mobile && !r.email : contact === 'no-mobile' ? !r.mobile : !r.email)),
    );
  }, [all, params, q]);

  const rows = useMemo(() => {
    const inThisView = filtered.filter((r) => inView(r, view));
    if (!sortId || !SORTS[sortId]) return sortForView(inThisView, view);
    const get = SORTS[sortId];
    return [...inThisView].sort((a, b) => (get(a) > get(b) ? 1 : get(a) < get(b) ? -1 : 0) * (sortDir === 'asc' ? 1 : -1));
  }, [filtered, view, sortId, sortDir]);

  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const shown = rows.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
  const filtersOn = FILTER_KEYS.some((k) => params.get(k)) || !!q;
  const tests = data?.rows.filter((r) => r.isTest).length ?? 0;
  const viewMeta = VIEWS.find((v) => v.id === view)!;

  useEffect(() => {
    document.title = 'Patients · ConX admin';
    resetViewLog();
  }, []);

  /* Summary: counted from the same rows as the list, so the tiles and the views always agree */
  const metric = (id: string) => data?.summary.find((m) => m.id === id);
  const dueBack = all.filter((r) => inView(r, 'due-back'));
  const recallOn = recallActive();
  const delta = (id: string) => {
    const m = metric(id);
    const d = m ? getDelta({ ...m, compareLabel: lastLabel }) : null;
    return d ? (
      <span className={`cx-ptile__delta is-${d.tone}`}>
        <Icon name={d.direction === 'up' ? 'arrow-trend-up' : d.direction === 'down' ? 'arrow-trend-down' : 'minus-small'} size={13} />
        <span aria-hidden="true">{d.label}</span>
        <span className="cx-visually-hidden">{d.spoken}</span>
      </span>
    ) : null;
  };

  const sortBtn = (id: SortId, label: string) => {
    const on = sortId === id;
    return (
      <button
        type="button"
        className={`cx-ptable__sort ${on ? 'is-on' : ''}`}
        onClick={() => update({ sort: on && sortDir === 'desc' ? `${id}.asc` : on && sortDir === 'asc' ? null : `${id}.desc` })}
        aria-label={`Sort by ${label.toLowerCase()}${on ? `, now ${sortDir === 'asc' ? 'ascending' : 'descending'}` : ''}`}
      >
        {label}
        <Icon name={on ? (sortDir === 'asc' ? 'arrow-small-up' : 'arrow-small-down') : 'sort-alt'} size={12} />
      </button>
    );
  };

  return (
    <div className="cx-pt">
      <PageHeader
        title="Patients"
        subtitle={loading || state !== 'ready' ? branch : `${formatCount(all.filter((r) => r.registered).length)} registered with you (PMR) · ${formatCount(metric('active')?.value ?? 0)} used a service in 12 months · PMR last synced ${fmtDateTime(data!.pmrLastSyncedAt)}`}
        period={<PeriodControl value={period} onChange={setPeriod} presets={['this-week', 'this-month', 'last-30']} compareOptions={['previous-period']} />}
        actions={
          <>
            <Button label="Book in ConX" variant="secondary" href={`${CONX_URL}/book`} target="_blank" rel="noreferrer" icon={<Icon name="arrow-up-right-from-square" size={14} />} />
            <Button label="Add patient" variant="primary" icon={<Icon name="plus" size={14} />} onClick={() => setAdding(true)} />
          </>
        }
      />

      {state === 'error' ? (
        <div className="cx-pt__card">
          <ErrorView what="Patients" onRetry={retry} />
        </div>
      ) : state === 'empty' ? (
        <div className="cx-pt__card">
          <EmptyView
            icon="users"
            title="No patients yet"
            body="Patients appear here when they book online, are booked in ConX, or you add them."
            action={
              <Button label="Add patient" variant="primary" onClick={() => setAdding(true)} />
            }
          />
        </div>
      ) : (
        <>
          <div className="cx-pt__tiles">
            <SummaryTile
              label="Active patients"
              loading={loading}
              value={formatValue(metric('active')?.value ?? 0, 'count')}
              basis="Patients with a visit or order in the last 12 months. Test accounts are left out."
              sub={delta('active')}
            />
            <SummaryTile
              label={`New ${inSentence(periodLabel)}`}
              loading={loading}
              value={formatValue(all.filter((r) => inView(r, 'new')).length, 'count')}
              basis="Patients added in the period, by the date they were added."
              sub={delta('new')}
            />
            <SummaryTile
              label="Spend per patient"
              loading={loading}
              value={fmtMoney(metric('spend')?.value ?? 0)}
              basis={`Income ${inSentence(periodLabel)} ÷ patients who paid, from the prices you set.`}
              sub={delta('spend')}
            />
            <SummaryTile
              label="Due back"
              loading={loading}
              value={formatValue(dueBack.length, 'count')}
              basis="Patients whose repeat service is due within 30 days or overdue. The £ is each service's repeat interval × your price, if they all rebook."
              sub={
                <>
                  <span>Worth {fmtMoney(data?.dueBackValueGbp ?? 0)} if they all rebook</span>
                  {recallOn ? (
                    <button type="button" className="cx-link" onClick={() => update({ view: 'due-back' })}>
                      See who <Icon name="arrow-right" size={11} />
                    </button>
                  ) : (
                    <Link to="/pm/recall" className="cx-link">
                      Recall can message them for you <Icon name="arrow-right" size={11} />
                    </Link>
                  )}
                </>
              }
            />
          </div>

          {recallOn && recall.state !== 'error' && recall.state !== 'empty' && (
            <div className="cx-pt__recall">
              <section className="cx-pt__card cx-rv" aria-labelledby="cx-pt-reach">
                <h2 id="cx-pt-reach" className="cx-rv__h">Can we reach your patients?</h2>
                <ReachList r={recall} />
                {recall.data && (
                  <p className="cx-pt__reachnote cx-num">{plural(recall.data.contacts.missing + recall.data.contacts.checking, 'patient')} could miss your invites until their details are fixed.</p>
                )}
                <Button label="Fix contact details" variant="secondary" size="sm" className="cx-pt__reachdo" onClick={() => navigate('/pm/recall/contacts')} />
              </section>
              <section className="cx-pt__card cx-rv" aria-labelledby="cx-pt-due">
                <div className="cx-rv__headrow">
                  <h2 id="cx-pt-due" className="cx-rv__h">Patients you could invite</h2>
                  <Link to="/pm/recall/due" className="cx-link">
                    See all in Recall <Icon name="arrow-right" size={12} />
                  </Link>
                </div>
                <p className="cx-rv__muted">What each service could bring in over the next 14 days, most first.</p>
                <DueTop r={recall} />
              </section>
            </div>
          )}

          <section className="cx-pt__card cx-pt__list" aria-label="Patient list">
            <SavedViews
              label="Saved views"
              controls="cx-pt-panel"
              current={view}
              onChange={(id) => update({ view: id === 'all' ? null : id, sort: null })}
              items={VIEWS.map((v) => ({ id: v.id, label: v.label, count: loading ? undefined : filtered.filter((r) => inView(r, v.id)).length, warn: v.id === 'duplicates' }))}
            />

            <FilterBar
              search={q}
              onSearch={(v) => update({ q: v || null })}
              searchPlaceholder="Search by name, ID, phone, email or NHS number"
              filters={filters}
              onChange={onFilter}
              onClear={clearFilters}
              resultLabel={loading ? undefined : plural(rows.length, 'patient')}
            />

            <div id="cx-pt-panel" role="tabpanel" aria-label={viewMeta.label} className="cx-pt__panel">
              <div className="cx-pt__viewhead">
                <p className="cx-pt__viewnote">{viewMeta.note}</p>
                {(view === 'due-back' || view === 'lapsed') && !loading && rows.length > 0 &&
                  (recallOn ? (
                    <Button
                      label={`Invite ${rows.length} to book`}
                      variant="primary"
                      size="sm"
                      icon={<Icon name="paper-plane" size={13} />}
                      onClick={() => openInvite({ source: view, count: rows.length })}
                    />
                  ) : (
                    <Link to="/pm/recall" className="cx-link">
                      Recall can invite them for you <Icon name="arrow-right" size={11} />
                    </Link>
                  ))}
              </div>

              {!loading && rows.length === 0 ? (
                <EmptyView
                  icon="search"
                  title="No patients match"
                  body={filtersOn ? 'Try their phone number or clear filters.' : 'Nobody is in this view right now.'}
                  action={filtersOn ? <Button label="Clear filters" variant="secondary" onClick={clearFilters} /> : undefined}
                  compact
                />
              ) : (
                <div className="cx-ptable__wrap" aria-busy={loading}>
                  <Table aria-label={`Patients: ${viewMeta.label}`} hasHover verticalAlign="top">
                    <TableHeader>
                      <TableRow isHeaderRow>
                        <TableHeaderCell scope="col">
                          {sortBtn('name', 'Patient')}
                        </TableHeaderCell>
                        <TableHeaderCell scope="col">Contact</TableHeaderCell>
                        <TableHeaderCell scope="col">
                          {sortBtn('last', 'Last visit')}
                        </TableHeaderCell>
                        <TableHeaderCell scope="col" className="cx-table__num">
                          {sortBtn('visits', 'Visits')}
                        </TableHeaderCell>
                        <TableHeaderCell scope="col" className="cx-table__num">
                          {sortBtn('spend', 'Spend')}
                        </TableHeaderCell>
                        <TableHeaderCell scope="col" className="cx-table__num">
                          {sortBtn('owes', 'Owes')}
                        </TableHeaderCell>
                        <TableHeaderCell scope="col">Account</TableHeaderCell>
                        <TableHeaderCell scope="col">EPS nomination</TableHeaderCell>
                        <TableHeaderCell scope="col">
                          <span className="cx-visually-hidden">More actions</span>
                        </TableHeaderCell>
                      </TableRow>
                      </TableHeader>
                    <TableBody>
                      {loading
                        ? Array.from({ length: 8 }, (_, i) => (
                            <TableRow key={i}>
                              <TableCell><span className="cx-ptable__cell">
                                <Skeleton width={140} height={12} />
                                <Skeleton width={90} height={10} />
                              </span></TableCell>
                              <TableCell><span className="cx-ptable__cell">
                                <Skeleton width={110} height={12} />
                                <Skeleton width={150} height={10} />
                              </span></TableCell>
                              <TableCell><span className="cx-ptable__cell">
                                <Skeleton width={90} height={12} />
                                <Skeleton width={120} height={10} />
                              </span></TableCell>
                              <TableCell className="cx-table__num"><span className="cx-ptable__cell is-num cx-num">
                                <Skeleton width={24} height={12} />
                              </span></TableCell>
                              <TableCell className="cx-table__num"><span className="cx-ptable__cell is-num cx-num">
                                <Skeleton width={48} height={12} />
                              </span></TableCell>
                              <TableCell className="cx-table__num"><span className="cx-ptable__cell is-num cx-num">
                                <Skeleton width={40} height={12} />
                              </span></TableCell>
                              <TableCell><span className="cx-ptable__cell">
                                <Skeleton width={64} height={18} />
                              </span></TableCell>
                              <TableCell><span className="cx-ptable__cell">
                                <Skeleton width={90} height={12} />
                              </span></TableCell>
                              <TableCell />
                            </TableRow>
                          ))
                        : shown.map((r) => {
                            const open = `/pm/patients/${r.id}`;
                            return (
                              <TableRow
                                key={r.id}
                                className="cx-ptable__row"
                                // The whole row opens the record; the name link is the keyboard route
                                onClick={(e) => {
                                  if (!(e.target as HTMLElement).closest('a, button, [role="menu"]')) navigate(open);
                                }}
                              >
                                <TableCell><span className="cx-ptable__cell">
                                  <Link to={open} className="cx-ptable__name" id={`cx-pt-open-${r.id}`}>
                                    {r.name}
                                  </Link>
                                  <span className="cx-ptable__sub cx-num">
                                    #{r.id} · {r.age} · {r.sex[0]}
                                    {view === 'duplicates' && r.duplicate && <> · matches #{r.duplicate.withId}</>}
                                  </span>
                                </span></TableCell>
                                <TableCell><span className="cx-ptable__cell">
                                  {r.mobile ? (
                                    <span className="cx-ptable__mobile cx-num">
                                      {fmtMobile(r.mobile)}
                                      {r.mobileVerified && <Icon name="badge-check" size={13} label="Phone verified" className="cx-ptable__tick" />}
                                    </span>
                                  ) : (
                                    <span className="cx-ptable__none">No mobile</span>
                                  )}
                                  <span className="cx-ptable__sub">{r.email ?? 'No email'}</span>
                                </span></TableCell>
                                <TableCell><span className="cx-ptable__cell">
                                  {r.lastVisit ? (
                                    <>
                                      <span className="cx-num">{fmtDate(r.lastVisit.date)}</span>
                                      <span className="cx-ptable__sub">
                                        {view === 'due-back' && r.nextDue ? `${r.nextDue.service}: ${kindOf(r.nextDue.service) === 'eligible' ? 'eligible from' : 'due'} ${fmtDate(r.nextDue.date)}` : r.lastVisit.service}
                                      </span>
                                    </>
                                  ) : (
                                    <span className="cx-ptable__none" aria-label="Never visited">
                                      —
                                    </span>
                                  )}
                                </span></TableCell>
                                <TableCell className="cx-table__num"><span className="cx-ptable__cell is-num cx-num">{r.visits}</span></TableCell>
                                <TableCell className="cx-table__num"><span className="cx-ptable__cell is-num cx-num">
                                  <span className="cx-num">{fmtMoney(r.lifetimeSpendGbp)}</span>
                                  <span className="cx-ptable__sub cx-num">
                                    {fmtMoney(r.periodSpendGbp)} {inSentence(periodLabel)}
                                  </span>
                                </span></TableCell>
                                <TableCell className="cx-table__num"><span className="cx-ptable__cell is-num cx-num">{r.owesGbp > 0 && <span className="cx-ptable__owes cx-num">{fmtMoney(r.owesGbp)}</span>}</span></TableCell>
                                <TableCell><span className="cx-ptable__cell">
                                  <StatusBadge tone={ACCOUNT[r.account].tone} label={ACCOUNT[r.account].label} />
                                </span></TableCell>
                                <TableCell><span className="cx-ptable__cell">
                                  <span className={r.nomination === 'here' ? undefined : 'cx-ptable__none'}>{NOMINATION[r.nomination]}</span>
                                </span></TableCell>
                                <TableCell><span className="cx-ptable__cell cx-ptable__menu">
                                  <MoreMenu
                                    label={`More actions for ${r.name}`}
                                    variant="ghost"
                                    size="sm"
                                    items={[
                                      { label: 'Book in ConX', href: `${CONX_URL}/book?patient=${r.id}`, target: '_blank', rel: 'noreferrer', icon: <Icon name="arrow-up-right-from-square" size={14} /> },
                                      { label: 'Send message', href: `/pm/communications?patient=${r.id}` },
                                      { label: 'Contact logs', href: `${open}?tab=messages` },
                                    ]}
                                  />
                                </span></TableCell>
                              </TableRow>
                            );
                          })}
                    </TableBody>
                  </Table>
                </div>
              )}

              {!loading && rows.length > PAGE_SIZE && (
                <div className="cx-pt__pager">
                  <span className="cx-num">
                    {(current - 1) * PAGE_SIZE + 1} to {Math.min(current * PAGE_SIZE, rows.length)} of {rows.length}
                  </span>
                  <Pagination label="Pages of patients" page={current} totalItems={rows.length} pageSize={PAGE_SIZE} onChange={(n) => update({ page: String(n) }, true)} />
                </div>
              )}
            </div>
          </section>
        </>
      )}

      <footer className="cx-pt__footer">
        <SampleDataNote>
          <span>
            Sample data for design review. All names and figures are made up.
            {tests > 0 && ` ${plural(tests, 'test account')} hidden and left out of every count.`} Spend follows the prices the pharmacy sets.
          </span>
        </SampleDataNote>
      </footer>

      <AddPatientModal
        open={adding}
        rows={all}
        onClose={() => setAdding(false)}
        onAdd={(row) => {
          actions.addPatient(row, pmUser.name);
          setToast({
            text: 'Patient added',
            actions: [
              { label: 'Open record', href: `/pm/patients/${row.id}` },
              { label: 'Book in ConX', href: `${CONX_URL}/book?patient=${row.id}`, external: true },
            ],
          });
        }}
      />
      <Toast toast={toast} onDone={() => setToast(null)} />
    </div>
  );
}
