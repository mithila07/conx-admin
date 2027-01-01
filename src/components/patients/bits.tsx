import { useEffect, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow } from '@astryxdesign/core/Table';
import type { AccountStatus, Nomination, PatientConsent } from '../../types/contract';
import { ACCOUNT, NOMINATION, fmtDate } from '../../lib/patients';
import { inSentence } from '../../lib/period';
import { StatusBadge } from '../data/StatusBadge';
import { Icon } from '../ui/Icon';
import { Basis } from '../ui/Money';
import { Skeleton } from '../ui/States';

/* ---------------- Summary tile ---------------- */

type TileProps = {
  label: string;
  value: ReactNode;
  /** How the number was worked out. Shown on hover and on focus. */
  basis?: string;
  sub?: ReactNode;
  tone?: 'critical' | 'neutral';
  loading?: boolean;
  /** A corner SettingsCog for the setting behind the figure. */
  settings?: ReactNode;
};

/** A plain, flat tile for the Patients pages: label, one figure, one line under it. */
export function SummaryTile({ label, value, basis, sub, tone = 'neutral', loading = false, settings }: TileProps) {
  return (
    <div className={`cx-ptile ${tone === 'critical' ? 'is-critical' : ''}`}>
      <span className="cx-ptile__label">{label}</span>
      {loading ? (
        <span role="status" aria-busy="true" className="cx-ptile__loading">
          <span className="cx-visually-hidden">Loading {label}</span>
          <Skeleton width="50%" height={24} />
          <Skeleton width="75%" height={11} />
        </span>
      ) : (
        <>
          {basis ? (
            <Basis basis={basis} className="cx-ptile__value cx-num" label={`${label}. How it was worked out`}>
              {value}
            </Basis>
          ) : (
            <span className="cx-ptile__value cx-num">{value}</span>
          )}
          {sub && <span className="cx-ptile__sub">{sub}</span>}
        </>
      )}
      {settings}
    </div>
  );
}

/* ---------------- Patient header ---------------- */

export function PhoneBadge({ verified, hasMobile = true }: { verified: boolean; hasMobile?: boolean }) {
  return verified ? (
    <Badge variant="success" icon={<Icon name="check" size={12} />} label="Phone verified" />
  ) : (
    <Badge variant="neutral" icon={<Icon name="circle-dashed" size={12} />} label={hasMobile ? 'Phone not verified' : 'No mobile'} />
  );
}

type HeaderProps = {
  name: string;
  id: string;
  age: number;
  sex: string;
  since: string;
  account: AccountStatus;
  mobileVerified: boolean;
  nomination?: Nomination;
  hasMobile?: boolean;
  actions?: ReactNode;
};

