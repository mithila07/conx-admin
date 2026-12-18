import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { Pagination } from '@astryxdesign/core/Pagination';
import { Selector } from '@astryxdesign/core/Selector';
import { Switch } from '@astryxdesign/core/Switch';
import { Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow } from '@astryxdesign/core/Table';
import { Tooltip } from '@astryxdesign/core/Tooltip';
import { FilterBar, type FilterDef, type FilterValue } from '../../../components/patients/FilterBar';
import { SavedViews } from '../../../components/patients/Tabs';
import { BulkBar } from '../../../components/settings/BulkBar';
import { Icon } from '../../../components/ui/Icon';
import { EmptyView } from '../../../components/ui/States';
import { KINDS, changedNames, gaps, isReady, upcomingFor } from '../../../lib/services';
import { useMock } from '../../../lib/useMock';
import { money, useSetting } from '../../../lib/settings';
import { fmtDateTime } from '../../../lib/patients';
import type { Appointment, AppointmentsPage as AppointmentsData, RotaSetup, ServiceSetting, SickNoteSettings } from '../../../types/contract';
import { Dialog, Frame, type PageProps } from './frame';
import { ServiceDetail } from './ServiceDetail';
import { SickNoteSettingsPage } from './SickNoteSettings';
import { sickNotesActive } from '../../../lib/addons';
import { UpcomingBookings } from './UpcomingBookings';

type Bulk =
  | { kind: 'offer' | 'stop' | 'online-on' | 'online-off'; ids: string[] }
  | { kind: 'messages' | 'booking'; ids: string[]; from: string };

const NO_FILTERS = { category: [] as string[], funding: [] as string[], types: [] as string[], online: '', ready: '' };
const PAGE_SIZE = 25;
const NOW = '2026-12-03T11:20:00';


/** Services: the list of everything the branch could offer, or one service's own page. */
export function ServicesPage(props: PageProps) {
  const { sub } = useParams();
  if (sub === 'sick-notes') return <SickNoteSettingsPage {...props} />;
  return sub ? <ServiceDetail {...props} serviceId={sub} /> : <ServiceList {...props} />;
}

