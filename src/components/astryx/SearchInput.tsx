import { TextInput } from '@astryxdesign/core/TextInput';
import { Icon } from '../ui/Icon';

/*
 * A search box. Astryx has no search field as such, so this is TextInput with the
 * Flaticon search icon and Astryx's clear button (not type="search", which adds
 * the browser's own second clear button). The label is for screen
 * readers only unless showLabel is set, as search boxes here sit above what they search.
 */
type Props = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  showLabel?: boolean;
  /** Enter in the box, for example to pick the first match. */
  onEnter?: () => void;
  width?: number | string;
};

export function SearchInput({ label, value, onChange, placeholder, showLabel = false, onEnter, width }: Props) {
  return (
    <TextInput
      label={label}
      isLabelHidden={!showLabel}
      value={value}
      onChange={onChange}
      placeholder={placeholder ?? label}
      startIcon={<Icon name="search" size={14} />}
      hasClear
      onEnter={onEnter}
      width={width}
    />
  );
}
