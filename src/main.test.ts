import { describe, expect, it } from 'vitest';
import { mountApp } from './main';

describe('main', () => {
  it('mounts the app root', () => {
    const root = document.createElement('div');
    mountApp(root);
    expect(root.classList.contains('kw-app')).toBe(true);
  });
});