/** Name, the two separate statuses (account and phone), one line of facts, then the actions. */
export function PatientHeader({ name, id, age, sex, since, account, mobileVerified, hasMobile = true, nomination, actions }: HeaderProps) {
  const a = ACCOUNT[account];
  return (
    <header className={`cx-phead ${account === 'deactivated' ? 'is-deactivated' : ''}`}>
      <div className="cx-phead__text">
        <div className="cx-phead__line">
          <h1 className="cx-phead__name">{name}</h1>
          <StatusBadge tone={a.tone} label={a.label} />
          <PhoneBadge verified={mobileVerified} hasMobile={hasMobile} />
          {nomination && <StatusBadge tone="neutral" label={`EPS nomination: ${inSentence(NOMINATION[nomination])}`} />}
        </div>
        <p className="cx-phead__meta cx-num">
          #{id} · {age} · {sex} · Patient since {fmtDate(since)}
        </p>
        {account === 'deactivated' && <p className="cx-phead__note">This account is deactivated. The patient can't sign in or book online.</p>}
      </div>
      {actions && <div className="cx-phead__actions">{actions}</div>}
    </header>
  );
}

/* ---------------- Duplicate banner ---------------- */

type DupProps = { id: string; name: string; reason: string; onReview: () => void; onDismiss: () => void };

export function DuplicateBanner({ id, name, reason, onReview, onDismiss }: DupProps) {
  return (
    <div className="cx-dup" role="region" aria-label="Same person twice?">
      <span className="cx-dup__icon" aria-hidden="true">
        <Icon name="copy-alt" size={16} />
      </span>
      <p className="cx-dup__text">
        <strong>Same person twice?</strong> of{' '}
        <Link to={`/pm/patients/${id}`} className="cx-link">
          #{id} {name}
        </Link>
        : {reason}.
      </p>
      <div className="cx-dup__actions">
        <Button label="Review" variant="secondary" size="sm" onClick={onReview} />
        <Button label="Not a duplicate" variant="ghost" size="sm" onClick={onDismiss} />
      </div>
    </div>
  );
}

/* ---------------- Consent grid ---------------- */

const CHANNEL = { sms: 'SMS', email: 'Email', whatsapp: 'WhatsApp' } as const;
const PURPOSE = { care: 'Health reminders', offers: 'Offers' } as const;

/** Channel × purpose. Each cell says given or not in words and with an icon, never colour alone. */
export function ConsentGrid({ consent }: { consent: PatientConsent[] }) {
  const cell = (channel: keyof typeof CHANNEL, purpose: keyof typeof PURPOSE) => {
    const c = consent.find((x) => x.channel === channel && x.purpose === purpose);
    if (!c || (!c.given && !c.date)) {
      return (
        <span className="cx-consent__cell is-unknown">
          <Icon name="minus-small" size={14} /> Not asked
        </span>
      );
    }
    return c.given ? (
      <span className="cx-consent__cell is-given">
        <Icon name="check" size={12} /> Given <span className="cx-consent__date">{c.date ? fmtDate(c.date) : ''}</span>
      </span>
    ) : (
      <span className="cx-consent__cell is-not">
        <Icon name="cross-small" size={14} /> Not given <span className="cx-consent__date">{c.date ? fmtDate(c.date) : ''}</span>
      </span>
    );
  };
  return (
    <div className="cx-consent">
      <Table aria-label="Contact consent" verticalAlign="middle">
        <TableHeader>
          <TableRow isHeaderRow>
            <TableHeaderCell scope="col">Channel</TableHeaderCell>
            {Object.values(PURPOSE).map((p) => (
              <TableHeaderCell key={p} scope="col">
                {p}
              </TableHeaderCell>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {(Object.keys(CHANNEL) as (keyof typeof CHANNEL)[]).map((ch) => (
            <TableRow key={ch}>
              <TableCell scope="row">
                <strong className="cx-consent__channel">{CHANNEL[ch]}</strong>
              </TableCell>
              <TableCell>{cell(ch, 'care')}</TableCell>
              <TableCell>{cell(ch, 'offers')}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

/* ---------------- Toast ---------------- */

export type ToastData = { text: string; actions?: { label: string; href: string; external?: boolean }[] };

export function Toast({ toast, onDone }: { toast: ToastData | null; onDone: () => void }) {
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(onDone, toast.actions ? 9000 : 5000);
    return () => clearTimeout(t);
  }, [toast, onDone]);
  return (
    <div className="cx-toast-region" role="status" aria-live="polite">
      {toast && (
        <div className="cx-toast">
          <Icon name="check" size={14} />
          <span>{toast.text}</span>
          {toast.actions?.map((a) =>
            a.external ? (
              <a key={a.label} href={a.href} target="_blank" rel="noreferrer" className="cx-toast__link">
                {a.label} <Icon name="arrow-up-right" size={11} />
              </a>
            ) : (
              <Link key={a.label} to={a.href} className="cx-toast__link" onClick={onDone}>
                {a.label}
              </Link>
            ),
          )}
          <button type="button" className="cx-toast__close" onClick={onDone} aria-label="Dismiss">
            <Icon name="cross-small" size={14} />
          </button>
        </div>
      )}
    </div>
  );
}
