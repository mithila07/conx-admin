/**
 * Polaris bridge.
 *
 * Polaris web components render in shadow DOM and read private, build-hashed custom properties,
 * for example `--p-color-button-primary-bg-f4125`. Custom properties inherit through shadow
 * boundaries, so setting them on :root re-colours the components.
 *
 * The hash suffix changes when Shopify ships a new polaris.js, and the CDN URL is not versioned.
 * So we never hard-code it: we read it from a live component and generate the mapping.
 * If the suffix can't be found, the app still runs with stock Polaris colours, and
 * /dev/components shows a warning.
 *
 * Every value here is a var(--conx-*) reference. Colours live only in tokens.css.
 */

export type BridgeStatus =
  | { ok: true; suffix: string; mapped: number }
  | { ok: false; reason: string };

let status: BridgeStatus = { ok: false, reason: 'Not run yet' };
export const getBridgeStatus = () => status;

/** Polaris variable (without suffix) → our token: the "where am I" colours and the brighter status set. */
const MAP: Record<string, string> = {
  // Primary button: deep violet with white text in admin
  '--p-color-button-primary-bg': 'var(--conx-primary)',
  '--p-color-button-primary-bg-hover': 'var(--conx-primary-hover)',
  '--p-color-button-primary-bg-active': 'var(--conx-primary-pressed)',
  '--p-color-button-primary-text': 'var(--conx-on-primary)',
  '--p-color-button-primary-text-hover': 'var(--conx-on-primary)',
  '--p-color-button-primary-text-active': 'var(--conx-on-primary)',
  '--p-color-button-primary-disclosure': 'var(--conx-on-primary)',
  '--p-color-button-primary-disclosure-hover': 'var(--conx-on-primary)',
  '--p-color-button-primary-disclosure-active': 'var(--conx-on-primary)',
  // Subtle gradient: a light sheen at the top fading into the primary colour. Hover still
  // changes the colour underneath, so the gradient darkens with it.
  '--p-color-button-gradient-bg-fill': 'linear-gradient(180deg, var(--conx-primary-sheen), transparent 70%)',
  // Flat like the other variants: no bevel, shadow or glow.
  '--p-shadow-button-primary': 'none',
  '--p-shadow-button-primary-inset': 'none',
  // Secondary buttons and press buttons: a soft violet outline, a violet wash when pressed or selected
  '--p-shadow-button': 'inset 0 0 0 1px var(--conx-secondary-border)',
  '--p-color-button-bg-fill-active': 'var(--conx-selected-bg)',
  '--p-color-bg-fill-selected': 'var(--conx-selected-bg)',
  '--p-color-bg-fill-transparent-selected': 'var(--conx-selected-bg)',
  '--p-shadow-button-inset': 'inset 0 0 0 1px var(--conx-secondary-border)',
  // Checkboxes, radios and switches when on; fields while active
  '--p-color-choice-bg-checked': 'var(--conx-primary)',
  '--p-color-input-border-active': 'var(--conx-emphasis)',
  // Links
  '--p-color-text-link': 'var(--conx-emphasis)',
  '--p-color-text-link-hover': 'var(--conx-emphasis)',
  '--p-color-text-link-active': 'var(--conx-emphasis)',
  // Focus ring
  '--p-color-border-focus': 'var(--conx-focus-ring)',
  // Progress bar and spinner fill
  '--p-color-bg-fill-brand': 'var(--conx-primary)',
  // Status tones: badges, banners and status text use the brighter ConX set.
  // Strong fills (bg-fill-*) stay stock, because white text on a bright fill fails contrast.
  '--p-color-badge-bg-fill-success': 'var(--conx-success-bg)',
  '--p-color-badge-text-success': 'var(--conx-success-text)',
  '--p-color-bg-surface-success': 'var(--conx-success-bg)',
  '--p-color-bg-fill-success-secondary': 'var(--conx-success-bg)',
  '--p-color-text-success': 'var(--conx-success-text)',
  '--p-color-text-success-secondary': 'var(--conx-success-text)',
  '--p-color-icon-success-accent': 'var(--conx-success-icon)',
  '--p-color-badge-bg-fill-warning': 'var(--conx-warning-bg)',
  '--p-color-badge-text-warning': 'var(--conx-warning-text)',
  '--p-color-bg-surface-warning': 'var(--conx-warning-bg)',
  '--p-color-bg-fill-warning-secondary': 'var(--conx-warning-bg)',
  '--p-color-text-warning': 'var(--conx-warning-text)',
  '--p-color-text-warning-secondary': 'var(--conx-warning-text)',
  '--p-color-badge-bg-fill-caution': 'var(--conx-warning-bg)',
  '--p-color-badge-text-caution': 'var(--conx-warning-text)',
  '--p-color-bg-surface-caution': 'var(--conx-warning-bg)',
  '--p-color-bg-fill-caution-secondary': 'var(--conx-warning-bg)',
  '--p-color-text-caution': 'var(--conx-warning-text)',
  '--p-color-text-caution-secondary': 'var(--conx-warning-text)',
  '--p-color-icon-caution-accent': 'var(--conx-warning-icon)',
  '--p-color-badge-bg-fill-critical': 'var(--conx-critical-bg)',
  '--p-color-badge-text-critical': 'var(--conx-critical-text)',
  '--p-color-bg-surface-critical': 'var(--conx-critical-bg)',
  '--p-color-bg-fill-critical-secondary': 'var(--conx-critical-bg)',
  '--p-color-text-critical': 'var(--conx-critical-text)',
  '--p-color-text-critical-secondary': 'var(--conx-critical-text)',
  '--p-color-icon-critical-accent': 'var(--conx-critical-icon)',
  '--p-color-badge-bg-fill-info': 'var(--conx-info-bg)',
  '--p-color-badge-text-info': 'var(--conx-info-text)',
  '--p-color-bg-surface-info': 'var(--conx-info-bg)',
  '--p-color-bg-fill-info-secondary': 'var(--conx-info-bg)',
  '--p-color-text-info': 'var(--conx-info-text)',
  '--p-color-text-info-secondary': 'var(--conx-info-text)',
  '--p-color-icon-info-accent': 'var(--conx-info-icon)',
  // Type: same Inter as our own components
  '--p-font-family-sans': 'var(--conx-font)',
  // Neutrals: the cool, crisp set from tokens.css, so Polaris fields, menus and badges match the cards
  '--p-color-bg': 'var(--conx-bg)',
  '--p-color-bg-surface': 'var(--conx-surface)',
  '--p-color-bg-surface-hover': 'var(--conx-surface-hover)',
  '--p-color-bg-surface-secondary': 'var(--conx-surface-secondary)',
  '--p-color-bg-surface-tertiary': 'var(--conx-surface-tertiary)',
  '--p-color-bg-fill': 'var(--conx-surface)',
  '--p-color-bg-fill-hover': 'var(--conx-surface-hover)',
  '--p-color-bg-fill-secondary': 'var(--conx-surface-tertiary)',
  '--p-color-bg-fill-tertiary': 'var(--conx-border-secondary)',
  '--p-color-text': 'var(--conx-text)',
  '--p-color-text-secondary': 'var(--conx-text-secondary)',
  '--p-color-text-disabled': 'var(--conx-text-disabled)',
  '--p-color-icon': 'var(--conx-icon)',
  '--p-color-icon-secondary': 'var(--conx-icon-secondary)',
  '--p-color-border': 'var(--conx-border)',
  '--p-color-border-secondary': 'var(--conx-border-secondary)',
  '--p-color-border-hover': 'var(--conx-border-hover)',
  '--p-color-badge-bg-fill': 'var(--conx-neutral-bg)',
  '--p-color-badge-text': 'var(--conx-neutral-text)',
};

