import { Banner } from '@astryxdesign/core/Banner';
import { Icon } from '../../../components/ui/Icon';
import { Button } from '@astryxdesign/core/Button';
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { NumberInput } from '@astryxdesign/core/NumberInput';
import { Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow } from '@astryxdesign/core/Table';
import { errorStatus } from '../../../components/astryx/status';
import { Link, useNavigate } from 'react-router-dom';
import type { DayId, OpeningHours, RotaSetup, TeamAlerts, WorkingDay } from '../../../types/contract';
import { Badge } from '@astryxdesign/core/Badge';
import { useState } from 'react';
import { EmptyView } from '../../../components/ui/States';
import { TODAY, day, num, ticked, useSetting, weekdayDay } from '../../../lib/settings';
import { addDays, hoursOn, isoDay, mondayOf } from '../../../lib/appointments';
import { HoursRow, hoursError } from '../../../components/settings/HoursRow';
import { ChoiceCards } from '../../../components/ui/ChoiceCards';
import { RotaPanel } from './RotaPanel';
import { RoomsBlock, RoomsPanel } from './RoomsSetup';
import { UsualRotaBlock } from './UsualRota';
import { Block, Dialog, Frame, type PageProps } from './frame';
import { Selector } from '@astryxdesign/core/Selector';

/* ---------------- Rota setup ---------------- */

const MODES = [
  { id: 'clinician', label: 'Clinician led', icon: 'user-md', card: 'Patients book a named clinician. You or the clinician set their hours.' },
  { id: 'pharmacy', label: 'Pharmacy led', icon: 'users', card: 'Patients book a time. ConX shares the bookings out to whoever is working.' },
  { id: 'rooms', label: 'Rooms', icon: 'door-open', card: 'Patients book a room. Use this when rooms, not people, limit how many you can see.' },
] as const;
export const rotaModeName = (m: RotaSetup['mode']) => MODES.find((x) => x.id === m)!.label;

/** How each way works, in the order it happens, and who can set hours. */
const HOW: Record<RotaSetup['mode'], { steps: string[]; who?: [string, string][] }> = {
  clinician: {
    steps: ['Patients can only book a clinician who has hours that day.', 'The booking belongs to that clinician straight away, so nothing is ever left without a clinician.'],
    who: [
      ['You', 'Put clinicians on the rota below or in Appointments › Rota, any time the pharmacy is open.'],
      ['Clinicians, in ConX', 'Add their own hours and time away. They can’t change or remove hours you added.'],
    ],
  },
  pharmacy: {
    steps: [
      'Patients book a time online, before any names are on the rota. The booking has no clinician yet.',
      'You put named clinicians on the rota in Appointments › Rota.',
      'At about 5am ConX shares that day’s bookings out evenly, within each clinician’s hours.',
      'Bookings made after 5am wait for you to assign them in the calendar.',
    ],
    who: [
      ['You', 'Add, change and remove anyone’s hours.'],
      ['Clinicians, in ConX', 'Add hours only on days you haven’t filled, and add time away. They can’t change hours already there.'],
    ],
  },
  rooms: {
    steps: ['Patients pick a service and a time; ConX offers only times when a room that takes that service is free.', 'The booking goes into the first free room. Each room sees one patient at a time.'],
    who: [['You', 'Set each room’s usual week below, and close a room for a day or a few hours week by week.']],
  },
};

const WEEK: [DayId, string][] = [
  ['mon', 'Monday'],
  ['tue', 'Tuesday'],
  ['wed', 'Wednesday'],
  ['thu', 'Thursday'],
  ['fri', 'Friday'],
  ['sat', 'Saturday'],
  ['sun', 'Sunday'],
];

type Opening = { open: boolean; times: { start: string; end: string }[] };
const WORK_WORDS = { on: 'Working', off: 'No shifts', offLine: 'No one works this day.', starts: 'starts', ends: 'ends' };

/** A weekday's usual working hours: the ones set, or else the opening hours. */
const usualDay = (v: RotaSetup, d: DayId, oh: Opening | undefined): WorkingDay => v.hoursByDay?.[d] ?? { open: !!oh?.open, times: oh?.times.length ? oh.times.map((t) => ({ ...t })) : [{ start: '09:00', end: '17:00' }] };

