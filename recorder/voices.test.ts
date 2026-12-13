import { describe, expect, it } from 'vitest';
import { QUIZ_PHRASES, QUIZ_PHRASE_IDS } from '../src/content/quiz-phrases';
import { buildScript, pickGoogleVoice, recordingFileName } from './voices';

function voice(name: string, lang: string): SpeechSynthesisVoice {
  return { name, lang } as SpeechSynthesisVoice;
}

describe('pickGoogleVoice', () => {
  it('picks the Google voice with the matching language', () => {
    const google = voice('Google Deutsch', 'de-DE');
    const voices = [voice('Microsoft Katja', 'de-DE'), voice('Google Français', 'fr-FR'), google];
    expect(pickGoogleVoice(voices, 'de-DE')).toBe(google);
  });

  it('discards Google US English when British English is requested', () => {
    const british = voice('Google UK English Female', 'en-GB');
    const voices = [voice('Google US English', 'en-US'), british];
    expect(pickGoogleVoice(voices, 'en-GB')).toBe(british);
    expect(pickGoogleVoice([voice('Google US English', 'en-US')], 'en-GB')).toBeNull();
  });

  it('returns null without a Google voice', () => {
    expect(pickGoogleVoice([voice('Microsoft Elsa', 'it-IT')], 'it-IT')).toBeNull();
    expect(pickGoogleVoice([], 'it-IT')).toBeNull();
  });
});

describe('buildScript', () => {
  it('lists the welcome and then the five names in animal order', () => {
    expect(buildScript('ja')).toEqual(['ようこそ!', 'ねこ', 'いぬ', 'うし', 'うま', 'とり']);
  });

  it('lists the ten number names in order for the numbers set', () => {
    expect(buildScript('ja', 'numbers')).toEqual([
      'いち',
      'に',
      'さん',
      'よん',
      'ご',
      'ろく',
      'なな',
      'はち',
      'きゅう',
      'じゅう',
    ]);
    expect(buildScript('de', 'numbers')[4]).toBe('fünf');
  });

  it('lists the language name and then the five forest animals for the forest set', () => {
    expect(buildScript('ja', 'forest')).toEqual(['にほんご', 'ふくろう', 'おおかみ', 'かえる', 'こおろぎ', 'へび']);
    expect(buildScript('it', 'forest')).toEqual(['italiano', 'gufo', 'lupo', 'rana', 'grillo', 'serpente']);
  });

  it('lists only the five sea animal names for the sea set', () => {
    expect(buildScript('it', 'sea')).toEqual(['pesce', 'delfino', 'balena', 'granchio', 'stella marina']);
  });
});

describe('buildScript for the quiz set', () => {
  it('lists the three final phrases in order', () => {
    expect(buildScript('fr', 'quiz')).toEqual(QUIZ_PHRASE_IDS.map((id) => QUIZ_PHRASES[id].fr));
  });
});

describe('recordingFileName', () => {
  it('keeps the existing names and adds the set to the new ones', () => {
    expect(recordingFileName('animals', 'fr')).toBe('voices-fr.webm');
    expect(recordingFileName('numbers', 'fr')).toBe('voices-numbers-fr.webm');
    expect(recordingFileName('forest', 'fr')).toBe('voices-forest-fr.webm');
    expect(recordingFileName('sea', 'fr')).toBe('voices-sea-fr.webm');
    expect(recordingFileName('quiz', 'de')).toBe('voices-quiz-de.webm');
  });
});
