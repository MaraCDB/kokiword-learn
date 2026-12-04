import { describe, expect, it } from 'vitest';
import { ALL_CLIP_IDS, clipUrl } from './clips';

describe('clips', () => {
  it('lists 42 clips without duplicates', () => {
    expect(ALL_CLIP_IDS).toHaveLength(42);
    expect(new Set(ALL_CLIP_IDS).size).toBe(42);
  });

  it('includes the pop and builds its url', () => {
    expect(ALL_CLIP_IDS).toContain('pop');
    expect(clipUrl('pop', '/')).toBe('/audio/pop.mp3');
  });

  it('builds the clip url from the base path', () => {
    expect(clipUrl('name/fr/cat', '/kokiword-learn/')).toBe('/kokiword-learn/audio/name/fr/cat.mp3');
  });
});
