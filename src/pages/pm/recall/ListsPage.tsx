import { useNavigate } from 'react-router-dom';
import { Button } from '@astryxdesign/core/Button';
import { MoreMenu } from '@astryxdesign/core/MoreMenu';
import { Icon } from '../../../components/ui/Icon';
import { Skeleton } from '../../../components/ui/States';
import { formatCount } from '../../../lib/format';
import { openInvite, recallToast } from '../../../lib/inviteSheet';
import { archiveList } from '../../../lib/recall';
import { READY_MADE, countList, sentence } from '../../../lib/recallLists';
import { PurposeTag, RecallPage, firstName, useRecall } from './shared';

/** Ready-made lists to start from. */
export function ReadyMade({ onPick }: { onPick?: (id: string) => void }) {
  const navigate = useNavigate();
  return (
    <ul className="cx-rv__ready">
      {READY_MADE.map((t) => (
        <li key={t.id}>
          <button type="button" onClick={() => (onPick ? onPick(t.id) : navigate(`/pm/recall/lists/new?start=${t.id}`))}>
            <strong>{t.name}</strong>
            <span>{t.why}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

export function ListsPage() {
  const r = useRecall();
  const navigate = useNavigate();
  const lists = (r.data?.lists ?? []).filter((l) => !l.archived);
  return (
    <RecallPage r={r} title="Patient lists" actions={<Button label="New list" variant="primary" icon={<Icon name="plus" size={14} />} onClick={() => navigate('/pm/recall/lists/new?start=blank')} />}>
      <section className="cx-pt__card" aria-labelledby="rv-ready">
        <h2 id="rv-ready" className="cx-rv__h">Start from a ready-made list</h2>
        <ReadyMade />
      </section>
      <section className="cx-pt__card" aria-labelledby="rv-saved">
        <h2 id="rv-saved" className="cx-rv__h">Your saved lists</h2>
        {r.state === 'loading' ? (
          <Skeleton height={140} />
        ) : lists.length === 0 ? (
          <p className="cx-rv__muted">Your saved lists will show here.</p>
        ) : (
          <ul className="cx-rv__rows">
            {lists.map((l) => {
              const n = countList(l.questions, l.purpose, r.data!);
              return (
                <li key={l.id} className="cx-rv__row">
                  <div className="cx-rv__rowtext">
                    <strong>{l.name}</strong> <PurposeTag purpose={l.purpose} />
                    <span>{l.questions.length ? `Patients who ${l.questions.map((q) => sentence(q, r.services)).join(', ')}` : 'Draft: no questions yet'}</span>
                    <span className="cx-num">{formatCount(n.count)} match · {formatCount(n.reachable)} can be reached · made by {firstName(l.createdBy)}</span>
                  </div>
                  <div className="cx-rv__rowact">
                    <Button label="Invite" aria-label={`Invite ${l.name}`} variant="primary" size="sm" isDisabled={!l.questions.length} onClick={() => openInvite({ list: l.id })} />
                    <Button label="Edit" aria-label={`Edit ${l.name}`} variant="secondary" size="sm" onClick={() => navigate(`/pm/recall/lists/${l.id}`)} />
                    <MoreMenu label={`More for ${l.name}`} variant="ghost" items={[{ label: 'Remove from your lists', icon: <Icon name="box" size={14} />, onClick: () => { archiveList(l.id, true); recallToast(`${l.name} removed. Invites already sent aren’t affected.`); } }]} />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </RecallPage>
  );
}
