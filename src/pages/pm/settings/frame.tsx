import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Badge } from '@astryxdesign/core/Badge';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { Modal } from '../../../components/astryx/Modal';
import { Link, useBlocker } from 'react-router-dom';
import { SaveBar } from '../../../components/settings/SaveBar';
import { Toast, type ToastData } from '../../../components/patients/bits';
import { Icon } from '../../../components/ui/Icon';
import { ErrorView, Skeleton } from '../../../components/ui/States';
import { day, dayTime, type Setting, type SettingDef } from '../../../lib/settings';
import type { SettingChange } from '../../../types/contract';
import { sampleBranches } from '../../../lib/sample';

export type PageProps = { def: SettingDef; branchId: string; branch: string };
export type Ctx = { readOnly: boolean; empty: boolean; toast: (t: string | ToastData) => void };

const WIDTH = { small: 440, base: 560, large: 720 } as const;

/** A modal that opens and closes from a boolean: the shared Astryx Modal, with the buttons in footer. */
export function Dialog({
  open,
  onClose,
  heading,
  size = 'base',
  footer,
  children,
}: {
  open: boolean;
  onClose: () => void;
  heading: string;
  size?: keyof typeof WIDTH;
  footer?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Modal isOpen={open} onClose={onClose} title={heading} width={WIDTH[size]} footer={footer}>
      {children}
    </Modal>
  );
}

/** One titled block of a settings page: a flat card with a heading and a line of help. */
export function Block({ heading, help, children }: { heading: string; help?: ReactNode; children: ReactNode }) {
  const id = useId();
  return (
    <section className="cx-set__card cx-set__block" aria-labelledby={id}>
      <h3 id={id} className="cx-set__blocktitle" tabIndex={-1}>
        {heading}
      </h3>
      {help && <p className="cx-set__help">{help}</p>}
      {children}
    </section>
  );
}

/** Group and national averages beside a price. Averages only; no other pharmacy is named. */
export function Averages({ group, national }: { group: string; national: string }) {
  return (
    <span className="cx-set__avg cx-num">
      <span>Group average {group}</span>
      <span>National average {national}</span>
    </span>
  );
}

type FrameProps<T> = {
  def: SettingDef;
  s: Setting<T>;
  /** How many fields are wrong. Save is refused until it is 0. */
  errors?: number;
  /** Buttons beside the title, such as Invite user. */
  actions?: ReactNode;
  /** Shown in place of the usual note when the setting can't be changed here. */
  readOnlyNote?: ReactNode;
  /** For a page inside a setting, such as one service: its own title, sentence, link back and last change. */
  title?: string;
  summary?: ReactNode;
  /** Badges beside the title. */
  titleExtra?: ReactNode;
  back?: { to: string; label: string };
  lastChanged?: SettingChange | null;
  /** Which history entries belong to this page. */
  historyFilter?: (h: SettingChange) => boolean;
  /** Opens the change history from outside, such as a menu item. */
  historyOpen?: boolean;
  onHistoryClose?: () => void;
  /** What the change log records on save. Defaults to "Changed". */
  saveWhat?: () => string;
  /** The message after a save. Defaults to "<title> saved". */
  savedText?: () => string;
  children: (value: T, ctx: Ctx) => ReactNode;
};

/**
 * What every settings page shares: title and one sentence, the scope, the read-only and
 * failed-save banners, loading and error states, when it takes effect, who changed it last,
 * the save bar, and the question asked before leaving with unsaved changes.
 */
