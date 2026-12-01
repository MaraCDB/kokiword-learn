import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ALL_CLIP_IDS, clipUrl } from './clips';

describe('audio files', () => {
  it.each(ALL_CLIP_IDS)('has a file for %s', (id) => {
    expect(existsSync(join(import.meta.dirname, '../../public', clipUrl(id, '/')))).toBe(true);
  });
});
