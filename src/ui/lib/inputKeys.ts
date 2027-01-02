import { inputAction, type Bindings } from '../../core/keymap';

const TEXT_TYPES = new Set(['text', 'search', 'url', 'email', 'tel', 'password', 'number', '']);

/** Empty a field as if the text had been selected and deleted, so the browser's own undo still brings it back. */
export function clearField(el: HTMLInputElement | HTMLTextAreaElement) {
  el.focus();
  el.select();
  if (!document.execCommand('delete') && el.value) {
    el.value = '';
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }
}

/**
 * The `clearLine` key (C-u by default) inside a single-line text field: clears it and returns true. Ignores events
 * something already handled, other elements, and multi-line text areas (`data-multiline`, e.g. the JSON boxes).
 */
export function clearLineKey(bindings: Bindings, e: KeyboardEvent): boolean {
  if (e.defaultPrevented || inputAction(bindings, e) !== 'clearLine') return false;
  const t = e.target;
  if (t instanceof HTMLTextAreaElement ? t.hasAttribute('data-multiline') : !(t instanceof HTMLInputElement && TEXT_TYPES.has(t.type))) return false;
  e.preventDefault();
  clearField(t as HTMLInputElement | HTMLTextAreaElement);
  return true;
}
