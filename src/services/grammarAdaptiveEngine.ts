import {
  GrammarAttempt,
  GrammarChapter,
  GrammarErrorType,
  GrammarMistakeEntry,
  GrammarQuestion,
  GrammarTopicSrs,
} from '../types/models';
import { getExamCountdownDays, getLastNDatesTaipei, getTaipeiDateString } from '../utils/date';

export const GRAMMAR_SRS_INTERVALS_DAYS = [1, 3, 7, 14, 30, 60] as const;

export type GrammarMapStatus =
  | '尚未學習'
  | '待診斷'
  | '學習中'
  | '需要補強'
  | '基本掌握'
  | '穩定掌握'
  | '到期複習';

export interface TopicMasterySummary {
  topicId: string;
  chapterNumber: number;
  priority: 1 | 2 | 3;
  titleZh: string;
  category: string;
  historicalBackgroundZh?: string;
  totalAttempts: number;
  distinctQuestions: number;
  distinctDates: number;
  overallAccuracy: number | null; // null when insufficient samples
  recentAccuracy: number | null;
  weightedScore: number | null; // 0-100 or null when undiagnosed
  bandLabel: string; // 急需補強 / 基礎不穩 / 持續練習 / 基本掌握 / 高度熟練 / 待進一步診斷
  mapStatus: GrammarMapStatus;
  avgTimeSec: number;
  isDueForReview: boolean;
  nextReviewAt: string | null;
  unresolvedMistakes: number;
}

export interface DailyGrammarPlan {
  isDiagnosticRecommended: boolean;
  diagnosticCompletedCount: number;
  isFinalExamSprint: boolean; // <= 14 days to 2027-02-21
  daysToExam: number;
  recommendedChapter: GrammarChapter;
  dueTopics: TopicMasterySummary[];
  weakestTopics: TopicMasterySummary[];
  standardMinutes: string;
  standardQuestionCount: number;
  expressMinutes: string;
  expressQuestionCount: number;
  headlineZh: string;
  reasonZh: string;
  stages: Array<{ step: string; minutes: string; task: string }>;
}

export interface WeeklyGrammarReport {
  thisWeekAttempts: number;
  thisWeekAccuracy: number | null;
  lastWeekAccuracy: number | null;
  accuracyDelta: number | null;
  last30DaysAccuracy: number | null;
  avgTimeSec: number;
  topWeakTopics: TopicMasterySummary[];
  topErrorTypes: Array<{ errorType: GrammarErrorType; count: number }>;
  nextWeekOrder: string[];
}

export function computeNextGrammarSrs(
  existing: GrammarTopicSrs | undefined,
  userId: string,
  topicId: string,
  isCorrect: boolean,
  now: Date = new Date(),
): GrammarTopicSrs {
  const prevIdx = existing?.intervalIndex ?? 0;
  const nextIdx = isCorrect
    ? Math.min(GRAMMAR_SRS_INTERVALS_DAYS.length - 1, existing ? prevIdx + 1 : 0)
    : 0;
  const days = GRAMMAR_SRS_INTERVALS_DAYS[nextIdx];
  const nextDue = new Date(now.getTime() + days * 86400000);

  return {
    id: `${userId}:${topicId}`,
    userId,
    topicId,
    intervalIndex: nextIdx,
    nextReviewAt: nextDue.toISOString(),
    lastPracticedAt: now.toISOString(),
    lapseCount: isCorrect ? existing?.lapseCount ?? 0 : (existing?.lapseCount ?? 0) + 1,
    updatedAt: now.toISOString(),
  };
}

