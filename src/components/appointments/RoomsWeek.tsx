import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Popover } from '@astryxdesign/core/Popover';
import { MultiSelector } from '@astryxdesign/core/MultiSelector';
import { Switch } from '@astryxdesign/core/Switch';
import type { Appointment, OpeningHours, Room, RoomDay, RotaSetup, ServiceSetting } from '../../types/contract';
import { fmtWeekday, hoursOn, hoursText } from '../../lib/appointments';
import { CLOSE_REASON, bookingLine, hitByDay, offeredServices, pickServices, roomOn, serviceOptions, weekChanged, withCategories } from '../../lib/rooms';
import { HoursRow, hoursError } from '../settings/HoursRow';
import { SettingsLink } from '../ui/SettingsLink';
import { Icon } from '../ui/Icon';
import './calendar.css';

/*
 * Rooms mode, week to week (rota-brief 8.3): rooms down the side, days across. A cell opens a small
 * popover for that day only: open or closed, its hours (two times leave a gap, such as for cleaning)
 * and the services it takes. Anything that hits a booking is blocked until the booking is moved.
 * Changes save straight away.
 */

type Props = {
  rota: RotaSetup;
  oh: OpeningHours | null;
  rows: Appointment[];
  days: string[];
  /** Today: earlier days are locked, and bookings from here on count. */
  today: string;
  /** The branch's services, for the services a room takes that day. */
  services: ServiceSetting[] | null;
  commit: (fn: (x: RotaSetup) => RotaSetup, what: string) => void;
  toast: (t: string) => void;
  /** In Settings the usual week is on the same page, so no link back to it. */
  inSettings?: boolean;
};

const fmt = (d: string) => fmtWeekday(new Date(`${d}T00:00:00`));
const put = (x: RotaSetup, day: string, roomId: string, change: RoomDay | null): RotaSetup => {
  const forDay = { ...x.roomDays?.[day] };
  if (change) forDay[roomId] = change;
  else delete forDay[roomId];
  const all = { ...x.roomDays, [day]: forDay };
  if (!Object.keys(forDay).length) delete all[day];
  return { ...x, roomDays: all };
};

