import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Button } from '@astryxdesign/core/Button';
import { MoreMenu } from '@astryxdesign/core/MoreMenu';
import { Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow } from '@astryxdesign/core/Table';
import { SearchInput } from '../../../components/astryx/SearchInput';
import { SavedViews } from '../../../components/patients/Tabs';
import { ExportCsv } from '../../../components/ui/ExportCsv';
import { Icon } from '../../../components/ui/Icon';
import { SettingsLink } from '../../../components/ui/SettingsLink';
import { EmptyView, Skeleton } from '../../../components/ui/States';
import { campaignToast, reviewCampaign, startCampaign } from '../../../lib/campaignNav';
import { audienceQuery, canReach, customAudience, eligibilityAudience, type Audience } from '../../../lib/campaignPatients';
import { formatCount, plural } from '../../../lib/format';
import { AUDIENCE_REFRESH, archiveList, useRecallChanges } from '../../../lib/recall';
import { PurposeTag, RecallPage, useRecall, type Recall } from './shared';

type Row = Audience & { reach: number; offered: boolean };

/** Campaigns an audience has been used for, newest first. */
export const usedBy = (r: Recall, a: Pick<Audience, 'kind' | 'id'>) =>
  (r.data?.campaigns ?? []).filter((c) => c.status !== 'draft' && (a.kind === 'custom' ? c.listId === a.id : !c.listId && new URLSearchParams(audienceQuery(c)).get('service') === a.id));

/** Every audience in one table: one for each service, and the ones built here (campaigns-rework-plan.md 3.2). */
export function AudiencesPage() {
  const r = useRecall();
  const navigate = useNavigate();
  const { edits } = useRecallChanges();
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState('');
  const loading = r.state === 'loading' || !r.services || !r.settings;
  const rows = useMemo<Row[]>(() => {
    if (loading || !r.data) return [];
    const make = (a: Audience, offered: boolean): Row => ({ ...a, reach: canReach(a).length, offered });
    return [
      ...r.data.lists.filter((l) => !l.archived).map((l) => make(customAudience(r, l, edits[l.id]), true)),
      ...r.rows.map((o) => make(eligibilityAudience(r, o), o.offered)),
    ].sort((a, b) => Number(b.offered) - Number(a.offered) || b.reach - a.reach);
  }, [loading, r.data, r.rows, r.settings, edits]); // eslint-disable-line react-hooks/exhaustive-deps
  const show = params.get('type') ?? 'all';
  const shown = rows.filter((a) => (show === 'all' || a.kind === show) && `${a.name} ${a.criteria}`.toLowerCase().includes(q.trim().toLowerCase()));
  const count = (kind?: string) => (loading ? undefined : rows.filter((a) => !kind || a.kind === kind).length);

  return (
    <RecallPage
      r={r}
      title="Audiences"
      subtitle={`Who your campaigns can go to. Each one updates itself every day at ${AUDIENCE_REFRESH}`}
      actions={
        <>
          <Button label="New audience" variant="secondary" icon={<Icon name="plus" size={14} />} onClick={() => navigate('/pm/campaigns/audiences/new')} />
          <Button label="New campaign" variant="primary" icon={<Icon name="paper-plane" size={14} />} onClick={() => startCampaign()} />
        </>
      }
    >
      <section className="cx-pt__card cx-pt__list" aria-label="Audiences">
        <SavedViews
          label="Show"
          controls="rv-audiences"
          current={show}
          onChange={(id) => setParams(id === 'all' ? {} : { type: id }, { replace: true })}
          items={[
            { id: 'all', label: 'All', count: count() },
            { id: 'eligibility', label: 'Eligibility', count: count('eligibility') },
            { id: 'custom', label: 'Custom', count: count('custom') },
          ]}
        />
        <div id="rv-audiences" role="tabpanel" aria-label="Audiences" className="cx-pt__panel">
          <div className="cx-rv__find">
            <SearchInput label="Search audiences" placeholder="Search audiences" value={q} onChange={setQ} />
            {shown.length > 0 && (
              <ExportCsv
                list="Audiences"
                head={['Audience', 'Type', 'Criteria', 'Eligible', 'Can be reached', 'Campaigns']}
                rows={() => shown.map((a) => [a.name, a.kind === 'custom' ? 'Custom' : 'Eligibility', a.criteria, a.lines.length, a.reach, usedBy(r, a).length])}
              />
            )}
          </div>
          <p className="cx-rv__muted">{show === 'custom' ? 'Built by your team from a few questions.' : show === 'eligibility' ? 'Made from your services. Their criteria are set in Settings › Services.' : 'Eligibility audiences come from your services. Custom audiences are built by your team.'}</p>
          {!loading && shown.length === 0 ? (
            <EmptyView
              icon={q ? 'search' : 'users-alt'}
              title={q ? `No audience matches “${q}”` : 'No custom audiences yet'}
              body={q ? 'Try another name or service.' : 'Build one from a few questions, such as age or last visit.'}
              action={q ? <Button label="Clear search" variant="secondary" onClick={() => setQ('')} /> : <Button label="New audience" variant="secondary" onClick={() => navigate('/pm/campaigns/audiences/new')} />}
              compact
            />
          ) : (
            <div className="cx-ptable__wrap" aria-busy={loading}>
              <Table aria-label="Audiences" hasHover verticalAlign="top" className="cx-rv__table">
                <TableHeader>
                  <TableRow isHeaderRow>
                    <TableHeaderCell scope="col">Audience</TableHeaderCell>
                    <TableHeaderCell scope="col">Type</TableHeaderCell>
                    <TableHeaderCell scope="col" className="cx-table__num">Eligible</TableHeaderCell>
                    <TableHeaderCell scope="col" className="cx-table__num">Can be reached</TableHeaderCell>
                    <TableHeaderCell scope="col">Used in</TableHeaderCell>
                    <TableHeaderCell scope="col">Last updated</TableHeaderCell>
                    <TableHeaderCell scope="col"><span className="cx-visually-hidden">What to do</span></TableHeaderCell>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading
                    ? Array.from({ length: 7 }, (_, i) => (
                        <TableRow key={i}>{[190, 70, 40, 40, 110, 80, 100].map((w, j) => <TableCell key={j}><Skeleton width={w} height={14} /></TableCell>)}</TableRow>
                      ))
                    : shown.map((a) => <AudienceRow key={a.id} r={r} a={a} />)}
                </TableBody>
              </Table>
            </div>
          )}
        </div>
      </section>
    </RecallPage>
  );
}

