import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@astryxdesign/core/Button';
import { Drawer, DrawerHeader } from '@astryxdesign/core/Drawer';
import { TextInput } from '@astryxdesign/core/TextInput';
import { Icon } from '../ui/Icon';
import { SUPPORT, answer, setAssistantOpen, useAssistantOpen, type AssistantAnswer } from '../../lib/help';
import './assistant.css';

type Turn = { q: string; a: AssistantAnswer };

const STARTERS = ['How do I refund a payment?', 'How do I add someone to the rota?', 'Why can’t patients book a service?'];

/**
 * The help assistant (account-and-help-design.md, section 6). It answers only from Healthya's help
 * articles and names the ones it used, refuses clinical questions, and always offers a person:
 * Report an issue or Call support.
 */
export function Assistant() {
  const open = useAssistantOpen();
  const [q, setQ] = useState('');
  const [turns, setTurns] = useState<Turn[]>([]);
  const endRef = useRef<HTMLDivElement>(null);
  const close = () => setAssistantOpen(false);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'nearest' });
  }, [turns]);

  const ask = (text: string) => {
    const t = text.trim();
    if (!t) return;
    setTurns((x) => [...x, { q: t, a: answer(t) }]);
    setQ('');
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    ask(q);
  };

  return (
    <Drawer isOpen={open} onOpenChange={(v) => !v && close()} side="end" width={440} label="Ask the assistant" hasScrim={false}>
      <div className="cx-asst">
        <DrawerHeader title="Ask the assistant" subtitle="Answers come from Healthya’s help articles only" onOpenChange={(v) => !v && close()} hasDivider />

        <div className="cx-asst__body" aria-live="polite">
          {turns.length === 0 && (
            <div className="cx-asst__intro">
              <p>Ask how to do something in ConX admin. The assistant shows the articles it used, so you can check.</p>
              <p className="cx-asst__muted">It can’t answer clinical questions, such as doses or symptoms.</p>
              <ul className="cx-asst__starters" aria-label="Try asking">
                {STARTERS.map((s) => (
                  <li key={s}>
                    <button type="button" className="cx-asst__starter" onClick={() => ask(s)}>
                      {s}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {turns.map((t, i) => (
            <div key={i} className="cx-asst__turn">
              <p className="cx-asst__q">{t.q}</p>
              <Reply a={t.a} onLink={close} />
            </div>
          ))}
          <div ref={endRef} />
        </div>

        <form className="cx-asst__ask" onSubmit={submit}>
          <TextInput label="Your question" isLabelHidden placeholder="Ask how to do something" value={q} onChange={(v: string) => setQ(v)} />
          <Button label="Ask" variant="primary" type="submit" isDisabled={!q.trim()} />
        </form>

        <div className="cx-asst__people">
          <span>Need a person?</span>
          <Link to="/pm/help/issues" className="cx-link" onClick={close}>
            Report an issue
          </Link>
          <a href={`tel:${SUPPORT.tel}`} className="cx-link">
            Call {SUPPORT.phone}
          </a>
        </div>
      </div>
    </Drawer>
  );
}

function Reply({ a, onLink }: { a: AssistantAnswer; onLink: () => void }) {
  if (a.kind === 'clinical') {
    return (
      <div className="cx-asst__a is-refusal">
        <p>
          <Icon name="shield-check" size={14} /> I can’t answer clinical questions. Check the PGD or the service’s guidance in ConX, or ask the pharmacist on duty.
        </p>
      </div>
    );
  }
  if (a.kind === 'unknown') {
    return (
      <div className="cx-asst__a">
        <p>I couldn’t find that in the help articles. Try other words, or ask a person: report an issue, or call {SUPPORT.phone}.</p>
      </div>
    );
  }
  const top = a.sources[0];
  return (
    <div className="cx-asst__a">
      <p>{a.text}</p>
      <ol className="cx-asst__steps">
        {a.steps.map((s, i) => (
          <li key={i}>{s}</li>
        ))}
      </ol>
      <Link to={top.there.href} className="cx-link cx-asst__there" onClick={onLink}>
        Take me there: {top.there.label} <Icon name="arrow-small-right" size={14} />
      </Link>
      <div className="cx-asst__sources">
        <span>From</span>
        <ul>
          {a.sources.map((s) => (
            <li key={s.id}>
              <Link to={`/pm/help/articles/${s.id}`} className="cx-link" onClick={onLink}>
                <Icon name="book-alt" size={12} /> {s.title}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
