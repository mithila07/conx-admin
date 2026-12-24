import { type ReactNode } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { IOSStatusBar, IPhone } from '../../../components/ui/IPhone';
import './preview.css';
import './ios.css';
import { fade, spring } from '../../../lib/motion';
import type { RecallChannel, RecallPurpose } from '../../../types/contract';
import { Icon } from '../../../components/ui/Icon';
import { merge, type Templates } from '../../../lib/recall';

type MergeValues = Parameters<typeof merge>[1];

type Props = {
  channel: RecallChannel;
  templates: Templates;
  values: MergeValues;
  who: { label: string; fullName: string };
  senderName: string;
  purpose: RecallPurpose;
  nhs: boolean;
  device: 'desktop' | 'mobile';
  onDevice: (d: 'desktop' | 'mobile') => void;
};

const PHARMACY = { name: 'Riverside Pharmacy', email: 'hello@riverside.example.com', address: '12 High Street, Riverside', phone: '01632 960 412' };

/** Links in a text show as links, the way the phone draws them. */
function linkify(text: string): ReactNode[] {
  return text.split(/(rvsd\.uk\/\S+)/).map((part, i) => (/^rvsd\.uk\//.test(part) ? <span key={i} className="cx-dev__link">{part}</span> : part));
}

/** One branded email: the same body for desktop and mobile, only the frame differs. */
function EmailBody({ templates, values, purpose, nhs }: Pick<Props, 'templates' | 'values' | 'purpose' | 'nhs'>) {
  const e = templates.email;
  return (
    <article className="cx-mail">
      <header className="cx-mail__brand">
        <span className="cx-mail__logo" aria-hidden="true">
          R
        </span>
        <span className="cx-mail__pharmacy">{PHARMACY.name}</span>
        {nhs && <span className="cx-mail__nhs">NHS</span>}
      </header>
      <div className="cx-mail__content">
        <h3 className="cx-mail__heading">{merge(e.heading, values) || 'Heading'}</h3>
        <p className="cx-mail__text">{merge(e.body, values)}</p>
        <span className="cx-mail__button">{e.button || 'Book a time'}</span>
      </div>
      <footer className="cx-mail__footer">
        <span>
          {PHARMACY.name} · {PHARMACY.address} · {PHARMACY.phone}
        </span>
        <span>{purpose === 'care' ? 'You’re getting this because you’re due care at this pharmacy.' : 'You’re getting this because you agreed to offers from this pharmacy.'}</span>
        <span className="cx-mail__unsub">Unsubscribe</span>
      </footer>
    </article>
  );
}

/**
 * What the patient sees: a text in the Messages app on an iPhone, or the branded email in a
 * desktop mail window or the iPhone Mail app (recall-v2-design.md 5).
 */
export function MessagePreview(p: Props) {
  if (p.channel !== 'email') {
    return <SmsPreview {...p} />;
  }

  const e = p.templates.email;
  return (
    <figure className="cx-pv cx-pv--email">
      <figcaption className="cx-pv__bar">
        <span className="cx-pv__cap">
          In {p.who.label.split(',')[0]}’s inbox <span className="cx-pv__muted">· layout, logo and footer are Healthya’s</span>
        </span>
        <span className="cx-pv__toggle" role="group" aria-label="Preview size">
          {(['desktop', 'mobile'] as const).map((d) => (
            <button key={d} type="button" aria-pressed={p.device === d} className={p.device === d ? 'is-on' : ''} onClick={() => p.onDevice(d)}>
              <Icon name={d === 'desktop' ? 'computer' : 'mobile-notch'} size={13} /> {d === 'desktop' ? 'Desktop' : 'Mobile'}
            </button>
          ))}
        </span>
      </figcaption>

      <div className="cx-pv__stage">
        {p.device === 'desktop' ? (
          <div className="cx-win">
            <div className="cx-win__chrome" aria-hidden="true">
              <span className="cx-win__dots">
                <i />
                <i />
                <i />
              </span>
              <span className="cx-win__title">Inbox</span>
            </div>
            <div className="cx-win__body">
              <aside className="cx-win__list" aria-hidden="true">
                <div className="cx-win__item is-on">
                  <strong>{PHARMACY.name}</strong>
                  <span className="cx-win__subj">{merge(e.subject, p.values)}</span>
                  <span className="cx-win__prev">{merge(e.preview, p.values)}</span>
                </div>
                <div className="cx-win__item is-ghost">
                  <i />
                  <i />
                  <i />
                </div>
                <div className="cx-win__item is-ghost">
                  <i />
                  <i />
                  <i />
                </div>
              </aside>
              <div className="cx-win__read">
                <div className="cx-win__meta">
                  <span className="cx-win__subject">{merge(e.subject, p.values)}</span>
                  <span className="cx-win__from">
                    <span className="cx-win__avatar">RP</span>
                    <span>
                      <strong>{PHARMACY.name}</strong> &lt;{PHARMACY.email}&gt;
                      <br />
                      <span className="cx-pv__muted">To: {p.who.fullName}</span>
                    </span>
                  </span>
                </div>
                <div className="cx-win__mailbg">
                  <EmailBody templates={p.templates} values={p.values} purpose={p.purpose} nhs={p.nhs} />
                </div>
              </div>
            </div>
          </div>
        ) : (
          <IPhone label={`Email on a phone: ${merge(e.subject, p.values)}`}>
            <MobileMail {...p} />
          </IPhone>
        )}
      </div>
    </figure>
  );
}

/**
 * The text as it lands in iOS Messages: translucent navigation bar over the thread, the sender's
 * monogram, iOS type sizes, a grey bubble with its tail. The bubble springs in from its tail
 * (critically damped, no bounce), and only fades when motion is reduced.
 */
function SmsPreview(p: Props) {
  const reduce = useReducedMotion();
  const body = merge(p.templates[p.channel].body, p.values);
  const first = p.who.label.split(',')[0];
  const wa = p.channel === 'whatsapp';
  return (
    <figure className="cx-pv cx-pv--sms">
      <figcaption className="cx-pv__cap">
        On {first}’s phone <span className="cx-pv__muted">· {p.who.label.split(', ')[1]}</span>
      </figcaption>
      <IPhone crop label={`${wa ? 'WhatsApp message' : 'Text message'} from ${wa ? PHARMACY.name : p.senderName}: ${body}`}>
        {wa ? <WhatsAppThread body={body} /> : (
        <div className="cx-imsg" aria-hidden="true">
          <header className="cx-imsg__bar">
            <IOSStatusBar />
            <div className="cx-imsg__nav">
              <span className="cx-imsg__back">
                <Glyph d="M10 2 2 10l8 8" box="0 0 12 20" className="cx-ios-chev" />
                <span className="cx-imsg__count">12</span>
              </span>
              <span className="cx-imsg__who">
                <PersonAvatar />
                <span className="cx-imsg__name">
                  {p.senderName}
                  <Glyph d="m1.5 1.5 4 4-4 4" box="0 0 7 11" className="cx-imsg__more" />
                </span>
              </span>
            </div>
          </header>
          <div className="cx-imsg__thread">
            <span className="cx-imsg__stamp">
              Text Message
              <br />
              <b>Today</b> 10:00
            </span>
            <motion.p
              key={p.channel}
              className="cx-imsg__bubble"
              initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.86, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={reduce ? fade : spring}
            >
              {linkify(body)}
            </motion.p>
          </div>
        </div>
        )}
      </IPhone>
      <div className="cx-pv__landing">
        <span className="cx-pv__landtitle">
          <Icon name="link-alt" size={12} /> {wa ? 'The button' : 'The link'} opens your booking page, with three answers
        </span>
        <span className="cx-pv__answers">
          <span className="is-primary">Book</span>
          <span>I’ll walk in</span>
          <span>Not for me</span>
        </span>
      </div>
    </figure>
  );
}

/** The approved message in a WhatsApp business chat: white bubble, the time, and the button that opens the booking page. */
function WhatsAppThread({ body }: { body: string }) {
  const reduce = useReducedMotion();
  return (
    <div className="cx-wa" aria-hidden="true">
      <IOSStatusBar />
      <div className="cx-wa__bar">
        <Glyph d="M10 2 2 10l8 8" box="0 0 12 20" className="cx-ios-chev" />
        <span className="cx-wa__avatar">R</span>
        <span className="cx-wa__who">
          <strong>{PHARMACY.name}</strong>
          <span>Business account</span>
        </span>
      </div>
      <div className="cx-wa__thread">
        <span className="cx-wa__day">Today</span>
        <motion.div className="cx-wa__bubble" initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.86, y: 10 }} animate={{ opacity: 1, scale: 1, y: 0 }} transition={reduce ? fade : spring}>
          <p>{body}</p>
          <span className="cx-wa__time">10:00</span>
          <span className="cx-wa__button">Choose a time</span>
        </motion.div>
      </div>
    </div>
  );
}

