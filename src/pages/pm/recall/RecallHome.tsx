import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Button } from '@astryxdesign/core/Button';
import { MoreMenu } from '@astryxdesign/core/MoreMenu';
import { SummaryTile, Toast, type ToastData } from '../../../components/patients/bits';
import { PageHeader } from '../../../components/shell/PageHeader';
import { Icon } from '../../../components/ui/Icon';
import { Basis } from '../../../components/ui/Money';
import { SettingsLink } from '../../../components/ui/SettingsLink';
import { EmptyView, ErrorView, SampleDataNote, Skeleton } from '../../../components/ui/States';
import { formatCount, formatGbp } from '../../../lib/format';
import { presetRange } from '../../../lib/period';
import { recallState, requestRecall } from '../../../lib/addons';
import { totalMoney, type OpportunityRow } from '../../../lib/recall';
import { InviteSheet } from './InviteSheet';
import { RecallTabs, dueWhat, useRecall } from './shared';
import '../patients.css';
import './recall.css';

/**
 * Who's due (pharmacy counter pass 5.1): one row per service, biggest £ first, and "Text them".
 * Services already being invited say so instead. Without the add-on it stays visible, read only, with Request.
 */
export function RecallHome() {
  const r = useRecall();
  const location = useLocation();
  const [toast, setToast] = useState<ToastData | null>(null);
  const [product, setProduct] = useState(recallState());
  const active = product === 'in-use';
  const loading = r.state === 'loading';

  useEffect(() => {
    document.title = 'Recall · ConX admin';
  }, []);
  useEffect(() => {
    const t = (location.state as { toast?: string } | null)?.toast;
    if (t) setToast({ text: t });
  }, [location.state]);

  const offered = r.rows.filter((o) => o.offered && o.contactable > 0).sort((a, b) => b.value - a.value);
  const waiting = offered.reduce((n, o) => n + o.contactable, 0);
  const campaigns = r.data?.campaigns ?? [];
  const month = totalMoney(campaigns, presetRange('this-month'));
  const running = (o: OpportunityRow) => campaigns.find((c) => c.serviceId === o.serviceId && (c.status === 'always-on' || c.status === 'sending'));

  const request = () => {
    requestRecall();
    setProduct('requested');
    setToast({ text: 'Recall requested. Healthya will call you within 2 working days.' });
  };

  return (
    <div className="cx-pt cx-rc">
      <PageHeader
        title="Recall"
        actions={
          active ? (
            <MoreMenu
              label="More for Recall"
              variant="secondary"
              items={[
                { label: 'Recall settings', href: '/pm/settings/recall', icon: <Icon name="settings" size={14} /> },
                { label: 'Message wording', href: '/pm/settings/message-templates', icon: <Icon name="envelope" size={14} /> },
              ]}
            />
          ) : null
        }
      />
      {active && <RecallTabs />}

      {r.state === 'error' ? (
        <div className="cx-pt__card">
          <ErrorView what="Recall" onRetry={r.retry} />
        </div>
      ) : r.state === 'empty' ? (
        <div className="cx-pt__card">
          <EmptyView icon="megaphone" title="No one is due yet" body="Patients appear here when a service they had is due again." action={<SettingsLink to="services">Services</SettingsLink>} />
        </div>
      ) : (
        <>
          {active ? (
            <div className="cx-pt__tiles cx-rc__three">
              <SummaryTile label="Brought in this month" loading={loading} value={formatGbp(month.earnedGbp)} basis="Invited patients who came in this month × each service’s price." />
              <SummaryTile label="Cost this month" loading={loading} value={formatGbp(month.spentGbp)} basis="What the texts cost this month. Email is free." />
              <SummaryTile label="Patients waiting" loading={loading} value={formatCount(waiting)} basis="Patients due a service you offer who can be contacted." />
            </div>
          ) : (
            <section className="cx-rc__pitch" aria-labelledby="cx-rc-pitch">
              <div>
                <h2 id="cx-rc-pitch" className="cx-rc__pitchvalue cx-num">
                  {loading ? <Skeleton width={200} height={32} /> : formatGbp(offered.reduce((n, o) => n + o.value, 0))}
                </h2>
                <p className="cx-rc__pitchtext">You could earn this from {formatCount(waiting)} patients who are due.</p>
              </div>
              <div className="cx-rc__pitchact">
                {product === 'requested' ? (
                  <p className="cx-rc__requested">Requested. Healthya will call you within 2 working days.</p>
                ) : (
                  <Button label="Request Recall" variant="primary" size="lg" onClick={request} />
                )}
              </div>
            </section>
          )}

          <section className="cx-pt__card cx-due" aria-label="Who’s due">
            {loading ? (
              [0, 1, 2, 3].map((k) => <Skeleton key={k} height={56} />)
            ) : offered.length === 0 ? (
              <EmptyView icon="check" title="No one is due right now" body="Patients appear here when a service they had is due again." />
            ) : (
              <ul className="cx-due__list">
                {offered.map((o) => {
                  const on = running(o);
                  return (
                    <li key={o.serviceId} className="cx-due__row">
                      <span className="cx-due__what">
                        <strong className="cx-num">{formatCount(o.contactable)}</strong> due {dueWhat(o.name)}
                      </span>
                      <span className="cx-due__gbp">
                        <Basis basis={`${formatCount(o.contactable)} patients × your price of ${formatGbp(o.price)}, if they all book.`} label={`${o.name}: ${formatGbp(o.value)}. How it was worked out`}>
                          <span className="cx-num">{formatGbp(o.value)}</span>
                        </Basis>
                      </span>
                      <span className="cx-due__act">
                        {!active ? null : on ? (
                          <Link to={`/pm/recall/sent/${on.id}`} className="cx-due__auto">
                            {on.status === 'always-on' ? 'Sending automatically' : 'Sending now'} · {formatCount(on.booked)} booked
                          </Link>
                        ) : (
                          <Button label="Text them" variant="primary" size="sm" href={`/pm/recall?invite=${encodeURIComponent(o.serviceId)}`} />
                        )}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </>
      )}

      <SampleDataNote>Sample data for design review. Nothing is sent from this review build.</SampleDataNote>
      {active && <InviteSheet />}
      <Toast toast={toast} onDone={() => setToast(null)} />
    </div>
  );
}
