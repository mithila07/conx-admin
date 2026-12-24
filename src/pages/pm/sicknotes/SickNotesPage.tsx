import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useOutletContext, useParams, useSearchParams } from 'react-router-dom';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { MoreMenu } from '@astryxdesign/core/MoreMenu';
import { Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow } from '@astryxdesign/core/Table';
import type { SickNoteRequest, SickNoteSettings, SickNotesData } from '../../../types/contract';
import { StatusBadge } from '../../../components/data/StatusBadge';
import { FilterBar, type FilterDef, type FilterValue } from '../../../components/patients/FilterBar';
import { SavedViews } from '../../../components/patients/Tabs';
import { SummaryTile, Toast, type ToastData } from '../../../components/patients/bits';
import { PageHeader } from '../../../components/shell/PageHeader';
import { PeriodControl } from '../../../components/shell/PeriodControl';
import { ExportCsv } from '../../../components/ui/ExportCsv';
import { Icon } from '../../../components/ui/Icon';
import { Trend } from '../../../components/ui/Trend';
import { openInvite } from '../../../lib/inviteSheet';
import { SettingsLink, restoreSettingsReturn } from '../../../components/ui/SettingsLink';
import { EmptyView, ErrorView, SampleDataNote, Skeleton } from '../../../components/ui/States';
import { formatMoney, plural, trendOf } from '../../../lib/format';
import { fmtDateTime } from '../../../lib/patients';
import { inSentence, periodWords } from '../../../lib/period';
import { inRange, previousRange } from '../../../lib/appointments';
import { NOTE_STATUS, NOTE_TYPE, NOTE_VIEWS, changedDates, coverText, inNoteView, inProgress, waitingHours, waitingText, type NoteView } from '../../../lib/sicknotes';
import { sampleBranches } from '../../../lib/sample';
import { useSetting } from '../../../lib/settings';
import { useMock } from '../../../lib/useMock';
import { usePagePeriod } from '../../../lib/usePagePeriod';
import { recallActive, sickNotesActive } from '../../../lib/addons';
import type { PmContext } from '../PmLayout';
import { SickNoteDetail } from './SickNoteDetail';
import '../patients.css';
import '../orders/orders.css';
import './sicknotes.css';

const FILTER_KEYS = ['type', 'q'];
export const WEBSITE_URL = 'https://riverside-pharmacy.example.com/sick-notes';

