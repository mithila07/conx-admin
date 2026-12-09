import { Button } from '@astryxdesign/core/Button';
import { TextInput } from '@astryxdesign/core/TextInput';
import { errorStatus } from '../../components/astryx/status';
import { useState, type ReactNode } from 'react';
import type { PatientRow, PatientsPage } from '../../types/contract';
import patients from '../../mocks/patients.json';
import record from '../../mocks/patient-16326.json';
import { AddPatientPreview, type AddState } from '../../components/patients/AddPatient';
import { SAMPLE_NUMBERS, SAMPLE_RESULTS } from '../../lib/pds';
import { FilterBar, type FilterDef, type FilterValue } from '../../components/patients/FilterBar';
import { MergeBody, type MergeStep } from '../../components/patients/MergeDialog';
import { SideSheet } from '../../components/patients/SideSheet';
import { SavedViews } from '../../components/patients/Tabs';
import { ConsentGrid, DuplicateBanner, PatientHeader, Toast } from '../../components/patients/bits';
import '../pm/patients.css';

const rows = (patients as unknown as PatientsPage).rows;
const a = rows.find((r) => r.id === '16326') as PatientRow;
const b = rows.find((r) => r.id === '16261') as PatientRow;

const MARSH = SAMPLE_RESULTS.one.kind === 'one' ? SAMPLE_RESULTS.one.person : null;
const ADD_STATES: [string, Partial<AddState>][] = [
  ['NHS number tab', {}],
  ['Search tab', { tab: 'search' }],
  ['Invalid checksum', { nhs: '968 636 8613', dob: '22/07/1984' }],
  ['Already a patient', { nhs: '485 777 3430', dob: '14/03/1968', existing: a }],
  ['One match', { step: 'check', result: SAMPLE_RESULTS.one }],
  ['Several matches', { step: 'check', tab: 'search', result: SAMPLE_RESULTS.many }],
  ['No match', { step: 'check', result: { kind: 'none' } }],
  ['Superseded NHS number', { step: 'check', result: SAMPLE_RESULTS.superseded }],
  ['Deceased', { step: 'check', result: { kind: 'deceased' } }],
  ['Restricted record', { step: 'check', result: SAMPLE_RESULTS.restricted }],
  ['NHS records unavailable', { step: 'check', result: { kind: 'unavailable' } }],
  ['Add contact details', { step: 'contact', person: MARSH, contact: { mobile: '07700 900317', email: 'hannah.marsh@example.com', channel: 'SMS', care: true, offers: false } }],
  ['Manual entry', { step: 'manual' }],
  ['Saving', { step: 'contact', person: MARSH, saving: true, contact: { mobile: '07700 900317', email: '', channel: 'SMS', care: true, offers: false } }],
];

function Spec({ label, children }: { label: string; children: ReactNode }) {
  return (
    <figure className="dev-spec is-wide">
      <figcaption>{label}</figcaption>
      <div className="cx-pt">{children}</div>
    </figure>
  );
}

