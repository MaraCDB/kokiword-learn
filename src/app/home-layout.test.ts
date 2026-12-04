import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const css = readFileSync(join(import.meta.dirname, 'home.css'), 'utf8');

describe('home carousel layout', () => {
  it('sizes each slot against the home width, not the padded track content box', () => {
    const slotRule = css.match(/\.kw-slot\s*\{[^}]*\}/)?.[0] ?? '';
    expect(slotRule).toMatch(/flex:\s*0 0 38cqw/);
  });
});
