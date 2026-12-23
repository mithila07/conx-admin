import { Avatar } from '@astryxdesign/core/Avatar';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { MoreMenu } from '@astryxdesign/core/MoreMenu';
import { RadioList, RadioListItem } from '@astryxdesign/core/RadioList';
import { Selector } from '@astryxdesign/core/Selector';
import { Switch } from '@astryxdesign/core/Switch';
import { Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow } from '@astryxdesign/core/Table';
import { TextInput } from '@astryxdesign/core/TextInput';
import { useState } from 'react';
import type { SettingsUser } from '../../../types/contract';
import { errorStatus } from '../../../components/astryx/status';
import { UserLogs } from '../../../components/settings/UserLogs';
import { Icon } from '../../../components/ui/Icon';
import { EmptyView } from '../../../components/ui/States';
import { pmUser } from '../../../lib/sample';
import { TODAY, day, text, useSetting } from '../../../lib/settings';
import { CLINICAL_ROLES as CLINICAL, ROLES, ROLE_GROUPS, SUPPORT_ROLES as SUPPORT, roleNames } from '../../../lib/users';
import { Dialog, Frame, Views, type PageProps } from './frame';

const ABILITIES: [string, string[]][] = [
  ['Change settings and users', ['customer-support-manager']],
  ['See patients, orders and payments', [...CLINICAL, ...SUPPORT]],
  ['Book patients in', [...CLINICAL, ...SUPPORT]],
  ['Review questionnaires', CLINICAL],
  ['Run consultations in ConX', CLINICAL],
  ['Prescribe in ConX', ['prescriber']],
  ['See clinical records', CLINICAL],
];

const COUNTRIES = [
  ['+44', 'United Kingdom (+44)'],
  ['+353', 'Ireland (+353)'],
  ['+33', 'France (+33)'],
  ['+34', 'Spain (+34)'],
  ['+91', 'India (+91)'],
  ['+92', 'Pakistan (+92)'],
] as const;

type Draft = { id: string | null; email: string; first: string; last: string; mobile: string; code: string; sms: boolean; roles: string[] };
const BLANK: Draft = { id: null, email: '', first: '', last: '', mobile: '', code: '+44', sms: false, roles: [] };

function toDraft(u: SettingsUser): Draft {
  const [first, ...rest] = u.name.split(' ');
  const code = COUNTRIES.find(([c]) => u.mobile.startsWith(`${c} `))?.[0];
  return { id: u.id, email: u.email, first, last: rest.join(' '), mobile: code ? u.mobile.slice(code.length + 1) : u.mobile, code: code ?? '+44', sms: u.sms, roles: u.roles };
}

