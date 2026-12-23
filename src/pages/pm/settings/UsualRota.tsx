import { useState } from 'react';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { DateInput } from '@astryxdesign/core/DateInput';
import { Drawer, DrawerHeader } from '@astryxdesign/core/Drawer';
import { Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow } from '@astryxdesign/core/Table';
import type { AppointmentsPage as AppointmentsData, DayId, OpeningHours, PersonRota, RotaSetup, SettingsUser, WorkingDay } from '../../../types/contract';
import { errorStatus } from '../../../components/astryx/status';
import { HoursRow, hoursError } from '../../../components/settings/HoursRow';
import { Icon } from '../../../components/ui/Icon';
import { useRotaChanges } from '../../../lib/appointments';
import { hitByUsual, lastDate } from '../../../lib/people';
import { DAYS, outsideOpening, usualText } from '../../../lib/rooms';
import { TODAY, day, useSetting } from '../../../lib/settings';
import { useMock } from '../../../lib/useMock';
import { isClinical, roleNames } from '../../../lib/users';
import { Moves } from './RoomsSetup';
import { Block } from './frame';

const NOW = `${TODAY}T00:00:00`;
const WORDS = { on: 'Working', off: 'Not working', offLine: 'Not on the rota this day.', starts: 'starts', ends: 'ends' };

type Props = { v: RotaSetup; set: (fn: (x: RotaSetup) => RotaSetup) => void; hours: OpeningHours; branchId: string; toast: (t: string) => void };

/**
 * Each clinician's usual rota (Clinician led and Pharmacy led): a usual week that repeats from a date
 * until at most a year ahead. One day at a time is changed in the week below or in Appointments › Rota.
 */
