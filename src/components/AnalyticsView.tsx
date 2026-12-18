import React, { useMemo } from 'react';
import { Award, Clock, Flame, Info, TrendingUp } from 'lucide-react';
import { useApp } from '../context/AppContext';

export const AnalyticsView: React.FC = () => {
  const { metrics, vocabulary, progressMap, mistakes } = useApp();

  const maxBar = Math.max(5, ...metrics.last7Days.map((d) => d.count));

  const weakestWords = useMemo(() => {
    return vocabulary
      .map((v) => ({ vocab: v, progress: progressMap.get(v.id) }))
      .filter((x) => x.progress && (x.progress.isWeak || x.progress.lapses > 0))
      .sort((a, b) => (b.progress?.lapses ?? 0) - (a.progress?.lapses ?? 0))
      .slice(0, 6);
  }, [vocabulary, progressMap]);

  const grammarWeaknessList = useMemo(() => {
    const counts = new Map<string, number>();
    for (const m of mistakes) {
      counts.set(m.grammarPoint, (counts.get(m.grammarPoint) ?? 0) + m.timesWrong);
    }
    return Array.from(counts.entries())
      .map(([point, wrongCount]) => ({ point, wrongCount }))
      .sort((a, b) => b.wrongCount - a.wrongCount);
  }, [mistakes]);

  const familiarTotal = metrics.masteredCount + metrics.familiarCount;
  const familiarRatio =
    metrics.totalLearned > 0 ? Math.round((familiarTotal / metrics.totalLearned) * 100) : 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-primary-theme">學習分析</h1>
        <p className="text-xs text-secondary-theme mt-1">
          根據您真實的 FSRS 學習與複習紀錄計算，非展示假資料。
        </p>
      </div>

      {/* Top KPI Grid (matches mockup) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="surface-card rounded-2xl p-4 sm:p-5">
          <div className="text-xs text-secondary-theme">累積學習單字</div>
          <div className="text-3xl font-semibold text-primary-theme mt-1.5 tabular-nums">
            {metrics.totalLearned}
          </div>
          <div className="text-[11px] text-muted-theme mt-1">
            本週 +{metrics.weeklyLearned} · 本月 +{metrics.monthlyLearned}
          </div>
        </div>

        <div className="surface-card rounded-2xl p-4 sm:p-5">
          <div className="text-xs text-secondary-theme">記憶保留率</div>
          <div className="text-3xl font-semibold text-emerald-500 mt-1.5 tabular-nums">
            {metrics.retentionRate}%
          </div>
          <div className="text-[11px] text-muted-theme mt-1">
            記得／熟悉評分佔比
          </div>
        </div>

        <div className="surface-card rounded-2xl p-4 sm:p-5">
          <div className="text-xs text-secondary-theme flex items-center gap-1">
            <Flame className="w-3.5 h-3.5 text-amber-500" />
            連續學習天數
          </div>
          <div className="text-3xl font-semibold text-primary-theme mt-1.5 tabular-nums">
            {metrics.streakDays}
            <span className="text-sm font-normal text-secondary-theme ml-1">天</span>
          </div>
          <div className="text-[11px] text-muted-theme mt-1">
            今日完成率 {metrics.todayCompletionRate}%
          </div>
        </div>

        <div className="surface-card rounded-2xl p-4 sm:p-5">
          <div className="text-xs text-secondary-theme flex items-center gap-1">
            <Clock className="w-3.5 h-3.5 text-sky-500" />
            今日專注時間
          </div>
          <div className="text-3xl font-semibold text-primary-theme mt-1.5 tabular-nums">
            {metrics.studyMinutesToday}
            <span className="text-sm font-normal text-secondary-theme ml-1">分鐘</span>
          </div>
          <div className="text-[11px] text-muted-theme mt-1">
            熟悉比例 {familiarRatio}%（{familiarTotal}/{metrics.totalLearned}）
          </div>
        </div>
      </div>

      {/* 7-Day Activity Bar Chart */}
      <section className="surface-card rounded-2xl p-5 sm:p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-sm font-semibold text-primary-theme flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-emerald-500" />
              最近七天複習量
            </h2>
            <p className="text-xs text-secondary-theme mt-0.5">每日完成記憶卡評分總次數</p>
          </div>
        </div>
        <div className="grid grid-cols-7 gap-2 sm:gap-4 items-end h-40 pt-4">
          {metrics.last7Days.map((day) => {
            const h = day.count === 0 ? 6 : Math.max(14, Math.round((day.count / maxBar) * 100));
            return (
              <div key={day.date} className="flex flex-col items-center gap-2 h-full justify-end">
                <span className="text-xs text-muted-theme tabular-nums">{day.count}</span>
                <div className="w-full max-w-[40px] flex-1 flex items-end">
                  <div
                    className={`w-full rounded-t-lg transition-all duration-300 ${
                      day.count > 0 ? 'bg-emerald-600/80 dark:bg-emerald-500/75' : 'bg-black/8 dark:bg-white/8'
                    }`}
                    style={{ height: `${h}%` }}
                  />
                </div>
                <span className="text-xs text-secondary-theme">{day.weekdayZh}</span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Two-Column Breakdown: Category Mastery & POS/Grammar Weakness */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Category Mastery */}
        <section className="surface-card rounded-2xl p-5 space-y-4">
          <h2 className="text-sm font-semibold text-primary-theme">十大主題字彙掌握度</h2>
          <div className="space-y-3">
            {metrics.categoryMastery.map((cat) => (
              <div key={cat.category} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-primary-theme">{cat.category}</span>
                  <span className="text-secondary-theme tabular-nums">
                    已學 {cat.learned}/{cat.total}（{cat.pct}%）
                  </span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                    style={{ width: `${cat.pct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* POS & Grammar Weakness + Weekly Report */}
        <div className="space-y-4">
          <section className="surface-card rounded-2xl p-5 space-y-4">
            <h2 className="text-sm font-semibold text-primary-theme">詞性與文法弱點分析</h2>

            {metrics.posWeakness.length > 0 ? (
              <div className="space-y-2.5">
                <div className="text-xs text-muted-theme">詞性遺忘／困難比率</div>
                {metrics.posWeakness.slice(0, 5).map((item) => (
                  <div key={item.pos} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono text-primary-theme">{item.pos}</span>
                      <span className="text-secondary-theme tabular-nums">
                        不熟悉率 {item.lapseRate}%（{item.totalReviews} 次）
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          item.lapseRate >= 40 ? 'bg-amber-500' : 'bg-emerald-500'
                        }`}
                        style={{ width: `${Math.max(4, item.lapseRate)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-muted-theme">
                完成幾次記憶卡評分後，系統將自動統計各詞性（v. / n. / adj. / phr.）的弱點比率。
              </p>
            )}

            <div className="pt-3 border-t border-[var(--border-subtle)] space-y-2">
              <div className="text-xs text-muted-theme">實戰測驗文法錯題排行</div>
              {grammarWeaknessList.length > 0 ? (
                <div className="space-y-1.5">
                  {grammarWeaknessList.map((g) => (
                    <div key={g.point} className="flex items-center justify-between text-xs surface-elevated rounded-lg px-3 py-2">
                      <span className="text-primary-theme">{g.point}</span>
                      <span className="text-amber-500 font-medium">答錯 {g.wrongCount} 次</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-muted-theme">
                  尚無實戰測驗錯題紀錄；前往「實戰測驗」練習後會即時彙整文法弱點。
                </p>
              )}
            </div>
          </section>

          {/* Weekly Learning Summary Report */}
          <section className="surface-card rounded-2xl p-5 space-y-3">
            <h2 className="text-sm font-semibold text-primary-theme flex items-center gap-2">
              <Award className="w-4 h-4 text-emerald-500" />
              本週學習報告與下週建議
            </h2>
            <ul className="text-xs text-secondary-theme space-y-1.5 list-disc pl-4">
              <li>
                本週新學 <strong className="text-primary-theme">{metrics.weeklyLearned}</strong> 個單字，累積學習{' '}
                <strong className="text-primary-theme">{metrics.totalLearned}</strong> 個單字。
              </li>
              <li>
                {weakestWords.length > 0
                  ? `最需要加強單字：${weakestWords.map((w) => w.vocab.word).join(', ')}`
                  : '目前無高遺忘率弱點單字，請維持每日到期複習節奏。'}
              </li>
              <li>
                下週建議：優先清空每日到期複習，再完成 20 個新單字；針對硬體研發與商務高頻詞多聽例句培養語感。
              </li>
            </ul>
          </section>
        </div>
      </div>

      {/* Explicit Non-ETS Disclaimer */}
      <div className="surface-elevated rounded-xl px-4 py-3 flex items-start gap-2.5 text-xs text-muted-theme">
        <Info className="w-4 h-4 shrink-0 mt-0.5 text-secondary-theme" />
        <p>
          統計說明：本頁顯示的「記憶保留率」為本 App 複習評分中選擇「記得」與「熟悉」的比例；單字難度標籤（600–900）為本系統內部學習分級，並非 ETS 官方統計數據，亦不直接等同正式 TOEIC 測驗成績。
        </p>
      </div>
    </div>
  );
};
