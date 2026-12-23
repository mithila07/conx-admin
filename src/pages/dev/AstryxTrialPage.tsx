/*
 * Astryx trial (9 Dec 2026). Review-only, in no menu: three pieces of the app rebuilt
 * with Astryx. Kept for review: every live page has since moved to Astryx.
 *   1. Users and roles table, with the role selector in each row
 *   2. Add patient, step 1 (Find on NHS) in a dialog
 *   3. Opening hours rows
 * Colours and font come from tokens.css through styles/astryx-theme.css.
 */
import { useLayoutEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import './astryx-trial.css';

import { Avatar } from '@astryxdesign/core/Avatar';
import { Badge } from '@astryxdesign/core/Badge';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { MoreMenu } from '@astryxdesign/core/MoreMenu';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { Selector } from '@astryxdesign/core/Selector';
import { Step, Stepper } from '@astryxdesign/core/Stepper';
import { Switch } from '@astryxdesign/core/Switch';
import { Tab, TabList } from '@astryxdesign/core/TabList';
import { Table, pixel, proportional } from '@astryxdesign/core/Table';
import { TextInput } from '@astryxdesign/core/TextInput';
import { TimeInput } from '@astryxdesign/core/TimeInput';

import usersMock from '../../mocks/settings/users-and-roles.json';
import hoursMock from '../../mocks/settings/opening-hours.json';
import { ROLES } from '../../lib/users';
import { day } from '../../lib/settings';
import { findByNhsNumber, formatNhsTyped, isValidNhsNumber, nhsDigits, SAMPLE_NUMBERS, type PdsResult } from '../../lib/pds';
import { Icon } from '../../components/ui/Icon';
import { MoneyInput } from '../../components/astryx/MoneyInput';
import { SearchInput } from '../../components/astryx/SearchInput';

/* ---------- 1. Users and roles ---------- */

type User = {
  id: string;
  name: string;
  email: string;
  role: string;
  status: string;
  lastSignedIn: string | null;
  healthyaSupport: boolean;
  ilm: { done: number; total: number } | null;
};

const ROLE_OPTIONS = ROLES.map((r) => ({ value: r.id, label: r.label, description: r.can }));

function UsersTrial() {
  const [users, setUsers] = useState<User[]>(() => usersMock.value.filter((u) => !u.healthyaSupport).map((u) => ({ ...u, role: u.id === 'u1' ? 'manager' : u.roles[0] }) as User));
  const [view, setView] = useState('active');
  const count = (s: string) => users.filter((u) => u.status === s).length;
  const rows = useMemo(() => users.filter((u) => u.status === view), [users, view]);

  return (
    <div className="cx-trial__stack">
      <SegmentedControl label="Show users" value={view} onChange={setView}>
        <SegmentedControlItem value="active" label={`Active · ${count('active')}`} />
        <SegmentedControlItem value="disabled" label={`Disabled · ${count('disabled')}`} />
      </SegmentedControl>
      <Table<User>
        data={rows}
        idKey="id"
        hasHover
        emptyState={<span className="cx-trial__muted">No users here.</span>}
        columns={[
          {
            key: 'name',
            header: 'User',
            width: proportional(2, { minWidth: 260 }),
            renderCell: (u) => (
              <span className="cx-trial__user">
                <Avatar name={u.name} size="sm" />
                <span className="cx-trial__user-text">
                  <span className="cx-trial__strong">
                    {u.name}
                    {u.role === 'manager' && <span className="cx-trial__muted"> (you)</span>}
                  </span>
                  <span className="cx-trial__muted">{u.email}</span>
                </span>
              </span>
            ),
          },
          {
            key: 'role',
            header: 'Role',
            width: pixel(240),
            renderCell: (u) =>
              u.role === 'manager' ? (
                'Manager'
              ) : (
                <Selector
                  label={`Role for ${u.name}`}
                  isLabelHidden
                  options={ROLE_OPTIONS}
                  value={u.role}
                  width="100%"
                  onChange={(v) => v && setUsers((all) => all.map((x) => (x.id === u.id ? { ...x, role: v } : x)))}
                />
              ),
          },
          {
            key: 'ilm',
            header: 'iLM modules done',
            align: 'end',
            width: pixel(150),
            renderCell: (u) => (u.ilm ? <span className="cx-num">{`${u.ilm.done} of ${u.ilm.total}`}</span> : <Badge variant="info" label="Not started" />),
          },
          {
            key: 'lastSignedIn',
            header: 'Last signed in',
            width: pixel(140),
            renderCell: (u) => (u.lastSignedIn ? <span className="cx-num">{day(u.lastSignedIn)}</span> : <span className="cx-trial__muted">Never</span>),
          },
          {
            key: 'actions',
            header: '',
            width: pixel(56),
            resizable: false,
            renderCell: (u) =>
              u.role === 'manager' ? null : (
                <MoreMenu
                  label={`Actions for ${u.name}`}
                  items={
                    u.status === 'disabled'
                      ? [{ label: 'Enable', onClick: () => setUsers((all) => all.map((x) => (x.id === u.id ? { ...x, status: 'active' } : x))) }]
                      : [
                          { label: 'Send password reset', onClick: () => {} },
                          { label: 'Disable', onClick: () => setUsers((all) => all.map((x) => (x.id === u.id ? { ...x, status: 'disabled' } : x))) },
                        ]
                  }
                />
              ),
          },
        ]}
      />
    </div>
  );
}

/* ---------- 2. Add patient, step 1 ---------- */

const STEPS = ['Find on NHS', 'Check details', 'Add contact details'];

function AddPatientTrial() {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState('nhs');
  const [nhs, setNhs] = useState('');
  const [dob, setDob] = useState('');
  const [last, setLast] = useState('');
  const [sex, setSex] = useState<string | null>(null);
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<PdsResult | null>(null);

  const nhsError = !nhsDigits(nhs) ? 'Enter the 10-digit NHS number' : !isValidNhsNumber(nhs) ? "This isn't a valid NHS number. Check the digits." : '';
  const dobIso = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(dob.trim());
  const dobError = dobIso ? '' : 'Enter the date of birth as DD/MM/YYYY';
  const nhsLive = nhsDigits(nhs).length === 10 && !isValidNhsNumber(nhs) ? nhsError : tried ? nhsError : '';

  const reset = () => {
    setTab('nhs');
    setNhs('');
    setDob('');
    setLast('');
    setSex(null);
    setTried(false);
    setResult(null);
  };

  const find = async () => {
    setTried(true);
    if (tab !== 'nhs' || nhsError || dobError) return;
    setBusy(true);
    const r = await findByNhsNumber(nhs, `${dobIso![3]}-${dobIso![2]}-${dobIso![1]}`);
    setBusy(false);
    setResult(r);
  };

  return (
    <>
      <div className="cx-trial__row">
        <Button label="Add patient" variant="primary" icon={<Icon name="plus" size={14} />} onClick={() => setOpen(true)} />
        <span className="cx-trial__muted">
          Try NHS number <span className="cx-num">{formatNhsTyped(SAMPLE_NUMBERS.oneMatch)}</span> with date of birth 22/07/1984.
        </span>
      </div>
      <Dialog
        isOpen={open}
        width={560}
        onOpenChange={(o) => {
          setOpen(o);
          if (!o) reset();
        }}
      >
        <DialogHeader title="Add patient" onOpenChange={setOpen} />
        <div className="cx-trial__dialog">
          <Stepper activeStep={0} label="Steps">
            {STEPS.map((s, i) => (
              <Step key={s} step={i} label={s} />
            ))}
          </Stepper>
          <TabList value={tab} onChange={(t: string) => { setTab(t); setTried(false); setResult(null); }}>
            <Tab value="nhs" label="NHS number" />
            <Tab value="search" label="Search by details" />
          </TabList>
          {tab === 'nhs' ? (
            <div className="cx-trial__pair">
              <TextInput
                label="NHS number"
                placeholder="968 636 8612"
                value={nhs}
                onChange={(v: string) => { setNhs(formatNhsTyped(v)); setResult(null); }}
                status={nhsLive ? { type: 'error', message: nhsLive } : undefined}
              />
              <TextInput
                label="Date of birth"
                placeholder="DD/MM/YYYY"
                value={dob}
                onChange={(v: string) => { setDob(v); setResult(null); }}
                status={tried && dobError ? { type: 'error', message: dobError } : undefined}
              />
            </div>
          ) : (
            <div className="cx-trial__pair">
              <TextInput label="Surname" value={last} onChange={(v: string) => setLast(v)} />
              <Selector
                label="Sex"
                placeholder="Choose"
                options={[
                  { value: 'female', label: 'Female' },
                  { value: 'male', label: 'Male' },
                  { value: 'other', label: 'Other' },
                  { value: 'unknown', label: 'Not known' },
                ]}
                hasClear
                value={sex}
                onChange={setSex}
              />
            </div>
          )}
          {result?.kind === 'one' && (
            <Banner status="success" title={`Found: ${result.person.first} ${result.person.last}`} description="Step 2 would show the details from NHS records to check." />
          )}
          {result && result.kind !== 'one' && <Banner status="warning" title="No single match" description={`The mock returned "${result.kind}".`} />}
          <div className="cx-trial__actions">
            <Button label="Cancel" variant="secondary" onClick={() => { setOpen(false); reset(); }} />
            <Button label="Find patient" variant="primary" isLoading={busy} onClick={find} />
          </div>
        </div>
      </Dialog>
    </>
  );
}

/* ---------- 3. Opening hours ---------- */

type Hours = { day: string; open: boolean; start: string; end: string; breaks: { start: string; end: string }[] };
const DAY_NAMES: Record<string, string> = { mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday', sun: 'Sunday' };

function HoursTrial() {
  const [week, setWeek] = useState<Hours[]>(() => hoursMock.value.week.map((d) => ({ day: d.day, open: d.open, ...d.times[0], breaks: [] })));
  const patch = (i: number, p: Partial<Hours>) => setWeek((w) => w.map((d, j) => (j === i ? { ...d, ...p } : d)));
  const time = (v: string | undefined, fallback: string) => (v ? v.slice(0, 5) : fallback);

  return (
    <div className="cx-trial__hours">
      {week.map((d, i) => {
        const name = DAY_NAMES[d.day];
        const error = d.open && d.end <= d.start ? 'Closing time must be after opening time.' : '';
        return (
          <div key={d.day} className="cx-trial__day" role="group" aria-label={name}>
            <span className="cx-trial__strong">{name}</span>
            <Switch label={d.open ? 'Open' : 'Closed'} value={d.open} onChange={(open: boolean) => patch(i, { open })} />
            <div className="cx-trial__times">
              {d.open ? (
                <>
                  <div className="cx-trial__range">
                    <TimeInput label={`${name} opens`} isLabelHidden increment={15} value={d.start as never} onChange={(v) => patch(i, { start: time(v, d.start) })} width={120} />
                    <span aria-hidden="true">to</span>
                    <TimeInput label={`${name} closes`} isLabelHidden increment={15} value={d.end as never} onChange={(v) => patch(i, { end: time(v, d.end) })} width={120} />
                    <Button label="Add break" variant="ghost" icon={<Icon name="plus" size={14} />} onClick={() => patch(i, { breaks: [...d.breaks, { start: '13:00', end: '13:30' }] })} />
                  </div>
                  {d.breaks.map((b, k) => (
                    <div key={k} className="cx-trial__range">
                      <span className="cx-trial__muted cx-trial__breaklabel">Break</span>
                      <TimeInput label={`${name} break ${k + 1} starts`} isLabelHidden increment={15} value={b.start as never} onChange={(v) => patch(i, { breaks: d.breaks.map((x, j) => (j === k ? { ...x, start: time(v, x.start) } : x)) })} width={120} />
                      <span aria-hidden="true">to</span>
                      <TimeInput label={`${name} break ${k + 1} ends`} isLabelHidden increment={15} value={b.end as never} onChange={(v) => patch(i, { breaks: d.breaks.map((x, j) => (j === k ? { ...x, end: time(v, x.end) } : x)) })} width={120} />
                      <Button label={`Remove ${name} break ${k + 1}`} isIconOnly variant="ghost" icon={<Icon name="trash" size={14} />} onClick={() => patch(i, { breaks: d.breaks.filter((_, j) => j !== k) })} />
                    </div>
                  ))}
                  {error && <span className="cx-trial__error" role="alert">{error}</span>}
                </>
              ) : (
                <span className="cx-trial__muted">Patients can't book on this day.</span>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* ---------- 0. Foundation ---------- */

function FoundationTrial() {
  const [price, setPrice] = useState<number | null>(25);
  const [deposit, setDeposit] = useState<number | null>(null);
  const [q, setQ] = useState('');
  return (
    <div className="cx-trial__stack">
      <div className="cx-trial__row">
        <Button label="Save" variant="primary" />
        <Button label="Invite user" variant="primary" icon={<Icon name="plus" size={14} />} />
        <Button label="Saving" variant="primary" isLoading />
        <Button label="Save" variant="primary" isDisabled />
        <Button label="Export" variant="secondary" icon={<Icon name="download" size={14} />} />
        <Button label="Add break" variant="ghost" icon={<Icon name="plus" size={14} />} />
        <Button label="Deactivate" variant="destructive" />
      </div>
      <div className="cx-trial__row cx-trial__row--top">
        <MoneyInput label="Price" value={price} onChange={setPrice} description="What a patient pays, including VAT." width={200} />
        <MoneyInput label="Deposit" value={deposit} onChange={setDeposit} error={deposit === null ? 'Enter £0 or more.' : undefined} width={200} />
        <SearchInput label="Search services" value={q} onChange={setQ} width={260} />
      </div>
      <div className="cx-trial__row">
        <Badge variant="success" label="Ready" icon={<Icon name="check" size={12} />} />
        <Badge variant="warning" label="No price set" icon={<Icon name="triangle-warning" size={12} />} />
        <Badge variant="error" label="Failed" />
        <Badge variant="info" label="Invited" />
        <Badge variant="neutral" label="Deactivated" />
      </div>
      <Banner status="info" title="Changes apply to Riverside Pharmacy only." />
      <Banner status="error" title="Couldn't save" description="Nothing was changed. Try again." />
    </div>
  );
}

/* ---------- Page ---------- */

export function AstryxTrialPage() {
  useLayoutEffect(() => {
    document.documentElement.dataset.workspace = 'admin';
    document.title = 'Astryx trial · ConX admin';
  }, []);

  return (
    <main className="cx-trial">
      <header className="cx-trial__head">
        <h1>Astryx trial</h1>
        <p className="cx-trial__muted">
          The Astryx foundation (0.7.21) in our colours, font and Flaticon icons, and the three pieces first rebuilt as a trial. Every live page has since moved to Astryx. Review only; this page is in no menu.
        </p>
      </header>

      <section className="cx-trial__card" aria-labelledby="t-base">
        <div className="cx-trial__card-head">
          <h2 id="t-base">Foundation: buttons, money, search, badges, banners</h2>
        </div>
        <FoundationTrial />
      </section>

      <section className="cx-trial__card" aria-labelledby="t-users">
        <div className="cx-trial__card-head">
          <h2 id="t-users">1. Users and roles</h2>
          <Link to="/pm/settings/users-and-roles">Live page</Link>
        </div>
        <UsersTrial />
      </section>

      <section className="cx-trial__card" aria-labelledby="t-add">
        <div className="cx-trial__card-head">
          <h2 id="t-add">2. Add patient, step 1</h2>
          <Link to="/pm/patients">Live page</Link>
        </div>
        <AddPatientTrial />
      </section>

      <section className="cx-trial__card" aria-labelledby="t-hours">
        <div className="cx-trial__card-head">
          <h2 id="t-hours">3. Opening hours</h2>
          <Link to="/pm/settings/opening-hours">Live page</Link>
        </div>
        <HoursTrial />
      </section>
    </main>
  );
}

export default AstryxTrialPage;
