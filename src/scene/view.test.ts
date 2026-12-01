import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AnimalId } from '../content/animals';
import parcoJson from './parco.json';
import type { SceneLayer, SceneManifest } from './manifest';
import { createSceneView } from './view';

const BOX = { left: 100, top: 200, width: 256, height: 256 };

const MANIFEST: SceneManifest = {
  canvas: 1024,
  windows: { lid: BOX, base: BOX },
  layers: [
    { id: 'fondale', order: 1, role: 'backdrop', file: 'scene/fondale.webp', box: BOX, depth: 0.2, maxShift: 24 },
    { id: 'cat', order: 2, role: 'animal', file: 'animals/cat.webp', box: BOX, depth: 0.5, maxShift: null, animal: 'cat' },
    { id: 'palma', order: 3, role: 'prop', file: 'scene/palma.webp', box: BOX, depth: 0.6, maxShift: null },
    { id: 'siepe', order: 4, role: 'front', file: 'scene/siepe.webp', box: BOX, depth: 1, maxShift: null },
  ],
};

const FROM_RECT = { left: -100, top: 50, width: 40, height: 40 } as DOMRect;

function layerIds(parent: Element): (string | undefined)[] {
  return [...parent.children].map((child) => (child as HTMLElement).dataset.layerId);
}

function animalElement(root: HTMLElement, animal: AnimalId): HTMLElement {
  const element = root.querySelector<HTMLElement>(`[data-layer-id="${animal}"]`);
  if (!element) {
    throw new Error(`missing animal ${animal}`);
  }
  return element;
}

describe('createSceneView', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('renders the layers in manifest order', () => {
    const { element } = createSceneView(MANIFEST, '/base/');
    expect(layerIds(element)).toEqual(['fondale', 'cat', 'palma', 'siepe']);
  });

  it('builds image urls from the asset base and masks the backdrop', () => {
    const { element } = createSceneView(MANIFEST, '/base/');
    const backdrop = element.firstElementChild as HTMLElement;
    expect(backdrop.style.getPropertyValue('--kw-mask')).toBe('url(/base/assets/scene/window-lid.png)');
    expect(backdrop.querySelector('img')?.getAttribute('src')).toBe('/base/assets/scene/fondale.webp');
    expect(animalElement(element, 'cat').querySelector('img')?.getAttribute('src')).toBe('/base/assets/animals/cat.webp');
  });

  it('keeps animals hidden until showAnimal', () => {
    const view = createSceneView(MANIFEST, '/');
    const cat = animalElement(view.element, 'cat');
    expect(cat.hidden).toBe(true);
    vi.stubGlobal('requestAnimationFrame', () => 1);
    void view.showAnimal('cat', FROM_RECT);
    expect(cat.hidden).toBe(false);
  });

  it('shows the singing pose only while singing', () => {
    const view = createSceneView(MANIFEST, '/base/');
    const pose = animalElement(view.element, 'cat').querySelector<HTMLImageElement>('.kw-singing-pose');
    expect(pose?.getAttribute('src')).toBe('/base/assets/animals/cat-sing.webp');
    expect(pose?.style.opacity).toBe('0');
    view.setSinging('cat', true);
    expect(pose?.style.opacity).toBe('1');
    view.setSinging('cat', false);
    expect(pose?.style.opacity).toBe('0');
  });

  it('reports taps only for visible animals', () => {
    const view = createSceneView(MANIFEST, '/');
    const handler = vi.fn();
    view.onAnimalTap(handler);
    const cat = animalElement(view.element, 'cat');
    cat.click();
    expect(handler).not.toHaveBeenCalled();
    cat.hidden = false;
    cat.click();
    expect(handler).toHaveBeenCalledExactlyOnceWith('cat');
  });

  describe('leap', () => {
    let frames: FrameRequestCallback[];

    function runFrame(timestamp: number): void {
      frames.shift()?.(timestamp);
    }

    beforeEach(() => {
      frames = [];
      vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => frames.push(callback));
    });

    it('resolves after 750 ms and lands on the manifest box', async () => {
      const view = createSceneView(MANIFEST, '/');
      const cat = animalElement(view.element, 'cat');
      let done = false;
      const leaping = view.showAnimal('cat', FROM_RECT).then(() => {
        done = true;
      });
      runFrame(1000);
      expect(cat.style.zIndex).toBe('10');
      runFrame(1375);
      await Promise.resolve();
      expect(done).toBe(false);
      runFrame(1750);
      await leaping;
      expect(done).toBe(true);
      expect(cat.style.left).toBe(`${(BOX.left / 1024) * 100}%`);
      expect(cat.style.zIndex).toBe('');
      expect(frames).toHaveLength(0);
    });

    it('does not leap twice for the same animal', async () => {
      const view = createSceneView(MANIFEST, '/');
      const first = view.showAnimal('cat', FROM_RECT);
      const second = view.showAnimal('cat', FROM_RECT);
      expect(frames).toHaveLength(1);
      runFrame(0);
      runFrame(750);
      await Promise.all([first, second]);
      await view.showAnimal('cat', FROM_RECT);
      expect(frames).toHaveLength(0);
    });
  });

  describe('props', () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    it('pops props one by one, 180 ms apart', async () => {
      const view = createSceneView(MANIFEST, '/');
      const prop = view.element.querySelector('.kw-prop');
      expect(prop?.classList.contains('kw-prop-up')).toBe(false);
      const revealed = view.revealProps();
      await vi.advanceTimersByTimeAsync(0);
      expect(prop?.classList.contains('kw-prop-up')).toBe(true);
      await vi.advanceTimersByTimeAsync(700);
      await expect(revealed).resolves.toBeUndefined();
    });
  });

  describe('device orientation', () => {
    it('adds no listener when permission must be requested', () => {
      vi.stubGlobal('DeviceOrientationEvent', { requestPermission: vi.fn() });
      const addListener = vi.spyOn(window, 'addEventListener');
      createSceneView(MANIFEST, '/');
      expect(addListener.mock.calls.map(([type]) => type)).not.toContain('deviceorientation');
    });

    it('adds the listener when no permission is needed', () => {
      vi.stubGlobal('DeviceOrientationEvent', {});
      const addListener = vi.spyOn(window, 'addEventListener');
      createSceneView(MANIFEST, '/');
      expect(addListener.mock.calls.map(([type]) => type)).toContain('deviceorientation');
    });
  });

  it('accepts the real manifest', () => {
    const layers = parcoJson.layers as SceneLayer[];
    const manifest: SceneManifest = { ...parcoJson, canvas: 1024, layers };
    expect(layerIds(createSceneView(manifest, '/').element)).toEqual(manifest.layers.map((layer) => layer.id));
  });
});
