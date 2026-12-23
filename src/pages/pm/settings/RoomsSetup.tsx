import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Badge } from '@astryxdesign/core/Badge';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { DateInput } from '@astryxdesign/core/DateInput';
import { Drawer, DrawerHeader } from '@astryxdesign/core/Drawer';
import { MoreMenu } from '@astryxdesign/core/MoreMenu';
import { MultiSelector } from '@astryxdesign/core/MultiSelector';
import { Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow } from '@astryxdesign/core/Table';
import { TextInput } from '@astryxdesign/core/TextInput';
import type { Appointment, AppointmentsPage as AppointmentsData, DayId, OpeningHours, Room, RotaSetup, ServiceSetting, WorkingDay } from '../../../types/contract';
import { errorStatus } from '../../../components/astryx/status';
import { HoursRow, hoursError } from '../../../components/settings/HoursRow';
import { Icon } from '../../../components/ui/Icon';
import { TODAY, day, text, useSetting } from '../../../lib/settings';
import { useMock } from '../../../lib/useMock';
import { DAYS, pickServices, serviceOptions, withCategories, bookingLine, cleanName, everBooked, futureBookings, offeredServices, outsideNewWeek, outsideOpening, roomNameError, servicesText, usualText, weekFromOpening } from '../../../lib/rooms';
import { Skeleton } from '@astryxdesign/core/Skeleton';
import { RoomsWeek } from '../../../components/appointments/RoomsWeek';
import { ErrorView } from '../../../components/ui/States';
import { addDays, isoDay } from '../../../lib/appointments';
import { formatRange } from '../../../lib/period';
import { weekOf } from '../../../lib/rooms';
import { Block, Dialog } from './frame';

const NOW = `${TODAY}T00:00:00`;
const ROOM_WORDS = { on: 'Open', off: 'Not open', offLine: 'The room isn’t used this day.', starts: 'opens', ends: 'closes' };

type Props = { v: RotaSetup; set: (fn: (x: RotaSetup) => RotaSetup) => void; hours: OpeningHours; branchId: string; toast: (t: string) => void };

