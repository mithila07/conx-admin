import { usePageTitle } from '../../../lib/title';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@astryxdesign/core/Button';
import type { PmHome, PmProductState } from '../../../types/contract';
import { PRODUCT_ICON, PRODUCT_TINT } from '../../../components/data/ProductBar';
import { StatusBadge } from '../../../components/data/StatusBadge';
import { PageHeader } from '../../../components/shell/PageHeader';
import { Icon } from '../../../components/ui/Icon';
import { ErrorView, SampleDataNote, Skeleton } from '../../../components/ui/States';
import { fmtDate } from '../../../lib/patients';
import { withRecall, withSickNotes } from '../../../lib/products';
import { useMock } from '../../../lib/useMock';
import './account.css';

const STATE: Record<PmProductState, { label: string; tone: 'success' | 'info' | 'neutral' }> = {
  'in-use': { label: 'In use', tone: 'success' },
  requested: { label: 'Requested', tone: 'info' },
  'not-in-use': { label: 'Not in use', tone: 'neutral' },
};

/** Requested today, on the mock's "now". */
const TODAY = '2026-12-03';

/** Healthya products (account-and-help-design.md, section 4): the full version of Home's product bar. */
export function ProductsPage() {
  usePageTitle('Healthya products');
  const { state, data, retry } = useMock<PmHome>('pm-home');
  const [requested, setRequested] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);

  const products = data ? withRecall(withSickNotes(data.products)) : [];
  const order: PmProductState[] = ['in-use', 'requested', 'not-in-use'];
  const rows = products
    .map((p) => ({ p, state: (requested[p.id] ? 'requested' : p.state) as PmProductState }))
    .sort((a, b) => order.indexOf(a.state) - order.indexOf(b.state));

  const request = (id: string) => {
    setBusy(id);
    window.setTimeout(() => {
      setBusy(null);
      setRequested((r) => ({ ...r, [id]: TODAY }));
    }, 700);
  };

  return (
    <div className="cx-acc">
      <PageHeader title="Healthya products" subtitle="What each product does, and what it’s worth to your branch" actions={null} />

      {state === 'error' ? (
        <div className="cx-acc__card">
          <ErrorView what="your products" onRetry={retry} />
        </div>
      ) : state === 'loading' ? (
        <div className="cx-acc__stack" aria-busy="true">
          {[0, 1, 2, 3].map((k) => (
            <div key={k} className="cx-acc__card">
              <Skeleton width="20%" height={18} />
              <Skeleton width="60%" height={12} style={{ marginTop: 12 }} />
            </div>
          ))}
        </div>
      ) : (
        <div className="cx-acc__stack">
          {rows.map(({ p, state: st }) => {
            const internal = p.ssoUrl?.startsWith('/');
            const when = requested[p.id];
            return (
              <section key={p.id} className="cx-acc__card" aria-labelledby={`prod-${p.id}`}>
                <div className="cx-acc__product">
                  <span className={`cx-acc__picon is-${PRODUCT_TINT[p.id]}`} aria-hidden="true">
                    <Icon name={PRODUCT_ICON[p.id]} size={18} />
                  </span>
                  <div>
                    <div className="cx-acc__ptitle">
                      <h2 id={`prod-${p.id}`} className="cx-acc__h">
                        {p.name}
                      </h2>
                      <StatusBadge tone={STATE[st].tone} label={STATE[st].label} />
                    </div>
                    <ul className="cx-acc__caps">
                      {p.capabilities.map((c) => (
                        <li key={c}>
                          <Icon name="check" size={12} /> {c}
                        </li>
                      ))}
                    </ul>
                    <p className="cx-acc__note">{p.valueLine}</p>
                  </div>
                  <div className="cx-acc__paction">
                    {st === 'in-use' && p.ssoUrl ? (
                      internal ? (
                        <Link to={p.ssoUrl} className="cx-link">
                          Open {p.name} <Icon name="arrow-small-right" size={14} />
                        </Link>
                      ) : (
                        <Button label={`Open ${p.name} ↗`} variant="secondary" href={p.ssoUrl} target="_blank" rel="noopener" />
                      )
                    ) : st === 'requested' ? (
                      <span className="cx-acc__muted">{when ? `Requested on ${fmtDate(when)}. ` : ''}Customer support will be in touch.</span>
                    ) : st === 'not-in-use' ? (
                      <>
                        <Button label={`Request ${p.name}`} variant="primary" isLoading={busy === p.id} onClick={() => request(p.id)} />
                        <span className="cx-acc__muted">Nothing is added to your bill until the account owner agrees.</span>
                      </>
                    ) : null}
                  </div>
                </div>
              </section>
            );
          })}
          <SampleDataNote />
        </div>
      )}
    </div>
  );
}
