import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ClipId } from './clips';
import { createAudioPlayer } from './player';

const CAT_SOUND: ClipId = 'sound/cat';
const CAT_NAME: ClipId = 'name/it/cat';
const DOG_SOUND: ClipId = 'sound/dog';
const CLIP_GAP_MS = 150;

class FakeSource {
  buffer: { url: string } | null = null;
  onended: (() => void) | null = null;
  started = false;
  stopped = false;
  connect = vi.fn();
  start = vi.fn(() => {
    this.started = true;
  });
  stop = vi.fn(() => {
    this.stopped = true;
  });

  end(): void {
    this.onended?.();
  }
}

function createHarness(options: { rejectFetch?: string[]; rejectDecode?: string[]; throwOnFirstStart?: boolean } = {}) {
  const sources: FakeSource[] = [];
  const urlByBuffer = new Map<ArrayBuffer, string>();
  const resume = vi.fn(() => Promise.resolve());
  const createContext = vi.fn(
    () =>
      ({
        destination: {},
        resume,
        createBufferSource: () => {
          const source = new FakeSource();
          if (options.throwOnFirstStart && sources.length === 0) {
            source.start.mockImplementationOnce(() => {
              throw new Error('context closed');
            });
          }
          sources.push(source);
          return source;
        },
        decodeAudioData: (data: ArrayBuffer) => {
          const url = urlByBuffer.get(data) ?? '';
          return options.rejectDecode?.includes(url) ? Promise.reject(new Error('decode')) : Promise.resolve({ url });
        },
      }) as unknown as AudioContext,
  );
  const fetchClip = vi.fn((url: string) => {
    if (options.rejectFetch?.includes(url)) return Promise.reject(new Error('missing'));
    const data = new ArrayBuffer(1);
    urlByBuffer.set(data, url);
    return Promise.resolve(data);
  });
  const player = createAudioPlayer({ base: '/', createContext, fetchClip });
  const startedUrls = () => sources.filter((source) => source.started).map((source) => source.buffer?.url);
  const flush = () => vi.advanceTimersByTimeAsync(0);
  return { player, sources, resume, createContext, fetchClip, startedUrls, flush };
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('createAudioPlayer', () => {
  it('plays the clips in order and ends', async () => {
    const { player, sources, startedUrls, flush } = createHarness();
    const result = vi.fn();
    void player.play([CAT_SOUND, CAT_NAME]).then(result);
    await flush();
    expect(startedUrls()).toEqual(['/audio/sound/cat.mp3']);
    sources[0].end();
    await vi.advanceTimersByTimeAsync(CLIP_GAP_MS);
    expect(startedUrls()).toEqual(['/audio/sound/cat.mp3', '/audio/name/it/cat.mp3']);
    expect(result).not.toHaveBeenCalled();
    sources[1].end();
    await flush();
    expect(result).toHaveBeenCalledWith('ended');
  });

  it('waits 150 ms between clips', async () => {
    const { player, sources, startedUrls, flush } = createHarness();
    void player.play([CAT_SOUND, CAT_NAME]);
    await flush();
    sources[0].end();
    await vi.advanceTimersByTimeAsync(CLIP_GAP_MS - 1);
    expect(startedUrls()).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(startedUrls()).toHaveLength(2);
  });

  it('interrupts the running sequence and stops its source when a second play starts', async () => {
    const { player, sources, flush } = createHarness();
    const first = player.play([CAT_SOUND, CAT_NAME]);
    await flush();
    const second = player.play([DOG_SOUND]);
    await flush();
    await expect(first).resolves.toBe('interrupted');
    expect(sources[0].stopped).toBe(true);
    expect(sources[1].started).toBe(true);
    sources[1].end();
    await expect(second).resolves.toBe('ended');
    await vi.advanceTimersByTimeAsync(1000);
    expect(sources).toHaveLength(2);
  });

  it('never starts a clip of an old sequence interrupted during a pending fetch', async () => {
    const { player, fetchClip, startedUrls, flush } = createHarness();
    let releaseFetch: (data: ArrayBuffer) => void = () => {};
    fetchClip.mockImplementationOnce(() => new Promise<ArrayBuffer>((resolve) => (releaseFetch = resolve)));
    const first = player.play([CAT_SOUND, CAT_NAME]);
    await flush();
    void player.play([DOG_SOUND]);
    await flush();
    await expect(first).resolves.toBe('interrupted');
    releaseFetch(new ArrayBuffer(1));
    await vi.advanceTimersByTimeAsync(1000);
    expect(startedUrls()).toEqual(['/audio/sound/dog.mp3']);
  });

  it('interrupts during the gap between clips', async () => {
    const { player, sources, startedUrls, flush } = createHarness();
    const first = player.play([CAT_SOUND, CAT_NAME]);
    await flush();
    sources[0].end();
    await vi.advanceTimersByTimeAsync(CLIP_GAP_MS / 2);
    player.stop();
    await expect(first).resolves.toBe('interrupted');
    await vi.advanceTimersByTimeAsync(1000);
    expect(startedUrls()).toEqual(['/audio/sound/cat.mp3']);
  });

  it('stop interrupts the playing clip', async () => {
    const { player, sources, flush } = createHarness();
    const playing = player.play([CAT_SOUND]);
    await flush();
    player.stop();
    await expect(playing).resolves.toBe('interrupted');
    expect(sources[0].stopped).toBe(true);
  });

  it('stop with nothing playing does nothing', () => {
    const { player } = createHarness();
    expect(() => player.stop()).not.toThrow();
  });

  it('skips a clip whose fetch is rejected, in silence', async () => {
    const consoleError = vi.spyOn(console, 'error');
    const { player, sources, startedUrls, flush } = createHarness({ rejectFetch: ['/audio/sound/cat.mp3'] });
    const playing = player.play([CAT_SOUND, CAT_NAME]);
    await flush();
    expect(startedUrls()).toEqual(['/audio/name/it/cat.mp3']);
    sources[0].end();
    await expect(playing).resolves.toBe('ended');
    expect(consoleError).not.toHaveBeenCalled();
  });

  it('skips a clip whose start throws and still plays the next one', async () => {
    const consoleError = vi.spyOn(console, 'error');
    const { player, sources, startedUrls, flush } = createHarness({ throwOnFirstStart: true });
    const playing = player.play([CAT_SOUND, CAT_NAME]);
    await flush();
    expect(startedUrls()).toEqual(['/audio/name/it/cat.mp3']);
    sources[1].end();
    await expect(playing).resolves.toBe('ended');
    expect(consoleError).not.toHaveBeenCalled();
  });

  it('skips a clip that cannot be decoded', async () => {
    const { player, sources, startedUrls, flush } = createHarness({ rejectDecode: ['/audio/sound/cat.mp3'] });
    const playing = player.play([CAT_SOUND, CAT_NAME]);
    await flush();
    expect(startedUrls()).toEqual(['/audio/name/it/cat.mp3']);
    sources[0].end();
    await expect(playing).resolves.toBe('ended');
  });

  it('ends at once when every clip is missing', async () => {
    const { player, flush } = createHarness({ rejectFetch: ['/audio/sound/cat.mp3'] });
    const playing = player.play([CAT_SOUND]);
    await flush();
    await expect(playing).resolves.toBe('ended');
  });

  it('creates one context and resumes it synchronously on every unlock', () => {
    const { player, createContext, resume } = createHarness();
    player.unlock();
    expect(resume).toHaveBeenCalledTimes(1);
    player.unlock();
    expect(resume).toHaveBeenCalledTimes(2);
    expect(createContext).toHaveBeenCalledTimes(1);
  });

  describe('audio session', () => {
    afterEach(() => {
      Reflect.deleteProperty(navigator, 'audioSession');
    });

    it('switches the audio session to playback before resuming, so the silent switch does not mute it', () => {
      const audioSession = { type: 'auto' };
      Object.defineProperty(navigator, 'audioSession', { value: audioSession, configurable: true });
      const { player, resume } = createHarness();
      resume.mockImplementation(() => {
        expect(audioSession.type).toBe('playback');
        return Promise.resolve();
      });
      player.unlock();
      expect(audioSession.type).toBe('playback');
      expect(resume).toHaveBeenCalledTimes(1);
    });

    it('unlocks normally when the audio session API is missing', () => {
      expect('audioSession' in navigator).toBe(false);
      const { player, resume } = createHarness();
      expect(() => player.unlock()).not.toThrow();
      expect(resume).toHaveBeenCalledTimes(1);
    });
  });

  it('does not throw when resume rejects', async () => {
    const { player, resume, flush } = createHarness();
    resume.mockReturnValueOnce(Promise.reject(new Error('blocked')));
    expect(() => player.unlock()).not.toThrow();
    await flush();
  });

  it('dedupes preload fetches and reuses the decoded buffers for play', async () => {
    const { player, fetchClip, startedUrls, flush } = createHarness();
    await Promise.all([player.preload([CAT_SOUND, CAT_NAME]), player.preload([CAT_SOUND])]);
    expect(fetchClip).toHaveBeenCalledTimes(2);
    void player.play([CAT_SOUND]);
    await flush();
    expect(fetchClip).toHaveBeenCalledTimes(2);
    expect(startedUrls()).toEqual(['/audio/sound/cat.mp3']);
  });

  it('creates the context on preload', async () => {
    const { player, createContext } = createHarness();
    await player.preload([CAT_SOUND]);
    expect(createContext).toHaveBeenCalledTimes(1);
  });

  it('retries a clip that failed earlier', async () => {
    const { player, fetchClip, flush } = createHarness();
    fetchClip.mockImplementationOnce(() => Promise.reject(new Error('offline')));
    void player.play([CAT_SOUND]);
    await flush();
    void player.play([CAT_SOUND]);
    await flush();
    expect(fetchClip).toHaveBeenCalledTimes(2);
  });
});

describe('default fetchClip', () => {
  function createDefaultPlayer() {
    const source = new FakeSource();
    const context = {
      destination: {},
      resume: vi.fn(() => Promise.resolve()),
      createBufferSource: () => source,
      decodeAudioData: () => Promise.resolve({ url: 'decoded' }),
    } as unknown as AudioContext;
    return { source, player: createAudioPlayer({ base: '/kokiword-learn/', createContext: () => context }) };
  }

  it('fetches the clip url under the base and plays it', async () => {
    const fetchMock = vi.fn(() => Promise.resolve({ ok: true, arrayBuffer: () => Promise.resolve(new ArrayBuffer(1)) }));
    vi.stubGlobal('fetch', fetchMock);
    const { source, player } = createDefaultPlayer();
    void player.play([CAT_SOUND]);
    await vi.advanceTimersByTimeAsync(0);
    expect(fetchMock).toHaveBeenCalledWith('/kokiword-learn/audio/sound/cat.mp3');
    expect(source.started).toBe(true);
  });

  it('treats a non-OK response as a missing clip', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve({ ok: false, status: 404 })));
    const { source, player } = createDefaultPlayer();
    const playing = player.play([CAT_SOUND]);
    await vi.advanceTimersByTimeAsync(0);
    await expect(playing).resolves.toBe('ended');
    expect(source.started).toBe(false);
  });
});
