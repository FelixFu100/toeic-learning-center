import { GrammarChapter } from '../types/models';
import { GRAMMAR_CHAPTERS_PART_1 } from './grammarLessonsPart1';
import { GRAMMAR_CHAPTERS_PART_2 } from './grammarLessonsPart2';

export const GRAMMAR_CHAPTERS: GrammarChapter[] = [
  ...GRAMMAR_CHAPTERS_PART_1,
  ...GRAMMAR_CHAPTERS_PART_2,
];
