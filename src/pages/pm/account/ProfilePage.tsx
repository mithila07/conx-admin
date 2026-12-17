import { usePageTitle } from '../../../lib/title';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { Selector } from '@astryxdesign/core/Selector';
import { Switch } from '@astryxdesign/core/Switch';
import { TextInput } from '@astryxdesign/core/TextInput';
import type { AccountData, Profile } from '../../../types/contract';
import { Modal } from '../../../components/astryx/Modal';
import { errorStatus } from '../../../components/astryx/status';
import { Toast, type ToastData } from '../../../components/patients/bits';
import { SaveBar } from '../../../components/settings/SaveBar';
import { PageHeader } from '../../../components/shell/PageHeader';
import { Icon } from '../../../components/ui/Icon';
import { SettingsLink } from '../../../components/ui/SettingsLink';
import { ErrorView, SampleDataNote, Skeleton } from '../../../components/ui/States';
import { LOCK_OPTIONS, saveProfile, signOutDevice, useAccountStore } from '../../../lib/account';
import { fmtDateTime } from '../../../lib/patients';
import { useMock } from '../../../lib/useMock';
import { LeaveGuard, Section } from './parts';

type Draft = Pick<Profile, 'name' | 'email' | 'mobile' | 'twoStep' | 'lockAfterMins'>;

const RULES = [
  { id: 'len', label: 'At least 12 characters', test: (p: string) => p.length >= 12 },
  { id: 'case', label: 'Upper and lower case letters', test: (p: string) => /[a-z]/.test(p) && /[A-Z]/.test(p) },
  { id: 'num', label: 'At least one number', test: (p: string) => /\d/.test(p) },
];

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MOBILE = /^07\d{9}$/;

/** Profile and security (account-and-help-design.md, section 2). Personal, not branch settings. */
export function ProfilePage() {
  usePageTitle('Profile and security');
  const { state, data, retry } = useMock<AccountData>('account');
  const store = useAccountStore();
  const [toast, setToast] = useState<ToastData | null>(null);
  const toastDone = useCallback(() => setToast(null), []);

  const saved: Profile | null = useMemo(() => (data ? { ...data.profile, ...store.profile } : null), [data, store.profile]);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);
  const [tried, setTried] = useState(false);
  const [signOut, setSignOut] = useState<Profile['devices'][number] | null>(null);

  useEffect(() => {
    if (saved && !draft) setDraft({ name: saved.name, email: saved.email, mobile: saved.mobile, twoStep: saved.twoStep, lockAfterMins: saved.lockAfterMins });
  }, [saved, draft]);

  const reset = () => saved && setDraft({ name: saved.name, email: saved.email, mobile: saved.mobile, twoStep: saved.twoStep, lockAfterMins: saved.lockAfterMins });
  const dirty = !!(draft && saved && (Object.keys(draft) as (keyof Draft)[]).some((k) => draft[k] !== saved[k]));

  const errors = draft
    ? {
        name: draft.name.trim() ? '' : 'Enter your name',
        email: EMAIL.test(draft.email.trim()) ? '' : 'Enter an email address like name@example.com',
        mobile: MOBILE.test(draft.mobile.replace(/\s/g, '')) ? '' : 'Enter a UK mobile number, like 07700 900123',
      }
    : { name: '', email: '', mobile: '' };
  const errorCount = Object.values(errors).filter(Boolean).length;

  const save = () => {
    setTried(true);
    if (!draft || errorCount > 0) return;
    setSaving(true);
    window.setTimeout(() => {
      saveProfile({ ...draft, mobile: draft.mobile.replace(/\s/g, '') });
      setSaving(false);
      setTried(false);
      setDraft(null);
      setToast({ text: 'Your details are saved' });
    }, 600);
  };

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((d) => (d ? { ...d, [k]: v } : d));
  const devices = (saved?.devices ?? []).filter((d) => !store.signedOut.includes(d.id));

  return (
    <div className="cx-acc">
      <PageHeader title="Profile and security" subtitle="Your own sign-in and details. Branch settings are in Settings." actions={null} />

      {state === 'error' ? (
        <div className="cx-acc__card">
          <ErrorView what="your profile" onRetry={retry} />
        </div>
      ) : !draft || !saved ? (
        <div className="cx-acc__stack" aria-busy="true">
          {[0, 1, 2].map((k) => (
            <div key={k} className="cx-acc__card">
              <Skeleton width="30%" height={18} />
              <Skeleton width="70%" height={12} style={{ marginTop: 12 }} />
              <Skeleton width="55%" height={12} style={{ marginTop: 8 }} />
            </div>
          ))}
        </div>
      ) : (
        <div className="cx-acc__stack">
          <Section heading="Your details" help="Used to sign in and for emails from ConX. Patients never see them.">
            <div className="cx-acc__fields">
              <TextInput label="Name" value={draft.name} onChange={(v: string) => set('name', v)} status={tried && errors.name ? errorStatus(errors.name) : undefined} autoComplete="name" />
              <TextInput label="Email" type="email" value={draft.email} onChange={(v: string) => set('email', v)} status={tried && errors.email ? errorStatus(errors.email) : undefined} description="You sign in with this" autoComplete="email" />
              <TextInput label="Mobile" type="tel" value={draft.mobile} onChange={(v: string) => set('mobile', v)} status={tried && errors.mobile ? errorStatus(errors.mobile) : undefined} description="For two-step sign-in codes" autoComplete="tel" />
            </div>
          </Section>

          <PasswordSection onDone={() => setToast({ text: 'Password changed. Other devices stay signed in until you sign them out below.' })} />

          <Section heading="Two-step sign-in" help="A code as well as your password when you sign in on a new device.">
            <div className="cx-acc__row">
              <Switch label="Ask for a code when I sign in on a new device" value={draft.twoStep} onChange={(v) => set('twoStep', v)} />
            </div>
            {draft.twoStep && <p className="cx-acc__note">Codes go by {saved.twoStepMethod.toLowerCase()}, ending {draft.mobile.replace(/\s/g, '').slice(-3)}.</p>}
          </Section>

          <Section heading="Session lock" help="ConX admin locks when no one has used it for a while. Unlock with your password.">
            <div className="cx-acc__narrow">
              <Selector
                label="Lock after"
                value={String(draft.lockAfterMins)}
                onChange={(v) => set('lockAfterMins', Number(v))}
                options={LOCK_OPTIONS.map((m) => ({ value: String(m), label: m === 60 ? '1 hour idle' : `${m} minutes idle` }))}
              />
            </div>
          </Section>

          <Section heading="Signed-in devices" help="Sign out any device you don’t recognise, then change your password.">
            <ul className="cx-acc__list">
              {devices.map((d) => (
                <li key={d.id} className="cx-acc__item">
                  <Icon name={/iPad|Android|iPhone/.test(d.name) ? 'mobile-notch' : 'laptop-mobile'} size={18} />
                  <div className="cx-acc__itemtext">
                    <span className="cx-acc__strong">{d.name}</span>
                    <span className="cx-acc__muted">{d.current ? 'This device, active now' : `Last active ${fmtDateTime(d.lastActive)}`}</span>
                  </div>
                  {d.current ? <span className="cx-acc__muted">You’re using it</span> : <Button label="Sign out" variant="secondary" size="sm" onClick={() => setSignOut(d)} />}
                </li>
              ))}
            </ul>
          </Section>

          <Section heading="Your emails from ConX">
            <p className="cx-acc__p">Emails about your account, such as sign-in codes and password changes, always reach you.</p>
            <SettingsLink to="team-alerts" reason="Branch alerts are set for the whole team">
              Team alerts
            </SettingsLink>
          </Section>

          <SampleDataNote />
        </div>
      )}

      <SaveBar show={dirty} saving={saving} errors={tried ? errorCount : 0} onSave={save} onDiscard={() => { reset(); setTried(false); }} />
      <LeaveGuard dirty={dirty} what="your profile" onDiscard={() => setDraft(null)} />

      <Modal
        isOpen={!!signOut}
        onClose={() => setSignOut(null)}
        title={`Sign out ${signOut?.name ?? ''}?`}
        width={460}
        footer={
          <>
            <Button label="Cancel" variant="secondary" onClick={() => setSignOut(null)} />
            <Button
              label="Sign out device"
              variant="primary"
              onClick={() => {
                if (signOut) signOutDevice(signOut.id);
                setToast({ text: `${signOut?.name.split(' · ')[0]} is signed out` });
                setSignOut(null);
              }}
            />
          </>
        }
      >
        <p className="cx-acc__p">Anyone using it will need your password to sign in again. Anything they hadn’t saved is lost.</p>
      </Modal>
      <Toast toast={toast} onDone={toastDone} />
    </div>
  );
}

