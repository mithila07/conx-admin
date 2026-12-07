/**
 * Closes a Polaris <s-popover> from code, using its public command API
 * (`command="--hide"` on an invoker that points at the popover).
 */
export function hidePopover(id: string) {
  const invoker = document.createElement('button');
  invoker.setAttribute('commandfor', id);
  invoker.setAttribute('command', '--hide');
  invoker.style.display = 'none';
  document.body.append(invoker);
  invoker.click();
  invoker.remove();
}
