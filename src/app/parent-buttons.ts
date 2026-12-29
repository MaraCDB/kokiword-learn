import './parent-buttons.css';

export const LONG_PRESS_MS = 2000;
export const LAB_URL = 'https://lab.maramelchiori.it/';
export const SITE_URL = 'https://maramelchiori.it/';

const PRESSING_CLASS = 'kw-pressing';
const ARMED_CLASS = 'kw-armed';

export interface ParentButtonsDeps {
  openWindow(url: string, target: string, features: string): void;
  navigate(url: string): void;
}

const RING =
  '<svg class="kw-parent-ring" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="22" pathLength="100"/></svg>';
const LAB_ICON =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 11h18M3 20h18M5 5h5v6H5zM14 11V4M18 11V4M6 20v-5M10 20v-5M14 15h5v5h-5z"/></svg>';
const SITE_ICON =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.2 3 14.8 0 18M12 3c-3 3.2-3 14.8 0 18"/></svg>';

/**
 * Runs the action when the button is released after being held for the full duration. The pressing class
 * shows the ring filling, the armed class marks the full ring. Leaving the button, a cancelled pointer or
 * an early release cancel the hold. The action runs inside the release handler so browsers treat it as a user gesture.
 */
export function holdToActivate(button: HTMLElement, onActivate: () => void, holdMs: number = LONG_PRESS_MS): void {
  let armTimer: ReturnType<typeof setTimeout> | undefined;

  function cancelHold(): void {
    clearTimeout(armTimer);
    button.classList.remove(PRESSING_CLASS, ARMED_CLASS);
  }

  button.addEventListener('pointerdown', (event) => {
    if (button.hasPointerCapture?.(event.pointerId)) button.releasePointerCapture(event.pointerId);
    cancelHold();
    button.classList.add(PRESSING_CLASS);
    armTimer = setTimeout(() => button.classList.add(ARMED_CLASS), holdMs);
  });
  button.addEventListener('pointerup', () => {
    const wasArmed = button.classList.contains(ARMED_CLASS);
    cancelHold();
    if (wasArmed) onActivate();
  });
  button.addEventListener('pointerleave', cancelHold);
  button.addEventListener('pointercancel', cancelHold);
  button.addEventListener('contextmenu', (event) => event.preventDefault());
}

function createParentButton(className: string, label: string, icon: string, onActivate: () => void): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = `kw-parent-button ${className}`;
  button.setAttribute('aria-label', label);
  button.innerHTML = icon + RING;
  holdToActivate(button, onActivate);
  return button;
}

/**
 * Builds the two small buttons for parents, a link back to the Lab and a link to Mara's site, each opened only by holding it pressed.
 */
export function createParentButtons(deps: ParentButtonsDeps): HTMLElement {
  const container = document.createElement('div');
  container.className = 'kw-parent-buttons';
  const labButton = createParentButton('kw-parent-lab', 'Torna al Lab, tieni premuto', LAB_ICON, () => deps.navigate(LAB_URL));
  const siteButton = createParentButton('kw-parent-site', 'Sito di Mara, tieni premuto', SITE_ICON, () =>
    deps.openWindow(SITE_URL, '_blank', 'noopener'),
  );
  container.append(labButton, siteButton);
  return container;
}
