import { useState, type ReactNode } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { Selector } from '@astryxdesign/core/Selector';
import { TextInput } from '@astryxdesign/core/TextInput';
import { Modal } from '../astryx/Modal';
import { Link } from 'react-router-dom';
import type { PatientRow } from '../../types/contract';
import { TODAY, ageFrom, fmtDate, fmtDateTime, fmtMobile, fmtNhs, fmtPostcode } from '../../lib/patients';
import { findByNhsNumber, formatNhsTyped, isValidNhsNumber, nhsDigits, searchByDetails, type PdsPerson, type PdsResult } from '../../lib/pds';
import { Icon } from '../ui/Icon';
import { Tabs } from './Tabs';

/* Add patient (brief of 9 Dec 2026): Find on NHS → Check details → Add contact details.
 * Manual entry is the fallback, reached by a link, never the first screen. */

type Step = 'find' | 'check' | 'contact' | 'manual';
export type AddState = {
  step: Step;
  tab: 'nhs' | 'search';
  nhs: string;
  dob: string;
  search: { last: string; dob: string; sex: string; postcode: string; first: string };
  tried: boolean;
  busy: boolean;
  existing: PatientRow | null;
  result: PdsResult | null;
  person: PdsPerson | null;
  note: string | null; // superseded number note carried to step 3
  contact: { mobile: string; email: string; channel: string; care: boolean; offers: boolean };
  manual: { first: string; last: string; dob: string; sex: string; mobile: string; email: string; postcode: string; address: string; nhs: string; gp: string };
  lookup: boolean;
  match: PatientRow | null;
  saving: boolean;
};

const START: AddState = {
  step: 'find',
  tab: 'nhs',
  nhs: '',
  dob: '',
  search: { last: '', dob: '', sex: '', postcode: '', first: '' },
  tried: false,
  busy: false,
  existing: null,
  result: null,
  person: null,
  note: null,
  contact: { mobile: '', email: '', channel: 'SMS', care: true, offers: false },
  manual: { first: '', last: '', dob: '', sex: '', mobile: '', email: '', postcode: '', address: '', nhs: '', gp: '' },
  lookup: false,
  match: null,
  saving: false,
};

const STEPS = ['Find on NHS', 'Check details', 'Add contact details'];
/** Sample lookups, to be replaced by the address and GP directory services. */
const ADDRESSES = ['14 Mill Lane, Northbridge', '16 Mill Lane, Northbridge', '18 Mill Lane, Northbridge'];
const SURGERIES = ['Northbridge Medical Centre', 'Riverside Family Practice', 'Mill Lane Surgery'];

