import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Switch } from '@astryxdesign/core/Switch';
import type { Appointment, OpeningHours, PersonDay, RotaSetup } from '../../types/contract';
import { fmtWeekday, hoursOn, type Shift } from '../../lib/appointments';
import { hitOnDay, personOn } from '../../lib/people';
import { bookingLine } from '../../lib/rooms';
import { HoursRow, hoursError } from '../settings/HoursRow';
import { SettingsLink } from '../ui/SettingsLink';
import './calendar.css';

const fmt = (d: string) => fmtWeekday(new Date(`${d}T00:00:00`));

/** Put a change for one person on one date into the rota (null takes it away). */
export const putPersonDay = (x: RotaSetup, day: string, pid: string, change: PersonDay | null): RotaSetup => {
  const forDay = { ...x.personDays?.[day] };
  if (change) forDay[pid] = change;
  else delete forDay[pid];
  const all = { ...x.personDays, [day]: forDay };
  if (!Object.keys(forDay).length) delete all[day];
  return { ...x, personDays: all };
};

/**
 * One clinician, one date, this day only: working or not, and the hours (two times leave a gap).
 * Their bookings that would no longer fit block the save, each with Move.
 */
export function PersonDayEditor({ pid, name, day, rota, oh, added, rows, now, inSettings, onCancel, onSave }: { pid: string; name: string; day: string; rota: RotaSetup; oh: OpeningHours | null; added: Shift[]; rows: Appointment[]; now: string; inSettings?: boolean; onCancel: () => void; onSave: (c: PersonDay | null, done: string) => void }) {
  const cur = rota.personDays?.[day]?.[pid];
  const usual = personOn(pid, day, { ...rota, personDays: {} }, oh, added);
  const opening = hoursOn(day, oh);
  const [working, setWorking] = useState(cur ? !cur.off : usual.times.length > 0);
  const [times, setTimes] = useState(cur?.times?.length ? cur.times : usual.times.length ? usual.times : opening.times);
  const [tried, setTried] = useState(false);

  const same = (a: { start: string; end: string }[], b: { start: string; end: string }[]) => a.length === b.length && a.every((t, i) => t.start === b[i].start && t.end === b[i].end);
  const change: PersonDay | null = !working ? (usual.times.length ? { off: true } : null) : usual.times.length && same(times, usual.times) ? null : { times };
  const opens = opening.times[0]?.start ?? '00:00';
  const closes = opening.times[opening.times.length - 1]?.end ?? '23:59';
  const err = !working ? null : (hoursError({ open: true, times }) ?? (times.some((t) => t.start < opens) ? `The pharmacy opens at ${opens}.` : times.some((t) => t.end > closes) ? `The pharmacy closes at ${closes}.` : null));
  const clash = err ? [] : hitOnDay(pid, day, working ? times : [], rows, now).filter((a) => !hitOnDay(pid, day, personOn(pid, day, rota, oh, added).times, [a], now).length);
  const label = `${name} on ${fmt(day)}`;
  const usualText = usual.times.length ? usual.times.map((t) => `${t.start} to ${t.end}`).join(', ') : 'not working';

  const save = () => {
    setTried(true);
    if (err || clash.length) return;
    onSave(change, !change ? `${label} back to the usual rota` : change.off ? `${label}: not working` : `${label} changed for this day`);
  };

  return (
    <div className="cx-roomweek__pop">
      <div>
        <p className="cx-roomweek__only">Only this day</p>
        <h3>
          {name}, {fmt(day)}
        </h3>
        <p className="cx-set__help cx-num">
          {usual.source === 'added' ? 'Shifts added for this day: ' : 'Usually '}
          {usualText}
        </p>
      </div>
      <Switch label="Working this day" value={working} onChange={(v) => setWorking(v)} />
      {working && (
        <>
          <HoursRow label="Hours" value={{ open: true, times }} noSwitch onChange={(v) => setTimes(v.times)} problem={err} />
          <p className="cx-set__help">For a break in the day, add another time and leave the gap.</p>
        </>
      )}
      {clash.length > 0 && (tried || !working) && (
        <Banner
          status="error"
          title={`${clash.length === 1 ? '1 booking is' : `${clash.length} bookings are`} in the way. Move ${clash.length === 1 ? 'it' : 'them'} first.`}
          description={
            <ul className="cx-rooms__moves">
              {clash.slice(0, 4).map((a) => (
                <li key={a.id}>
                  <span className="cx-num">{bookingLine(a)}</span>
                  <Link className="cx-link" to={`/pm/appointments/${a.id}`}>
                    Move
                  </Link>
                </li>
              ))}
              {clash.length > 4 && <li>and {clash.length - 4} more</li>}
            </ul>
          }
        />
      )}
      <div className="cx-roomweek__foot">
        {cur && (
          <Button
            label="Use usual"
            variant="ghost"
            size="sm"
            onClick={() => {
              setWorking(usual.times.length > 0);
              setTimes(usual.times.length ? usual.times : opening.times);
            }}
          />
        )}
        <Button label="Cancel" variant="secondary" size="sm" onClick={onCancel} />
        <Button label="Save" variant="primary" size="sm" onClick={save} />
      </div>
      <p className="cx-set__help">{inSettings ? 'For every week, use Usual rota above.' : <SettingsLink to="rota-setup">Change the usual rota in Settings</SettingsLink>}</p>
    </div>
  );
}
