import { useState } from 'react';
import { Calendar } from '@astryxdesign/core/Calendar';
import { Popover } from '@astryxdesign/core/Popover';
import { Selector } from '@astryxdesign/core/Selector';
import type { Compare, Period } from '../../types/contract';
import { COMPARE_LABELS, PRESET_LABELS, formatRange, presetRange } from '../../lib/period';
import { Icon } from '../ui/Icon';
import './period.css';

export type PeriodValue = { period: Period; compare: Compare };

type Props = {
  value: PeriodValue;
  onChange: (value: PeriodValue) => void;
  /** Only periods the data supports. Weekly data can't support Today. */
  presets?: Exclude<Period['preset'], 'custom'>[];
  /** Pharmacy manager: group average. Super Admin: previous period. */
  compareOptions?: Compare[];
  allowCustom?: boolean;
};

/** One period control per page. Presets, an optional custom range, and Compare with. */
export function PeriodControl({
  value,
  onChange,
  presets = ['this-week', 'last-30', 'this-month'],
  compareOptions = ['group-average', 'previous-period', 'none'],
  allowCustom = true,
}: Props) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const { period, compare } = value;
  const isCustom = period.preset === 'custom';

  const onPresetChange = (value: string) => {
    const preset = value as Period['preset'];
    if (preset === 'custom') {
      // Keep the current dates as the starting custom range, then open the picker
      onChange({ compare, period: { ...period, preset: 'custom' } });
      setPickerOpen(true);
      return;
    }
    onChange({ compare, period: presetRange(preset) });
  };

  const onRangeChange = ({ start, end }: { start: string; end: string }) => {
    if (start && end) {
      onChange({ compare, period: { preset: 'custom', from: start, to: end } });
      setPickerOpen(false);
    }
  };

  return (
    <div className="cx-period" role="group" aria-label="Period">
      <div className="cx-period__field">
        <Selector
          label="Period"
          isLabelHidden
          value={period.preset}
          onChange={onPresetChange}
          options={[...presets.map((p) => ({ value: p, label: PRESET_LABELS[p] })), ...(allowCustom ? [{ value: 'custom', label: PRESET_LABELS.custom }] : [])]}
        />
      </div>

      {isCustom ? (
        <Popover
          label="Choose dates"
          isOpen={pickerOpen}
          onOpenChange={setPickerOpen}
          content={
            <div className="cx-period__picker">
              <Calendar mode="range" numberOfMonths={2} weekStartsOn="mon" value={{ start: period.from, end: period.to } as never} onChange={onRangeChange as never} />
            </div>
          }
        >
          {(trigger) => (
            <button type="button" className="cx-period__range" {...trigger} aria-label={`Dates: ${formatRange(period)}. Change dates`}>
              <Icon name="calendar" size={14} />
              <span className="cx-num">{formatRange(period)}</span>
            </button>
          )}
        </Popover>
      ) : (
        <span className="cx-period__dates cx-num">{formatRange(period)}</span>
      )}

      {compareOptions.length > 0 && (
        <div className="cx-period__field cx-period__compare">
          <span className="cx-period__compare-label" aria-hidden="true">
            Compare with
          </span>
          <Selector
            label="Compare with"
            isLabelHidden
            value={compare}
            onChange={(c) => onChange({ period, compare: c as Compare })}
            options={compareOptions.map((c) => ({ value: c, label: COMPARE_LABELS[c] }))}
          />
        </div>
      )}
    </div>
  );
}
