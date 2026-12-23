import { Link } from '@astryxdesign/core/Link';
import { ProgressBar } from '@astryxdesign/core/ProgressBar';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { Button } from '@astryxdesign/core/Button';
import { useEffect, useLayoutEffect, useState, type ReactNode } from 'react';
import { contrast, readVar } from '../../lib/contrast';
import { presetRange } from '../../lib/period';
import { SideNav } from '../../components/shell/SideNav';
import { TopBar } from '../../components/shell/TopBar';
import { ContextSwitcher } from '../../components/shell/ContextSwitcher';
import { PageHeader } from '../../components/shell/PageHeader';
import { PeriodControl, type PeriodValue } from '../../components/shell/PeriodControl';
import { adminNav, pmNav } from '../../components/shell/nav';
import { StatTile } from '../../components/data/StatTile';
import { StatusBadge } from '../../components/data/StatusBadge';
import { NeedsActionList } from '../../components/data/NeedsActionList';
import { ChartCard } from '../../components/data/ChartCard';
import { ComparisonBarChart, TrendLineChart } from '../../components/data/charts';
import { FunnelChart, weakestStep } from '../../components/data/FunnelChart';
import { DataTable, type Column } from '../../components/data/DataTable';
import { ProductList } from '../../components/data/ProductList';
import { SetupChecklist } from '../../components/data/SetupChecklist';
import { GoalsAndStreak } from '../../components/data/GoalsAndStreak';
import { MilestoneShelf } from '../../components/data/MilestoneShelf';
import { ProductBar } from '../../components/data/ProductBar';
import { MoneySummary } from '../../components/data/MoneySummary';
import { OpportunityList } from '../../components/data/OpportunityList';
import pmHome from '../../mocks/pm-home.json';
import type { PmHome } from '../../types/contract';
import { Icon } from '../../components/ui/Icon';
import { SampleDataNote } from '../../components/ui/States';
import { allClientsOption, pmUser, sampleBranches, sampleClients } from '../../lib/sample';
import * as fx from './fixtures';
import { PatientsGallery } from './PatientsGallery';
import { SettingsGallery } from './SettingsGallery';
import './dev.css';

const pm = pmHome as PmHome;

/* ---------------- Layout helpers ---------------- */

const SECTIONS = [
  ['tokens', 'Tokens'],
  ['shell', 'Shell'],
  ['switcher', 'Context switcher'],
  ['header', 'Page header and period'],
  ['stat', 'Stat tile'],
  ['badge', 'Status badge'],
  ['productbar', 'Products bar'],
  ['money', 'Money summary'],
  ['needs', 'Needs action list'],
  ['opps', 'Earn more'],
  ['chart', 'Chart card'],
  ['funnel', 'Funnel chart'],
  ['table', 'Data table'],
  ['product', 'Product list (v1)'],
  ['setup', 'Setup checklist'],
  ['goals', 'Goals, streak, milestones'],
  ['p-views', 'Patients: saved views'],
  ['p-filters', 'Patients: filter bar'],
  ['p-header', 'Patients: header'],
  ['p-dup', 'Patients: duplicate banner'],
  ['p-merge', 'Patients: merge dialog'],
  ['p-consent', 'Patients: consent grid'],
  ['p-sheet', 'Patients: side sheet'],
  ['p-add', 'Patients: add patient'],
  ['s-nav', 'Settings: nav'],
  ['s-save', 'Settings: save bar'],
  ['s-hours', 'Settings: hours row'],
  ['s-rule', 'Settings: sentence rule'],
  ['s-journey', 'Settings: journey steps'],
  ['s-bulk', 'Settings: bulk bar'],
] as const;

function Section({ id, title, note, children }: { id: string; title: string; note?: ReactNode; children: ReactNode }) {
  return (
    <section id={id} className="dev-section" aria-labelledby={`${id}-h`}>
      <header className="dev-section__head">
        <h2 id={`${id}-h`}>{title}</h2>
        {note && <p>{note}</p>}
      </header>
      {children}
    </section>
  );
}

