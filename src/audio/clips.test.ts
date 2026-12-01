import { describe, expect, it } from 'vitest';
import { ALL_CLIP_IDS, clipUrl } from './clips';

describe('clips', () => {
  it('lists 41 clips without duplicates', () => {
    expect(ALL_CLIP_IDS).toHaveLength(41);
    expect(new Set(ALL_CLIP_IDS).size).toBe(41);
  });

  it('builds the clip url from the base path', () => {
    expect(clipUrl('name/fr/cat', '/kokiword-learn/')).toBe('/kokiword-learn/audio/name/fr/cat.mp3');
  });
});
