import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AnimalId } from '../content/animals';
import parcoJson from './parco.json';
import teatroJson from './teatro.json';
import type { LayerRole, SceneLayer, SceneManifest } from './manifest';
import { createSceneView } from './view';

const BOX = { left: 100, top: 200, width: 256, height: 256 };

const MANIFEST: SceneManifest = {
  canvas: 1024,
  windows: { lid: BOX, base: BOX },
  masks: { lid: 'scene/window-lid.png', base: 'scene/window-base.png' },
  layers: [
    { id: 'fondale', order: 1, role: 'backdrop', file: 'scene/fondale.webp', box: BOX, depth: 0.2, maxShift: 24 },
    { id: 'cat', order: 2, role: 'animal', file: 'animals/cat.webp', box: BOX, depth: 0.5, maxShift: null, animal: 'cat' },
    { id: 'palma', order: 3, role: 'prop', file: 'scene/palma.webp', box: BOX, depth: 0.6, maxShift: null },
    { id: 'siepe', order: 4, role: 'front', file: 'scene/siepe.webp', box: BOX, depth: 1, maxShift: null },
  ],
};

const FROM_RECT = { left: -100, top: 50, width: 40, height: 40 } as DOMRect;

function layerIds(parent: Element): (string | undefined)[] {
  return [...parent.children]
    .filter((child) => !child.classList.contains('kw-name-label'))
    .map((child) => (child as HTMLElement).dataset.layerId);
}

function nameLabel(root: HTMLElement): HTMLElement {
  const label = root.querySelector<HTMLElement>('.kw-name-label');
  if (!label) {
    throw new Error('missing name label');
  }
  return label;
}

const LAYER_ROLES: readonly string[] = ['backdrop', 'ground', 'suitcase', 'prop', 'animal', 'front'];

function isLayerRole(value: string): value is LayerRole {
  return LAYER_ROLES.includes(value);
}

