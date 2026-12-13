import type { CharacterId, CharacterLabel, SceneAnimalId } from '../content/characters';
import type { Box } from './box';
import { HINT_FILE, hintPlacement } from './hint';
import { labelAnchor, labelCenterX, type AnimalCrop } from './label';
import type { SceneLayer, SceneManifest } from './manifest';
import { leapPosition, parallaxOffset, tiltToRatio, type Point } from './motion';
import type { StageSlot } from './row-layout';
import './scene.css';

export type Placement =
  | { kind: 'fixed' }
  | { kind: 'row'; layout(placed: readonly CharacterId[]): Map<CharacterId, StageSlot> };

export interface SceneCast {
  characters: readonly CharacterId[];
  stillFile(character: CharacterId): string;
  crop(character: CharacterId): AnimalCrop;
  placement: Placement;
}

export interface SceneView {
  element: HTMLElement;
  revealProps(): Promise<void>;
  showCharacter(character: CharacterId, from: DOMRect): Promise<void>;
  hideCharacter(character: CharacterId, to: DOMRect): Promise<void>;
  setSinging(character: CharacterId, singing: boolean): void;
  showLabel(character: CharacterId, label: CharacterLabel): void;
  hideLabel(): void;
  showHint(character: CharacterId): void;
  hideHint(): void;
  onCharacterTap(handler: (character: CharacterId) => void): void;
  dispose(): void;
}

interface CharacterParts {
  wrapper: HTMLElement;
  singingPose: HTMLImageElement;
  box: Box;
  present: boolean;
  motion: Promise<void> | null;
  restingZIndex: string;
}

interface ParallaxTarget {
  element: HTMLElement;
  depth: number;
  maxShift: number | null;
}

const LEAP_DURATION_MS = 750;
const PROP_STAGGER_MS = 180;
const PROP_POP_MS = 700;
const LABEL_GAP = 6;
const LABEL_SUITCASE_INSET = 16;
const ROW_FRONT_Z_INDEX = '6';
const ROW_BACK_Z_INDEX = '5';
const UNPLACED_BOX: Box = { left: 0, top: 0, width: 0, height: 0 };

function createElement(className: string, layerId: string): HTMLDivElement {
  const element = document.createElement('div');
  element.className = className;
  element.dataset.layerId = layerId;
  return element;
}

function createImage(url: string): HTMLImageElement {
  const image = document.createElement('img');
  image.src = url;
  image.alt = '';
  image.draggable = false;
  return image;
}

function sizeBox(element: HTMLElement, box: Box, canvas: number): void {
  element.style.width = `${(box.width / canvas) * 100}%`;
  element.style.height = `${(box.height / canvas) * 100}%`;
}

function placeBox(element: HTMLElement, box: Box, canvas: number): void {
  element.style.left = `${(box.left / canvas) * 100}%`;
  element.style.top = `${(box.top / canvas) * 100}%`;
  sizeBox(element, box, canvas);
}

/**
 * Returns the singing-pose image file that pairs with a character's still image file.
 */
export function singingFile(stillFile: string): string {
  return stillFile.replace(/(\.[^./]+)$/, '-sing$1');
}

function mustAskTiltPermission(): boolean {
  const orientationEvent = (globalThis as unknown as { DeviceOrientationEvent?: { requestPermission?: unknown } })
    .DeviceOrientationEvent;
  return typeof orientationEvent?.requestPermission === 'function';
}

function currentScreenAngle(): number {
  const orientationAngle = (screen as { orientation?: { angle?: unknown } }).orientation?.angle;
  if (typeof orientationAngle === 'number') return orientationAngle;
  const legacyAngle = (window as { orientation?: unknown }).orientation;
  return typeof legacyAngle === 'number' ? legacyAngle : 0;
}

/**
 * Builds the layered scene: window-masked backdrop and ground, pop-up props, hidden characters
 * that leap in from the rail, a written-name label kept inside the suitcase, and tilt parallax.
 * The window masks move with the suitcase; backdrop and ground keep their own depth inside them.
 * Characters either stand at the places of the manifest's animal layers (`fixed`) or form a row
 * laid out by the cast whose members slide to their new places as others come and go (`row`).
 */
