import { usePageTitle } from '../../../lib/title';
import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { Button } from '@astryxdesign/core/Button';
import { SearchInput } from '../../../components/astryx/SearchInput';
import { PageHeader } from '../../../components/shell/PageHeader';
import { Icon } from '../../../components/ui/Icon';
import { EmptyView } from '../../../components/ui/States';
import { ARTICLES, CATEGORIES, SUPPORT, articleById, helpfulAnswer, searchArticles, setAssistantOpen, setHelpful } from '../../../lib/help';
import { BackLink, Section } from '../account/parts';
import '../account/account.css';

/** Help and FAQ (account-and-help-design.md, section 6): /pm/help and /pm/help/articles/:id. */
export function HelpPage() {
  usePageTitle('Help');
  const { id } = useParams();
  if (id) return <ArticlePage id={id} />;
  return <HelpIndex />;
}

function HelpIndex() {
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const results = searchArticles(q);

  return (
    <div className="cx-acc">
      <PageHeader
        title="Help and FAQ"
        subtitle="How to set up and run ConX admin for your branch"
        actions={<Button label="Ask the assistant" variant="secondary" icon={<Icon name="comment-alt" size={14} />} onClick={() => setAssistantOpen(true)} />}
      />

      <div className="cx-help__search">
        <SearchInput label="Search help" placeholder="Search help, such as “refund” or “rota”" value={q} onChange={(v: string) => setParams(v ? { q: v } : {}, { replace: true })} />
      </div>

      {q.trim() ? (
        <Section heading={results.length ? `${results.length} ${results.length === 1 ? 'article' : 'articles'} for “${q.trim()}”` : `Nothing found for “${q.trim()}”`}>
          {results.length === 0 ? (
            <EmptyView
              icon="search"
              title="No articles match"
              body="Try another word, ask the assistant, or call support."
              action={
                <a className="cx-link" href={`tel:${SUPPORT.tel}`}>
                  Call {SUPPORT.phone}
                </a>
              }
            />
          ) : (
            <ul className="cx-help__results">
              {results.map((a) => (
                <li key={a.id}>
                  <Link to={`/pm/help/articles/${a.id}`} className="cx-link cx-acc__strong">
                    {a.title}
                  </Link>
                  <span className="cx-acc__muted">
                    {CATEGORIES.find((c) => c.id === a.category)?.label} · {a.summary}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Section>
      ) : (
        <div className="cx-help__cats">
          {CATEGORIES.map((c) => (
            <section key={c.id} className="cx-acc__card cx-help__cat" aria-labelledby={`cat-${c.id}`}>
              <div className="cx-help__cathead">
                <Icon name={c.icon} size={16} />
                <h2 id={`cat-${c.id}`} className="cx-acc__h">
                  {c.label}
                </h2>
              </div>
              <p className="cx-acc__help">{c.line}</p>
              <ul className="cx-help__arts">
                {ARTICLES.filter((a) => a.category === c.id).map((a) => (
                  <li key={a.id}>
                    <Link to={`/pm/help/articles/${a.id}`} className="cx-link">
                      {a.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}

      <SupportStrip />
    </div>
  );
}

/** The ways to reach a person, at the foot of Help. The phone number lives here and in the help menu. */
function SupportStrip() {
  return (
    <div className="cx-acc__cols">
      <Section heading="Still stuck?" help="Tell us what went wrong, or ask for something ConX doesn’t do yet.">
        <div className="cx-acc__links">
          <Link to="/pm/help/issues" className="cx-link">
            <Icon name="comment-exclamation" size={14} /> Report an issue
          </Link>
          <Link to="/pm/help/request" className="cx-link">
            <Icon name="bulb" size={14} /> Request a feature
          </Link>
          <a href="https://ilm.example.com" target="_blank" rel="noopener" className="cx-link">
            <Icon name="graduation-cap" size={14} /> Training in iLM <Icon name="arrow-up-right-from-square" size={12} />
          </a>
        </div>
      </Section>
      <Section heading="Call support">
        <div className="cx-help__support">
          <a className="cx-help__phone cx-num" href={`tel:${SUPPORT.tel}`}>
            {SUPPORT.phone}
          </a>
          <span className="cx-acc__muted">{SUPPORT.hours}</span>
        </div>
      </Section>
    </div>
  );
}

function ArticlePage({ id }: { id: string }) {
  const a = articleById(id);
  const [answer, setAnswer] = useState(() => helpfulAnswer(id));

  if (!a) {
    return (
      <div className="cx-acc">
        <BackLink to="/pm/help" label="Help and FAQ" />
        <div className="cx-acc__card">
          <EmptyView icon="book-alt" title="This article has moved" body="Search Help for what you need." action={<Link to="/pm/help" className="cx-link">Help and FAQ</Link>} />
        </div>
      </div>
    );
  }
  const cat = CATEGORIES.find((c) => c.id === a.category);
  const related = ARTICLES.filter((x) => x.category === a.category && x.id !== a.id);
  const vote = (v: 'yes' | 'no') => {
    setHelpful(a.id, v);
    setAnswer(v);
  };

  return (
    <div className="cx-acc">
      <BackLink to="/pm/help" label="Help and FAQ" />
      <PageHeader title={a.title} subtitle={`${cat?.label} · ${a.summary}`} actions={null} />

      <div className="cx-acc__cols">
        <Section heading="Steps">
          <ol className="cx-help__steps">
            {a.steps.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ol>
          <div className="cx-help__shot" role="img" aria-label={`Screenshot of ${a.there.label}`}>
            <Icon name="picture" size={18} /> Screenshot of {a.there.label}
          </div>
          <div>
            <Button label={`Take me there: ${a.there.label}`} variant="primary" href={a.there.href} />
          </div>

          <div className="cx-help__helpful" role="group" aria-label="Was this helpful?">
            {answer ? (
              <span className="cx-acc__muted">
                {answer === 'yes' ? 'Thanks for telling us.' : (
                  <>
                    Thanks. Tell us what was missing: <Link to="/pm/help/issues" className="cx-link">report an issue</Link>, or ask the assistant.
                  </>
                )}
              </span>
            ) : (
              <>
                <span className="cx-acc__strong">Was this helpful?</span>
                <Button label="Yes" variant="secondary" size="sm" onClick={() => vote('yes')} />
                <Button label="No" variant="secondary" size="sm" onClick={() => vote('no')} />
              </>
            )}
          </div>
        </Section>

        <div className="cx-acc__stack">
          {a.video && (
            <Section heading="Watch it in iLM">
              <a href={a.video} target="_blank" rel="noopener" className="cx-link">
                <Icon name="play-alt" size={14} /> Training video <Icon name="arrow-up-right-from-square" size={12} />
              </a>
            </Section>
          )}
          {related.length > 0 && (
            <Section heading={`More on ${cat?.label.toLowerCase()}`}>
              <ul className="cx-help__arts">
                {related.map((r) => (
                  <li key={r.id}>
                    <Link to={`/pm/help/articles/${r.id}`} className="cx-link">
                      {r.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </Section>
          )}
        </div>
      </div>
    </div>
  );
}