function RoleTable() {
  return (
    <Table verticalAlign="top">
      <TableHeader>
        <TableRow isHeaderRow>
          <TableHeaderCell scope="col">Can</TableHeaderCell>
          {ROLES.map((r) => (
            <TableHeaderCell scope="col" key={r.id}>
              {r.label}
            </TableHeaderCell>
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

/** Users and roles: the branch's team, and Healthya's support account. Everything is done from each row's menu. */
export function UsersPage({ def, branchId }: PageProps) {
  const s = useSetting<SettingsUser[]>(def.id, branchId);
  const [view, setView] = useState<SettingsUser['status']>('active');
  const [draft, setDraft] = useState<Draft | null>(null);
  const [tried, setTried] = useState(false);
  const [country, setCountry] = useState(false);
  const [compare, setCompare] = useState(false);
  const [confirm, setConfirm] = useState<{ what: 'disable' | 'reset'; user: SettingsUser } | null>(null);
  const [logs, setLogs] = useState<SettingsUser | null>(null);

  const all = s.value ?? [];
  const d = draft ?? BLANK;
  const isMe = d.id !== null && all.find((u) => u.id === d.id)?.name === pmUser.name;
  const err: Partial<Record<keyof Draft, string>> = {};
  if (!/^\S+@\S+\.\S+$/.test(d.email.trim())) err.email = 'Enter an email address.';
  else if (all.some((u) => u.id !== d.id && u.email.toLowerCase() === d.email.trim().toLowerCase())) err.email = 'Someone with this email is already on the list.';
  if (!d.first.trim()) err.first = 'Enter a first name.';
  if (!d.last.trim()) err.last = 'Enter a surname.';
  if (d.mobile && d.mobile.replace(/\D/g, '').length < 9) err.mobile = d.code === '+44' ? 'Enter a UK mobile, like 07700 900123.' : 'Enter a mobile number.';
  if (d.sms && !d.mobile.trim()) err.mobile = 'Enter a mobile number, or turn off SMS OTP.';
  if (d.roles.length === 0) err.roles = 'Choose a clinical role or a support role.';
  const show = (k: keyof Draft) => (tried ? err[k] : undefined);
  const set = (patch: Partial<Draft>) => setDraft((x) => x && { ...x, ...patch });

  const open = (next: Draft) => {
    setDraft(next);
    setTried(false);
    setCountry(next.code !== '+44');
  };

  return (
    <Frame def={def} s={s} actions={<Button label="Add user" variant="primary" icon={<Icon name="plus" size={14} />} onClick={() => open(BLANK)} />}>
      {(users, { empty, toast }) => {
        const list = empty ? [] : users;
        const rows = list.filter((u) => u.status === view);
        const patch = (u: SettingsUser, change: Partial<SettingsUser>, what: string, message: string) => {
          s.commit((l) => l.map((x) => (x.id === u.id ? { ...x, ...change } : x)), what);
          toast(message);
        };
        const save = () => {
          if (Object.keys(err).length) return setTried(true);
          const name = `${d.first.trim()} ${d.last.trim()}`;
          const mobile = d.mobile ? (d.code === '+44' ? d.mobile.trim() : `${d.code} ${d.mobile.trim()}`) : '';
          const fields = { name, email: d.email.trim(), mobile, sms: d.sms, roles: d.roles };
          const user = users.find((u) => u.id === d.id);
          if (user) {
            patch(user, fields, `Changed ${name}`, `${name} saved`);
          } else {
            s.commit((l) => [...l, { ...fields, id: `u${Date.now()}`, status: 'active', joinedOn: TODAY, lastSignedIn: null, healthyaSupport: false, ilm: null }], `Added ${name}`);
            setView('active');
            toast(`${name} added. We’ve emailed them a link to set a password`);
          }
          setDraft(null);
        };

        const menu = (u: SettingsUser) => {
          const log = { label: 'Logs and activities', onClick: () => setLogs(u) };
          if (u.healthyaSupport) return [log];
          const edit = { label: 'Edit', onClick: () => open(toDraft(u)) };
          if (u.status === 'disabled') return [edit, { label: 'Enable', onClick: () => patch(u, { status: 'active' }, `Enabled ${u.name}`, `${u.name} enabled`) }, log];
          return [
            edit,
            ...(u.name === pmUser.name ? [] : [{ label: 'Disable', onClick: () => setConfirm({ what: 'disable', user: u }) }]),
            { label: 'Reset password', onClick: () => setConfirm({ what: 'reset', user: u }) },
            {
              label: u.sms ? 'Disable SMS OTP' : 'Enable SMS OTP',
              onClick: () => {
                // No mobile yet: open their details with SMS OTP on and the mobile box asking for a number
                if (!u.sms && !u.mobile) {
                  open({ ...toDraft(u), sms: true });
                  return setTried(true);
                }
                patch(u, { sms: !u.sms }, `${u.sms ? 'Disabled' : 'Enabled'} SMS OTP for ${u.name}`, u.sms ? `${u.name} now gets OTPs by email only` : `${u.name} now gets OTPs by email and SMS`);
              },
            },
            log,
          ];
        };

        return (
          <>
            <div className="cx-set__card is-flush">
              <div className="cx-set__toolbar">
                <Views
                  label="Show users"
                  current={view}
                  onChange={(id) => setView(id as SettingsUser['status'])}
                  items={(['active', 'disabled'] as const).map((id) => ({ id, label: id === 'active' ? 'Active' : 'Disabled', count: list.filter((u) => u.status === id).length }))}
                />
                <button type="button" className="cx-link" onClick={() => setCompare(true)}>
                  Compare roles
                </button>
              </div>

              {rows.length === 0 ? (
                <EmptyView
                  compact
                  icon="users"
                  title={view === 'active' ? 'No active users yet' : 'Nobody is disabled'}
                  body={view === 'active' ? 'Add your team so they can sign in.' : 'Disabled users show here. They can be enabled at any time.'}
                />
              ) : (
                <Table verticalAlign="top" className="cx-users">
                  <TableHeader>
                    <TableRow isHeaderRow>
                      <TableHeaderCell scope="col">User</TableHeaderCell>
                      <TableHeaderCell scope="col">Roles</TableHeaderCell>
                      <TableHeaderCell scope="col">Joined date</TableHeaderCell>
                      <TableHeaderCell scope="col">Last signed in</TableHeaderCell>
                      <TableHeaderCell scope="col">
                        <span className="cx-visually-hidden">Actions</span>
                      </TableHeaderCell>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((u) => (
                      <TableRow key={u.id}>
                        <TableCell>
                          <span className="cx-set__user">
                            <span aria-hidden="true">
                              <Avatar name={u.name} size="sm" />
                            </span>
                            <span>
                              <span className="cx-set__strong cx-set__username">
                                {u.healthyaSupport && <Badge variant="info" label="Healthya support" />}
                                <span>
                                  {u.name}
                                  {u.name === pmUser.name && <span className="cx-set__muted"> (you)</span>}
                                </span>
                              </span>
                              <span className="cx-set__sub">{u.email}</span>
                            </span>
                          </span>
                        </TableCell>
                        <TableCell>{u.healthyaSupport ? <span className="cx-set__muted">{roleNames(u)}</span> : roleNames(u)}</TableCell>
                        <TableCell>
                          <span className="cx-num cx-set__nowrap">{day(u.joinedOn)}</span>
                        </TableCell>
                        <TableCell>
                          <span className="cx-num cx-set__nowrap">{u.lastSignedIn ? day(u.lastSignedIn) : <span className="cx-set__muted">Never</span>}</span>
                        </TableCell>
                        <TableCell>
                          <MoreMenu label={`More actions for ${u.name}`} variant="ghost" size="sm" items={menu(u)} />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </div>

            <Dialog
              open={draft !== null}
              onClose={() => setDraft(null)}
              heading={d.id ? 'Edit user' : 'Add user'}
              footer={
                <>
                  <Button label="Cancel" variant="secondary" onClick={() => setDraft(null)} />
                  <Button label={d.id ? 'Save changes' : 'Add user'} variant="primary" onClick={save} />
                </>
              }
            >
              <div className="cx-set__form">
                <TextInput
                  type="email"
                  label="Email"
                  description={d.id ? 'They sign in with this.' : 'They sign in with this. We’ll email them a link to set a password, which lasts 7 days.'}
                  value={d.email}
                  status={errorStatus(show('email'))}
                  onChange={(v) => set({ email: text(v) })}
                />
                <div className="cx-set__grid">
                  <TextInput label="First name" value={d.first} status={errorStatus(show('first'))} onChange={(v) => set({ first: text(v) })} />
                  <TextInput label="Surname" value={d.last} status={errorStatus(show('last'))} onChange={(v) => set({ last: text(v) })} />
                </div>
                <div className={country ? 'cx-set__grid' : undefined}>
                  {country && <Selector label="Country" value={d.code} onChange={(code) => set({ code })} options={COUNTRIES.map(([code, label]) => ({ value: code, label }))} />}
                  <TextInput
                    label={d.sms ? 'Mobile' : 'Mobile (optional)'}
                    startIcon={<span className="cx-money-input__sign">{d.code}</span>}
                    value={d.mobile}
                    status={errorStatus(show('mobile'))}
                    onChange={(v) => set({ mobile: text(v) })}
                  />
                </div>
                {!country && (
                  <button type="button" className="cx-link" onClick={() => setCountry(true)}>
                    Not a UK number? Change country
                  </button>
                )}
                <Switch
                  label="Send OTP by SMS as well"
                  description={d.sms ? 'They get each OTP by email and by text.' : 'They get each OTP by email only.'}
                  value={d.sms}
                  onChange={(sms) => set({ sms })}
                />
                <div className="cx-roles" role="group" aria-labelledby="user-roles">
                  <div>
                    <h3 id="user-roles">Roles</h3>
                    <p>{isMe ? 'You can’t change your own roles. Ask another manager.' : 'Choose a clinical role, a support role, or one of each.'}</p>
                  </div>
                  {ROLE_GROUPS.map((g, i) => (
                    <RadioList
                      key={g.id}
                      label={g.label}
                      description="Choose one"
                      isDisabled={isMe}
                      status={i === 0 ? errorStatus(show('roles')) : undefined}
                      value={d.roles.find((r) => g.roles.includes(r)) ?? 'none'}
                      onChange={(id) => set({ roles: ROLES.map((r) => r.id as string).filter((r) => (g.roles.includes(r) ? r === id : d.roles.includes(r))) })}
                    >
                      {ROLES.filter((r) => g.roles.includes(r.id)).map((r) => (
                        <RadioListItem key={r.id} value={r.id} label={r.label} description={r.can} />
                      ))}
                      <RadioListItem value="none" label={g.none} />
                    </RadioList>
                  ))}
                </div>
                <button type="button" className="cx-link" onClick={() => setCompare(true)}>
                  Compare roles
                </button>
              </div>
            </Dialog>

            <Dialog open={compare} onClose={() => setCompare(false)} heading="What each role can do" size="large" footer={<Button label="Close" variant="primary" onClick={() => setCompare(false)} />}>
              <p className="cx-set__dialogtext">Each person has one clinical role, one support role, or one of each. With both, they can do everything either role allows.</p>
              <RoleTable />
            </Dialog>

            <Dialog
              open={confirm !== null}
              onClose={() => setConfirm(null)}
              heading={confirm ? (confirm.what === 'disable' ? `Disable ${confirm.user.name}?` : `Reset ${confirm.user.name}’s password?`) : ''}
              footer={
                <>
                  <Button label="Cancel" variant="secondary" onClick={() => setConfirm(null)} />
                  <Button
                    label={confirm?.what === 'reset' ? 'Send reset email' : 'Disable'}
                    variant={confirm?.what === 'reset' ? 'primary' : 'destructive'}
                    onClick={() => {
                      if (confirm?.what === 'disable') patch(confirm.user, { status: 'disabled' }, `Disabled ${confirm.user.name}`, `${confirm.user.name} disabled`);
                      if (confirm?.what === 'reset') patch(confirm.user, {}, `Sent a password reset to ${confirm.user.name}`, `Password reset sent to ${confirm.user.email}`);
                      setConfirm(null);
                    }}
                  />
                </>
              }
            >
              <p className="cx-set__dialogtext">
                {confirm?.what === 'reset'
                  ? `We’ll email a link to ${confirm.user.email} so they can set a new password. Their current one works until they do.`
                  : 'They won’t be able to sign in. Their past work stays on record, and you can enable them again at any time.'}
              </p>
            </Dialog>

            {logs && <UserLogs user={logs} onClose={() => setLogs(null)} />}
          </>
        );
      }}
    </Frame>
  );
}
