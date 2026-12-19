import { GrammarQuestion } from '../types/models';
import { DIAGNOSTIC_QUESTIONS } from './grammarQuestionsDiagnostic';
import { VARIATION_QUESTIONS } from './grammarQuestionsVariation';

export const GRAMMAR_QUESTION_BANK: GrammarQuestion[] = [
  ...DIAGNOSTIC_QUESTIONS,
  ...VARIATION_QUESTIONS,
];

export { DIAGNOSTIC_QUESTIONS, VARIATION_QUESTIONS };
