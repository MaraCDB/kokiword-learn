import { describe, expect, it, vi } from 'vitest';
import { NUMBER_IDS, digitColor } from '../content/numbers';
import { SUITCASES } from '../suitcases';
import { createLayout } from './layout';

const [PARCO, TEATRO] = SUITCASES;

function mountLayout(content = PARCO) {
  const root = document.createElement('div');
  const onEvent = vi.fn();
  const onHome = vi.fn();
  const layout = createLayout(root, document.createElement('div'), content, onEvent, onHome);
  return { root, layout, onEvent, onHome };
}

function normalizedColor(color: string): string {
  const probe = document.createElement('div');
  probe.style.color = color;
  return probe.style.color;
}

describe('createLayout', () => {
  it('gives the parco 5 image icons named in Italian', () => {
    const { root } = mountLayout(PARCO);
    const icons = [...root.querySelectorAll<HTMLElement>('.kw-icon')];
    expect(icons).toHaveLength(5);
    expect(icons.every((icon) => icon.querySelector('img') !== null)).toBe(true);
    expect(icons.map((icon) => icon.getAttribute('aria-label'))).toEqual(['gatto', 'cane', 'mucca', 'cavallo', 'uccello']);
    expect(root.querySelector('.kw-rail-digits')).toBeNull();
  });

  it('gives the teatro 10 digit icons coloured like their numbers', () => {
    const { root } = mountLayout(TEATRO);
    const icons = [...root.querySelectorAll<HTMLElement>('.kw-icon')];
    expect(icons.map((icon) => icon.textContent)).toEqual(['1', '2', '3', '4', '5', '6', '7', '8', '9', '10']);
    NUMBER_IDS.forEach((id, index) => {
      expect(icons[index].style.color).toBe(normalizedColor(digitColor(id)));
    });
    expect(icons[2].getAttribute('aria-label')).toBe('tre');
    expect(root.querySelector('.kw-rail-right')?.classList.contains('kw-rail-digits')).toBe(true);
  });

  it('sends the tapped icon to the controller', () => {
    const { root, onEvent } = mountLayout(TEATRO);
    root.querySelectorAll<HTMLElement>('.kw-icon')[4].click();
    expect(onEvent).toHaveBeenCalledWith({ type: 'tapIcon', character: 'n5' });
  });

  it('puts a home button above the flags that calls onHome', () => {
    const { root, onHome } = mountLayout(TEATRO);
    const home = root.querySelector<HTMLElement>('.kw-rail-left > .kw-home-button');
    expect(home?.getAttribute('aria-label')).toBe('Torna alle valigie');
    expect(home?.nextElementSibling?.classList.contains('kw-flag')).toBe(true);
    expect(home?.querySelector('svg')).not.toBeNull();
    home?.click();
    expect(onHome).toHaveBeenCalledTimes(1);
  });

  it('shows the closed image of the suitcase', () => {
    expect(mountLayout(TEATRO).root.querySelector('.kw-closed img')?.getAttribute('src')).toContain('suitcases/teatro-closed.webp');
    expect(mountLayout(PARCO).root.querySelector('.kw-closed img')?.getAttribute('src')).toContain('assets/suitcase-closed.webp');
  });

  it('marks and unmarks placed icons and returns the icon rect', () => {
    const { root, layout } = mountLayout(TEATRO);
    const icon = root.querySelectorAll<HTMLElement>('.kw-icon')[0];
    layout.rails.markPlaced('n1');
    expect(icon.classList.contains('kw-icon-placed')).toBe(true);
    layout.rails.markUnplaced('n1');
    expect(icon.classList.contains('kw-icon-placed')).toBe(false);
    expect(layout.rails.iconRect('n1')).toEqual(icon.getBoundingClientRect());
  });
});
