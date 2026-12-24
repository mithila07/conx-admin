import { openInvite } from '../../../lib/inviteSheet';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useOutletContext, useParams, useSearchParams } from 'react-router-dom';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { MoreMenu } from '@astryxdesign/core/MoreMenu';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { Selector } from '@astryxdesign/core/Selector';
import { Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow } from '@astryxdesign/core/Table';
import type { Appointment, AppointmentsPage as AppointmentsData, NotificationSettings, OpeningHours, Period, RefundRules, RotaSetup, ServiceSetting, SettingsUser } from '../../../types/contract';
import { CalendarGrid, type Column } from '../../../components/appointments/CalendarGrid';
import { RotaGrid } from '../../../components/appointments/RotaGrid';
import { RoomsWeek } from '../../../components/appointments/RoomsWeek';
import { CLOSE_REASON, roomOn } from '../../../lib/rooms';
import { lastDate, rotaShifts } from '../../../lib/people';
import { PersonDayEditor, putPersonDay } from '../../../components/appointments/PersonDayEditor';
import { FundingBadge } from '../../../components/data/FundingBadge';
import { StatusBadge } from '../../../components/data/StatusBadge';
import { FilterBar, type FilterDef, type FilterValue } from '../../../components/patients/FilterBar';
import { SavedViews } from '../../../components/patients/Tabs';
import { SummaryTile, Toast, type ToastData } from '../../../components/patients/bits';
import { PageHeader } from '../../../components/shell/PageHeader';
import { PeriodControl, type PeriodValue } from '../../../components/shell/PeriodControl';
import { ExportCsv } from '../../../components/ui/ExportCsv';
import { Icon } from '../../../components/ui/Icon';
import { recallActive } from '../../../lib/addons';
import { SettingsLink, restoreSettingsReturn } from '../../../components/ui/SettingsLink';
import { EmptyView, ErrorView, SampleDataNote, Skeleton } from '../../../components/ui/States';
import { formatMoney, plural } from '../../../lib/format';
import { PRESET_LABELS, formatRange, inSentence, presetRange, previousLabel, recalledPeriod, rememberPeriod } from '../../../lib/period';
import { rememberSettingsReturn } from '../../../lib/settingsReturn';
import { shortestSlot } from '../../../lib/freeSlots';
import {
  KIND,
  STATUS,
  THROUGH,
  VIEWS,
  addDays,
  applyChanges,
  conxBookingUrl,
  fmtWeekday,
  fmtWhen,
  freeSlots,
  hoursOn,
  inRange,
  inView,
  isoDay,
  isoLocal,
  paymentText,
  previousRange,
  rotaOn,
  serviceSetting,
  sortForView,
  useAppointmentChanges,
  useRotaChanges,
  type ViewId,
} from '../../../lib/appointments';
import { sampleBranches } from '../../../lib/sample';
import { useSetting } from '../../../lib/settings';
import { useMock } from '../../../lib/useMock';
import { isClinical, roleNames } from '../../../lib/users';
import type { PmContext } from '../PmLayout';
import { AppointmentDetail, AppointmentSummary, actionsFor, refundableAppt, type AppointmentAction, type DetailCtx } from './AppointmentDetail';
import { AddShift, AddUnavailability, AssignAll, ChangeDates, CopyWeek } from './RotaDialogs';
import '../patients.css';
import '../orders/orders.css';
import './appointments.css';

const APPOINTMENT_SETTINGS = '/pm/settings?only=services,opening-hours,rota-setup,refund-rules,notifications,team-alerts,users-and-roles&for=appointments';
const FILTER_KEYS = ['q', 'service', 'clinician', 'type', 'status', 'pay', 'through'];
const MODE_LABEL = { clinician: 'Clinician led', pharmacy: 'Pharmacy led', rooms: 'Rooms' } as const;
type Tab = 'calendar' | 'list' | 'by-service' | 'rota';
type Dialog = null | 'assign-all' | 'add-shift' | 'copy-week' | 'add-away' | 'change-dates';

/** What an empty saved view says. */
const EMPTY: Record<ViewId, [string, string]> = {
  upcoming: ['No appointments to come', 'Your website and staff can book patients in, or book in ConX.'],
  today: ['No appointments today', 'Your website and staff can book patients in, or book in ConX.'],
  unassigned: ['Every booking has a clinician', 'New bookings without one appear here.'],
  rebook: ['No one to rebook', 'Patients who miss an appointment appear here until they’re booked again.'],
  'refund-due': ['No refunds owed', 'Refunds the rules owe appear here until they’re paid.'],
  unpaid: ['Nothing to pay in the pharmacy', 'Bookings with a balance to pay at the counter appear here.'],
  past: ['No past appointments in the period', 'Try a longer period.'],
  all: ['No appointments in the period', 'Your website and staff can book patients in, or book in ConX.'],
};

const PAY: Record<string, string> = { online: 'Paid online', deposit: 'Deposit', 'in-pharmacy': 'Pay in pharmacy', unpaid: 'Owes us', refunded: 'Refunded', nhs: 'NHS' };
function payKind(a: Appointment) {
  const p = a.payment;
  if (p.refundedGbp > 0 || p.refundDueGbp > 0) return 'refunded';
  if (p.method === 'nhs') return 'nhs';
  if (a.status === 'awaiting-payment') return 'unpaid';
  if (p.depositPaidGbp > 0 && p.balanceGbp > 0) return 'deposit';
  if (p.balanceGbp > 0 || p.method === 'in-pharmacy') return 'in-pharmacy';
  return 'online';
}

