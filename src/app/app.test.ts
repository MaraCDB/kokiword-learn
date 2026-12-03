import { describe, expect, it, vi } from 'vitest';
import type { AudioPlayer } from '../audio/player';
import { ANIMAL_IDS, ANIMAL_NAMES } from '../content/animals';
import { SOUND_CREDITS } from '../content/credits';
import { mountApp } from './app';

function createAudio(): AudioPlayer {
  return {
    unlock: vi.fn(),
    preload: vi.fn(() => Promise.resolve()),
    play: vi.fn(() => Promise.resolve('ended' as const)),
    stop: vi.fn(),
  };
}

describe('mountApp', () => {
  it('marks the root and builds flags, icons, suitcase and credits', () => {
    const root = document.createElement('div');
    mountApp(root, createAudio());
    expect(root.classList.contains('kw-app')).toBe(true);
    expect(root.querySelectorAll('.kw-flag')).toHaveLength(6);
    expect(root.querySelectorAll('.kw-icon')).toHaveLength(5);
    expect(root.querySelector('.kw-closed')).not.toBeNull();
    expect(root.querySelector('.kw-rotate-text')?.textContent).toBe('Gira il telefono');
    const credits = root.querySelector('.kw-credits')?.textContent ?? '';
    expect(credits).toContain('Crediti');
    expect(credits).toContain('Voci: Google (Chrome)');
    expect(root.querySelector('.kw-credits-note')?.textContent).toBe(
      "Suoni modificati: tagliati, normalizzati e convertiti in MP3. Le versioni modificate sono distribuite con la stessa licenza dell'originale.",
    );
    expect(credits).not.toContain('provvisorio');
    for (const animal of ANIMAL_IDS) {
      const { title, author, license, licenseUrl, url } = SOUND_CREDITS[animal];
      expect(credits).toContain(`${ANIMAL_NAMES[animal].it}: ${title}, ${author}, ${license} (${licenseUrl}), ${url}`);
    }
  });

  it('unlocks the audio synchronously on the first tap on the suitcase', () => {
    const root = document.createElement('div');
    const audio = createAudio();
    mountApp(root, audio);
    root.querySelector<HTMLElement>('.kw-closed')?.click();
    expect(audio.unlock).toHaveBeenCalledTimes(1);
  });

  it('selects Italian at start and moves the selection on a flag tap', () => {
    const root = document.createElement('div');
    const audio = createAudio();
    mountApp(root, audio);
    const flags = root.querySelectorAll<HTMLElement>('.kw-flag');
    expect(root.querySelector('.kw-flag-selected')).toBe(flags[0]);
    flags[4].click();
    expect(root.querySelector('.kw-flag-selected')).toBe(flags[4]);
    expect(audio.play).toHaveBeenCalledWith(['welcome/de']);
  });
});
