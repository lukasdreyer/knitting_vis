// @vitest-environment happy-dom
import { expect, it } from 'vitest';

// Proves the opt-in DOM environment works. Delete once real DOM tests exist.
it('runs a DOM test with happy-dom', () => {
  const el = document.createElement('p');
  el.textContent = 'loop';
  document.body.append(el);
  expect(document.querySelector('p')?.textContent).toBe('loop');
});
