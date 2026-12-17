import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useOutletContext, useSearchParams } from 'react-router-dom';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { MoreMenu } from '@astryxdesign/core/MoreMenu';
import { Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow } from '@astryxdesign/core/Table';
import type { AppointmentsPage as AppointmentsData, CallNote, CommunicationsData, Enquiry, MessageRow, NotificationSettings, OrdersPage as OrdersData, PatientsPage as PatientsData, SickNotesData } from '../../../types/contract';
import { StatusBadge } from '../../../components/data/StatusBadge';
import { FilterBar, type FilterDef, type FilterValue } from '../../../components/patients/FilterBar';
import { SavedViews } from '../../../components/patients/Tabs';
import { SummaryTile, Toast, type ToastData } from '../../../components/patients/bits';
import { PageHeader } from '../../../components/shell/PageHeader';
import { PeriodControl, type PeriodValue } from '../../../components/shell/PeriodControl';
import { Icon } from '../../../components/ui/Icon';
import { SettingsLink, restoreSettingsReturn } from '../../../components/ui/SettingsLink';
import { EmptyView, ErrorView, SampleDataNote, Skeleton } from '../../../components/ui/States';
import { formatMoney, plural } from '../../../lib/format';
import { fmtDate, fmtDateTime, usePatientStore } from '../../../lib/patients';
import { PRESET_LABELS, formatRange, inSentence, presetRange } from '../../../lib/period';
import { applyChanges, inRange, useAppointmentChanges } from '../../../lib/appointments';
import { applyOrderChanges, useOrderChanges } from '../../../lib/orders';
import { CALL_KIND, CHANNEL_LABEL, ENQUIRY_STATUS, KIND_LABEL, MSG_STATUS, buildMessages, fixFor, useCommStore, type CommView } from '../../../lib/communications';
import { sampleBranches } from '../../../lib/sample';
import { useSetting } from '../../../lib/settings';
import { useMock } from '../../../lib/useMock';
import type { PmContext } from '../PmLayout';
import { EnquiryDetail, LogCall, MessageDetail } from './CommDialogs';
import '../patients.css';
import '../orders/orders.css';
import './communications.css';

const MESSAGE_SETTINGS = '/pm/settings?only=notifications,message-templates,services&for=communications';
const FILTER_KEYS = ['channel', 'kind', 'status', 'q'];

const VIEWS: { id: CommView; label: string; note: string; warn?: boolean }[] = [
  { id: 'messages', label: 'Messages', note: 'Every email and SMS sent to patients in the period, automatic and from your team, newest first. Campaigns are in Recall.' },
  { id: 'failed', label: 'Failed', note: 'Messages that didn’t reach the patient in the period, with why and what to do next.', warn: true },
  { id: 'calls', label: 'Calls and notes', note: 'Calls and notes logged by your team in the period. Log a call is the only way to add one; opening a record never does.' },
  { id: 'enquiries', label: 'Website enquiries', note: 'Messages from the contact form on your website, newest first. New ones show whatever the date.', warn: true },
];