function ServiceList({ def, branchId }: PageProps) {
  const s = useSetting<ServiceSetting[]>(def.id, branchId);
  const rota = useSetting<RotaSetup>('rota-setup', branchId);
  const rooms = rota.value?.mode === 'rooms';
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [f, setF] = useState(NO_FILTERS);
  // ?show=off opens on Not offered (the Appointments service filter links here)
  const [params] = useSearchParams();
  const [view, setView] = useState(() => (['on', 'off', 'not-ready'].includes(params.get('show') ?? '') ? params.get('show')! : params.get('show') === 'all' ? 'all' : 'on'));
  const [picked, setPicked] = useState<string[]>([]);
  const [bulk, setBulk] = useState<Bulk | null>(null);
  const [off, setOff] = useState<ServiceSetting | null>(null);
  const [free, setFree] = useState<ServiceSetting | null>(null);
  const [page, setPage] = useState(1);
  const appts = useMock<AppointmentsData>('appointments', branchId);
  const notes = useSetting<SickNoteSettings>('sick-notes', branchId);
  const [addOnRequested, setAddOnRequested] = useState(false);
  const upcoming = (id: string) => upcomingFor(appts.data?.appointments, id, appts.data?.now ?? NOW);
  // A new search, filter or view starts again at page 1
  useEffect(() => setPage(1), [q, f, view]);

  const all = useMemo(() => s.value ?? [], [s.value]);
  const cats = useMemo(() => [...new Set(all.map((x) => x.category))], [all]);
  const open = (id: string) => navigate(`/pm/settings/services/${id}`);
  const patch = (ids: string[], fn: (x: ServiceSetting) => ServiceSetting) => s.set((xs) => xs.map((x) => (ids.includes(x.id) ? fn(x) : x)));
  const turn = (id: string, offered: boolean) => patch([id], (x) => ({ ...x, offered }));

  const filters: FilterDef[] = [
    { id: 'category', label: 'Category', kind: 'multi', options: cats.map((c) => ({ value: c, label: c })), value: f.category },
    { id: 'funding', label: 'Funding', kind: 'multi', options: [{ value: 'nhs', label: 'NHS' }, { value: 'private', label: 'Private' }], value: f.funding },
    { id: 'types', label: 'Appointment type', kind: 'multi', options: KINDS.map((k) => ({ value: k.kind, label: k.label })), value: f.types },
    { id: 'online', label: 'Online booking', kind: 'single', options: [{ value: 'on', label: 'On' }, { value: 'off', label: 'Off' }], value: f.online },
    { id: 'ready', label: 'Can be booked', kind: 'single', options: [{ value: 'ready', label: 'Ready' }, { value: 'not-ready', label: 'Can’t be booked yet' }], value: f.ready },
  ];

  return (
    <Frame def={def} s={s} saveWhat={() => changedNames(s.saved, s.value)}>
      {(list, { empty, readOnly }) => {
        const xs = empty ? [] : list;
        const inView = (x: ServiceSetting, v: string) => (v === 'on' ? x.offered : v === 'off' ? !x.offered : v === 'not-ready' ? !isReady(x, rooms) : true);
        const found = xs.filter(
          (x) =>
            x.name.toLowerCase().includes(q.trim().toLowerCase()) &&
            (!f.category.length || f.category.includes(x.category)) &&
            (!f.funding.length || f.funding.includes(x.funding)) &&
            (!f.types.length || x.types.some((t) => f.types.includes(t.kind))) &&
            (!f.online || (f.online === 'on') === x.booking.online) &&
            (!f.ready || (f.ready === 'ready') === isReady(x, rooms)),
        );
        const rows = found.filter((x) => inView(x, view));
        const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
        const current = Math.min(page, pages);
        const pageRows = rows.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
        const shown = pageRows.map((x) => x.id);
        // Sick notes is a Healthya add-on: it sits in the list, but has its own page and no bulk actions
        const addOnActive = sickNotesActive();
        const addOnOffered = addOnActive && !!notes.value?.offered;
        const showAddOn =
          current === 1 &&
          'sick notes'.includes(q.trim().toLowerCase()) &&
          (!f.category.length || f.category.includes('Healthya add-ons')) &&
          (!f.funding.length || f.funding.includes('private')) &&
          !f.types.length &&
          (!f.online || f.online === 'on') &&
          f.ready !== 'not-ready' &&
          (view === 'all' || (view === 'on' && addOnOffered) || (view === 'off' && !addOnOffered));
        const lowest = notes.value ? Math.min(...notes.value.types.filter((t) => t.on).map((t) => t.priceGbp)) : null;
        const tickedHere = shown.filter((id) => picked.includes(id));
        const chosen = xs.filter((x) => picked.includes(x.id));
        const byId = (ids: string[]) => xs.filter((x) => ids.includes(x.id));

        return (
          <>
            <div className="cx-set__card is-flush">
              <SavedViews
                label="Show services"
                controls="cx-svc-panel"
                current={view}
                onChange={setView}
                items={[
                  { id: 'all', label: 'All', count: found.length },
                  { id: 'on', label: 'Offered', count: found.filter((x) => inView(x, 'on')).length },
                  { id: 'off', label: 'Not offered', count: found.filter((x) => inView(x, 'off')).length },
                  { id: 'not-ready', label: 'Can’t be booked yet', count: found.filter((x) => inView(x, 'not-ready')).length },
                ]}
              />
              <FilterBar
                search={q}
                onSearch={setQ}
                searchLabel="Search services"
                searchPlaceholder="Search services by name"
                filters={filters}
                onChange={(id: string, v: FilterValue) => setF((x) => ({ ...x, [id]: v }))}
                onClear={() => setF(NO_FILTERS)}
                resultLabel={rows.length === xs.length ? `${xs.length} services` : `${rows.length} of ${xs.length} services`}
              />


              <div id="cx-svc-panel" role="tabpanel" aria-label="Services">
              {rows.length === 0 ? (
                <EmptyView
                  compact
                  icon={xs.length ? 'search' : 'stethoscope'}
                  title={xs.length ? 'No services match' : 'No services yet'}
                  body={xs.length ? 'Try a different name, or clear the filters and view.' : 'Healthya adds the services you can offer when your account is set up.'}
                  action={
                    xs.length ? (
                      <Button
                        label="Clear search and filters"
                        variant="secondary"
                        onClick={() => {
                          setQ('');
                          setF(NO_FILTERS);
                          setView('all');
                        }}
                      />
                    ) : undefined
                  }
                />
              ) : (
                <div className="cx-svc__tablewrap">
              <BulkBar
                count={chosen.length}
                noun={['service', 'services']}
                onClear={() => setPicked([])}
                actions={[
                  { label: 'Special offer', onClick: () => setBulk({ kind: 'offer', ids: picked }) },
                  { label: 'Stop offering', onClick: () => setBulk({ kind: 'stop', ids: picked }) },
                ]}
                more={[
                  { label: 'Turn online booking on', onClick: () => setBulk({ kind: 'online-on', ids: picked }) },
                  { label: 'Turn online booking off', onClick: () => setBulk({ kind: 'online-off', ids: picked }) },
                  { label: 'Apply message settings from…', onClick: () => setBulk({ kind: 'messages', ids: picked, from: '' }) },
                  { label: 'Apply booking rules from…', onClick: () => setBulk({ kind: 'booking', ids: picked, from: '' }) },
                ]}
              />
                <Table verticalAlign="middle" className="cx-svc">
                  <TableHeader>
                    <TableRow isHeaderRow>
                      <TableHeaderCell scope="col" className="cx-svc__tick">
                        <CheckboxInput
                          label="Tick every service shown"
                          isLabelHidden
                          isDisabled={readOnly}
                          value={tickedHere.length === 0 ? false : tickedHere.length === shown.length ? true : 'indeterminate'}
                          onChange={(on) => setPicked((p) => (on ? [...new Set([...p, ...shown])] : p.filter((id) => !shown.includes(id))))}
                        />
                      </TableHeaderCell>
                      <TableHeaderCell scope="col">Service</TableHeaderCell>
                      <TableHeaderCell scope="col">Funding</TableHeaderCell>
                      <TableHeaderCell scope="col">Types</TableHeaderCell>
                      <TableHeaderCell scope="col" className="cx-table__num">Price</TableHeaderCell>
                      <TableHeaderCell scope="col">Online booking</TableHeaderCell>
                      <TableHeaderCell scope="col">Ready</TableHeaderCell>
                      <TableHeaderCell scope="col">Offered</TableHeaderCell>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {showAddOn && (
                      <TableRow
                        className="cx-svc__row is-addon"
                        onClick={(e: React.MouseEvent) => {
                          if (!addOnActive || (e.target as HTMLElement).closest('a, button')) return;
                          navigate('/pm/settings/services/sick-notes');
                        }}
                      >
                        <TableCell className="cx-svc__tick">
                          <span className="cx-visually-hidden">Add-ons can't be ticked</span>
                        </TableCell>
                        <TableCell>
                          {addOnActive ? (
                            <Link to="/pm/settings/services/sick-notes" className="cx-link cx-set__strong">
                              Sick notes
                            </Link>
                          ) : (
                            <span className="cx-set__strong">Sick notes</span>
                          )}
                          <span className="cx-set__sub">
                            <Badge variant="info" label="Add-on" /> Reviewed by Healthya doctors
                          </span>
                        </TableCell>
                        <TableCell>
                          <Badge variant="neutral" label="Private" />
                        </TableCell>
                        <TableCell>
                          <span className="cx-set__muted">Online request</span>
                        </TableCell>
                        <TableCell className="cx-table__num">
                          <span className="cx-num">{lowest !== null && Number.isFinite(lowest) ? `From ${money(lowest)}` : <span className="cx-set__muted">Set by type</span>}</span>
                        </TableCell>
                        <TableCell>{addOnActive && notes.value?.website.show ? 'On' : <span className="cx-set__muted">Off</span>}</TableCell>
                        <TableCell>{addOnActive ? <Badge variant="success" label="Ready" icon={<Icon name="check" size={12} />} /> : <span className="cx-set__muted">Not added</span>}</TableCell>
                        <TableCell className="cx-svc__offered">
                          {addOnActive ? (
                            <span className={addOnOffered ? '' : 'cx-set__muted'}>{addOnOffered ? 'Offered' : 'Not offered'}</span>
                          ) : addOnRequested ? (
                            <span className="cx-set__muted">Requested</span>
                          ) : (
                            <Button label="Request" variant="secondary" size="sm" onClick={() => setAddOnRequested(true)} />
                          )}
                        </TableCell>
                      </TableRow>
                    )}
                    {pageRows.map((x) => {
                      const g = gaps(x, rooms);
                      const ticked = picked.includes(x.id);
                      return (
                        <TableRow
                          key={x.id}
                          className={`cx-svc__row ${ticked ? 'is-ticked' : ''}`}
                          onClick={(e: React.MouseEvent) => {
                            // The whole row opens the service, except its own controls
                            if ((e.target as HTMLElement).closest('a, button, input, label, [role="switch"], .cx-svc__tick, .cx-svc__offered')) return;
                            open(x.id);
                          }}
                        >
                          <TableCell className="cx-svc__tick">
                            <CheckboxInput label={`Tick ${x.name}`} isLabelHidden isDisabled={readOnly} value={ticked} onChange={(on) => setPicked((p) => (on ? [...p, x.id] : p.filter((id) => id !== x.id)))} />
                          </TableCell>
                          <TableCell>
                            <Link to={`/pm/settings/services/${x.id}`} className="cx-link cx-set__strong">
                              {x.name}
                            </Link>
                            <span className="cx-set__sub">{x.category}</span>
                          </TableCell>
                          <TableCell>
                            <Badge variant="neutral" label={x.funding === 'nhs' ? 'NHS' : 'Private'} />
                          </TableCell>
                          <TableCell>
                            <span className="cx-svc__types">
                              {KINDS.filter((k) => x.types.some((t) => t.kind === k.kind)).map((k) => (
                                <Tooltip key={k.kind} content={k.label}>
                                  <span className="cx-svc__type">
                                    <Icon name={k.icon} size={14} />
                                    <span className="cx-visually-hidden">{k.label}</span>
                                  </span>
                                </Tooltip>
                              ))}
                            </span>
                          </TableCell>
                          <TableCell className="cx-table__num">
                            <span className="cx-num">
                              {x.funding === 'nhs' && x.price.nhsFeeGbp !== null ? (
                                <span className="cx-set__muted">NHS fee {money(x.price.nhsFeeGbp)}</span>
                              ) : x.price.privatePriceGbp === null ? (
                                <span className="cx-svc__notset">
                                  <Icon name="triangle-warning" size={12} /> Not set
                                </span>
                              ) : (
                                money(x.price.privatePriceGbp)
                              )}
                            </span>
                          </TableCell>
                          <TableCell>
                            {x.offered && x.booking.online && g.length > 0 ? (
                              <span className="cx-svc__notset" title={`New bookings are paused until this is fixed: ${g[0].short}`}>
                                <Icon name="pause" size={12} /> Paused: {g[0].short}
                              </span>
                            ) : x.booking.online ? (
                              'On'
                            ) : (
                              <span className="cx-set__muted">Off</span>
                            )}
                          </TableCell>
                          <TableCell>
                            {g.length === 0 ? (
                              <Badge variant="success" label="Ready" icon={<Icon name="check" size={12} />} />
                            ) : (
                              <Badge variant="warning" label={g.length > 1 ? `${g[0].short} +${g.length - 1}` : g[0].short} icon={<Icon name="triangle-warning" size={12} />} />
                            )}
                          </TableCell>
                          <TableCell className="cx-svc__offered">
                            <Switch
                              label={`Offer ${x.name}`}
                              isLabelHidden
                              value={x.offered}
                              isDisabled={readOnly || (g.length > 0 && !x.offered)}
                              disabledMessage={g.length ? `Can’t be booked yet. ${g.map((c) => c.fix).join(' ')}` : undefined}
                              onChange={(on) => {
                                if (!on && upcoming(x.id).length > 0) setOff(x);
                                else if (on && x.price.privatePriceGbp === 0) setFree(x);
                                else turn(x.id, on);
                              }}
                            />
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
                {pages > 1 && (
                  <div className="cx-svc__pages">
                    <span className="cx-set__muted cx-num">
                      {(current - 1) * PAGE_SIZE + 1} to {Math.min(current * PAGE_SIZE, rows.length)} of {rows.length}
                    </span>
                    <Pagination label="Pages of services" page={current} totalItems={rows.length} pageSize={PAGE_SIZE} onChange={setPage} />
                  </div>
                )}
                </div>
              )}

              </div>
            </div>

            {bulk && (
              <BulkConfirm
                bulk={bulk}
                services={byId(bulk.ids)}
                all={xs}
                upcoming={upcoming}
                rooms={rooms}
                onSource={(from) => setBulk({ ...bulk, from } as Bulk)}
                onClose={() => setBulk(null)}
                onApply={(ids, fn) => {
                  patch(ids, fn);
                  setBulk(null);
                  setPicked([]);
                }}
              />
            )}

            <Dialog
              open={off !== null}
              onClose={() => setOff(null)}
              heading={`Stop offering ${off?.name ?? ''}?`}
              footer={
                <>
                  <Button label="Keep offering it" variant="secondary" onClick={() => setOff(null)} />
                  <Button
                    label="Stop offering"
                    variant="destructive"
                    onClick={() => {
                      if (off) turn(off.id, false);
                      setOff(null);
                    }}
                  />
                </>
              }
            >
              {off && <StopText bookings={upcoming(off.id)} />}
              {off && <UpcomingBookings serviceId={off.id} bookings={upcoming(off.id)} />}
            </Dialog>

            <FreeDialog service={free} onClose={() => setFree(null)} onConfirm={(id) => turn(id, true)} />
          </>
        );
      }}
    </Frame>
  );
}

/** What stopping a service does to the bookings already made. */
export function StopText({ bookings }: { bookings: Appointment[] }) {
  const n = bookings.length;
  return (
    <p className="cx-set__dialogtext">
      Patients won't be able to book it. {n === 0 ? 'No one is booked in the next 14 days.' : <><span className="cx-num">{n}</span> {n === 1 ? 'booking' : 'bookings'} in the next 14 days stay in your calendar, so you can keep or cancel each one:</>} Nothing changes until you save.
    </p>
  );
}

/** Asked before a private service is offered at £0. */
export function FreeDialog({ service, onClose, onConfirm }: { service: ServiceSetting | null; onClose: () => void; onConfirm: (id: string) => void }) {
  return (
    <Dialog
      open={service !== null}
      onClose={onClose}
      heading={`Offer ${service?.name ?? ''} for free?`}
      size="small"
      footer={
        <>
          <Button label="Not yet" variant="secondary" onClick={onClose} />
          <Button
            label="Offer it for free"
            variant="primary"
            onClick={() => {
              if (service) onConfirm(service.id);
              onClose();
            }}
          />
        </>
      }
    >
      <p className="cx-set__dialogtext">Its price is £0.00, so patients won't pay anything. If that's a mistake, set a price on the service first.</p>
    </Dialog>
  );
}

const TITLES: Record<Bulk['kind'], (n: number) => string> = {
  offer: (n) => `Offer ${n} ${n === 1 ? 'service' : 'services'}?`,
  stop: (n) => `Stop offering ${n} ${n === 1 ? 'service' : 'services'}?`,
  'online-on': (n) => `Turn online booking on for ${n} ${n === 1 ? 'service' : 'services'}?`,
  'online-off': (n) => `Turn online booking off for ${n} ${n === 1 ? 'service' : 'services'}?`,
  messages: (n) => `Apply message settings to ${n} ${n === 1 ? 'service' : 'services'}?`,
  booking: (n) => `Apply booking rules to ${n} ${n === 1 ? 'service' : 'services'}?`,
};

/** One confirm for every bulk action: what will change, with the count and the bookings affected. */
function BulkConfirm({
  bulk,
  services,
  all,
  upcoming,
  rooms,
  onSource,
  onClose,
  onApply,
}: {
  bulk: Bulk;
  services: ServiceSetting[];
  all: ServiceSetting[];
  upcoming: (id: string) => Appointment[];
  rooms: boolean;
  onSource: (id: string) => void;
  onClose: () => void;
  onApply: (ids: string[], fn: (x: ServiceSetting) => ServiceSetting) => void;
}) {
  const n = services.length;
  const notReady = services.filter((x) => !x.offered && !isReady(x, rooms));
  const booked = services.filter((x) => x.offered && upcoming(x.id).length > 0);
  const source = 'from' in bulk ? all.find((x) => x.id === bulk.from) : undefined;
  const ids = services.map((x) => x.id);

  let body: React.ReactNode = null;
  let action = 'Apply';
  let run: (() => void) | null = null;
  switch (bulk.kind) {
    case 'offer': {
      const go = services.filter((x) => !x.offered && isReady(x, rooms));
      const already = services.filter((x) => x.offered).length;
      action = `Offer ${go.length}`;
      body = (
        <>
          {go.length > 0 && <p className="cx-set__dialogtext">Patients can book {go.length === 1 ? 'it' : 'them'} as soon as you save.</p>}
          {already > 0 && (
            <p className="cx-set__dialogtext">
              <strong className="cx-num">{already}</strong> {already === 1 ? 'is' : 'are'} offered already.
            </p>
          )}
          {notReady.length > 0 && (
            <p className="cx-set__dialogtext">
              <strong className="cx-num">{notReady.length}</strong> {notReady.length === 1 ? "isn't" : "aren't"} ready and {notReady.length === 1 ? 'stays' : 'stay'} off: {notReady.map((x) => x.name).join(', ')}.
            </p>
          )}
        </>
      );
      run = go.length ? () => onApply(go.map((x) => x.id), (x) => ({ ...x, offered: true })) : null;
      break;
    }
    case 'stop':
      action = 'Stop offering';
      body = (
        <>
          <p className="cx-set__dialogtext">Patients won't be able to book {n === 1 ? 'it' : 'them'}. Booked appointments stay in your calendar.</p>
          {booked.length > 0 && (
            <>
              <p className="cx-set__dialogtext">
                <strong className="cx-num">{booked.length}</strong> {booked.length === 1 ? 'has' : 'have'} bookings in the next 14 days:
              </p>
              <ul className="cx-set__list">
                {booked.map((x) => {
                  const b = upcoming(x.id);
                  return (
                    <li key={x.id} className="cx-num">
                      {x.name}: {b.length} {b.length === 1 ? 'booking' : 'bookings'}, the first {fmtDateTime(b[0].start)}.{' '}
                      <Link to={`/pm/appointments?view=list&service=${encodeURIComponent(x.id)}`} className="cx-link">
                        See them
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </>
      );
      run = () => onApply(ids, (x) => ({ ...x, offered: false }));
      break;
    case 'online-on':
    case 'online-off': {
      const on = bulk.kind === 'online-on';
      action = on ? 'Turn on' : 'Turn off';
      body = <p className="cx-set__dialogtext">{on ? 'Patients can book these services on your website and booking page.' : 'Patients can only book these services by calling or coming in. Your team can still book them in ConX.'}</p>;
      run = () => onApply(ids, (x) => ({ ...x, booking: { ...x.booking, online: on } }));
      break;
    }
    case 'messages':
    case 'booking': {
      const msgs = bulk.kind === 'messages';
      action = 'Apply';
      body = (
        <div className="cx-set__form">
          <Selector
            label="Copy from"
            placeholder="Choose a service"
            value={bulk.from}
            onChange={(v: string) => onSource(v)}
            hasSearch
            options={all.filter((x) => !ids.includes(x.id)).map((x) => ({ value: x.id, label: x.name }))}
          />
          <p className="cx-set__dialogtext">
            {msgs ? 'Copies which messages go by email and SMS, the reminders and the aftercare timing.' : 'Copies online booking, shortest notice, furthest ahead, the daily limit and the gap after each appointment.'} Everything else on each
            service stays as it is.
          </p>
        </div>
      );
      run = source ? () => onApply(ids, (x) => (msgs ? { ...x, messages: structuredClone(source.messages) } : { ...x, booking: structuredClone(source.booking) })) : null;
      break;
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      heading={TITLES[bulk.kind](bulk.kind === 'offer' ? services.filter((x) => !x.offered && isReady(x, rooms)).length || n : n)}
      footer={
        <>
          <Button label="Cancel" variant="secondary" onClick={onClose} />
          <Button label={action} variant={bulk.kind === 'stop' ? 'destructive' : 'primary'} isDisabled={!run} onClick={() => run?.()} />
        </>
      }
    >
      {body}
      <p className="cx-set__help">Nothing changes until you save.</p>
    </Dialog>
  );
}
