import { useState, type ReactNode } from 'react';
import { HoursRow, type HoursValue } from '../../components/settings/HoursRow';
import { SaveBar } from '../../components/settings/SaveBar';
import { SentenceRule } from '../../components/settings/SentenceRule';
import { SettingsNav } from '../../components/settings/SettingsNav';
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

/** Review-only: the four custom Settings components, each in every state. Shown on /dev/components. */
export function SettingsGallery({ Section }: { Section: (p: { id: string; title: string; note?: ReactNode; children: ReactNode }) => ReactNode }) {
  const [day, setDay] = useState<HoursValue>({ open: true, start: '09:00', end: '18:00', breaks: [{ start: '13:00', end: '13:30' }] });
  const [hours, setHours] = useState(24);
  const [pct, setPct] = useState(100);
  const nav = (q?: string) => (
    <div className="cx-set__nav" style={{ position: 'static', maxWidth: '17.5rem' }}>
      <SettingsNav current="opening-hours" initialQuery={q} />
    </div>
  );

  return (
    <>
      <Section id="s-nav" title="Settings: nav" note="The left pane. Search matches titles, keywords and the old menu names. Up and down arrows move through the list; Enter opens the first match.">
        <Spec label="Default, with one selected">{nav()}</Spec>
        <Spec label="Search matched an old name">{nav('pre-consult')}</Spec>
        <Spec label="Search, no results">{nav('zzz')}</Spec>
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

      <Section id="s-hours" title="Settings: hours row" note="One day: open or closed, two times in 15-minute steps, and breaks.">
        <Spec label="Open, with a break (live)">
          <HoursRow label="Monday" value={day} onChange={setDay} />
        </Spec>
        <Spec label="Closed">
          <HoursRow label="Sunday" value={{ open: false, start: '10:00', end: '16:00' }} onChange={noop} />
        </Spec>
        <Spec label="Error: closes before it opens">
          <HoursRow label="Saturday" value={{ open: true, start: '17:00', end: '09:00' }} onChange={noop} />
        </Spec>
        <Spec label="Error: break outside the hours">
          <HoursRow label="Friday" value={{ open: true, start: '09:00', end: '12:00', breaks: [{ start: '13:00', end: '13:30' }] }} onChange={noop} />
        </Spec>
        <Spec label="Bank holiday: a date, no breaks">
          <HoursRow label="Good Friday" sub="Fri 26 Mar 2027" allowBreaks={false} value={{ open: true, start: '10:00', end: '16:00' }} onChange={noop} />
        </Spec>
        <Spec label="Read only">
          <HoursRow label="Monday" disabled value={{ open: true, start: '09:00', end: '18:00', breaks: [{ start: '13:00', end: '13:30' }] }} onChange={noop} />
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
    </>
  );
}
