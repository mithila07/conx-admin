import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@astryxdesign/core/Button';
import { Collapsible } from '@astryxdesign/core/Collapsible';
import { ProgressBar } from '@astryxdesign/core/ProgressBar';
import type { PatientHealthData } from '../../types/contract';
import type { Recall } from '../../pages/pm/recall/shared';
import { recallActive } from '../../lib/addons';
import { startCampaign } from '../../lib/campaignNav';
import { formatCount } from '../../lib/format';
import { fmtDateTime } from '../../lib/patients';
import { Icon } from '../ui/Icon';
import { Skeleton } from '../ui/States';
import './patienthealth.css';

const KEY = 'conx.patients.health';
const pct = (n: number, of: number) => `${of ? Math.round((n / of) * 100) : 0}%`;

/**
 * Who your patients are and how good their details are (campaigns-rework-plan.md 4). Counts only.
 * Open the first time, then however this person left it.
 */
export function PatientHealth({ health: h, r }: { health?: PatientHealthData; r: Recall }) {
  const [open, setOpen] = useState(() => localStorage.getItem(KEY) !== 'closed');
  const on = recallActive();
  const top = [...r.rows].filter((o) => o.offered).sort((a, b) => b.dueNow - a.dueNow).slice(0, 5);
  const change = (o: boolean) => {
    localStorage.setItem(KEY, o ? 'open' : 'closed');
    setOpen(o);
  };
  return (
    <section className="cx-pt__card cx-ph" aria-label="Your patient data">
      <Collapsible
        isOpen={open}
        onOpenChange={change}
        trigger={
          <span className="cx-ph__title">
            <strong>Your patient data</strong>
            {h && <span className="cx-num">{formatCount(h.registered)} registered, {pct(h.pds.checked, h.registered)} checked with NHS records (PDS)</span>}
          </span>
        }
      >
        {!h ? (
          <div className="cx-ph__grid" aria-busy="true">{[0, 1, 2].map((i) => <Skeleton key={i} height={180} />)}</div>
        ) : (
          <div className="cx-ph__grid cx-num">
            <div>
              <h3>Checked and in use</h3>
              <dl className="cx-ph__facts">
                <div><dt>Registered</dt><dd>{formatCount(h.registered)}</dd></div>
                <div><dt>Used a service in 12 months</dt><dd>{formatCount(h.activeIn12Months)}</dd></div>
                {r.data && <div><dt>Nominated you for NHS prescriptions</dt><dd>{formatCount(r.data.nomination.here)}</dd></div>}
                <div><dt>PDS checked<span>Last checked {fmtDateTime(h.pds.lastCheckedAt)}</span></dt><dd>{formatCount(h.pds.checked)} of {formatCount(h.registered)}</dd></div>
              </dl>
              <h3>Missing details</h3>
              <dl className="cx-ph__facts">
                <div><dt>No mobile</dt><dd>{formatCount(h.gaps.mobile)}</dd></div>
                <div><dt>No email</dt><dd>{formatCount(h.gaps.email)}</dd></div>
                {r.data && <div><dt>Only a phone number or email<span>Not counted as registered</span></dt><dd>{formatCount(r.data.contactOnly.mobile + r.data.contactOnly.email + r.data.contactOnly.both)}</dd></div>}
                <div><dt>No consent for messages</dt><dd>{formatCount(h.gaps.consent)}</dd></div>
              </dl>
              <Link to="/pm/patients/contacts?show=all" className="cx-link">Fix contacts <Icon name="arrow-right" size={12} /></Link>
            </div>
            <div>
              <h3>Age</h3>
              <ul className="cx-ph__bars">
                {h.ages.map((a) => (
                  <li key={a.label}>
                    <span>{a.label}</span>
                    <ProgressBar label={`Aged ${a.label}`} isLabelHidden value={a.n} max={Math.max(...h.ages.map((x) => x.n))} />
                    <span>{formatCount(a.n)}</span>
                    <span>{pct(a.n, h.registered)}</span>
                  </li>
                ))}
              </ul>
              <h3>Sex, as recorded by PDS</h3>
              <ul className="cx-ph__bars">
                {([['Female', h.sex.female], ['Male', h.sex.male], ['Other', h.sex.other]] as const).map(([label, n]) => (
                  <li key={label}>
                    <span>{label}</span>
                    <ProgressBar label={label} isLabelHidden value={n} max={Math.max(h.sex.female, h.sex.male)} />
                    <span>{formatCount(n)}</span>
                    <span>{n && n / h.registered < 0.005 ? 'under 1%' : pct(n, h.registered)}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3>Top 5 services by eligible patients</h3>
              {r.state === 'loading' ? <Skeleton height={200} /> : top.length === 0 ? <p>No one is eligible right now.</p> : (
                <ul className="cx-ph__top">
                  {top.map((o) => (
                    <li key={o.serviceId}>
                      <span>
                        {on ? <Link to={`/pm/campaigns/audiences/${o.serviceId}`} className="cx-ptable__name">{o.name}</Link> : <strong>{o.name}</strong>}
                        <span>{formatCount(o.dueNow)} eligible, {formatCount(o.canInvite)} can be reached</span>
                      </span>
                      {on && <Button label="New campaign" aria-label={`New campaign for ${o.name}`} variant="secondary" size="sm" isDisabled={!o.canInvite} onClick={() => startCampaign({ service: o.serviceId })} />}
                    </li>
                  ))}
                </ul>
              )}
              <Link to={on ? '/pm/campaigns/audiences' : '/pm/campaigns'} className="cx-link">{on ? 'See all audiences' : 'See what Campaigns does'} <Icon name="arrow-right" size={12} /></Link>
            </div>
          </div>
        )}
      </Collapsible>
    </section>
  );
}
