import { Link, useNavigate } from 'react-router-dom';
import { Button } from '@astryxdesign/core/Button';
import { ClickableCard } from '@astryxdesign/core/ClickableCard';
import { MoreMenu } from '@astryxdesign/core/MoreMenu';
import { Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow } from '@astryxdesign/core/Table';
import { ExportCsv } from '../../../components/ui/ExportCsv';
import { Icon } from '../../../components/ui/Icon';
import { EmptyView, Skeleton } from '../../../components/ui/States';
import { formatCount } from '../../../lib/format';
import { openInvite, recallToast } from '../../../lib/inviteSheet';
import { PURPOSE, archiveList } from '../../../lib/recall';
import { READY_MADE, countList, sentence } from '../../../lib/recallLists';
import { PurposeTag, RecallPage, firstName, useRecall } from './shared';

/** Ready-made lists to start from. */
export function ReadyMade({ onPick }: { onPick?: (id: string) => void }) {
  const navigate = useNavigate();
  return (
    <ul className="cx-rv__ready">
      {READY_MADE.map((t) => (
        <li key={t.id}>
          <ClickableCard label={`${t.name}. ${t.why}`} height="100%" onClick={() => (onPick ? onPick(t.id) : navigate(`/pm/recall/lists/new?start=${t.id}`))}>
            <span className="cx-rv__readyname">{t.name}</span>
            <span className="cx-rv__muted">{t.why}</span>
          </ClickableCard>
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
        <div className="cx-rv__headrow">
          <h2 id="rv-saved" className="cx-rv__h">Your saved lists</h2>
          {r.data && lists.length > 0 && (
            <ExportCsv
              list="Saved patient lists"
              head={['List', 'For', 'Patients', 'Can be reached', 'Made by']}
              rows={() => lists.map((l) => { const n = countList(l.questions, l.purpose, r.data!); return [l.name, PURPOSE[l.purpose].label, n.count, n.reachable, l.createdBy]; })}
            />
          )}
        </div>
        {r.state === 'loading' ? (
          <Skeleton height={140} />
        ) : lists.length === 0 ? (
          <EmptyView icon="list" title="No saved lists yet" body="Start from a ready-made list, or make your own." compact />
        ) : (
          <div className="cx-ptable__wrap">
            <Table aria-label="Your saved lists" hasHover verticalAlign="top">
              <TableHeader>
                <TableRow isHeaderRow>
                  <TableHeaderCell scope="col">List</TableHeaderCell>
                  <TableHeaderCell scope="col">For</TableHeaderCell>
                  <TableHeaderCell scope="col" className="cx-table__num">Patients</TableHeaderCell>
                  <TableHeaderCell scope="col" className="cx-table__num">Can be reached</TableHeaderCell>
                  <TableHeaderCell scope="col">Made by</TableHeaderCell>
                  <TableHeaderCell scope="col">Next step</TableHeaderCell>
                </TableRow>
              </TableHeader>
              <TableBody>
                {lists.map((l) => {
                  const n = countList(l.questions, l.purpose, r.data!);
                  return (
                    <TableRow key={l.id}>
                      <TableCell>
                        <span className="cx-ptable__cell">
                          <Link to={`/pm/recall/lists/${l.id}`} className="cx-ptable__name">{l.name}</Link>
                          <span className="cx-ptable__sub cx-rv__wrap">{l.questions.length ? `Patients who ${l.questions.map((q) => sentence(q, r.services)).join(', ')}` : 'Draft: no questions yet'}</span>
                        </span>
                      </TableCell>
                      <TableCell><PurposeTag purpose={l.purpose} /></TableCell>
                      <TableCell className="cx-table__num"><span className="cx-num">{formatCount(n.count)}</span></TableCell>
                      <TableCell className="cx-table__num"><span className="cx-num">{formatCount(n.reachable)}</span></TableCell>
                      <TableCell>{firstName(l.createdBy)}</TableCell>
                      <TableCell>
                        <span className="cx-rv__rowact">
                          <Button label="Invite" aria-label={`Invite ${l.name}`} variant="primary" size="sm" isDisabled={!l.questions.length} onClick={() => openInvite({ list: l.id })} />
                          <Button label="Edit" aria-label={`Edit ${l.name}`} variant="secondary" size="sm" onClick={() => navigate(`/pm/recall/lists/${l.id}`)} />
                          <MoreMenu label={`More for ${l.name}`} variant="ghost" items={[{ label: 'Remove from your lists', icon: <Icon name="box" size={14} />, onClick: () => { archiveList(l.id, true); recallToast(`${l.name} removed. Invites already sent aren’t affected.`); } }]} />
                        </span>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </section>
    </RecallPage>
  );
}
