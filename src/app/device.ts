interface LockableOrientation {
  lock?: (orientation: string) => Promise<void>;
}

async function attempt(action: () => Promise<void> | undefined): Promise<void> {
  try {
    await action();
  } catch {
    return;
  }
}

/**
 * Asks the browser for fullscreen and a landscape lock. The fullscreen request starts
 * synchronously, so it stays inside the tap that called this. Every failure is ignored
 * and the promise always resolves.
 */
export async function requestLandscape(doc: Document, screenRef: Screen): Promise<void> {
  await attempt(() => doc.documentElement.requestFullscreen?.());
  await attempt(() => (screenRef.orientation as LockableOrientation | undefined)?.lock?.('landscape'));
}