/** A stroked SF Symbols-like glyph. */
function Glyph({ d, box = '0 0 24 24', className }: { d: string; box?: string; className?: string }) {
  return (
    <svg viewBox={box} className={className} aria-hidden="true" focusable="false">
      <path d={d} />
    </svg>
  );
}

/** The grey person avatar iOS shows for a sender that isn't in the patient's contacts. */
function PersonAvatar() {
  return (
    <span className="cx-imsg__avatar">
      <svg viewBox="0 0 50 50" aria-hidden="true" focusable="false">
        <circle cx="25" cy="19.5" r="8.6" />
        <path d="M8.6 43.2c2.7-7.2 9-11.4 16.4-11.4s13.7 4.2 16.4 11.4A24.9 24.9 0 0 1 25 50a24.9 24.9 0 0 1-16.4-6.8Z" />
      </svg>
    </span>
  );
}

/** The email open in iOS 17 Mail: Inbox back button and next/previous, sender header, subject, the email, and the bottom toolbar. */
function MobileMail(p: Props) {
  const e = p.templates.email;
  return (
    <div className="cx-mmail" aria-hidden="true">
      <IOSStatusBar />
      <div className="cx-mmail__nav">
        <span className="cx-mmail__back">
          <Glyph d="M10 2 2 10l8 8" box="0 0 12 20" className="cx-ios-chev" />
          Inbox
        </span>
        <span className="cx-mmail__arrows">
          <Glyph d="m4 15 8-8 8 8" />
          <Glyph d="m4 9 8 8 8-8" />
        </span>
      </div>
      <div className="cx-mmail__scroll">
        <div className="cx-mmail__head">
          <span className="cx-mmail__avatar">RP</span>
          <span className="cx-mmail__from">
            <span className="cx-mmail__row">
              <strong>{PHARMACY.name}</strong>
              <span className="cx-mmail__time">10:00</span>
            </span>
            <span className="cx-mmail__to">
              To: {p.who.fullName}
              <Glyph d="m1.5 1.5 4 4-4 4" box="0 0 7 11" className="cx-imsg__more" />
            </span>
          </span>
        </div>
        <h4 className="cx-mmail__subject">{merge(e.subject, p.values)}</h4>
        <EmailBody templates={p.templates} values={p.values} purpose={p.purpose} nhs={p.nhs} />
      </div>
      <div className="cx-mmail__toolbar">
        <Glyph d="M4 6.5h16M9.5 6.5V4.8c0-.4.3-.8.8-.8h3.4c.5 0 .8.4.8.8v1.7M6.2 6.5l.9 12.7c.1.9.8 1.6 1.7 1.6h6.4c.9 0 1.6-.7 1.7-1.6l.9-12.7M10 10.5v6.5M14 10.5v6.5" />
        <Glyph d="M3 7.2C3 6 3.9 5 5 5h4.2l2 2.2H19c1.1 0 2 .9 2 2v8.6c0 1.1-.9 2-2 2H5c-1.1 0-2-.9-2-2Z" />
        <Glyph d="M9.5 5.5 3.5 11l6 5.5M3.5 11H14c3.6 0 6.5 2.9 6.5 6.5v1" />
        <Glyph d="M11.5 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5.5M17.8 3.3a1.9 1.9 0 0 1 2.9 2.9L12.5 14.4l-3.6.9.9-3.6Z" />
      </div>
      <span className="cx-ios-home" />
    </div>
  );
}
