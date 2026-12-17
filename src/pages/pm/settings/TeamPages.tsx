import { Avatar } from '@astryxdesign/core/Avatar';
import { MoreMenu } from '@astryxdesign/core/MoreMenu';
import { RadioList, RadioListItem } from '@astryxdesign/core/RadioList';
import { Banner } from '@astryxdesign/core/Banner';
import { Icon } from '../../../components/ui/Icon';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { NumberInput } from '@astryxdesign/core/NumberInput';
import { Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow } from '@astryxdesign/core/Table';
import { TextInput } from '@astryxdesign/core/TextInput';
import { errorStatus } from '../../../components/astryx/status';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { RotaSetup, SettingsUser, TeamAlerts } from '../../../types/contract';
import { EmptyView } from '../../../components/ui/States';
import { TIMES, day, dayTime, num, text, ticked, useSetting } from '../../../lib/settings';
import { pmUser } from '../../../lib/sample';
import { Block, Dialog, Frame, Views, type PageProps } from './frame';
import { Selector } from '@astryxdesign/core/Selector';

/* ---------------- Users and roles ---------------- */

/** Sample role names and what each can do. The real mapping from today's roles is still to confirm. */
export const ROLES = [
  { id: 'manager', label: 'Manager', can: 'Everything in this portal for this branch.' },
  { id: 'prescriber', label: 'Pharmacist prescriber', can: 'Run consultations and prescribe in ConX.' },
  { id: 'pharmacist', label: 'Pharmacist', can: 'Run PGD consultations in ConX.' },
  { id: 'nurse', label: 'Nurse', can: "Run consultations they're trained for in ConX." },
  { id: 'hcsw', label: 'Healthcare support worker', can: 'Book patients and review questionnaires.' },
  { id: 'counter', label: 'Counter and support staff', can: 'Patients, orders and payments. No clinical records.' },
] as const;

const ABILITIES: [string, string[]][] = [
  ['Change settings and users', ['manager']],
  ['See patients, orders and payments', ['manager', 'prescriber', 'pharmacist', 'nurse', 'hcsw', 'counter']],
  ['Book patients in', ['manager', 'prescriber', 'pharmacist', 'nurse', 'hcsw', 'counter']],
  ['Review questionnaires', ['manager', 'prescriber', 'pharmacist', 'nurse', 'hcsw']],
  ['Run consultations in ConX', ['prescriber', 'pharmacist', 'nurse']],
  ['Prescribe in ConX', ['prescriber']],
  ['See clinical records', ['prescriber', 'pharmacist', 'nurse', 'hcsw']],
];

const roleLabel = (id: string) => ROLES.find((r) => r.id === id)?.label ?? 'Healthya support';
const STATUS = { active: { tone: 'success', label: 'Active' }, invited: { tone: 'info', label: 'Invited' }, deactivated: { tone: 'neutral', label: 'Deactivated' } } as const;
const COUNTRIES = [
  ['+44', 'United Kingdom (+44)'],
  ['+353', 'Ireland (+353)'],
  ['+33', 'France (+33)'],
  ['+34', 'Spain (+34)'],
  ['+91', 'India (+91)'],
  ['+92', 'Pakistan (+92)'],
] as const;

type Invite = { email: string; first: string; last: string; mobile: string; code: string; role: string };
const BLANK: Invite = { email: '', first: '', last: '', mobile: '', code: '+44', role: '' };

