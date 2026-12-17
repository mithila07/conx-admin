import { requestRecall } from '../../lib/addons';
import { Button } from '@astryxdesign/core/Button';
import { useEffect, useRef, useState, type FocusEvent, type KeyboardEvent, type PointerEvent } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import type { LoadState, PmHome, PmProductState } from '../../types/contract';
import { fade, springFast } from '../../lib/motion';
import { Icon } from '../ui/Icon';
import { Skeleton } from '../ui/States';
import { StatusBadge } from './StatusBadge';
import './productbar.css';

export type PmProduct = PmHome['products'][number];

export const PRODUCT_ICON: Record<PmProduct['id'], string> = {
  conx: 'stethoscope',
  ilm: 'graduation-cap',
  webx: 'globe',
  recall: 'megaphone',
  mypharmacy: 'mobile-notch',
  'sick-notes': 'file-medical',
};

export const PRODUCT_TINT: Record<PmProduct['id'], 'violet' | 'sky' | 'lime' | 'rose' | 'sun'> = {
  conx: 'lime',
  ilm: 'violet',
  webx: 'sky',
  recall: 'rose',
  mypharmacy: 'sun',
  'sick-notes': 'violet',
};

type Props = {
  products: PmProduct[];
  state?: LoadState;
};

/**
 * One chip per Healthya product, above the page header on Home only.
 * Hovering a chip (or focusing it by keyboard) opens a panel: three things the product does and
 * what it's worth to this branch. A tap toggles it on touch screens.
 * In use opens it by single sign-on; not in use offers Request, which goes to customer support.
 */