export function RoomsWeek({ rota, oh, rows, days, today, services, commit, toast, inSettings }: Props) {
  const [open, setOpen] = useState<string | null>(null);
  const [blocked, setBlocked] = useState<{ title: string; list: Appointment[] } | null>(null);
  const rooms = rota.rooms.filter((r) => r.inUse);
  const now = `${today}T00:00:00`;
  const changed = weekChanged(rota, days);
  const usualTimes = (r: Room, d: string) => roomOn(r, d, { ...rota, roomDays: {} }, oh).times;
  const svcText = (v: Room['services']) => (v === 'all' ? 'All services' : v.length === 1 ? '1 service' : `${v.length} services`);

  const backToUsual = () => {
    const clash = rooms.flatMap((r) => days.filter((d) => d >= today && rota.roomDays?.[d]?.[r.id]).flatMap((d) => hitByDay(r.id, d, { services: r.services }, usualTimes(r, d), rows, now)));
    if (clash.length) return setBlocked({ title: `${clash.length === 1 ? '1 booking doesn’t fit' : `${clash.length} bookings don’t fit`} the usual week. Move ${clash.length === 1 ? 'it' : 'them'} first.`, list: clash });
    commit((x) => ({ ...x, roomDays: Object.fromEntries(Object.entries(x.roomDays ?? {}).filter(([k]) => !(days.includes(k) && k >= today))) }), 'Rooms back to the usual week');
    toast('This week follows your usual week again');
  };

  if (rooms.length === 0)
    return (
      <p className="cx-set__help">
        No rooms in use. {inSettings ? 'Add one above.' : <SettingsLink to="rota-setup">Add a room</SettingsLink>}
      </p>
    );

  return (
    <div className="cx-roomweek">
      <p className="cx-roomweek__state">
        {changed ? (
          <>
            <Icon name="calendar-pen" size={14} />
            <strong>This week is different</strong>
            <Button label="Go back to usual week" variant="ghost" size="sm" onClick={backToUsual} />
          </>
        ) : (
          <>
            <Icon name="check" size={14} />
            <span>Following your usual week. Click a day to change it.</span>
          </>
        )}
      </p>
      {blocked && <Banner status="error" title={blocked.title} description={<MoveList list={blocked.list} />} endContent={<Button label="Close" variant="ghost" size="sm" onClick={() => setBlocked(null)} />} />}
      <div className="cx-rota" role="region" aria-label="Rooms this week" tabIndex={0}>
        <table>
          <thead>
            <tr>
              <th scope="col">Room</th>
              {days.map((d) => {
                const h = hoursOn(d, oh);
                return (
                  <th key={d} scope="col">
                    <span className="cx-rota__dayhead">
                      {fmt(d)}
                      <span className="cx-num">{h.open ? `Open ${hoursText(h)}` : (h.why ?? 'Closed')}</span>
                    </span>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {rooms.map((r) => (
              <tr key={r.id}>
                <th scope="row">
                  <span className="cx-rota__person">
                    <strong>{r.name}</strong>
                    <span className="cx-rota__role">{svcText(r.services)}</span>
                  </span>
                </th>
                {days.map((d) => {
                  const on = roomOn(r, d, rota, oh);
                  const key = `${r.id}|${d}`;
                  const locked = d < today || !hoursOn(d, oh).open || on.why === 'Not open yet' || on.why === 'No longer open';
                  const n = rows.filter((a) => a.room?.id === r.id && a.start.startsWith(d) && a.status !== 'cancelled').length;
                  const face = (
                    <>
                      {on.open ? <strong className="cx-num">{on.times.map((t) => `${t.start} to ${t.end}`).join(', ')}</strong> : <span className="cx-rota__closed">{on.why}</span>}
                      {on.parts.map((p, i) => (
                        <span key={i} className="cx-rota__away cx-num">
                          {CLOSE_REASON[p.reason]} {p.start} to {p.end}
                        </span>
                      ))}
                      {on.open && on.services !== r.services && <span className="cx-rota__role">{svcText(on.services)}</span>}
                      {on.changed && <span className="cx-roomweek__tag">Only this week</span>}
                      {on.open && <span className="cx-rota__count cx-num">{n === 1 ? '1 booking' : `${n} bookings`}</span>}
                    </>
                  );
                  if (locked)
                    return (
                      <td key={d} className={`cx-rota__cell ${on.open ? '' : 'is-closed'}`}>
                        <span className="cx-roomweek__cell is-locked">{face}</span>
                      </td>
                    );
                  return (
                    <td key={d} className={`cx-rota__cell ${on.open ? '' : 'is-closed'}`}>
                      <Popover
                        isOpen={open === key}
                        onOpenChange={(o) => setOpen(o ? key : null)}
                        role="dialog"
                        label={`${r.name}, ${fmt(d)}`}
                        width={400}
                        content={
                          open === key ? (
                            <DayEditor
                              room={r}
                              day={d}
                              rota={rota}
                              oh={oh}
                              rows={rows}
                              now={now}
                              services={services}
                              inSettings={inSettings}
                              onCancel={() => setOpen(null)}
                              onSave={(change, done) => {
                                commit((x) => put(x, d, r.id, change), done);
                                setOpen(null);
                                toast(done);
                              }}
                            />
                          ) : null
                        }
                      >
                        <button type="button" className={`cx-roomweek__cell ${on.changed ? 'is-changed' : ''}`} aria-label={`${r.name}, ${fmt(d)}: ${on.open ? on.times.map((t) => `${t.start} to ${t.end}`).join(', ') : on.why}. Change this day`}>
                          {face}
                        </button>
                      </Popover>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function MoveList({ list }: { list: Appointment[] }) {
  return (
    <ul className="cx-rooms__moves">
      {list.slice(0, 4).map((a) => (
        <li key={a.id}>
          <span className="cx-num">
            {fmt(a.start.slice(0, 10))}, {bookingLine(a)}
          </span>
          <Link className="cx-link" to={`/pm/appointments/${a.id}`}>
            Move
          </Link>
        </li>
      ))}
      {list.length > 4 && <li>and {list.length - 4} more</li>}
    </ul>
  );
}

/** One room, one date: open or closed, its hours, and the services it takes that day. Nothing else. */
function DayEditor({ room, day, rota, oh, rows, now, services, inSettings, onCancel, onSave }: { room: Room; day: string; rota: RotaSetup; oh: OpeningHours | null; rows: Appointment[]; now: string; services: ServiceSetting[] | null; inSettings?: boolean; onCancel: () => void; onSave: (c: RoomDay | null, done: string) => void }) {
  const cur = rota.roomDays?.[day]?.[room.id];
  const usual = roomOn(room, day, { ...rota, roomDays: {} }, oh);
  const opening = hoursOn(day, oh);
  const groups = offeredServices(services);
  const allIds = groups.flatMap((g) => g.items.map((s) => s.id));
  const startSvc = cur?.services ?? room.services;
  const [isOpen, setIsOpen] = useState(!cur?.closed && (cur?.times?.length ? true : usual.open));
  const [times, setTimes] = useState(cur?.times?.length ? cur.times : usual.times.length ? usual.times : opening.times);
  const [picked, setPicked] = useState<string[]>(startSvc === 'all' ? allIds : startSvc);
  const [tried, setTried] = useState(false);

  const same = (a: { start: string; end: string }[], b: { start: string; end: string }[]) => a.length === b.length && a.every((t, i) => t.start === b[i].start && t.end === b[i].end);
  const svc: Room['services'] = picked.length === allIds.length ? 'all' : picked;
  const svcSame = (svc === 'all' && room.services === 'all') || (svc !== 'all' && room.services !== 'all' && svc.length === room.services.length && svc.every((id) => (room.services as string[]).includes(id)));
  const change: RoomDay | null = !isOpen ? (usual.open ? { closed: true } : null) : same(times, usual.times) && svcSame && usual.open ? null : { ...(same(times, usual.times) && usual.open ? {} : { times }), ...(svcSame ? {} : { services: svc }) };

  const opens = opening.times[0]?.start ?? '00:00';
  const closes = opening.times[opening.times.length - 1]?.end ?? '23:59';
  const err = !isOpen
    ? null
    : (hoursError({ open: true, times }) ?? (times.some((t) => t.start < opens) ? `The pharmacy opens at ${opens}.` : times.some((t) => t.end > closes) ? `The pharmacy closes at ${closes}.` : picked.length === 0 ? 'Pick at least one service, or close the room this day.' : null));
  const clash = err ? [] : hitByDay(room.id, day, change ?? {}, usual.times, rows, now);
  const label = `${room.name} on ${fmt(day)}`;

  const save = () => {
    setTried(true);
    if (err || clash.length) return;
    onSave(change, !change ? `${label} back to its usual week` : change.closed ? `${label} closed` : `${label} changed for this day`);
  };

  return (
    <div className="cx-roomweek__pop">
      <div>
        <p className="cx-roomweek__only">Only this day</p>
        <h3>
          {room.name}, {fmt(day)}
        </h3>
        <p className="cx-set__help cx-num">Usually {usual.open ? usual.times.map((t) => `${t.start} to ${t.end}`).join(', ') : 'not open'}</p>
      </div>
      <Switch label="Open this day" value={isOpen} onChange={(v) => setIsOpen(v)} />
      {isOpen && (
        <>
          <HoursRow label="Hours" value={{ open: true, times }} noSwitch onChange={(v) => setTimes(v.times)} problem={err} />
          <p className="cx-set__help">To close for part of the day, such as for cleaning, add another time and leave the gap.</p>
          <div className="cx-rooms__services">
          <MultiSelector
            label="Services"
            description={picked.length === allIds.length ? 'All services' : `${picked.length} of ${allIds.length} services`}
            options={serviceOptions(groups)}
            value={withCategories(picked, groups)}
            onChange={(v) => setPicked(pickServices(picked, v, groups))}
            hasSelectAll
            selectAllLabel="All services"
            hasSearch
            searchPlaceholder="Find a service"
            triggerDisplay="badges"
            maxBadges={3}
            placeholder="Pick services"
            width="100%"
          />
          </div>
        </>
      )}
      {clash.length > 0 && (tried || !isOpen) && (
        <Banner status="error" title={`${clash.length === 1 ? '1 booking is' : `${clash.length} bookings are`} in the way. Move ${clash.length === 1 ? 'it' : 'them'} first.`} description={<MoveList list={clash} />} />
      )}
      <div className="cx-roomweek__foot">
        {cur && (
          <Button
            label="Use usual"
            variant="ghost"
            size="sm"
            onClick={() => {
              setIsOpen(usual.open);
              setTimes(usual.times.length ? usual.times : opening.times);
              setPicked(room.services === 'all' ? allIds : room.services);
            }}
          />
        )}
        <Button label="Cancel" variant="secondary" size="sm" onClick={onCancel} />
        <Button label="Save" variant="primary" size="sm" onClick={save} />
      </div>
      <p className="cx-set__help">{inSettings ? 'For every week, use Edit in Rooms above.' : <SettingsLink to="rota-setup">Change the room’s usual week in Settings</SettingsLink>}</p>
    </div>
  );
}
