import { Card, createEmptyCard, fsrs, generatorParameters, Grade, Rating, State } from 'ts-fsrs';
import {
  MasteryLevel,
  ReviewRating,
  UserVocabularyProgress,
} from '../types/models';
import { formatIntervalZh } from '../utils/date';
import { progressPrimaryKey } from '../db/indexedDb';

const f = fsrs(
  generatorParameters({
    request_retention: 0.9,
    maximum_interval: 365,
    enable_fuzz: false,
    enable_short_term: true,
  }),
);

function toFsrsGrade(rating: ReviewRating): Grade {
  switch (rating) {
    case 1:
      return Rating.Again;
    case 2:
      return Rating.Hard;
    case 3:
      return Rating.Good;
    case 4:
      return Rating.Easy;
  }
}

export function createInitialProgress(
  userId: string,
  vocabularyId: string,
  now: Date = new Date(),
): UserVocabularyProgress {
  const empty = createEmptyCard(now);
  return {
    id: progressPrimaryKey(userId, vocabularyId),
    userId,
    vocabularyId,
    state: empty.state,
    stability: empty.stability,
    difficulty: empty.difficulty,
    elapsedDays: empty.elapsed_days,
    scheduledDays: empty.scheduled_days,
    reps: empty.reps,
    lapses: empty.lapses,
    dueAt: empty.due.toISOString(),
    lastReviewAt: null,
    firstLearnedAt: null,
    consecutiveLapses: 0,
    masteryLevel: 'new',
    isFavorite: false,
    isWeak: false,
    priorityBoost: 0,
    ratingHistory: [],
    updatedAt: now.toISOString(),
  };
}

function progressToFsrsCard(progress: UserVocabularyProgress): Card {
  return {
    due: new Date(progress.dueAt),
    stability: progress.stability,
    difficulty: progress.difficulty,
    elapsed_days: progress.elapsedDays,
    scheduled_days: progress.scheduledDays,
    reps: progress.reps,
    lapses: progress.lapses,
    state: progress.state as State,
    last_review: progress.lastReviewAt ? new Date(progress.lastReviewAt) : undefined,
  };
}

export function computeMasteryLevel(
  state: number,
  stability: number,
  reps: number,
  consecutiveLapses: number,
  lastRating: ReviewRating,
): MasteryLevel {
  if (reps === 0) return 'new';
  if (lastRating === 1 || consecutiveLapses >= 2) return 'unfamiliar';
  if (lastRating === 2 && stability < 3) return 'unfamiliar';
  if (state === State.Review && stability >= 21 && reps >= 3) return 'mastered';
  if (state === State.Review && stability >= 5) return 'familiar';
  return 'learning';
}

export interface ReviewComputationResult {
  nextProgress: UserVocabularyProgress;
  scheduledDays: number;
  stateBefore: number;
  dueDate: Date;
}

/**
 * Applies a real FSRS rating (1=Again, 2=Hard, 3=Good, 4=Easy) and returns
 * the updated progress record without mutating the input.
 */
export function applyFsrsRating(
  current: UserVocabularyProgress,
  rating: ReviewRating,
  now: Date = new Date(),
): ReviewComputationResult {
  const card = progressToFsrsCard(current);
  const stateBefore = current.state;
  const scheduled = f.next(card, now, toFsrsGrade(rating));
  const nextCard = scheduled.card;

  const consecutiveLapses = rating === 1 ? current.consecutiveLapses + 1 : 0;
  // Consecutive lapses >= 2 raises priority boost and keeps card in weak list
  const priorityBoost = consecutiveLapses >= 2 ? Math.min(10, current.priorityBoost + 3) : rating >= 3 ? Math.max(0, current.priorityBoost - 1) : current.priorityBoost;

  const masteryLevel = computeMasteryLevel(
    nextCard.state,
    nextCard.stability,
    nextCard.reps,
    consecutiveLapses,
    rating,
  );

  const isWeak =
    rating === 1 ||
    (rating === 2 && nextCard.stability < 3) ||
    consecutiveLapses >= 2 ||
    (current.isWeak && rating < 3);

  const nextHistory = [
    ...current.ratingHistory.slice(-29),
    {
      rating,
      reviewedAt: now.toISOString(),
      scheduledDays: nextCard.scheduled_days,
    },
  ];

  const nextProgress: UserVocabularyProgress = {
    ...current,
    state: nextCard.state,
    stability: Number(nextCard.stability.toFixed(4)),
    difficulty: Number(nextCard.difficulty.toFixed(4)),
    elapsedDays: nextCard.elapsed_days,
    scheduledDays: nextCard.scheduled_days,
    reps: nextCard.reps,
    lapses: nextCard.lapses,
    dueAt: nextCard.due.toISOString(),
    lastReviewAt: now.toISOString(),
    firstLearnedAt: current.firstLearnedAt ?? now.toISOString(),
    consecutiveLapses,
    masteryLevel,
    isWeak,
    priorityBoost,
    ratingHistory: nextHistory,
    updatedAt: now.toISOString(),
  };

  return {
    nextProgress,
    scheduledDays: nextCard.scheduled_days,
    stateBefore,
    dueDate: nextCard.due,
  };
}

/**
 * Computes human-readable interval labels for the 4 rating buttons.
 */
export function previewRatingIntervals(
  current: UserVocabularyProgress,
  now: Date = new Date(),
): Record<ReviewRating, string> {
  const card = progressToFsrsCard(current);
  const all = f.repeat(card, now);
  return {
    1: formatIntervalZh(all[Rating.Again].card.due, now),
    2: formatIntervalZh(all[Rating.Hard].card.due, now),
    3: formatIntervalZh(all[Rating.Good].card.due, now),
    4: formatIntervalZh(all[Rating.Easy].card.due, now),
  };
}

/**
 * Sorts due review cards so high-priority / repeated-lapse weak words come first.
 */
export function sortReviewQueue(progressList: UserVocabularyProgress[]): UserVocabularyProgress[] {
  return [...progressList].sort((a, b) => {
    if (b.priorityBoost !== a.priorityBoost) return b.priorityBoost - a.priorityBoost;
    if (b.consecutiveLapses !== a.consecutiveLapses) return b.consecutiveLapses - a.consecutiveLapses;
    return new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime();
  });
}
