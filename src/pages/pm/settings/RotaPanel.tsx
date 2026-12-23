import { useMemo, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { Skeleton } from '@astryxdesign/core/Skeleton';
import type { AppointmentsPage as AppointmentsData, OpeningHours, RotaSetup, SettingsUser } from '../../../types/contract';
import { RotaGrid } from '../../../components/appointments/RotaGrid';
import { Icon } from '../../../components/ui/Icon';
import { ErrorView } from '../../../components/ui/States';
import { addDays, hoursOn, isoDay, mondayOf, rotaOn, useRotaChanges } from '../../../lib/appointments';
import { rotaShifts } from '../../../lib/people';
import { PersonDayEditor, putPersonDay } from '../../../components/appointments/PersonDayEditor';
import { formatRange } from '../../../lib/period';
import { TODAY, useSetting, weekdayDay } from '../../../lib/settings';
import { useMock } from '../../../lib/useMock';
import { isClinical, roleNames } from '../../../lib/users';
import { AddShift, AddUnavailability, CopyWeek } from '../appointments/RotaDialogs';
import { Block } from './frame';

const weekOf = (day: string) => Array.from({ length: 7 }, (_, i) => isoDay(addDays(new Date(`${mondayOf(day)}T00:00:00`), i)));

/**
 * The week's rota inside Rota setup, so the manager can put clinicians on it without leaving Settings.
 * The same grid and forms as Appointments › Rota, and the same records: a shift added here shows there.
 * Shifts save as soon as they are added, not with the save bar.
 */
export function RotaPanel({ rota, hours, branchId, commit, toast }: { rota: RotaSetup; hours: OpeningHours; branchId: string; commit: (fn: (x: RotaSetup) => RotaSetup, what: string) => void; toast: (t: string) => void }) {
  const { state, data, retry } = useMock<AppointmentsData>('appointments', branchId);
  const users = useSetting<SettingsUser[]>('users-and-roles', branchId);
  const added = useRotaChanges();
  const [date, setDate] = useState(TODAY);
  const [dialog, setDialog] = useState<null | 'add-shift' | 'add-away' | 'copy-week'>(null);

  const week = weekOf(date);
  const lastWeek = week.map((d) => isoDay(addDays(new Date(`${d}T00:00:00`), -7)));
  const team = (users.value ?? []).filter((u) => isClinical(u) && u.status === 'active' && !u.healthyaSupport);
  const handAdded = useMemo(() => [...(data?.shifts ?? []), ...added.shifts], [data, added.shifts]);
  // Usual rotas, changes for one day and shifts added by hand, for the week on screen
  const shifts = rotaShifts(rota, hours, handAdded, team.map((u) => u.id), week[0], week[6]);
  const away = useMemo(() => [...(data?.unavailability ?? []), ...added.blocks], [data, added.blocks]);
  const people = team.map((u) => ({ id: u.id, name: u.name }));
  const loading = state === 'loading' || users.state === 'loading';

  return (
    <Block
      heading="Rota week by week"
      help="The usual rota filled in, week by week. Click a day to change it for that day only. Changes save straight away and show in Appointments too."
    >
      <div className="cx-rota__panelbar">
        <div className="cx-rota__panelnav">
          <Button label="This week" variant="secondary" size="sm" onClick={() => setDate(TODAY)} />
          <Button label="Previous week" isIconOnly icon={<Icon name="angle-left" size={12} />} variant="ghost" size="sm" onClick={() => setDate(isoDay(addDays(new Date(`${date}T00:00:00`), -7)))} />
          <Button label="Next week" isIconOnly icon={<Icon name="angle-right" size={12} />} variant="ghost" size="sm" onClick={() => setDate(isoDay(addDays(new Date(`${date}T00:00:00`), 7)))} />
          <strong className="cx-num">{formatRange({ from: week[0], to: week[6] })}</strong>
        </div>
        <div className="cx-rota__panelnav">
          <Button label="Copy last week" variant="secondary" size="sm" icon={<Icon name="copy-alt" size={12} />} onClick={() => setDialog('copy-week')} />
          <Button label="Add time away" variant="secondary" size="sm" icon={<Icon name="calendar-xmark" size={12} />} onClick={() => setDialog('add-away')} />
          <Button label="Add shift" variant="primary" size="sm" icon={<Icon name="time-add" size={12} />} isDisabled={people.length === 0} onClick={() => setDialog('add-shift')} />
        </div>
      </div>

      {state === 'error' ? (
        <ErrorView what="the rota" onRetry={retry} compact />
      ) : loading ? (
        <Skeleton height={240} />
      ) : people.length === 0 ? (
        <p className="cx-set__help">No clinicians yet. Add them in Users and roles, then put them on the rota here.</p>
      ) : (
        <RotaGrid
          rows={team.map((u) => ({ id: u.id, name: u.name, role: roleNames(u) }))}
          days={week}
          shifts={shifts}
          away={away}
          oh={hours}
          need={
            rota.mode === 'pharmacy'
              ? (d) => {
                  const r = rotaOn(d, rota, hours);
                  const on = new Set(shifts.filter((x) => x.date === d).map((x) => x.personId)).size;
                  return r.perDay == null ? null : { need: r.perDay, on, changed: !!r.countChanged || r.weekChanged };
                }
              : undefined
          }
          booked={(pid, d) => (data?.appointments ?? []).filter((a) => a.clinician?.id === pid && a.start.startsWith(d) && a.status !== 'cancelled').length}
          edit={{
            locked: (d) => d < TODAY || !hoursOn(d, hours).open,
            changed: (pid, d) => !!rota.personDays?.[d]?.[pid],
            label: (name, d) => `${name}, ${weekdayDay(d)}`,
            render: (pid, d, close) => (
              <PersonDayEditor
                pid={pid}
                name={team.find((u) => u.id === pid)?.name ?? ''}
                day={d}
                rota={rota}
                oh={hours}
                added={handAdded}
                rows={data?.appointments ?? []}
                now={`${TODAY}T00:00:00`}
                inSettings
                onCancel={close}
                onSave={(change, done) => {
                  commit((x) => putPersonDay(x, d, pid, change), done);
                  close();
                  toast(done);
                }}
              />
            ),
          }}
        />
      )}

      {dialog === 'add-shift' && <AddShift people={people} days={week} oh={hours} rota={rota} shifts={shifts} onClose={() => setDialog(null)} toast={toast} />}
      {dialog === 'copy-week' && <CopyWeek from={lastWeek} to={week} shifts={shifts} oh={hours} onClose={() => setDialog(null)} toast={toast} />}
      {dialog === 'add-away' && <AddUnavailability people={people} days={week} first={week[0]} oh={hours} onClose={() => setDialog(null)} toast={toast} />}
    </Block>
  );
}
