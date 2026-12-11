import { describe, expect, it } from 'vitest';
import { BOSCO_RULES, MARE_RULES, PARCO_RULES, TEATRO_RULES } from './rules';

describe('PARCO_RULES', () => {
  it('plays the animal sound on entry with the animal singing', () => {
    expect(PARCO_RULES.entryClips('cow')).toEqual(['sound/cow']);
    expect(PARCO_RULES.entrySinger).toBe(true);
  });

  it('plays the sound and then the name on tap', () => {
    expect(PARCO_RULES.tapClips('cow', 'de')).toEqual(['name/de/cow', 'sound/cow']);
  });

  it('throws on a character that is not an animal', () => {
    expect(() => PARCO_RULES.entryClips('n7')).toThrow('Not an animal: n7');
    expect(() => PARCO_RULES.tapClips('n7', 'it')).toThrow('Not an animal: n7');
  });

  it('has no limit on the scene', () => {
    expect(PARCO_RULES.maxOnStage).toBeNull();
  });
});

describe('BOSCO_RULES', () => {
  it('plays the animal sound on entry with the animal singing', () => {
    expect(BOSCO_RULES.entryClips('owl')).toEqual(['sound/owl']);
    expect(BOSCO_RULES.entrySinger).toBe(true);
  });

  it('plays the sound and then the name on tap', () => {
    expect(BOSCO_RULES.tapClips('snake', 'ja')).toEqual(['name/ja/snake', 'sound/snake']);
  });

  it('throws on a character that is not a forest animal', () => {
    expect(() => BOSCO_RULES.entryClips('cat')).toThrow('Not a forest animal: cat');
    expect(() => BOSCO_RULES.tapClips('cat', 'it')).toThrow('Not a forest animal: cat');
  });

  it('has no limit on the scene', () => {
    expect(BOSCO_RULES.maxOnStage).toBeNull();
  });
});

describe('MARE_RULES', () => {
  it('plays the animal sound on entry with the animal singing', () => {
    expect(MARE_RULES.entryClips('crab')).toEqual(['sound/crab']);
    expect(MARE_RULES.entrySinger).toBe(true);
  });

  it('plays the name and then the sound on tap', () => {
    expect(MARE_RULES.tapClips('whale', 'ja')).toEqual(['name/ja/whale', 'sound/whale']);
  });

  it('throws on a character that is not a sea animal', () => {
    expect(() => MARE_RULES.entryClips('owl')).toThrow('Not a sea animal: owl');
    expect(() => MARE_RULES.tapClips('owl', 'it')).toThrow('Not a sea animal: owl');
  });

  it('has no limit on the scene', () => {
    expect(MARE_RULES.maxOnStage).toBeNull();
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