function Spec({ label, children, wide = false }: { label: string; children: ReactNode; wide?: boolean }) {
  return (
    <figure className={`dev-spec ${wide ? 'is-wide' : ''}`}>
      <figcaption>{label}</figcaption>
      <div className="dev-spec__body">{children}</div>
    </figure>
  );
}

/* ---------------- Tokens ---------------- */

const TOKEN_ROWS: { name: string; on: string; use: string }[] = [
  { name: '--conx-shell-bg', on: '--conx-shell-text', use: 'Sidebar, with white text' },
  { name: '--conx-shell-text-muted', on: '--conx-shell-bg', use: 'Menu labels on the sidebar' },
  { name: '--conx-shell-selected', on: '--conx-shell-text', use: 'Selected menu item, with white text' },
  { name: '--conx-primary', on: '--conx-on-primary', use: 'Primary button, with white text' },
  { name: '--conx-primary-hover', on: '--conx-on-primary', use: 'Primary hover, with white text' },
  { name: '--conx-primary-pressed', on: '--conx-on-primary', use: 'Primary pressed, with white text' },
  { name: '--conx-emphasis', on: '--conx-surface', use: 'Links, active tab, focus ring, on white' },
  { name: '--conx-primary-tint', on: '--conx-text', use: 'Selected row, with body text' },
];

