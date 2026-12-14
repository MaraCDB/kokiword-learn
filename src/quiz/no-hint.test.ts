import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const QUIZ_DIRECTORY = import.meta.dirname;
const HINT_MARKERS = ['hint-memory', 'showHint', 'hideHint', 'markDone'];

function quizSourceFiles(): string[] {
  return readdirSync(QUIZ_DIRECTORY).filter((file) => file.endsWith('.ts') && !file.endsWith('.test.ts'));
}

describe('quiz without the hint finger', () => {
  it('keeps the hint finger out of the quiz', () => {
    const files = quizSourceFiles();
    expect(files).toEqual(expect.arrayContaining(['quiz-session.ts', 'quiz-view.ts']));

    const offenders = files.flatMap((file) => {
      const source = readFileSync(join(QUIZ_DIRECTORY, file), 'utf8');
      return HINT_MARKERS.filter((marker) => source.includes(marker)).map((marker) => `${file}: ${marker}`);
    });

    expect(offenders).toEqual([]);
  });
});
