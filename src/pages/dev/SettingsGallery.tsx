import { useState, type ReactNode } from 'react';
import { BulkBar } from '../../components/settings/BulkBar';
import { HoursRow, type HoursValue } from '../../components/settings/HoursRow';
import { JourneySteps } from '../../components/settings/JourneySteps';
import { SaveBar } from '../../components/settings/SaveBar';
import { SentenceRule } from '../../components/settings/SentenceRule';
import { SettingsNav } from '../../components/settings/SettingsNav';
import type { JourneyStep } from '../../types/contract';
import '../pm/settings/settings.css';

function Spec({ label, children }: { label: string; children: ReactNode }) {
  return (
    <figure className="dev-spec is-wide">
      <figcaption>{label}</figcaption>
      <div className="cx-set">{children}</div>
    </figure>
  );
}

const noop = () => undefined;

/** Review-only: the six custom Settings components, each in every state. Shown on /dev/components. */
export function SettingsGallery({ Section }: { Section: (p: { id: string; title: string; note?: ReactNode; children: ReactNode }) => ReactNode }) {
  const [day, setDay] = useState<HoursValue>({ open: true, times: [{ start: '09:00', end: '13:00' }, { start: '13:30', end: '18:00' }] });
  const [hours, setHours] = useState(24);
  const [pct, setPct] = useState(100);
  const [steps, setSteps] = useState<JourneyStep[]>([
    { kind: 'signup-pds', label: 'Your details' },
    { kind: 'questionnaire', label: 'A few questions' },
    { kind: 'book', label: 'Choose a time' },
  ]);
  const [ticked, setTicked] = useState(3);
  const bulkActions = [
    { label: 'Offer', onClick: noop },
    { label: 'Stop offering', onClick: noop },
  ];
  const bulkMore = [
    { label: 'Turn online booking on', onClick: noop },
    { label: 'Apply message settings from…', onClick: noop },
  ];
  const nav = (q?: string) => (
    <div className="dev-setnav">
      <SettingsNav variant="shell" current="opening-hours" initialQuery={q} />
    </div>
  );

  return (
    <>
      <Section id="s-nav" title="Settings: nav" note="In the main sidebar’s place from 1200 wide (below that, the same list is the index page). Search matches titles, keywords and the old menu names. Up and down arrows move through the list; Enter opens the first match.">
        <Spec label="Default, with one selected">{nav()}</Spec>
        <Spec label="Search matched an old name">{nav('pre-consult')}</Spec>
        <Spec label="Search, no results">{nav('zzz')}</Spec>
        <Spec label="Index page, below 1200 wide">
          <SettingsNav current={null} />
        </Spec>
      </Section>

      <Section id="s-save" title="Settings: save bar" note="Appears at the foot of the page on the first change. Shown in place here.">
        <Spec label="Unsaved changes">
          <SaveBar show onSave={noop} onDiscard={noop} />
        </Spec>
        <Spec label="Saving">
          <SaveBar show saving onSave={noop} onDiscard={noop} />
        </Spec>
        <Spec label="Errors to fix">
          <SaveBar show errors={2} onSave={noop} onDiscard={noop} />
        </Spec>
        <Spec label="Nothing changed">
          <p className="cx-set__help">Nothing is shown.</p>
          <SaveBar show={false} onSave={noop} onDiscard={noop} />
        </Spec>
      </Section>

      <Section id="s-hours" title="Settings: hours row" note="One day: open or closed, two times in 15-minute steps, and up to three more opening times.">
        <Spec label="Open, with two times (live)">
          <HoursRow label="Monday" value={day} onChange={setDay} />
        </Spec>
        <Spec label="Closed">
          <HoursRow label="Sunday" value={{ open: false, times: [{ start: '10:00', end: '16:00' }] }} onChange={noop} />
        </Spec>
        <Spec label="Error: closes before it opens">
          <HoursRow label="Saturday" value={{ open: true, times: [{ start: '17:00', end: '09:00' }] }} onChange={noop} />
        </Spec>
        <Spec label="Error: two times overlap">
          <HoursRow label="Friday" value={{ open: true, times: [{ start: '09:00', end: '14:00' }, { start: '13:00', end: '17:00' }] }} onChange={noop} />
        </Spec>
        <Spec label="Bank holiday: a date, one time only">
          <HoursRow label="Good Friday" sub="Fri 26 Mar 2027" allowMore={false} value={{ open: true, times: [{ start: '10:00', end: '16:00' }] }} onChange={noop} />
        </Spec>
        <Spec label="Read only">
          <HoursRow label="Monday" disabled value={{ open: true, times: [{ start: '09:00', end: '13:00' }, { start: '13:30', end: '18:00' }] }} onChange={noop} />
        </Spec>
      </Section>

      <Section id="s-rule" title="Settings: sentence rule" note="A rule written as a sentence, with the numbers that can change as fields inside it.">
        <Spec label="Default (live)">
          <SentenceRule
            parts={[
              'If a patient cancels more than',
              { label: 'Hours before the appointment', value: hours, suffix: 'hours', min: 1, onChange: setHours },
              'before, refund',
              { label: 'Refund, per cent', value: pct, suffix: '%', max: 100, onChange: setPct },
            ]}
          />
        </Spec>
        <Spec label="Can be removed">
          <SentenceRule onRemove={noop} parts={['Between 24 hours and', { label: 'Hours', value: 2, suffix: 'hours', onChange: noop }, 'before, refund', { label: 'Refund', value: 50, suffix: '%', onChange: noop }]} />
        </Spec>
        <Spec label="Error">
          <SentenceRule error="Enter a refund between 0% and 100%." parts={['Less than 2 hours before, refund', { label: 'Refund', value: 120, suffix: '%', onChange: noop }]} />
        </Spec>
        <Spec label="Read only">
          <SentenceRule disabled parts={['Refund', { label: 'Deposit', value: 0, suffix: '%', onChange: noop }, 'of the deposit and', { label: 'Full price', value: 0, suffix: '%', onChange: noop }, 'of the full price.']} />
        </Spec>
      </Section>

      <Section id="s-journey" title="Settings: journey steps" note="The booking steps of one service. Drag by the handle, or use Move up and Move down; a screen reader hears the new position. Book appointment is always last.">
        <Spec label="Default (live)">
          <JourneySteps steps={steps} onChange={setSteps} />
        </Spec>
        <Spec label="Error: empty label">
          <JourneySteps steps={[{ kind: 'questionnaire', label: '' }, { kind: 'signup-pds', label: 'Your details' }, { kind: 'book', label: 'Choose a time' }]} errors={{ questionnaire: 'Enter what patients see.' }} onChange={noop} />
        </Spec>
        <Spec label="Read only">
          <JourneySteps disabled steps={steps} onChange={noop} />
        </Spec>
      </Section>

      <Section id="s-bulk" title="Settings: bulk bar" note="Lies over the services list's header row while rows are ticked, so the rows never move. Shown in place here.">
        <Spec label="Rows ticked (live: Clear hides it)">
          <div className="cx-svc__tablewrap" style={{ minHeight: '2.5rem' }}>
            <BulkBar count={ticked} noun={['service', 'services']} actions={bulkActions} more={bulkMore} onClear={() => setTicked(0)} />
          </div>
          {ticked === 0 && (
            <button type="button" className="cx-link" onClick={() => setTicked(3)}>
              Tick 3 again
            </button>
          )}
        </Spec>
        <Spec label="One row ticked">
          <div className="cx-svc__tablewrap" style={{ minHeight: '2.5rem' }}>
            <BulkBar count={1} noun={['service', 'services']} actions={bulkActions} onClear={noop} />
          </div>
        </Spec>
        <Spec label="An action not available">
          <div className="cx-svc__tablewrap" style={{ minHeight: '2.5rem' }}>
            <BulkBar count={2} noun={['service', 'services']} actions={[bulkActions[0], { ...bulkActions[1], isDisabled: true }]} onClear={noop} />
          </div>
        </Spec>
      </Section>
    </>
  );
}
