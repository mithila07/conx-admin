import { Button } from '@astryxdesign/core/Button';
import { Switch } from '@astryxdesign/core/Switch';
import { TimeInput } from '@astryxdesign/core/TimeInput';
import type { ReactNode } from 'react';
import { Icon } from '../ui/Icon';

export type HoursTime = { start: string; end: string };
export type HoursValue = { open: boolean; times: HoursTime[] };

/** One time to begin with, and up to three more. */
const MAX_TIMES = 4;

type Props = {
  /** The day, or the name of a bank holiday. */
  label: string;
  /** A second line under the label, such as the date. */
  sub?: string;
  value: HoursValue;
  onChange: (next: HoursValue) => void;
  /** Bank holidays have one opening time only. */
  allowMore?: boolean;
  disabled?: boolean;
  /** Words for other uses, such as working hours: the switch, the closed line, and the two ends of a time. */
  words?: { on: string; off: string; offLine: string; starts: string; ends: string };
  /** No switch: the times only (a shift being added). */
  noSwitch?: boolean;
  /** After the times, such as a number of clinicians. */
  extra?: ReactNode;
  /** A problem found outside, such as a time outside opening hours. */
  problem?: string | null;
};
const HOURS_WORDS = { on: 'Open', off: 'Closed', offLine: "Patients can't book on this day.", starts: 'opens', ends: 'closes' };

const mins = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const clock = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const LAST = mins('23:45');

/** What is wrong with a day's hours, or null. */
export function hoursError(v: HoursValue): string | null {
  if (!v.open) return null;
  for (const [i, t] of v.times.entries()) {
    if (t.end <= t.start) return 'Closing time must be after opening time.';
    const before = v.times[i - 1];
    if (before && t.start <= before.end) return `The next opening time must be after ${before.end}, when the one before it closes.`;
  }
  return null;
}

/**
 * Adds an opening time. A single time that runs across lunch becomes a morning and an afternoon
 * (09:00 to 13:00, 14:00 to 18:00), which is why most pharmacies add one. Otherwise it goes an hour after the last.
 */
function addTime(times: HoursTime[]): HoursTime[] {
  const last = times[times.length - 1];
  if (times.length === 1 && last.start < '13:00' && last.end > '14:00') {
    return [
      { start: last.start, end: '13:00' },
      { start: '14:00', end: last.end },
    ];
  }
  const start = mins(last.end) + 60;
  return [...times, { start: clock(start), end: clock(Math.min(LAST, start + 120)) }];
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

/** One day: open or closed, one opening time, and up to three more. */
export function HoursRow({ label, sub, value, onChange, allowMore = true, disabled = false, words = HOURS_WORDS, noSwitch = false, extra, problem }: Props) {
  const { times } = value;
  const error = hoursError(value) ?? (value.open ? (problem ?? null) : null);
  const set = (i: number, patch: Partial<HoursTime>) => onChange({ ...value, times: times.map((t, j) => (j === i ? { ...t, ...patch } : t)) });
  const several = times.length > 1;
  const canAdd = allowMore && !disabled && !error && times.length < MAX_TIMES && mins(times[times.length - 1].end) + 60 < LAST;

  return (
    <div className={`cx-hours ${value.open ? '' : 'is-closed'} ${noSwitch ? 'no-switch' : ''} ${extra ? 'has-extra' : ''}`} role="group" aria-label={label}>
      <div className="cx-hours__day">
        <span className="cx-hours__name">{label}</span>
        {sub && <span className="cx-hours__sub cx-num">{sub}</span>}
      </div>
      {!noSwitch && (
        <Switch
          label={value.open ? words.on : words.off}
          aria-label={`${label}: ${words.on.toLowerCase()}`}
          value={value.open}
          isDisabled={disabled}
          onChange={(open) => onChange({ ...value, open })}
        />
      )}
      <div className="cx-hours__times">
        {value.open ? (
          <>
            {times.map((t, i) => {
              const name = several ? `${label}, time ${i + 1}` : label;
              return (
                <div key={i} className="cx-hours__range">
                  <Time label={`${name} ${words.starts}`} value={t.start} disabled={disabled} onChange={(start) => set(i, { start })} />
                  <span aria-hidden="true">to</span>
                  <Time label={`${name} ${words.ends}`} value={t.end} disabled={disabled} onChange={(end) => set(i, { end })} />
                  {i > 0 && !disabled && (
                    <Button
                      label={`Remove ${name}`}
                      isIconOnly
                      variant="ghost"
                      icon={<Icon name="trash" size={14} />}
                      onClick={() => onChange({ ...value, times: times.filter((_, j) => j !== i) })}
                    />
                  )}
                  {canAdd && i === times.length - 1 && (
                    <Button
                      label="Add another time"
                      aria-label={`Add another time on ${label}`}
                      variant="ghost"
                      icon={<Icon name="plus" size={14} />}
                      onClick={() => onChange({ ...value, times: addTime(times) })}
                    />
                  )}
                </div>
              );
            })}
            {error && (
              <p className="cx-hours__error" role="alert">
                <Icon name="triangle-warning" size={12} /> {error}
              </p>
            )}
          </>
        ) : (
          <span className="cx-hours__closed">{words.offLine}</span>
        )}
      </div>
      {extra && <div className="cx-hours__extra">{extra}</div>}
    </div>
  );
}