export function UsualRotaBlock({ v, set, hours, branchId, toast }: Props) {
  const users = useSetting<SettingsUser[]>('users-and-roles', branchId);
  const appts = useMock<AppointmentsData>('appointments', branchId);
  const added = useRotaChanges();
  const team = (users.value ?? []).filter((u) => isClinical(u) && u.status === 'active' && !u.healthyaSupport);
  const [edit, setEdit] = useState<{ id: string; name: string } | null>(null);
  const last = lastDate(TODAY);

  return (
    <Block heading="Usual rota" help={`Each clinician’s usual week. It repeats every week until the date you set, up to a year ahead (${day(last)}). To change one day, click it in the week below.`}>
      {team.length === 0 ? (
        <p className="cx-set__help">No clinicians yet. Add them in Users and roles.</p>
      ) : (
        <div className="cx-rooms__table">
          <Table aria-label="Usual rota">
            <TableHeader>
              <TableRow>
                <TableHeaderCell>Clinician</TableHeaderCell>
                <TableHeaderCell>Usual week</TableHeaderCell>
                <TableHeaderCell>Repeats</TableHeaderCell>
                <TableHeaderCell>
                  <span className="cx-visually-hidden">Actions</span>
                </TableHeaderCell>
              </TableRow>
            </TableHeader>
            <TableBody>
              {team.map((u) => {
                const r = v.usualRota?.[u.id];
                const ended = r && r.until < TODAY;
                return (
                  <TableRow key={u.id}>
                    <TableCell>
                      <strong>{u.name}</strong>
                      <span className="cx-rooms__dates">{roleNames(u)}</span>
                    </TableCell>
                    <TableCell>{r ? <span className="cx-num">{usualText({ week: r.week } as never)}</span> : <span className="cx-rota__closed">No usual rota</span>}</TableCell>
                    <TableCell>
                      {r ? (
                        <span className={`cx-num ${ended ? 'cx-rooms__err' : ''}`}>
                          {r.from > TODAY ? `${day(r.from)} to ${day(r.until)}` : ended ? `Ended ${day(r.until)}` : `Until ${day(r.until)}`}
                        </span>
                      ) : (
                        '–'
                      )}
                    </TableCell>
                    <TableCell>
                      <span className="cx-rooms__acts">
                        <Button label={r ? 'Edit' : 'Set usual rota'} variant="secondary" size="sm" onClick={() => setEdit({ id: u.id, name: u.name })} />
                      </span>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      {edit && (
        <UsualDrawer
          pid={edit.id}
          name={edit.name}
          rota={v}
          hours={hours}
          added={[...(appts.data?.shifts ?? []), ...added.shifts]}
          rows={appts.data?.appointments ?? []}
          onClose={() => setEdit(null)}
          onDone={(next) => {
            set((x) => {
              const all = { ...x.usualRota };
              if (next) all[edit.id] = next;
              else delete all[edit.id];
              return { ...x, usualRota: all };
            });
            toast(next ? `Usual rota for ${edit.name} changed. Save to apply` : `Usual rota for ${edit.name} removed. Save to apply`);
            setEdit(null);
          }}
        />
      )}
    </Block>
  );
}

function UsualDrawer({ pid, name, rota, hours, added, rows, onClose, onDone }: { pid: string; name: string; rota: RotaSetup; hours: OpeningHours; added: import('../../../lib/appointments').Shift[]; rows: import('../../../types/contract').Appointment[]; onClose: () => void; onDone: (r: PersonRota | null) => void }) {
  const cur = rota.usualRota?.[pid];
  const last = lastDate(TODAY);
  const opening = (k: DayId) => hours.week.find((w) => w.day === k);
  const [d, setD] = useState<PersonRota>(
    cur ?? {
      from: TODAY,
      until: last,
      week: Object.fromEntries(DAYS.map(([k]) => [k, { open: false, times: opening(k)?.times.map((t) => ({ ...t })) ?? [{ start: '09:00', end: '17:00' }] }])),
    },
  );
  const [tried, setTried] = useState(false);
  const [removing, setRemoving] = useState(false);
  const dayOf = (k: DayId): WorkingDay => d.week[k] ?? { open: false, times: [{ ...(opening(k)?.times[0] ?? { start: '09:00', end: '17:00' }) }] };
  const putDay = (k: DayId, w: WorkingDay) => setD((x) => ({ ...x, week: { ...x.week, [k]: w } }));
  const openDays = DAYS.filter(([k]) => opening(k)?.open);

  const dayErr = (k: DayId) => (opening(k)?.open && dayOf(k).open ? (hoursError(dayOf(k)) ?? outsideOpening(dayOf(k), opening(k))) : null);
  const fromErr = !d.from ? 'Choose a start date.' : null;
  const untilErr = !d.until ? 'Choose an end date.' : d.until > last ? `Up to a year ahead: ${day(last)} at the latest.` : d.until < d.from ? 'Must be on or after the start date.' : null;
  const noDays = openDays.every(([k]) => !dayOf(k).open) ? 'Choose at least one working day.' : null;
  const clash = hitByUsual(pid, d, rota, hours, added, rows, NOW);
  const errors = [fromErr, untilErr, noDays, ...openDays.map(([k]) => dayErr(k))].filter(Boolean).length + (clash.length ? 1 : 0);
  const removeClash = cur ? hitByUsual(pid, null, rota, hours, added, rows, NOW) : [];

  return (
    <Drawer isOpen onOpenChange={(o) => !o && onClose()} side="end" width={720} label={`Usual rota for ${name}`}>
      <div className="cx-rooms__drawer">
        <DrawerHeader title={`Usual rota for ${name}`} subtitle="Repeats every week. Changes for one day go in the week view." onOpenChange={(o) => !o && onClose()} hasDivider />
        <div className="cx-rooms__body">
          <section className="cx-rooms__section" aria-labelledby="usual-week">
            <h3 id="usual-week">Usual week</h3>
            <p className="cx-set__help">Inside your opening hours. For a break, add another time and leave the gap.</p>
            {tried && noDays && <p className="cx-rooms__err">{noDays}</p>}
            {DAYS.map(([k, label], i) => {
              const oh = opening(k);
              if (!oh?.open)
                return (
                  <div key={k} className="cx-hours is-closed cx-rota__closedday" role="group" aria-label={label}>
                    <div className="cx-hours__day">
                      <span className="cx-hours__name">{label}</span>
                    </div>
                    <span className="cx-hours__closed">The pharmacy is closed.</span>
                  </div>
                );
              return (
                <div key={k} className="cx-rooms__day">
                  <HoursRow label={label} sub={`Pharmacy open ${oh.times.map((t) => `${t.start} to ${t.end}`).join(', ')}`} words={WORDS} value={dayOf(k)} problem={dayErr(k)} onChange={(w) => putDay(k, w)} />
                  {i > 0 && dayOf('mon').open && (
                    <button type="button" className="cx-link cx-rooms__same" onClick={() => putDay(k, { open: true, times: dayOf('mon').times.map((t) => ({ ...t })) })}>
                      Same as Monday
                    </button>
                  )}
                </div>
              );
            })}
          </section>

          <section className="cx-rooms__section">
            <div className="cx-rooms__pair">
              <DateInput label="Starts" value={d.from as never} min={TODAY as never} status={errorStatus(tried ? (fromErr ?? undefined) : undefined)} onChange={(x) => setD({ ...d, from: x ? String(x) : '' })} />
              <DateInput label="Repeats until" description={`Up to ${day(last)}`} value={d.until as never} min={d.from as never} max={last as never} status={errorStatus(untilErr ?? undefined)} onChange={(x) => setD({ ...d, until: x ? String(x) : '' })} />
            </div>
            <div>
              <Button label="Repeat for a year" variant="ghost" size="sm" icon={<Icon name="calendar-clock" size={12} />} onClick={() => setD({ ...d, until: last })} />
            </div>
          </section>

          {removing && removeClash.length > 0 && (
            <Banner status="error" title={`${name} has ${removeClash.length === 1 ? '1 booking' : `${removeClash.length} bookings`} on this rota. Move ${removeClash.length === 1 ? 'it' : 'them'} before removing it.`} description={<Moves list={removeClash} />} />
          )}
          {clash.length > 0 && (
            <Banner
              status="error"
              title={`${clash.length === 1 ? '1 of their bookings falls' : `${clash.length} of their bookings fall`} outside this rota. Move ${clash.length === 1 ? 'it' : 'them'} first.`}
              description={<Moves list={clash} />}
            />
          )}
        </div>
        <div className="cx-rooms__foot">
          {cur && (
            <Button
              label="Remove usual rota"
              variant="ghost"
              onClick={() => {
                if (removeClash.length) return setRemoving(true);
                onDone(null);
              }}
            />
          )}
          {tried && errors > 0 && <span className="cx-rooms__err">{errors === 1 ? 'Fix 1 thing to save.' : `Fix ${errors} things to save.`}</span>}
          <Button label="Cancel" variant="secondary" onClick={onClose} />
          <Button
            label="Save usual rota"
            variant="primary"
            onClick={() => {
              setTried(true);
              if (errors === 0) onDone(d);
            }}
          />
        </div>
      </div>
    </Drawer>
  );
}
