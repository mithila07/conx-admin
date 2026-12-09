import { Button } from '@astryxdesign/core/Button';
import { Switch } from '@astryxdesign/core/Switch';
import { TimeInput } from '@astryxdesign/core/TimeInput';
import { TIMES } from '../../lib/settings';
import { Icon } from '../ui/Icon';

export type HoursValue = { open: boolean; start: string; end: string; breaks?: { start: string; end: string }[] };

type Props = {
  /** The day, or the name of a bank holiday. */
  label: string;
  /** A second line under the label, such as the date. */
  sub?: string;
  value: HoursValue;
  onChange: (next: HoursValue) => void;
  /** Bank holidays have no breaks. */
  allowBreaks?: boolean;
  disabled?: boolean;
};

const after = (t: string, minutes: number) => TIMES[Math.min(TIMES.length - 1, Math.max(0, TIMES.indexOf(t)) + minutes / 15)];

/** What is wrong with a day's hours, or null. */
export function hoursError(v: HoursValue): string | null {
  if (!v.open) return null;
  if (v.end <= v.start) return 'Closing time must be after opening time.';
  for (const b of v.breaks ?? []) {
    if (b.end <= b.start) return 'A break must end after it starts.';
    if (b.start < v.start || b.end > v.end) return 'Breaks must fall inside the opening hours.';
  }
  return null;
}

function Time({ label, value, onChange, disabled }: { label: string; value: string; onChange: (v: string) => void; disabled?: boolean }) {
  return (
    <span className="cx-hours__time">
      {/* Quarter hours, 24-hour clock (en-GB from AstryxProvider). Cleared keeps the last time. */}
      <TimeInput
        label={label}
        isLabelHidden
        increment={15}
        value={value as never}
        isDisabled={disabled}
        onChange={(v) => onChange(v ? String(v).slice(0, 5) : value)}
        width={120}
      />
    </span>
  );
}

/** One day: open or closed, opening and closing time, and any breaks. */
export function HoursRow({ label, sub, value, onChange, allowBreaks = true, disabled = false }: Props) {
  const breaks = value.breaks ?? [];
  const error = hoursError(value);
  const setBreak = (i: number, patch: Partial<{ start: string; end: string }>) => onChange({ ...value, breaks: breaks.map((b, j) => (j === i ? { ...b, ...patch } : b)) });

  return (
    <div className={`cx-hours ${value.open ? '' : 'is-closed'}`} role="group" aria-label={label}>
      <div className="cx-hours__day">
        <span className="cx-hours__name">{label}</span>
        {sub && <span className="cx-hours__sub cx-num">{sub}</span>}
      </div>
      <Switch
        label={value.open ? 'Open' : 'Closed'}
        aria-label={`${label}: open`}
        value={value.open}
        isDisabled={disabled}
        onChange={(open) => onChange({ ...value, open })}
      />
      <div className="cx-hours__times">
        {value.open ? (
          <>
            <div className="cx-hours__range">
              <Time label={`${label} opens`} value={value.start} disabled={disabled} onChange={(start) => onChange({ ...value, start })} />
              <span aria-hidden="true">to</span>
              <Time label={`${label} closes`} value={value.end} disabled={disabled} onChange={(end) => onChange({ ...value, end })} />
              {allowBreaks && !disabled && (
                <Button
                  label="Add break"
                  variant="ghost"
                  icon={<Icon name="plus" size={14} />}
                  onClick={() => {
                    const start = breaks.length ? after(breaks[breaks.length - 1].end, 60) : '13:00';
                    onChange({ ...value, breaks: [...breaks, { start, end: after(start, 30) }] });
                  }}
                />
              )}
            </div>
            {breaks.map((b, i) => (
              <div key={i} className="cx-hours__range is-break">
                <span className="cx-hours__breaklabel">Break</span>
                <Time label={`${label} break ${i + 1} starts`} value={b.start} disabled={disabled} onChange={(start) => setBreak(i, { start })} />
                <span aria-hidden="true">to</span>
                <Time label={`${label} break ${i + 1} ends`} value={b.end} disabled={disabled} onChange={(end) => setBreak(i, { end })} />
                {!disabled && (
                  <Button
                    label={`Remove ${label} break ${i + 1}`}
                    isIconOnly
                    variant="ghost"
                    icon={<Icon name="trash" size={14} />}
                    onClick={() => onChange({ ...value, breaks: breaks.filter((_, j) => j !== i) })}
                  />
                )}
              </div>
            ))}
            {error && (
              <p className="cx-hours__error" role="alert">
                <Icon name="triangle-warning" size={12} /> {error}
              </p>
            )}
          </>
        ) : (
          <span className="cx-hours__closed">Patients can't book on this day.</span>
        )}
      </div>
    </div>
  );
}
