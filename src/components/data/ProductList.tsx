import { Button } from '@astryxdesign/core/Button';
import { useState, type ReactNode } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import type { LoadState, ProductState } from '../../types/contract';
import { fade, springFast } from '../../lib/motion';
import { Icon } from '../ui/Icon';
import { ErrorView, Skeleton } from '../ui/States';
import './productlist.css';

export type Product = {
  id: string;
  name: string;
  /** The job it's hired for, in a line. */
  job: string;
  icon: string;
  state: ProductState;
  /** Not active or suggested: what the branch is missing, from its own numbers. */
  missingOut?: string;
  /** Suggested: why, for example "Trending across ConX". */
  reason?: string;
  /** Active: where it opens. */
  openLabel?: string;
};

type Props = {
  products: Product[];
  state?: LoadState;
  onRetry?: () => void;
  /** Request goes to customer support, who notify the head of partnerships. */
  onRequest?: (id: string) => Promise<void> | void;
};

/**
 * Healthya products in two plain groups: what the branch uses, and what it could ask for.
 * One line each and one action each. Never sold to.
 */
export function ProductList({ products, state = 'ready', onRetry, onRequest }: Props) {
  const [overrides, setOverrides] = useState<Record<string, ProductState>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const list = products.map((p) => ({ ...p, state: overrides[p.id] ?? p.state }));
  const inUse = list.filter((p) => p.state === 'active');
  const available = list.filter((p) => p.state !== 'active');

  const request = async (id: string) => {
    setBusy(id);
    try {
      await onRequest?.(id);
      await new Promise((r) => setTimeout(r, 500));
      setOverrides((o) => ({ ...o, [id]: 'requested' }));
    } finally {
      setBusy(null);
    }
  };

  return (
    <section className="cx-card cx-plist" aria-labelledby="cx-plist-title">
      <div className="cx-card__header">
        <div>
          <h2 className="cx-card__title" id="cx-plist-title">
            Your Healthya products
          </h2>
          <p className="cx-card__subtitle">
            {state === 'ready' && list.length
              ? `${inUse.length} in use, ${available.length} more you can ask for`
              : 'What the branch uses and what it can ask for'}
          </p>
        </div>
      </div>

      {state === 'loading' ? (
        <div className="cx-plist__groups" role="status" aria-busy="true">
          <span className="cx-visually-hidden">Loading products</span>
          {[0, 1, 2].map((k) => (
            <Skeleton key={k} height={52} />
          ))}
        </div>
      ) : state === 'error' ? (
        <ErrorView what="products" onRetry={onRetry} />
      ) : list.length === 0 ? (
        <p className="cx-plist__note">No Healthya products are linked to this branch yet.</p>
      ) : (
        <div className="cx-plist__groups">
          {inUse.length > 0 && (
            <Group title="In use">
              {inUse.map((p) => (
                <Row key={p.id} p={p}>
                  <Button label="Open" variant="ghost" icon={<Icon name="arrow-up-right-from-square" size={14} />} tooltip={p.openLabel ?? `Open ${p.name}`} />
                </Row>
              ))}
            </Group>
          )}
          {available.length > 0 && (
            <Group title="Available to you">
              {available.map((p) => (
                <Row key={p.id} p={p} line={p.state === 'requested' ? undefined : (p.missingOut ?? p.reason ?? p.job)}>
                  <RequestAction state={p.state} busy={busy === p.id} name={p.name} onRequest={() => request(p.id)} />
                </Row>
              ))}
            </Group>
          )}
          {available.some((p) => p.state === 'requested') && (
            <p className="cx-plist__note">
              Requests go to customer support, who reply within 2 working days. Nothing is added to your bill until the account owner
              agrees.
            </p>
          )}
        </div>
      )}
    </section>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="cx-plist__group">
      <h3 className="cx-plist__group-title">{title}</h3>
      <ul className="cx-plist__rows">{children}</ul>
    </div>
  );
}

function Row({ p, line, children }: { p: Product; line?: string; children: ReactNode }) {
  return (
    <li className={`cx-plist__row is-${p.state}`}>
      <span className="cx-plist__icon" aria-hidden="true">
        <Icon name={p.icon} size={16} />
      </span>
      <span className="cx-plist__text">
        <span className="cx-plist__name">{p.name}</span>
        <span className="cx-plist__line">{line ?? p.job}</span>
      </span>
      <span className="cx-plist__action">{children}</span>
    </li>
  );
}

function RequestAction({ state, busy, name, onRequest }: { state: ProductState; busy: boolean; name: string; onRequest: () => void }) {
  const reduce = useReducedMotion();
  return (
    <AnimatePresence mode="wait" initial={false}>
      {state === 'requested' ? (
        <motion.span
          key="requested"
          className="cx-plist__requested"
          initial={{ opacity: 0, scale: reduce ? 1 : 0.92 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={reduce ? fade : springFast}
        >
          <Icon name="paper-plane" size={12} /> Requested
        </motion.span>
      ) : (
        <motion.span key="request" exit={{ opacity: 0 }} transition={fade}>
          <Button label="Request" variant="secondary" onClick={onRequest} isLoading={busy} tooltip={`Request ${name}`} />
        </motion.span>
      )}
    </AnimatePresence>
  );
}
