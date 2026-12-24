/** Where Exit settings goes back to: the page a settings link was used on, and how far down it was. */
export const RETURN = 'conx.settings.return';

/** For a button that goes to a setting: remember this page and scroll position first, as SettingsLink does. */
export function rememberSettingsReturn(path: string) {
  sessionStorage.setItem(RETURN, JSON.stringify({ path, y: window.scrollY }));
}
