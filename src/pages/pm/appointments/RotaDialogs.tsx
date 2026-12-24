import { useState } from 'react';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { Selector } from '@astryxdesign/core/Selector';
import { TextInput } from '@astryxdesign/core/TextInput';
import type { Appointment, DayId, OpeningHours, RotaChange, RotaSetup, UnavailabilityReason } from '../../../types/contract';
import { DateInput } from '@astryxdesign/core/DateInput';
import { NumberInput } from '@astryxdesign/core/NumberInput';
import { Switch } from '@astryxdesign/core/Switch';
import { ToggleButton } from '@astryxdesign/core/ToggleButton';
import { Modal } from '../../../components/astryx/Modal';
import { HoursRow, hoursError, type HoursValue } from '../../../components/settings/HoursRow';
import { formatRange } from '../../../lib/period';
import { pmUser } from '../../../lib/sample';
import { REASON, addDays, addShifts, addUnavailability, changeAppointment, fmtWeekday, fmtWhen, hm, hoursOn, hoursText, isoDay, minutesOf, planAssign, rotaOn, type Block, type Shift } from '../../../lib/appointments';

type Person = { id: string; name: string };
const dayLabel = (d: string) => fmtWeekday(new Date(`${d}T00:00:00`));
const times = (from: string, to: string, step = 15) => {
  const out: { value: string; label: string }[] = [];
  for (let m = minutesOf(from); m <= minutesOf(to); m += step) out.push({ value: hm(m), label: hm(m) });
  return out;
};

/* ---------------- Assign: what it will do, then confirm, then the result in plain words ---------------- */

export function AssignAll({ todo, people, trainedFor, shifts, away, rows, now, onClose }: { todo: Appointment[]; people: Person[]; trainedFor: (serviceId: string) => string[]; shifts: Shift[]; away: Block[]; rows: Appointment[]; now: Date; onClose: () => void }) {
  const [plan] = useState(() => planAssign(todo, people, trainedFor, shifts, away, rows));
  const [done, setDone] = useState(false);
  const can = plan.filter((p) => p.to);
  const cannot = plan.filter((p) => !p.to);
  const run = () => {
    can.forEach(({ a, to }) => changeAppointment(a.id, { clinician: to! }, a, { who: pmUser.name, change: `Assigned to ${to!.name}`, at: now }));
    setDone(true);
  };
  return (
    <Modal
      isOpen
      onClose={onClose}
      title={done ? 'Assigned' : `Assign ${plan.length} unassigned ${plan.length === 1 ? 'appointment' : 'appointments'}`}
      subtitle={done ? undefined : 'To clinicians on the rota at that time, trained for the service, and not booked or away.'}
      width={640}
      footer={
        done ? (
          <Button label="Done" variant="primary" onClick={onClose} />
        ) : (
          <>
            <Button label="Cancel" variant="secondary" onClick={onClose} />
            <Button label={can.length ? `Assign ${can.length}` : 'Nothing to assign'} variant="primary" isDisabled={!can.length} onClick={run} />
          </>
        )
      }
    >
      <div className="cx-od cx-od__step">
        <p className="cx-od__lead cx-num">
          {done ? (
            <strong>
              {can.length} assigned
              {cannot.length > 0 && `, ${cannot.length} couldn’t be: no clinician free and trained at that time`}.
            </strong>
          ) : (
            <>
              {can.length} can be assigned now
              {cannot.length > 0 && `. ${cannot.length} can’t: no clinician is free and trained then`}.
            </>
          )}
        </p>
        <ul className="cx-od__list cx-num cx-ap__plan">
          {plan.map(({ a, to }) => (
            <li key={a.id}>
              <span>
                {fmtWhen(a.start)} · {a.patient.name} · {a.service.name}
              </span>
              <span className={to ? '' : 'cx-od__due'}>{to ? `${done ? '' : 'To '}${to.name}` : 'No one free'}</span>
            </li>
          ))}
        </ul>
        {cannot.length > 0 && <p className="cx-od__note">Add a shift in the Rota for those times, or reschedule them in ConX.</p>}
      </div>
    </Modal>
  );
}

