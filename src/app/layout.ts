import { ANIMAL_IDS, ANIMAL_NAMES } from '../content/animals';
import type { CharacterId } from '../content/characters';
import { FOREST_SOUND_CREDITS, SEA_SOUND_CREDITS, SOUND_CREDITS, type SoundCredit } from '../content/credits';
import { FOREST_ANIMAL_IDS, FOREST_ANIMAL_NAMES } from '../content/forest-animals';
import { LANGUAGE_CODES, LANGUAGES, type LanguageCode } from '../content/languages';
import { SEA_ANIMAL_IDS, SEA_ANIMAL_NAMES } from '../content/sea-animals';
import type { GameEvent } from '../game/state';
import type { SuitcaseContent } from '../suitcases/types';
import type { Rails } from './controller';

export interface Layout {
  frame: HTMLElement;
  stage: HTMLElement;
  closed: HTMLElement;
  rails: Rails;
}

function element<Tag extends keyof HTMLElementTagNameMap>(
  tag: Tag,
  className: string,
  text?: string,
): HTMLElementTagNameMap[Tag] {
  const created = document.createElement(tag);
  created.className = className;
  if (text !== undefined) created.textContent = text;
  return created;
}

function image(url: string): HTMLImageElement {
  const created = document.createElement('img');
  created.src = url;
  created.alt = '';
  created.draggable = false;
  return created;
}

/** Builds the notice that asks to turn the phone to landscape, shown only on touch devices held in portrait. */
export function createRotateNotice(): HTMLElement {
  const notice = element('div', 'kw-rotate');
  notice.append(element('div', 'kw-phone'), element('p', 'kw-rotate-text', 'Gira il telefono'));
  return notice;
}

function creditLine(animalName: string, credit: SoundCredit): string {
  return `${animalName}: ${credit.title}, ${credit.author}, ${credit.license} (${credit.licenseUrl}), ${credit.url}`;
}

function createCredits(): { button: HTMLButtonElement; dialog: HTMLDialogElement } {
  const button = element('button', 'kw-credits-button', 'i');
  button.type = 'button';
  button.setAttribute('aria-label', 'Crediti');

  const dialog = element('dialog', 'kw-credits');
  const list = element('ul', 'kw-credits-list');
  for (const animal of ANIMAL_IDS) {
    list.append(element('li', 'kw-credit', creditLine(ANIMAL_NAMES[animal].it, SOUND_CREDITS[animal])));
  }
  for (const animal of FOREST_ANIMAL_IDS) {
    const credit = FOREST_SOUND_CREDITS[animal];
    if (credit) list.append(element('li', 'kw-credit', creditLine(FOREST_ANIMAL_NAMES[animal].it, credit)));
  }
  for (const animal of SEA_ANIMAL_IDS) {
    list.append(element('li', 'kw-credit', creditLine(SEA_ANIMAL_NAMES[animal].it, SEA_SOUND_CREDITS[animal])));
  }
  const close = element('button', 'kw-credits-close', 'OK');
  close.type = 'button';
  close.setAttribute('aria-label', 'Chiudi');
  close.addEventListener('click', () => dialog.close());
  dialog.append(
    element('h2', 'kw-credits-title', 'Crediti'),
    list,
    element('p', 'kw-credits-note', "Suoni modificati: tagliati, normalizzati e convertiti in MP3. Le versioni modificate sono distribuite con la stessa licenza dell'originale."),
    element('p', 'kw-credits-voices', 'Voci: Google (Chrome)'),
    close,
  );
  button.addEventListener('click', () => dialog.showModal());
  return { button, dialog };
}

const HOME_ICON_PATH = 'M12 3 2 12h3v8h5v-5h4v5h5v-8h3z';

/** Builds the round home button that calls `onHome` when tapped. */
export function createHomeButton(onHome: () => void): HTMLButtonElement {
  const button = element('button', 'kw-home-button');
  button.type = 'button';
  button.setAttribute('aria-label', 'Torna alle valigie');
  const svgNamespace = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNamespace, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(svgNamespace, 'path');
  path.setAttribute('d', HOME_ICON_PATH);
  svg.append(path);
  button.append(svg);
  button.addEventListener('click', onHome);
  return button;
}

/** Builds the round rail button of a character: its image, or its coloured digit for numbers. */
export function createRailIcon(content: SuitcaseContent, character: CharacterId): HTMLButtonElement {
  const icon = element('button', 'kw-icon');
  icon.type = 'button';
  icon.setAttribute('aria-label', content.ariaName(character));
  const railIcon = content.icon(character);
  if (railIcon.kind === 'image') {
    icon.append(image(`${import.meta.env.BASE_URL}assets/${railIcon.file}`));
  } else {
    icon.textContent = railIcon.text;
    icon.style.color = railIcon.color;
  }
  return icon;
}

function createRails(
  content: SuitcaseContent,
  onEvent: (event: GameEvent) => void,
  onHome: () => void,
): {
  left: HTMLElement;
  right: HTMLElement;
  rails: Rails;
} {
  const left = element('div', 'kw-rail kw-rail-left');
  const right = element('div', 'kw-rail kw-rail-right');
  const flags = new Map<LanguageCode, HTMLButtonElement>();
  const icons = new Map<CharacterId, HTMLButtonElement>();

  left.append(createHomeButton(onHome));
  for (const code of LANGUAGE_CODES) {
    const flag = element('button', 'kw-flag');
    flag.type = 'button';
    flag.setAttribute('aria-label', LANGUAGES[code].label);
    flag.append(image(`${import.meta.env.BASE_URL}assets/flags/${code}.webp`));
    flag.addEventListener('click', () => onEvent({ type: 'tapFlag', language: code }));
    flags.set(code, flag);
    left.append(flag);
  }
  for (const character of content.cast.characters) {
    const icon = createRailIcon(content, character);
    icon.addEventListener('click', () => onEvent({ type: 'tapIcon', character }));
    icons.set(character, icon);
    right.append(icon);
  }
  if (content.cast.characters.some((character) => content.icon(character).kind === 'digit')) {
    right.classList.add('kw-rail-digits');
  }

  const rails: Rails = {
    setLanguage(selected) {
      for (const [code, flag] of flags) flag.classList.toggle('kw-flag-selected', code === selected);
    },
    markPlaced(character) {
      icons.get(character)?.classList.add('kw-icon-placed');
    },
    markUnplaced(character) {
      icons.get(character)?.classList.remove('kw-icon-placed');
    },
    iconRect(character) {
      const icon = icons.get(character);
      if (!icon) {
        throw new Error(`No icon for ${character}`);
      }
      return icon.getBoundingClientRect();
    },
  };
  return { left, right, rails };
}

/**
 * Builds the 16:9 frame with the home button and flag rail, the stage holding the scene and the
 * closed suitcase of the given content, the character rail and the credits.
 */
export function createLayout(
  root: HTMLElement,
  sceneElement: HTMLElement,
  content: SuitcaseContent,
  onEvent: (event: GameEvent) => void,
  onHome: () => void,
): Layout {
  const { left, right, rails } = createRails(content, onEvent, onHome);
  const stage = element('div', 'kw-stage');
  const closed = element('div', 'kw-closed');
  closed.append(image(`${import.meta.env.BASE_URL}assets/${content.closedImage}`));
  stage.append(sceneElement, closed);

  const credits = createCredits();
  const frame = element('div', 'kw-frame');
  frame.append(left, stage, right, credits.button, credits.dialog);
  root.append(frame);
  return { frame, stage, closed, rails };
}