/** Below 1024 px the calendar shows one clinician, one day at a time. */
function useWide() {
  const q = '(min-width: 1024px)';
  const [wide, setWide] = useState(() => window.matchMedia(q).matches);
  useEffect(() => {
    const m = window.matchMedia(q);
    const on = () => setWide(m.matches);
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, []);
  return wide;
}

const mondayOf = (day: string) => {
  const d = new Date(`${day}T00:00:00`);
  return isoDay(addDays(d, -((d.getDay() + 6) % 7)));
};
const weekOf = (day: string) => Array.from({ length: 7 }, (_, i) => isoDay(addDays(new Date(`${mondayOf(day)}T00:00:00`), i)));

/** Appointments: the branch's diary (appointments-design.md). */
export function AppointmentsPage() {
  const { branchId } = useOutletContext<PmContext>();
  const { id } = useParams();
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const [params, setParams] = useSearchParams();
  const wide = useWide();
  const { state, data, retry } = useMock<AppointmentsData>('appointments', branchId);
  const oh = useSetting<OpeningHours>('opening-hours', branchId);
  const rota = useSetting<RotaSetup>('rota-setup', branchId);
  const services = useSetting<ServiceSetting[]>('services', branchId);
  const users = useSetting<SettingsUser[]>('users-and-roles', branchId);
  const rules = useSetting<RefundRules>('refund-rules', branchId);
  const notes = useSetting<NotificationSettings>('notifications', branchId);
  const changes = useAppointmentChanges();
  const added = useRotaChanges();
  const [toast, setToast] = useState<ToastData | null>(null);
  const toastDone = useCallback(() => setToast(null), []);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [shiftFor, setShiftFor] = useState<string | undefined>();

  const branch = sampleBranches.find((b) => b.id === branchId)?.name ?? 'This branch';
  const loading = state === 'loading';
  const now = useMemo(() => new Date(data?.now ?? '2026-12-03T11:20:00'), [data]);
  const today = isoDay(now);

  /* Everything that shapes the view lives in the URL, so Exit settings comes back to the same place */
  const set = (c: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(c)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    setParams(next, { replace: true });
  };
  const list = (k: string) => (params.get(k) ? params.get(k)!.split(',') : []);
  const tab = (['calendar', 'list', 'by-service', 'rota'].includes(params.get('view') ?? '') ? params.get('view') : 'calendar') as Tab;
  // No period in the address: the one chosen last on any page
  const kept = recalledPeriod(['today', 'this-week', 'this-month']);
  const preset = (params.get('p') ?? kept.preset) as Period['preset'];
  const period: Period =
    preset === 'custom' && params.get('from') && params.get('to')
      ? { preset, from: params.get('from')!, to: params.get('to')! }
      : preset === 'custom' && kept.preset === 'custom'
        ? kept
        : presetRange((['today', 'this-week', 'this-month'].includes(preset) ? preset : 'this-week') as 'today' | 'this-week' | 'this-month');
  const periodValue: PeriodValue = { period, compare: 'previous-period' };
  const onPeriod = (v: PeriodValue) => {
    rememberPeriod(v.period);
    set({ p: v.period.preset, from: v.period.preset === 'custom' ? v.period.from : null, to: v.period.preset === 'custom' ? v.period.to : null, date: null });
  };
  const periodLabel = period.preset === 'custom' ? formatRange(period) : PRESET_LABELS[period.preset];
  const prev = previousRange(period);
  const prevLabel = period.preset === 'custom' ? 'the period before' : previousLabel(period.preset);

  const calMode = !wide ? 'day' : ((params.get('cal') ?? (preset === 'today' ? 'day' : 'week')) as 'day' | 'week');
  const calDate = params.get('date') ?? (today >= period.from && today <= period.to ? today : period.from);
  const highlightFree = params.get('free') === '1';

  useEffect(() => {
    document.title = id ? 'Appointment · Appointments · ConX admin' : 'Appointments · ConX admin';
  }, [id]);
  useEffect(() => {
    if (state === 'ready') restoreSettingsReturn(pathname + search);
    // Only once the page has drawn
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  /* The data, with changes made on screen */
  const all = useMemo(() => (data && state === 'ready' ? applyChanges(data.appointments, changes) : []), [data, state, changes]);
  const handAdded = useMemo(() => [...(data?.shifts ?? []), ...added.shifts], [data, added.shifts]);
  // Usual rotas run up to a year ahead; changes for one day and shifts added by hand win over them
  const teamIds = (users.value ?? []).filter((u) => isClinical(u) && u.status === 'active' && !u.healthyaSupport).map((u) => u.id).join(',');
  const shifts = useMemo(
    () => rotaShifts(rota.value, oh.value, handAdded, teamIds ? teamIds.split(',') : [], isoDay(addDays(now, -60)), lastDate(isoDay(now))),
    [rota.value, oh.value, handAdded, teamIds, now],
  );
  const away = useMemo(() => [...(data?.unavailability ?? []), ...added.blocks], [data, added.blocks]);
  const offered = (services.value ?? []).filter((s) => s.offered);
  const svcOf = (sid: string) => services.value?.find((s) => s.id === sid);
  const team = (users.value ?? []).filter((u) => isClinical(u) && u.status === 'active' && !u.healthyaSupport);
  const people = team.map((u) => ({ id: u.id, name: u.name }));
  // Only people who have signed in and can work take bookings; an invite isn't enough
  const assignable = team.filter((u) => u.lastSignedIn).map((u) => ({ id: u.id, name: u.name }));
  const slot = shortestSlot(services.value);
  const mode = rota.value?.mode ?? 'pharmacy';

  /* Summary: from the same rows as the views */
  const sum = (xs: Appointment[], f: (a: Appointment) => number) => xs.reduce((n, a) => n + f(a), 0);
  const booked = (p: { from: string; to: string }) => all.filter((a) => a.status !== 'cancelled' && inRange(a.start, p));
  const dnas = (p: { from: string; to: string }) => all.filter((a) => a.status === 'did-not-attend' && inRange(a.start, p));
  const lost = (xs: Appointment[]) => sum(xs, (a) => a.payment.priceGbp - (a.payment.depositPaidGbp - a.payment.refundDueGbp - a.payment.refundedGbp));
  const refunded = (p: { from: string; to: string }) => sum(all.filter((a) => inRange(a.cancelledAt ?? a.start, p)), (a) => a.payment.refundedGbp);
  const bookedNow = booked(period);
  const avgPrice = bookedNow.length ? sum(bookedNow, (a) => a.payment.priceGbp) / bookedNow.length : 0;
  const free = useMemo(
    () => (state === 'ready' ? freeSlots(shifts, away, all, oh.value, period, now, slot) : []),
    // period is rebuilt each render from the URL; its dates are what matter
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state, shifts, away, all, oh.value, period.from, period.to, now, slot],
  );
  const refundDue = all.filter((a) => a.payment.refundDueGbp > 0);

  /* List */
  const view = (VIEWS.find((v) => v.id === params.get('v'))?.id ?? 'upcoming') as ViewId;
  const meta = VIEWS.find((v) => v.id === view)!;
  const inScope = (a: Appointment, v: ViewId) => inView(a, v, now, today) && (VIEWS.find((x) => x.id === v)!.allTime || v === 'today' || inRange(a.start, period));
  const q = (params.get('q') ?? '').trim().toLowerCase();
  const filtered = useMemo(() => {
    const [svc, cl, ty, st, pay, th] = ['service', 'clinician', 'type', 'status', 'pay', 'through'].map(list);
    return all.filter(
      (a) =>
        (!q || a.patient.name.toLowerCase().includes(q) || a.ref.toLowerCase().includes(q) || a.patient.id.includes(q) || (a.clinician?.name.toLowerCase().includes(q) ?? false)) &&
        (!svc.length || svc.includes(a.service.id)) &&
        (!cl.length || cl.includes(a.clinician?.id ?? 'none')) &&
        (!ty.length || ty.includes(a.type)) &&
        (!st.length || st.includes(a.status)) &&
        (!pay.length || pay.includes(payKind(a))) &&
        (!th.length || th.includes(a.bookedThrough)),
    );
    // list() reads params
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [all, params, q]);
  const rows = useMemo(
    () => sortForView(filtered.filter((a) => inScope(a, view)), view),
    // inScope reads the period and now
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [filtered, view, period.from, period.to, now],
  );
  const count = (v: ViewId) => all.filter((a) => inScope(a, v)).length;
  const filtersOn = FILTER_KEYS.some((k) => params.get(k));
  const clear = () => set(Object.fromEntries(FILTER_KEYS.map((k) => [k, null])));
  const filters: FilterDef[] = [
    { id: 'service', label: 'Service', kind: 'multi', searchable: true, value: list('service'), options: offered.map((s) => ({ value: s.id, label: s.name })) },
    { id: 'clinician', label: 'Clinician', kind: 'multi', value: list('clinician'), options: [...people.map((p) => ({ value: p.id, label: p.name })), { value: 'none', label: 'Not assigned' }] },
    { id: 'type', label: 'Type', kind: 'multi', value: list('type'), options: Object.entries(KIND).map(([value, k]) => ({ value, label: k.label })) },
    { id: 'status', label: 'Status', kind: 'multi', value: list('status'), options: Object.entries(STATUS).map(([value, s]) => ({ value, label: s.label })) },
    { id: 'pay', label: 'Payment', kind: 'multi', value: list('pay'), options: Object.entries(PAY).map(([value, label]) => ({ value, label })) },
    { id: 'through', label: 'Booked by', kind: 'multi', value: list('through'), options: Object.entries(THROUGH).map(([value, label]) => ({ value, label })) },
  ];
  const onFilter = (fid: string, v: FilterValue) => set({ [fid]: Array.isArray(v) ? v.join(',') || null : v || null });

  /* Detail */
  const open = all.find((a) => a.id === id) ?? null;
  const action = (params.get('do') as AppointmentAction | null) ?? null;
  const hrefFor = (a: Appointment, act?: AppointmentAction) => ({ pathname: `/pm/appointments/${a.id}`, search: setParam(search, 'do', act ?? null) });
  const goAppt = (a: Appointment, act?: AppointmentAction) => navigate(hrefFor(a, act));
  const closeAppt = () => navigate({ pathname: '/pm/appointments', search: setParam(search, 'do', null) });
  const toastIt = (text: string) => setToast({ text });
  const ctx: DetailCtx = { now, services: services.value ?? [], team: assignable, rules: rules.value, notes: notes.value, shifts, away, rows: all, toast: toastIt };

  /* Calendar columns: by clinician, or by room when the rota mode is Rooms */
  const calDays = calMode === 'day' ? [calDate] : weekOf(calDate);
  const columns: Column[] = useMemo(() => {
    const live = all.filter((a) => a.status !== 'cancelled' && calDays.includes(a.start.slice(0, 10)));
    const base: Column[] =
      mode === 'rooms'
        ? (rota.value?.rooms ?? []).filter((r) => r.inUse).map((r) => ({ id: r.id, name: r.name, kind: 'room' as const }))
        : people.filter((p) => shifts.some((s) => s.personId === p.id && calDays.includes(s.date)) || live.some((a) => a.clinician?.id === p.id)).map((p) => ({ id: p.id, name: p.name, kind: 'person' as const }));
    const unassigned = live.some((a) => (mode === 'rooms' ? !a.room : !a.clinician));
    return [...base, ...(unassigned ? [{ id: 'unassigned', name: mode === 'rooms' ? 'No room yet' : 'Unassigned', kind: 'unassigned' as const }] : [])];
    // calDays is rebuilt from calDate and calMode
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [all, calDate, calMode, mode, rota.value, people.length, shifts]);
  const who = params.get('who') ?? columns[0]?.id ?? '';
  const shownColumns = wide ? columns : columns.filter((c) => c.id === who);
  const moveCal = (n: number) => set({ date: isoDay(addDays(new Date(`${calDate}T00:00:00`), calMode === 'day' ? n : n * 7)) });

  // The calendar has the two filters that say what it shows; the rest belong to the list
  const calRows = all.filter((a) => (!list('service').length || list('service').includes(a.service.id)) && (!list('type').length || list('type').includes(a.type)));
  const addShiftFor = (pid?: string) => {
    setShiftFor(pid);
    setDialog('add-shift');
  };

  /* Rota */
  const rotaWeek = weekOf(calDate);
  /* Rooms mode: each room's hours stand in for shifts, and its closures for time away, so the calendar shades them */
  const roomDaysShown = [...new Set([...calDays, ...rotaWeek])];
  const inUseRooms = (rota.value?.rooms ?? []).filter((r) => r.inUse);
  const roomShifts = inUseRooms.flatMap((r) => roomDaysShown.flatMap((d) => roomOn(r, d, rota.value, oh.value).times.map((t) => ({ personId: r.id, date: d, start: t.start, end: t.end }))));
  const roomAway = inUseRooms.flatMap((r) =>
    roomDaysShown.flatMap((d) => roomOn(r, d, rota.value, oh.value).parts.map((x, i) => ({ id: `${r.id}-${d}-${i}`, personId: r.id, start: `${d}T${x.start}:00`, end: `${d}T${x.end}:00`, reason: 'other' as const, note: null, label: CLOSE_REASON[x.reason] }))),
  );
  const weekChanges = (rota.value?.changes ?? []).filter((ch) => ch.to >= rotaWeek[0] && ch.from <= rotaWeek[6]);
  const lastWeek = rotaWeek.map((d) => isoDay(addDays(new Date(`${d}T00:00:00`), -7)));
  const onShiftThisWeek = shifts.filter((s) => rotaWeek.includes(s.date)).length;
  const trainedAny = (uid: string) => offered.some((s) => s.readiness.trainedUserIds.includes(uid));

  /* States that stop booking */
  const settingsReady = services.state === 'ready' && oh.state === 'ready';
  const noServices = settingsReady && offered.length === 0;
  const noHours = oh.state === 'ready' && (!oh.value || oh.value.week.every((d) => !d.open));
  const noRota = state === 'ready' && onShiftThisWeek === 0;

  const tabs: { id: Tab; label: string; icon: string }[] = [
    { id: 'calendar', label: 'Calendar', icon: 'calendar' },
    { id: 'list', label: 'List', icon: 'list' },
    { id: 'by-service', label: 'By service', icon: 'table-list' },
    { id: 'rota', label: 'Rota', icon: 'users' },
  ];

  return (
    <div className="cx-pt cx-ap">
      <PageHeader
        title="Appointments"
        subtitle={`${branch} · Who is booked, what was paid, and which slots are still free`}
        period={<PeriodControl value={periodValue} onChange={onPeriod} presets={['today', 'this-week', 'this-month']} compareOptions={['previous-period']} />}
        actions={
          <>
            <a className="cx-ap__book" href={conxBookingUrl({})} target="_blank" rel="noreferrer">
              Book in ConX <Icon name="arrow-up-right-from-square" size={12} />
            </a>
            <MoreMenu label="More for appointments" variant="secondary" items={[{ label: 'Appointment settings', href: APPOINTMENT_SETTINGS, icon: <Icon name="settings" size={14} /> }]} />
          </>
        }
      />

      {noServices && <Banner status="warning" title="This branch offers no services yet, so patients can't book." endContent={<SettingsLink to="services">Services</SettingsLink>} />}
      {noHours && <Banner status="warning" title="Opening hours aren't set." endContent={<SettingsLink to="opening-hours">Opening hours</SettingsLink>} />}
      {noRota && !noServices && (
        <Banner
          status="warning"
          title={`No one is on the rota for the week of ${formatRange({ from: rotaWeek[0], to: rotaWeek[6] })}.`}
          endContent={<Button label="Add shifts" variant="secondary" size="sm" onClick={() => set({ view: 'rota' })} />}
        />
      )}

      {state === 'error' ? (
        <div className="cx-pt__card">
          <ErrorView what="Appointments" onRetry={retry} />
        </div>
      ) : (
        <>
          <div className="cx-pt__tiles">
            <SummaryTile
              label={`Booked ${inSentence(periodLabel)}`}
              loading={loading}
              value={
                <>
                  {bookedNow.length} <span className="cx-ap__tilemoney">· {formatMoney(sum(bookedNow, (a) => a.payment.priceGbp))}</span>
                </>
              }
              basis="Appointments in the period that weren't cancelled, at the price of each booking's service. NHS services count at the NHS fee."
              sub={
                <>
                  <span className="cx-num">
                    {booked(prev).length} · {formatMoney(sum(booked(prev), (a) => a.payment.priceGbp))} {prevLabel}
                  </span>
                  <button type="button" className="cx-link" onClick={() => set({ view: 'list', v: null })}>
                    Upcoming <Icon name="arrow-right" size={11} />
                  </button>
                </>
              }
            />
            <SummaryTile
              label="Available appointments"
              loading={loading}
              value={
                <>
                  {free.length} <span className="cx-ap__tilemoney">· {formatMoney(free.length * avgPrice)}</span>
                </>
              }
              basis={`Slots of ${slot} minutes (your shortest consultation) inside opening hours and someone's shift, from now to ${formatRange({ from: period.to, to: period.to })}, less bookings and time off. £ if each were filled at the period's average price, ${formatMoney(avgPrice)}.`}
              sub={
                <>
                  <span>From now to the end of the period</span>
                  <button type="button" className="cx-link" onClick={() => set({ view: 'calendar', free: '1' })}>
                    Show on calendar <Icon name="arrow-right" size={11} />
                  </button>
                  {free.length > 0 && (
                    <Link to="/pm/recall" className="cx-link">
                      Fill them with Recall <Icon name="arrow-right" size={11} />
                    </Link>
                  )}
                </>
              }
            />
            <SummaryTile
              label={`No-shows ${inSentence(periodLabel)}`}
              loading={loading}
              tone={dnas(period).length ? 'critical' : 'neutral'}
              value={
                <>
                  {dnas(period).length} <span className="cx-ap__tilemoney">· {formatMoney(lost(dnas(period)))} lost</span>
                </>
              }
              basis="Each missed appointment's price, less any deposit kept under the refund rules."
              sub={
                <>
                  <span className="cx-num">
                    {dnas(prev).length} · {formatMoney(lost(dnas(prev)))} {prevLabel}
                  </span>
                  <button type="button" className="cx-link" onClick={() => set({ view: 'list', v: 'rebook' })}>
                    Rebook <Icon name="arrow-right" size={11} />
                  </button>
                </>
              }
            />
            <SummaryTile
              label={`Refunded ${inSentence(periodLabel)}`}
              loading={loading}
              value={formatMoney(refunded(period))}
              basis="Refunds for cancellations and missed appointments, by the refund rules. Online payments only."
              sub={
                <>
                  <span className="cx-num">
                    {formatMoney(refunded(prev))} {prevLabel} · {formatMoney(sum(refundDue, (a) => a.payment.refundDueGbp))} still owed
                  </span>
                  <span className="cx-ap__tilelinks">
                    <button type="button" className="cx-link" onClick={() => set({ view: 'list', v: 'refund-due' })}>
                      Refund due <Icon name="arrow-right" size={11} />
                    </button>
                    <SettingsLink to="refund-rules">Refund rules</SettingsLink>
                  </span>
                </>
              }
            />
          </div>

          <section className="cx-pt__card cx-ap__card" aria-label="Appointments">
            <div className="cx-ap__bar">
              <SegmentedControl label="View" value={tab} onChange={(v) => set({ view: v === 'calendar' ? null : v, do: null })}>
                {tabs.map((t) => (
                  <SegmentedControlItem key={t.id} value={t.id} label={t.label} icon={<Icon name={t.icon} size={12} />} />
                ))}
              </SegmentedControl>
            </div>

            {tab === 'calendar' && (
              <div className="cx-ap__panel">
                <div className="cx-ap__toolbar">
                  <div className="cx-ap__nav">
                    <Button label="Today" variant="secondary" size="sm" onClick={() => set({ date: today })} />
                    <Button label={calMode === 'day' ? 'Previous day' : 'Previous week'} isIconOnly icon={<Icon name="angle-left" size={12} />} variant="ghost" size="sm" onClick={() => moveCal(-1)} />
                    <Button label={calMode === 'day' ? 'Next day' : 'Next week'} isIconOnly icon={<Icon name="angle-right" size={12} />} variant="ghost" size="sm" onClick={() => moveCal(1)} />
                    <h2 className="cx-ap__range cx-num">{calMode === 'day' ? fmtWeekday(new Date(`${calDate}T00:00:00`)) + ' ' + calDate.slice(0, 4) : formatRange({ from: calDays[0], to: calDays[6] })}</h2>
                  </div>
                  <div className="cx-ap__nav">
                    {wide ? (
                      <SegmentedControl label="Calendar range" size="sm" value={calMode} onChange={(v) => set({ cal: v })}>
                        <SegmentedControlItem value="day" label="Day" />
                        <SegmentedControlItem value="week" label="Week" />
                      </SegmentedControl>
                    ) : (
                      <Selector label="Clinician" isLabelHidden value={who} onChange={(v: string) => set({ who: v })} options={columns.map((c) => ({ value: c.id, label: c.name }))} width="14rem" />
                    )}
                    <Button label={highlightFree ? 'Hide available appointments' : 'Show available appointments'} variant="secondary" size="sm" onClick={() => set({ free: highlightFree ? null : '1' })} />
                    <Button label="Add unavailability" variant="secondary" size="sm" icon={<Icon name="calendar-xmark" size={12} />} onClick={() => setDialog('add-away')} />
                    <Button
                      label="Opening hours and rota"
                      variant="secondary"
                      size="sm"
                      icon={<Icon name="settings" size={12} />}
                      onClick={() => {
                        rememberSettingsReturn(pathname + search);
                        navigate('/pm/settings/opening-hours');
                      }}
                    />
                  </div>
                </div>
                <FilterBar
                  filters={filters.filter((f) => f.id === 'service' || f.id === 'type')}
                  onChange={onFilter}
                  onClear={() => set({ service: null, type: null })}
                  extra={
                    <SettingsLink to="services">
                      Change which services offer video <Icon name="arrow-right" size={11} />
                    </SettingsLink>
                  }
                />
                <p className="cx-ap__caption">
                  <span>
                    Showing {mode === 'rooms' ? 'rooms' : 'clinicians'} · slots of {slot} minutes, your shortest consultation
                  </span>
                  <span className="cx-ap__legend" aria-label="Key">
                    <span className="cx-ap__key is-closed" /> Closed
                    <span className="cx-ap__key is-norota" /> No one on the rota
                    <span className="cx-ap__key is-away" /> Away
                    <span className="cx-ap__key is-due">£</span> To pay
                  </span>
                </p>
                {loading ? (
                  <Skeleton height={480} />
                ) : columns.length === 0 && calMode === 'day' ? (
                  <EmptyView icon="calendar" title="No one is on the rota this day" body="Add a shift in the Rota to open slots for booking." action={<Button label="Open the rota" variant="secondary" onClick={() => set({ view: 'rota' })} />} compact />
                ) : (
                  <CalendarGrid
                    mode={calMode}
                    days={calDays}
                    columns={calMode === 'day' ? shownColumns : columns}
                    oh={oh.value}
                    shifts={mode === 'rooms' ? roomShifts : shifts}
                    away={mode === 'rooms' ? roomAway : away}
                    rows={calRows}
                    free={free}
                    slot={slot}
                    now={now}
                    highlightFree={highlightFree}
                    hrefFor={(a) => hrefFor(a)}
                    summary={(a) => <AppointmentSummary a={a} href={hrefFor(a)} />}
                    onPerson={addShiftFor}
                    onRota={() => set({ view: 'rota' })}
                    onDay={(d) => set({ cal: 'day', date: d })}
                  />
                )}
                {!loading && calMode === 'week' && <p className="cx-ap__note">Choose a day to see each clinician side by side and book available appointments.</p>}
              </div>
            )}

            {tab === 'list' && (
              <div className="cx-ap__panel">
                <SavedViews label="Saved views" controls="cx-ap-panel" current={view} onChange={(v) => set({ v: v === 'upcoming' ? null : v })} items={VIEWS.map((v) => ({ id: v.id, label: v.label, count: loading ? undefined : count(v.id), warn: v.warn }))} />
                <FilterBar
                  search={params.get('q') ?? ''}
                  onSearch={(v) => set({ q: v || null })}
                  searchLabel="Search appointments"
                  searchPlaceholder="Search patient, booking ref or clinician"
                  filters={filters}
                  onChange={onFilter}
                  onClear={clear}
                  resultLabel={loading ? undefined : plural(rows.length, 'appointment')}
                />
                <div id="cx-ap-panel" role="tabpanel" aria-label={meta.label} className="cx-pt__panel">
                  <div className="cx-ap__viewhead">
                    <p className="cx-pt__viewnote">
                      {meta.note}
                      {!meta.allTime && view !== 'today' && ` Period: ${inSentence(periodLabel)}.`}
                    </p>
                    {view === 'unassigned' && count('unassigned') > 0 && <Button label={`Assign ${count('unassigned')}`} variant="primary" size="sm" onClick={() => setDialog('assign-all')} />}
                    {view === 'refund-due' && <SettingsLink to="refund-rules" reason="Why these amounts">Refund rules</SettingsLink>}
                    {view === 'rebook' && count('rebook') > 0 &&
                      (recallActive() ? (
                        <Button label={`Send rebook invites to ${count('rebook')}`} variant="primary" size="sm" icon={<Icon name="paper-plane" size={13} />} onClick={() => openInvite({ source: 'rebook', count: count('rebook') })} />
                      ) : (
                        <Link to="/pm/recall" className="cx-link">
                          Recall can invite them to rebook <Icon name="arrow-right" size={11} />
                        </Link>
                      ))}
                    {!loading && rows.length > 0 && (
                      <ExportCsv
                        list="Appointments"
                        head={['Date', 'Time', 'Minutes', 'Booking', 'Patient', 'Service', 'Type', 'Clinician', 'Status', 'Payment', 'Price (GBP)']}
                        rows={() => rows.map((a) => [a.start.slice(0, 10), a.start.slice(11, 16), a.lengthMins, a.ref, a.patient.name, a.service.name, KIND[a.type].label, a.clinician?.name ?? '', STATUS[a.status].label, paymentText(a).text, a.payment.priceGbp.toFixed(2)])}
                      />
                    )}
                  </div>
                  {view === 'refund-due' && rules.state === 'ready' && (!rules.value || rules.value.bands.length === 0) && <Banner status="warning" title="No refund rules set. Patients get nothing back." endContent={<SettingsLink to="refund-rules">Refund rules</SettingsLink>} />}
                  {!loading && rows.length === 0 ? (
                    <EmptyView
                      icon={filtersOn ? 'search' : 'calendar'}
                      title={filtersOn ? 'No appointments match' : EMPTY[view][0]}
                      body={filtersOn ? 'Try the booking ref, or clear filters.' : EMPTY[view][1]}
                      action={filtersOn ? <Button label="Clear filters" variant="secondary" onClick={clear} /> : undefined}
                      compact
                    />
                  ) : (
                    <div className="cx-ptable__wrap" aria-busy={loading}>
                      <Table aria-label={`Appointments: ${meta.label}`} hasHover verticalAlign="top" className="cx-atable">
                        <TableHeader>
                          <TableRow isHeaderRow>
                            <TableHeaderCell scope="col">When</TableHeaderCell>
                            <TableHeaderCell scope="col">Patient</TableHeaderCell>
                            <TableHeaderCell scope="col">Service</TableHeaderCell>
                            <TableHeaderCell scope="col">Clinician</TableHeaderCell>
                            <TableHeaderCell scope="col">Status</TableHeaderCell>
                            <TableHeaderCell scope="col">Payment</TableHeaderCell>
                            <TableHeaderCell scope="col">
                              <span className="cx-visually-hidden">More actions</span>
                            </TableHeaderCell>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {loading
                            ? Array.from({ length: 8 }, (_, i) => (
                                <TableRow key={i}>
                                  {[110, 120, 130, 100, 80, 120, 24].map((w, j) => (
                                    <TableCell key={j}>
                                      <span className="cx-ptable__cell">
                                        <Skeleton width={w} height={12} />
                                        {j < 3 && <Skeleton width={w * 0.6} height={10} />}
                                      </span>
                                    </TableCell>
                                  ))}
                                </TableRow>
                              ))
                            : rows.map((a) => <ListRow key={a.id} a={a} now={now} go={goAppt} href={hrefFor(a)} />)}
                        </TableBody>
                      </Table>
                    </div>
                  )}
                </div>
              </div>
            )}

            {tab === 'by-service' && (
              <div className="cx-ap__panel">
                <p className="cx-pt__viewnote">Every service you offer, {inSentence(periodLabel)}. Each count opens the list filtered to it. £ value is the price of every booking that wasn't cancelled.</p>
                {loading ? (
                  <Skeleton height={320} />
                ) : (
                  <ByService all={all} offered={offered} period={period} periodLabel={periodLabel} now={now} open={(c) => set({ view: 'list', v: c.v, service: c.service, status: c.status ?? null, q: null, clinician: null, type: null, pay: null, through: null })} />
                )}
              </div>
            )}

            {tab === 'rota' && (
              <div className="cx-ap__panel">
                <div className="cx-ap__toolbar">
                  <div className="cx-ap__nav">
                    <Button label="This week" variant="secondary" size="sm" onClick={() => set({ date: today })} />
                    <Button label="Previous week" isIconOnly icon={<Icon name="angle-left" size={12} />} variant="ghost" size="sm" onClick={() => set({ date: isoDay(addDays(new Date(`${calDate}T00:00:00`), -7)) })} />
                    <Button label="Next week" isIconOnly icon={<Icon name="angle-right" size={12} />} variant="ghost" size="sm" onClick={() => set({ date: isoDay(addDays(new Date(`${calDate}T00:00:00`), 7)) })} />
                    <h2 className="cx-ap__range cx-num">{formatRange({ from: rotaWeek[0], to: rotaWeek[6] })}</h2>
                  </div>
                  <div className="cx-ap__nav">
                    {mode === 'pharmacy' && <Button label="Change for some dates" variant="secondary" size="sm" icon={<Icon name="calendar-pen" size={12} />} onClick={() => setDialog('change-dates')} />}
                    {mode !== 'rooms' && (
                      <>
                        <Button label="Copy last week" variant="secondary" size="sm" icon={<Icon name="copy-alt" size={12} />} onClick={() => setDialog('copy-week')} />
                        <Button label="Add time away" variant="secondary" size="sm" icon={<Icon name="calendar-xmark" size={12} />} onClick={() => setDialog('add-away')} />
                        <Button label="Add shift" variant="primary" size="sm" icon={<Icon name="time-add" size={12} />} onClick={() => addShiftFor()} />
                      </>
                    )}
                  </div>
                </div>
                <p className="cx-ap__caption">
                  <span>Scheduling mode: {MODE_LABEL[mode]}</span>
                  <SettingsLink to="rota-setup">Rota setup</SettingsLink>
                </p>
                {weekChanges.length > 0 && (
                  <ul className="cx-ap__changes" aria-label="Changes for particular dates this week">
                    {weekChanges.map((ch) => (
                      <li key={ch.id}>
                        <Icon name="calendar-pen" size={14} />
                        <span>
                          <strong>{ch.note || 'Changed dates'}</strong> <span className="cx-num">{formatRange({ from: ch.from, to: ch.to })}</span>
                          {': '}
                          {[ch.times?.length ? `working ${ch.times.map((t) => `${t.start} to ${t.end}`).join(' and ')}` : null, mode === 'pharmacy' && ch.perDay != null ? `${ch.perDay} ${ch.perDay === 1 ? 'clinician' : 'clinicians'} a day` : null].filter(Boolean).join(', ')}
                        </span>
                        <Button
                          label="Remove"
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            rota.commit((x) => ({ ...x, changes: (x.changes ?? []).filter((y) => y.id !== ch.id) }), `Removed the change for ${formatRange({ from: ch.from, to: ch.to })}`);
                            toastIt('Change removed. These dates use the usual shift again');
                          }}
                        />
                      </li>
                    ))}
                  </ul>
                )}
                {loading || users.state === 'loading' ? (
                  <Skeleton height={280} />
                ) : mode === 'rooms' && rota.value ? (
                  <RoomsWeek rota={rota.value} oh={oh.value} rows={all} days={rotaWeek} today={today} services={services.value} commit={(fn, what) => rota.commit(fn, what)} toast={toastIt} />
                ) : (
                  <RotaGrid
                    rows={team.map((u) => ({
                      id: u.id,
                      name: u.name,
                      role: roleNames(u),
                      badge: !trainedAny(u.id) ? (
                        <TrainingBadge label="Not trained for any service you offer" />
                      ) : u.ilm === null ? (
                        <TrainingBadge label={!u.lastSignedIn ? 'Not signed in yet · training not started' : 'Training not started'} />
                      ) : undefined,
                    }))}
                    days={rotaWeek}
                    shifts={shifts}
                    away={away}
                    oh={oh.value}
                    need={
                      mode === 'pharmacy'
                        ? (d) => {
                            const r = rotaOn(d, rota.value, oh.value);
                            const on = new Set(shifts.filter((x) => x.date === d).map((x) => x.personId)).size;
                            return r.perDay == null ? null : { need: r.perDay, on, changed: !!r.countChanged || r.weekChanged };
                          }
                        : undefined
                    }
                    onPerson={addShiftFor}
                    booked={(pid, d) => all.filter((a) => a.clinician?.id === pid && a.start.startsWith(d) && a.status !== 'cancelled').length}
                    edit={
                      rota.value
                        ? {
                            locked: (d) => d < today || !hoursOn(d, oh.value).open,
                            changed: (pid, d) => !!rota.value?.personDays?.[d]?.[pid],
                            label: (name, d) => `${name}, ${fmtWeekday(new Date(`${d}T00:00:00`))}`,
                            render: (pid, d, close) => (
                              <PersonDayEditor
                                pid={pid}
                                name={team.find((u) => u.id === pid)?.name ?? ''}
                                day={d}
                                rota={rota.value!}
                                oh={oh.value}
                                added={handAdded}
                                rows={all}
                                now={isoLocal(now)}
                                onCancel={close}
                                onSave={(change, done) => {
                                  rota.commit((x) => putPersonDay(x, d, pid, change), done);
                                  close();
                                  toastIt(done);
                                }}
                              />
                            ),
                          }
                        : undefined
                    }
                  />
                )}
              </div>
            )}
          </section>
        </>
      )}

      <footer className="cx-pt__footer">
        <SampleDataNote>
          <span>Sample data for design review. All names and figures are made up. Available appointments are worked out from the rota, opening hours and bookings. Refunds are for online payments only.</span>
        </SampleDataNote>
      </footer>

      {id && state === 'ready' && services.state === 'ready' && (open ? <AppointmentDetail appt={open} action={action} onAction={(x) => goAppt(open, x ?? undefined)} onClose={closeAppt} ctx={ctx} /> : <Missing onClose={closeAppt} />)}
      {dialog === 'assign-all' && <AssignAll todo={all.filter((a) => inView(a, 'unassigned', now, today))} people={assignable} trainedFor={(sid) => svcOf(sid)?.readiness.trainedUserIds ?? []} shifts={shifts} away={away} rows={all} now={now} onClose={() => setDialog(null)} />}
      {dialog === 'add-shift' && <AddShift people={people} who={shiftFor} days={rotaWeek} oh={oh.value} rota={rota.value} shifts={shifts} onClose={() => setDialog(null)} toast={toastIt} />}
      {dialog === 'change-dates' && rota.value && (
        <ChangeDates
          rota={rota.value}
          oh={oh.value}
          first={rotaWeek[0]}
          today={today}
          onClose={() => setDialog(null)}
          onSave={(ch, line) => {
            rota.commit((x) => ({ ...x, changes: [...(x.changes ?? []), ch] }), `Changed ${line}`);
            toastIt(`Changed ${line}`);
          }}
        />
      )}
      {dialog === 'copy-week' && <CopyWeek from={lastWeek} to={rotaWeek} shifts={shifts} oh={oh.value} onClose={() => setDialog(null)} toast={toastIt} />}
      {dialog === 'add-away' && <AddUnavailability people={people} days={tab === 'calendar' ? calDays : rotaWeek} first={calDate} oh={oh.value} onClose={() => setDialog(null)} toast={toastIt} />}
      <Toast toast={toast} onDone={toastDone} />
    </div>
  );
}

function TrainingBadge({ label }: { label: string }) {
  return (
    <span className="cx-ap__train">
      <StatusBadge tone="warning" label={label} />
      <SettingsLink to="users-and-roles">Users and roles</SettingsLink>
    </span>
  );
}

function ListRow({ a, now, go, href }: { a: Appointment; now: Date; go: (a: Appointment, act?: AppointmentAction) => void; href: { pathname: string; search: string } }) {
  const pay = paymentText(a);
  const can = actionsFor(a, now);
  return (
    <TableRow
      className="cx-ptable__row"
      onClick={(e) => {
        if (!(e.target as HTMLElement).closest('a, button, [role="menu"]')) go(a);
      }}
    >
      <TableCell>
        <span className="cx-ptable__cell">
          <Link to={href} className="cx-ptable__name cx-num">
            {fmtWhen(a.start)}
          </Link>
          <span className="cx-ptable__sub cx-num">
            {a.lengthMins} min · {a.ref}
          </span>
        </span>
      </TableCell>
      <TableCell>
        <span className="cx-ptable__cell">
          <Link to={`/pm/patients/${a.patient.id}`} className="cx-link">
            {a.patient.name}
          </Link>
          {a.recallCampaign ? (
            <Link to={`/pm/recall/invites/${a.recallCampaign.id}`} className="cx-ptable__sub cx-ap__recall">
              Recall · {a.recallCampaign.name}
            </Link>
          ) : (
            <span className="cx-ptable__sub">{THROUGH[a.bookedThrough]}</span>
          )}
        </span>
      </TableCell>
      <TableCell>
        <span className="cx-ptable__cell">
          <span className="cx-ap__svc">
            <span>{a.service.name}</span>
            <FundingBadge funding={a.service.funding} />
          </span>
          <span className="cx-ptable__sub cx-ap__kind">
            <Icon name={KIND[a.type].icon} size={11} /> {KIND[a.type].label}
          </span>
        </span>
      </TableCell>
      <TableCell>
        <span className="cx-ptable__cell">{a.clinician ? a.clinician.name : <span className="cx-ap__none">Not assigned</span>}</span>
      </TableCell>
      <TableCell>
        <span className="cx-ptable__cell cx-or__badges">
          <StatusBadge tone={STATUS[a.status].tone} label={STATUS[a.status].label} />
          {a.tags.includes('follow-up') && <StatusBadge tone="neutral" label="Follow-up" />}
          {a.tags.includes('in-review') && <StatusBadge tone="neutral" label="In review" />}
        </span>
      </TableCell>
      <TableCell>
        <span className={`cx-ptable__cell cx-num ${pay.tone !== 'plain' ? 'cx-or__due' : ''}`}>{pay.text}</span>
      </TableCell>
      <TableCell>
        <span className="cx-ptable__cell cx-ptable__menu">
          <MoreMenu
            label={`More actions for ${a.patient.name}, ${fmtWhen(a.start)}`}
            variant="ghost"
            size="sm"
            items={[
              { label: 'Open appointment', onClick: () => go(a) },
              ...(can.assign ? [{ label: 'Assign clinician', onClick: () => go(a, 'assign') }] : []),
              ...(can.takePayment ? [{ label: 'Take payment', onClick: () => go(a, 'take-payment') }] : []),
              ...(can.resend ? [{ label: 'Resend confirmation or reminder', onClick: () => go(a, 'resend') }] : []),
              ...(can.refund && refundableAppt(a) > 0 ? [{ label: 'Refund', onClick: () => go(a, 'refund') }] : []),
              ...(can.dna ? [{ label: 'Mark as a no-show', onClick: () => go(a, 'dna') }] : []),
              ...(can.cancel ? [{ label: 'Cancel appointment', variant: 'destructive' as const, onClick: () => go(a, 'cancel') }] : []),
            ]}
          />
        </span>
      </TableCell>
    </TableRow>
  );
}

function ByService({ all, offered, period, now, open }: { all: Appointment[]; offered: ServiceSetting[]; period: Period; periodLabel: string; now: Date; open: (c: { v: ViewId; service: string; status?: string }) => void }) {
  const inP = all.filter((a) => inRange(a.start, period));
  const ids = [...new Set([...offered.map((s) => s.id), ...inP.map((a) => a.service.id)])];
  const rows = ids
    .map((sid) => {
      const xs = inP.filter((a) => a.service.id === sid);
      const name = offered.find((s) => s.id === sid)?.name ?? xs[0]?.service.name ?? sid;
      const funding = offered.find((s) => s.id === sid)?.funding ?? xs[0]?.service.funding ?? 'private';
      return {
        sid,
        name,
        funding,
        offered: offered.some((s) => s.id === sid),
        total: xs.length,
        unassigned: xs.filter((a) => inView(a, 'unassigned', now, '')).length,
        completed: xs.filter((a) => a.status === 'completed').length,
        cancelled: xs.filter((a) => a.status === 'cancelled').length,
        dna: xs.filter((a) => a.status === 'did-not-attend').length,
        value: xs.filter((a) => a.status !== 'cancelled').reduce((n, a) => n + a.payment.priceGbp, 0),
      };
    })
    .sort((x, y) => y.value - x.value);
  const total = (k: 'total' | 'unassigned' | 'completed' | 'cancelled' | 'dna' | 'value') => rows.reduce((n, r) => n + r[k], 0);
  const Count = ({ n, label, onClick }: { n: number; label: string; onClick: () => void }) =>
    n === 0 ? (
      <span className="cx-ap__zero cx-num">0</span>
    ) : (
      <button type="button" className="cx-link cx-num cx-ap__count" onClick={onClick} aria-label={label}>
        {n}
      </button>
    );
  return (
    <div className="cx-ptable__wrap">
      <div className="cx-ap__tablemenu">
        <ExportCsv
          list="Appointments by service"
          head={['Service', 'Total', 'Unassigned', 'Completed', 'Cancelled', 'No-show', 'Value (GBP)']}
          rows={() => rows.map((r) => [r.name, r.total, r.unassigned, r.completed, r.cancelled, r.dna, r.value.toFixed(2)])}
        />
      </div>
      <Table aria-label="Appointments by service" verticalAlign="top" className="cx-btable">
        <TableHeader>
          <TableRow isHeaderRow>
            <TableHeaderCell scope="col">Service</TableHeaderCell>
            {['Total', 'Unassigned', 'Completed', 'Cancelled', 'No-show', '£ value'].map((h) => (
              <TableHeaderCell key={h} scope="col" className="cx-table__num">
                {h}
              </TableHeaderCell>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((r) => (
            <TableRow key={r.sid}>
              <TableCell>
                <span className="cx-ptable__cell">
                  <span className="cx-ap__svc">
                    <SettingsLink to={serviceSetting(r.sid)}>{r.name}</SettingsLink>
                    <FundingBadge funding={r.funding} />
                  </span>
                  {!r.offered && <span className="cx-ptable__sub">No longer offered</span>}
                  {r.offered && r.total === 0 && <span className="cx-ptable__sub">No bookings {inSentence(PRESET_LABELS[period.preset] ?? '')}</span>}
                </span>
              </TableCell>
              <TableCell className="cx-table__num">
                <Count n={r.total} label={`${r.total} ${r.name} appointments`} onClick={() => open({ v: 'all', service: r.sid })} />
              </TableCell>
              <TableCell className="cx-table__num">
                <Count n={r.unassigned} label={`${r.unassigned} unassigned`} onClick={() => open({ v: 'unassigned', service: r.sid })} />
              </TableCell>
              <TableCell className="cx-table__num">
                <Count n={r.completed} label={`${r.completed} completed`} onClick={() => open({ v: 'all', service: r.sid, status: 'completed' })} />
              </TableCell>
              <TableCell className="cx-table__num">
                <Count n={r.cancelled} label={`${r.cancelled} cancelled`} onClick={() => open({ v: 'all', service: r.sid, status: 'cancelled' })} />
              </TableCell>
              <TableCell className="cx-table__num">
                <Count n={r.dna} label={`${r.dna} no-shows`} onClick={() => open({ v: 'all', service: r.sid, status: 'did-not-attend' })} />
              </TableCell>
              <TableCell className="cx-table__num">
                <span className="cx-num">{formatMoney(r.value)}</span>
              </TableCell>
            </TableRow>
          ))}
          <TableRow className="cx-btable__total">
            <TableCell>
              <strong>All services</strong>
            </TableCell>
            {(['total', 'unassigned', 'completed', 'cancelled', 'dna'] as const).map((k) => (
              <TableCell key={k} className="cx-table__num">
                <strong className="cx-num">{total(k)}</strong>
              </TableCell>
            ))}
            <TableCell className="cx-table__num">
              <strong className="cx-num">{formatMoney(total('value'))}</strong>
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>
    </div>
  );
}

function Missing({ onClose }: { onClose: () => void }) {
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