function AudienceRow({ r, a }: { r: Recall; a: Row }) {
  const navigate = useNavigate();
  const used = usedBy(r, a);
  const ask = used.find((c) => c.status === 'needs-approval');
  return (
    <TableRow className={a.offered ? '' : 'is-off'}>
      <TableCell>
        <span className="cx-ptable__cell">
          <Link to={`/pm/campaigns/audiences/${a.id}`} className="cx-ptable__name">{a.name}</Link>
          <span className="cx-ptable__sub cx-rv__wrap">{a.criteria}</span>
        </span>
      </TableCell>
      <TableCell>
        <span className="cx-rv__badges">
          {a.kind === 'custom' ? 'Custom' : 'Eligibility'}
          <PurposeTag purpose={a.purpose} />
        </span>
      </TableCell>
      <TableCell className="cx-table__num"><span className="cx-num">{formatCount(a.lines.length)}</span></TableCell>
      <TableCell className="cx-table__num"><strong className="cx-num">{formatCount(a.reach)}</strong></TableCell>
      <TableCell>
        {used.length === 0 ? <span className="cx-rv__muted">No campaigns yet</span> : (
          <span className="cx-ptable__cell">
            <Link to={`/pm/campaigns/all/${used[0].id}`} className="cx-link cx-rv__wrap">{used[0].name}</Link>
            {used.length > 1 && <span className="cx-ptable__sub cx-num">and {plural(used.length - 1, 'other')}</span>}
          </span>
        )}
      </TableCell>
      <TableCell className="cx-num">{AUDIENCE_REFRESH} today</TableCell>
      <TableCell className="cx-rv__do">
        <span className="cx-rv__rowact">
          {!a.offered ? (
            <SettingsLink to={`services/${a.id}#ready`} reason="Not offered here">Switch on</SettingsLink>
          ) : ask ? (
            <Button label="Review and send" aria-label={`Review and send ${ask.name}`} variant="secondary" size="sm" onClick={() => reviewCampaign(ask.id)} />
          ) : (
            <Button label="New campaign" aria-label={`New campaign for ${a.name}`} variant="secondary" size="sm" isDisabled={a.reach === 0} onClick={() => startCampaign(a.kind === 'custom' ? { list: a.id } : { service: a.id })} />
          )}
          {a.kind === 'custom' && (
            <MoreMenu size="sm"
              label={`More for ${a.name}`}
              variant="ghost"
              items={[
                { label: 'Edit criteria', icon: <Icon name="pencil" size={14} />, onClick: () => navigate(`/pm/campaigns/audiences/${a.id}/edit`) },
                { label: 'Remove this audience', icon: <Icon name="box" size={14} />, onClick: () => { archiveList(a.id, true); campaignToast(`${a.name} removed. Campaigns already sent aren’t affected.`); } },
              ]}
            />
          )}
        </span>
      </TableCell>
    </TableRow>
  );
}
