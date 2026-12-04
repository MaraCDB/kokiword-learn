import { ANIMAL_IDS, ANIMAL_NAMES } from '../content/animals';
import type { CharacterId } from '../content/characters';
import { SOUND_CREDITS } from '../content/credits';
import { LANGUAGE_CODES, LANGUAGES, type LanguageCode } from '../content/languages';
import type { GameEvent } from '../game/state';
import type { SuitcaseContent } from '../suitcases/types';
import type { Rails } from './controller';

const WELCOME_SPOTS: readonly (readonly [number, number])[] = [
  [5, 8],
  [70, 6],
  [2, 62],
  [30, 22],
  [36, 4],
  [83, 66],
];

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

function createWelcomes(): HTMLElement {
  const layer = element('div', 'kw-welcomes');
  LANGUAGE_CODES.forEach((code, index) => {
    const language = LANGUAGES[code];
    const label = element('span', 'kw-welcome', language.welcome);
    label.style.color = language.color;
    label.style.left = `${WELCOME_SPOTS[index][0]}%`;
    label.style.top = `${WELCOME_SPOTS[index][1]}%`;
    label.style.setProperty('--dx', `${(index % 2 ? -1 : 1) * (2 + index)}cqw`);
    label.style.setProperty('--dy', `${((index % 3) - 1) * 3}cqw`);
    label.style.setProperty('--duration', `${3 + index * 0.45}s`);
    layer.append(label);
  });
  return layer;
}

function createRotateNotice(): HTMLElement {
  const notice = element('div', 'kw-rotate');
  notice.append(element('div', 'kw-phone'), element('p', 'kw-rotate-text', 'Gira il telefono'));
  return notice;
}

function createCredits(): { button: HTMLButtonElement; dialog: HTMLDialogElement } {
  const button = element('button', 'kw-credits-button', 'i');
  button.type = 'button';
  button.setAttribute('aria-label', 'Crediti');

  const dialog = element('dialog', 'kw-credits');
  const list = element('ul', 'kw-credits-list');
  for (const animal of ANIMAL_IDS) {
    const credit = SOUND_CREDITS[animal];
    list.append(element('li', 'kw-credit', `${ANIMAL_NAMES[animal].it}: ${credit.title}, ${credit.author}, ${credit.license} (${credit.licenseUrl}), ${credit.url}`));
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

function createHomeButton(onHome: () => void): HTMLButtonElement {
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

function createRailIcon(content: SuitcaseContent, character: CharacterId): HTMLButtonElement {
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
  rails.setLanguage('it');
  return { left, right, rails };
}

/**
 * Builds the 16:9 frame with the home button and flag rail, the stage holding the scene and the
 * closed suitcase of the given content, the character rail, the portrait notice and the credits.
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
  const closed = element('button', 'kw-closed');
  closed.type = 'button';
  closed.setAttribute('aria-label', 'Apri la valigia');
  closed.append(image(`${import.meta.env.BASE_URL}assets/${content.closedImage}`));
  stage.append(sceneElement, closed);

  const credits = createCredits();
  const frame = element('div', 'kw-frame');
  frame.append(createWelcomes(), left, stage, right, credits.button, credits.dialog);
  root.append(frame, createRotateNotice());
  return { frame, stage, closed, rails };
}