export function computeTopicMasteryList(
  chapters: GrammarChapter[],
  attempts: GrammarAttempt[],
  srsList: GrammarTopicSrs[],
  mistakes: GrammarMistakeEntry[],
  completedLessonIds: Set<string>,
  now: Date = new Date(),
): TopicMasterySummary[] {
  const srsByTopic = new Map(srsList.map((s) => [s.topicId, s]));
  const nowMs = now.getTime();

  return chapters.map((ch) => {
    const topicAttempts = attempts
      .filter((a) => a.topicId === ch.id)
      .sort((a, b) => new Date(a.attemptedAt).getTime() - new Date(b.attemptedAt).getTime());

    const srs = srsByTopic.get(ch.id);
    const unresolvedMistakes = mistakes.filter((m) => m.topicId === ch.id && !m.resolved).length;
    const isDueForReview = Boolean(srs && new Date(srs.nextReviewAt).getTime() <= nowMs && topicAttempts.length > 0);

    const distinctQuestions = new Set(topicAttempts.map((a) => a.questionId)).size;
    const distinctDates = new Set(topicAttempts.map((a) => a.taipeiDate)).size;

    const avgTimeSec =
      topicAttempts.length > 0
        ? Math.round(
            topicAttempts.reduce((acc, a) => acc + Math.min(120000, Math.max(1000, a.timeSpentMs)), 0) /
              topicAttempts.length /
              1000,
          )
        : 0;

    if (topicAttempts.length < 2) {
      const lessonDone = completedLessonIds.has(ch.id);
      return {
        topicId: ch.id,
        chapterNumber: ch.chapterNumber,
        priority: ch.priority,
        titleZh: ch.titleZh,
        category: ch.category,
        historicalBackgroundZh: ch.historicalBackgroundZh,
        totalAttempts: topicAttempts.length,
        distinctQuestions,
        distinctDates,
        overallAccuracy: null,
        recentAccuracy: null,
        weightedScore: null,
        bandLabel: topicAttempts.length === 0 ? '待診斷（無本平台作答樣本）' : '樣本不足，待進一步診斷',
        mapStatus: lessonDone ? '學習中' : topicAttempts.length === 0 ? '待診斷' : '待診斷',
        avgTimeSec,
        isDueForReview: false,
        nextReviewAt: srs?.nextReviewAt ?? null,
        unresolvedMistakes,
      };
    }

    const scoreAttempt = (a: GrammarAttempt) => {
      if (!a.isCorrect) return 0;
      return a.usedHint ? 0.8 : 1;
    };

    const overallAccuracy = Math.round(
      (topicAttempts.reduce((s, a) => s + scoreAttempt(a), 0) / topicAttempts.length) * 100,
    );
    const recentSlice = topicAttempts.slice(-6);
    const recentAccuracy = Math.round(
      (recentSlice.reduce((s, a) => s + scoreAttempt(a), 0) / recentSlice.length) * 100,
    );
    const weightedScore = Math.round(recentAccuracy * 0.6 + overallAccuracy * 0.4);

    let bandLabel = '持續練習';
    if (weightedScore < 60) bandLabel = '急需補強 (0–59%)';
    else if (weightedScore < 75) bandLabel = '基礎不穩 (60–74%)';
    else if (weightedScore < 85) bandLabel = '持續練習 (75–84%)';
    else if (weightedScore < 95) bandLabel = '基本掌握 (85–94%)';
    else bandLabel = '高度熟練 (95–100%)';

    // Strict anti-inflation rule: Stable Mastery requires >= 10 distinct questions across >= 2 distinct Taipei dates
    const meetsStableRule = weightedScore >= 85 && distinctQuestions >= 10 && distinctDates >= 2;

    let mapStatus: GrammarMapStatus;
    if (isDueForReview) {
      mapStatus = '到期複習';
    } else if (meetsStableRule) {
      mapStatus = '穩定掌握';
    } else if (weightedScore >= 85) {
      mapStatus = '基本掌握';
    } else if (weightedScore >= 75) {
      mapStatus = '學習中';
    } else {
      mapStatus = '需要補強';
    }

    return {
      topicId: ch.id,
      chapterNumber: ch.chapterNumber,
      priority: ch.priority,
      titleZh: ch.titleZh,
      category: ch.category,
      historicalBackgroundZh: ch.historicalBackgroundZh,
      totalAttempts: topicAttempts.length,
      distinctQuestions,
      distinctDates,
      overallAccuracy,
      recentAccuracy,
      weightedScore,
      bandLabel,
      mapStatus,
      avgTimeSec,
      isDueForReview,
      nextReviewAt: srs?.nextReviewAt ?? null,
      unresolvedMistakes,
    };
  });
}

