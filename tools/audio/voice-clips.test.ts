import { describe, expect, it } from 'vitest';
import { buildScript, VOICE_SETS } from '../../recorder/voices';
import { LANGUAGE_CODES } from '../../src/content/languages';
import { isVoiceSet, voiceClipIds } from './voice-clips';

describe('voiceClipIds', () => {
  it('lists the language name then the forest animals for the forest set', () => {
    expect(voiceClipIds('forest', 'ja')).toEqual([
      'language/ja',
      'name/ja/owl',
      'name/ja/wolf',
      'name/ja/frog',
      'name/ja/cricket',
      'name/ja/snake',
    ]);
  });

  it('lists the five sea animals for the sea set', () => {
    expect(voiceClipIds('sea', 'ja')).toEqual(['name/ja/fish', 'name/ja/dolphin', 'name/ja/whale', 'name/ja/crab', 'name/ja/starfish']);
  });

  it('keeps the welcome then the park animals for the animals set', () => {
    expect(voiceClipIds('animals', 'it')).toEqual([
      'welcome/it',
      'name/it/cat',
      'name/it/dog',
      'name/it/cow',
      'name/it/horse',
      'name/it/bird',
    ]);
  });

  it('lists the ten numbers for the numbers set', () => {
    const clipIds = voiceClipIds('numbers', 'de');
    expect(clipIds).toHaveLength(10);
    expect(clipIds[0]).toBe('name/de/n1');
    expect(clipIds[9]).toBe('name/de/n10');
  });

  it('lists the three quiz phrases in order', () => {
    expect(voiceClipIds('quiz', 'es')).toEqual(['quiz/es/all', 'quiz/es/most', 'quiz/es/well']);
  });

  it('has one clip per recorded phrase for every set and language', () => {
    for (const set of VOICE_SETS) {
      for (const language of LANGUAGE_CODES) {
        expect(voiceClipIds(set, language)).toHaveLength(buildScript(language, set).length);
      }
    }
  });
});

describe('isVoiceSet', () => {
  it('accepts the known sets only', () => {
    expect(isVoiceSet('forest')).toBe(true);
    expect(isVoiceSet('sea')).toBe(true);
    expect(isVoiceSet('quiz')).toBe(true);
    expect(isVoiceSet('ocean')).toBe(false);
  });
});
