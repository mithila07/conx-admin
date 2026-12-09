import { Selector } from '@astryxdesign/core/Selector';
import { Icon } from '../ui/Icon';
import './switcher.css';

export type SwitcherItem = { id: string; name: string; meta?: string };

type Props = {
  /** What is being switched: "Branch" for pharmacy managers, "Client" for Super Admin. */
  kind: string;
  items: SwitcherItem[];
  currentId: string;
  onChange: (id: string) => void;
  /** Super Admin searches across all clients. */
  searchable?: boolean;
  /** Optional first option, for example "All clients". */
  allOption?: SwitcherItem;
};

/**
 * Pharmacy manager: only the branches they've been added to.
 * Super Admin: all clients, with search.
 * One item only: a plain label, no dropdown.
 */
export function ContextSwitcher({ kind, items, currentId, onChange, searchable = false, allOption }: Props) {
  const all = allOption ? [allOption, ...items] : items;
  const current = all.find((i) => i.id === currentId) ?? all[0];
  const icon = <Icon name={kind === 'Client' ? 'building' : 'shopping-bag'} size={14} className="cx-switcher__icon" />;

  // One item only: no dropdown
  if (all.length <= 1) {
    return (
      <div className="cx-switcher cx-switcher--static" aria-label={`${kind}: ${current?.name}`}>
        {icon}
        <span className="cx-switcher__kind">{kind}</span>
        <span className="cx-switcher__name">{current?.name}</span>
      </div>
    );
  }

  // An Astryx Selector dressed as the header pill. Arrow keys move, Enter or a click switches.
  return (
    <Selector
      label={kind === 'Branch' ? "Branches you've been added to" : `Switch ${kind.toLowerCase()}`}
      isLabelHidden
      value={current.id}
      onChange={(id) => id !== currentId && onChange(id)}
      options={all.map((i) => ({ value: i.id, label: i.name, description: i.meta }))}
      hasSearch={searchable}
      searchPlaceholder={`Search ${all.length - (allOption ? 1 : 0)} ${kind.toLowerCase()}s`}
      emptySearchText={`No ${kind.toLowerCase()}s match.`}
      startIcon={icon}
      renderValue={(o) => (
        <span className="cx-switcher__value">
          <span className="cx-switcher__kind">{kind}</span>
          <span className="cx-switcher__name">{o.label}</span>
        </span>
      )}
      controlClassName="cx-switcher"
      width="auto"
    />
  );
}
