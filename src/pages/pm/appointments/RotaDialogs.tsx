import { useState } from 'react';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { Selector } from '@astryxdesign/core/Selector';
import { TextInput } from '@astryxdesign/core/TextInput';
import type { Appointment, OpeningHours, RotaSetup, UnavailabilityReason } from '../../../types/contract';
import { Modal } from '../../../components/astryx/Modal';
import { formatRange } from '../../../lib/period';
import { pmUser } from '../../../lib/sample';
import { REASON, addDays, addShifts, addUnavailability, changeAppointment, fmtWeekday, fmtWhen, hm, hoursOn, isoDay, minutesOf, planAssign, type Block, type Shift } from '../../../lib/appointments';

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

export function AddShift({ people, days, oh, defaults, shifts, onClose, toast }: { people: Person[]; days: string[]; oh: OpeningHours | null; defaults: RotaSetup['shift'] | null; shifts: Shift[]; onClose: () => void; toast: (t: string) => void }) {
  const open = days.filter((d) => hoursOn(d, oh).open);
  const [person, setPerson] = useState(people[0]?.id ?? '');
  const [day, setDay] = useState(open[0] ?? '');
  const h = hoursOn(day, oh);
  const clip = (t: string | undefined, fallback: string) => (t && t >= h.start && t <= h.end ? t : fallback);
  const [start, setStart] = useState(clip(defaults?.start, h.start));
  const [end, setEnd] = useState(clip(defaults?.end, h.end));
  const [tried, setTried] = useState(false);
  const name = people.find((p) => p.id === person)?.name ?? '';
  const clash = shifts.find((s) => s.personId === person && s.date === day && s.start < end && s.end > start);
  const err = !day ? 'The pharmacy is closed every day this week.' : end <= start ? 'The end must be after the start.' : clash ? `${name} already has a shift then, ${clash.start} to ${clash.end}.` : null;

  return (
    <Modal
      isOpen
      onClose={onClose}
      title="Add shift"
      subtitle="Bookings can be made in a shift, inside opening hours."
      width={520}
      footer={
        <>
          <Button label="Cancel" variant="secondary" onClick={onClose} />
          <Button
            label="Add shift"
            variant="primary"
            onClick={() => {
              if (err) return setTried(true);
              addShifts([{ personId: person, date: day, start, end }]);
              toast(`Shift added: ${name}, ${dayLabel(day)}, ${start} to ${end}`);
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
            const n = hoursOn(v, oh);
            setStart((s) => (s >= n.start && s <= n.end ? s : n.start));
            setEnd((e) => (e >= n.start && e <= n.end ? e : n.end));
          }}
          options={open.map((d) => ({ value: d, label: `${dayLabel(d)} · open ${hoursOn(d, oh).start} to ${hoursOn(d, oh).end}` }))}
          width="20rem"
        />
        <div className="cx-ap__pair">
          <Selector label="Start" value={start} onChange={(v: string) => setStart(v)} options={times(h.start, h.end)} width="9rem" />
          <Selector label="End" value={end} onChange={(v: string) => setEnd(v)} options={times(h.start, h.end)} width="9rem" />
        </div>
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
