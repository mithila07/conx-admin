import { Tab, TabList } from '@astryxdesign/core';
import { Icon } from '../ui/Icon';

export type TabItem = { id: string; label: string; count?: number; /** Shows the count as a warning when above 0. */ warn?: boolean };

type Props = { label: string; items: TabItem[]; current: string; onChange: (id: string) => void; /** The panel the tabs control. */ controls?: string };

function Count({ t }: { t: TabItem }) {
  if (t.count === undefined) return null;
  const warn = t.warn && t.count > 0;
  return (
    <span className={`cx-tab__count cx-num ${warn ? 'is-warn' : ''}`}>
      {warn && <Icon name="triangle-warning" size={10} />}
      {t.count.toLocaleString('en-GB')}
      {warn && <span className="cx-visually-hidden"> to review</span>}
    </span>
  );
}

/** A row of in-page tabs with optional counts: the Astryx TabList in the WAI-ARIA tabs pattern. */
export function Tabs({ label, items, current, onChange, controls }: Props) {
  return (
    <TabList role="tablist" aria-label={label} value={current} onChange={onChange} hasDivider className="cx-tablist">
      {items.map((t) => (
        <Tab key={t.id} value={t.id} label={t.label} panelId={controls} endContent={<Count t={t} />} />
      ))}
    </TabList>
  );
}

/** Saved views above a list: the same tabs, always with counts. */
export function SavedViews(props: Props) {
  return <Tabs {...props} />;
}