/* ---------------- Add shift ---------------- */

export function AddShift({ people, who, days, oh, rota, shifts, onClose, toast }: { people: Person[]; /** Opened from someone's name: picked already, on their first open day without a shift. */ who?: string; days: string[]; oh: OpeningHours | null; rota: RotaSetup | null; shifts: Shift[]; onClose: () => void; toast: (t: string) => void }) {
  const open = days.filter((d) => hoursOn(d, oh).open);
  const [person, setPerson] = useState(who ?? people[0]?.id ?? '');
  const first = (who && open.find((d) => !shifts.some((s) => s.personId === who && s.date === d))) || open[0] || '';
  const [day, setDay] = useState(first);
  // Each day starts from its working hours: a change for that date, a changed week, or the usual week
  const fill = (d: string): HoursValue => {
    const t = d ? rotaOn(d, rota, oh).times : [];
    const h = hoursOn(d, oh);
    return { open: true, times: t.length ? t.map((x) => ({ ...x })) : [{ start: h.start, end: h.end }] };
  };
  const [value, setValue] = useState<HoursValue>(fill(first));
  const [tried, setTried] = useState(false);
  const h = hoursOn(day, oh);
  const name = people.find((p) => p.id === person)?.name ?? '';
  const from = day ? rotaOn(day, rota, oh) : null;
  const clash = value.times.map((t) => shifts.find((s) => s.personId === person && s.date === day && s.start < t.end && s.end > t.start)).find(Boolean);
  const outside = value.times.find((t) => t.start < h.start || t.end > h.end);
  const err = !day
    ? 'The pharmacy is closed every day this week.'
    : hoursError(value)
      ? hoursError(value)
      : outside
        ? `The pharmacy is open ${hoursText(h)} that day.`
        : clash
          ? `${name} already has a shift then, ${clash.start} to ${clash.end}.`
          : null;

  return (
    <Modal
      isOpen
      onClose={onClose}
      title="Add shift"
      subtitle="Bookings can be made in a shift, inside opening hours."
      width={560}
      footer={
        <>
          <Button label="Cancel" variant="secondary" onClick={onClose} />
          <Button
            label="Add shift"
            variant="primary"
            onClick={() => {
              if (err) return setTried(true);
              addShifts(value.times.map((t) => ({ personId: person, date: day, start: t.start, end: t.end })));
              toast(`Shift added: ${name}, ${dayLabel(day)}, ${value.times.map((t) => `${t.start} to ${t.end}`).join(' and ')}`);
              onClose();
            }}
          />
        </>
      }
    >
      <div className="cx-od cx-od__step">
        <Selector label="Team member" value={person} onChange={(v: string) => setPerson(v)} options={people.map((p) => ({ value: p.id, label: p.name }))} width="20rem" />
        <Selector
          label="Day"
          value={day}
          onChange={(v: string) => {
            setDay(v);
            setValue(fill(v));
          }}
          options={open.map((d) => ({ value: d, label: `${dayLabel(d)} · open ${hoursText(hoursOn(d, oh))}` }))}
          width="20rem"
        />
        <HoursRow label="Times" noSwitch value={value} onChange={setValue} words={{ on: 'Working', off: 'Off', offLine: '', starts: 'starts', ends: 'ends' }} />
        {from && (from.timesChanged || from.weekChanged) && (
          <p className="cx-ap__hint">Times filled in from {from.timesChanged ? `the change for ${from.timesChanged.note || 'these dates'}` : 'the changed week in Rota setup'}.</p>
        )}
        {tried && err && <p className="cx-od__err">{err}</p>}
      </div>
    </Modal>
  );
}

/* ---------------- Copy last week ---------------- */

