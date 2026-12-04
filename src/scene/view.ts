import type { AnimalId } from '../content/animals';
import type { CharacterLabel } from '../content/characters';
import animalCrops from './animal-crops.json';
import type { Box } from './box';
import { labelAnchor, labelCenterX } from './label';
import type { SceneLayer, SceneManifest } from './manifest';
import { leapPosition, parallaxOffset, tiltToRatio, type Point } from './motion';
import './scene.css';

export interface SceneView {
  element: HTMLElement;
  revealProps(): Promise<void>;
  showAnimal(animal: AnimalId, from: DOMRect): Promise<void>;
  hideAnimal(animal: AnimalId, to: DOMRect): Promise<void>;
  setSinging(animal: AnimalId, singing: boolean): void;
  showLabel(animal: AnimalId, label: CharacterLabel): void;
  hideLabel(): void;
  onAnimalTap(handler: (animal: AnimalId) => void): void;
}

interface AnimalParts {
  wrapper: HTMLElement;
  singingPose: HTMLImageElement;
  box: Box;
  present: boolean;
  motion: Promise<void> | null;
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

function placeBox(element: HTMLElement, box: Box, canvas: number): void {
  element.style.left = `${(box.left / canvas) * 100}%`;
  element.style.top = `${(box.top / canvas) * 100}%`;
  element.style.width = `${(box.width / canvas) * 100}%`;
  element.style.height = `${(box.height / canvas) * 100}%`;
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
 * Builds the layered scene: window-masked backdrop and ground, pop-up props, hidden animals
 * that leap in from the rail, a written-name label kept inside the suitcase, and tilt parallax.
 * The window masks move with the suitcase; backdrop and ground keep their own depth inside them.
 */
export function createSceneView(manifest: SceneManifest, assetBase: string): SceneView {
  const { canvas } = manifest;
  const imageUrl = (file: string): string => `${assetBase}assets/${file}`;
  const stage = document.createElement('div');
  stage.className = 'kw-scene';
  const animals = new Map<AnimalId, AnimalParts>();
  const props: HTMLElement[] = [];
  const parallaxTargets: ParallaxTarget[] = [];
  const suitcaseLayer = manifest.layers.find((layer) => layer.role === 'suitcase');
  let tapHandler: (animal: AnimalId) => void = () => {};
  let propsReveal: Promise<void> | null = null;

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

  function createAnimalLayer(layer: SceneLayer, animal: AnimalId): HTMLElement {
    const wrapper = createLayerElement(layer);
    const singingPose = createImage(imageUrl(`animals/${animal}-sing.webp`));
    singingPose.className = 'kw-singing-pose';
    singingPose.style.opacity = '0';
    wrapper.hidden = true;
    wrapper.append(singingPose);
    wrapper.addEventListener('click', () => {
      if (!wrapper.hidden && animals.get(animal)?.present) {
        tapHandler(animal);
      }
    });
    animals.set(animal, { wrapper, singingPose, box: layer.box, present: false, motion: null });
    return wrapper;
  }

  for (const layer of manifest.layers) {
    if (layer.role === 'backdrop') {
      stage.append(createWindowLayer(layer, 'scene/window-lid.png'));
    } else if (layer.role === 'ground') {
      stage.append(createWindowLayer(layer, 'scene/window-base.png'));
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

  const nameLabel = document.createElement('div');
  nameLabel.className = 'kw-name-label';
  nameLabel.hidden = true;
  const nameWord = document.createElement('span');
  nameWord.className = 'kw-name-word';
  const nameReading = document.createElement('span');
  nameReading.className = 'kw-name-reading';
  nameLabel.append(nameWord, nameReading);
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
    window.addEventListener('deviceorientation', (event) => {
      applyParallax(tiltToRatio(event.gamma ?? 0, event.beta ?? 0, currentScreenAngle()));
    });
  }

  function leap(parts: AnimalParts, rail: DOMRect, outward: boolean): Promise<void> {
    const stageBounds = stage.getBoundingClientRect();
    const start: Point = {
      x: ((rail.left - stageBounds.left) / (stageBounds.width || 1)) * 100,
      y: ((rail.top - stageBounds.top) / (stageBounds.height || 1)) * 100,
    };
    const end: Point = { x: (parts.box.left / canvas) * 100, y: (parts.box.top / canvas) * 100 };
    const { wrapper } = parts;
    wrapper.hidden = false;
    wrapper.style.zIndex = '10';
    return new Promise((resolve) => {
      let startTime: number | null = null;
      const step = (now: number): void => {
        startTime ??= now;
        const progress = Math.min((now - startTime) / LEAP_DURATION_MS, 1);
        const position = leapPosition(outward ? 1 - progress : progress, start, end);
        wrapper.style.left = `${position.x}%`;
        wrapper.style.top = `${position.y}%`;
        wrapper.style.transform = `scale(${position.scale})`;
        if (progress < 1) {
          requestAnimationFrame(step);
          return;
        }
        wrapper.style.transform = '';
        wrapper.style.zIndex = '';
        wrapper.hidden = outward;
        resolve();
      };
      requestAnimationFrame(step);
    });
  }

  function enqueue(parts: AnimalParts, move: () => Promise<void>): Promise<void> {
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
        props.forEach((prop, index) => {
          setTimeout(() => prop.classList.add('kw-prop-up'), index * PROP_STAGGER_MS);
        });
        const lastPropEnd = props.length ? (props.length - 1) * PROP_STAGGER_MS + PROP_POP_MS : 0;
        setTimeout(resolve, lastPropEnd);
      });
      return propsReveal;
    },
    showAnimal(animal, from) {
      const parts = animals.get(animal);
      if (!parts) {
        return Promise.resolve();
      }
      if (!parts.present) {
        parts.present = true;
        return enqueue(parts, () => leap(parts, from, false));
      }
      return parts.motion ?? Promise.resolve();
    },
    hideAnimal(animal, to) {
      const parts = animals.get(animal);
      if (!parts) {
        return Promise.resolve();
      }
      if (parts.present) {
        parts.present = false;
        return enqueue(parts, () => leap(parts, to, true));
      }
      return parts.motion ?? Promise.resolve();
    },
    setSinging(animal, singing) {
      const parts = animals.get(animal);
      if (parts) {
        parts.singingPose.style.opacity = singing ? '1' : '0';
      }
    },
    showLabel(animal, label) {
      const parts = animals.get(animal);
      if (!parts) return;
      nameWord.textContent = label.word;
      nameReading.textContent = label.reading ?? '';
      nameReading.hidden = label.reading === null;
      nameLabel.hidden = false;
      const anchor = labelAnchor(parts.box, animalCrops[animal], LABEL_GAP);
      const stageWidth = stage.offsetWidth;
      const labelWidth = stageWidth ? (nameLabel.offsetWidth / stageWidth) * canvas : 0;
      const centerX = labelCenterX(anchor.x, labelWidth, labelMinEdge, labelMaxEdge);
      nameLabel.style.left = `${(centerX / canvas) * 100}%`;
      nameLabel.style.top = `${(anchor.y / canvas) * 100}%`;
    },
    hideLabel() {
      nameLabel.hidden = true;
    },
    onAnimalTap(handler) {
      tapHandler = handler;
    },
  };
}
