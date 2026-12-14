import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

function cssRule(file: string, selector: string): string {
  const css = readFileSync(join(import.meta.dirname, file), 'utf8');
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return css.match(new RegExp(`${escaped}\\s*\\{[^}]*\\}`))?.[0] ?? '';
}

describe('game text case', () => {
  it('shows the name labels in uppercase', () => {
    expect(cssRule('../scene/scene.css', '.kw-name-label')).toMatch(/text-transform:\s*uppercase/);
  });

  it('shows the home welcomes in uppercase', () => {
    expect(cssRule('home.css', '.kw-welcome')).toMatch(/text-transform:\s*uppercase/);
  });

  it('shows the rotate notice in uppercase', () => {
    expect(cssRule('app.css', '.kw-rotate-text')).toMatch(/text-transform:\s*uppercase/);
  });

  it('shows the quiz words in uppercase', () => {
    expect(cssRule('../quiz/quiz.css', '.kw-quiz-word')).toMatch(/text-transform:\s*uppercase/);
  });
});