/** Rooms list (rota-brief 8.3): one row per room, Edit, Stop using, Delete behind the menu, and rooms not in use folded away. */
export function RoomsBlock({ v, set, hours, branchId, toast }: Props) {
  const appts = useMock<AppointmentsData>('appointments', branchId);
  const services = useSetting<ServiceSetting[]>('services', branchId);
  const rows = appts.data?.appointments ?? [];
  const [edit, setEdit] = useState<{ room: Room; isNew: boolean } | null>(null);
  const [confirm, setConfirm] = useState<{ what: 'stop' | 'delete'; room: Room } | null>(null);
  const [showOff, setShowOff] = useState(false);
  const inUse = v.rooms.filter((r) => r.inUse);
  const off = v.rooms.filter((r) => !r.inUse);
  const put = (room: Room) => set((x) => ({ ...x, rooms: x.rooms.some((r) => r.id === room.id) ? x.rooms.map((r) => (r.id === room.id ? room : r)) : [...x.rooms, room] }));

  const row = (r: Room) => (
    <TableRow key={r.id}>
      <TableCell>
        <strong>{r.name}</strong>
        {(r.from || r.until) && <span className="cx-rooms__dates cx-num">{[r.from && `From ${day(r.from)}`, r.until && `until ${day(r.until)}`].filter(Boolean).join(' ')}</span>}
      </TableCell>
      <TableCell>
        <span className="cx-num">{usualText(r)}</span>
      </TableCell>
      <TableCell>{servicesText(r)}</TableCell>
      <TableCell>{r.inUse ? <Badge label="Open" variant="success" /> : <Badge label="Not in use" variant="neutral" />}</TableCell>
      <TableCell>
        <span className="cx-rooms__acts">
          {r.inUse ? (
            <>
              <Button label="Edit" variant="secondary" size="sm" onClick={() => setEdit({ room: r, isNew: false })} />
              <MoreMenu
                label={`More actions for ${r.name}`}
                variant="ghost"
                size="sm"
                items={[
                  { label: 'Stop using', onClick: () => setConfirm({ what: 'stop', room: r }) },
                  { label: 'Delete room', onClick: () => setConfirm({ what: 'delete', room: r }) },
                ]}
              />
            </>
          ) : (
            <Button
              label="Start using again"
              variant="secondary"
              size="sm"
              onClick={() => {
                put({ ...r, inUse: true, until: null });
                toast(`${r.name} is in use again. Save to apply`);
              }}
            />
          )}
        </span>
      </TableCell>
    </TableRow>
  );

  const table = (list: Room[], label: string) => (
    <div className="cx-rooms__table">
      <Table aria-label={label}>
        <TableHeader>
          <TableRow>
            <TableHeaderCell>Room</TableHeaderCell>
            <TableHeaderCell>Usual week</TableHeaderCell>
            <TableHeaderCell>Services</TableHeaderCell>
            <TableHeaderCell>Status</TableHeaderCell>
            <TableHeaderCell>
              <span className="cx-visually-hidden">Actions</span>
            </TableHeaderCell>
          </TableRow>
        </TableHeader>
        <TableBody>{list.map(row)}</TableBody>
      </Table>
    </div>
  );

  const future = confirm ? futureBookings(confirm.room.id, rows, NOW) : [];
  const used = confirm ? everBooked(confirm.room.id, rows) : false;

  return (
    <Block heading="Rooms" help="The rooms patients can be booked into, and each room’s usual week. Each room sees one patient at a time. To close a room for a day or a few hours, use the week below or Appointments › Rota.">
      {inUse.length === 0 && <Banner status="warning" title="No rooms in use, so patients can’t book." />}
      {inUse.length > 0 && table(inUse, 'Rooms in use')}
      <div>
        <Button label="Add a room" variant="secondary" size="sm" icon={<Icon name="plus" size={12} />} onClick={() => setEdit({ room: { id: `r${Date.now()}`, name: '', services: 'all', week: weekFromOpening(hours), inUse: true }, isNew: true })} />
      </div>
      {off.length > 0 && (
        <div className="cx-rooms__off">
          <button type="button" className="cx-rooms__toggle" aria-expanded={showOff} onClick={() => setShowOff(!showOff)}>
            <Icon name={showOff ? 'angle-down' : 'angle-right'} size={12} />
            Not in use ({off.length})
          </button>
          {showOff && table(off, 'Rooms not in use')}
        </div>
      )}

      {edit && (
        <RoomDrawer
          room={edit.room}
          isNew={edit.isNew}
          rota={v}
          hours={hours}
          rows={rows}
          services={services.value}
          onClose={() => setEdit(null)}
          onDone={(room) => {
            put(room);
            setEdit(null);
            toast(edit.isNew ? `${room.name} added. Save to apply` : `${room.name} changed. Save to apply`);
          }}
        />
      )}

      {confirm?.what === 'stop' && (
        <Dialog
          open
          heading={`Stop using ${confirm.room.name}?`}
          size="small"
          onClose={() => setConfirm(null)}
          footer={
            <>
              <Button label="Cancel" variant="secondary" onClick={() => setConfirm(null)} />
              <Button
                label="Stop using"
                variant="primary"
                onClick={() => {
                  put({ ...confirm.room, inUse: false });
                  toast(`${confirm.room.name} is no longer in use. Save to apply`);
                  setConfirm(null);
                }}
              />
            </>
          }
        >
          <p>Patients can’t book it from now on. Its history keeps its name, and you can start using it again later.</p>
          {future.length > 0 && <p>{future.length === 1 ? 'Its 1 booking' : `Its ${future.length} bookings`} from {day(future[0].start.slice(0, 10))} stay as they are. Move them to another room if you need to.</p>}
        </Dialog>
      )}

      {confirm?.what === 'delete' && (
        <Dialog
          open
          heading={future.length || used ? `${confirm.room.name} can’t be deleted` : `Delete ${confirm.room.name}?`}
          size="small"
          onClose={() => setConfirm(null)}
          footer={
            future.length || used ? (
              <>
                <Button label="Cancel" variant="secondary" onClick={() => setConfirm(null)} />
                <Button label="Stop using instead" variant="primary" onClick={() => setConfirm({ what: 'stop', room: confirm.room })} />
              </>
            ) : (
              <>
                <Button label="Keep room" variant="secondary" onClick={() => setConfirm(null)} />
                <Button
                  label="Delete room"
                  variant="destructive"
                  onClick={() => {
                    set((x) => ({ ...x, rooms: x.rooms.filter((r) => r.id !== confirm.room.id) }));
                    toast(`${confirm.room.name} deleted. Save to apply`);
                    setConfirm(null);
                  }}
                />
              </>
            )
          }
        >
          {future.length > 0 ? (
            <>
              <p>
                {confirm.room.name} has {future.length === 1 ? '1 booking' : `${future.length} bookings`} from {day(future[0].start.slice(0, 10))}. Move them or choose Stop using.
              </p>
              <Moves list={future} />
            </>
          ) : used ? (
            <p>{confirm.room.name} has past bookings, so deleting it would take its name out of their history. Stop using it instead.</p>
          ) : (
            <p>It has never been used. This can’t be undone.</p>
          )}
        </Dialog>
      )}
    </Block>
  );
}