export function CopyWeek({ from, to, shifts, oh, onClose, toast }: { from: string[]; to: string[]; shifts: Shift[]; oh: OpeningHours | null; onClose: () => void; toast: (t: string) => void }) {
  const last = shifts.filter((s) => from.includes(s.date));
  const moved = last.map((s) => ({ ...s, date: isoDay(addDays(new Date(`${s.date}T00:00:00`), 7)) }));
  const closed = moved.filter((s) => !hoursOn(s.date, oh).open);
  const already = moved.filter((s) => hoursOn(s.date, oh).open && shifts.some((x) => x.personId === s.personId && x.date === s.date));
  const go = moved.filter((s) => !closed.includes(s) && !already.includes(s));
  return (
    <Modal
      isOpen
      onClose={onClose}
      title="Copy last week"
      subtitle={`From ${formatRange({ from: from[0], to: from[6] })} to ${formatRange({ from: to[0], to: to[6] })}`}
      width={520}
      footer={
        <>
          <Button label="Cancel" variant="secondary" onClick={onClose} />
          <Button
            label={go.length ? `Copy ${go.length} ${go.length === 1 ? 'shift' : 'shifts'}` : 'Nothing to copy'}
            variant="primary"
            isDisabled={!go.length}
            onClick={() => {
              addShifts(go);
              toast(`${go.length} ${go.length === 1 ? 'shift' : 'shifts'} copied to the week of ${formatRange({ from: to[0], to: to[6] })}`);
              onClose();
            }}
          />
        </>
      }
    >
      <div className="cx-od cx-od__step">
        {last.length === 0 ? (
          <Banner status="info" title="Last week had no shifts to copy." />
        ) : (
          <ul className="cx-od__list cx-num">
            <li>
              <span>Shifts last week</span>
              <span>{last.length}</span>
            </li>
            <li>
              <span>Copied</span>
              <strong>{go.length}</strong>
            </li>
            {already.length > 0 && (
              <li>
                <span>Kept as they are: that person already has a shift that day</span>
                <span>{already.length}</span>
              </li>
            )}
            {closed.length > 0 && (
              <li>
                <span>Skipped: the pharmacy is closed that day</span>
                <span>{closed.length}</span>
              </li>
            )}
          </ul>
        )}
      </div>
    </Modal>
  );
}

/* ---------------- Add unavailability ---------------- */

