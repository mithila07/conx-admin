import { useParams } from 'react-router-dom';
import { EmptyView } from '../components/ui/States';

const titleCase = (s: string) => s.replace(/-/g, ' ').replace(/^\w/, (c) => c.toUpperCase());

/** Menu destinations that later phases design. Keeps the shell navigable now. */
export function LaterPhasePage() {
  const { section = '' } = useParams();
  const title = titleCase(section);
  return (
    <>
      <div className="cx-page-header" style={{ marginBottom: 'var(--conx-section-gap)' }}>
        <div>
          <h1 className="cx-page-header__title">{title}</h1>
          <p className="cx-page-header__subtitle">Designed in a later phase of the redesign.</p>
        </div>
      </div>
      <div className="cx-card">
        <EmptyView
          icon="hourglass-end"
          title={`${title} comes after Home`}
          body="Phase 1 covers the shared components and the two Home pages. This page gets its own section in the handoff doc when its phase starts."
        />
      </div>
    </>
  );
}