export function buildDailyGrammarPlan(
  chapters: GrammarChapter[],
  masteryList: TopicMasterySummary[],
  attempts: GrammarAttempt[],
  examDate: string,
  now: Date = new Date(),
): DailyGrammarPlan {
  const daysToExam = getExamCountdownDays(examDate, now);
  const isFinalExamSprint = daysToExam <= 14;

  const diagnosticIdsAttempted = new Set(
    attempts.filter((a) => a.mode === 'diagnostic').map((a) => a.questionId),
  );
  const diagnosticCompletedCount = diagnosticIdsAttempted.size;
  const isDiagnosticRecommended = diagnosticCompletedCount < 15;

  const dueTopics = masteryList.filter((m) => m.isDueForReview);

  // Rank weakest topics: first low weightedScore, then Priority 1 undiagnosed topics
  const weakestTopics = [...masteryList]
    .sort((a, b) => {
      const aScore = a.weightedScore ?? (a.priority === 1 ? 50 : a.priority === 2 ? 68 : 80);
      const bScore = b.weightedScore ?? (b.priority === 1 ? 50 : b.priority === 2 ? 68 : 80);
      if (aScore !== bScore) return aScore - bScore;
      return a.priority - b.priority;
    })
    .slice(0, 5);

  const topWeakTopicId = weakestTopics[0]?.topicId ?? chapters[0].id;
  const recommendedChapter = chapters.find((c) => c.id === topWeakTopicId) ?? chapters[0];

  let headlineZh = `今日聚焦：${recommendedChapter.titleZh}`;
  let reasonZh = recommendedChapter.historicalBackgroundZh
    ? `${recommendedChapter.historicalBackgroundZh}，建議先花 10 分鐘看動態白板課，再做 15 題自適應練習。`
    : '依據您目前的作答紀錄與弱點排序，此單元投資報酬率最高。';

  if (isDiagnosticRecommended) {
    headlineZh = '建議優先完成：30 題個人化 TOEIC 文法診斷測驗';
    reasonZh =
      '系統尚未累積足夠的真實作答樣本，完成 30 題診斷（約 15 分鐘，可中途暫停）後，系統將精準繪製您的能力雷達圖並自動排課。';
  } else if (isFinalExamSprint) {
    headlineZh = `考前 ${daysToExam} 天衝刺：限時 Part 5 混合實戰（25秒／題）`;
    reasonZh = '距離考試僅剩兩週內，自動調高跨單元混合限時測驗與高頻錯題比例，暫緩低優先新單元。';
  } else if (dueTopics.length > 0) {
    headlineZh = `今日有 ${dueTopics.length} 個文法單元到期複習＋弱點補強`;
    reasonZh = `優先複習「${dueTopics[0].titleZh}」鞏固記憶曲線，再針對弱點「${recommendedChapter.titleZh}」做變化題練習。`;
  }

  return {
    isDiagnosticRecommended,
    diagnosticCompletedCount,
    isFinalExamSprint,
    daysToExam,
    recommendedChapter,
    dueTopics,
    weakestTopics,
    standardMinutes: '30–40 分鐘',
    standardQuestionCount: 15,
    expressMinutes: '10 分鐘',
    expressQuestionCount: 6,
    headlineZh,
    reasonZh,
    stages: [
      { step: '階段 1', minutes: '5 分鐘', task: dueTopics.length > 0 ? `到期複習：${dueTopics[0].titleZh}` : '快速回顧近期錯題觀念' },
      { step: '階段 2', minutes: '10 分鐘', task: `觀看白板課：${recommendedChapter.titleZh}` },
      { step: '階段 3', minutes: '12 分鐘', task: isFinalExamSprint ? '15 題限時混合實戰 (25秒/題)' : '15 題自適應練習（50% 弱點 / 25% 複習 / 15% 新題 / 10% 混合）' },
      { step: '階段 4', minutes: '5 分鐘', task: '確認錯題原因＋完成 3 題同觀念變化補強' },
    ],
  };
}

/**
 * Selects adaptive daily drill questions using the 50% weakest / 25% due mistake / 15% new / 10% mixed rule
 * with automatic rebalancing if a bucket has fewer questions.
 */