export function Frame<T>({ def, s, errors = 0, actions, readOnlyNote, title, summary, titleExtra, back, lastChanged, historyFilter, historyOpen, onHistoryClose, saveWhat, savedText, children }: FrameProps<T>) {
  const [toast, setToast] = useState<ToastData | null>(null);
  const [tried, setTried] = useState(false);
  const [history, setHistory] = useState(false);
  const body = useRef<HTMLDivElement>(null);
  const toastDone = useCallback(() => setToast(null), []);
  const readOnly = !def.canEdit;
  const account = def.scope === 'account';

  // Moving between pages of the same setting (the services list and one service) keeps the changes; leaving it asks
  const home = `/pm/settings/${def.id}`;
  const inside = (path: string) => path === home || path.startsWith(`${home}/`);
  const blocker = useBlocker(({ currentLocation, nextLocation }) => s.dirty && currentLocation.pathname !== nextLocation.pathname && !inside(nextLocation.pathname));
  const name = title ?? def.title;
  const changed = lastChanged === undefined ? s.lastChanged : lastChanged;
  const entries = historyFilter ? s.history.filter(historyFilter) : s.history;
  const showHistory = history || !!historyOpen;
  const closeHistory = () => {
    setHistory(false);
    onHistoryClose?.();
  };

  // Closing the tab or reloading asks too
  useEffect(() => {
    if (!s.dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [s.dirty]);

  useEffect(() => {
    if (errors === 0) setTried(false);
  }, [errors]);

  const save = async () => {
    if (errors > 0) {
      setTried(true);
      const first = body.current?.querySelector<HTMLElement>('.cx-hours__error, .cx-rule__error, [data-invalid]');
      first?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      return false;
    }
    const what = saveWhat?.();
    const done = savedText?.() ?? `${name} saved`;
    const ok = await s.save(what);
    if (ok) setToast({ text: done });
    else window.scrollTo({ top: 0, behavior: 'smooth' });
    return ok;
  };

  const ready = (s.state === 'ready' || s.state === 'empty') && s.value !== null;
  const others = sampleBranches.map((b) => b.name);

  return (
    <article className="cx-set__page" aria-labelledby="cx-set-title">
      <Link to={back?.to ?? '/pm/settings'} className={`cx-link cx-set__back ${back ? 'is-always' : ''}`}>
        <Icon name="angle-small-left" size={14} /> {back?.label ?? 'Settings'}
      </Link>

      <header className="cx-set__head">
        <div>
          <div className="cx-set__titleline">
            <h2 id="cx-set-title" className="cx-set__title">
              {name}
            </h2>
            {titleExtra}
            {account && <Badge variant="info" label="All branches" />}
          </div>
          <p className="cx-set__summary">{summary ?? def.summary}</p>
        </div>
        {actions && ready && <div className="cx-set__actions">{actions}</div>}
      </header>

      {s.failed && (
        <Banner
          status="error"
          title={`${name} didn't save`}
          description="Your changes are still here. Check your connection and try again."
          endContent={<Button label="Try again" variant="secondary" size="sm" onClick={save} />}
        />
      )}
      {readOnly && (readOnlyNote ?? <Banner status="info" title="Only the account owner can change this" description="Ask them if something here is wrong." />)}
      {account && (
        <p className="cx-set__scope">
          <Icon name="building" size={13} /> Shared by every branch on your account: {others.join(', ')}.{' '}
          {readOnly ? 'The account owner sets it.' : 'A change here changes it for all of them.'}
        </p>
      )}

      {s.state === 'error' ? (
        <div className="cx-set__card">
          <ErrorView what={def.title} onRetry={s.retry} />
        </div>
      ) : !ready ? (
        <div role="status" aria-busy="true" className="cx-set__body">
          <span className="cx-visually-hidden">Loading {def.title}</span>
          {[0, 1].map((i) => (
            <div key={i} className="cx-set__card cx-set__skel">
              <Skeleton width="28%" height={16} />
              <Skeleton width="62%" height={11} />
              <Skeleton height={36} />
              <Skeleton height={36} />
              {i === 0 && <Skeleton height={36} />}
            </div>
          ))}
        </div>
      ) : (
        <div className="cx-set__body" ref={body}>
          {children(s.value as T, { readOnly, empty: s.state === 'empty', toast: (t) => setToast(typeof t === 'string' ? { text: t } : t) })}
        </div>
      )}

      {ready && (
        <footer className="cx-set__foot">
          {def.effect && !readOnly && (
            <p>
              <Icon name="info" size={13} /> {def.effect}
            </p>
          )}
          {changed && (
            <p>
              <button type="button" className="cx-link" onClick={() => setHistory(true)}>
                Last changed by {changed.by}, {day(changed.at)}
              </button>
            </p>
          )}
        </footer>
      )}

      <SaveBar show={s.dirty || s.saving} saving={s.saving} errors={tried ? errors : 0} onSave={save} onDiscard={s.discard} />

      <Dialog
        open={showHistory}
        onClose={closeHistory}
        heading={`Changes to ${name}`}
        footer={<Button label="Close" variant="primary" onClick={closeHistory} />}
      >
        {entries.length === 0 && <p className="cx-set__dialogtext">No changes recorded yet.</p>}
        <ul className="cx-set__history">
          {entries.map((h, i) => (
            <li key={i}>
              <span>{h.what ?? 'Changed'}</span>
              <span className="cx-num">
                {h.by} · {dayTime(h.at)}
              </span>
            </li>
          ))}
        </ul>
      </Dialog>

      <Dialog
        open={blocker.state === 'blocked'}
        onClose={() => blocker.state === 'blocked' && blocker.reset()}
        heading={`Discard changes to ${def.title}?`}
        size="small"
        footer={
          <>
            <Button label="Keep editing" variant="secondary" onClick={() => blocker.reset?.()} />
            <Button
              label="Discard changes"
              variant="destructive"
              onClick={() => {
                s.discard();
                blocker.proceed?.();
              }}
            />
          </>
        }
      >
        <p className="cx-set__dialogtext">You have changes that aren't saved. If you leave now they are lost.</p>
      </Dialog>

      <Toast toast={toast} onDone={toastDone} />
    </article>
  );
}

/** View filters above a list: an Astryx segmented control, so the chosen view shows as selected. */
export function Views({ label, items, current, onChange }: { label: string; items: { id: string; label: string; count?: number }[]; current: string; onChange: (id: string) => void }) {
  return (
    <SegmentedControl label={label} value={current} onChange={onChange} size="sm" className="cx-set__views">
      {items.map((i) => (
        <SegmentedControlItem key={i.id} value={i.id} label={i.count === undefined ? i.label : `${i.label} · ${i.count}`} />
      ))}
    </SegmentedControl>
  );
}