/**
 * Variables set on one kind of element only. Custom properties inherit into the shadow DOM, so
 * setting the text colour on the host recolours that button's label and icon and nothing else.
 * Pressed press buttons carry data-pressed, because Polaris doesn't reflect pressed to an attribute.
 */
const SCOPED: Record<string, Record<string, string>> = {
  "s-button:not([variant]), s-button[variant='secondary'], s-button[variant='auto']": {
    '--p-color-text': 'var(--conx-secondary-text)',
    '--p-color-icon': 'var(--conx-secondary-text)',
    '--p-color-icon-secondary': 'var(--conx-secondary-text)',
    '--p-color-bg-fill-hover': 'var(--conx-secondary-hover)',
  },
  's-press-button[data-pressed]': {
    '--p-color-text': 'var(--conx-selected-text)',
    '--p-color-icon': 'var(--conx-selected-text)',
    '--p-color-icon-secondary': 'var(--conx-selected-text)',
  },
};

/** Find the build suffix by reading a live s-button's shadow stylesheet. */
async function readSuffix(): Promise<string | null> {
  await customElements.whenDefined('s-button');
  const probe = document.createElement('s-button');
  probe.setAttribute('aria-hidden', 'true');
  probe.style.position = 'absolute';
  probe.style.visibility = 'hidden';
  document.body.append(probe);
  // Let the element upgrade and attach its styles
  await new Promise((r) => requestAnimationFrame(() => r(null)));
  const sheets = probe.shadowRoot?.adoptedStyleSheets ?? [];
  let suffix: string | null = null;
  for (const sheet of sheets) {
    for (const rule of Array.from(sheet.cssRules)) {
      const m = rule.cssText.match(/--p-color-button-primary-bg-([a-z0-9]+)\b/);
      if (m) {
        suffix = m[1];
        break;
      }
    }
    if (suffix) break;
  }
  probe.remove();
  return suffix;
}

export async function applyPolarisBridge(timeoutMs = 4000): Promise<BridgeStatus> {
  const timeout = new Promise<null>((r) => setTimeout(() => r(null), timeoutMs));
  let suffix: string | null = null;
  try {
    suffix = await Promise.race([readSuffix(), timeout]);
  } catch {
    suffix = null;
  }

  if (!suffix) {
    status = {
      ok: false,
      reason: customElements.get('s-button')
        ? 'Polaris loaded, but its variable names have changed. Buttons show stock Polaris colours.'
        : 'Polaris web components did not load. Check the polaris.js script tag.',
    };
    console.warn('[conx] Polaris bridge:', status.reason);
    return status;
  }

  const decls = Object.entries(MAP)
    .map(([name, value]) => `  ${name}-${suffix}: ${value};`)
    .join('\n');
  const style = document.createElement('style');
  style.id = 'conx-polaris-bridge';
  const scoped = Object.entries(SCOPED)
    .map(([sel, vars]) => `${sel} {\n${Object.entries(vars).map(([n, v]) => `  ${n}-${suffix}: ${v};`).join('\n')}\n}`)
    .join('\n');
  style.textContent = `:root {\n${decls}\n}\n${scoped}`;
  document.getElementById('conx-polaris-bridge')?.remove();
  document.head.append(style);

  status = { ok: true, suffix, mapped: Object.keys(MAP).length };
  return status;
}