export function ProductBar({ products, state = 'ready' }: Props) {
  const [requested, setRequested] = useState<Record<string, boolean>>({});

  if (state === 'loading') {
    return (
      <nav className="cx-pbar" aria-label="Your Healthya products" aria-busy="true">
        <span className="cx-pbar__label">Your Healthya products</span>
        {[0, 1, 2, 3, 4].map((k) => (
          <Skeleton key={k} width={96} height={34} style={{ borderRadius: 999 }} />
        ))}
      </nav>
    );
  }
  if (state === 'error' || products.length === 0) {
    return (
      <nav className="cx-pbar" aria-label="Your Healthya products">
        <span className="cx-pbar__label">Your Healthya products</span>
        <span className="cx-pbar__note">
          {state === 'error' ? "Products didn't load. The rest of Home is unaffected." : 'Your products appear here once your account is set up.'}
        </span>
      </nav>
    );
  }

  // Two groups, so what the branch already has and what it could add are never mixed up
  const withState = products.map((p) => ({ p, state: (requested[p.id] ? 'requested' : p.state) as PmProductState }));
  const groups = [
    { key: 'using', label: 'Healthya products you use', items: withState.filter((x) => x.state === 'in-use') },
    { key: 'available', label: 'You could add', items: withState.filter((x) => x.state !== 'in-use') },
  ].filter((g) => g.items.length > 0);

  return (
    <nav className="cx-pbar" aria-label="Your Healthya products">
      {groups.map((g) => (
        <div key={g.label} className="cx-pbar__group">
          <span className="cx-pbar__group-label" id={`cx-pbar-${g.key}`}>
            {g.label}
          </span>
          <ul className="cx-pbar__list" aria-labelledby={`cx-pbar-${g.key}`}>
            {g.items.map(({ p, state }) => (
              <ProductChip key={p.id} product={p} state={state} onRequest={() => { if (p.id === 'recall') requestRecall(); setRequested((r) => ({ ...r, [p.id]: true })); }} />
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}

const STATE_WORD: Record<PmProductState, string> = { 'in-use': 'In use', 'not-in-use': 'Not in use', requested: 'Requested' };
const CHIP_WORD: Record<PmProductState, string> = { 'in-use': 'In use', 'not-in-use': 'Add', requested: 'Requested' };

const OPEN_DELAY = 90;
const CLOSE_DELAY = 160;

function ProductChip({ product: p, state, onRequest }: { product: PmProduct; state: PmProductState; onRequest: () => void }) {
  const reduce = useReducedMotion();
  const panelId = `cx-pbar-${p.id}`;
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const [alignEnd, setAlignEnd] = useState(false);
  const liRef = useRef<HTMLLIElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const ssoFailed = state === 'in-use' && !p.ssoUrl;

  const schedule = (next: boolean, delay: number) => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setOpen(next), delay);
  };
  useEffect(() => () => window.clearTimeout(timer.current), []);

  // Keep the panel on screen: chips near the right edge open their panel leftwards
  useEffect(() => {
    if (!open || !liRef.current) return;
    const r = liRef.current.getBoundingClientRect();
    setAlignEnd(r.left + 360 > window.innerWidth - 16);
  }, [open]);

  const onEnter = (e: PointerEvent) => e.pointerType === 'mouse' && schedule(true, OPEN_DELAY);
  const onLeave = (e: PointerEvent) => e.pointerType === 'mouse' && schedule(false, CLOSE_DELAY);
  const onBlur = (e: FocusEvent) => {
    if (!liRef.current?.contains(e.relatedTarget as Node)) schedule(false, 0);
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && open) {
      e.stopPropagation();
      setOpen(false);
      liRef.current?.querySelector<HTMLButtonElement>('.cx-pchip')?.focus();
    }
  };

  const request = () => {
    setBusy(true);
    window.setTimeout(() => {
      setBusy(false);
      onRequest();
    }, 700);
  };

  return (
    <li
      ref={liRef}
      className="cx-pbar__item"
      onPointerEnter={onEnter}
      onPointerLeave={onLeave}
      onFocus={() => schedule(true, 0)}
      onBlur={onBlur}
      onKeyDown={onKeyDown}
    >
      <motion.button
        type="button"
        className={`cx-pchip is-${state} is-${PRODUCT_TINT[p.id]}`}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => schedule(!open, 0)}
        whileTap={reduce ? undefined : { scale: 0.96 }}
        transition={springFast}
      >
        <span className="cx-pchip__icon" aria-hidden="true">
          <Icon name={PRODUCT_ICON[p.id]} size={14} />
        </span>
        <span className="cx-pchip__name">{p.name}</span>
        <span className="cx-pchip__state">
          <Icon name={state === 'in-use' ? 'check' : state === 'requested' ? 'clock' : 'plus-small'} size={11} />
          {CHIP_WORD[state]}
        </span>
        <Icon name="angle-small-down" size={12} className="cx-pchip__chev" />
      </motion.button>

      <AnimatePresence>
        {open && (
          <motion.div
            id={panelId}
            role="region"
            aria-label={`${p.name}: what it does`}
            className={`cx-ppanel-wrap ${alignEnd ? 'is-end' : ''}`}
            initial={{ opacity: 0, y: reduce ? 0 : -6, scale: reduce ? 1 : 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: reduce ? 0 : -4, scale: reduce ? 1 : 0.98, transition: fade }}
            transition={reduce ? fade : { type: 'spring', bounce: 0, duration: 0.28 }}
          >
            <div className={`cx-ppanel is-${PRODUCT_TINT[p.id]}`}>
              <div className="cx-ppanel__head">
                <span className="cx-ppanel__icon" aria-hidden="true">
                  <Icon name={PRODUCT_ICON[p.id]} size={18} />
                </span>
                <div>
                  <p className="cx-ppanel__name">{p.name}</p>
                  <p className="cx-ppanel__state">{STATE_WORD[state]}</p>
                </div>
              </div>

              <ul className="cx-ppanel__caps">
                {p.capabilities.map((c, i) => (
                  <motion.li
                    key={i}
                    initial={{ opacity: 0, x: reduce ? 0 : -6 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={reduce ? fade : { ...springFast, delay: 0.05 + i * 0.045 }}
                  >
                    <Icon name="check" size={12} />
                    {c}
                  </motion.li>
                ))}
              </ul>

              <p className="cx-ppanel__value">
                {p.valueLine}
              </p>

              {p.team && p.team.length > 0 && (
                <ul className="cx-ppanel__team" aria-label="Modules unlocked per team member, to date">
                  {p.team.map((t, i) => {
                    const share = t.total ? t.unlocked / t.total : 0;
                    return (
                      <li key={t.user}>
                        <span className="cx-ppanel__who">{t.user}</span>
                        <span className="cx-ppanel__bar" aria-hidden="true">
                          <motion.span
                            initial={{ scaleX: reduce ? share : 0 }}
                            animate={{ scaleX: share }}
                            transition={reduce ? fade : { type: 'spring', bounce: 0, duration: 0.6, delay: 0.12 + i * 0.06 }}
                          />
                        </span>
                        <span className="cx-num cx-ppanel__count">
                          {t.unlocked} of {t.total}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}

              <div className="cx-ppanel__action">
                {ssoFailed ? (
                  <div className="cx-ppanel__fail" role="alert">
                    <StatusBadge tone="critical" label="Sign-in failed" />
                    <span>We couldn't sign you in to {p.name}. Try again, or contact support if it keeps happening.</span>
                  </div>
                ) : state === 'in-use' ? (
                  <Button label={`Open ${p.name}`} variant="primary" href={p.ssoUrl} target="_blank" rel="noopener" />
                ) : state === 'requested' ? (
                  <>
                    <StatusBadge tone="info" label="Requested" />
                    <span className="cx-ppanel__note">Customer support will be in touch. Nothing is added to your bill until the account owner agrees.</span>
                  </>
                ) : (
                  <>
                    <Button label={`Request ${p.name}`} variant="primary" isLoading={busy} onClick={request} />
                    <span className="cx-ppanel__note">Goes to customer support. Nothing is added to your bill until the account owner agrees.</span>
                  </>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </li>
  );
}
