import { useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@astryxdesign/core/Button';
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { Collapsible } from '@astryxdesign/core/Collapsible';
import { Pagination } from '@astryxdesign/core/Pagination';
import { Selector } from '@astryxdesign/core/Selector';
import { Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow } from '@astryxdesign/core/Table';
import type { RecallChannel } from '../../../types/contract';
import { SearchInput } from '../../../components/astryx/SearchInput';
import { StatusBadge } from '../../../components/data/StatusBadge';
import { FilterBar, type FilterDef, type FilterValue } from '../../../components/patients/FilterBar';
import { ExportCsv } from '../../../components/ui/ExportCsv';
import { Icon } from '../../../components/ui/Icon';
import { EmptyView, Skeleton } from '../../../components/ui/States';
import { SEND_STATUS, isOpened, type PatientLine, type SendStatus } from '../../../lib/campaignPatients';
import { formatCount, plural } from '../../../lib/format';
import { fmtDate } from '../../../lib/patients';
import { CHANNEL, CHANNEL_ORDER, MATCHED } from '../../../lib/recall';
import { fmtDayTime } from './shared';

type SortId = 'name' | 'nhs' | 'why' | 'last' | 'reach' | 'branch' | 'status' | 'booked';
type Filters = { age: string[]; sex: string[]; last: string; reach: string[]; branch: string[]; status: string[]; opened: string };
const NONE: Filters = { age: [], sex: [], last: '', reach: [], branch: [], status: [], opened: '' };
const AGES: [string, number, number][] = [['0–17', 0, 17], ['18–39', 18, 39], ['40–64', 40, 64], ['65+', 65, 200]];
const SIZES = [25, 50, 100];
const RANK = Object.keys(SEND_STATUS);

const SORT: Record<SortId, (l: PatientLine) => string | number> = {
  name: (l) => l.name,
  nhs: (l) => l.nhs4 ?? '',
  why: (l) => l.why,
  last: (l) => l.lastVisit ?? '',
  reach: (l) => l.reach.length * 10 - CHANNEL_ORDER.indexOf(l.reach[0]),
  branch: (l) => l.branch,
  booked: (l) => l.bookedFor ?? '',
  status: (l) => RANK.indexOf(l.status ?? 'queued'),
};
const maskNhs = (l: PatientLine) => (l.nhs4 ? `••• ••• ${l.nhs4}` : 'Not known');

/** The ways a patient can be reached: an icon each, named for screen readers and on hover. */
export function Reach({ ways }: { ways: RecallChannel[] }) {
  if (!ways.length) return <span className="cx-rv__muted">None</span>;
  return (
    <span className="cx-plt__reach">
      {CHANNEL_ORDER.filter((c) => ways.includes(c)).map((c) => (
        <span key={c} title={CHANNEL[c].label}>
          <Icon name={CHANNEL[c].icon} size={14} />
          <span className="cx-visually-hidden">{CHANNEL[c].label}</span>
        </span>
      ))}
    </span>
  );
}

type Props = {
  /** What this list is: names the table, the search and the export. */
  label: string;
  lines: PatientLine[];
  loading?: boolean;
  /** Every patient is ticked; unticking leaves them out of the campaign. */
  pick?: { excluded: ReadonlySet<string>; onChange: (ids: string[], exclude: boolean) => void };
  /** Ticks choose patients for these actions. Leave out both for a list to read. */
  actions?: (picked: PatientLine[], done: () => void) => ReactNode;
  /** Adds each patient's status in the campaign. */
  withStatus?: boolean;
  /** Shows the appointment each patient booked, in place of why they're eligible. */
  booking?: boolean;
  /** Patients who get nothing more from this campaign. */
  stopped?: ReadonlySet<string>;
  /** Called when the list is exported, so it is logged. */
  onExport?: () => void;
  empty?: { title: string; body: string };
};

/**
 * The patients in an audience or a campaign: search, filters, sorting on every column, and actions on
 * everyone who matches, not only the page on screen. One component, used everywhere in Campaigns.
 */
export function PatientTable({ label, lines, loading = false, pick, actions, withStatus = false, booking = false, stopped, onExport, empty }: Props) {
  const [q, setQ] = useState('');
  const [f, setF] = useState<Filters>(NONE);
  const [sort, setSort] = useState<{ id: SortId; dir: 1 | -1 }>({ id: 'name', dir: 1 });
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(25);
  const [chosen, setChosen] = useState<ReadonlySet<string>>(new Set());
  const branches = useMemo(() => [...new Set(lines.map((l) => l.branch))].sort(), [lines]);
  const statuses = useMemo(() => RANK.filter((s) => lines.some((l) => l.status === s)) as SendStatus[], [lines]);

  const filters: FilterDef[] = [
    { id: 'age', label: 'Age', kind: 'multi', value: f.age, options: AGES.map(([a]) => ({ value: a, label: a })) },
    { id: 'sex', label: 'Sex', kind: 'multi', value: f.sex, options: ['Female', 'Male', 'Other'].map((s) => ({ value: s, label: s })) },
    { id: 'last', label: 'Last visit', kind: 'single', value: f.last, options: [{ value: '30', label: 'Last 30 days' }, { value: '90', label: 'Last 3 months' }, { value: '365', label: 'Last 12 months' }, { value: 'over', label: 'Over 12 months ago' }] },
    { id: 'reach', label: 'Can be reached by', kind: 'multi', value: f.reach, options: CHANNEL_ORDER.map((c) => ({ value: c, label: CHANNEL[c].label })) },
    { id: 'branch', label: 'Branch', kind: 'multi', value: f.branch, options: branches.map((b) => ({ value: b, label: b })) },
    ...(withStatus
      ? ([
          { id: 'status', label: 'Status', kind: 'multi', value: f.status, options: statuses.map((s) => ({ value: s, label: SEND_STATUS[s].label })) },
          { id: 'opened', label: 'Opened', kind: 'single', value: f.opened, options: [{ value: 'yes', label: 'Opened or read' }, { value: 'no', label: 'Not opened' }] },
        ] as FilterDef[])
      : []),
  ];

  const found = useMemo(() => {
    const t = q.trim().toLowerCase();
    const digits = t.replace(/\D/g, '');
    const newest = lines.reduce((m, l) => (l.lastVisit && l.lastVisit > m ? l.lastVisit : m), '');
    const ago = (l: PatientLine) => (l.lastVisit ? (Date.parse(newest) - Date.parse(l.lastVisit)) / 864e5 : Infinity);
    const get = SORT[sort.id];
    return lines
      .filter(
        (l) =>
          (!t || l.name.toLowerCase().includes(t) || (digits.length >= 2 && !!l.nhs4 && digits.slice(-4).length >= 2 && l.nhs4.includes(digits.slice(-4)))) &&
          (!f.age.length || AGES.some(([a, lo, hi]) => f.age.includes(a) && l.age !== null && l.age >= lo && l.age <= hi)) &&
          (!f.sex.length || (!!l.sex && f.sex.includes(l.sex))) &&
          (!f.last || (f.last === 'over' ? ago(l) > 365 : ago(l) <= Number(f.last))) &&
          (!f.reach.length || l.reach.some((c) => f.reach.includes(c))) &&
          (!f.branch.length || f.branch.includes(l.branch)) &&
          (!f.status.length || (!!l.status && f.status.includes(l.status))) &&
          (!f.opened || (f.opened === 'yes' ? isOpened(l.status) : !isOpened(l.status))),
      )
      .sort((a, b) => (get(a) > get(b) ? 1 : get(a) < get(b) ? -1 : a.name.localeCompare(b.name)) * sort.dir);
  }, [lines, q, f, sort]);

  const pages = Math.max(1, Math.ceil(found.length / size));
  const at = Math.min(page, pages);
  const shown = found.slice((at - 1) * size, at * size);
  const filtered = !!q.trim() || filters.some((x) => x.value.length > 0);
  const clear = () => {
    setQ('');
    setF(NONE);
    setPage(1);
  };

  const ticks = !!pick || !!actions;
  const isOn = (l: PatientLine) => (pick ? !pick.excluded.has(l.id) : chosen.has(l.id));
  const set = (ls: PatientLine[], on: boolean) => {
    if (pick) pick.onChange(ls.map((l) => l.id), !on);
    else {
      const next = new Set(chosen);
      ls.forEach((l) => (on ? next.add(l.id) : next.delete(l.id)));
      setChosen(next);
    }
  };
  const pageOn = shown.filter(isOn).length;
  const on = lines.filter(isOn);
  const foundOn = found.filter(isOn).length;

  const head = (id: SortId, text: string) => {
    const is = sort.id === id;
    return (
      <TableHeaderCell scope="col" aria-sort={is ? (sort.dir === 1 ? 'ascending' : 'descending') : undefined}>
        <button type="button" className={`cx-ptable__sort ${is ? 'is-on' : ''}`} onClick={() => setSort({ id, dir: is && sort.dir === 1 ? -1 : 1 })} aria-label={`Sort by ${text.toLowerCase()}${is ? `, now ${sort.dir === 1 ? 'ascending' : 'descending'}` : ''}`}>
          {text}
          <Icon name={is ? (sort.dir === 1 ? 'arrow-small-up' : 'arrow-small-down') : 'sort-alt'} size={12} />
        </button>
      </TableHeaderCell>
    );
  };

  const exported = () => {
    onExport?.();
    return (actions && on.length ? on : pick ? found.filter(isOn) : found).map((l) => [l.name, l.age ?? '', l.nhs4 ? `ending ${l.nhs4}` : '', booking ? (l.bookedFor ?? '').replace('T', ' ').slice(0, 16) : l.why, l.lastVisit ?? '', l.reach.map((c) => CHANNEL[c].label).join('; '), l.branch, ...(withStatus ? [l.status ? SEND_STATUS[l.status].label : ''] : [])]);
  };

  if (!loading && lines.length === 0) return <EmptyView icon="users" title={empty?.title ?? 'No patients here'} body={empty?.body ?? 'Patients show here when they meet the criteria.'} compact />;

  return (
    <div className="cx-plt">
      <FilterBar
        search={q}
        onSearch={(v) => { setQ(v); setPage(1); }}
        searchLabel={`Search ${label}`}
        searchPlaceholder="Search by name or NHS number"
        filters={filters}
        onChange={(id, v: FilterValue) => { setF((x) => ({ ...x, [id]: v })); setPage(1); }}
        onClear={clear}
        resultLabel={loading ? undefined : plural(found.length, 'patient')}
      />

      {!loading && (
        <div className={`cx-plt__bar ${ticks ? '' : 'is-plain'}`}>
          {pick && (
            <>
              <p className="cx-num" role="status">
                {on.length === lines.length ? <strong>All {formatCount(lines.length)} selected</strong> : <><strong>{formatCount(on.length)} of {formatCount(lines.length)} selected</strong></>}
                {filtered && ` · ${formatCount(found.length)} match`}
              </p>
              {foundOn > 0 && <Button label={`Exclude ${filtered ? `the ${formatCount(foundOn)} who match` : 'everyone'}`} variant="secondary" size="sm" onClick={() => set(found, false)} />}
              {foundOn < found.length && <Button label={filtered ? `Select the ${formatCount(found.length)} who match` : 'Select everyone'} variant="secondary" size="sm" onClick={() => set(found, true)} />}
            </>
          )}
          {actions && (
            <>
              <p className="cx-num" role="status">{on.length ? <strong>{on.length === found.length ? `All ${formatCount(on.length)}` : formatCount(on.length)} selected</strong> : 'Tick patients to act on them'}</p>
              {foundOn < found.length && <Button label={`Select all ${formatCount(found.length)}${filtered ? ' who match' : ''}`} variant="ghost" size="sm" onClick={() => set(found, true)} />}
              {on.length > 0 && (
                <>
                  {actions(on, () => setChosen(new Set()))}
                  <Button label="Clear" variant="ghost" size="sm" onClick={() => setChosen(new Set())} />
                </>
              )}
            </>
          )}
          <span className="cx-plt__more"><ExportCsv list={label} head={['Patient', 'Age', 'NHS number', booking ? 'Appointment' : 'Why eligible', 'Last visit', 'Can be reached by', 'Branch', ...(withStatus ? ['Status'] : [])]} rows={exported} /></span>
        </div>
      )}

      {!loading && found.length === 0 ? (
        <EmptyView icon="search" title="No patients match" body="Try another name, or clear the filters." action={<Button label="Clear filters" variant="secondary" onClick={clear} />} compact />
      ) : (
        <>
          <div className="cx-ptable__wrap cx-plt__scroll" aria-busy={loading}>
            <Table aria-label={label} hasHover verticalAlign="top">
              <TableHeader>
                <TableRow isHeaderRow>
                  {ticks && (
                    <TableHeaderCell scope="col" className="cx-plt__tick">
                      <CheckboxInput label={pageOn === shown.length ? 'Untick this page' : 'Tick this page'} isLabelHidden size="sm" value={shown.length > 0 && pageOn === shown.length ? true : pageOn ? 'indeterminate' : false} onChange={() => set(shown, pageOn !== shown.length)} />
                    </TableHeaderCell>
                  )}
                  {head('name', 'Patient')}
                  {withStatus && head('status', 'Status')}
                  {head('nhs', 'NHS number')}
                  {booking ? head('booked', 'Appointment') : head('why', 'Why eligible')}
                  {head('last', 'Last visit')}
                  {head('reach', 'Can be reached by')}
                  {head('branch', 'Branch')}
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading
                  ? Array.from({ length: 8 }, (_, i) => (
                      <TableRow key={i}>{[...(ticks ? [18] : []), 130, ...(withStatus ? [80] : []), 90, 170, 80, 60, 110].map((w, j) => <TableCell key={j}><Skeleton width={w} height={14} /></TableCell>)}</TableRow>
                    ))
                  : shown.map((l) => (
                      <TableRow key={l.id} className={pick && !isOn(l) ? 'is-out' : ''}>
                        {ticks && (
                          <TableCell className="cx-plt__tick">
                            <CheckboxInput label={pick ? `Include ${l.name}` : `Select ${l.name}`} isLabelHidden size="sm" value={isOn(l)} onChange={(v) => set([l], v)} />
                          </TableCell>
                        )}
                        <TableCell>
                          <span className="cx-ptable__cell">
                            {l.recordId ? <Link to={`/pm/patients/${l.recordId}`} className="cx-ptable__name">{l.name}</Link> : <strong className="cx-plt__name">{l.name}</strong>}
                            <span className="cx-ptable__sub cx-num">{l.age === null ? 'Age not known' : `${l.age}, ${l.sex?.toLowerCase()}`}</span>
                          </span>
                        </TableCell>
                        {withStatus && (
                          <TableCell>
                            <span className="cx-ptable__cell">
                              {l.status && <StatusBadge {...SEND_STATUS[l.status]} />}
                              {stopped?.has(l.id) ? <span className="cx-ptable__sub">No more messages</span> : l.detail ? <span className="cx-ptable__sub">{l.detail}</span> : null}
                            </span>
                          </TableCell>
                        )}
                        <TableCell><span className="cx-num cx-plt__nhs" aria-label={l.nhs4 ? `NHS number ending ${l.nhs4}` : 'NHS number not known'}>{maskNhs(l)}</span></TableCell>
                        <TableCell>
                          {booking ? (
                            <span className="cx-ptable__cell">
                              <span className="cx-num cx-plt__nhs">{l.bookedFor ? fmtDayTime(l.bookedFor) : '–'}</span>
                              {l.matched && <span className="cx-ptable__sub">{MATCHED[l.matched]}</span>}
                            </span>
                          ) : (
                            <span className="cx-plt__why">{l.why}</span>
                          )}
                        </TableCell>
                        <TableCell><span className="cx-num cx-plt__nhs">{l.lastVisit ? fmtDate(l.lastVisit) : 'No visit yet'}</span></TableCell>
                        <TableCell><Reach ways={l.reach} /></TableCell>
                        <TableCell><span className="cx-plt__nhs">{l.branch}</span></TableCell>
                      </TableRow>
                    ))}
              </TableBody>
            </Table>
          </div>
          {!loading && found.length > SIZES[0] && (
            <div className="cx-plt__foot">
              <Selector label="Patients on a page" isLabelHidden width={130} value={String(size)} onChange={(v: string) => { setSize(Number(v)); setPage(1); }} options={SIZES.map((n) => ({ value: String(n), label: `${n} a page` }))} />
              <span className="cx-rv__muted cx-num">{formatCount((at - 1) * size + 1)} to {formatCount(Math.min(found.length, at * size))} of {formatCount(found.length)}</span>
              <Pagination page={at} onChange={setPage} totalItems={found.length} pageSize={size} size="sm" label={`Pages of ${label}`} />
            </div>
          )}
        </>
      )}
    </div>
  );
}

