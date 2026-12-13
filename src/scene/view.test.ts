import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ANIMAL_IDS, isAnimalId, type AnimalId } from '../content/animals';
import type { CharacterId } from '../content/characters';
import { NUMBER_IDS, isNumberId } from '../content/numbers';
import animalCrops from './animal-crops.json';
import parcoJson from './parco.json';
import teatroJson from './teatro.json';
import type { LayerRole, SceneLayer, SceneManifest } from './manifest';
import { hintPlacement } from './hint';
import { rowLayout } from './row-layout';
import type { Box } from './box';
import { createSceneView, type SceneCast, type SceneView } from './view';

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

const PARCO_CAST: SceneCast = {
  characters: ANIMAL_IDS,
  stillFile: (character) => `animals/${character}.webp`,
  crop(character) {
    if (!isAnimalId(character)) {
      throw new Error(`no crop for ${character}`);
    }
    return animalCrops[character];
  },
  placement: { kind: 'fixed' },
};

const FROM_RECT = { left: -100, top: 50, width: 40, height: 40 } as DOMRect;

function layerIds(parent: Element): (string | undefined)[] {
  return [...parent.children]
    .filter((child) => !child.classList.contains('kw-name-label') && !child.classList.contains('kw-cast'))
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

const TEATRO_MANIFEST: SceneManifest = { ...teatroJson, canvas: 1024, layers: teatroJson.layers.map(toSceneLayer) };

const TEATRO_CAST: SceneCast = {
  characters: NUMBER_IDS,
  stillFile: (character) => `numbers/${character}.webp`,
  crop: () => ({ crop: { width: 100, height: 100 }, still: { left: 0, top: 0, width: 100, height: 100 } }),
  placement: {
    kind: 'row',
    layout: (placed) => rowLayout(placed.filter(isNumberId), TEATRO_MANIFEST.windows.base),
  },
};

function slotBox(placed: readonly CharacterId[], character: CharacterId): Box {
  const slot = TEATRO_CAST.placement.kind === 'row' ? TEATRO_CAST.placement.layout(placed).get(character) : undefined;
  if (!slot) {
    throw new Error(`no slot for ${character}`);
  }
  return slot.box;
}

function castMember(root: HTMLElement, character: CharacterId): HTMLElement {
  const element = root.querySelector<HTMLElement>(`.kw-cast [data-layer-id="${character}"]`);
  if (!element) {
    throw new Error(`missing cast member ${character}`);
  }
  return element;
}

function visibleCastMembers(root: HTMLElement): (string | undefined)[] {
  return [...root.querySelectorAll<HTMLElement>('.kw-cast .kw-animal')]
    .filter((member) => !member.hidden)
    .map((member) => member.dataset.layerId);
}

function percentOf(value: number): number {
  return (value / 1024) * 100;
}

describe('createSceneView', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('renders the layers in manifest order', () => {
    const { element } = createSceneView(MANIFEST, '/base/', PARCO_CAST);
    expect(layerIds(element)).toEqual(['fondale', 'cat', 'palma', 'siepe']);
  });

  it('builds image urls from the asset base and masks the backdrop', () => {
    const { element } = createSceneView(MANIFEST, '/base/', PARCO_CAST);
    const backdrop = element.firstElementChild as HTMLElement;
    expect(backdrop.style.getPropertyValue('--kw-mask')).toBe('url(/base/assets/scene/window-lid.png)');
    expect(backdrop.querySelector('img')?.getAttribute('src')).toBe('/base/assets/scene/fondale.webp');
    expect(animalElement(element, 'cat').querySelector('img')?.getAttribute('src')).toBe('/base/assets/animals/cat.webp');
  });

  it('keeps animals hidden until showCharacter', () => {
    const view = createSceneView(MANIFEST, '/', PARCO_CAST);
    const cat = animalElement(view.element, 'cat');
    expect(cat.hidden).toBe(true);
    vi.stubGlobal('requestAnimationFrame', () => 1);
    void view.showCharacter('cat', FROM_RECT);
    expect(cat.hidden).toBe(false);
  });

  it('shows the singing pose only while singing', () => {
    const view = createSceneView(MANIFEST, '/base/', PARCO_CAST);
    const pose = animalElement(view.element, 'cat').querySelector<HTMLImageElement>('.kw-singing-pose');
    expect(pose?.getAttribute('src')).toBe('/base/assets/animals/cat-sing.webp');
    expect(pose?.style.opacity).toBe('0');
    view.setSinging('cat', true);
    expect(pose?.style.opacity).toBe('1');
    view.setSinging('cat', false);
    expect(pose?.style.opacity).toBe('0');
  });

  it('marks the character as singing only while singing so the still pose can hide', () => {
    const view = createSceneView(MANIFEST, '/', PARCO_CAST);
    const cat = animalElement(view.element, 'cat');
    expect(cat.classList.contains('kw-singing')).toBe(false);
    view.setSinging('cat', true);
    expect(cat.classList.contains('kw-singing')).toBe(true);
    view.setSinging('cat', false);
    expect(cat.classList.contains('kw-singing')).toBe(false);
  });

  it('marks teatro number characters as singing through the same view', () => {
    const view = createSceneView(TEATRO_MANIFEST, '/', TEATRO_CAST);
    const number = castMember(view.element, 'n3');
    view.setSinging('n3', true);
    expect(number.classList.contains('kw-singing')).toBe(true);
    view.setSinging('n3', false);
    expect(number.classList.contains('kw-singing')).toBe(false);
  });

  it('reports taps only for visible animals', () => {
    const view = createSceneView(MANIFEST, '/', PARCO_CAST);
    const handler = vi.fn();
    view.onCharacterTap(handler);
    const cat = animalElement(view.element, 'cat');
    cat.click();
    expect(handler).not.toHaveBeenCalled();
    vi.stubGlobal('requestAnimationFrame', () => 1);
    void view.showCharacter('cat', FROM_RECT);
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
      const view = createSceneView(MANIFEST, '/', PARCO_CAST);
      const cat = animalElement(view.element, 'cat');
      let done = false;
      const leaping = view.showCharacter('cat', FROM_RECT).then(() => {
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
      const view = createSceneView(MANIFEST, '/', PARCO_CAST);
      const handler = vi.fn();
      view.onCharacterTap(handler);
      const cat = animalElement(view.element, 'cat');
      const entering = view.showCharacter('cat', FROM_RECT);
      runFrame(0);
      runFrame(750);
      await entering;
      cat.click();
      expect(handler).toHaveBeenCalledTimes(1);
      let done = false;
      const leaving = view.hideCharacter('cat', FROM_RECT).then(() => {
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
      const view = createSceneView(MANIFEST, '/', PARCO_CAST);
      const cat = animalElement(view.element, 'cat');
      const entering = view.showCharacter('cat', FROM_RECT);
      runFrame(0);
      runFrame(750);
      await entering;
      const leaving = view.hideCharacter('cat', FROM_RECT);
      runFrame(0);
      runFrame(750);
      await leaving;
      expect(cat.hidden).toBe(true);
      const returning = view.showCharacter('cat', FROM_RECT);
      expect(cat.hidden).toBe(false);
      runFrame(0);
      runFrame(750);
      await returning;
      expect(cat.hidden).toBe(false);
      expect(cat.style.left).toBe(`${(BOX.left / 1024) * 100}%`);
    });

    it('waits for the entry leap to finish before leaving', async () => {
      const view = createSceneView(MANIFEST, '/', PARCO_CAST);
      const cat = animalElement(view.element, 'cat');
      const entering = view.showCharacter('cat', FROM_RECT);
      const leaving = view.hideCharacter('cat', FROM_RECT);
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

    it('ignores hideCharacter for an animal that is not on the scene', async () => {
      const view = createSceneView(MANIFEST, '/', PARCO_CAST);
      await view.hideCharacter('cat', FROM_RECT);
      expect(frames).toHaveLength(0);
      expect(animalElement(view.element, 'cat').hidden).toBe(true);
    });

    it('does not leap twice for the same animal', async () => {
      const view = createSceneView(MANIFEST, '/', PARCO_CAST);
      const first = view.showCharacter('cat', FROM_RECT);
      const second = view.showCharacter('cat', FROM_RECT);
      expect(frames).toHaveLength(1);
      runFrame(0);
      runFrame(750);
      await Promise.all([first, second]);
      await view.showCharacter('cat', FROM_RECT);
      expect(frames).toHaveLength(0);
    });
  });

  describe('props', () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    it('pops props one by one, 180 ms apart', async () => {
      const view = createSceneView(MANIFEST, '/', PARCO_CAST);
      const prop = view.element.querySelector('.kw-prop');
      expect(prop?.classList.contains('kw-prop-up')).toBe(false);
      const revealed = view.revealProps();
      await vi.advanceTimersByTimeAsync(0);
      expect(prop?.classList.contains('kw-prop-up')).toBe(true);
      await vi.advanceTimersByTimeAsync(700);
      await expect(revealed).resolves.toBeUndefined();
    });

    it('settles the pending reveal when the view is disposed', async () => {
      const view = createSceneView(MANIFEST, '/', PARCO_CAST);
      const revealed = view.revealProps();
      view.dispose();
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
      const { element } = createSceneView(manifest, '/', PARCO_CAST);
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
      const { element } = createSceneView(MANIFEST, '/', PARCO_CAST);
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
      createSceneView(MANIFEST, '/', PARCO_CAST);
      expect(addListener.mock.calls.map(([type]) => type)).not.toContain('deviceorientation');
    });

    it('adds the listener when no permission is needed', () => {
      vi.stubGlobal('DeviceOrientationEvent', {});
      const addListener = vi.spyOn(window, 'addEventListener');
      createSceneView(MANIFEST, '/', PARCO_CAST);
      expect(addListener.mock.calls.map(([type]) => type)).toContain('deviceorientation');
    });
  });

  describe('name label', () => {
    it('starts hidden', () => {
      expect(nameLabel(createSceneView(MANIFEST, '/', PARCO_CAST).element).hidden).toBe(true);
    });

    it('writes the word without a reading and places it under the visible animal', () => {
      const view = createSceneView(MANIFEST, '/', PARCO_CAST);
      view.showLabel('cat', { figure: null, word: 'gatto', reading: null });
      const label = nameLabel(view.element);
      expect(label.hidden).toBe(false);
      expect(label.querySelector('.kw-name-word')?.textContent).toBe('gatto');
      expect(label.querySelector<HTMLElement>('.kw-name-reading')?.hidden).toBe(true);
      expect(parseFloat(label.style.left)).toBeCloseTo(((100 + (404.5 / 717) * 256) / 1024) * 100);
      expect(parseFloat(label.style.top)).toBeCloseTo(((200 + (839 / 847) * 256 + 6) / 1024) * 100);
    });

    it('writes the romaji reading on a second line', () => {
      const view = createSceneView(MANIFEST, '/', PARCO_CAST);
      view.showLabel('cat', { figure: null, word: 'ねこ', reading: 'neko' });
      const reading = nameLabel(view.element).querySelector<HTMLElement>('.kw-name-reading');
      expect(nameLabel(view.element).querySelector('.kw-name-word')?.textContent).toBe('ねこ');
      expect(reading?.hidden).toBe(false);
      expect(reading?.textContent).toBe('neko');
    });

    it('hides the label', () => {
      const view = createSceneView(MANIFEST, '/', PARCO_CAST);
      view.showLabel('cat', { figure: null, word: 'gatto', reading: null });
      view.hideLabel();
      expect(nameLabel(view.element).hidden).toBe(true);
    });
  });

  it('accepts the real manifest', () => {
    const layers = parcoJson.layers as SceneLayer[];
    const manifest: SceneManifest = { ...parcoJson, canvas: 1024, layers };
    expect(layerIds(createSceneView(manifest, '/', PARCO_CAST).element)).toEqual(manifest.layers.map((layer) => layer.id));
  });

  it('accepts the teatro manifest', () => {
    const view = createSceneView(TEATRO_MANIFEST, '/', TEATRO_CAST);
    expect(layerIds(view.element)).toEqual(TEATRO_MANIFEST.layers.map((layer) => layer.id));
  });
});

describe('hint', () => {
  let frames: FrameRequestCallback[];

  const DOG_BOX = { left: 400, top: 300, width: 200, height: 200 };
  const TWO_ANIMALS: SceneManifest = {
    ...MANIFEST,
    layers: [
      ...MANIFEST.layers,
      { id: 'dog', order: 5, role: 'animal', file: 'animals/dog.webp', box: DOG_BOX, depth: 0.5, maxShift: null, animal: 'dog' },
    ],
  };

  function runFrame(timestamp: number): void {
    frames.shift()?.(timestamp);
  }

  async function finishLeap(motion: Promise<void>): Promise<void> {
    runFrame(0);
    runFrame(750);
    await motion;
  }

  function hintsIn(root: HTMLElement): HTMLElement[] {
    return [...root.querySelectorAll<HTMLElement>('.kw-hint')].filter((hint) => !hint.hidden);
  }

  beforeEach(() => {
    frames = [];
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => frames.push(callback));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('shows one finger inside the hinted animal with its tip on the centre', async () => {
    const view = createSceneView(MANIFEST, '/', PARCO_CAST);
    await finishLeap(view.showCharacter('cat', FROM_RECT));
    view.showHint('cat');
    const cat = animalElement(view.element, 'cat');
    const [hint] = hintsIn(view.element);
    const placement = hintPlacement(BOX, animalCrops.cat);
    expect(hint.tagName).toBe('DIV');
    expect(hint.parentElement).toBe(cat);
    expect(hint.querySelector('img')?.src.endsWith('/assets/hint/ditino.webp')).toBe(true);
    expect(hint.style.left).toBe(`${placement.left}%`);
    expect(hint.style.top).toBe(`${placement.top}%`);
    expect(hint.style.width).toBe(`${placement.width}%`);
  });

  it('moves the finger to the next hinted animal', async () => {
    const view = createSceneView(TWO_ANIMALS, '/', PARCO_CAST);
    await finishLeap(view.showCharacter('cat', FROM_RECT));
    await finishLeap(view.showCharacter('dog', FROM_RECT));
    view.showHint('cat');
    view.showHint('dog');
    const hints = hintsIn(view.element);
    expect(view.element.querySelectorAll('.kw-hint')).toHaveLength(1);
    expect(hints).toHaveLength(1);
    expect(hints[0].parentElement).toBe(animalElement(view.element, 'dog'));
  });

  it('ignores a character that is not on stage', async () => {
    const view = createSceneView(TWO_ANIMALS, '/', PARCO_CAST);
    await finishLeap(view.showCharacter('cat', FROM_RECT));
    view.showHint('dog');
    expect(hintsIn(view.element)).toHaveLength(0);
  });

  it('hides the finger', async () => {
    const view = createSceneView(MANIFEST, '/', PARCO_CAST);
    await finishLeap(view.showCharacter('cat', FROM_RECT));
    view.showHint('cat');
    view.hideHint();
    expect(hintsIn(view.element)).toHaveLength(0);
    expect(view.element.querySelector<HTMLElement>('.kw-hint')?.hidden).toBe(true);
  });

  it('keeps the finger on its number when the row is laid out again', async () => {
    const view = createSceneView(TEATRO_MANIFEST, '/', TEATRO_CAST);
    await finishLeap(view.showCharacter('n2', FROM_RECT));
    await finishLeap(view.showCharacter('n5', FROM_RECT));
    view.showHint('n5');
    await finishLeap(view.hideCharacter('n2', FROM_RECT));
    const [hint] = hintsIn(view.element);
    expect(hint.parentElement).toBe(castMember(view.element, 'n5'));
    expect(hint.style.width).toBe(`${hintPlacement(slotBox(['n5'], 'n5'), TEATRO_CAST.crop('n5')).width}%`);
  });
});

describe('row placement', () => {
  let frames: FrameRequestCallback[];

  function runFrame(timestamp: number): void {
    frames.shift()?.(timestamp);
  }

  async function finishLeap(motion: Promise<void>): Promise<void> {
    runFrame(0);
    runFrame(750);
    await motion;
  }

  function expectInSlot(root: HTMLElement, character: CharacterId, placed: readonly CharacterId[]): void {
    const box = slotBox(placed, character);
    const member = castMember(root, character);
    expect(Number.parseFloat(member.style.left)).toBeCloseTo(percentOf(box.left));
    expect(Number.parseFloat(member.style.top)).toBeCloseTo(percentOf(box.top));
    expect(Number.parseFloat(member.style.width)).toBeCloseTo(percentOf(box.width));
    expect(Number.parseFloat(member.style.height)).toBeCloseTo(percentOf(box.height));
  }

  beforeEach(() => {
    frames = [];
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => frames.push(callback));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('puts the cast above the ground and the suitcase, below the name label', () => {
    const { element } = createSceneView(TEATRO_MANIFEST, '/', TEATRO_CAST);
    const order = [...element.children].map((child) => (child as HTMLElement).dataset.layerId ?? child.className);
    expect(order).toEqual(['fondale', 'palco', 'valigia', 'kw-cast', 'kw-name-label']);
  });

  it('creates one hidden wrapper per character with its still and singing pose', () => {
    const { element } = createSceneView(TEATRO_MANIFEST, '/base/', TEATRO_CAST);
    expect(element.querySelectorAll('.kw-cast .kw-animal')).toHaveLength(NUMBER_IDS.length);
    expect(visibleCastMembers(element)).toEqual([]);
    const images = castMember(element, 'n5').querySelectorAll('img');
    expect([...images].map((image) => image.getAttribute('src'))).toEqual([
      '/base/assets/numbers/n5.webp',
      '/base/assets/numbers/n5-sing.webp',
    ]);
  });

  it('slides the first character behind and puts the newcomer in front', async () => {
    const view = createSceneView(TEATRO_MANIFEST, '/', TEATRO_CAST);
    await finishLeap(view.showCharacter('n5', FROM_RECT));
    const five = castMember(view.element, 'n5');
    const leftAlone = five.style.left;
    expect(five.style.zIndex).toBe('6');
    expectInSlot(view.element, 'n5', ['n5']);
    const entering = view.showCharacter('n2', FROM_RECT);
    expect(five.style.left).not.toBe(leftAlone);
    expect(five.style.zIndex).toBe('5');
    expect(five.classList.contains('kw-row-slide')).toBe(true);
    await finishLeap(entering);
    expect(castMember(view.element, 'n2').style.zIndex).toBe('6');
    expectInSlot(view.element, 'n2', ['n5', 'n2']);
    expectInSlot(view.element, 'n5', ['n5', 'n2']);
  });

  it('does not animate the position of a character while it leaps', async () => {
    const view = createSceneView(TEATRO_MANIFEST, '/', TEATRO_CAST);
    const entering = view.showCharacter('n5', FROM_RECT);
    runFrame(0);
    expect(castMember(view.element, 'n5').classList.contains('kw-row-slide')).toBe(false);
    runFrame(750);
    await entering;
    expect(castMember(view.element, 'n5').classList.contains('kw-row-slide')).toBe(true);
  });

  it('lands a character still leaping on the place valid when it lands', async () => {
    const view = createSceneView(TEATRO_MANIFEST, '/', TEATRO_CAST);
    const first = view.showCharacter('n5', FROM_RECT);
    runFrame(0);
    runFrame(300);
    const second = view.showCharacter('n2', FROM_RECT);
    runFrame(750);
    await first;
    expectInSlot(view.element, 'n5', ['n5', 'n2']);
    expect(castMember(view.element, 'n5').style.zIndex).toBe('5');
    await finishLeap(second);
    expectInSlot(view.element, 'n2', ['n5', 'n2']);
  });

  it('leaves exactly the expected characters, without duplicates, after overlapping shows and a hide', async () => {
    const view = createSceneView(TEATRO_MANIFEST, '/', TEATRO_CAST);
    const first = view.showCharacter('n5', FROM_RECT);
    const second = view.showCharacter('n2', FROM_RECT);
    const leaving = view.hideCharacter('n5', FROM_RECT);
    runFrame(0);
    runFrame(0);
    runFrame(750);
    runFrame(750);
    await Promise.all([first, second]);
    await finishLeap(leaving);
    expect(visibleCastMembers(view.element)).toEqual(['n2']);
    expect(view.element.querySelectorAll('[data-layer-id="n5"]')).toHaveLength(1);
    expect(view.element.querySelectorAll('[data-layer-id="n2"]')).toHaveLength(1);
    expectInSlot(view.element, 'n2', ['n2']);
  });

  it('slides the others into the freed places once a character has left', async () => {
    const view = createSceneView(TEATRO_MANIFEST, '/', TEATRO_CAST);
    await finishLeap(view.showCharacter('n1', FROM_RECT));
    await finishLeap(view.showCharacter('n2', FROM_RECT));
    await finishLeap(view.showCharacter('n3', FROM_RECT));
    const leaving = view.hideCharacter('n1', FROM_RECT);
    expectInSlot(view.element, 'n2', ['n1', 'n2', 'n3']);
    await finishLeap(leaving);
    expect(visibleCastMembers(view.element)).toEqual(['n2', 'n3']);
    expectInSlot(view.element, 'n2', ['n2', 'n3']);
    expectInSlot(view.element, 'n3', ['n2', 'n3']);
  });

  it('hides the name label when the row slides after a character has left', async () => {
    const view = createSceneView(TEATRO_MANIFEST, '/', TEATRO_CAST);
    await finishLeap(view.showCharacter('n1', FROM_RECT));
    await finishLeap(view.showCharacter('n2', FROM_RECT));
    view.showLabel('n2', { figure: '2', word: 'due', reading: null });
    expect(nameLabel(view.element).hidden).toBe(false);
    await finishLeap(view.hideCharacter('n1', FROM_RECT));
    expect(nameLabel(view.element).hidden).toBe(true);
  });

  it('reports taps on visible cast members only', async () => {
    const view = createSceneView(TEATRO_MANIFEST, '/', TEATRO_CAST);
    const handler = vi.fn();
    view.onCharacterTap(handler);
    castMember(view.element, 'n5').click();
    expect(handler).not.toHaveBeenCalled();
    await finishLeap(view.showCharacter('n5', FROM_RECT));
    castMember(view.element, 'n5').click();
    expect(handler).toHaveBeenCalledExactlyOnceWith('n5');
  });

  it('shows the singing pose of a number', () => {
    const view = createSceneView(TEATRO_MANIFEST, '/', TEATRO_CAST);
    const pose = castMember(view.element, 'n5').querySelector<HTMLImageElement>('.kw-singing-pose');
    view.setSinging('n5', true);
    expect(pose?.style.opacity).toBe('1');
  });

  it('masks the backdrop and the ground with the masks of the manifest', () => {
    const view = createSceneView(TEATRO_MANIFEST, '/', TEATRO_CAST);
    const backdrop = view.element.querySelector<HTMLElement>('[data-layer-id="fondale"]');
    const ground = view.element.querySelector<HTMLElement>('[data-layer-id="palco"]');
    expect(backdrop?.style.getPropertyValue('--kw-mask')).toBe('url(/assets/scene/teatro/window-lid.png)');
    expect(ground?.style.getPropertyValue('--kw-mask')).toBe('url(/assets/scene/teatro/window-base.png)');
  });

  describe('label', () => {
    it('writes the digit above the word of a number', async () => {
      const view = createSceneView(TEATRO_MANIFEST, '/', TEATRO_CAST);
      await finishLeap(view.showCharacter('n5', FROM_RECT));
      view.showLabel('n5', { figure: '5', word: 'cinque', reading: null });
      const label = nameLabel(view.element);
      const figure = label.querySelector<HTMLElement>('.kw-name-figure');
      expect(figure?.hidden).toBe(false);
      expect(figure?.textContent).toBe('5');
      expect([...label.children].map((child) => child.className)).toEqual([
        'kw-name-figure',
        'kw-name-word',
        'kw-name-reading',
      ]);
    });

    it('anchors the label at the centre of the bottom edge of the number', async () => {
      const view = createSceneView(TEATRO_MANIFEST, '/', TEATRO_CAST);
      await finishLeap(view.showCharacter('n5', FROM_RECT));
      view.showLabel('n5', { figure: '5', word: 'cinque', reading: null });
      const box = slotBox(['n5'], 'n5');
      expect(Number.parseFloat(nameLabel(view.element).style.left)).toBeCloseTo(percentOf(box.left + box.width / 2));
      expect(Number.parseFloat(nameLabel(view.element).style.top)).toBeCloseTo(percentOf(box.top + box.height + 6));
    });

    it('hides the digit on the label of an animal', () => {
      const view = createSceneView(MANIFEST, '/', PARCO_CAST);
      view.showLabel('cat', { figure: null, word: 'gatto', reading: null });
      expect(nameLabel(view.element).querySelector<HTMLElement>('.kw-name-figure')?.hidden).toBe(true);
    });
  });

  describe('parallax and dispose', () => {
    const STAGE_WIDTH = 1000;

    function createMeasuredTeatro(): SceneView {
      const view = createSceneView(TEATRO_MANIFEST, '/', TEATRO_CAST);
      vi.spyOn(view.element, 'getBoundingClientRect').mockReturnValue({
        left: 0,
        top: 0,
        width: STAGE_WIDTH,
        height: STAGE_WIDTH,
      } as DOMRect);
      return view;
    }

    function translateOf(element: Element | null): { x: number; y: number } {
      const [x = '0', y = '0'] = (element as HTMLElement).style.getPropertyValue('translate').split(' ');
      return { x: Number.parseFloat(x), y: Number.parseFloat(y) };
    }

    function screenShift(container: Element | null, inner: Element | null): { x: number; y: number } {
      const outer = translateOf(container);
      const nested = translateOf(inner);
      return { x: outer.x + nested.x, y: outer.y + nested.y };
    }

    function tilt(gamma: number, beta: number): void {
      window.dispatchEvent(new DeviceOrientationEvent('deviceorientation', { gamma, beta }));
    }

    it.each([
      [80, 50],
      [-60, 0],
    ])('moves the cast exactly with the ground (tilt gamma %i, beta %i)', (gamma, beta) => {
      const view = createMeasuredTeatro();
      tilt(gamma, beta);
      const ground = view.element.querySelector('[data-layer-id="palco"]');
      const groundShift = screenShift(ground, ground?.querySelector('.kw-layer') ?? null);
      const castShift = screenShift(view.element.querySelector('.kw-cast'), view.element.querySelector('.kw-cast-stage'));
      expect(groundShift.x).not.toBe(0);
      expect(castShift.x).toBeCloseTo(groundShift.x);
      expect(castShift.y).toBeCloseTo(groundShift.y);
    });

    it('stops reacting to the tilt once disposed', () => {
      const view = createMeasuredTeatro();
      const suitcase = view.element.querySelector('[data-layer-id="valigia"]');
      tilt(80, 50);
      const shifted = translateOf(suitcase).x;
      expect(shifted).not.toBe(0);
      view.dispose();
      tilt(-60, 0);
      expect(translateOf(suitcase).x).toBe(shifted);
    });
  });
});
