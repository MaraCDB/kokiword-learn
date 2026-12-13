import type { Box } from '../scene/box';
import geometry from './quiz-suitcase.json';

export interface QuizSuitcaseGeometry {
  closed: { width: number; height: number };
  open: { width: number; height: number; lid: Box; stage: Box; frontTop: number };
}

export const QUIZ_SUITCASE: QuizSuitcaseGeometry = geometry;

export const QUIZ_ASSETS = {
  closed: 'quiz/closed.webp',
  question: 'quiz/closed-question.webp',
  open: 'quiz/open.webp',
  front: 'quiz/open-front.webp',
} as const;