/** Who is left out and why. Patients taken out by hand can come back; the automatic ones can't. */
export function ExcludedPanel({ manual, auto, onAddBack, open = false }: { manual: PatientLine[]; auto: { line: PatientLine; reason: string }[]; onAddBack?: (ids: string[]) => void; open?: boolean }) {
  const [q, setQ] = useState('');
  const [why, setWhy] = useState('all');
  const [dir, setDir] = useState<1 | -1>(1);
  const [by, setBy] = useState<'name' | 'reason'>('reason');
  const [page, setPage] = useState(1);
  const all = useMemo(() => [...manual.map((line) => ({ line, reason: 'Excluded by you', mine: true })), ...auto.map((a) => ({ ...a, mine: false }))], [manual, auto]);
  const reasons = [...new Set(all.map((a) => a.reason))].map((r) => ({ value: r, label: `${r} (${formatCount(all.filter((a) => a.reason === r).length)})` }));
  if (!all.length) return null;
  const t = q.trim().toLowerCase();
  const rows = all
    .filter((a) => (why === 'all' || a.reason === why) && (!t || a.line.name.toLowerCase().includes(t)))
    .sort((a, b) => Number(b.mine) - Number(a.mine) || dir * ((by === 'reason' ? a.reason.localeCompare(b.reason) : 0) || a.line.name.localeCompare(b.line.name)));
  const size = 10;
  const at = Math.min(page, Math.max(1, Math.ceil(rows.length / size)));
  const head = (id: 'name' | 'reason', text: string) => (
    <TableHeaderCell scope="col" aria-sort={by === id ? (dir === 1 ? 'ascending' : 'descending') : undefined}>
      <button type="button" className={`cx-ptable__sort ${by === id ? 'is-on' : ''}`} onClick={() => { setDir(by === id && dir === 1 ? -1 : 1); setBy(id); }} aria-label={`Sort by ${text.toLowerCase()}`}>
        {text} <Icon name={by === id ? (dir === 1 ? 'arrow-small-up' : 'arrow-small-down') : 'sort-alt'} size={12} />
      </button>
    </TableHeaderCell>
  );
  return (
    <Collapsible
      className="cx-plt__out"
      defaultIsOpen={open}
      chevronPosition="start"
      trigger={<span className="cx-num">Excluded ({formatCount(all.length)}){manual.length > 0 && auto.length > 0 ? `: ${formatCount(manual.length)} by you, ${formatCount(auto.length)} automatically` : auto.length ? ', automatically' : ', by you'}</span>}
    >
      <div className="cx-plt__outbody">
        <div className="cx-rv__find">
          <SearchInput label="Search excluded patients" placeholder="Find a patient" value={q} onChange={(v) => { setQ(v); setPage(1); }} />
          <Selector label="Reason" isLabelHidden width={300} value={why} onChange={(v: string) => { setWhy(v); setPage(1); }} options={[{ value: 'all', label: 'Every reason' }, ...reasons]} />
          {manual.length > 1 && onAddBack && <Button label={`Add all ${formatCount(manual.length)} back`} variant="secondary" size="sm" onClick={() => onAddBack(manual.map((m) => m.id))} />}
        </div>
        {rows.length === 0 ? (
          <p className="cx-rv__muted">No excluded patient matches.</p>
        ) : (
          <div className="cx-ptable__wrap cx-plt__scroll">
            <Table aria-label="Excluded patients" verticalAlign="middle">
              <TableHeader>
                <TableRow isHeaderRow>
                  {head('name', 'Patient')}
                  {head('reason', 'Why')}
                  <TableHeaderCell scope="col"><span className="cx-visually-hidden">Add back</span></TableHeaderCell>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.slice((at - 1) * size, at * size).map((a) => (
                  <TableRow key={a.line.id}>
                    <TableCell><strong className="cx-plt__name">{a.line.name}</strong>{a.line.age !== null && <>, <span className="cx-num">{a.line.age}</span></>}</TableCell>
                    <TableCell>{a.reason}</TableCell>
                    <TableCell className="cx-table__num">{a.mine && onAddBack ? <Button label="Add back" aria-label={`Add ${a.line.name} back`} variant="secondary" size="sm" onClick={() => onAddBack([a.line.id])} /> : a.mine ? null : <span className="cx-rv__muted">Can’t be added</span>}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
        {rows.length > size && <Pagination page={at} onChange={setPage} totalItems={rows.length} pageSize={size} size="sm" label="Pages of excluded patients" />}
      </div>
    </Collapsible>
  );
}
