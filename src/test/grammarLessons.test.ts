import { describe, expect, it } from 'vitest';
import { GRAMMAR_CHAPTERS } from '../data/grammarLessons';
import { DIAGNOSTIC_QUESTIONS, GRAMMAR_QUESTION_BANK } from '../data/grammarQuestionBank';
import {
  computeNextGrammarSrs,
  computeTopicMasteryList,
  selectAdaptiveGrammarQuestions,
} from '../services/grammarAdaptiveEngine';
import { GrammarAttempt } from '../types/models';

describe('Personalized Grammar Curriculum, 30-Q Diagnostic & Adaptive Engine', () => {
  it('orders 11 chapters by Felix weakness priority (P1 -> P2 -> P3) with valid scenes and quizzes', () => {
    expect(GRAMMAR_CHAPTERS).toHaveLength(11);
    expect(GRAMMAR_CHAPTERS[0].id).toBe('gram-03-nouns-countability');
    expect(GRAMMAR_CHAPTERS[0].priority).toBe(1);
    expect(GRAMMAR_CHAPTERS[1].wordFamilies?.length).toBeGreaterThanOrEqual(4);

    for (const ch of GRAMMAR_CHAPTERS) {
      expect(ch.scenes.length).toBeGreaterThanOrEqual(2);
      expect(ch.miniQuiz).toHaveLength(3);
      for (const q of ch.miniQuiz) {
        expect(q.options.some((o) => o.key === q.correctKey)).toBe(true);
      }
    }
  });

  it('matches exact 30-question diagnostic distribution and complete Section-9 explanations', () => {
    expect(DIAGNOSTIC_QUESTIONS).toHaveLength(30);
    expect(GRAMMAR_QUESTION_BANK).toHaveLength(42);

    const countByTopic = (topicId: string) =>
      DIAGNOSTIC_QUESTIONS.filter((q) => q.topicId === topicId).length;

    expect(countByTopic('gram-03-nouns-countability')).toBe(6);
    expect(countByTopic('gram-05-parts-of-speech')).toBe(5);
    expect(countByTopic('gram-07-verb-tenses')).toBe(5);
    expect(countByTopic('gram-08-passive-voice')).toBe(4);
    expect(countByTopic('gram-04-subject-verb-agreement')).toBe(3);
    expect(countByTopic('gram-06-participle-adjectives')).toBe(3);
    expect(countByTopic('gram-10-conjunctions-prepositions')).toBe(2);
    expect(
      countByTopic('gram-02-gerunds-infinitives') + countByTopic('gram-01-relative-pronouns'),
    ).toBe(2);

    for (const q of GRAMMAR_QUESTION_BANK) {
      expect(q.completedSentenceEn.length).toBeGreaterThan(10);
      expect(q.translationZh.length).toBeGreaterThan(4);
      expect(q.grammarFormula.length).toBeGreaterThan(3);
      expect(q.structureAnalysisZh.length).toBeGreaterThan(5);
      expect(q.nextTimeStrategyZh.length).toBeGreaterThan(5);
      expect(Object.keys(q.distractorReasons)).toEqual(['A', 'B', 'C', 'D']);
    }
  });

  it('enforces anti-inflation mastery rule and Day 1/3/7/14/30/60 SRS intervals', () => {
    // 1 single correct attempt must remain "待診斷", NOT mastered
    const oneAttempt: GrammarAttempt[] = [
      {
        id: 'a1',
        userId: 'u1',
        questionId: 'diag-01',
        topicId: 'gram-03-nouns-countability',
        subPoint: 'equipment',
        difficulty: '基礎',
        selectedKey: 'C',
        isCorrect: true,
        confidence: 'high',
        usedHint: false,
        timeSpentMs: 8000,
        mode: 'diagnostic',
        taipeiDate: '2026-12-19',
        attemptedAt: '2026-12-19T08:00:00Z',
      },
    ];
    const mastery1 = computeTopicMasteryList(GRAMMAR_CHAPTERS, oneAttempt, [], [], new Set());
    const nounSummary = mastery1.find((m) => m.topicId === 'gram-03-nouns-countability')!;
    expect(nounSummary.mapStatus).toBe('待診斷');
    expect(nounSummary.weightedScore).toBeNull();

    // SRS progression & lapse reset
    const now = new Date('2026-12-19T08:00:00Z');
    const s1 = computeNextGrammarSrs(undefined, 'u1', 'gram-03-nouns-countability', true, now);
    expect(s1.intervalIndex).toBe(0); // Day 1
    const s2 = computeNextGrammarSrs(s1, 'u1', 'gram-03-nouns-countability', true, now);
    expect(s2.intervalIndex).toBe(1); // Day 3
    const sLapse = computeNextGrammarSrs(s2, 'u1', 'gram-03-nouns-countability', false, now);
    expect(sLapse.intervalIndex).toBe(0); // Reset to Day 1
    expect(sLapse.lapseCount).toBe(1);

    // Adaptive selection returns exact requested count with no duplicates
    const picked = selectAdaptiveGrammarQuestions(GRAMMAR_QUESTION_BANK, mastery1, [], oneAttempt, 15);
    expect(picked).toHaveLength(15);
    expect(new Set(picked.map((q) => q.id)).size).toBe(15);
  });
});