function toSceneLayer(layer: (typeof teatroJson.layers)[number]): SceneLayer {
  if (!isLayerRole(layer.role)) {
    throw new Error(`unknown layer role ${layer.role}`);
  }
  return { ...layer, role: layer.role };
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
    vi.stubGlobal('requestAnimationFrame', () => 1);
    void view.showAnimal('cat', FROM_RECT);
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

    it('leaps back to the icon in reverse, hides the animal and ignores taps while it leaves', async () => {
      const view = createSceneView(MANIFEST, '/');
      const handler = vi.fn();
      view.onAnimalTap(handler);
      const cat = animalElement(view.element, 'cat');
      const entering = view.showAnimal('cat', FROM_RECT);
      runFrame(0);
      runFrame(750);
      await entering;
      cat.click();
      expect(handler).toHaveBeenCalledTimes(1);
      let done = false;
      const leaving = view.hideAnimal('cat', FROM_RECT).then(() => {
        done = true;
      });
      runFrame(2000);
      expect(cat.hidden).toBe(false);
      cat.click();
      expect(handler).toHaveBeenCalledTimes(1);
      runFrame(2375);
      await Promise.resolve();
      expect(done).toBe(false);
      runFrame(2750);
      await leaving;
      expect(cat.hidden).toBe(true);
      expect(cat.style.zIndex).toBe('');
      expect(cat.style.transform).toBe('');
      expect(cat.style.left).toBe('-10000%');
      cat.click();
      expect(handler).toHaveBeenCalledTimes(1);
    });

    it('leaps in again after leaving', async () => {
      const view = createSceneView(MANIFEST, '/');
      const cat = animalElement(view.element, 'cat');
      const entering = view.showAnimal('cat', FROM_RECT);
      runFrame(0);
      runFrame(750);
      await entering;
      const leaving = view.hideAnimal('cat', FROM_RECT);
      runFrame(0);
      runFrame(750);
      await leaving;
      expect(cat.hidden).toBe(true);
      const returning = view.showAnimal('cat', FROM_RECT);
      expect(cat.hidden).toBe(false);
      runFrame(0);
      runFrame(750);
      await returning;
      expect(cat.hidden).toBe(false);
      expect(cat.style.left).toBe(`${(BOX.left / 1024) * 100}%`);
    });

    it('waits for the entry leap to finish before leaving', async () => {
      const view = createSceneView(MANIFEST, '/');
      const cat = animalElement(view.element, 'cat');
      const entering = view.showAnimal('cat', FROM_RECT);
      const leaving = view.hideAnimal('cat', FROM_RECT);
      expect(frames).toHaveLength(1);
      runFrame(0);
      runFrame(750);
      await entering;
      expect(cat.hidden).toBe(false);
      expect(frames).toHaveLength(1);
      runFrame(800);
      runFrame(1550);
      await leaving;
      expect(cat.hidden).toBe(true);
    });

    it('ignores hideAnimal for an animal that is not on the scene', async () => {
      const view = createSceneView(MANIFEST, '/');
      await view.hideAnimal('cat', FROM_RECT);
      expect(frames).toHaveLength(0);
      expect(animalElement(view.element, 'cat').hidden).toBe(true);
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

  describe('parallax', () => {
    const STAGE_WIDTH = 1000;
    const SHIFT_PER_DEPTH_AT_HALF_RATIO = 0.5 * STAGE_WIDTH * 0.018;
    const WINDOWED_MANIFEST: SceneManifest = {
      canvas: 1024,
      windows: { lid: BOX, base: BOX },
      masks: { lid: 'scene/window-lid.png', base: 'scene/window-base.png' },
      layers: [
        { id: 'fondale', order: 1, role: 'backdrop', file: 'scene/fondale.webp', box: BOX, depth: 0.2, maxShift: 24 },
        { id: 'terreno', order: 2, role: 'ground', file: 'scene/terreno.webp', box: BOX, depth: 0.31, maxShift: 1 },
        { id: 'valigia', order: 3, role: 'suitcase', file: 'scene/valigia.webp', box: BOX, depth: 0.43, maxShift: null },
        { id: 'siepe', order: 4, role: 'front', file: 'scene/siepe.webp', box: BOX, depth: 1, maxShift: null },
      ],
    };

    function translateOf(element: Element | null): { x: number; y: number } {
      const [x = '0', y = '0'] = (element as HTMLElement).style.getPropertyValue('translate').split(' ');
      return { x: Number.parseFloat(x), y: Number.parseFloat(y) };
    }

    function layer(root: HTMLElement, id: string): HTMLElement {
      return root.querySelector<HTMLElement>(`[data-layer-id="${id}"]`)!;
    }

    function createMeasuredView(manifest: SceneManifest): HTMLElement {
      const { element } = createSceneView(manifest, '/');
      vi.spyOn(element, 'getBoundingClientRect').mockReturnValue({
        left: 0,
        top: 0,
        width: STAGE_WIDTH,
        height: STAGE_WIDTH,
      } as DOMRect);
      return element;
    }

    function tilt(gamma: number, beta: number): void {
      window.dispatchEvent(new DeviceOrientationEvent('deviceorientation', { gamma, beta }));
    }

    it.each([
      [80, 50],
      [-60, 0],
      [60, 0],
    ])('moves both window masks exactly with the suitcase (tilt gamma %i, beta %i)', (gamma, beta) => {
      const stage = createMeasuredView(WINDOWED_MANIFEST);
      tilt(gamma, beta);
      const suitcase = translateOf(layer(stage, 'valigia'));
      expect(suitcase.x).not.toBe(0);
      expect(translateOf(layer(stage, 'fondale'))).toEqual(suitcase);
      expect(translateOf(layer(stage, 'terreno'))).toEqual(suitcase);
    });

    it('keeps the backdrop at its own depth on screen, inside its window bleed', () => {
      const stage = createMeasuredView(WINDOWED_MANIFEST);
      tilt(80, 50);
      const container = translateOf(layer(stage, 'fondale'));
      const inner = translateOf(layer(stage, 'fondale').querySelector('.kw-layer'));
      expect(container.x + inner.x).toBeCloseTo(SHIFT_PER_DEPTH_AT_HALF_RATIO * 0.2);
      expect(Math.abs(inner.x)).toBeLessThanOrEqual((24 * STAGE_WIDTH) / 1024);
    });

    it('limits the inner shift relative to the window mask to the layer bleed', () => {
      const stage = createMeasuredView(WINDOWED_MANIFEST);
      tilt(-60, 0);
      const inner = translateOf(layer(stage, 'terreno').querySelector('.kw-layer'));
      expect(inner.x).toBeCloseTo(STAGE_WIDTH / 1024);
      expect(Math.abs(inner.y)).toBeLessThanOrEqual(STAGE_WIDTH / 1024);
    });

    it('returns every layer to rest when the device goes back to the resting tilt', () => {
      const stage = createMeasuredView(WINDOWED_MANIFEST);
      tilt(80, 50);
      tilt(0, 40);
      for (const element of stage.querySelectorAll('.kw-window, .kw-layer')) {
        const { x, y } = translateOf(element);
        expect(x).toBeCloseTo(0);
        expect(y).toBeCloseTo(0);
      }
    });

    it('leaves every layer at rest when the mouse moves over the stage', () => {
      const stage = createMeasuredView(WINDOWED_MANIFEST);
      stage.dispatchEvent(new MouseEvent('pointermove', { clientX: STAGE_WIDTH, clientY: STAGE_WIDTH }));
      for (const element of stage.querySelectorAll<HTMLElement>('.kw-window, .kw-layer')) {
        expect(element.style.getPropertyValue('translate')).toBe('');
      }
    });
  });

  describe('device orientation', () => {
    afterEach(() => {
      Reflect.deleteProperty(screen, 'orientation');
      Reflect.deleteProperty(window, 'orientation');
    });

    function tiltFrontLayer(gamma: number, beta: number): { x: number; y: number } {
      const { element } = createSceneView(MANIFEST, '/');
      vi.spyOn(element, 'getBoundingClientRect').mockReturnValue({ left: 0, top: 0, width: 1000, height: 1000 } as DOMRect);
      window.dispatchEvent(new DeviceOrientationEvent('deviceorientation', { gamma, beta }));
      const [x = '0', y = '0'] = element.querySelector<HTMLElement>('[data-layer-id="siepe"]')!.style
        .getPropertyValue('translate')
        .split(' ');
      return { x: Number.parseFloat(x), y: Number.parseFloat(y) };
    }

    it('maps the tilt with screen.orientation.angle in landscape', () => {
      Object.defineProperty(screen, 'orientation', { value: { angle: 90 }, configurable: true });
      const shift = tiltFrontLayer(-40, 15);
      expect(shift.x).toBeCloseTo(4.5);
      expect(shift.y).toBeCloseTo(0);
    });

    it('falls back to window.orientation when screen.orientation is missing', () => {
      Object.defineProperty(window, 'orientation', { value: -90, configurable: true });
      const shift = tiltFrontLayer(40, -15);
      expect(shift.x).toBeCloseTo(4.5);
      expect(shift.y).toBeCloseTo(0);
    });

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

  describe('name label', () => {
    it('starts hidden', () => {
      expect(nameLabel(createSceneView(MANIFEST, '/').element).hidden).toBe(true);
    });

    it('writes the word without a reading and places it under the visible animal', () => {
      const view = createSceneView(MANIFEST, '/');
      view.showLabel('cat', { figure: null, word: 'gatto', reading: null });
      const label = nameLabel(view.element);
      expect(label.hidden).toBe(false);
      expect(label.querySelector('.kw-name-word')?.textContent).toBe('gatto');
      expect(label.querySelector<HTMLElement>('.kw-name-reading')?.hidden).toBe(true);
      expect(parseFloat(label.style.left)).toBeCloseTo(((100 + (404.5 / 717) * 256) / 1024) * 100);
      expect(parseFloat(label.style.top)).toBeCloseTo(((200 + (839 / 847) * 256 + 6) / 1024) * 100);
    });

    it('writes the romaji reading on a second line', () => {
      const view = createSceneView(MANIFEST, '/');
      view.showLabel('cat', { figure: null, word: 'ねこ', reading: 'neko' });
      const reading = nameLabel(view.element).querySelector<HTMLElement>('.kw-name-reading');
      expect(nameLabel(view.element).querySelector('.kw-name-word')?.textContent).toBe('ねこ');
      expect(reading?.hidden).toBe(false);
      expect(reading?.textContent).toBe('neko');
    });

    it('hides the label', () => {
      const view = createSceneView(MANIFEST, '/');
      view.showLabel('cat', { figure: null, word: 'gatto', reading: null });
      view.hideLabel();
      expect(nameLabel(view.element).hidden).toBe(true);
    });
  });

  it('accepts the real manifest', () => {
    const layers = parcoJson.layers as SceneLayer[];
    const manifest: SceneManifest = { ...parcoJson, canvas: 1024, layers };
    expect(layerIds(createSceneView(manifest, '/').element)).toEqual(manifest.layers.map((layer) => layer.id));
  });

  it('accepts the teatro manifest', () => {
    const layers = teatroJson.layers.map(toSceneLayer);
    const manifest: SceneManifest = { ...teatroJson, canvas: 1024, layers };
    expect(layerIds(createSceneView(manifest, '/').element)).toEqual(manifest.layers.map((layer) => layer.id));
  });
});
