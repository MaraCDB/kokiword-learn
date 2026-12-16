import { describe, expect, it } from 'vitest';
import { ALL_CLIP_IDS, clipUrl } from './clips';

describe('clips', () => {
  it('lists 198 clips without duplicates', () => {
    expect(ALL_CLIP_IDS).toHaveLength(198);
    expect(new Set(ALL_CLIP_IDS).size).toBe(198);
  });

  it('includes the cheer and builds its url', () => {
    expect(ALL_CLIP_IDS).toContain('cheer');
    expect(clipUrl('cheer', '/')).toBe('/audio/cheer.mp3');
  });

  it('includes the quiz phrases', () => {
    expect(ALL_CLIP_IDS).toContain('quiz/it/all');
    expect(ALL_CLIP_IDS).toContain('quiz/ja/well');
  });

  it('includes the sea clips', () => {
    expect(ALL_CLIP_IDS).toContain('sound/whale');
    expect(ALL_CLIP_IDS).toContain('name/fr/starfish');
  });

  it('includes the language names and the forest clips', () => {
    expect(ALL_CLIP_IDS).toContain('language/ja');
    expect(ALL_CLIP_IDS).toContain('sound/snake');
    expect(ALL_CLIP_IDS).toContain('name/fr/cricket');
  });

  it('includes the clack and the number names', () => {
    expect(ALL_CLIP_IDS).toContain('clack');
    expect(ALL_CLIP_IDS).toContain('name/ja/n10');
  });

  it('includes the pop and builds its url', () => {
    expect(ALL_CLIP_IDS).toContain('pop');
    expect(clipUrl('pop', '/')).toBe('/audio/pop.mp3');
  });

  it('builds the clip url from the base path', () => {
    expect(clipUrl('name/fr/cat', '/kokiword-learn/')).toBe('/kokiword-learn/audio/name/fr/cat.mp3');
  });
});