export function selectAdaptiveGrammarQuestions(
  allQuestions: GrammarQuestion[],
  masteryList: TopicMasterySummary[],
  mistakes: GrammarMistakeEntry[],
  attempts: GrammarAttempt[],
  count: number = 15,
): GrammarQuestion[] {
  const safeCount = Math.max(1, Math.min(allQuestions.length, count));
  const picked: GrammarQuestion[] = [];
  const pickedIds = new Set<string>();

  const recentAttemptedIds = new Set(attempts.slice(-15).map((a) => a.questionId));

  const addFromPool = (pool: GrammarQuestion[], limit: number) => {
    // Prefer questions NOT seen in the most recent 15 attempts (variation first!)
    const sorted = [...pool].sort((a, b) => {
      const aRecent = recentAttemptedIds.has(a.id) ? 1 : 0;
      const bRecent = recentAttemptedIds.has(b.id) ? 1 : 0;
      if (aRecent !== bRecent) return aRecent - bRecent;
      return (b.isVariation ? 1 : 0) - (a.isVariation ? 1 : 0);
    });

    let added = 0;
    for (const q of sorted) {
      if (added >= limit || picked.length >= safeCount) break;
      if (pickedIds.has(q.id)) continue;
      picked.push(q);
      pickedIds.add(q.id);
      added += 1;
    }
  };

  // Bucket 1 (50%): Weakest topics
  const weakTopicIds = new Set(
    [...masteryList]
      .sort((a, b) => (a.weightedScore ?? (a.priority === 1 ? 50 : 70)) - (b.weightedScore ?? (b.priority === 1 ? 50 : 70)))
      .slice(0, 3)
      .map((m) => m.topicId),
  );
  addFromPool(
    allQuestions.filter((q) => weakTopicIds.has(q.topicId)),
    Math.round(safeCount * 0.5),
  );

  // Bucket 2 (25%): Unresolved mistakes + same-topic variation questions
  const mistakeTopicIds = new Set(mistakes.filter((m) => !m.resolved).map((m) => m.topicId));
  const mistakeQIds = new Set(mistakes.filter((m) => !m.resolved).map((m) => m.questionId));
  addFromPool(
    allQuestions.filter((q) => mistakeQIds.has(q.id) || (mistakeTopicIds.has(q.topicId) && q.isVariation)),
    Math.round(safeCount * 0.25),
  );

  // Bucket 3 (15%): Undiagnosed / new topics
  const newTopicIds = new Set(masteryList.filter((m) => m.totalAttempts < 2).map((m) => m.topicId));
  addFromPool(
    allQuestions.filter((q) => newTopicIds.has(q.topicId)),
    Math.max(1, Math.round(safeCount * 0.15)),
  );

  // Bucket 4 (10% + Rebalance backfill): Cross-unit mixed challenge
  addFromPool(allQuestions, safeCount - picked.length);

  return picked;
}

export function computeWeeklyGrammarReport(
  masteryList: TopicMasterySummary[],
  attempts: GrammarAttempt[],
  now: Date = new Date(),
): WeeklyGrammarReport {
  const last7 = new Set(getLastNDatesTaipei(7, now).map((d) => d.date));
  const last14 = getLastNDatesTaipei(14, now).map((d) => d.date);
  const prev7 = new Set(last14.slice(0, 7));
  const last30 = new Set(getLastNDatesTaipei(30, now).map((d) => d.date));

  const thisWeek = attempts.filter((a) => last7.has(a.taipeiDate));
  const lastWeek = attempts.filter((a) => prev7.has(a.taipeiDate));
  const past30 = attempts.filter((a) => last30.has(a.taipeiDate));

  const calcAcc = (arr: GrammarAttempt[]) =>
    arr.length > 0 ? Math.round((arr.filter((a) => a.isCorrect).length / arr.length) * 100) : null;

  const thisWeekAccuracy = calcAcc(thisWeek);
  const lastWeekAccuracy = calcAcc(lastWeek);
  const accuracyDelta =
    thisWeekAccuracy !== null && lastWeekAccuracy !== null ? thisWeekAccuracy - lastWeekAccuracy : null;

  const avgTimeSec =
    attempts.length > 0
      ? Math.round(
          attempts.reduce((acc, a) => acc + Math.min(120000, Math.max(1000, a.timeSpentMs)), 0) /
            attempts.length /
            1000,
        )
      : 0;

  const errorCounts = new Map<GrammarErrorType, number>();
  for (const a of attempts) {
    if (!a.isCorrect && a.errorType) {
      errorCounts.set(a.errorType, (errorCounts.get(a.errorType) ?? 0) + 1);
    }
  }
  const topErrorTypes = Array.from(errorCounts.entries())
    .map(([errorType, count]) => ({ errorType, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  const topWeakTopics = [...masteryList]
    .sort((a, b) => (a.weightedScore ?? (a.priority === 1 ? 50 : 75)) - (b.weightedScore ?? (b.priority === 1 ? 50 : 75)))
    .slice(0, 5);

  const nextWeekOrder = topWeakTopics.slice(0, 4).map((t) => `${t.titleZh.replace(/（Priority \d）/, '')}（${t.bandLabel}）`);

  return {
    thisWeekAttempts: thisWeek.length,
    thisWeekAccuracy,
    lastWeekAccuracy,
    accuracyDelta,
    last30DaysAccuracy: calcAcc(past30),
    avgTimeSec,
    topWeakTopics,
    topErrorTypes,
    nextWeekOrder,
  };
}

export function getTodayTaipeiDate(): string {
  return getTaipeiDateString();
}
