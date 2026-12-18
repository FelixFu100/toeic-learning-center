import { beforeEach, describe, expect, it } from 'vitest';
import { db, initializeLocalDatabase } from '../db/indexedDb';
import {
  computeTierDistribution,
  ensureDailyAssignment,
  getCarryoverNewWordIds,
} from '../services/dailyScheduler';
import { getExamCountdownDays, getTaipeiDateString } from '../utils/date';

describe('Daily 20-Word Assignment Scheduler', () => {
  beforeEach(async () => {
    await db.delete();
    await db.open();
    await initializeLocalDatabase('test-user');
  });

  it('assigns exactly 20 unique words matching the 8/5/4/3 tier ratio by default', async () => {
    const quota = computeTierDistribution(20);
    expect(quota).toEqual({ core: 8, business_mid: 5, upper_mid: 4, collocation: 3 });

    const assignment = await ensureDailyAssignment('test-user', 20, 600, '2026-12-17');
    expect(assignment.vocabularyIds).toHaveLength(20);
    expect(new Set(assignment.vocabularyIds).size).toBe(20);

    const vocabList = await db.vocabulary.bulkGet(assignment.vocabularyIds);
    const counts = { core: 0, business_mid: 0, upper_mid: 0, collocation: 0 };
    for (const v of vocabList) {
      if (v) counts[v.tier] += 1;
    }
    expect(counts).toEqual({ core: 8, business_mid: 5, upper_mid: 4, collocation: 3 });
  });

  it('is strictly idempotent on the same date and never repeats words across subsequent days', async () => {
    const day1First = await ensureDailyAssignment('test-user', 20, 600, '2026-12-17');
    const day1Second = await ensureDailyAssignment('test-user', 20, 600, '2026-12-17');
    expect(day1Second.vocabularyIds).toEqual(day1First.vocabularyIds);

    const day2 = await ensureDailyAssignment('test-user', 20, 600, '2026-12-18');
    expect(day2.vocabularyIds).toHaveLength(20);

    const day1Set = new Set(day1First.vocabularyIds);
    for (const id of day2.vocabularyIds) {
      expect(day1Set.has(id)).toBe(false);
    }
  });

  it('preserves unfinished words from previous days as carryover instead of losing them', async () => {
    const day1 = await ensureDailyAssignment('test-user', 20, 600, '2026-12-17');
    // Mark first 12 words completed, leaving 8 unfinished
    await db.dailyAssignments.update(day1.id, {
      completedVocabularyIds: day1.vocabularyIds.slice(0, 12),
    });

    const carryover = await getCarryoverNewWordIds('test-user', '2026-12-18');
    expect(carryover).toHaveLength(8);
    expect(carryover).toEqual(day1.vocabularyIds.slice(12));
  });

  it('computes Asia/Taipei dates and exam countdown accurately', () => {
    // 2026-12-16 17:00 UTC is 2026-12-17 01:00 in Asia/Taipei
    const utcMoment = new Date('2026-12-16T17:00:00Z');
    expect(getTaipeiDateString(utcMoment)).toBe('2026-12-17');
    expect(getExamCountdownDays('2027-02-21', utcMoment)).toBe(66);
  });
});
