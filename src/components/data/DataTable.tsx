import { useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { LoadState } from '../../types/contract';
import { Icon } from '../ui/Icon';
import { EmptyView, ErrorView, Skeleton } from '../ui/States';
import './datatable.css';

export type Column<Row> = {
  id: string;
  header: string;
  /** Numbers align right and use tabular figures. */
  numeric?: boolean;
  render: (row: Row) => ReactNode;
  /** Present = sortable by this value. */
  sortValue?: (row: Row) => number | string;
};

type Sort = { id: string; dir: 'asc' | 'desc' };

type Props<Row> = {
  caption: string;
  columns: Column<Row>[];
  rows: Row[];
  rowKey: (row: Row) => string;
  /** One action per row, never a primary button on every row. */
  rowAction?: { label: (row: Row) => string; href: (row: Row) => string };
  defaultSort?: Sort;
  state?: LoadState;
  onRetry?: () => void;
  emptyTitle: string;
  emptyBody: string;
};

/** Sortable list with one row action. Built on Polaris s-table. */
export function DataTable<Row>({
  caption,
  columns,
  rows,
  rowKey,
  rowAction,
  defaultSort,
  state = 'ready',
  onRetry,
  emptyTitle,
  emptyBody,
}: Props<Row>) {
  const [sort, setSort] = useState<Sort | undefined>(defaultSort);

  const sorted = useMemo(() => {
    const col = columns.find((c) => c.id === sort?.id);
    if (!col?.sortValue || !sort) return rows;
    const get = col.sortValue;
    return [...rows].sort((a, b) => {
      const va = get(a);
      const vb = get(b);
      const cmp = typeof va === 'number' && typeof vb === 'number' ? va - vb : String(va).localeCompare(String(vb));
      return sort.dir === 'asc' ? cmp : -cmp;
    });
  }, [rows, columns, sort]);

  if (state === 'error') return <ErrorView what={caption} onRetry={onRetry} compact />;
  if (state === 'empty' || (state === 'ready' && rows.length === 0)) {
    return <EmptyView icon="list-check" title={emptyTitle} body={emptyBody} compact />;
  }

  const toggleSort = (id: string) =>
    setSort((s) => (s?.id === id ? { id, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { id, dir: 'desc' }));

  return (
    <div className="cx-table" aria-busy={state === 'loading'}>
      <p className="cx-visually-hidden" id={`${caption}-caption`}>
        {caption}
        {sort ? `, sorted by ${columns.find((c) => c.id === sort.id)?.header}, ${sort.dir === 'asc' ? 'ascending' : 'descending'}` : ''}
      </p>
      <s-table variant="auto">
        <s-table-header-row>
          {columns.map((c, i) => (
            <s-table-header key={c.id} listSlot={i === 0 ? 'primary' : 'labeled'} format={c.numeric ? 'numeric' : 'base'}>
              {c.sortValue ? (
                <button
                  type="button"
                  className={`cx-table__sort ${sort?.id === c.id ? 'is-sorted' : ''}`}
                  onClick={() => toggleSort(c.id)}
                  aria-label={`Sort by ${c.header}${
                    sort?.id === c.id ? `, currently ${sort.dir === 'asc' ? 'ascending' : 'descending'}` : ''
                  }`}
                >
                  {c.header}
                  <Icon
                    name={sort?.id === c.id ? (sort.dir === 'asc' ? 'sort-amount-up' : 'sort-amount-down') : 'sort-alt'}
                    size={12}
                  />
                </button>
              ) : (
                c.header
              )}
            </s-table-header>
          ))}
          {rowAction && (
            <s-table-header listSlot="inline">
              <span className="cx-visually-hidden">Action</span>
            </s-table-header>
          )}
        </s-table-header-row>
        <s-table-body>
          {state === 'loading'
            ? [0, 1, 2, 3].map((i) => (
                <s-table-row key={i}>
                  {columns.map((c) => (
                    <s-table-cell key={c.id}>
                      <Skeleton width={c.numeric ? 40 : 120} height={12} />
                    </s-table-cell>
                  ))}
                  {rowAction && <s-table-cell />}
                </s-table-row>
              ))
            : sorted.map((row) => (
                <s-table-row key={rowKey(row)}>
                  {columns.map((c) => (
                    <s-table-cell key={c.id}>
                      <span className={c.numeric ? 'cx-num' : undefined}>{c.render(row)}</span>
                    </s-table-cell>
                  ))}
                  {rowAction && (
                    <s-table-cell>
                      <Link to={rowAction.href(row)} className="cx-link cx-table__action">
                        {rowAction.label(row)}
                        <Icon name="angle-small-right" size={14} />
                      </Link>
                    </s-table-cell>
                  )}
                </s-table-row>
              ))}
        </s-table-body>
      </s-table>
      {state === 'loading' && <span className="cx-visually-hidden" role="status">Loading {caption}</span>}
    </div>
  );
}
