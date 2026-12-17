import { useId, type ReactNode } from 'react';
import { Link, useBlocker } from 'react-router-dom';
import { Button } from '@astryxdesign/core/Button';
import { Modal } from '../../../components/astryx/Modal';
import { Icon } from '../../../components/ui/Icon';
import './account.css';

/** One titled section of an account or help page: a flat card with a heading and an optional line of help. */
export function Section({ heading, help, actions, children, id }: { heading: string; help?: ReactNode; actions?: ReactNode; children: ReactNode; id?: string }) {
  const hid = useId();
  return (
    <section className="cx-acc__card" aria-labelledby={hid} id={id}>
      <div className="cx-acc__cardhead">
        <div>
          <h2 id={hid} className="cx-acc__h">
            {heading}
          </h2>
          {help && <p className="cx-acc__help">{help}</p>}
        </div>
        {actions && <div className="cx-acc__cardactions">{actions}</div>}
      </div>
      {children}
    </section>
  );
}

/** A label and its value, in a two-column list. */
export function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="cx-acc__fact">
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

/** Back to Help, above a help sub-page's header. */
export function BackLink({ to, label }: { to: string; label: string }) {
  return (
    <Link to={to} className="cx-link cx-acc__back">
      <Icon name="angle-small-left" size={16} /> {label}
    </Link>
  );
}

/** The question before leaving with unsaved changes, as in Settings. */
export function LeaveGuard({ dirty, what, onDiscard }: { dirty: boolean; what: string; onDiscard: () => void }) {
  const blocker = useBlocker(({ currentLocation, nextLocation }) => dirty && currentLocation.pathname !== nextLocation.pathname);
  return (
    <Modal
      isOpen={blocker.state === 'blocked'}
      onClose={() => blocker.state === 'blocked' && blocker.reset()}
      title={`Discard changes to ${what}?`}
      width={440}
      footer={
        <>
          <Button label="Keep editing" variant="secondary" onClick={() => blocker.reset?.()} />
          <Button
            label="Discard changes"
            variant="destructive"
            onClick={() => {
              onDiscard();
              blocker.proceed?.();
            }}
          />
        </>
      }
    >
      <p className="cx-acc__p">Your changes haven’t been saved. If you leave now, they’re lost.</p>
    </Modal>
  );
}
