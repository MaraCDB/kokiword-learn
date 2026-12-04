import { describe, expect, it } from 'vitest';
import { PARCO_RULES, TEATRO_RULES } from './rules';

describe('PARCO_RULES', () => {
  it('plays the animal sound on entry with the animal singing', () => {
    expect(PARCO_RULES.entryClips('cow')).toEqual(['sound/cow']);
    expect(PARCO_RULES.entrySinger).toBe(true);
  });

  it('plays the sound and then the name on tap', () => {
    expect(PARCO_RULES.tapClips('cow', 'de')).toEqual(['sound/cow', 'name/de/cow']);
  });

  it('throws on a character that is not an animal', () => {
    expect(() => PARCO_RULES.entryClips('n7')).toThrow('Not an animal: n7');
    expect(() => PARCO_RULES.tapClips('n7', 'it')).toThrow('Not an animal: n7');
  });

  it('has no limit on the scene', () => {
    expect(PARCO_RULES.maxOnStage).toBeNull();
  });
});

describe('TEATRO_RULES', () => {
  it('plays the clack on entry with nobody singing', () => {
    expect(TEATRO_RULES.entryClips('n7')).toEqual(['clack']);
    expect(TEATRO_RULES.entrySinger).toBe(false);
  });

  it('says only the name on tap', () => {
    expect(TEATRO_RULES.tapClips('n7', 'ja')).toEqual(['name/ja/n7']);
  });

  it('allows five numbers on the stage', () => {
    expect(TEATRO_RULES.maxOnStage).toBe(5);
  });
});