/** Bookings in the way, each with Move (the booking, where it can be moved in ConX). */
export function Moves({ list }: { list: Appointment[] }) {
  return (
    <ul className="cx-rooms__moves">
      {list.slice(0, 8).map((a) => (
        <li key={a.id}>
          <span className="cx-num">
            {day(a.start.slice(0, 10))}, {bookingLine(a)}
          </span>
          <Link className="cx-link" to={`/pm/appointments/${a.id}`}>
            Move
          </Link>
        </li>
      ))}
      {list.length > 8 && <li>and {list.length - 8} more</li>}
    </ul>
  );
}

/** Add or edit a room: name, usual week inside opening hours, services, optional dates. */
function RoomDrawer({ room, isNew, rota, hours, rows, services, onClose, onDone }: { room: Room; isNew: boolean; rota: RotaSetup; hours: OpeningHours; rows: Appointment[]; services: ServiceSetting[] | null; onClose: () => void; onDone: (r: Room) => void }) {
  const [d, setD] = useState<Room>(room);
  const [tried, setTried] = useState(false);
  const groups = offeredServices(services);
  const allIds = groups.flatMap((g) => g.items.map((x) => x.id));
  const opening = (k: DayId) => hours.week.find((w) => w.day === k);
  const dayOf = (k: DayId): WorkingDay => d.week[k] ?? { open: false, times: [{ ...(opening(k)?.times[0] ?? { start: '09:00', end: '17:00' }) }] };
  const putDay = (k: DayId, w: WorkingDay) => setD((x) => ({ ...x, week: { ...x.week, [k]: w } }));
  const openDays = DAYS.filter(([k]) => opening(k)?.open);

  const nameErr = roomNameError(d.name, rota.rooms, d.id);
  const dayErr = (k: DayId) => (opening(k)?.open && dayOf(k).open ? (hoursError(dayOf(k)) ?? outsideOpening(dayOf(k), opening(k))) : null);
  const svcErr = d.services !== 'all' && d.services.length === 0 ? 'Pick at least one service.' : null;
  const dateErr = d.from && d.until && d.until < d.from ? 'Until must be on or after Open from.' : null;
  const noDays = openDays.every(([k]) => !dayOf(k).open) ? 'Open the room on at least one day.' : null;
  const clean = { ...d, name: cleanName(d.name) };
  const clash = isNew ? [] : outsideNewWeek(clean, rows, NOW, { ...rota, rooms: rota.rooms.map((r) => (r.id === d.id ? clean : r)) }, hours);
  const errors = [nameErr, svcErr, dateErr, noDays, ...openDays.map(([k]) => dayErr(k))].filter(Boolean).length + (clash.length ? 1 : 0);

  return (
    <Drawer isOpen onOpenChange={(o) => !o && onClose()} side="end" width={720} label={isNew ? 'Add a room' : `Edit ${room.name}`}>
      <div className="cx-rooms__drawer">
        <DrawerHeader title={isNew ? 'Add a room' : `Edit ${room.name}`} subtitle="Its usual week. Changes for one day go in Appointments › Rota." onOpenChange={(o) => !o && onClose()} hasDivider />
        <div className="cx-rooms__body">
          <TextInput label="Name" value={d.name} status={errorStatus(tried || d.name ? (nameErr ?? undefined) : undefined)} onChange={(e) => setD({ ...d, name: text(e) })} />

          <section className="cx-rooms__section" aria-labelledby="room-week">
            <h3 id="room-week">Usual week</h3>
            <p className="cx-set__help">Repeats every week, inside your opening hours. Bank holidays and special days come from Opening hours.</p>
            {tried && noDays && <p className="cx-rooms__err">{noDays}</p>}
            {DAYS.map(([k, name], i) => {
              const oh = opening(k);
              const sub = oh?.open ? `Pharmacy open ${oh.times.map((t) => `${t.start} to ${t.end}`).join(', ')}` : undefined;
              if (!oh?.open)
                return (
                  <div key={k} className="cx-hours is-closed cx-rota__closedday" role="group" aria-label={name}>
                    <div className="cx-hours__day">
                      <span className="cx-hours__name">{name}</span>
                    </div>
                    <span className="cx-hours__closed">Closed. The pharmacy is closed.</span>
                  </div>
                );
              return (
                <div key={k} className="cx-rooms__day">
                  <HoursRow label={name} sub={sub} words={ROOM_WORDS} value={dayOf(k)} problem={dayErr(k)} onChange={(w) => putDay(k, w)} />
                  {i > 0 && dayOf('mon').open && opening('mon')?.open && (
                    <button type="button" className="cx-link cx-rooms__same" onClick={() => putDay(k, { open: true, times: dayOf('mon').times.map((t) => ({ ...t })) })}>
                      Same as Monday
                    </button>
                  )}
                </div>
              );
            })}
            <div>
              <Button
                label="Copy Monday to all open weekdays"
                variant="secondary"
                size="sm"
                icon={<Icon name="copy-alt" size={12} />}
                isDisabled={!dayOf('mon').open}
                onClick={() => setD((x) => ({ ...x, week: { ...x.week, ...Object.fromEntries(openDays.filter(([k]) => k !== 'sat' && k !== 'sun').map(([k]) => [k, { open: true, times: dayOf('mon').times.map((t) => ({ ...t })) }])) } }))}
              />
            </div>
          </section>

          <section className="cx-rooms__section">
            {/* One box: pick services by name, by category, or All services at the top */}
            <div className="cx-rooms__services">
            <MultiSelector
              label="Services"
              description={d.services === 'all' ? 'All services, including any switched on later' : `${d.services.length} of ${allIds.length} services`}
              options={serviceOptions(groups)}
              value={withCategories(d.services === 'all' ? allIds : d.services, groups)}
              onChange={(v) => {
                const ids = pickServices(d.services === 'all' ? allIds : d.services, v, groups);
                setD({ ...d, services: ids.length === allIds.length ? 'all' : ids });
              }}
              hasSelectAll
              selectAllLabel="All services"
              hasSearch
              searchPlaceholder="Find a service"
              triggerDisplay="badges"
              maxBadges={6}
              hasClear
              placeholder="Pick services"
              status={errorStatus(tried ? (svcErr ?? undefined) : undefined)}
              width="100%"
            />
            </div>
          </section>

          <section className="cx-rooms__section">
            <div className="cx-rooms__pair">
              <DateInput label="Open from" description="Optional" value={(d.from ?? null) as never} onChange={(x) => setD({ ...d, from: x ? String(x) : null })} />
              <DateInput label="Until" description="Leave empty for no end" value={(d.until ?? null) as never} status={errorStatus(dateErr ?? undefined)} onChange={(x) => setD({ ...d, until: x ? String(x) : null })} />
            </div>
          </section>

          {clash.length > 0 && (
            <Banner
              status="error"
              title={`${clash.length === 1 ? '1 booking falls' : `${clash.length} bookings fall`} outside these hours. Move ${clash.length === 1 ? 'it' : 'them'} first.`}
              description={<Moves list={clash} />}
            />
          )}
        </div>
        <div className="cx-rooms__foot">
          {tried && errors > 0 && <span className="cx-rooms__err">{errors === 1 ? 'Fix 1 thing to save the room.' : `Fix ${errors} things to save the room.`}</span>}
          <Button label="Cancel" variant="secondary" onClick={onClose} />
          <Button
            label={isNew ? 'Add room' : 'Save room'}
            variant="primary"
            onClick={() => {
              setTried(true);
              if (errors === 0) onDone(clean);
            }}
          />
        </div>
      </div>
    </Drawer>
  );
}