export function AddUnavailability({ people, days, first, oh, onClose, toast }: { people: Person[]; days: string[]; first: string; oh: OpeningHours | null; onClose: () => void; toast: (t: string) => void }) {
  const open = days.filter((d) => hoursOn(d, oh).open);
  const [person, setPerson] = useState(people[0]?.id ?? '');
  const [day, setDay] = useState(open.includes(first) ? first : (open[0] ?? ''));
  const h = hoursOn(day, oh);
  const [allDay, setAllDay] = useState(false);
  const [start, setStart] = useState('13:00' >= h.start && '13:00' < h.end ? '13:00' : h.start);
  const [end, setEnd] = useState('13:30' > h.start && '13:30' <= h.end ? '13:30' : h.end);
  const [reason, setReason] = useState<UnavailabilityReason>('lunch');
  const [note, setNote] = useState('');
  const [tried, setTried] = useState(false);
  const name = people.find((p) => p.id === person)?.name ?? '';
  const [s, e] = allDay ? [h.start, h.end] : [start, end];
  const err = !day ? 'The pharmacy is closed every day shown.' : e <= s ? 'The end must be after the start.' : reason === 'other' && !note.trim() ? 'Say what it is, so the team knows.' : null;

  return (
    <Modal
      isOpen
      onClose={onClose}
      title="Add unavailability"
      subtitle="Breaks, training and meetings. No one can book that person then."
      width={520}
      footer={
        <>
          <Button label="Cancel" variant="secondary" onClick={onClose} />
          <Button
            label="Add"
            variant="primary"
            onClick={() => {
              if (err) return setTried(true);
              addUnavailability({ id: `un-new-${Date.now()}`, personId: person, start: `${day}T${s}:00`, end: `${day}T${e}:00`, reason, note: reason === 'other' ? note.trim() : null });
              toast(`${name} unavailable ${dayLabel(day)}, ${s} to ${e}: ${REASON[reason].toLowerCase()}`);
              onClose();
            }}
          />
        </>
      }
    >
      <div className="cx-od cx-od__step">
        <Selector label="Team member" value={person} onChange={(v: string) => setPerson(v)} options={people.map((p) => ({ value: p.id, label: p.name }))} width="20rem" />
        <Selector label="Day" value={day} onChange={(v: string) => setDay(v)} options={open.map((d) => ({ value: d, label: dayLabel(d) }))} width="20rem" />
        <CheckboxInput label="All day" value={allDay} onChange={(v: boolean) => setAllDay(v)} />
        {!allDay && (
          <div className="cx-ap__pair">
            <Selector label="Start" value={start} onChange={(v: string) => setStart(v)} options={times(h.start, h.end, 5)} width="9rem" />
            <Selector label="End" value={end} onChange={(v: string) => setEnd(v)} options={times(h.start, h.end, 5)} width="9rem" />
          </div>
        )}
        <Selector label="Reason" value={reason} onChange={(v: string) => setReason(v as UnavailabilityReason)} options={Object.entries(REASON).map(([value, label]) => ({ value, label }))} width="20rem" />
        {reason === 'other' && <TextInput label="What it is" value={note} onChange={(v: string) => setNote(v)} width="20rem" />}
        {tried && err && <p className="cx-od__err">{err}</p>}
      </div>
    </Modal>
  );
}

/* ---------------- Change for some dates: the usual shift and count stay; these dates differ ---------------- */

const WEEKDAY_KEYS: DayId[] = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const WEEK_CHIPS: [DayId, string][] = [
  ['mon', 'Mon'],
  ['tue', 'Tue'],
  ['wed', 'Wed'],
  ['thu', 'Thu'],
  ['fri', 'Fri'],
  ['sat', 'Sat'],
  ['sun', 'Sun'],
];
const datesBetween = (from: string, to: string) => {
  const out: string[] = [];
  for (let d = new Date(`${from}T00:00:00`); isoDay(d) <= to && out.length < 400; d = addDays(d, 1)) out.push(isoDay(d));
  return out;
};