const toIso = (dmy: string) => {
  const m = dmy.trim().match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (!m) return null;
  const iso = `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  return Number.isNaN(new Date(iso).getTime()) || iso > TODAY ? null : iso;
};
const mobileOk = (m: string) => /^(\+44|0)7\d{9}$/.test(m.replace(/\s/g, ''));
const emailOk = (e: string) => /^\S+@\S+\.\S+$/.test(e);
const DOB_HINT = 'Enter a date like 14/03/1968';

type Action = { label: string; onClick: () => void; loading?: boolean; tone?: 'critical' };
type Parts = { body: ReactNode; primary: Action | null; secondary: Action[] };
type FlowProps = { rows: PatientRow[]; onAdd: (row: PatientRow) => void; onClose: () => void; initial?: Partial<AddState> };

const SEXES = [
  { value: 'Female', label: 'Female' },
  { value: 'Male', label: 'Male' },
  { value: 'Other', label: 'Other' },
  { value: 'Not said', label: 'Prefers not to say' },
];

function SexSelect({ value, onChange, error }: { value: string; onChange: (v: string) => void; error?: string }) {
  return <Selector label="Sex" placeholder="Choose" value={value} onChange={onChange} status={bad(error)} options={SEXES} />;
}

const bad = (message?: string | null) => (message ? { type: 'error' as const, message } : undefined);

type FieldProps = { label: string; value: string; onChange: (v: string) => void; error?: string | null; placeholder?: string; description?: string };

/** A text field: Astryx TextInput with the error shown under it. */
function Field({ label, value, onChange, error, placeholder, description }: FieldProps) {
  return <TextInput label={label} value={value} onChange={onChange} placeholder={placeholder} description={description} status={bad(error)} />;
}

function Existing({ row, lead, onOpen }: { row: PatientRow; lead: string; onOpen: () => void }) {
  return (
    <div className="cx-add__notice is-info" role="alert">
      <Icon name="user" size={16} />
      <p>
        {lead}{' '}
        <strong>
          #{row.id} {row.name}
        </strong>
      </p>
      <Link to={`/pm/patients/${row.id}`} className="cx-link" onClick={onOpen}>
        Open record
      </Link>
    </div>
  );
}

function Notice({ tone, icon, title, children }: { tone: 'warn' | 'critical' | 'info'; icon: string; title: string; children?: ReactNode }) {
  return (
    <div className={`cx-add__result is-${tone}`} role="status">
      <span className="cx-add__result-icon" aria-hidden="true">
        <Icon name={icon} size={18} />
      </span>
      <p className="cx-add__result-title">{title}</p>
      {children && <p className="cx-add__result-body">{children}</p>}
    </div>
  );
}

function NhsDetails({ person, fetchedAt }: { person: PdsPerson; fetchedAt: string }) {
  const rows: [string, ReactNode][] = [
    ['Name', `${person.first} ${person.last}`],
    ['Date of birth', `${fmtDate(person.dob)} (${ageFrom(person.dob)})`],
    ['Sex', person.sex],
    ['NHS number', <span className="cx-num">{fmtNhs(person.nhsNumber)}</span>],
  ];
  if (!person.restricted) {
    rows.push(['Address', person.address ? `${person.address} ${fmtPostcode(person.postcode ?? '')}` : 'Not held'], ['GP surgery', person.gp ?? 'Not held']);
  }
  return (
    <section className="cx-add__nhs" aria-label="From NHS records">
      <header className="cx-add__nhs-head">
        <span className="cx-add__nhs-tag">
          <Icon name="shield-check" size={12} /> From NHS records
        </span>
        <span className="cx-add__nhs-time cx-num">Fetched {fmtDateTime(fetchedAt)}</span>
      </header>
      <dl className="cx-add__nhs-list">
        {rows.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      <p className="cx-add__hint">These details can't be changed here. Corrections are made with the patient's GP.</p>
    </section>
  );
}

/** The whole flow as parts, so the modal and the review screen frame it differently. */
function useAddPatient({ rows, onAdd, onClose, initial }: FlowProps): Parts & { reset: () => void; step: Step } {
  const [st, setSt] = useState<AddState>({ ...START, ...initial });
  const set = (patch: Partial<AddState>) => setSt((s) => ({ ...s, ...patch }));
  const reset = () => setSt({ ...START, ...initial });
  const nextId = () => String(Math.max(...rows.map((r) => Number(r.id))) + 1);
  const base = { visits: 0, lifetimeSpendGbp: 0, periodSpendGbp: 0, owesGbp: 0, lastVisit: null, added: TODAY, account: 'invited' as const, isTest: false, services: [], paid: [], nextDue: null, duplicate: null, mobileVerified: false, nomination: 'none' as const, registered: false };

  const stepper = (active: number) => (
    <ol className="cx-add__steps" aria-label="Steps">
      {STEPS.map((s, i) => (
        <li key={s} className={i === active ? 'is-on' : i < active ? 'is-done' : ''} aria-current={i === active ? 'step' : undefined}>
          <span className="cx-add__step-n" aria-hidden="true">
            {i < active ? <Icon name="check" size={11} /> : i + 1}
          </span>
          {s}
          {i < active && <span className="cx-visually-hidden"> (done)</span>}
        </li>
      ))}
    </ol>
  );
  const manualLink = (
    <button type="button" className="cx-link cx-add__manual" onClick={() => set({ step: 'manual', tried: false, existing: null })}>
      Can't find them? Enter details manually
    </button>
  );

  /* ---------- Step 1: Find on NHS ---------- */
  if (st.step === 'find') {
    const nhsTab = st.tab === 'nhs';
    const dobIso = toIso(nhsTab ? st.dob : st.search.dob);
    const nhsError = !nhsDigits(st.nhs) ? 'Enter the 10-digit NHS number' : !isValidNhsNumber(st.nhs) ? "This isn't a valid NHS number. Check the digits." : '';
    const errors: Record<string, string> = nhsTab
      ? { nhs: nhsError, dob: dobIso ? '' : DOB_HINT }
      : { last: st.search.last.trim() ? '' : 'Enter a surname', dob: dobIso ? '' : DOB_HINT, sex: st.search.sex ? '' : 'Choose one', postcode: st.search.postcode.trim().length >= 5 ? '' : 'Enter a full postcode' };
    const err = (k: string) => (st.tried && errors[k]) || undefined;
    // A full NHS number with a bad checksum is flagged straight away, before Find patient
    const nhsLive = nhsDigits(st.nhs).length === 10 && !isValidNhsNumber(st.nhs) ? nhsError : err('nhs');
    const setSearch = (k: keyof AddState['search']) => (v: string) => set({ search: { ...st.search, [k]: v }, existing: null });

    const find = async () => {
      set({ tried: true, existing: null });
      if (Object.values(errors).some(Boolean)) return;
      if (nhsTab) {
        // This branch first: no NHS lookup is made for someone already here
        const here = rows.find((r) => r.nhsNumber === nhsDigits(st.nhs));
        if (here) return set({ tried: true, existing: here });
      }
      set({ tried: true, busy: true });
      const result = nhsTab ? await findByNhsNumber(st.nhs, dobIso!) : await searchByDetails({ ...st.search, dob: dobIso! });
      set({ busy: false, step: 'check', result });
    };

    return {
      step: st.step,
      reset,
      primary: { label: 'Find patient', onClick: find, loading: st.busy },
      secondary: [{ label: 'Cancel', onClick: onClose }],
      body: (
        <>
          {stepper(0)}
          <div className="cx-add__tabs">
            <Tabs
              label="How to find the patient"
              current={st.tab}
              onChange={(t) => set({ tab: t as 'nhs' | 'search', tried: false, existing: null })}
              items={[
                { id: 'nhs', label: 'NHS number' },
                { id: 'search', label: 'Search by details' },
              ]}
            />
          </div>
          <div className="cx-form" aria-busy={st.busy}>
            {nhsTab ? (
              <div className="cx-form__pair">
                <Field label="NHS number" placeholder="968 636 8612" value={st.nhs} onChange={(v) => set({ nhs: formatNhsTyped(v), existing: null })} error={nhsLive} />
                <Field label="Date of birth" placeholder="DD/MM/YYYY" value={st.dob} onChange={(v) => set({ dob: v, existing: null })} error={err('dob')} />
              </div>
            ) : (
              <>
                <div className="cx-form__pair">
                  <Field label="Surname" value={st.search.last} onChange={setSearch('last')} error={err('last')} />
                  <Field label="First name (optional)" value={st.search.first} onChange={setSearch('first')} />
                </div>
                <div className="cx-form__pair">
                  <Field label="Date of birth" placeholder="DD/MM/YYYY" value={st.search.dob} onChange={setSearch('dob')} error={err('dob')} />
                  <SexSelect value={st.search.sex} onChange={setSearch('sex')} error={err('sex')} />
                </div>
                <Field label="Postcode" value={st.search.postcode} onChange={setSearch('postcode')} error={err('postcode')} />
              </>
            )}
            {st.existing && <Existing row={st.existing} lead="Already a patient:" onOpen={onClose} />}
            {manualLink}
          </div>
        </>
      ),
    };
  }

  /* ---------- Step 2: Check details ---------- */
  if (st.step === 'check') {
    const r = st.result ?? { kind: 'none' as const };
    const back: Action = { label: 'Back', onClick: () => set({ step: 'find', result: null, existing: null }) };
    const refine: Action = { label: 'Refine search', onClick: back.onClick };
    const manual: Action = { label: 'Enter details manually', onClick: () => set({ step: 'manual', tried: false, existing: null }) };
    const use = (person: PdsPerson, note: string | null) => () => {
      // A search can land on someone already at this branch
      const here = rows.find((x) => x.nhsNumber === person.nhsNumber);
      if (here) return set({ existing: here });
      set({ step: 'contact', person, note, tried: false, contact: { ...START.contact, mobile: person.mobile ? fmtMobile(person.mobile) : '', email: person.email ?? '' } });
    };
    const existing = st.existing && <Existing row={st.existing} lead="Already a patient:" onOpen={onClose} />;

    if (r.kind === 'one' || r.kind === 'superseded' || r.kind === 'restricted') {
      const note = r.kind === 'superseded' ? `NHS number updated to ${fmtNhs(r.person.nhsNumber)}` : null;
      return {
        step: st.step,
        reset,
        primary: st.existing ? null : { label: 'Use these details', onClick: use(r.person, note) },
        secondary: [back],
        body: (
          <>
            {stepper(1)}
            {r.kind === 'superseded' && (
              <p className="cx-add__notice is-info">
                <Icon name="info" size={16} />
                <span>
                  {note}. The number you entered ({fmtNhs(r.oldNumber)}) has been replaced, so these are the details from the current record.
                </span>
              </p>
            )}
            {r.kind === 'restricted' && (
              <p className="cx-add__notice is-warn">
                <Icon name="lock" size={16} />
                <span>This record is restricted. Address and GP details aren't shown or stored.</span>
              </p>
            )}
            <NhsDetails person={r.person} fetchedAt={r.fetchedAt} />
            {existing}
          </>
        ),
      };
    }

    if (r.kind === 'many') {
      return {
        step: st.step,
        reset,
        primary: null,
        secondary: [refine],
        body: (
          <>
            {stepper(1)}
            <p className="cx-add__lead">
              {r.people.length} NHS records match. Pick the right one. The full address shows once you pick.
            </p>
            <ul className="cx-add__matches">
              {r.people.map((p) => (
                <li key={p.nhsNumber}>
                  <button type="button" className="cx-add__match" onClick={() => set({ result: { kind: 'one', person: p, fetchedAt: r.fetchedAt }, existing: null })}>
                    <span className="cx-add__match-name">
                      {p.first} {p.last}
                    </span>
                    <span className="cx-add__match-meta cx-num">
                      Born {fmtDate(p.dob)} · {(p.postcode ?? '').split(' ')[0] || 'No postcode'}
                    </span>
                    <Icon name="angle-small-right" size={16} />
                  </button>
                </li>
              ))}
            </ul>
          </>
        ),
      };
    }

    if (r.kind === 'deceased') {
      return {
        step: st.step,
        reset,
        primary: { label: 'Close', onClick: onClose },
        secondary: [],
        body: (
          <>
            {stepper(1)}
            <Notice tone="critical" icon="triangle-warning" title="NHS records show this patient has died.">
              They can't be added. If this looks wrong, the patient's GP can correct the NHS record.
            </Notice>
          </>
        ),
      };
    }

    if (r.kind === 'unavailable') {
      const again = async () => {
        set({ busy: true });
        const dobIso = toIso(st.tab === 'nhs' ? st.dob : st.search.dob) ?? '';
        const result = st.tab === 'nhs' ? await findByNhsNumber(st.nhs, dobIso) : await searchByDetails({ ...st.search, dob: dobIso });
        set({ busy: false, result });
      };
      return {
        step: st.step,
        reset,
        primary: { label: 'Try again', onClick: again, loading: st.busy },
        secondary: [manual, back],
        body: (
          <>
            {stepper(1)}
            <Notice tone="warn" icon="cloud-disabled" title="We can't reach NHS records right now.">
              Nothing was saved. Try again in a moment, or enter the details by hand and check them with the NHS later.
            </Notice>
          </>
        ),
      };
    }

    return {
      step: st.step,
      reset,
      primary: refine,
      secondary: [manual],
      body: (
        <>
          {stepper(1)}
          <Notice tone="info" icon="search" title="No NHS record matches these details.">
            Check the {st.tab === 'nhs' ? 'NHS number and date of birth' : 'spelling, date of birth and postcode'} with the patient, then search again.
          </Notice>
        </>
      ),
    };
  }

  /* ---------- Step 3: Add contact details ---------- */
  if (st.step === 'contact' && st.person) {
    const p = st.person;
    const c = st.contact;
    const setC = (patch: Partial<AddState['contact']>) => set({ contact: { ...c, ...patch } });
    const mobileErr = !c.mobile.trim() ? 'Enter a mobile number' : mobileOk(c.mobile) ? '' : 'Enter a UK mobile, like 07965 034947';
    const emailErr = !c.email || emailOk(c.email) ? '' : 'Enter an email address like name@example.com';
    const fromNhs = 'From NHS records, confirm with patient';
    const save = () => {
      set({ tried: true });
      if (mobileErr || emailErr) return;
      set({ tried: true, saving: true });
      setTimeout(() => {
        onAdd({
          ...base,
          id: nextId(),
          name: `${p.first} ${p.last}`,
          age: ageFrom(p.dob),
          sex: p.sex,
          dob: p.dob,
          mobile: c.mobile.replace(/\s/g, ''),
          email: c.email.trim() || null,
          postcode: p.restricted ? '' : (p.postcode ?? ''),
          nhsNumber: p.nhsNumber,
          source: { kind: 'pds', checkedAt: new Date().toISOString(), restricted: p.restricted },
        });
        onClose();
      }, 700);
    };
    return {
      step: st.step,
      reset,
      primary: { label: 'Add patient', onClick: save, loading: st.saving },
      secondary: [{ label: 'Back', onClick: () => set({ step: 'check', tried: false }) }],
      body: (
        <>
          {stepper(2)}
          <p className="cx-add__who">
            <Icon name="shield-check" size={14} />
            <span>
              <strong>
                {p.first} {p.last}
              </strong>{' '}
              · born {fmtDate(p.dob)} · NHS number <span className="cx-num">{fmtNhs(p.nhsNumber)}</span>
              {st.note && <> · {st.note}</>}
            </span>
          </p>
          <div className="cx-form" aria-busy={st.saving}>
            <Field
              label="Mobile"
              value={c.mobile}
              onChange={(v) => setC({ mobile: v })}
              error={st.tried && mobileErr ? mobileErr : undefined}
              description={p.mobile ? fromNhs : 'They get a text to verify the number.'}
            />
            <Field
              label="Email (optional)"
              value={c.email}
              onChange={(v) => setC({ email: v })}
              error={st.tried && emailErr ? emailErr : undefined}
              description={p.email ? fromNhs : undefined}
            />
            <Selector
              label="Preferred contact"
              value={c.channel}
              onChange={(channel) => setC({ channel })}
              options={['SMS', 'Email', 'Phone call'].map((v) => ({ value: v, label: v }))}
            />
            <fieldset className="cx-add__consent">
              <legend>The patient agrees to be contacted about</legend>
              <CheckboxInput label="Health reminders" description="Appointments, follow-ups and repeat services." value={c.care} onChange={(care) => setC({ care })} />
              <CheckboxInput label="Offers" description="New services and promotions. Ask the patient first." value={c.offers} onChange={(offers) => setC({ offers })} />
            </fieldset>
          </div>
        </>
      ),
    };
  }

  /* ---------- Manual entry ---------- */
  const f = st.manual;
  const setM = (k: keyof AddState['manual']) => (v: string) => set({ manual: { ...f, [k]: k === 'nhs' ? formatNhsTyped(v) : v }, match: null });
  const dob = toIso(f.dob);
  const mobile = f.mobile.replace(/\s/g, '');
  const errors = {
    first: f.first.trim() ? '' : 'Enter a first name',
    last: f.last.trim() ? '' : 'Enter a surname',
    dob: dob ? '' : DOB_HINT,
    sex: f.sex ? '' : 'Choose one',
    mobile: !mobile ? 'Enter a mobile number' : mobileOk(mobile) ? '' : 'Enter a UK mobile, like 07965 034947',
    email: !f.email || emailOk(f.email) ? '' : 'Enter an email address like name@example.com',
    nhs: !nhsDigits(f.nhs) || isValidNhsNumber(f.nhs) ? '' : "This isn't a valid NHS number. Check the digits.",
  };
  const err = (k: keyof typeof errors) => (st.tried && errors[k] ? errors[k] : undefined);
  const save = (force = false) => {
    set({ tried: true });
    if (Object.values(errors).some(Boolean)) return;
    const found = force ? null : rows.find((r) => r.mobile === mobile && r.dob === dob);
    if (found) return set({ tried: true, match: found });
    set({ tried: true, saving: true });
    setTimeout(() => {
      onAdd({
        ...base,
        id: nextId(),
        name: `${f.first.trim()} ${f.last.trim()}`,
        age: ageFrom(dob!),
        sex: f.sex,
        dob: dob!,
        mobile,
        email: f.email.trim() || null,
        postcode: fmtPostcode(f.postcode),
        nhsNumber: nhsDigits(f.nhs) || null,
        source: { kind: 'manual', checkedAt: null, restricted: false },
      });
      onClose();
    }, 700);
  };
  return {
    step: 'manual',
    reset,
    primary: { label: 'Add patient', onClick: () => save(false), loading: st.saving },
    secondary: [{ label: 'Back to NHS lookup', onClick: () => set({ step: 'find', tried: false, match: null }) }],
    body: (
      <>
        <p className="cx-add__notice is-warn">
          <Icon name="triangle-warning" size={16} />
          <span>
            <strong>Entering details manually.</strong> The record is saved as “Not checked with NHS” until someone runs the NHS check.
          </span>
        </p>
        <div className="cx-form" aria-busy={st.saving}>
          <div className="cx-form__pair">
            <Field label="First name" value={f.first} onChange={setM('first')} error={err('first')} />
            <Field label="Surname" value={f.last} onChange={setM('last')} error={err('last')} />
          </div>
          <div className="cx-form__pair">
            <Field label="Date of birth" placeholder="DD/MM/YYYY" value={f.dob} onChange={setM('dob')} error={err('dob')} />
            <SexSelect value={f.sex} onChange={setM('sex')} error={err('sex')} />
          </div>
          <div className="cx-form__pair">
            <Field label="Mobile" value={f.mobile} onChange={setM('mobile')} error={err('mobile')} />
            <Field label="Email (optional)" value={f.email} onChange={setM('email')} error={err('email')} />
          </div>
          <div className="cx-form__lookup">
            <Field label="Postcode" value={f.postcode} onChange={setM('postcode')} />
            <Button label="Find address" variant="secondary" onClick={() => set({ lookup: true })} isDisabled={f.postcode.trim().length < 5} />
          </div>
          {st.lookup && (
            <Selector label="Address" value={f.address} onChange={setM('address')} placeholder="Choose an address" options={ADDRESSES.map((a) => ({ value: a, label: a }))} />
          )}
          <div className="cx-form__pair">
            <Field label="NHS number (optional)" placeholder="968 636 8612" value={f.nhs} onChange={setM('nhs')} error={err('nhs')} />
            <Selector label="GP surgery (optional)" value={f.gp || null} onChange={(v) => setM('gp')(v ?? '')} hasClear placeholder="Choose a surgery" options={SURGERIES.map((g) => ({ value: g, label: g }))} />
          </div>
          {st.match && (
            <div className="cx-form__match" role="alert">
              <p>
                <Icon name="copy-alt" size={14} />{' '}
                <span>
                  This may be{' '}
                  <strong>
                    #{st.match.id} {st.match.name}
                  </strong>
                  : same mobile and date of birth.
                </span>
              </p>
              <div className="cx-form__match-actions">
                <Link to={`/pm/patients/${st.match.id}`} className="cx-link" onClick={onClose}>
                  Open existing
                </Link>
                <Button label="Add anyway" variant="secondary" size="sm" onClick={() => save(true)} />
              </div>
            </div>
          )}
        </div>
      </>
    ),
  };
}

const actionButtons = (flow: { primary: Action | null; secondary: Action[] }) => (
  <>
    {flow.secondary.map((a) => (
      <Button key={a.label} label={a.label} variant="secondary" onClick={a.onClick} />
    ))}
    {flow.primary && (
      <Button
        label={flow.primary.label}
        variant={flow.primary.tone === 'critical' ? 'destructive' : 'primary'}
        onClick={flow.primary.onClick}
        isLoading={flow.primary.loading}
      />
    )}
  </>
);

/** Add patient, in the shared Astryx modal. */
export function AddPatientModal({ open, rows, onClose, onAdd }: { open: boolean } & Omit<FlowProps, 'initial'>) {
  const close = () => {
    flow.reset();
    onClose();
  };
  const flow = useAddPatient({ rows, onAdd, onClose: close });

  return (
    <Modal isOpen={open} onClose={close} title={flow.step === 'manual' ? 'Add patient manually' : 'Add patient'} footer={actionButtons(flow)} width={600}>
      <div className="cx-add">{flow.body}</div>
    </Modal>
  );
}

/** Review screen only: one state of the flow, shown in place without the overlay. */
export function AddPatientPreview({ rows, initial }: { rows: PatientRow[]; initial: Partial<AddState> }) {
  const noop = () => undefined;
  const flow = useAddPatient({ rows, onAdd: noop, onClose: noop, initial });
  return (
    <div className="cx-add is-preview">
      <p className="cx-add__preview-title">{flow.step === 'manual' ? 'Add patient manually' : 'Add patient'}</p>
      <div className="cx-add__preview-body">{flow.body}</div>
      <div className="cx-add__preview-foot">{actionButtons(flow)}</div>
    </div>
  );
}
