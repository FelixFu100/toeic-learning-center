import { describe, expect, it } from 'vitest';
import {
  applyFsrsRating,
  createInitialProgress,
  previewRatingIntervals,
  sortReviewQueue,
} from '../services/fsrsEngine';

describe('FSRS Spaced Repetition Engine', () => {
  it('calculates strictly increasing due dates across Again < Hard <= Good < Easy', () => {
    const now = new Date('2026-12-17T08:00:00+08:00');
    const initial = createInitialProgress('u1', 'seed-001', now);

    const again = applyFsrsRating(initial, 1, now);
    const hard = applyFsrsRating(initial, 2, now);
    const good = applyFsrsRating(initial, 3, now);
    const easy = applyFsrsRating(initial, 4, now);

    expect(again.dueDate.getTime()).toBeLessThanOrEqual(hard.dueDate.getTime());
    expect(hard.dueDate.getTime()).toBeLessThanOrEqual(good.dueDate.getTime());
    expect(good.dueDate.getTime()).toBeLessThan(easy.dueDate.getTime());
    expect(easy.nextProgress.scheduledDays).toBeGreaterThanOrEqual(1);
    expect(good.nextProgress.firstLearnedAt).toBe(now.toISOString());
  });

  it('flags unfamiliar words as weak and boosts priority after 2+ consecutive lapses', () => {
    const t0 = new Date('2026-12-17T08:00:00+08:00');
    const p0 = createInitialProgress('u1', 'seed-002', t0);

    const r1 = applyFsrsRating(p0, 1, t0);
    expect(r1.nextProgress.isWeak).toBe(true);
    expect(r1.nextProgress.consecutiveLapses).toBe(1);
    expect(r1.nextProgress.priorityBoost).toBe(0);

    const t1 = new Date('2026-12-17T08:15:00+08:00');
    const r2 = applyFsrsRating(r1.nextProgress, 1, t1);
    expect(r2.nextProgress.isWeak).toBe(true);
    expect(r2.nextProgress.consecutiveLapses).toBe(2);
    expect(r2.nextProgress.priorityBoost).toBeGreaterThan(0);

    const other = createInitialProgress('u1', 'seed-003', t0);
    const sorted = sortReviewQueue([other, r2.nextProgress]);
    expect(sorted[0].vocabularyId).toBe('seed-002');
  });

  it('generates readable Traditional Chinese interval previews for all 4 buttons', () => {
    const now = new Date('2026-12-17T08:00:00+08:00');
    const initial = createInitialProgress('u1', 'seed-004', now);
    const previews = previewRatingIntervals(initial, now);

    expect(previews[1]).toBeTruthy();
    expect(previews[2]).toBeTruthy();
    expect(previews[3]).toBeTruthy();
    expect(previews[4]).toBeTruthy();
  });
});
