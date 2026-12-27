import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const css = readFileSync(join(import.meta.dirname, 'desktop-frame.css'), 'utf8');
const appSource = readFileSync(join(import.meta.dirname, 'app.ts'), 'utf8');

describe('desktop frame', () => {
  it('keeps every rule inside the mouse-only media query, so touch devices are untouched', () => {
    expect(css.match(/@media[^{]*/g)).toEqual(['@media (hover: hover) and (pointer: fine) ']);
    expect(css.trimStart().startsWith('@media')).toBe(true);
    expect(css.match(/^\S.*$/gm)).toEqual(['@media (hover: hover) and (pointer: fine) {', '}']);
  });

  it('frames the home, the scenes and the quiz with the same limited width', () => {
    const frameRule = css.match(/\.kw-home,\s*\.kw-frame,\s*\.kw-quiz-frame\s*\{[^}]*\}/)?.[0] ?? '';
    expect(frameRule).toContain('width: min(88vw, 88dvh * 16 / 9, 1400px)');
    expect(frameRule).toMatch(/overflow:\s*hidden/);
  });

  it('is imported after every other module, so its rules win over the base styles', () => {
    const imports = appSource.match(/^import .*$/gm) ?? [];
    expect(imports.at(-1)).toBe("import './desktop-frame.css';");
  });
});