/** Working hours must sit inside the opening hours of that day. */
function outsideOpening(w: WorkingDay, oh: Opening | undefined) {
  if (!w.open || !oh?.open || !oh.times.length) return null;
  const opens = oh.times[0].start;
  const closes = oh.times[oh.times.length - 1].end;
  if (w.times.some((t) => t.start < opens)) return `The pharmacy opens at ${opens}.`;
  if (w.times.some((t) => t.end > closes)) return `The pharmacy closes at ${closes}.`;
  return null;
}
const dayProblem = (w: WorkingDay, oh: Opening | undefined) => (oh?.open ? (hoursError(w) ?? outsideOpening(w, oh)) : null);

/** Mondays from this week on, for the week picker. */
const mondays = (n: number) => {
  const first = mondayOf(TODAY);
  return Array.from({ length: n }, (_, i) => isoDay(addDays(new Date(`${first}T00:00:00`), i * 7)));
};

const perDayProblem = (n: number | null | undefined) => (n == null ? null : !(n >= 1 && n <= 20) ? 'Enter a number from 1 to 20.' : null);

/** Fields that stop a save. An open day with no clinicians is a warning, not an error. */
export function rotaErrors(v: RotaSetup, hours: OpeningHours) {
  return (
    (v.mode === 'pharmacy'
      ? WEEK.filter(([d]) => dayProblem(usualDay(v, d, hours.week.find((w) => w.day === d)), hours.week.find((w) => w.day === d))).length +
        Object.entries(v.weeks ?? {})
          .filter(([mon]) => mon >= mondayOf(TODAY))
          .reduce((n, [mon, wk]) => n + WEEK.filter(([d], i) => wk.hours[d] && dayProblem(wk.hours[d]!, hoursOn(isoDay(addDays(new Date(`${mon}T00:00:00`), i)), hours))).length, 0)
      : 0) +
    (v.mode === 'pharmacy' ? WEEK.filter(([d]) => perDayProblem(v.perDay?.[d])).length : 0) +
    (v.mode === 'rooms' ? v.rooms.filter((r) => !r.name.trim()).length + (v.rooms.some((r) => r.inUse) ? 0 : 1) : 0)
  );
}

