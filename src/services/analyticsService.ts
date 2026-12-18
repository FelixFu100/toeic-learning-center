import {
  DailyAssignment,
  ReviewLog,
  UserVocabularyProgress,
  VOCAB_CATEGORIES,
  VocabCategory,
  VocabularyItem,
} from '../types/models';
import { getLastNDatesTaipei, getTaipeiDateString } from '../utils/date';

export interface DashboardMetrics {
  todayDate: string;
  todayNewDone: number;
  todayNewTarget: number;
  carryoverCount: number;
  dueCount: number;
  weakCount: number;
  todayCompletionRate: number;
  totalLearned: number;
  masteredCount: number;
  familiarCount: number;
  unfamiliarCount: number;
  streakDays: number;
  retentionRate: number; // % of Good/Easy on Review cards
  studyMinutesToday: number;
  last7Days: Array<{ date: string; weekdayZh: string; count: number }>;
  weeklyLearned: number;
  monthlyLearned: number;
  categoryMastery: Array<{ category: VocabCategory; total: number; learned: number; mastered: number; pct: number }>;
  posWeakness: Array<{ pos: string; totalReviews: number; lapseRate: number }>;
}

export function computeStreakDays(reviewLogs: ReviewLog[], now: Date = new Date()): number {
  const activeDates = new Set(reviewLogs.map((l) => l.taipeiDate));
  if (activeDates.size === 0) return 0;

  const today = getTaipeiDateString(now);
  const [y, m, d] = today.split('-').map(Number);
  let cursorUtc = Date.UTC(y, m - 1, d);

  // If user hasn't reviewed today yet, allow streak starting from yesterday
  if (!activeDates.has(today)) {
    cursorUtc -= 86400000;
  }

  let streak = 0;
  while (true) {
    const dt = new Date(cursorUtc);
    const key = `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(
      dt.getUTCDate(),
    ).padStart(2, '0')}`;
    if (activeDates.has(key)) {
      streak += 1;
      cursorUtc -= 86400000;
    } else {
      break;
    }
  }
  return streak;
}

