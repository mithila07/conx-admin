import { MoreMenu } from '@astryxdesign/core/MoreMenu';
import { csvText, downloadText } from '../../lib/payments';
import { Icon } from './Icon';

type Props = {
  /** What the list is, for screen readers and the file name: "Orders" saves orders.csv. */
  list: string;
  head: string[];
  /** Built only when asked for: exactly the rows on screen, with nothing cut to a page. */
  rows: () => (string | number)[][];
};

/** The ⋯ menu over a table, with Export (CSV). Leave it out when the table has no rows. */
export function ExportCsv({ list, head, rows }: Props) {
  return (
    <MoreMenu
      label={`More for ${list}`}
      variant="ghost"
      size="sm"
      items={[{ label: 'Export (CSV)', icon: <Icon name="download" size={14} />, onClick: () => downloadText(`${list.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.csv`, csvText(head, rows())) }]}
    />
  );
}