/** Sick notes: requests from the website, reviewed by Healthya doctors (sick-notes-design.md). */
export function SickNotesPage() {
  const { branchId } = useOutletContext<PmContext>();
  const { id } = useParams();
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const [params, setParams] = useSearchParams();
  const [period, setPeriod] = usePagePeriod();
  const { state, data, retry } = useMock<SickNotesData>('sick-notes', branchId);
  const settings = useSetting<SickNoteSettings>('sick-notes', branchId);
  const [toast, setToast] = useState<ToastData | null>(null);
  const toastDone = useCallback(() => setToast(null), []);

  const active = sickNotesActive();
  const branch = sampleBranches.find((b) => b.id === branchId)?.name ?? 'This branch';
  const loading = state === 'loading';
  const now = useMemo(() => new Date(data?.now ?? '2026-12-03T11:20:00'), [data]);
  const target = data?.reviewTargetHours ?? 4;
  const all = useMemo(() => (data && state === 'ready' ? data.requests : []), [data, state]);
  const { thisLabel, lastLabel } = periodWords(period.period);

  const view = (NOTE_VIEWS.find((v) => v.id === params.get('view'))?.id ?? 'all') as NoteView;
  const meta = NOTE_VIEWS.find((v) => v.id === view)!;
  const q = (params.get('q') ?? '').trim().toLowerCase();
  const types = params.get('type') ? params.get('type')!.split(',') : [];
  const update = (c: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(c)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    setParams(next, { replace: true });
  };

  useEffect(() => {
    document.title = id ? 'Sick note request · Sick notes · ConX admin' : 'Sick notes · ConX admin';
  }, [id]);
  useEffect(() => {
    if (state === 'ready') restoreSettingsReturn(pathname + search);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  const offered = settings.value?.types.filter((t) => t.on).map((t) => t.id) ?? [];
  const filters: FilterDef[] = [
    {
      id: 'type',
      label: 'Note type',
      kind: 'multi',
      value: types,
      options: (Object.keys(NOTE_TYPE) as (keyof typeof NOTE_TYPE)[]).map((k) => ({ value: k, label: `${NOTE_TYPE[k]}${settings.value && !offered.includes(k) ? ' (not offered)' : ''}` })),
    },
  ];
  const onFilter = (fid: string, v: FilterValue) => update({ [fid]: Array.isArray(v) ? v.join(',') || null : v || null });
  const clear = () => update(Object.fromEntries(FILTER_KEYS.map((k) => [k, null])));
  const filtersOn = FILTER_KEYS.some((k) => params.get(k));

  const inPeriod = useCallback((r: SickNoteRequest) => inRange(r.requestedAt, period.period), [period.period]);
  const filtered = useMemo(
    () => all.filter((r) => (!q || r.ref.toLowerCase().includes(q) || r.patient.name.toLowerCase().includes(q)) && (!types.length || types.includes(r.type))),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [all, q, params],
  );
  const rows = useMemo(() => {
    const r = filtered.filter((x) => inNoteView(x, view, inPeriod(x)));
    return view === 'in-progress' ? [...r].sort((x, y) => (x.requestedAt < y.requestedAt ? -1 : 1)) : [...r].sort((x, y) => (x.requestedAt < y.requestedAt ? 1 : -1));
  }, [filtered, view, inPeriod]);
  const count = (v: NoteView) => all.filter((x) => inNoteView(x, v, inPeriod(x))).length;

  const inP = all.filter(inPeriod);
  const issued = inP.filter((r) => r.status === 'issued');
  const declined = inP.filter((r) => r.status === 'declined');
  const progress = all.filter(inProgress);
  const sum = (xs: SickNoteRequest[], f: (r: SickNoteRequest) => number) => xs.reduce((n, r) => n + f(r), 0);
  // What the pharmacy keeps, never what the patient paid
  const before = previousRange(period.period);
  const earned = sum(issued, (r) => r.incomeGbp ?? 0);
  const earnedBefore = sum(all.filter((r) => r.status === 'issued' && inRange(r.requestedAt, before)), (r) => r.incomeGbp ?? 0);

  const open = all.find((r) => r.id === id) ?? null;
  const closeRow = () => navigate({ pathname: '/pm/sick-notes', search });
  const goRow = (r: SickNoteRequest) => navigate({ pathname: `/pm/sick-notes/${r.id}`, search });

  if (!active) {
    return (
      <div className="cx-pt">
        <PageHeader title="Sick notes" subtitle={branch} actions={null} />
        <div className="cx-pt__card">
          <EmptyView
            icon="file-medical"
            title="Sick notes aren’t switched on for this branch"
            body="Earn from sick notes without using your clinicians. Healthya doctors review requests from your website and email the note. Request it from Healthya products."
            action={
              <Link to="/pm/account/products" className="cx-link">
                Healthya products
              </Link>
            }
          />
        </div>
      </div>
    );
  }

  return (
    <div className="cx-pt cx-sn">
      <PageHeader
        title="Sick notes"
        subtitle={`${branch} · Requests from your website, reviewed by Healthya doctors`}
        period={<PeriodControl value={period} onChange={setPeriod} presets={['this-week', 'last-30', 'this-month']} compareOptions={[]} />}
        actions={
          <MoreMenu
            label="More for sick notes"
            variant="secondary"
            items={[
              { label: 'Sick note settings', href: '/pm/settings/services/sick-notes', icon: <Icon name="settings" size={14} /> },
              { label: 'How sick notes work', href: '/pm/help/articles/how-sick-notes-work', icon: <Icon name="interrogation" size={14} /> },
            ]}
          />
        }
      />

      {settings.state === 'ready' && settings.value && (!settings.value.offered || !settings.value.website.show) && (
        <Banner status="warning" title="Sick notes aren’t shown on your website, so patients can’t request them." endContent={<SettingsLink to="services/sick-notes">Sick note settings</SettingsLink>} />
      )}

      {state === 'error' ? (
        <div className="cx-pt__card">
          <ErrorView what="Sick notes" onRetry={retry} />
        </div>
      ) : state === 'empty' ? (
        <div className="cx-pt__card">
          <EmptyView
            icon="file-medical"
            title="No sick note requests yet"
            body="They’ll appear here when patients request one on your website."
            action={
              <a href={WEBSITE_URL} target="_blank" rel="noreferrer" className="cx-link">
                View on your website <Icon name="arrow-up-right-from-square" size={11} />
              </a>
            }
          />
        </div>
      ) : (
        <>
          <div className="cx-pt__tiles">
            <SummaryTile
              label={`You earned ${inSentence(thisLabel)} from sick notes`}
              loading={loading}
              value={formatMoney(earned)}
              basis="Patient price minus the ConX fee and card fee."
              sub={
                <>
                  <Trend t={trendOf(earned, earnedBefore, { format: formatMoney })} vs={lastLabel} className="cx-ptile__delta" />
                  <span className="cx-num">Your share of {plural(issued.length, 'issued note')}</span>
                </>
              }
            />
            <SummaryTile
              label="In progress"
              loading={loading}
              value={String(progress.length)}
              basis="With the doctor or waiting for the patient to answer a question, whatever the date."
              sub={
                <>
                  <span>
                    {progress.filter((r) => r.status === 'with-doctor').length} with doctor · {progress.filter((r) => r.status === 'waiting-for-patient').length} waiting for patient
                  </span>
                  <button type="button" className="cx-link" onClick={() => update({ view: 'in-progress' })}>
                    In progress <Icon name="arrow-right" size={11} />
                  </button>
                </>
              }
            />
            <SummaryTile label={`Issued ${inSentence(thisLabel)}`} loading={loading} value={String(issued.length)} basis="Notes emailed to the patient. The price paid is what the patient paid online." sub={<span className="cx-num">{formatMoney(sum(issued, (r) => r.payment.paidGbp))} paid</span>} />
            <SummaryTile label="Declined" loading={loading} value={String(declined.length)} basis="Declined by the doctor and refunded automatically. A declined note counts as neither earned nor lost." sub={<span className="cx-num">{formatMoney(sum(declined, (r) => r.payment.refundedGbp))} refunded automatically</span>} />
          </div>
          <p className="cx-pt__tilelink">
            {recallActive() ? (
              <button type="button" className="cx-link" onClick={() => openInvite({ source: 'sick-notes' })}>
                Tell patients about sick notes <Icon name="arrow-right" size={12} />
              </button>
            ) : (
              <Link to="/pm/recall" className="cx-link">
                Tell patients about sick notes <Icon name="arrow-right" size={12} />
              </Link>
            )}
          </p>

          <section className="cx-pt__card cx-pt__list" aria-label="Sick note requests">
            <SavedViews label="Requests" controls="cx-sn-panel" current={view} onChange={(v) => update({ view: v === 'all' ? null : v })} items={NOTE_VIEWS.map((v) => ({ id: v.id, label: v.label, count: loading ? undefined : count(v.id), warn: v.warn }))} />
            <FilterBar search={params.get('q') ?? ''} onSearch={(v) => update({ q: v || null })} searchLabel="Search sick notes" searchPlaceholder="Search patient or request ref" filters={filters} onChange={onFilter} onClear={clear} resultLabel={loading ? undefined : plural(rows.length, 'request')} />
            <div id="cx-sn-panel" role="tabpanel" aria-label={meta.label} className="cx-pt__panel">
              <div className="cx-pt__viewhead">
                <p className="cx-pt__viewnote">
                  {meta.note}
                  {view !== 'in-progress' && ` Period: ${inSentence(thisLabel)}.`}{' '}
                  {view === 'declined' ? (
                    <Link to="/pm/help/articles/how-sick-notes-work" className="cx-link">
                      How sick notes work
                    </Link>
                  ) : types.length > 0 && settings.value && types.some((t) => !offered.includes(t as never)) ? (
                    <SettingsLink to="services/sick-notes#sn-types" reason="Why patients can’t ask for some types">
                      Note types
                    </SettingsLink>
                  ) : null}
                </p>
                {!loading && rows.length > 0 && (
                  <ExportCsv
                    list="Sick notes"
                    head={['Request', 'Patient', 'Note type', 'From', 'To', 'Requested', 'Status', 'Paid (GBP)', 'Refunded (GBP)', 'Your income (GBP)']}
                    rows={() => rows.map((r) => [r.ref, r.patient.name, NOTE_TYPE[r.type], (r.issued ?? r.requested).from, (r.issued ?? r.requested).to, r.requestedAt.replace('T', ' ').slice(0, 16), NOTE_STATUS[r.status].label, r.payment.paidGbp.toFixed(2), r.payment.refundedGbp.toFixed(2), r.incomeGbp === null ? '' : r.incomeGbp.toFixed(2)])}
                  />
                )}
              </div>
              {!loading && rows.length === 0 ? (
                <EmptyView icon={filtersOn ? 'search' : 'file-medical'} title={filtersOn ? 'No requests match' : view === 'in-progress' ? 'Nothing in progress' : `No requests ${inSentence(thisLabel)}`} body={filtersOn ? 'Try the request ref, or clear filters.' : 'Requests appear here when patients ask for a note on your website.'} action={filtersOn ? <Button label="Clear filters" variant="secondary" onClick={clear} /> : undefined} compact />
              ) : (
                <div className="cx-ptable__wrap" aria-busy={loading}>
                  <Table aria-label={`Sick notes: ${meta.label}`} hasHover verticalAlign="top" className="cx-sntable">
                    <TableHeader>
                      <TableRow isHeaderRow>
                        <TableHeaderCell scope="col">Patient</TableHeaderCell>
                        <TableHeaderCell scope="col">Note type</TableHeaderCell>
                        <TableHeaderCell scope="col">Dates covered</TableHeaderCell>
                        <TableHeaderCell scope="col">Requested</TableHeaderCell>
                        <TableHeaderCell scope="col">Status</TableHeaderCell>
                        <TableHeaderCell scope="col" className="cx-table__num">
                          Payment
                        </TableHeaderCell>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {loading
                        ? Array.from({ length: 6 }, (_, i) => (
                            <TableRow key={i}>
                              {[120, 140, 110, 110, 90, 80].map((w, j) => (
                                <TableCell key={j}>
                                  <span className="cx-ptable__cell">
                                    <Skeleton width={w} height={12} />
                                  </span>
                                </TableCell>
                              ))}
                            </TableRow>
                          ))
                        : rows.map((r) => {
                            const h = waitingHours(r, now);
                            const slow = h !== null && h > target;
                            const st = NOTE_STATUS[r.status];
                            return (
                              <TableRow key={r.id} className="cx-ptable__row" onClick={(e) => !(e.target as HTMLElement).closest('a, button') && goRow(r)}>
                                <TableCell>
                                  <span className="cx-ptable__cell">
                                    <Link to={`/pm/patients/${r.patient.id}`} className="cx-link">
                                      {r.patient.name}
                                    </Link>
                                    <Link to={{ pathname: `/pm/sick-notes/${r.id}`, search }} className="cx-ptable__sub cx-num cx-sn__ref">
                                      {r.ref}
                                    </Link>
                                  </span>
                                </TableCell>
                                <TableCell>
                                  <span className="cx-ptable__cell">{NOTE_TYPE[r.type]}</span>
                                </TableCell>
                                <TableCell>
                                  <span className="cx-ptable__cell cx-num">
                                    <span>{coverText(r.issued ?? r.requested)}</span>
                                    {changedDates(r) && <span className="cx-ptable__sub">Changed by doctor · asked for {coverText(r.requested)}</span>}
                                  </span>
                                </TableCell>
                                <TableCell>
                                  <span className="cx-ptable__cell cx-num">
                                    <span>{fmtDateTime(r.requestedAt)}</span>
                                    {h !== null && <span className="cx-ptable__sub">Waiting {waitingText(h)}</span>}
                                  </span>
                                </TableCell>
                                <TableCell>
                                  <span className="cx-ptable__cell cx-sn__badges">
                                    <StatusBadge tone={st.tone} label={st.label} />
                                    {slow && <span className="cx-sn__slow">Taking longer than usual</span>}
                                  </span>
                                </TableCell>
                                <TableCell className="cx-table__num">
                                  <span className="cx-ptable__cell is-num cx-num">
                                    <span>{formatMoney(r.payment.paidGbp)} paid</span>
                                    {r.payment.refundedGbp > 0 && <span className="cx-ptable__sub">{formatMoney(r.payment.refundedGbp)} refunded</span>}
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
            Sample data for design review. All names and figures are made up. The doctor aims to review within {target} hours. You see status and payment only: the patient’s answers and the note stay between the doctor and the patient.
          </span>
        </SampleDataNote>
      </footer>

      {id && state === 'ready' && open && <SickNoteDetail r={open} now={now} target={target} onClose={closeRow} toast={(text) => setToast({ text })} />}
      <Toast toast={toast} onDone={toastDone} />
    </div>
  );
}