function TokenTable({ workspace }: { workspace: string }) {
  const [rows, setRows] = useState<{ name: string; value: string; ratio: number | null; use: string }[]>([]);
  useEffect(() => {
    requestAnimationFrame(() =>
      setRows(
        TOKEN_ROWS.map((r) => {
          const value = readVar(r.name);
          return { name: r.name, value, ratio: contrast(value, readVar(r.on)), use: r.use };
        }),
      ),
    );
  }, [workspace]);

  return (
    <div className="dev-tokens">
      <table>
        <thead>
          <tr>
            <th scope="col">Token</th>
            <th scope="col">Value</th>
            <th scope="col">Contrast</th>
            <th scope="col">Used for</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.name}>
              <td>
                <code>{r.name}</code>
              </td>
              <td>
                <span className="dev-swatch" style={{ background: `var(${r.name})` }} />
                <code>{r.value.toUpperCase()}</code>
              </td>
              <td className="cx-num">
                {r.ratio ? `${r.ratio.toFixed(1)}:1` : '–'}{' '}
                {r.ratio && (
                  <StatusBadge
                    tone={r.ratio >= 4.5 ? 'success' : r.ratio >= 3 ? 'warning' : 'critical'}
                    label={r.ratio >= 7 ? 'AAA' : r.ratio >= 4.5 ? 'AA' : r.ratio >= 3 ? 'AA large' : 'Fails'}
                  />
                )}
              </td>
              <td>{r.use}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ---------------- Page ---------------- */

type ClientRow = (typeof fx.clientsTable)[number];

export function ComponentsPage() {
  const [workspace, setWorkspace] = useState<'admin' | 'clinical'>('admin');
  const [branch, setBranch] = useState(sampleBranches[0].id);
  const [client, setClient] = useState(allClientsOption.id);
  const [period1, setPeriod1] = useState<PeriodValue>({ period: presetRange('this-week'), compare: 'group-average' });
  const [period2, setPeriod2] = useState<PeriodValue>({
    period: { preset: 'custom', from: '2026-11-01', to: '2026-11-30' },
    compare: 'previous-period',
  });
  const [period3, setPeriod3] = useState<PeriodValue>({ period: presetRange('this-month'), compare: 'none' });

  useLayoutEffect(() => {
    document.documentElement.dataset.workspace = workspace;
    document.title = 'Component check · ConX admin';
  }, [workspace]);

  const weakest = weakestStep(fx.journey);

  const clientColumns: Column<ClientRow>[] = [
    { id: 'name', header: 'Client', render: (r) => r.name, sortValue: (r) => r.name },
    { id: 'branches', header: 'Branches', numeric: true, render: (r) => r.branches, sortValue: (r) => r.branches },
    { id: 'live', header: 'Branches live', numeric: true, render: (r) => `${r.live} of ${r.branches}`, sortValue: (r) => r.live / r.branches },
    { id: 'seats', header: 'Seats used', numeric: true, render: (r) => `${r.seats}%`, sortValue: (r) => r.seats },
    { id: 'contacts', header: 'Support contacts', numeric: true, render: (r) => r.contacts, sortValue: (r) => r.contacts },
  ];

  return (
    <div
      className="dev"
      onClickCapture={(e) => {
        // Sample links stay on this screen: only the in-page index navigates.
        const a = (e.target as HTMLElement).closest('a');
        const href = a?.getAttribute('href') ?? '';
        if (a && !href.startsWith('#')) e.preventDefault();
      }}
    >
        <aside className="dev-index" aria-label="Components">
          <p className="dev-index__brand">
            <Icon name="list-check" size={14} /> Component check
          </p>
          <nav>
            <ol>
              {SECTIONS.map(([id, label]) => (
                <li key={id}>
                  <a href={`#${id}`}>{label}</a>
                </li>
              ))}
            </ol>
          </nav>
        </aside>

        <main className="dev-main">
          <header className="dev-intro">
            <div>
              <p className="dev-intro__eyebrow">ConX admin · phase 1 · review only</p>
              <h1>Component check</h1>
              <p className="dev-intro__lede">
                Every shared component in every state, for sign-off before the two Home pages are built. This screen is not part of the
                portal, isn't in any menu, and is removed before anything ports to ConX.
              </p>
            </div>
            <div className="dev-intro__controls">
              <SegmentedControl label="Workspace colours" value={workspace} onChange={(w) => setWorkspace(w as typeof workspace)} size="sm">
                <SegmentedControlItem value="admin" label="Admin" />
                <SegmentedControlItem value="clinical" label="Clinical" />
              </SegmentedControl>
            </div>
          </header>

          <Section
            id="tokens"
            title="Tokens"
            note={
              <>
                The admin layer changes only the “where am I” colours. Status, neutrals, type and spacing are shared with ConX clinical.
                Switch to Clinical above to see the same components in the clinical palette.
              </>
            }
          >
            <TokenTable workspace={workspace} />
            <div className="dev-row">
              <Spec label="Astryx buttons on the ConX tokens">
                <div className="dev-inline">
                  <Button label="Primary" variant="primary" />
                  <Button label="Secondary" variant="secondary" />
                  <Button label="Tertiary" variant="ghost" />
                  <Button label="Disabled" variant="primary" isDisabled />
                  <Link href="#tokens">A link</Link>
                </div>
              </Spec>
              <Spec label="The primary violet is never status: success keeps green, a tick and a label">
                <div className="dev-inline">
                  <Button label="Save changes" variant="primary" />
                  <StatusBadge tone="success" label="Saved" />
                  <ProgressBar label="Progress" value={60} max={100} />
                </div>
              </Spec>
            </div>
          </Section>

          <Section
            id="shell"
            title="Shell: side nav and top bar"
            note="Badges only for work due today. Tab through the menu to check the focus ring. The violet marker slides on a spring when you pick an item."
          >
            <div className="dev-row dev-row--frames">
              <Spec label="Side nav · pharmacy manager · expanded">
                <div className="dev-nav-frame">
                  <SideNavDemo nav={pmNav} collapsed={false} />
                </div>
              </Spec>
              <Spec label="Side nav · Super Admin · grouped">
                <div className="dev-nav-frame">
                  <SideNavDemo nav={adminNav} collapsed={false} />
                </div>
              </Spec>
              <Spec label="Side nav · collapsed">
                <div className="dev-nav-frame is-collapsed">
                  <SideNavDemo nav={pmNav} collapsed />
                </div>
              </Spec>
            </div>
            <Spec label="Top bar · default (the mobile drawer opens from the menu button below 768 px wide)" wide>
              <div className="dev-topbar-frame">
                <TopBar
                  user={pmUser}
                  switcher={<ContextSwitcher kind="Branch" items={sampleBranches} currentId={branch} onChange={setBranch} />}
                />
              </div>
            </Spec>
          </Section>

          <Section id="switcher" title="Context switcher" note="Open each one and use the arrow keys, Enter and Escape.">
            <div className="dev-row">
              <Spec label="Pharmacy manager · branches they're added to">
                <ContextSwitcher kind="Branch" items={sampleBranches} currentId={branch} onChange={setBranch} />
              </Spec>
              <Spec label="Super Admin · all clients, searchable">
                <ContextSwitcher
                  kind="Client"
                  items={sampleClients}
                  allOption={allClientsOption}
                  currentId={client}
                  onChange={setClient}
                  searchable
                />
              </Spec>
              <Spec label="One item only · no dropdown">
                <ContextSwitcher kind="Branch" items={[sampleBranches[0]]} currentId={sampleBranches[0].id} onChange={() => {}} />
              </Spec>
            </div>
          </Section>

          <Section id="header" title="Page header and period control" note="One period control per page. Every number on the page follows it.">
            <Spec label="Preset · compare with group average" wide>
              <PageHeader
                title="Home"
                subtitle="What needs you today, and how this branch did against the group."
                period={<PeriodControl value={period1} onChange={setPeriod1} compareOptions={['group-average', 'previous-period']} />}
              />
            </Spec>
            <Spec label="Custom range" wide>
              <PeriodControl value={period2} onChange={setPeriod2} compareOptions={['previous-period', 'none']} />
            </Spec>
            <Spec label="Compare off" wide>
              <PeriodControl value={period3} onChange={setPeriod3} compareOptions={['group-average', 'previous-period', 'none']} />
            </Spec>
          </Section>

          <Section
            id="stat"
            title="Stat tile"
            note="Every delta says what it's compared with. Its colour follows whether higher is better: a falling DNA rate is good news."
          >
            <div className="dev-grid-4">
              <Spec label="Value · higher is better">
                <StatTile metric={fx.metrics.consultations} periodLabel="This week" href="/pm/appointments" icon="stethoscope" />
              </Spec>
              <Spec label="Value · lower is better, improving">
                <StatTile metric={fx.metrics.dna} periodLabel="This week" href="/pm/clinical-quality" icon="calendar-clock" />
              </Spec>
              <Spec label="Value · lower is better, worse">
                <StatTile metric={fx.metrics.dnaWorse} periodLabel="This week" icon="calendar-clock" />
              </Spec>
              <Spec label="£ with hover breakdown">
                <StatTile
                  metric={fx.metrics.income}
                  periodLabel="This week"
                  icon="coins"
                  breakdown={[
                    { label: 'Online', value: '£0' },
                    { label: 'In pharmacy', value: '£1,240' },
                  ]}
                />
              </Spec>
              <Spec label="In line with comparison">
                <StatTile metric={fx.metrics.seats} periodLabel="This month" icon="users" />
              </Spec>
              <Spec label="Loading">
                <StatTile state="loading" fallbackLabel="Outcome recorded" periodLabel="This week" />
              </Spec>
              <Spec label="No data · not captured">
                <StatTile
                  metric={fx.metrics.followUp}
                  periodLabel="This week"
                  notCapturedNote="ConX doesn't record follow-up bookings yet."
                />
              </Spec>
              <Spec label="Error">
                <StatTile state="error" fallbackLabel="Service income" periodLabel="This week" onRetry={() => {}} />
              </Spec>
            </div>
          </Section>

          <Section id="badge" title="Status badge" note="Icon and label every time, never colour alone. Status tones, shared with ConX clinical.">
            <div className="dev-inline">
              <StatusBadge tone="success" label="Active" />
              <StatusBadge tone="warning" label="Stalled 9 days" />
              <StatusBadge tone="critical" label="Payment failed" />
              <StatusBadge tone="info" label="Requested" />
              <StatusBadge tone="neutral" label="Not active" />
            </div>
          </Section>

          <Section
            id="needs"
            title="Needs action list"
            note="Pharmacy manager: Recover this week, ranked by £ with how each was worked out. Super Admin: by severity, oldest first, filterable by team."
          >
            <div className="dev-row">
              <Spec label="Items · pharmacy manager, Recover this week">
                <NeedsActionList
                  title="£468 can still come in this week"
                  subtitle="Recover this week. Biggest £ first; each opens the list that fixes it."
                  items={pm.recover}
                  showValue
                />
              </Spec>
              <Spec label="Items · Super Admin with team filter">
                <NeedsActionList
                  title="Needs action today"
                  subtitle="Oldest first within each severity."
                  items={fx.adminActions}
                  rankBy="severity"
                  teamFilter
                  limit={4}
                />
              </Spec>
            </div>
            <div className="dev-row">
              <Spec label="All clear">
                <NeedsActionList title="Needs you now" items={[]} allClearNote="Unsaved notes, questionnaires and rebookings appear here as they come in." />
              </Spec>
              <Spec label="Loading">
                <NeedsActionList title="Needs you now" items={[]} state="loading" />
              </Spec>
              <Spec label="Error">
                <NeedsActionList title="Needs you now" items={[]} state="error" onRetry={() => {}} />
              </Spec>
            </div>
          </Section>

          <Section
            id="productbar"
            title="Healthya products bar"
            note="Above the page header, Home only. Click a chip: three things it does and what it's worth to this branch. In use opens by single sign-on; not in use offers Request."
          >
            <Spec label="Ready · in use, not in use, requested" wide>
              <ProductBar products={pm.products} />
            </Spec>
            <div className="dev-row">
              <Spec label="Sign-in failed · open the chip">
                <ProductBar products={[{ ...pm.products[0], ssoUrl: undefined }]} />
              </Spec>
              <Spec label="Loading">
                <ProductBar products={[]} state="loading" />
              </Spec>
              <Spec label="Error">
                <ProductBar products={[]} state="error" />
              </Spec>
            </div>
          </Section>

          <Section
            id="money"
            title="Money summary"
            note="The page's one highlighted card. Hover or tab to a figure to see how it was worked out. Untapped is a minimum, never a promise."
          >
            <Spec label="Value" wide>
              <MoneySummary money={pm.money} consultations={pm.consultations} services={pm.incomeByService} recoverCount={pm.recover.length} periodLabel="This week" />
            </Spec>
            <div className="dev-row">
              <Spec label="No prices set">
                <MoneySummary money={null} periodLabel="This week" state="empty" />
              </Spec>
              <Spec label="Loading">
                <MoneySummary money={null} periodLabel="This week" state="loading" />
              </Spec>
              <Spec label="Error">
                <MoneySummary money={null} periodLabel="This week" state="error" onRetry={() => {}} />
              </Spec>
            </div>
          </Section>

          <Section id="opps" title="Earn more" note="Ranked by £ a week, each with one action. Without an estimate the value says Not estimated yet.">
            <Spec label="Items" wide>
              <OpportunityList items={pm.opportunities} />
            </Spec>
            <div className="dev-row">
              <Spec label="None found">
                <OpportunityList items={[]} />
              </Spec>
              <Spec label="Loading">
                <OpportunityList items={[]} state="loading" />
              </Spec>
              <Spec label="Error">
                <OpportunityList items={[]} state="error" onRetry={() => {}} />
              </Spec>
            </div>
          </Section>

          <Section id="chart" title="Chart card" note="The title states the finding. Grey dashed is always the comparison. Every chart has a table view.">
            <div className="dev-row">
              <Spec label="Data · comparison bars">
                <ChartCard
                  title="Pharmacy First drove this week's rise"
                  subtitle="Consultations by service, this week vs last week"
                  legend={[
                    { label: 'This week', kind: 'series' },
                    { label: 'Last week', kind: 'compare' },
                  ]}
                  table={{ columns: ['Service', 'This week', 'Last week'], rows: fx.services.map((s) => [s.name, s.value, s.compare]) }}
                  footer={
                    <button type="button" className="cx-link">
                      See all services <Icon name="arrow-right" size={12} />
                    </button>
                  }
                >
                  <ComparisonBarChart data={fx.services} valueLabel="This week" compareLabel="Last week" unit="consultations" />
                </ChartCard>
              </Spec>
              <Spec label="Data · trend line">
                <ChartCard
                  title="Consultations have stayed above the group average for 6 weeks"
                  subtitle="Consultations per week, last 8 weeks, vs group average"
                  legend={[
                    { label: 'This branch', kind: 'series' },
                    { label: 'Group average', kind: 'compare' },
                  ]}
                  table={{
                    columns: ['Week starting', 'This branch', 'Group average'],
                    rows: fx.weeklyTrend.map((w) => [w.label, w.value, w.compare]),
                  }}
                  source="ConX appointments"
                >
                  <TrendLineChart data={fx.weeklyTrend} valueLabel="This branch" compareLabel="Group average" />
                </ChartCard>
              </Spec>
            </div>
            <div className="dev-row">
              <Spec label="Loading">
                <ChartCard title="" subtitle="Consultations by service, this week" state="loading" table={{ columns: [], rows: [] }}>
                  {null}
                </ChartCard>
              </Spec>
              <Spec label="Empty">
                <ChartCard
                  title=""
                  subtitle="Consultations by service, this week"
                  state="empty"
                  emptyNote="This fills in once the first consultation of the week is saved."
                  table={{ columns: [], rows: [] }}
                >
                  {null}
                </ChartCard>
              </Spec>
              <Spec label="Error">
                <ChartCard title="" subtitle="Consultations by service, this week" state="error" onRetry={() => {}} table={{ columns: [], rows: [] }}>
                  {null}
                </ChartCard>
              </Spec>
            </div>
          </Section>

          <Section
            id="funnel"
            title="Funnel chart"
            note="The appointment journey. It names the weakest step. Follow-up shows as not captured yet, until ConX records it."
          >
            <div className="dev-row">
              <Spec label="Data with group average">
                <div className="cx-card">
                  <div className="cx-card__header">
                    <div>
                      <h3 className="cx-card__title">
                        {weakest ? `Most patients are lost at “${weakest.label.toLowerCase()}”: ${weakest.lost} this week` : 'Appointment journey'}
                      </h3>
                      <p className="cx-card__subtitle">Appointment journey, this week, vs group average</p>
                    </div>
                  </div>
                  <FunnelChart stages={fx.journey} compare={fx.journeyCompare} />
                </div>
              </Spec>
              <Spec label="Loading">
                <div className="cx-card">
                  <FunnelChart stages={[]} state="loading" />
                </div>
              </Spec>
              <Spec label="Empty">
                <div className="cx-card">
                  <FunnelChart stages={[]} state="empty" />
                </div>
              </Spec>
            </div>
          </Section>

          <Section id="table" title="Data table" note="Built on the Astryx Table. Sortable columns, one action per row, never a primary button on every row.">
            <Spec label="Rows · sortable" wide>
              <div className="cx-card">
                <DataTable
                  caption="Client health"
                  columns={clientColumns}
                  rows={fx.clientsTable}
                  rowKey={(r) => r.id}
                  rowAction={{ label: () => 'Open', href: (r) => `/admin/clients/${r.id}` }}
                  defaultSort={{ id: 'seats', dir: 'asc' }}
                  emptyTitle="No clients yet"
                  emptyBody="Clients appear here as soon as their contract is signed."
                />
              </div>
            </Spec>
            <div className="dev-row">
              <Spec label="Loading">
                <div className="cx-card">
                  <DataTable
                    caption="Client health"
                    columns={clientColumns}
                    rows={[]}
                    rowKey={(r) => r.id}
                    state="loading"
                    emptyTitle=""
                    emptyBody=""
                  />
                </div>
              </Spec>
              <Spec label="Empty">
                <div className="cx-card">
                  <DataTable
                    caption="Clients in their first 4 weeks"
                    columns={clientColumns}
                    rows={[]}
                    rowKey={(r) => r.id}
                    emptyTitle="No clients in their first 4 weeks"
                    emptyBody="New clients appear here from the day they go live, until day 28."
                  />
                </div>
              </Spec>
              <Spec label="Error">
                <div className="cx-card">
                  <DataTable
                    caption="Client health"
                    columns={clientColumns}
                    rows={[]}
                    rowKey={(r) => r.id}
                    state="error"
                    onRetry={() => {}}
                    emptyTitle=""
                    emptyBody=""
                  />
                </div>
              </Spec>
            </div>
          </Section>

          <Section
            id="product"
            title="Healthya products"
            note={
              <>
                Two groups: in use (Open) and available (Request). Request goes to customer support, who notify the head of partnerships. Try
                Request on an available row. Response time: 2 working days.
              </>
            }
          >
            <Spec label="Ready" wide>
              <ProductList products={fx.products} />
            </Spec>
            <div className="dev-row">
              <Spec label="Loading">
                <ProductList products={[]} state="loading" />
              </Spec>
              <Spec label="Empty">
                <ProductList products={[]} />
              </Spec>
              <Spec label="Error">
                <ProductList products={[]} state="error" onRetry={() => {}} />
              </Spec>
            </div>
          </Section>

          <Section id="setup" title="Setup checklist" note="Shows on Home for a branch's first 4 weeks. Finishing all six earns “Ready for patients”, then the card retires.">
            <Spec label="In progress · day 5" wide>
              <SetupChecklist steps={fx.setupInProgress} daysLive={5} />
            </Spec>
            <div className="dev-row">
              <Spec label="Complete · shown once, then hidden">
                <SetupChecklist steps={fx.setupComplete} daysLive={19} />
              </Spec>
              <Spec label="Loading">
                <SetupChecklist steps={[]} daysLive={5} state="loading" />
              </Spec>
              <Spec label="Error">
                <SetupChecklist steps={[]} daysLive={5} state="error" onRetry={() => {}} />
              </Spec>
            </div>
          </Section>

          <Section
            id="goals"
            title="Goals, streak and milestones"
            note="Pharmacy managers only. Rewards habits, never volume or speed. A paused week (closed or holiday) never breaks the streak, and a streak that ends just restarts."
          >
            <div className="dev-row">
              <Spec label="Money goals and streak">
                <GoalsAndStreak
                  money
                  goals={pm.goals.map((g) => ({ id: g.id, label: g.label, target: g.targetGbp, done: g.doneGbp }))}
                  streakWeeks={4}
                  weeks={fx.weeks}
                />
              </Spec>
              <Spec label="No goals chosen yet">
                <GoalsAndStreak goals={[]} streakWeeks={0} weeks={fx.weeks.map((w) => (w === 'current' ? w : 'not-clean'))} onChooseGoals={() => {}} />
              </Spec>
              <Spec label="Loading">
                <GoalsAndStreak goals={[]} streakWeeks={0} weeks={[]} state="loading" />
              </Spec>
            </div>
            <Spec label="Milestones · earned, next up and locked" wide>
              <MilestoneShelf items={pm.milestones ?? []} />
            </Spec>
            <div className="dev-row">
              <Spec label="Milestones · loading">
                <MilestoneShelf items={[]} state="loading" />
              </Spec>
              <Spec label="Milestones · empty">
                <MilestoneShelf items={[]} />
              </Spec>
              <Spec label="Milestones · error">
                <MilestoneShelf items={[]} state="error" onRetry={() => {}} />
              </Spec>
            </div>
          </Section>

          <PatientsGallery Section={Section} />
          <SettingsGallery Section={Section} />

          <footer className="dev-footer">
            <SampleDataNote />
          </footer>
        </main>
    </div>
  );
}

/** Side nav with local selection, so the marker can be tried without leaving the page. */
function SideNavDemo({ nav, collapsed }: { nav: typeof pmNav; collapsed: boolean }) {
  const [active, setActive] = useState('home');
  return (
    <div
      onClickCapture={(e) => {
        const a = (e.target as HTMLElement).closest('a');
        if (a) {
          e.preventDefault();
          const href = a.getAttribute('href') ?? '';
          setActive(href.split('/').pop() ?? 'home');
        }
      }}
      style={{ height: '100%' }}
    >
      <SideNav nav={nav} activeId={active} collapsed={collapsed} instance={`demo-${nav === pmNav ? 'pm' : 'sa'}-${collapsed}`} />
    </div>
  );
}
