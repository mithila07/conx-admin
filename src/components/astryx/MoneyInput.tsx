import { NumberInput } from '@astryxdesign/core/NumberInput';

/*
 * A pounds field. Astryx has no money field, so this is NumberInput with a £ at the start,
 * two decimal places when not being edited, and no negative amounts unless min says so.
 * Empty is null, never NaN.
 */
type Props = {
  label: string;
  isLabelHidden?: boolean;
  value: number | null;
  onChange: (value: number | null) => void;
  description?: string;
  /** Shown under the field, in the error style. */
  error?: string;
  isDisabled?: boolean;
  min?: number;
  max?: number;
  width?: number | string;
};

const pounds = (n: number) => n.toFixed(2);

export function MoneyInput({ label, isLabelHidden, value, onChange, description, error, isDisabled, min = 0, max, width }: Props) {
  return (
    <NumberInput
      label={label}
      isLabelHidden={isLabelHidden}
      value={value !== null && Number.isFinite(value) ? value : null}
      onChange={onChange}
      hasClear
      startIcon={<span className="cx-money-input__sign" aria-hidden="true">£</span>}
      formatValue={pounds}
      min={min}
      max={max}
      step={1}
      description={description}
      status={error ? { type: 'error', message: error } : undefined}
      isDisabled={isDisabled}
      width={width}
    />
  );
}