/** Rooms week by week inside Rota setup, the same grid as Appointments › Rota. Changes save straight away. */
export function RoomsPanel({ v, hours, branchId, commit, toast }: { v: RotaSetup; hours: OpeningHours; branchId: string; commit: (fn: (x: RotaSetup) => RotaSetup, what: string) => void; toast: (t: string) => void }) {
  const appts = useMock<AppointmentsData>('appointments', branchId);
  const services = useSetting<ServiceSetting[]>('services', branchId);
  const [date, setDate] = useState(TODAY);
  const week = weekOf(date);
  const move = (n: number) => setDate(isoDay(addDays(new Date(`${date}T00:00:00`), n)));
  return (
    <Block heading="Rooms week by week" help="Change one day without touching the usual week: close the room, change its hours or the services it takes. Saves straight away, and shows in Appointments too.">
      <div className="cx-rota__panelbar">
        <div className="cx-rota__panelnav">
          <Button label="This week" variant="secondary" size="sm" onClick={() => setDate(TODAY)} />
          <Button label="Previous week" isIconOnly icon={<Icon name="angle-left" size={12} />} variant="ghost" size="sm" onClick={() => move(-7)} />
          <Button label="Next week" isIconOnly icon={<Icon name="angle-right" size={12} />} variant="ghost" size="sm" onClick={() => move(7)} />
          <strong className="cx-num">{formatRange({ from: week[0], to: week[6] })}</strong>
        </div>
      </div>
      {appts.state === 'error' ? (
        <ErrorView what="the rooms" onRetry={appts.retry} compact />
      ) : appts.state === 'loading' ? (
        <Skeleton height={200} />
      ) : (
        <RoomsWeek rota={v} oh={hours} rows={appts.data?.appointments ?? []} days={week} today={TODAY} services={services.value} commit={commit} toast={toast} inSettings />
      )}
    </Block>
  );
}