/** How you run the rota, clinicians each day (Pharmacy led), rooms (Rooms) and the usual shift times. */
export function RotaSections({ v, saved, hours, set, commit, branchId, toast }: { v: RotaSetup; saved: RotaSetup['mode']; hours: OpeningHours; set: (fn: (x: RotaSetup) => RotaSetup) => void; commit: (fn: (x: RotaSetup) => RotaSetup, what: string) => void; branchId: string; toast: (t: string) => void }) {
  const [pending, setPending] = useState<RotaSetup['mode'] | null>(null);
  const [week, setWeek] = useState('usual');
  const changedWeek = week === 'usual' ? null : (v.weeks?.[week] ?? null);
  const dateOf = (i: number) => isoDay(addDays(new Date(`${week}T00:00:00`), i));
  const openingOf = (d: DayId, i: number): Opening | undefined => (week === 'usual' ? hours.week.find((w) => w.day === d) : hoursOn(dateOf(i), hours));
  const workOf = (x: RotaSetup, d: DayId) => (week !== 'usual' && x.weeks?.[week]?.hours[d]) || usualDay(x, d, hours.week.find((w) => w.day === d));
  const countOf = (x: RotaSetup, d: DayId) => (week !== 'usual' && x.weeks?.[week] && d in x.weeks[week].perDay ? (x.weeks[week].perDay[d] ?? null) : (x.perDay?.[d] ?? null));
  const putWork = (d: DayId, w: WorkingDay) =>
    set((x) =>
      week === 'usual'
        ? { ...x, hoursByDay: { ...x.hoursByDay, [d]: w } }
        : { ...x, weeks: { ...x.weeks, [week]: { hours: { ...x.weeks?.[week]?.hours, [d]: w }, perDay: { ...x.weeks?.[week]?.perDay } } } },
    );
  const putCount = (d: DayId, n: number | null) =>
    set((x) =>
      week === 'usual'
        ? { ...x, perDay: { ...x.perDay, [d]: n } }
        : { ...x, weeks: { ...x.weeks, [week]: { hours: { ...x.weeks?.[week]?.hours }, perDay: { ...x.weeks?.[week]?.perDay, [d]: n } } } },
    );
  const workingDays = WEEK.map(([d, name], i) => ({ d, name, i, oh: openingOf(d, i) })).filter((x) => x.oh?.open && workOf(v, x.d).open);
  const empty = workingDays.filter((x) => countOf(v, x.d) == null).map((x) => [x.d, x.name] as [DayId, string]);
  const upcoming = (v.changes ?? []).filter((ch) => ch.to >= TODAY).sort((a, b) => a.from.localeCompare(b.from));

  return (
    <>
      <Block heading="How you run the rota" help="Who patients book, and who can set clinicians’ hours.">
        <ChoiceCards
          label="How you run the rota"
          columns={3}
          value={v.mode}
          onChange={(m) => setPending(m as RotaSetup['mode'])}
          options={MODES.map((m) => ({ id: m.id, label: m.label, help: m.card, icon: m.icon, tag: m.id === saved ? <Badge variant="neutral" label="In use now" /> : undefined }))}
        />
        <div className="cx-rota__how">
          <h4>How {rotaModeName(v.mode).toLowerCase()} works</h4>
          <ol>
            {HOW[v.mode].steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          {HOW[v.mode].who && (
            <dl>
              {HOW[v.mode].who!.map(([who, can]) => (
                <div key={who}>
                  <dt>{who}</dt>
                  <dd>{can}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      </Block>

      {v.mode === 'pharmacy' && (
        <Block
          heading="Working hours"
          help={
            v.mode === 'pharmacy'
              ? 'When clinicians usually work, and how many, day by day. The hours fill in when you add someone to the rota. Patients can book online as soon as a day has clinicians, before any names are on the rota.'
              : 'When clinicians usually work, day by day. The hours fill in when you add someone to the rota, and you can change them for that shift.'
          }
        >
          <div className="cx-rota__weekpick">
            <Selector
              label="Week"
              width="18rem"
              value={week}
              onChange={setWeek}
              options={[
                { value: 'usual', label: 'Every week (usual)' },
                ...mondays(12).map((m) => ({ value: m, label: `Week of ${weekdayDay(m)}${v.weeks?.[m] ? ' · changed' : ''}` })),
              ]}
            />
            {week !== 'usual' && changedWeek && (
              <Button
                label="Use the usual hours this week"
                variant="secondary"
                onClick={() =>
                  set((x) => {
                    const rest = { ...x.weeks };
                    delete rest[week];
                    return { ...x, weeks: rest };
                  })
                }
              />
            )}
          </div>
          {week !== 'usual' && (
            <Banner
              status="info"
              title={changedWeek ? `The week of ${weekdayDay(week)} has its own hours.` : `The week of ${weekdayDay(week)} uses the usual hours.`}
              description="Changes here are for this week only. Every other week keeps the usual hours."
            />
          )}
          {v.mode === 'pharmacy' && empty.length > 0 && (
            <Banner
              status="warning"
              title={empty.length === 1 ? `${empty[0][1]} has no clinicians, so patients can’t book.` : `${empty.length} working days have no clinicians, so patients can’t book on them.`}
              description="Enter a number for every day someone works."
            />
          )}
          <div className="cx-hours__list">
            {WEEK.map(([d, name], i) => {
              const oh = openingOf(d, i);
              const sub = week === 'usual' ? (oh?.open ? `Open ${oh.times.map((t) => `${t.start} to ${t.end}`).join(', ')}` : undefined) : `${weekdayDay(dateOf(i))}${oh?.open ? ` · open ${oh.times.map((t) => `${t.start} to ${t.end}`).join(', ')}` : ''}`;
              if (!oh?.open)
                return (
                  <div key={d} className="cx-hours is-closed cx-rota__closedday" role="group" aria-label={name}>
                    <div className="cx-hours__day">
                      <span className="cx-hours__name">{name}</span>
                      {sub && <span className="cx-hours__sub cx-num">{sub}</span>}
                    </div>
                    <span className="cx-hours__closed">{week === 'usual' ? 'The pharmacy is closed.' : ((oh as { why?: string | null } | undefined)?.why ?? 'The pharmacy is closed.')}</span>
                  </div>
                );
              const w = workOf(v, d);
              const n = countOf(v, d);
              return (
                <HoursRow
                  key={`${week}-${d}`}
                  label={name}
                  sub={sub}
                  words={WORK_WORDS}
                  value={w}
                  problem={outsideOpening(w, oh)}
                  onChange={(next) => putWork(d, next)}
                  extra={
                    v.mode === 'pharmacy' && w.open ? (
                      <span className="cx-rota__clin">
                        <NumberInput label={`Clinicians on ${name}`} isLabelHidden min={1} max={20} width="5rem" value={n} status={errorStatus(perDayProblem(n))} onChange={(e) => {
                          const val = num(e);
                          putCount(d, Number.isNaN(val) ? null : val);
                        }} />
                        <span>{n === 1 ? 'clinician' : 'clinicians'}</span>
                        {n == null && <span className="cx-rota__nobook">No online bookings</span>}
                      </span>
                    ) : undefined
                  }
                />
              );
            })}
          </div>
          <div>
            <Button
              label="Copy Monday to all open days"
              variant="ghost"
              icon={<Icon name="copy-alt" size={14} />}
              onClick={() => {
                const mon = workOf(v, 'mon');
                WEEK.forEach(([d], i) => {
                  if (d !== 'mon' && openingOf(d, i)?.open) {
                    putWork(d, { open: mon.open, times: mon.times.map((t) => ({ ...t })) });
                    if (v.mode === 'pharmacy') putCount(d, countOf(v, 'mon'));
                  }
                });
              }}
            />
          </div>
          {week === 'usual' && <p className="cx-set__help">To change one week, pick it above. For a few dates, such as Christmas week, you can also use Change for some dates in Appointments › Rota.</p>}
        </Block>
      )}

      {v.mode !== 'rooms' && <UsualRotaBlock v={v} set={set} hours={hours} branchId={branchId} toast={toast} />}
      {v.mode !== 'rooms' && <RotaPanel rota={v} hours={hours} branchId={branchId} commit={commit} toast={toast} />}

      {v.mode === 'rooms' && <RoomsBlock v={v} set={set} hours={hours} branchId={branchId} toast={toast} />}
      {v.mode === 'rooms' && <RoomsPanel v={v} hours={hours} branchId={branchId} commit={commit} toast={toast} />}

      {v.mode === 'pharmacy' && (
        <Block heading="Changes for particular dates" help="Dates changed in Appointments › Rota. The usual hours above stay as they are.">
          {upcoming.length === 0 ? (
            <p className="cx-set__help">No changes coming up.</p>
          ) : (
            <ul className="cx-rota__changes">
              {upcoming.map((ch) => (
                <li key={ch.id}>
                  <strong>{ch.note || 'Changed dates'}</strong>
                  <span className="cx-num">{day(ch.from) === day(ch.to) ? day(ch.from) : `${day(ch.from)} to ${day(ch.to)}`}</span>
                  <span>
                    {[ch.times?.length ? `Working ${ch.times.map((t) => `${t.start} to ${t.end}`).join(' and ')}` : null, v.mode === 'pharmacy' && ch.perDay != null ? `${ch.perDay} ${ch.perDay === 1 ? 'clinician' : 'clinicians'} a day` : null].filter(Boolean).join(' · ') || 'Nothing for this way of running the rota'}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <div>
            <Link to="/pm/appointments?view=rota" className="cx-link">
              Change for some dates in Appointments › Rota
            </Link>
          </div>
        </Block>
      )}

      <p className="cx-set__note">
        The same rota is in Appointments, beside the calendar.{' '}
        <Link to="/pm/appointments?view=rota" className="cx-link">
          Open it in Appointments
        </Link>
      </p>

      <Dialog
        open={pending !== null}
        onClose={() => setPending(null)}
        heading={pending ? `Switch from ${rotaModeName(v.mode)} to ${rotaModeName(pending)}?` : ''}
        footer={
          <>
            <Button label={`Keep ${rotaModeName(v.mode).toLowerCase()}`} variant="secondary" onClick={() => setPending(null)} />
            <Button
              label={pending ? `Switch to ${rotaModeName(pending).toLowerCase()}` : 'Switch'}
              variant="primary"
              onClick={() => {
                if (pending) set((x) => ({ ...x, mode: pending }));
                setPending(null);
              }}
            />
          </>
        }
      >
        {pending && (
          <div className="cx-rota__confirm">
            <p className="cx-set__dialogtext">Your {rotaModeName(v.mode).toLowerCase()} set-up is kept, and you can switch back.</p>
            <p className="cx-set__dialogtext">Bookings already made stay as they are. New bookings use the new way. Nothing changes until you save.</p>
          </div>
        )}
      </Dialog>
    </>
  );
}

/** Settings › Rota setup: set once. Reads opening hours so the usual shift times stay inside them. */
export function RotaSetupPage({ def, branchId }: PageProps) {
  const s = useSetting<RotaSetup>(def.id, branchId);
  const oh = useSetting<OpeningHours>('opening-hours', branchId);
  const hours = oh.value;
  const switched = s.value && s.saved && s.value.mode !== s.saved.mode ? s.value.mode : null;
  const errors = s.value && hours ? rotaErrors(s.value, hours) : 0;

  return (
    <Frame
      def={def}
      s={s}
      errors={errors}
      savedText={() => (switched ? `Rota set to ${rotaModeName(switched)}` : `${def.title} saved`)}
      saveWhat={() => (switched ? `Rota set to ${rotaModeName(switched)}` : 'Changed')}
    >
      {(v, ctx) => (hours ? <RotaSections v={v} saved={s.saved?.mode ?? v.mode} hours={hours} set={(fn) => s.set(fn)} commit={(fn, what) => s.commit(fn, what)} branchId={branchId} toast={(t) => ctx.toast(t)} /> : null)}
    </Frame>
  );
}

/* ---------------- Team alerts ---------------- */

export function TeamAlertsPage({ def, branchId }: PageProps) {
  const s = useSetting<TeamAlerts>(def.id, branchId);
  const navigate = useNavigate();
  return (
    <Frame def={def} s={s}>
      {(v, { empty }) => {
        const people = empty ? [] : v.people;
        const nobody = v.alerts.filter((a) => !people.some((p) => p.on.includes(a.id)));
        return (
          <>
            {people.length > 0 && nobody.length > 0 && (
              <Banner status="warning" title={`Nobody gets ${nobody.map((a) => a.label.toLowerCase()).join(' or ')}`} description="Tick at least one person, or these alerts go unseen." />
            )}
            <div className="cx-set__card is-flush">
              <div className="cx-set__toolbar">
                <p className="cx-set__help">Alerts go by email. Tick who gets each one.</p>
              </div>
              {people.length === 0 ? (
                <EmptyView
                  compact
                  icon="users"
                  title="No team members yet"
                  body="Invite your team in Users and roles, then choose their alerts here."
                  action={<Button label="Users and roles" variant="secondary" onClick={() => navigate('/pm/settings/users-and-roles')} />}
                />
              ) : (
                <Table verticalAlign="top">
                  <TableHeader>
                    <TableRow isHeaderRow>
                      <TableHeaderCell scope="col">Team member</TableHeaderCell>
                      {v.alerts.map((a) => (
                        <TableHeaderCell scope="col" key={a.id}>
                          {a.label}
                        </TableHeaderCell>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {people.map((p) => (
                      <TableRow key={p.id}>
                        <TableCell>
                          <span className="cx-set__strong">{p.name}</span>
                          <span className="cx-set__sub">{p.role}</span>
                        </TableCell>
                        {v.alerts.map((a) => (
                          <TableCell key={a.id}>
                            <CheckboxInput
                              label={`${a.label} to ${p.name}`}
                              isLabelHidden
                              value={p.on.includes(a.id)}
                              onChange={(e) => {
                                const on = ticked(e);
                                s.set((x) => ({
                                  ...x,
                                  people: x.people.map((y) =>
                                    y.id === p.id
                                      ? {
                                          ...y,
                                          on: on ? [...y.on, a.id] : y.on.filter((id) => id !== a.id),
                                        }
                                      : y,
                                  ),
                                }));
                              }}
                            />
                          </TableCell>
                        ))}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </div>
            <Block heading="What each alert is">
              <dl className="cx-set__preview">
                {v.alerts.map((a) => (
                  <div key={a.id}>
                    <dt>{a.label}</dt>
                    <dd>{a.help}</dd>
                  </div>
                ))}
              </dl>
            </Block>
          </>
        );
      }}
    </Frame>
  );
}
