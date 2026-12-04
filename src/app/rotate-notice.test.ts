import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const css = readFileSync(join(import.meta.dirname, 'app.css'), 'utf8');

describe('rotate notice', () => {
  it('shows only on touch devices held in portrait', () => {
    expect(css).toContain('@media (orientation: portrait) and (pointer: coarse)');
    expect(css).not.toMatch(/@media \(orientation: portrait\)\s*\{/);
  });
});