/** Review-only: the Patients components, each in every state. Shown on /dev/components. */
export function PatientsGallery({ Section }: { Section: (p: { id: string; title: string; note?: ReactNode; children: ReactNode }) => ReactNode }) {
  const [view, setView] = useState('all');
  const [q, setQ] = useState('');
  const [f, setF] = useState<Record<string, FilterValue>>({ account: ['active'], last: '90', age: ['40', '65'], pc: '' });
  const defs = (v: Record<string, FilterValue>): FilterDef[] => [
    { id: 'account', label: 'Account', kind: 'multi', value: (v.account as string[]) ?? [], options: [{ value: 'active', label: 'Active' }, { value: 'invited', label: 'Invited' }, { value: 'deactivated', label: 'Deactivated' }] },
    { id: 'last', label: 'Last visit', kind: 'single', value: (v.last as string) ?? '', options: [{ value: '30', label: 'Last 30 days' }, { value: '90', label: 'Last 3 months' }, { value: 'never', label: 'Never' }] },
    { id: 'age', label: 'Age', kind: 'range', min: 0, max: 120, value: (v.age as [string, string]) ?? ['', ''] },
    { id: 'pc', label: 'Postcode area', kind: 'text', value: (v.pc as string) ?? '', placeholder: 'NB1', help: 'The first part of the postcode.' },
  ];
  const noop = () => undefined;

  return (
    <>
      <Section id="p-views" title="Saved views" note="Tabs with counts above a list. Arrow keys move between them. A count that needs attention shows as a warning, with an icon.">
        <Spec label="Default, selected and count warning">
          <div className="cx-pt__card cx-pt__list">
            <SavedViews
              label="Saved views (demo)"
              current={view}
              onChange={setView}
              items={[
                { id: 'all', label: 'All', count: 38 },
                { id: 'new', label: 'New', count: 2 },
                { id: 'due', label: 'Due back', count: 14 },
                { id: 'dup', label: 'Possible duplicates', count: 3, warn: true },
                { id: 'dup0', label: 'Possible duplicates (none)', count: 0, warn: true },
              ]}
            />
          </div>
        </Spec>
      </Section>

      <Section id="p-filters" title="Filter bar" note="Search, then one visible button per filter. Each opens one control. Applied filters show on the button and as removable chips.">
        <Spec label="Empty">
          <div className="cx-pt__card cx-pt__list">
            <FilterBar search="" onSearch={noop} searchPlaceholder="Search by name, ID, phone, email or NHS number" filters={defs({})} onChange={noop} onClear={noop} resultLabel="38 patients" />
          </div>
        </Spec>
        <Spec label="Filters applied (live)">
          <div className="cx-pt__card cx-pt__list">
            <FilterBar
              search={q}
              onSearch={setQ}
              searchPlaceholder="Search by name, ID, phone, email or NHS number"
              filters={defs(f)}
              onChange={(id, v) => setF((x) => ({ ...x, [id]: v }))}
              onClear={() => {
                setF({});
                setQ('');
              }}
              resultLabel="6 patients"
            />
          </div>
        </Spec>
      </Section>

      <Section id="p-header" title="Patient header" note="Account status and phone verification are two separate badges, so they can never contradict each other.">
        <Spec label="Default">
          <PatientHeader name={a.name} id={a.id} age={a.age} sex="M" since={a.added} account="active" mobileVerified actions={<Button label="Book in ConX" variant="secondary" />} />
        </Spec>
        <Spec label="Invited, phone not verified">
          <PatientHeader name="Nadia Rahman" id="16143" age={28} sex="F" since="2026-12-03" account="invited" mobileVerified={false} />
        </Spec>
        <Spec label="Deactivated">
          <PatientHeader name="Ruth Ellison" id="15512" age={71} sex="F" since="2025-03-11" account="deactivated" mobileVerified />
        </Spec>
      </Section>

      <Section id="p-dup" title="Duplicate banner" note="Shown on both records of a matched pair. Not a duplicate hides it for that pair and is written to Activity.">
        <Spec label="Shown">
          <DuplicateBanner id={b.id} name={b.name} reason="same phone and date of birth" onReview={noop} onDismiss={noop} />
        </Spec>
        <Spec label="Dismissed">
          <p className="cx-pt__viewnote">Nothing is shown. The pair stays hidden.</p>
        </Spec>
      </Section>

      <Section id="p-merge" title="Merge dialog" note="Opens in the shared modal. The four steps are shown here in place.">
        {(['compare', 'confirm', 'merging', 'done'] as MergeStep[]).map((step) => (
          <Spec key={step} label={step[0].toUpperCase() + step.slice(1)}>
            <div className="cx-pt__card">
              <MergeBody a={a} b={b} step={step} keepId={a.id} onKeep={noop} picks={{}} onPick={noop} />
            </div>
          </Spec>
        ))}
      </Section>

      <Section id="p-consent" title="Consent grid" note="Channel by purpose. Each cell says given, not given or not asked in words, with the date.">
        <Spec label="Given, not given and unknown">
          <div className="cx-pt__card">
            <ConsentGrid consent={record.consent as never} />
          </div>
        </Spec>
      </Section>

      <Section id="p-sheet" title="Side sheet" note="Edit details and Log a call. Opens from the right over the page; shown in place here.">
        <Spec label="Open">
          <SideSheet inline open title="Edit details" subtitle={`${a.name} · #${a.id}`} onClose={noop} footer={<><Button label="Cancel" variant="secondary" /><Button label="Save" variant="primary" /></>}>
            <div className="cx-form">
              <TextInput label="Mobile" value="07965 034947" />
              <TextInput label="Email" value={a.email ?? ''} />
            </div>
          </SideSheet>
        </Spec>
        <Spec label="Saving">
          <SideSheet inline open saving title="Edit details" onClose={noop} footer={<><Button label="Cancel" variant="secondary" isDisabled /><Button label="Save" variant="primary" isLoading /></>}>
            <div className="cx-form">
              <TextInput label="Mobile" value="07965 034947" isDisabled />
            </div>
          </SideSheet>
        </Spec>
        <Spec label="Error">
          <SideSheet inline open title="Edit details" error="Couldn't save. Check your connection and try again." onClose={noop} footer={<><Button label="Cancel" variant="secondary" /><Button label="Save" variant="primary" /></>}>
            <div className="cx-form">
              <TextInput label="Mobile" value="0796" status={errorStatus("Enter a UK mobile, like 07965 034947")} />
            </div>
          </SideSheet>
        </Spec>
      </Section>

      <Section
        id="p-add"
        title="Add patient"
        note={
          <>
            Find on NHS, check details, add contact details. Manual entry is the fallback. The NHS lookup is a mock: try {SAMPLE_NUMBERS.oneMatch} with 22/07/1984 (one match),{' '}
            {SAMPLE_NUMBERS.superseded} (superseded), {SAMPLE_NUMBERS.deceased} (deceased), {SAMPLE_NUMBERS.restricted} (restricted), {SAMPLE_NUMBERS.unavailable} (NHS records
            unavailable) and {SAMPLE_NUMBERS.alreadyPatient} (already a patient). Search by surname Shah for several matches, Marsh for one.
          </>
        }
      >
        {ADD_STATES.map(([label, initial]) => (
          <Spec key={label} label={label}>
            <AddPatientPreview rows={rows} initial={initial} />
          </Spec>
        ))}
        <Spec label="Saved">
          <div className="cx-toast-demo">
            <Toast toast={{ text: 'Patient added', actions: [{ label: 'Open record', href: '/pm/patients/16326' }, { label: 'Book in ConX', href: 'https://conx.example.com/book', external: true }] }} onDone={noop} />
          </div>
        </Spec>
      </Section>
    </>
  );
}
