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

/** Tells phones and tablets from PCs: true when the main pointer is a finger, false with a mouse or trackpad. */
export function hasTouchAsMainPointer(view: Pick<Window, 'matchMedia'>): boolean {
  return view.matchMedia('(pointer: coarse)').matches;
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
