export type QuizIconName = 'ear' | 'drawing' | 'abc' | 'flag' | 'repeat' | 'again' | 'question';

interface IconShape {
  path?: string;
  text?: string;
  fontSize?: number;
  baseline?: number;
  filled: boolean;
}

const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';

const ICON_SHAPES: Record<QuizIconName, readonly IconShape[]> = {
  ear: [
    { path: 'M7 9.5a5.5 5.5 0 0 1 11 0c0 3.2-2.6 4.2-3.6 6.3-.9 2-1.4 4.2-4 4.2A2.6 2.6 0 0 1 7.8 17.4', filled: false },
    { path: 'M10.4 9.6a2.1 2.1 0 0 1 4.2 0c0 1.3-1 2-2.1 2.5', filled: false },
  ],
  drawing: [
    { path: 'M3 5h18v14H3z', filled: false },
    { path: 'M3.5 17.5l5-5.5 4 4 3-3 5 4.5', filled: false },
    { path: 'M17.5 7.2a1.8 1.8 0 1 1 0 3.6 1.8 1.8 0 0 1 0-3.6z', filled: true },
  ],
  abc: [{ text: 'ABC', filled: true }],
  flag: [
    { path: 'M5 21V3', filled: false },
    { path: 'M5 4c3-1.6 5 1.6 8 0s4.4-1 6.5 0v8.5c-2.1-1-3.5-1.6-6.5 0s-5-1.6-8 0z', filled: true },
  ],
  repeat: [
    { path: 'M3.5 9h4l5-4v14l-5-4h-4z', filled: true },
    { path: 'M15.5 9a4 4 0 0 1 0 6', filled: false },
    { path: 'M18 6.5a7.5 7.5 0 0 1 0 11', filled: false },
  ],
  again: [
    { path: 'M19 12a7 7 0 1 1-2.1-5', filled: false },
    { path: 'M20.5 3.5v6.5h-6.5z', filled: true },
  ],
  question: [{ text: '?', fontSize: 20, baseline: 19, filled: true }],
};

function createShape({ path, text, fontSize = 9.5, baseline = 16, filled }: IconShape): SVGElement {
  const shape = document.createElementNS(SVG_NAMESPACE, text === undefined ? 'path' : 'text');
  if (path !== undefined) shape.setAttribute('d', path);
  if (text !== undefined) {
    shape.textContent = text;
    shape.setAttribute('x', '12');
    shape.setAttribute('y', String(baseline));
    shape.setAttribute('text-anchor', 'middle');
    shape.setAttribute('font-size', String(fontSize));
    shape.setAttribute('font-weight', '900');
  }
  shape.setAttribute('fill', filled ? 'currentColor' : 'none');
  if (!filled) {
    shape.setAttribute('stroke', 'currentColor');
    shape.setAttribute('stroke-width', '2.4');
    shape.setAttribute('stroke-linecap', 'round');
    shape.setAttribute('stroke-linejoin', 'round');
  }
  return shape;
}

/** Builds a quiz icon as a 24x24 inline SVG drawn in the current text colour, hidden from screen readers. */
export function createQuizIcon(name: QuizIconName): SVGSVGElement {
  const svg = document.createElementNS(SVG_NAMESPACE, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.classList.add('kw-quiz-icon');
  svg.append(...ICON_SHAPES[name].map(createShape));
  return svg;
}
