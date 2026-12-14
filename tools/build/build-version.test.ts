import { describe, expect, it } from 'vitest';
import { formatBuildVersion } from './build-version';

describe('formatBuildVersion', () => {
  const buildDate = new Date('2026-12-14T23:30:00Z');

  it('joins the short hash and the build date', () => {
    expect(formatBuildVersion('6e38985\n', buildDate)).toBe('6e38985 2026-12-14');
  });

  it('falls back to dev when git does not answer', () => {
    expect(formatBuildVersion(null, buildDate)).toBe('dev 2026-12-14');
    expect(formatBuildVersion('  \n', buildDate)).toBe('dev 2026-12-14');
  });
});