export function createSceneView(manifest: SceneManifest, assetBase: string, cast: SceneCast): SceneView {
  const { canvas } = manifest;
  const rowPlacement = cast.placement.kind === 'row' ? cast.placement : null;
  const imageUrl = (file: string): string => `${assetBase}assets/${file}`;
  const stage = document.createElement('div');
  stage.className = 'kw-scene';
  const characters = new Map<CharacterId, CharacterParts>();
  const laidOut = new Set<CharacterId>();
  const props: HTMLElement[] = [];
  const parallaxTargets: ParallaxTarget[] = [];
  const propTimers: ReturnType<typeof setTimeout>[] = [];
  const suitcaseLayer = manifest.layers.find((layer) => layer.role === 'suitcase');
  const groundLayer = manifest.layers.find((layer) => layer.role === 'ground');
  let tapHandler: (character: CharacterId) => void = () => {};
  let hintedCharacter: CharacterId | null = null;
  let propsReveal: Promise<void> | null = null;
  let settlePropsReveal: (() => void) | null = null;
  let orientationListener: ((event: DeviceOrientationEvent) => void) | null = null;

  function createLayerElement(layer: SceneLayer, parentDepth = 0): HTMLElement {
    const element = createElement(`kw-layer kw-${layer.role}`, layer.id);
    placeBox(element, layer.box, canvas);
    element.append(createImage(imageUrl(layer.file)));
    parallaxTargets.push({ element, depth: layer.depth - parentDepth, maxShift: layer.maxShift });
    return element;
  }

  function createWindowLayer(layer: SceneLayer, maskFile: string): HTMLElement {
    const container = createElement('kw-window', layer.id);
    container.style.setProperty('--kw-mask', `url(${imageUrl(maskFile)})`);
    if (suitcaseLayer) {
      parallaxTargets.push({ element: container, depth: suitcaseLayer.depth, maxShift: suitcaseLayer.maxShift });
    }
    const inner = createLayerElement(layer, suitcaseLayer?.depth);
    delete inner.dataset.layerId;
    container.append(inner);
    return container;
  }

  function registerCharacter(wrapper: HTMLElement, character: CharacterId, box: Box): void {
    const singingPose = createImage(imageUrl(singingFile(cast.stillFile(character))));
    singingPose.className = 'kw-singing-pose';
    singingPose.style.opacity = '0';
    wrapper.hidden = true;
    wrapper.append(singingPose);
    wrapper.addEventListener('click', () => {
      if (!wrapper.hidden && characters.get(character)?.present) {
        tapHandler(character);
      }
    });
    characters.set(character, { wrapper, singingPose, box, present: false, motion: null, restingZIndex: '' });
  }

  function createAnimalLayer(layer: SceneLayer, animal: SceneAnimalId): HTMLElement {
    const wrapper = createLayerElement(layer);
    registerCharacter(wrapper, animal, layer.box);
    return wrapper;
  }

  function createCastLayer(): HTMLElement {
    const container = document.createElement('div');
    container.className = 'kw-cast';
    const inner = document.createElement('div');
    inner.className = 'kw-cast-stage';
    if (suitcaseLayer) {
      parallaxTargets.push({ element: container, depth: suitcaseLayer.depth, maxShift: suitcaseLayer.maxShift });
    }
    if (groundLayer) {
      parallaxTargets.push({
        element: inner,
        depth: groundLayer.depth - (suitcaseLayer?.depth ?? 0),
        maxShift: groundLayer.maxShift,
      });
    }
    for (const character of cast.characters) {
      const wrapper = createElement('kw-layer kw-animal', character);
      wrapper.append(createImage(imageUrl(cast.stillFile(character))));
      registerCharacter(wrapper, character, UNPLACED_BOX);
      inner.append(wrapper);
    }
    container.append(inner);
    return container;
  }

  for (const layer of manifest.layers) {
    if (layer.role === 'backdrop') {
      stage.append(createWindowLayer(layer, manifest.masks.lid));
    } else if (layer.role === 'ground') {
      stage.append(createWindowLayer(layer, manifest.masks.base));
    } else if (layer.role === 'animal' && layer.animal) {
      stage.append(createAnimalLayer(layer, layer.animal));
    } else {
      const element = createLayerElement(layer);
      if (layer.role === 'prop') {
        element.classList.add('kw-prop-hidden');
        props.push(element);
      }
      stage.append(element);
    }
  }
  if (rowPlacement) {
    stage.append(createCastLayer());
  }

  const nameLabel = document.createElement('div');
  nameLabel.className = 'kw-name-label';
  nameLabel.hidden = true;
  const nameFigure = document.createElement('span');
  nameFigure.className = 'kw-name-figure';
  const nameWord = document.createElement('span');
  nameWord.className = 'kw-name-word';
  const nameReading = document.createElement('span');
  nameReading.className = 'kw-name-reading';
  nameLabel.append(nameFigure, nameWord, nameReading);
  stage.append(nameLabel);
  const labelMinEdge = (suitcaseLayer?.box.left ?? 0) + LABEL_SUITCASE_INSET;
  const labelMaxEdge = (suitcaseLayer ? suitcaseLayer.box.left + suitcaseLayer.box.width : canvas) - LABEL_SUITCASE_INSET;

  function applyParallax(ratio: Point): void {
    const stageWidth = stage.getBoundingClientRect().width;
    const pixelsPerCanvasUnit = stageWidth / canvas;
    for (const { element, depth, maxShift } of parallaxTargets) {
      const maxShiftPx = maxShift === null ? null : maxShift * pixelsPerCanvasUnit;
      const { x, y } = parallaxOffset(ratio, depth, stageWidth, maxShiftPx);
      element.style.setProperty('translate', `${x}px ${y}px`);
    }
  }

  if (!mustAskTiltPermission()) {
    orientationListener = (event) => {
      applyParallax(tiltToRatio(event.gamma ?? 0, event.beta ?? 0, currentScreenAngle()));
    };
    window.addEventListener('deviceorientation', orientationListener);
  }

  const hint = createElement('kw-hint', 'hint');
  hint.hidden = true;
  hint.append(createImage(imageUrl(HINT_FILE)));
  delete hint.dataset.layerId;

  function placeHint(character: CharacterId, parts: CharacterParts): void {
    const { left, top, width } = hintPlacement(parts.box, cast.crop(character));
    hint.style.left = `${left}%`;
    hint.style.top = `${top}%`;
    hint.style.width = `${width}%`;
  }

  function relayout(newcomer?: CharacterId): void {
    if (!rowPlacement) return;
    nameLabel.hidden = true;
    for (const [character, slot] of rowPlacement.layout([...laidOut])) {
      const parts = characters.get(character);
      if (!parts) continue;
      parts.box = slot.box;
      if (character === hintedCharacter) placeHint(character, parts);
      parts.restingZIndex = slot.row === 'front' ? ROW_FRONT_Z_INDEX : ROW_BACK_Z_INDEX;
      if (parts.motion === null && character !== newcomer) {
        placeBox(parts.wrapper, slot.box, canvas);
        parts.wrapper.style.zIndex = parts.restingZIndex;
      } else {
        if (character === newcomer) parts.wrapper.classList.remove('kw-row-slide');
        sizeBox(parts.wrapper, slot.box, canvas);
      }
    }
  }

  function leap(parts: CharacterParts, rail: DOMRect, outward: boolean): Promise<void> {
    const stageBounds = stage.getBoundingClientRect();
    const start: Point = {
      x: ((rail.left - stageBounds.left) / (stageBounds.width || 1)) * 100,
      y: ((rail.top - stageBounds.top) / (stageBounds.height || 1)) * 100,
    };
    const { wrapper } = parts;
    wrapper.hidden = false;
    wrapper.classList.remove('kw-row-slide');
    wrapper.style.zIndex = '10';
    return new Promise((resolve) => {
      let startTime: number | null = null;
      const step = (now: number): void => {
        startTime ??= now;
        const progress = Math.min((now - startTime) / LEAP_DURATION_MS, 1);
        const end: Point = { x: (parts.box.left / canvas) * 100, y: (parts.box.top / canvas) * 100 };
        const position = leapPosition(outward ? 1 - progress : progress, start, end);
        wrapper.style.left = `${position.x}%`;
        wrapper.style.top = `${position.y}%`;
        wrapper.style.transform = `scale(${position.scale})`;
        if (progress < 1) {
          requestAnimationFrame(step);
          return;
        }
        wrapper.style.transform = '';
        wrapper.style.zIndex = parts.restingZIndex;
        if (rowPlacement) wrapper.classList.add('kw-row-slide');
        wrapper.hidden = outward;
        resolve();
      };
      requestAnimationFrame(step);
    });
  }

  function enqueue(parts: CharacterParts, move: () => Promise<void>): Promise<void> {
    const queued = parts.motion ? parts.motion.then(move) : move();
    parts.motion = queued;
    void queued.then(() => {
      if (parts.motion === queued) parts.motion = null;
    });
    return queued;
  }

  return {
    element: stage,
    revealProps() {
      propsReveal ??= new Promise((resolve) => {
        settlePropsReveal = resolve;
        props.forEach((prop, index) => {
          propTimers.push(setTimeout(() => prop.classList.add('kw-prop-up'), index * PROP_STAGGER_MS));
        });
        const lastPropEnd = props.length ? (props.length - 1) * PROP_STAGGER_MS + PROP_POP_MS : 0;
        propTimers.push(setTimeout(resolve, lastPropEnd));
      });
      return propsReveal;
    },
    showCharacter(character, from) {
      const parts = characters.get(character);
      if (!parts) {
        return Promise.resolve();
      }
      if (!parts.present) {
        parts.present = true;
        laidOut.add(character);
        relayout(character);
        return enqueue(parts, () => leap(parts, from, false));
      }
      return parts.motion ?? Promise.resolve();
    },
    hideCharacter(character, to) {
      const parts = characters.get(character);
      if (!parts) {
        return Promise.resolve();
      }
      if (parts.present) {
        parts.present = false;
        return enqueue(parts, async () => {
          await leap(parts, to, true);
          if (!parts.present) {
            laidOut.delete(character);
            relayout();
          }
        });
      }
      return parts.motion ?? Promise.resolve();
    },
    setSinging(character, singing) {
      const parts = characters.get(character);
      if (parts) {
        parts.wrapper.classList.toggle('kw-singing', singing);
        parts.singingPose.style.opacity = singing ? '1' : '0';
      }
    },
    showHint(character) {
      const parts = characters.get(character);
      if (!parts?.present) {
        hint.hidden = true;
        hintedCharacter = null;
        return;
      }
      hintedCharacter = character;
      placeHint(character, parts);
      parts.wrapper.append(hint);
      hint.hidden = false;
    },
    hideHint() {
      hint.hidden = true;
      hintedCharacter = null;
    },
    showLabel(character, label) {
      const parts = characters.get(character);
      if (!parts) return;
      nameFigure.textContent = label.figure ?? '';
      nameFigure.hidden = label.figure === null;
      nameWord.textContent = label.word;
      nameReading.textContent = label.reading ?? '';
      nameReading.hidden = label.reading === null;
      nameLabel.hidden = false;
      const anchor = labelAnchor(parts.box, cast.crop(character), LABEL_GAP);
      const stageWidth = stage.offsetWidth;
      const labelWidth = stageWidth ? (nameLabel.offsetWidth / stageWidth) * canvas : 0;
      const centerX = labelCenterX(anchor.x, labelWidth, labelMinEdge, labelMaxEdge);
      nameLabel.style.left = `${(centerX / canvas) * 100}%`;
      nameLabel.style.top = `${(anchor.y / canvas) * 100}%`;
    },
    hideLabel() {
      nameLabel.hidden = true;
    },
    onCharacterTap(handler) {
      tapHandler = handler;
    },
    dispose() {
      if (orientationListener) {
        window.removeEventListener('deviceorientation', orientationListener);
        orientationListener = null;
      }
      propTimers.forEach(clearTimeout);
      propTimers.length = 0;
      settlePropsReveal?.();
    },
  };
}
