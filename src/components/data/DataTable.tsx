import { useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow } from '@astryxdesign/core/Table';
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

/** Sortable list with one row action. Built on the Astryx Table (rows composed here). */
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
      <Table aria-labelledby={`${caption}-caption`} hasHover verticalAlign="middle">
        <TableHeader>
          <TableRow isHeaderRow>
            {columns.map((c) => (
              <TableHeaderCell key={c.id} scope="col" className={c.numeric ? 'cx-table__num' : undefined}>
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
              </TableHeaderCell>
            ))}
            {rowAction && (
              <TableHeaderCell scope="col">
                <span className="cx-visually-hidden">Action</span>
              </TableHeaderCell>
            )}
          </TableRow>
        </TableHeader>
        <TableBody>
          {state === 'loading'
            ? [0, 1, 2, 3].map((i) => (
                <TableRow key={i}>
                  {columns.map((c) => (
                    <TableCell key={c.id} className={c.numeric ? 'cx-table__num' : undefined}>
                      <Skeleton width={c.numeric ? 40 : 120} height={12} />
                    </TableCell>
                  ))}
                  {rowAction && <TableCell />}
                </TableRow>
              ))
            : sorted.map((row) => (
                <TableRow key={rowKey(row)}>
                  {columns.map((c) => (
                    <TableCell key={c.id} className={c.numeric ? 'cx-table__num' : undefined}>
                      <span className={c.numeric ? 'cx-num' : undefined}>{c.render(row)}</span>
                    </TableCell>
                  ))}
                  {rowAction && (
                    <TableCell className="cx-table__num">
                      <Link to={rowAction.href(row)} className="cx-link cx-table__action">
                        {rowAction.label(row)}
                        <Icon name="angle-small-right" size={14} />
                      </Link>
                    </TableCell>
                  )}
                </TableRow>
              ))}
        </TableBody>
      </Table>
      {state === 'loading' && <span className="cx-visually-hidden" role="status">Loading {caption}</span>}
    </div>
  );
}