export function computeDashboardMetrics(
  vocabulary: VocabularyItem[],
  progressList: UserVocabularyProgress[],
  todayAssignment: DailyAssignment | null,
  carryoverIds: string[],
  reviewLogs: ReviewLog[],
  now: Date = new Date(),
): DashboardMetrics {
  const todayDate = getTaipeiDateString(now);
  const nowMs = now.getTime();
  const progressMap = new Map(progressList.map((p) => [p.vocabularyId, p]));
  const vocabMap = new Map(vocabulary.map((v) => [v.id, v]));

  const todayNewTarget = todayAssignment?.vocabularyIds.length ?? 20;
  const todayNewDone = todayAssignment
    ? todayAssignment.vocabularyIds.filter((vid) => {
        const p = progressMap.get(vid);
        return todayAssignment.completedVocabularyIds.includes(vid) || Boolean(p?.firstLearnedAt);
      }).length
    : 0;

  const dueProgress = progressList.filter((p) => p.firstLearnedAt !== null && new Date(p.dueAt).getTime() <= nowMs);
  const weakProgress = progressList.filter((p) => p.isWeak);

  const learnedProgress = progressList.filter((p) => p.firstLearnedAt !== null);
  const masteredCount = learnedProgress.filter((p) => p.masteryLevel === 'mastered').length;
  const familiarCount = learnedProgress.filter((p) => p.masteryLevel === 'familiar').length;
  const unfamiliarCount = learnedProgress.filter((p) => p.masteryLevel === 'unfamiliar' || p.isWeak).length;

  // Today's completion rate combines today's new words + completed due reviews today
  const todayLogs = reviewLogs.filter((l) => l.taipeiDate === todayDate);
  const todayDueReviewed = new Set(
    todayLogs.filter((l) => l.mode === 'due').map((l) => l.vocabularyId),
  ).size;
  const totalTasks = todayNewTarget + dueProgress.length + todayDueReviewed;
  const completedTasks = todayNewDone + todayDueReviewed;
  const todayCompletionRate = totalTasks > 0 ? Math.min(100, Math.round((completedTasks / totalTasks) * 100)) : 0;

  // 7-day trend
  const last7Dates = getLastNDatesTaipei(7, now);
  const logsByDate = new Map<string, number>();
  for (const l of reviewLogs) {
    logsByDate.set(l.taipeiDate, (logsByDate.get(l.taipeiDate) ?? 0) + 1);
  }
  const last7Days = last7Dates.map((d) => ({
    ...d,
    count: logsByDate.get(d.date) ?? 0,
  }));

  // Retention rate: % of ratings >= 3 (Good/Easy) across review logs
  const retentionLogs = reviewLogs.filter((l) => l.stateBefore >= 1 || reviewLogs.length > 0);
  const passedLogs = retentionLogs.filter((l) => l.rating >= 3).length;
  const retentionRate = retentionLogs.length > 0 ? Math.round((passedLogs / retentionLogs.length) * 100) : 0;

  // Weekly & monthly unique learned words
  const last7Set = new Set(last7Dates.map((d) => d.date));
  const last30Set = new Set(getLastNDatesTaipei(30, now).map((d) => d.date));

  const weeklyLearned = learnedProgress.filter(
    (p) => p.firstLearnedAt && last7Set.has(getTaipeiDateString(new Date(p.firstLearnedAt))),
  ).length;
  const monthlyLearned = learnedProgress.filter(
    (p) => p.firstLearnedAt && last30Set.has(getTaipeiDateString(new Date(p.firstLearnedAt))),
  ).length;

  // Study time today (sum of review durations capped at 2 min per card)
  const totalDurationMs = todayLogs.reduce((acc, l) => acc + Math.min(120000, Math.max(1500, l.durationMs || 5000)), 0);
  const studyMinutesToday = Math.round(totalDurationMs / 60000);

  // Category mastery
  const categoryMastery = VOCAB_CATEGORIES.map((category) => {
    const items = vocabulary.filter((v) => v.category === category);
    const learned = items.filter((v) => progressMap.get(v.id)?.firstLearnedAt).length;
    const mastered = items.filter((v) => {
      const m = progressMap.get(v.id)?.masteryLevel;
      return m === 'familiar' || m === 'mastered';
    }).length;
    const pct = items.length > 0 ? Math.round((learned / items.length) * 100) : 0;
    return { category, total: items.length, learned, mastered, pct };
  });

  // POS weakness analysis
  const posStats = new Map<string, { total: number; lapses: number }>();
  for (const log of reviewLogs) {
    const v = vocabMap.get(log.vocabularyId);
    if (!v) continue;
    const primaryPos = v.pos.split(',')[0].trim() || 'other';
    const cur = posStats.get(primaryPos) ?? { total: 0, lapses: 0 };
    cur.total += 1;
    if (log.rating <= 2) cur.lapses += 1;
    posStats.set(primaryPos, cur);
  }
  const posWeakness = Array.from(posStats.entries())
    .map(([pos, st]) => ({
      pos,
      totalReviews: st.total,
      lapseRate: st.total > 0 ? Math.round((st.lapses / st.total) * 100) : 0,
    }))
    .sort((a, b) => b.lapseRate - a.lapseRate);

  return {
    todayDate,
    todayNewDone,
    todayNewTarget,
    carryoverCount: carryoverIds.length,
    dueCount: dueProgress.length,
    weakCount: weakProgress.length,
    todayCompletionRate,
    totalLearned: learnedProgress.length,
    masteredCount,
    familiarCount,
    unfamiliarCount,
    streakDays: computeStreakDays(reviewLogs, now),
    retentionRate,
    studyMinutesToday,
    last7Days,
    weeklyLearned,
    monthlyLearned,
    categoryMastery,
    posWeakness,
  };
}
