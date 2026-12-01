import { afterEach, describe, expect, it, vi } from 'vitest';

describe('main', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
    document.body.innerHTML = '';
  });

  it('boots nothing when the app root is missing', async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    await import('./main');
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('mounts the app and preloads every clip when the root exists', async () => {
    document.body.innerHTML = '<div id="app"></div>';
    const fetchSpy = vi.fn(() => Promise.resolve({ ok: false } as Response));
    vi.stubGlobal('fetch', fetchSpy);
    vi.stubGlobal(
      'AudioContext',
      class {
        decodeAudioData = vi.fn();
      },
    );
    await import('./main');
    expect(document.getElementById('app')?.classList.contains('kw-app')).toBe(true);
    const { ALL_CLIP_IDS } = await import('./audio/clips');
    expect(fetchSpy).toHaveBeenCalledTimes(ALL_CLIP_IDS.length);
  });
});
