import { db, assignmentPrimaryKey } from '../db/indexedDb';
import { DailyAssignment, VocabTier, VocabularyItem } from '../types/models';
import { getTaipeiDateString } from '../utils/date';

export interface TierDistribution {
  core: number;
  business_mid: number;
  upper_mid: number;
  collocation: number;
}

/**
 * Computes daily tier quota preserving the default 8 / 5 / 4 / 3 distribution (40% / 25% / 20% / 15%).
 */
export function computeTierDistribution(targetCount: number): TierDistribution {
  const safeTarget = Math.max(1, Math.min(100, Math.round(targetCount)));
  if (safeTarget === 20) {
    return { core: 8, business_mid: 5, upper_mid: 4, collocation: 3 };
  }
  const core = Math.max(1, Math.round(safeTarget * 0.4));
  const business_mid = Math.max(0, Math.round(safeTarget * 0.25));
  const upper_mid = Math.max(0, Math.round(safeTarget * 0.2));
  const collocation = Math.max(0, safeTarget - core - business_mid - upper_mid);
  return { core, business_mid, upper_mid, collocation };
}

/**
 * Selects new words from the vocabulary bank adhering to tier quotas, deduplication
 * by normalizedWord & ID, and excluding already learned or previously assigned words.
 */
export function selectDailyVocabularyIds(
  allVocab: VocabularyItem[],
  excludedVocabIds: Set<string>,
  excludedNormalizedWords: Set<string>,
  targetCount: number,
  userLevelEstimate: number = 600,
): string[] {
  const quota = computeTierDistribution(targetCount);

  // Filter unseen pool & deduplicate by normalizedWord
  const seenNorm = new Set<string>(excludedNormalizedWords);
  const pool: VocabularyItem[] = [];
  for (const item of allVocab) {
    if (excludedVocabIds.has(item.id)) continue;
    if (seenNorm.has(item.normalizedWord)) continue;
    seenNorm.add(item.normalizedWord);
    pool.push(item);
  }

  // Prioritize words appropriate to user's target growth band (currentLevelEstimate to +200)
  const sortByRelevance = (items: VocabularyItem[]) =>
    [...items].sort((a, b) => {
      const aDist = Math.abs(a.difficultyLevel - (userLevelEstimate + 80));
      const bDist = Math.abs(b.difficultyLevel - (userLevelEstimate + 80));
      if (aDist !== bDist) return aDist - bDist;
      return a.id.localeCompare(b.id);
    });

  const pickedIds: string[] = [];
  const pickedSet = new Set<string>();

  const tiers: VocabTier[] = ['core', 'business_mid', 'upper_mid', 'collocation'];
  for (const tier of tiers) {
    const needed = quota[tier];
    if (needed <= 0) continue;
    const candidates = sortByRelevance(pool.filter((v) => v.tier === tier && !pickedSet.has(v.id)));
    for (const item of candidates.slice(0, needed)) {
      pickedIds.push(item.id);
      pickedSet.add(item.id);
    }
  }

  // Backfill if any tier ran out
  if (pickedIds.length < targetCount) {
    const remaining = sortByRelevance(pool.filter((v) => !pickedSet.has(v.id)));
    for (const item of remaining.slice(0, targetCount - pickedIds.length)) {
      pickedIds.push(item.id);
      pickedSet.add(item.id);
    }
  }

  return pickedIds;
}

/**
 * Idempotently gets or creates today's daily assignment for the given user & Asia/Taipei date.
 * Guarantees calling this multiple times on the same day never creates duplicate words.
 */
export async function ensureDailyAssignment(
  userId: string,
  targetCount: number = 20,
  userLevelEstimate: number = 600,
  dateOverride?: string,
): Promise<DailyAssignment> {
  const assignmentDate = dateOverride ?? getTaipeiDateString();
  const key = assignmentPrimaryKey(userId, assignmentDate);

  const existing = await db.dailyAssignments.get(key);
  if (existing) {
    return existing;
  }

  const [allVocab, allProgress, previousAssignments] = await Promise.all([
    db.vocabulary.toArray(),
    db.progress.where('userId').equals(userId).toArray(),
    db.dailyAssignments.where('userId').equals(userId).toArray(),
  ]);

  const vocabById = new Map(allVocab.map((v) => [v.id, v]));
  const excludedIds = new Set<string>();
  const excludedNorm = new Set<string>();

  for (const p of allProgress) {
    if (p.firstLearnedAt) {
      excludedIds.add(p.vocabularyId);
      const v = vocabById.get(p.vocabularyId);
      if (v) excludedNorm.add(v.normalizedWord);
    }
  }

  for (const assign of previousAssignments) {
    for (const vid of assign.vocabularyIds) {
      excludedIds.add(vid);
      const v = vocabById.get(vid);
      if (v) excludedNorm.add(v.normalizedWord);
    }
  }

  const selectedIds = selectDailyVocabularyIds(
    allVocab,
    excludedIds,
    excludedNorm,
    targetCount,
    userLevelEstimate,
  );

  const nowIso = new Date().toISOString();
  const created: DailyAssignment = {
    id: key,
    userId,
    assignmentDate,
    vocabularyIds: selectedIds,
    completedVocabularyIds: [],
    targetCount,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  // Race-safe idempotent insert
  try {
    await db.dailyAssignments.add(created);
    return created;
  } catch {
    const raced = await db.dailyAssignments.get(key);
    if (raced) return raced;
    throw new Error('Failed to create daily assignment');
  }
}

/**
 * Returns unfinished new words from past daily assignments so uncompleted new words
 * are NEVER lost across midnight boundaries.
 */
export async function getCarryoverNewWordIds(
  userId: string,
  todayDate: string = getTaipeiDateString(),
): Promise<string[]> {
  const allAssignments = await db.dailyAssignments.where('userId').equals(userId).toArray();
  const learnedSet = new Set(
    (await db.progress.where('userId').equals(userId).toArray())
      .filter((p) => p.firstLearnedAt !== null)
      .map((p) => p.vocabularyId),
  );

  const carryover: string[] = [];
  const seen = new Set<string>();

  const pastAssignments = allAssignments
    .filter((a) => a.assignmentDate < todayDate)
    .sort((a, b) => a.assignmentDate.localeCompare(b.assignmentDate));

  for (const a of pastAssignments) {
    const completedSet = new Set(a.completedVocabularyIds);
    for (const vid of a.vocabularyIds) {
      if (!completedSet.has(vid) && !learnedSet.has(vid) && !seen.has(vid)) {
        carryover.push(vid);
        seen.add(vid);
      }
    }
  }

  return carryover;
}
