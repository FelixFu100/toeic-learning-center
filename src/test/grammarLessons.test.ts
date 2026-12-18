import { describe, expect, it } from 'vitest';
import { GRAMMAR_CHAPTERS } from '../data/grammarLessons';

describe('Grammar Whiteboard Curriculum', () => {
  it('provides 10 structured TOEIC grammar chapters with scenes and valid mini-quizzes', () => {
    expect(GRAMMAR_CHAPTERS).toHaveLength(10);

    const titles = GRAMMAR_CHAPTERS.map((c) => c.titleZh).join(' ');
    expect(titles).toContain('關係代名詞');
    expect(titles).toContain('動名詞');
    expect(titles).toContain('不定詞');

    for (const ch of GRAMMAR_CHAPTERS) {
      expect(ch.scenes.length).toBeGreaterThanOrEqual(3);
      expect(ch.memorySlogan.length).toBeGreaterThan(5);
      expect(ch.miniQuiz).toHaveLength(3);
      for (const q of ch.miniQuiz) {
        expect(q.options).toHaveLength(4);
        expect(q.options.some((o) => o.key === q.correctKey)).toBe(true);
        expect(q.explanationZh.length).toBeGreaterThan(5);
      }
    }
  });
});
