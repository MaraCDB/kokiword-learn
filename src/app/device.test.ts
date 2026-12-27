import { describe, expect, it, vi } from 'vitest';
import { hasTouchAsMainPointer, requestLandscape } from './device';

function createDocument(requestFullscreen?: () => Promise<void>): Document {
  return { documentElement: { requestFullscreen } } as unknown as Document;
}

function createScreen(lock?: (orientation: string) => Promise<void>): Screen {
  return { orientation: lock ? { lock } : undefined } as unknown as Screen;
}

describe('hasTouchAsMainPointer', () => {
  it.each([true, false])('follows the coarse pointer media query: %s', (matches) => {
    const matchMedia = vi.fn(() => ({ matches }) as MediaQueryList);
    expect(hasTouchAsMainPointer({ matchMedia })).toBe(matches);
    expect(matchMedia).toHaveBeenCalledWith('(pointer: coarse)');
  });
});

describe('requestLandscape', () => {
  it('resolves when the APIs are missing', async () => {
    await expect(requestLandscape(createDocument(), createScreen())).resolves.toBeUndefined();
  });

  it('requests fullscreen and locks landscape', async () => {
    const requestFullscreen = vi.fn(() => Promise.resolve());
    const lock = vi.fn(() => Promise.resolve());
    await requestLandscape(createDocument(requestFullscreen), createScreen(lock));
    expect(requestFullscreen).toHaveBeenCalledTimes(1);
    expect(lock).toHaveBeenCalledWith('landscape');
  });

  it('still tries the lock when fullscreen is rejected', async () => {
    const lock = vi.fn(() => Promise.resolve());
    await expect(
      requestLandscape(createDocument(() => Promise.reject(new Error('denied'))), createScreen(lock)),
    ).resolves.toBeUndefined();
    expect(lock).toHaveBeenCalledWith('landscape');
  });

  it('resolves when the lock is rejected', async () => {
    const lock = vi.fn(() => Promise.reject(new Error('denied')));
    await expect(requestLandscape(createDocument(), createScreen(lock))).resolves.toBeUndefined();
  });

  it('requests fullscreen synchronously, before any await', () => {
    const requestFullscreen = vi.fn(() => Promise.resolve());
    void requestLandscape(createDocument(requestFullscreen), createScreen());
    expect(requestFullscreen).toHaveBeenCalledTimes(1);
  });

  it('resolves when fullscreen throws synchronously', async () => {
    const requestFullscreen = vi.fn(() => {
      throw new Error('boom');
    });
    await expect(requestLandscape(createDocument(requestFullscreen), createScreen())).resolves.toBeUndefined();
  });
});
