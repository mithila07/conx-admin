import { forwardRef, type ReactNode } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { InternationalizationProvider } from '@astryxdesign/core/i18n';
import { LinkProvider } from '@astryxdesign/core/Link';

/*
 * Wraps the app once, at the router's root:
 * - en-GB: 24-hour times and British dates in every Astryx part.
 * - Links: an Astryx link or button with an in-app href ("/pm/patients") goes through
 *   React Router, so it works under the GitHub Pages sub-path. Other hrefs stay plain <a>.
 * Colours and font come from styles/astryx-theme.css, not a theme object, so
 * tokens.css stays the only place colours are set.
 */
type AnchorProps = React.AnchorHTMLAttributes<HTMLAnchorElement> & { href?: string };

const AppLink = forwardRef<HTMLAnchorElement, AnchorProps>(function AppLink({ href = '', ...rest }, ref) {
  const inApp = href.startsWith('/') && !href.startsWith('//') && !rest.target;
  return inApp ? <RouterLink ref={ref} to={href} {...rest} /> : <a ref={ref} href={href} {...rest} />;
});

export function AstryxProvider({ children }: { children: ReactNode }) {
  return (
    <InternationalizationProvider locale="en-GB">
      <LinkProvider component={AppLink}>{children}</LinkProvider>
    </InternationalizationProvider>
  );
}
