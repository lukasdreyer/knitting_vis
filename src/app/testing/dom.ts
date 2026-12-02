// Test support: find controls the way a user does, by their visible label, and operate them.

import { createContext } from '../components/context';
import type { Context } from '../components/context';
import { DEFAULT_STATE } from '../state';
import type { AppState } from '../state';
import { createStore } from '../store';

export function setup(state: Partial<AppState> = {}): Context & { container: HTMLElement } {
  document.body.replaceChildren();
  const container = document.createElement('div');
  document.body.append(container);
  const store = createStore<AppState>({ ...DEFAULT_STATE, ...state });
  return { ...createContext(store), container };
}

const text = (element: Element): string => (element.textContent ?? '').trim();

function visible(element: Element): boolean {
  for (let node: Element | null = element; node; node = node.parentElement) {
    if (node.hasAttribute('hidden')) return false;
  }
  return true;
}

/** The select or slider whose label starts with `label`. */
export function control<T extends HTMLInputElement | HTMLSelectElement>(
  root: ParentNode,
  label: string,
): T {
  for (const candidate of root.querySelectorAll('label[for]')) {
    if (!text(candidate).startsWith(label) || !visible(candidate)) continue;
    const found = document.getElementById(candidate.getAttribute('for') ?? '');
    if (found) return found as T;
  }
  throw new Error(`no control labelled "${label}"`);
}

/** The checkbox or radio button inside a label with exactly this text. */
export function option(root: ParentNode, label: string, within = ''): HTMLInputElement {
  for (const candidate of root.querySelectorAll('label')) {
    if (text(candidate) !== label || !visible(candidate)) continue;
    const group = candidate.closest('fieldset');
    if (within && !(group && text(group).startsWith(within))) continue;
    const input = candidate.querySelector('input');
    if (input) return input;
  }
  throw new Error(`no option "${label}"${within ? ` in "${within}"` : ''}`);
}

/** The button with this text or accessible name. */
export function button(root: ParentNode, name: string): HTMLButtonElement {
  for (const candidate of root.querySelectorAll('button')) {
    if ((candidate.getAttribute('aria-label') ?? text(candidate)) === name && visible(candidate)) {
      return candidate;
    }
  }
  throw new Error(`no button "${name}"`);
}

export function choose(select: HTMLSelectElement, value: string): void {
  select.value = value;
  select.dispatchEvent(new Event('change', { bubbles: true }));
}

export function slide(input: HTMLInputElement, value: number): void {
  input.value = String(value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

export function check(input: HTMLInputElement, checked = true): void {
  input.checked = checked;
  input.dispatchEvent(new Event('change', { bubbles: true }));
}

export function press(key: string, target: EventTarget = document.body): KeyboardEvent {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
  target.dispatchEvent(event);
  return event;
}

/** Texts of all elements matching the selector that are not hidden. */
export function texts(root: ParentNode, selector: string): string[] {
  return [...root.querySelectorAll(selector)].filter(visible).map(text);
}