function RoleTable() {
  return (
    <Table verticalAlign="top">
      <TableHeader>
<TableRow isHeaderRow>
        <TableHeaderCell scope="col">Can</TableHeaderCell>
        {ROLES.map((r) => (
          <TableHeaderCell scope="col" key={r.id}>{r.label}</TableHeaderCell>
        ))}
      </TableRow>
</TableHeader>
      <TableBody>
        {ABILITIES.map(([what, who]) => (
          <TableRow key={what}>
            <TableCell>{what}</TableCell>
            {ROLES.map((r) => (
              <TableCell key={r.id}>{who.includes(r.id) ? <Badge variant="success" label="Yes" icon={<Icon name="check" size={12} />} /> : <span className="cx-set__muted">No</span>}</TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

export function UsersPage({ def, branchId }: PageProps) {
  const s = useSetting<SettingsUser[]>(def.id, branchId);
  const [view, setView] = useState<SettingsUser['status']>('active');
  const [inviting, setInviting] = useState(false);
  const [draft, setDraft] = useState<Invite>(BLANK);
  const [tried, setTried] = useState(false);
  const [country, setCountry] = useState(false);
  const [compare, setCompare] = useState(false);
  const [confirm, setConfirm] = useState<SettingsUser | null>(null);

  const all = s.value ?? [];
  const err: Partial<Record<keyof Invite, string>> = {};
  if (!/^\S+@\S+\.\S+$/.test(draft.email.trim())) err.email = 'Enter an email address.';
  else if (all.some((u) => u.email.toLowerCase() === draft.email.trim().toLowerCase())) err.email = 'Someone with this email is already on the list.';
  if (!draft.first.trim()) err.first = 'Enter a first name.';
  if (!draft.last.trim()) err.last = 'Enter a surname.';
  if (draft.mobile && draft.mobile.replace(/\D/g, '').length < 9) err.mobile = draft.code === '+44' ? 'Enter a UK mobile, like 07700 900123.' : 'Enter a mobile number.';
  if (!draft.role) err.role = 'Choose a role.';
  const show = (k: keyof Invite) => (tried ? err[k] : undefined);

  const openInvite = () => {
    setDraft(BLANK);
    setTried(false);
    setCountry(false);
    setInviting(true);
  };

  return (
    <Frame
      def={def}
      s={s}
      actions={
        <Button label="Invite user" variant="primary" icon={<Icon name="plus" size={14} />} onClick={openInvite} />
      }
    >
      {(users, { empty, toast }) => {
        const team = empty ? [] : users.filter((u) => !u.healthyaSupport);
        const support = users.find((u) => u.healthyaSupport);
        const rows = team.filter((u) => u.status === view);
        const sendInvite = () => {
          if (Object.keys(err).length) return setTried(true);
          const name = `${draft.first.trim()} ${draft.last.trim()}`;
          s.commit(
            (list) => [
              ...list,
              { id: `u${Date.now()}`, name, email: draft.email.trim(), mobile: draft.mobile ? `${draft.code} ${draft.mobile}` : '', role: draft.role, status: 'invited', lastSignedIn: null, healthyaSupport: false, ilm: null },
            ],
            `Invited ${name}`,
          );
          setInviting(false);
          setView('invited');
          toast(`Invite sent to ${draft.email.trim()}`);
        };
        const setStatus = (u: SettingsUser, status: SettingsUser['status'], what: string) => {
          s.commit((list) => list.map((x) => (x.id === u.id ? { ...x, status } : x)), `${what} ${u.name}`);
          toast(`${u.name} ${status === 'deactivated' ? 'deactivated' : 'reactivated'}`);
        };

        return (
          <>
            <div className="cx-set__card is-flush">
              <div className="cx-set__toolbar">
                <Views
                  label="Show users"
                  current={view}
                  onChange={(id) => setView(id as SettingsUser['status'])}
                  items={(['active', 'invited', 'deactivated'] as const).map((id) => ({ id, label: STATUS[id].label, count: team.filter((u) => u.status === id).length }))}
                />
                <button type="button" className="cx-link" onClick={() => setCompare(true)}>
                  Compare roles
                </button>
              </div>

              {rows.length === 0 ? (
                <EmptyView
                  compact
                  icon="users"
                  title={view === 'active' ? 'No active users yet' : view === 'invited' ? 'No invites waiting' : 'Nobody is deactivated'}
                  body={view === 'active' ? 'Invite your team so they can sign in.' : view === 'invited' ? 'People you invite show here until they sign in for the first time.' : 'Deactivated users show here. They can be reactivated at any time.'}
                />
              ) : (
                <Table verticalAlign="top" className="cx-users">
                  <TableHeader>
<TableRow isHeaderRow>
                    <TableHeaderCell scope="col">User</TableHeaderCell>
                    <TableHeaderCell scope="col">Role</TableHeaderCell>
                    <TableHeaderCell scope="col">iLM modules done</TableHeaderCell>
                    <TableHeaderCell scope="col">Last signed in</TableHeaderCell>
                    <TableHeaderCell scope="col">
                      <span className="cx-visually-hidden">Actions</span>
                    </TableHeaderCell>
                  </TableRow>
</TableHeader>
                  <TableBody>
                    {rows.map((u) => {
                      const me = u.name === pmUser.name;
                      return (
                        <TableRow key={u.id}>
                          <TableCell>
                            <span className="cx-set__user">
                              <span aria-hidden="true"><Avatar name={u.name} size="sm" /></span>
                              <span>
                                <span className="cx-set__strong">
                                  {u.name}
                                  {me && <span className="cx-set__muted"> (you)</span>}
                                </span>
                                <span className="cx-set__sub">{u.email}</span>
                              </span>
                            </span>
                          </TableCell>
                          <TableCell>
                            {me || u.status === 'deactivated' ? (
                              roleLabel(u.role)
                            ) : (
                              <span className="cx-set__cellfield">
                                <Selector label={`Role for ${u.name}`} isLabelHidden value={u.role} onChange={(role) => s.set((list) => list.map((x) => (x.id === u.id ? { ...x, role } : x)))} options={ROLES.map((r) => ({ value: r.id, label: r.label, details: r.can }))} />
                              </span>
                            )}
                          </TableCell>
                          <TableCell>
                            <span className="cx-num cx-set__nowrap">{u.ilm ? `${u.ilm.done} of ${u.ilm.total}` : <span className="cx-set__muted">Not started</span>}</span>
                          </TableCell>
                          <TableCell>
                            <span className="cx-num cx-set__nowrap">{u.lastSignedIn ? day(u.lastSignedIn) : <span className="cx-set__muted">Never</span>}</span>
                          </TableCell>
                          <TableCell>
                            {!me && (
                              <>
                                <MoreMenu label={`More actions for ${u.name}`} variant="ghost" size="sm" items={[
{ label: 'Send invite again', onClick: () => toast(`Invite sent again to ${u.email}`) },
{ label: 'Reactivate', onClick: () => setStatus(u, 'active', 'Reactivated') },
{ label: `${u.status === 'invited' ? 'Cancel invite' : 'Deactivate'}`, variant: 'destructive', onClick: () => setConfirm(u) },
]} />
                              </>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              )}

              {support && view === 'active' && (
                <div className="cx-set__support">
                  <span aria-hidden="true"><Avatar name="Healthya" size="sm" /></span>
                  <div>
                    <p className="cx-set__strong">
                      {support.name} <Badge variant="info" label="Healthya support" />
                    </p>
                    <p className="cx-set__sub">
                      Healthya adds this account so we can help you. It can't be edited or removed.
                      {support.lastSignedIn && <span className="cx-num"> Last signed in {dayTime(support.lastSignedIn)}.</span>}
                    </p>
                  </div>
                </div>
              )}
            </div>

            <Dialog open={inviting} onClose={() => setInviting(false)} heading="Invite user" footer={
<>
<Button label="Cancel" variant="secondary" onClick={() => setInviting(false)} />
<Button label="Send invite" variant="primary" onClick={sendInvite} />
</>
}>
              <div className="cx-set__form">
                <TextInput type="email" label="Email" description="The invite goes here. It lasts 7 days." value={draft.email} status={errorStatus(show('email'))} onChange={(e) => setDraft((d) => ({ ...d, email: text(e) }))} />
                <div className="cx-set__grid">
                  <TextInput label="First name" value={draft.first} status={errorStatus(show('first'))} onChange={(e) => setDraft((d) => ({ ...d, first: text(e) }))} />
                  <TextInput label="Surname" value={draft.last} status={errorStatus(show('last'))} onChange={(e) => setDraft((d) => ({ ...d, last: text(e) }))} />
                </div>
                <div className={country ? 'cx-set__grid' : undefined}>
                  {country && (
                    <Selector label="Country" value={draft.code} onChange={(code) => setDraft((d) => ({ ...d, code }))} options={COUNTRIES.map(([code, label]) => ({ value: code, label }))} />
                  )}
                  <TextInput
                    label="Mobile (optional)"
                    startIcon={<span className="cx-money-input__sign">{draft.code}</span>}
                    value={draft.mobile}
                    status={errorStatus(show('mobile'))}
                    onChange={(v) => setDraft((d) => ({ ...d, mobile: text(v) }))}
                  />
                </div>
                {!country && (
                  <button type="button" className="cx-link" onClick={() => setCountry(true)}>
                    Not a UK number? Change country
                  </button>
                )}
                <RadioList
                  label="Role"
                  description="What this person can do at this pharmacy."
                  status={errorStatus(show('role'))}
                  value={draft.role}
                  onChange={(role) => setDraft((d) => ({ ...d, role }))}
                >
                  {ROLES.map((r) => (
                    <RadioListItem key={r.id} value={r.id} label={r.label} description={r.can} />
                  ))}
                </RadioList>
                <button type="button" className="cx-link" onClick={() => setCompare(true)}>
                  Compare roles
                </button>
              </div>
            </Dialog>

            <Dialog open={compare} onClose={() => setCompare(false)} heading="What each role can do" size="large" footer={
<>
<Button label="Close" variant="primary" onClick={() => setCompare(false)} />
</>
}>
              <RoleTable />
            </Dialog>

            <Dialog open={confirm !== null} onClose={() => setConfirm(null)} heading={confirm?.status === 'invited' ? `Cancel the invite to ${confirm?.name}?` : `Deactivate ${confirm?.name ?? ''}?`} footer={
<>
<Button label="Keep" variant="secondary" onClick={() => setConfirm(null)} />
<Button label={`${confirm?.status === 'invited' ? 'Cancel invite' : 'Deactivate'}`} variant="destructive" onClick={() => {
                  if (confirm) setStatus(confirm, 'deactivated', confirm.status === 'invited' ? 'Cancelled the invite to' : 'Deactivated');
                  setConfirm(null);
                }} />
</>
}>
              <p className="cx-set__dialogtext">
                {confirm?.status === 'invited'
                  ? 'The link in their email stops working. You can invite them again later.'
                  : "They won't be able to sign in. Their past work stays on record, and you can reactivate them at any time."}
              </p>
            </Dialog>
          </>
        );
      }}
    </Frame>
  );
}

/* ---------------- Rota setup ---------------- */

const MODES = [
  { id: 'clinician', label: 'Clinician led', help: 'Each clinician manages their own calendar. Patients book a named clinician.' },
  { id: 'pharmacy', label: 'Pharmacy led', help: 'One shared shift pattern. Patients book a time and you decide who sees them.' },
  { id: 'rooms', label: 'Rooms', help: 'Patients book a room. Use this when the room, not the person, limits how many you can see.' },
] as const;

const CHANGES: Record<RotaSetup['mode'], string> = {
  clinician: 'Each clinician gets their own calendar. Shared shifts stop taking new bookings.',
  pharmacy: 'Clinicians share one calendar. Their own calendars stop taking new bookings.',
  rooms: 'New bookings are placed in a room. Set your rooms up below before you save.',
};

function TimeSelect({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <Selector label={label} value={value} onChange={onChange} options={TIMES.map((t) => ({ value: t, label: t }))} />
  );
}

export function RotaSetupPage({ def, branchId }: PageProps) {
  const s = useSetting<RotaSetup>(def.id, branchId);
  const v = s.value;
  const shiftError = v ? (v.shift.end <= v.shift.start ? 'The shift must end after it starts.' : v.shift.breakEnd <= v.shift.breakStart ? 'The break must end after it starts.' : null) : null;
  const errors = v ? (shiftError ? 1 : 0) + (v.mode === 'rooms' ? v.rooms.filter((r) => !r.name.trim() || !(r.capacity >= 1)).length + (v.rooms.length === 0 ? 1 : 0) : 0) : 0;

  return (
    <Frame def={def} s={s} errors={errors}>
      {(v) => (
        <>
          <Block heading="How you schedule" help="Choose the one that matches how your pharmacy works day to day.">
            <RadioList label="How you schedule" isLabelHidden value={v.mode} onChange={(mode) => s.set((x) => ({ ...x, mode: mode as RotaSetup['mode'] }))}>
              {MODES.map((m) => (
                <RadioListItem key={m.id} value={m.id} label={m.label} description={m.help} />
              ))}
            </RadioList>
            {s.saved && v.mode !== s.saved.mode && (
              <Banner status="warning" title={`Switching to ${MODES.find((m) => m.id === v.mode)?.label.toLowerCase()}`} description={`${CHANGES[v.mode]} Appointments already booked stay where they are.`} />
            )}
          </Block>

          {v.mode === 'rooms' && (
            <Block heading="Rooms" help="The rooms patients can be booked into.">
              {v.rooms.length === 0 && (
                <p className="cx-rule__error" role="alert" data-invalid="">
                  Add at least one room.
                </p>
              )}
              {v.rooms.map((r, i) => {
                const setRoom = (patch: Partial<RotaSetup['rooms'][number]>) => s.set((x) => ({ ...x, rooms: x.rooms.map((y, j) => (j === i ? { ...y, ...patch } : y)) }));
                return (
                  <div key={r.id} className="cx-set__row is-room">
                    <TextInput label="Room name" value={r.name} status={errorStatus(r.name.trim() ? undefined : 'Give the room a name.')} onChange={(e) => setRoom({ name: text(e) })} />
                    <TextInput label="Used for" description="The services this room can be used for." value={r.services} onChange={(e) => setRoom({ services: text(e) })} />
                    <NumberInput label="Patients at once" min={1} max={20} value={Number.isNaN(r.capacity) ? null : r.capacity} status={errorStatus(r.capacity >= 1 ? undefined : 'At least 1.')} onChange={(e) => setRoom({ capacity: num(e) })} />
                    <Button label={`Remove ${r.name || 'room'}`} isIconOnly variant="ghost" icon={<Icon name="trash" size={14} />} onClick={() => s.set((x) => ({ ...x, rooms: x.rooms.filter((_, j) => j !== i) }))} />
                  </div>
                );
              })}
              <div>
                <Button label="Add a room" variant="secondary" icon={<Icon name="plus" size={14} />} onClick={() => s.set((x) => ({ ...x, rooms: [...x.rooms, { id: `r${Date.now()}`, name: '', services: 'All services', capacity: 1 }] }))} />
              </div>
            </Block>
          )}

          <Block heading="Default shift" help="Filled in for you when you add a clinician to the rota. You can change it for each shift.">
            <div className="cx-set__grid is-four">
              <TimeSelect label="Starts" value={v.shift.start} onChange={(start) => s.set((x) => ({ ...x, shift: { ...x.shift, start } }))} />
              <TimeSelect label="Ends" value={v.shift.end} onChange={(end) => s.set((x) => ({ ...x, shift: { ...x.shift, end } }))} />
              <TimeSelect label="Break starts" value={v.shift.breakStart} onChange={(breakStart) => s.set((x) => ({ ...x, shift: { ...x.shift, breakStart } }))} />
              <TimeSelect label="Break ends" value={v.shift.breakEnd} onChange={(breakEnd) => s.set((x) => ({ ...x, shift: { ...x.shift, breakEnd } }))} />
            </div>
            {shiftError && (
              <p className="cx-rule__error" role="alert">
                {shiftError}
              </p>
            )}
          </Block>

          <p className="cx-set__note">
            The weekly rota itself is in <Link to="/pm/appointments" className="cx-link">Appointments</Link>. This page only sets how it works.
          </p>
        </>
      )}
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
                <EmptyView compact icon="users" title="No team members yet" body="Invite your team in Users and roles, then choose their alerts here." action={<Button label="Users and roles" variant="secondary" onClick={() => navigate('/pm/settings/users-and-roles')} />} />
              ) : (
                <Table verticalAlign="top">
                  <TableHeader>
<TableRow isHeaderRow>
                    <TableHeaderCell scope="col">Team member</TableHeaderCell>
                    {v.alerts.map((a) => (
                      <TableHeaderCell scope="col" key={a.id}>{a.label}</TableHeaderCell>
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
                            <CheckboxInput label={`${a.label} to ${p.name}`} isLabelHidden value={p.on.includes(a.id)} onChange={(e) => {
                                const on = ticked(e);
                                s.set((x) => ({ ...x, people: x.people.map((y) => (y.id === p.id ? { ...y, on: on ? [...y.on, a.id] : y.on.filter((id) => id !== a.id) } : y)) }));
                              }} />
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