export function ChangeDates({ rota, oh, first, today, onSave, onClose }: { rota: RotaSetup; oh: OpeningHours | null; first: string; today: string; onSave: (c: RotaChange, line: string) => void; onClose: () => void }) {
  const pharmacy = rota.mode === 'pharmacy';
  const [from, setFrom] = useState(first < today ? today : first);
  const [to, setTo] = useState(isoDay(addDays(new Date(`${first < today ? today : first}T00:00:00`), 6)));
  const [days, setDays] = useState<DayId[]>(WEEK_CHIPS.map(([d]) => d));
  const [useShift, setUseShift] = useState(true);
  const [shift, setShift] = useState<HoursValue>({ open: true, times: [{ start: rota.shift.start, end: rota.shift.end }] });
  const [useCount, setUseCount] = useState(false);
  const [count, setCount] = useState<number>(pharmacy ? (rota.perDay?.mon ?? 1) : 1);
  const [note, setNote] = useState('');
  const [tried, setTried] = useState(false);

  const dates = from && to && to >= from ? datesBetween(from, to).filter((d) => days.includes(WEEKDAY_KEYS[new Date(`${d}T00:00:00`).getDay()])) : [];
  const open = dates.filter((d) => hoursOn(d, oh).open);
  const outside = useShift ? open.filter((d) => { const h = hoursOn(d, oh); return shift.times.some((t) => t.start < h.start || t.end > h.end); }) : [];
  const err = !from || !to
    ? 'Choose the first and last date.'
    : from < today
      ? 'Choose today or a later date.'
      : to < from
        ? 'The last date must be on or after the first.'
        : days.length === 0
          ? 'Choose at least one day of the week.'
          : open.length === 0
            ? 'The pharmacy is closed on every date you chose.'
            : !useShift && !(pharmacy && useCount)
              ? pharmacy ? 'Turn on working hours or number of clinicians.' : 'Turn on working hours.'
              : useShift && hoursError(shift)
                ? hoursError(shift)!
                  : outside.length
                    ? `The pharmacy opens ${hoursText(hoursOn(outside[0], oh))} on ${dayLabel(outside[0])}.`
                    : pharmacy && useCount && !(count >= 1 && count <= 20)
                      ? 'Enter a number of clinicians from 1 to 20.'
                      : null;
  const range = formatRange({ from, to });
  const what = [useShift ? `working ${shift.times.map((t) => `${t.start} to ${t.end}`).join(' and ')}` : null, pharmacy && useCount ? `${count} ${count === 1 ? 'clinician' : 'clinicians'}` : null].filter(Boolean).join(', ');

  return (
    <Modal
      isOpen
      onClose={onClose}
      title="Change for some dates"
      subtitle="Your usual working hours and clinicians stay as they are. These dates use what you set here."
      width={600}
      footer={
        <>
          <Button label="Cancel" variant="secondary" onClick={onClose} />
          <Button
            label={open.length ? `Change ${open.length} ${open.length === 1 ? 'date' : 'dates'}` : 'Change dates'}
            variant="primary"
            onClick={() => {
              if (err) return setTried(true);
              onSave(
                { id: `rc${Date.now()}`, from, to, days, times: useShift ? shift.times : undefined, perDay: pharmacy && useCount ? count : undefined, note: note.trim(), by: pmUser.name, at: new Date().toISOString() },
                `${range}: ${what}`,
              );
              onClose();
            }}
          />
        </>
      }
    >
      <div className="cx-od cx-od__step">
        <div className="cx-ap__pair">
          <DateInput label="From" value={from as never} min={today as never} onChange={(v) => setFrom(String(v ?? ''))} />
          <DateInput label="To" value={to as never} min={(from || today) as never} onChange={(v) => setTo(String(v ?? ''))} />
        </div>
        <div className="cx-ap__chips" role="group" aria-label="Days of the week">
          <span className="cx-ap__chipslabel">On these days</span>
          {WEEK_CHIPS.map(([d, label]) => (
            <ToggleButton key={d} label={label} size="sm" isPressed={days.includes(d)} onPressedChange={(on) => setDays((x) => (on ? [...x, d] : x.filter((y) => y !== d)))} />
          ))}
        </div>
        <TextInput label="What it’s for (optional)" description="For example Christmas week. Shown on the rota." value={note} onChange={(v: string) => setNote(v)} />

        <Switch label="Different working hours" description="Fills in new shifts on these dates. Shifts already on the rota stay as they are." value={useShift} onChange={setUseShift} />
        {useShift && <HoursRow label="Working hours" noSwitch value={shift} onChange={setShift} words={{ on: 'Working', off: 'Off', offLine: '', starts: 'starts', ends: 'ends' }} />}

        {pharmacy && (
          <>
            <Switch label="Different number of clinicians" description="Sets how many online bookings patients can make on these dates." value={useCount} onChange={setUseCount} />
            {useCount && <NumberInput label="Clinicians each day" min={1} max={20} width="8rem" value={Number.isNaN(count) ? null : count} onChange={(v) => setCount(Number(v))} />}
          </>
        )}

        {!err && (
          <p className="cx-ap__hint">
            {open.length} open {open.length === 1 ? 'date' : 'dates'} from {range}
            {dates.length > open.length ? `, leaving out ${dates.length - open.length} closed` : ''}: {what}.
          </p>
        )}
        {(tried || outside.length > 0) && err && <p className="cx-od__err">{err}</p>}
      </div>
    </Modal>
  );
}