/** Change password: its own action, with the rules shown before typing. */
function PasswordSection({ onDone }: { onDone: () => void }) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);

  const passes = RULES.every((r) => r.test(next));
  const errors = {
    current: current ? '' : 'Enter your current password',
    next: passes ? (next === current && next ? 'Choose a password you haven’t used here' : '') : 'Meet all three rules below',
    confirm: confirm === next ? '' : 'The passwords don’t match',
  };
  const ok = !errors.current && !errors.next && !errors.confirm;

  const submit = () => {
    setTried(true);
    if (!ok) return;
    setBusy(true);
    window.setTimeout(() => {
      setBusy(false);
      setTried(false);
      setCurrent('');
      setNext('');
      setConfirm('');
      onDone();
    }, 700);
  };

  return (
    <Section heading="Password">
      <div className="cx-acc__fields">
        <TextInput label="Current password" type="password" value={current} onChange={(v: string) => setCurrent(v)} status={tried && errors.current ? errorStatus(errors.current) : undefined} autoComplete="current-password" />
        <TextInput label="New password" type="password" value={next} onChange={(v: string) => setNext(v)} status={tried && errors.next ? errorStatus(errors.next) : undefined} autoComplete="new-password" />
        <TextInput label="Confirm new password" type="password" value={confirm} onChange={(v: string) => setConfirm(v)} status={tried && errors.confirm ? errorStatus(errors.confirm) : undefined} autoComplete="new-password" />
      </div>
      <ul className="cx-acc__rules" aria-label="Your new password needs">
        {RULES.map((r) => {
          const met = r.test(next);
          return (
            <li key={r.id} className={met ? 'is-met' : ''}>
              <Icon name={met ? 'check' : 'circle-small'} size={12} />
              {r.label}
              <span className="cx-visually-hidden">{met ? ': done' : ': not yet'}</span>
            </li>
          );
        })}
      </ul>
      <div>
        <Button label="Change password" variant="secondary" onClick={submit} isLoading={busy} />
      </div>
    </Section>
  );
}
