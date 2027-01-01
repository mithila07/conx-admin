import { useMemo } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Button } from '@astryxdesign/core/Button';
import { DropdownMenu } from '@astryxdesign/core/DropdownMenu';
import { Icon } from '../../../components/ui/Icon';
import { SettingsCog } from '../../../components/ui/SettingsLink';
import { EmptyView, Skeleton } from '../../../components/ui/States';
import { campaignToast, startCampaign } from '../../../lib/campaignNav';
import { audienceById, canReach, outReason, type PatientLine } from '../../../lib/campaignPatients';
import { formatCount, plural } from '../../../lib/format';
import { AUDIENCE_REFRESH, logRecall, moveLines, useRecallChanges } from '../../../lib/recall';
import { usedBy } from './AudiencesPage';
import { InviteStatus } from './parts';
import { ExcludedPanel, PatientTable } from './PatientTable';
import { PurposeTag, RecallPage, useRecall } from './shared';

/** One audience and everyone in it (campaigns-rework-plan.md 3.6). Saving a custom audience lands here. */
export function AudiencePage() {
  const { id } = useParams();
  const r = useRecall();
  const navigate = useNavigate();
  const { edits } = useRecallChanges();
  const loading = r.state === 'loading' || !r.services || !r.settings;
  const a = useMemo(() => (loading ? null : audienceById(r, id, edits)), [loading, r.data, r.rows, r.settings, id, edits]); // eslint-disable-line react-hooks/exhaustive-deps
  const back = <Link to="/pm/campaigns/audiences" className="cx-link cx-rv__back"><Icon name="angle-small-left" size={14} /> Audiences</Link>;
  if (!loading && !a && r.state === 'ready')
    return (
      <RecallPage r={r} title="Audience" back={back}>
        <div className="cx-pt__card"><EmptyView icon="users-alt" title="We can’t find that audience" body="It may have been removed." /></div>
      </RecallPage>
    );
  const custom = a?.kind === 'custom';
  const offered = custom || a?.row?.offered !== false;
  const reach = a ? canReach(a) : [];
  const auto = (a?.lines ?? []).flatMap((line) => {
    const reason = outReason(line, a!.purpose);
    return reason ? [{ line, reason }] : [];
  });
  const others = (r.data?.lists ?? []).filter((l) => !l.archived && l.id !== id && l.questions.length > 0);
  const used = a ? usedBy(r, a) : [];
  const move = (to: { id: string; name: string }, picked: PatientLine[], done: () => void) => {
    moveLines(picked, a!.id, to.id);
    logRecall({ at: r.now.toISOString(), campaignId: null, text: `Aisha Patel moved ${plural(picked.length, 'patient')} from ${a!.name} to ${to.name}` });
    campaignToast(`${plural(picked.length, 'patient')} moved to ${to.name}.`);
    done();
  };

  return (
    <RecallPage
      r={r}
      title={a?.name ?? 'Audience'}
      back={back}
      subtitle={`${custom ? 'Custom' : 'Eligibility'} · Live · updated ${AUDIENCE_REFRESH} today`}
      actions={
        a && (
          <>
            {custom && <Button label="Edit criteria" variant="secondary" icon={<Icon name="pencil" size={14} />} onClick={() => navigate(`/pm/campaigns/audiences/${a.id}/edit`)} />}
            {offered && <Button label="New campaign" variant="primary" icon={<Icon name="paper-plane" size={14} />} isDisabled={reach.length === 0} onClick={() => startCampaign(custom ? { list: a.id } : { service: a.id })} />}
          </>
        )
      }
    >
      <section className="cx-pt__card cx-rv__card" aria-label="About this audience">
        {!a ? (
          <><Skeleton width="35%" height={24} /><Skeleton width="60%" height={14} /></>
        ) : (
          <>
            <p className="cx-aud__count cx-num">
              <strong>{formatCount(a.lines.length)}</strong> eligible · <strong>{formatCount(reach.length)}</strong> can be reached
              <PurposeTag purpose={a.purpose} />
            </p>
            <p>{custom ? a.criteria : `Eligible because: ${a.criteria.replace(/^./, (c) => c.toLowerCase())}`}</p>
            {!custom && <SettingsCog to={`services/${a.id}${offered ? '#follow-up' : '#ready'}`} name={a.name} reason={offered ? 'These criteria are set on the service' : 'Not offered here, so it can’t have a campaign yet'} corner />}
            {used.length > 0 && (
              <ul className="cx-aud__used" aria-label="Campaigns for this audience">
                {used.slice(0, 3).map((c) => <li key={c.id}><Link to={`/pm/campaigns/all/${c.id}`} className="cx-link">{c.name}</Link> <InviteStatus c={c} /></li>)}
              </ul>
            )}
          </>
        )}
      </section>
      <section className="cx-pt__card" aria-label="Patients">
        <PatientTable
          key={id}
          label={a?.name ?? 'Patients'}
          loading={!a}
          lines={reach}
          actions={custom && others.length ? (picked, done) => (
            <DropdownMenu button={{ label: 'Move to another audience', variant: 'secondary', size: 'sm' }} items={others.map((l) => ({ label: l.name, onClick: () => move(l, picked, done) }))} />
          ) : undefined}
          onExport={() => logRecall({ at: r.now.toISOString(), campaignId: null, text: `Aisha Patel exported the audience ${a?.name}` })}
          empty={{ title: 'No one can be reached yet', body: 'See why under Excluded.' }}
        />
        {a && <ExcludedPanel manual={[]} auto={auto} />}
      </section>
    </RecallPage>
  );
}