/** Communications: what the branch said to patients and what they said back (communications-design.md). */
export function CommunicationsPage() {
  const { branchId } = useOutletContext<PmContext>();
  const { pathname, search } = useLocation();
  const [params, setParams] = useSearchParams();
  const [period, setPeriod] = useState<PeriodValue>({ period: presetRange('this-month'), compare: 'previous-period' });
  const comm = useMock<CommunicationsData>('communications', branchId);
  const appts = useMock<AppointmentsData>('appointments', branchId);
  const orders = useMock<OrdersData>('orders', branchId);
  const notes = useMock<SickNotesData>('sick-notes', branchId);
  const patients = useMock<PatientsData>('patients', branchId);
  const notify = useSetting<NotificationSettings>('notifications', branchId);
  const apChanges = useAppointmentChanges();
  const orChanges = useOrderChanges();
  const store = useCommStore();
  const pstore = usePatientStore();
  const [toast, setToast] = useState<ToastData | null>(null);
  const toastDone = useCallback(() => setToast(null), []);
  const [logging, setLogging] = useState(false);

  const sources = [comm, appts, orders, notes];
  const state = sources.some((s) => s.state === 'error') ? 'error' : sources.some((s) => s.state === 'loading') ? 'loading' : sources.some((s) => s.state === 'empty') ? 'empty' : 'ready';
  const retry = () => sources.forEach((s) => s.state === 'error' && s.retry());
  const loading = state === 'loading';
  const branch = sampleBranches.find((b) => b.id === branchId)?.name ?? 'This branch';
  const now = useMemo(() => new Date(comm.data?.now ?? '2026-12-03T11:20:00'), [comm.data]);
  const smsGbp = (notify.value?.smsPricePence ?? 4) / 100;
  const periodLabel = period.period.preset === 'custom' ? formatRange(period.period) : PRESET_LABELS[period.period.preset];

  const messages = useMemo<MessageRow[]>(
    () => (state === 'ready' ? buildMessages(applyChanges(appts.data!.appointments, apChanges), applyOrderChanges(orders.data!.orders, orChanges), notes.data!.requests, comm.data!.staff, now, smsGbp) : []),
    [state, appts.data, orders.data, notes.data, comm.data, apChanges, orChanges, now, smsGbp],
  );
  const nameOf = useCallback((id: string) => patients.data?.rows.find((r) => r.id === id)?.name ?? `Patient #${id}`, [patients.data]);
  const calls = useMemo<CallNote[]>(() => {
    if (state !== 'ready') return [];
    // Calls logged from a patient record count here too
    const fromRecords: CallNote[] = Object.entries(pstore.activity).flatMap(([pid, xs]) =>
      xs.filter((x) => x.kind === 'call' && !store.calls.some((c) => c.patient.id === pid && c.summary === x.detail)).map((x, i) => ({ id: `rec-${pid}-${i}`, at: x.date, patient: { id: pid, name: nameOf(pid) }, by: x.who, kind: 'call-out' as const, summary: x.detail, followUp: null })),
    );
    return [...store.calls, ...fromRecords, ...comm.data!.calls].sort((x, y) => (x.at < y.at ? 1 : -1));
  }, [state, comm.data, store.calls, pstore.activity, nameOf]);
  const enquiries = useMemo<Enquiry[]>(() => (state === 'ready' ? comm.data!.enquiries.map((e) => ({ ...e, status: store.enquiries[e.id] ?? e.status })) : []), [state, comm.data, store.enquiries]);

  const view = (VIEWS.find((v) => v.id === params.get('view'))?.id ?? 'messages') as CommView;
  const meta = VIEWS.find((v) => v.id === view)!;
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
    document.title = 'Communications · ConX admin';
  }, []);
  useEffect(() => {
    if (state === 'ready') restoreSettingsReturn(pathname + search);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  const inP = useCallback((iso: string) => inRange(iso, period.period), [period.period]);
  const filters: FilterDef[] =
    view === 'messages' || view === 'failed'
      ? [
          { id: 'channel', label: 'Channel', kind: 'multi', value: list('channel'), options: [{ value: 'email', label: 'Email' }, { value: 'sms', label: 'SMS' }] },
          { id: 'kind', label: 'Type', kind: 'multi', value: list('kind'), options: (Object.keys(KIND_LABEL) as (keyof typeof KIND_LABEL)[]).filter((k) => k !== 'moved').map((k) => ({ value: k, label: KIND_LABEL[k] })) },
          ...(view === 'messages' ? [{ id: 'status', label: 'Status', kind: 'multi' as const, value: list('status'), options: (Object.keys(MSG_STATUS) as (keyof typeof MSG_STATUS)[]).map((k) => ({ value: k, label: MSG_STATUS[k].label })) }] : []),
        ]
      : [];
  const onFilter = (fid: string, v: FilterValue) => update({ [fid]: Array.isArray(v) ? v.join(',') || null : v || null });
  const clear = () => update(Object.fromEntries(FILTER_KEYS.map((k) => [k, null])));
  const filtersOn = FILTER_KEYS.some((k) => params.get(k));

  const msgRows = useMemo(() => {
    const [ch, kinds, sts] = [list('channel'), list('kind'), list('status')];
    return messages.filter(
      (m) =>
        inP(m.sentAt) &&
        (view !== 'failed' || m.status === 'failed') &&
        (!q || (m.patient?.name.toLowerCase().includes(q) ?? false) || m.summary.toLowerCase().includes(q) || (m.about?.label.toLowerCase().includes(q) ?? false)) &&
        (!ch.length || ch.includes(m.channel)) &&
        (!kinds.length || kinds.includes(m.kind)) &&
        (!sts.length || sts.includes(m.status)),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messages, params, q, view, inP]);
  const callRows = calls.filter((c) => inP(c.at) && (!q || c.patient.name.toLowerCase().includes(q) || c.summary.toLowerCase().includes(q)));
  const enqRows = enquiries.filter((e) => (e.status === 'new' || inP(e.at)) && (!q || (e.name ?? '').toLowerCase().includes(q) || e.subject.toLowerCase().includes(q)));

  const sent = messages.filter((m) => inP(m.sentAt));
  const failed = sent.filter((m) => m.status === 'failed');
  const sms = sent.filter((m) => m.channel === 'sms');
  const waiting = enquiries.filter((e) => e.status === 'new');
  const counts: Record<CommView, number> = { messages: sent.length, failed: failed.length, calls: calls.filter((c) => inP(c.at)).length, enquiries: waiting.length };
  const allOff = notify.state === 'ready' && notify.value && notify.value.rows.every((r) => !r.email && !r.sms);

  const openMsg = messages.find((m) => m.id === params.get('m')) ?? null;
  const openEnq = enquiries.find((e) => e.id === params.get('e')) ?? null;
  const resultLabel = view === 'calls' ? plural(callRows.length, 'entry', 'entries') : view === 'enquiries' ? plural(enqRows.length, 'enquiry', 'enquiries') : plural(msgRows.length, 'message');

  return (
    <div className="cx-pt cx-cm">
      <PageHeader
        title="Communications"
        subtitle={`${branch} · Every message to patients, calls and notes, and enquiries from your website`}
        period={<PeriodControl value={period} onChange={setPeriod} presets={['this-week', 'last-30', 'this-month']} compareOptions={[]} />}
        actions={
          <>
            <Button label="Log a call" variant="secondary" icon={<Icon name="phone-call" size={14} />} onClick={() => setLogging(true)} />
            <MoreMenu
              label="More for communications"
              variant="secondary"
              items={[
                { label: 'Message settings', href: MESSAGE_SETTINGS, icon: <Icon name="settings" size={14} /> },
                { label: 'Campaigns in Recall', href: '/pm/recall', icon: <Icon name="megaphone" size={14} /> },
              ]}
            />
          </>
        }
      />

      {allOff && <Banner status="warning" title="Patients get no confirmations or reminders." endContent={<SettingsLink to="notifications">Notifications</SettingsLink>} />}

      {state === 'error' ? (
        <div className="cx-pt__card">
          <ErrorView what="Communications" onRetry={retry} />
        </div>
      ) : state === 'empty' ? (
        <div className="cx-pt__card">
          <EmptyView icon="comments" title={`No messages sent ${inSentence(periodLabel)}`} body="Confirmations, reminders and aftercare appear here as appointments are booked." action={<SettingsLink to="notifications">Notifications</SettingsLink>} />
        </div>
      ) : (
        <>
          <div className="cx-pt__tiles">
            <SummaryTile label={`Messages sent ${inSentence(periodLabel)}`} loading={loading} value={String(sent.length)} basis="Every email and SMS to a patient in the period, automatic and from your team." sub={<span className="cx-num">{sent.filter((m) => m.channel === 'email').length} email · {sms.length} SMS</span>} />
            <SummaryTile
              label="Failed"
              loading={loading}
              tone={failed.length ? 'critical' : 'neutral'}
              value={String(failed.length)}
              basis="Messages the provider couldn’t deliver: a wrong number, a bounced email or a patient who opted out."
              sub={
                <>
                  <span>Not delivered</span>
                  <button type="button" className="cx-link" onClick={() => update({ view: 'failed' })}>
                    Failed <Icon name="arrow-right" size={11} />
                  </button>
                </>
              }
            />
            <SummaryTile
              label="SMS spend"
              loading={loading}
              value={formatMoney(sms.length * smsGbp)}
              basis={`${sms.length} SMS at ${Math.round(smsGbp * 100)}p each, billed to your account. Email is free.`}
              sub={
                <SettingsLink to="plan-and-products" reason={`${Math.round(smsGbp * 100)}p a message`}>
                  Plan and products
                </SettingsLink>
              }
            />
            <SummaryTile
              label="Enquiries waiting"
              loading={loading}
              tone={waiting.length ? 'critical' : 'neutral'}
              value={String(waiting.length)}
              basis="Website enquiries not yet answered, whatever the date."
              sub={
                <>
                  <span>From your website</span>
                  <button type="button" className="cx-link" onClick={() => update({ view: 'enquiries' })}>
                    Enquiries <Icon name="arrow-right" size={11} />
                  </button>
                </>
              }
            />
          </div>

          <section className="cx-pt__card cx-pt__list" aria-label="Communications">
            <SavedViews label="Communications" controls="cx-cm-panel" current={view} onChange={(v) => update({ view: v === 'messages' ? null : v, channel: null, kind: null, status: null })} items={VIEWS.map((v) => ({ id: v.id, label: v.label, count: loading ? undefined : counts[v.id], warn: v.warn }))} />
            <FilterBar search={params.get('q') ?? ''} onSearch={(v) => update({ q: v || null })} searchLabel="Search communications" searchPlaceholder={view === 'enquiries' ? 'Search name or subject' : 'Search patient or message'} filters={filters} onChange={onFilter} onClear={clear} resultLabel={loading ? undefined : resultLabel} />
            <div id="cx-cm-panel" role="tabpanel" aria-label={meta.label} className="cx-pt__panel">
              <p className="cx-pt__viewnote">
                {meta.note} Period: {inSentence(periodLabel)}.
              </p>
              {loading ? (
                <LoadingRows />
              ) : view === 'calls' ? (
                <Calls rows={callRows} />
              ) : view === 'enquiries' ? (
                <Enquiries rows={enqRows} onOpen={(e) => update({ e: e.id })} />
              ) : msgRows.length === 0 ? (
                <EmptyView icon={filtersOn ? 'search' : 'comments'} title={filtersOn ? 'No messages match' : view === 'failed' ? 'Every message arrived' : `No messages sent ${inSentence(periodLabel)}`} body={filtersOn ? 'Try the patient’s name, or clear filters.' : view === 'failed' ? 'Nothing failed in the period.' : 'Try a longer period.'} action={filtersOn ? <Button label="Clear filters" variant="secondary" onClick={clear} /> : undefined} compact />
              ) : (
                <Messages rows={msgRows} failedView={view === 'failed'} resent={store.resent} onOpen={(m) => update({ m: m.id })} onResend={(m) => update({ m: m.id })} />
              )}
            </div>
          </section>
        </>
      )}

      <footer className="cx-pt__footer">
        <SampleDataNote>
          <span>Sample data for design review. All names and figures are made up. Automatic messages are worked out from the appointments, orders and sick notes they belong to. SMS is billed at {Math.round(smsGbp * 100)}p a message.</span>
        </SampleDataNote>
      </footer>

      {openMsg && <MessageDetail m={openMsg} resentAt={store.resent[openMsg.id] ?? null} now={now} onClose={() => update({ m: null })} toast={(text) => setToast({ text })} />}
      {openEnq && <EnquiryDetail e={openEnq} onClose={() => update({ e: null })} toast={(text) => setToast({ text })} />}
      <LogCall open={logging} patients={patients.data?.rows.filter((r) => !r.isTest) ?? []} now={now} onClose={() => setLogging(false)} toast={(text) => setToast({ text })} />
      <Toast toast={toast} onDone={toastDone} />
    </div>
  );
}

function LoadingRows() {
  return (
    <div className="cx-cm__loading">
      {Array.from({ length: 6 }, (_, i) => (
        <Skeleton key={i} width={`${90 - i * 6}%`} height={14} />
      ))}
    </div>
  );
}

function Messages({ rows, failedView, resent, onOpen, onResend }: { rows: MessageRow[]; failedView: boolean; resent: Record<string, string>; onOpen: (m: MessageRow) => void; onResend: (m: MessageRow) => void }) {
  return (
    <div className="cx-ptable__wrap">
      <Table aria-label={failedView ? 'Failed messages' : 'Messages'} hasHover verticalAlign="top" className="cx-cmtable">
        <TableHeader>
          <TableRow isHeaderRow>
            <TableHeaderCell scope="col">Sent</TableHeaderCell>
            <TableHeaderCell scope="col">Patient</TableHeaderCell>
            <TableHeaderCell scope="col">Channel</TableHeaderCell>
            <TableHeaderCell scope="col">Message</TableHeaderCell>
            <TableHeaderCell scope="col">About</TableHeaderCell>
            <TableHeaderCell scope="col">{failedView ? 'Why' : 'Status'}</TableHeaderCell>
            {failedView && <TableHeaderCell scope="col">Next step</TableHeaderCell>}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((m) => {
            const st = MSG_STATUS[m.status];
            const fix = fixFor(m);
            return (
              <TableRow key={m.id} className="cx-ptable__row" onClick={(e) => !(e.target as HTMLElement).closest('a, button') && onOpen(m)}>
                <TableCell>
                  <span className="cx-ptable__cell">
                    <button type="button" className="cx-ptable__name cx-num cx-cm__open" onClick={() => onOpen(m)}>
                      {fmtDateTime(m.sentAt)}
                    </button>
                  </span>
                </TableCell>
                <TableCell>
                  <span className="cx-ptable__cell">
                    {m.patient ? (
                      <Link to={`/pm/patients/${m.patient.id}`} className="cx-link">
                        {m.patient.name}
                      </Link>
                    ) : (
                      <span className="cx-ptable__none">—</span>
                    )}
                  </span>
                </TableCell>
                <TableCell>
                  <span className="cx-ptable__cell">{CHANNEL_LABEL[m.channel]}</span>
                </TableCell>
                <TableCell>
                  <span className="cx-ptable__cell">
                    <span className="cx-cm__kind">{KIND_LABEL[m.kind]}</span>
                    <span className="cx-ptable__sub cx-cm__line">{m.summary}</span>
                  </span>
                </TableCell>
                <TableCell>
                  <span className="cx-ptable__cell">
                    {m.about ? (
                      <Link to={m.about.kind === 'appointment' ? `/pm/appointments/${m.about.id}` : m.about.kind === 'order' ? `/pm/orders/${m.about.id}` : `/pm/sick-notes/${m.about.id}`} className="cx-link">
                        {m.about.label}
                      </Link>
                    ) : (
                      <span className="cx-ptable__sub">{m.sentBy ? `Sent by ${m.sentBy}` : '—'}</span>
                    )}
                  </span>
                </TableCell>
                <TableCell>
                  <span className="cx-ptable__cell">
                    {failedView ? <span>{m.failReason}</span> : <StatusBadge tone={st.tone} label={st.label} />}
                    {resent[m.id] && <span className="cx-ptable__sub">Sent again {fmtDateTime(resent[m.id])}</span>}
                  </span>
                </TableCell>
                {failedView && (
                  <TableCell>
                    <span className="cx-ptable__cell">
                      {fix === 'contact' && m.patient ? (
                        <Link to={`/pm/patients/${m.patient.id}?do=edit`} className="cx-link">
                          Fix contact details
                        </Link>
                      ) : (
                        <Button label={resent[m.id] ? 'Resend again' : 'Resend'} variant="secondary" size="sm" onClick={() => onResend(m)} />
                      )}
                    </span>
                  </TableCell>
                )}
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}

function Calls({ rows }: { rows: CallNote[] }) {
  if (rows.length === 0) return <EmptyView icon="phone-call" title="No calls or notes in this period" body="Use Log a call to record a call or a note against a patient." compact />;
  return (
    <div className="cx-ptable__wrap">
      <Table aria-label="Calls and notes" verticalAlign="top" className="cx-cmtable">
        <TableHeader>
          <TableRow isHeaderRow>
            <TableHeaderCell scope="col">Date</TableHeaderCell>
            <TableHeaderCell scope="col">Patient</TableHeaderCell>
            <TableHeaderCell scope="col">Who</TableHeaderCell>
            <TableHeaderCell scope="col">Type</TableHeaderCell>
            <TableHeaderCell scope="col">Summary</TableHeaderCell>
            <TableHeaderCell scope="col">Follow up</TableHeaderCell>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((c) => (
            <TableRow key={c.id}>
              <TableCell>
                <span className="cx-ptable__cell cx-num">{fmtDateTime(c.at)}</span>
              </TableCell>
              <TableCell>
                <span className="cx-ptable__cell">
                  <Link to={`/pm/patients/${c.patient.id}`} className="cx-link">
                    {c.patient.name}
                  </Link>
                </span>
              </TableCell>
              <TableCell>
                <span className="cx-ptable__cell">{c.by}</span>
              </TableCell>
              <TableCell>
                <span className="cx-ptable__cell">{CALL_KIND[c.kind]}</span>
              </TableCell>
              <TableCell>
                <span className="cx-ptable__cell cx-cm__summary">{c.summary}</span>
              </TableCell>
              <TableCell>
                <span className="cx-ptable__cell cx-num">{c.followUp ? fmtDate(c.followUp) : <span className="cx-ptable__none">—</span>}</span>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

function Enquiries({ rows, onOpen }: { rows: Enquiry[]; onOpen: (e: Enquiry) => void }) {
  if (rows.length === 0) return <EmptyView icon="envelope" title="No website enquiries" body="They’ll appear here when someone uses the contact form on your website." compact />;
  return (
    <div className="cx-ptable__wrap">
      <Table aria-label="Website enquiries" hasHover verticalAlign="top" className="cx-cmtable">
        <TableHeader>
          <TableRow isHeaderRow>
            <TableHeaderCell scope="col">Date</TableHeaderCell>
            <TableHeaderCell scope="col">Name</TableHeaderCell>
            <TableHeaderCell scope="col">Contact</TableHeaderCell>
            <TableHeaderCell scope="col">Subject</TableHeaderCell>
            <TableHeaderCell scope="col">Status</TableHeaderCell>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((e) => (
            <TableRow key={e.id} className="cx-ptable__row" onClick={(ev) => !(ev.target as HTMLElement).closest('a, button') && onOpen(e)}>
              <TableCell>
                <span className="cx-ptable__cell cx-num">{fmtDateTime(e.at)}</span>
              </TableCell>
              <TableCell>
                <span className="cx-ptable__cell">
                  {e.patientId ? (
                    <Link to={`/pm/patients/${e.patientId}`} className="cx-link">
                      {e.name}
                    </Link>
                  ) : (
                    <span>{e.name ?? 'No name given'}</span>
                  )}
                  {e.patientId && <span className="cx-ptable__sub">Matches a patient</span>}
                </span>
              </TableCell>
              <TableCell>
                <span className="cx-ptable__cell cx-num">{e.email ?? e.phone ?? '—'}</span>
              </TableCell>
              <TableCell>
                <span className="cx-ptable__cell">
                  <button type="button" className="cx-ptable__name cx-cm__open" onClick={() => onOpen(e)}>
                    {e.subject}
                  </button>
                </span>
              </TableCell>
              <TableCell>
                <span className="cx-ptable__cell">
                  <StatusBadge tone={ENQUIRY_STATUS[e.status].tone} label={ENQUIRY_STATUS[e.status].label} />
                </span>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
