import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Flame,
  GraduationCap,
  HardDrive,
  Layers,
  RotateCcw,
} from 'lucide-react';
import { GRAMMAR_CHAPTERS } from '../data/grammarLessons';
import { useApp } from '../context/AppContext';
import { formatHeaderDateEn, formatHeaderDateZh, getExamCountdownDays } from '../utils/date';

export const DashboardView: React.FC = () => {
  const {
    profile,
    settings,
    metrics,
    driveConfig,
    driveSyncing,
    updateDriveConfig,
    triggerDriveSync,
    startStudySession,
    setActiveView,
    showToast,
  } = useApp();

  const [quickPin, setQuickPin] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);

  const needsDriveUnlock =
    driveConfig.mode === 'apps_script' && Boolean(driveConfig.appsScriptUrl) && !driveConfig.appsScriptToken;

  const handleQuickUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickPin.trim()) return;
    setPinError(null);
    updateDriveConfig({ mode: 'apps_script', appsScriptToken: quickPin.trim(), autoSync: true });
    const res = await triggerDriveSync(true);
    if (res.ok) {
      showToast('Google 雲端硬碟三裝置自動同步已啟用！');
      setQuickPin('');
    } else {
      updateDriveConfig({ appsScriptToken: '' });
      setPinError(res.message);
    }
  };

  const countdownDays = getExamCountdownDays(profile.examDate);
  const newProgressPct =
    metrics.todayNewTarget > 0
      ? Math.min(100, Math.round((metrics.todayNewDone / metrics.todayNewTarget) * 100))
      : 0;

  // Priority order: Due reviews -> 20 new words -> Weak words -> Practice
  const primaryAction = (() => {
    if (metrics.dueCount > 0) {
      return {
        label: `複習到期單字 (${metrics.dueCount})`,
        sub: '優先順序 1 · 鞏固記憶曲線',
        onClick: () => startStudySession('due'),
      };
    }
    if (metrics.todayNewDone < metrics.todayNewTarget || metrics.carryoverCount > 0) {
      return {
        label: metrics.todayNewDone > 0 ? '繼續今日學習' : '開始今日學習',
        sub:
          metrics.carryoverCount > 0
            ? `今日進度 ${metrics.todayNewDone}/${metrics.todayNewTarget}（含前期保留 ${metrics.carryoverCount} 字）`
            : `今日新單字 ${metrics.todayNewDone} / ${metrics.todayNewTarget}`,
        onClick: () => startStudySession('daily'),
      };
    }
    if (metrics.weakCount > 0) {
      return {
        label: `加強不熟悉單字 (${metrics.weakCount})`,
        sub: '今日弱點驗收',
        onClick: () => startStudySession('weak'),
      };
    }
    return {
      label: '開始實戰測驗',
      sub: '今日單字任務已完成！前往測驗鞏固',
      onClick: () => setActiveView('practice'),
    };
  })();

  const maxBar = Math.max(5, ...metrics.last7Days.map((d) => d.count));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <p className="text-xs font-medium tracking-[0.14em] text-secondary-theme">
            {formatHeaderDateEn()} · {formatHeaderDateZh()}
          </p>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-primary-theme mt-1">
            今日學習
          </h1>
        </div>
        <div className="flex items-center gap-4 text-sm text-secondary-theme">
          <span className="inline-flex items-center gap-1.5">
            <Flame className="w-4 h-4 text-amber-500" />
            連續 <strong className="text-primary-theme font-semibold">{metrics.streakDays}</strong> 天
          </span>
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
            完成率 <strong className="text-primary-theme font-semibold">{metrics.todayCompletionRate}%</strong>
          </span>
        </div>
      </div>

      {/* One-tap Google Drive Cross-Device Sync Activation Banner */}
      {needsDriveUnlock && (
        <form
          onSubmit={handleQuickUnlock}
          className="surface-card rounded-2xl p-4 sm:p-5 border-emerald-500/40 space-y-3"
        >
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/12 text-emerald-500 flex items-center justify-center shrink-0">
              <HardDrive className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold text-primary-theme">
                啟用 Google 雲端硬碟跨裝置自動同步
              </div>
              <p className="text-xs text-secondary-theme mt-0.5">
                雲端資料庫（TOEIC Learning Center）已連線就緒。輸入同步密碼並點確認，此裝置即永久啟用自動同步。
              </p>
            </div>
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="password"
              value={quickPin}
              onChange={(e) => setQuickPin(e.target.value)}
              placeholder="輸入同步密碼"
              className="flex-1 rounded-xl surface-elevated px-3.5 py-2.5 text-sm text-primary-theme focus:outline-none focus:border-emerald-500"
            />
            <button
              type="submit"
              disabled={driveSyncing || !quickPin.trim()}
              className="btn-primary-accent px-5 py-2.5 rounded-xl text-sm font-medium disabled:opacity-40 cursor-pointer whitespace-nowrap"
            >
              {driveSyncing ? '驗證同步中…' : '確認並啟用同步'}
            </button>
          </div>
          {pinError && <p className="text-xs text-rose-500">{pinError}</p>}
        </form>
      )}

      {/* Main Dashboard Card (matches clean dark minimalist mockup) */}
      <section className="surface-card rounded-2xl p-5 sm:p-7 space-y-6">
        {/* Countdown + Secondary Totals */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5 pb-6 border-b border-[var(--border-subtle)]">
          <div>
            <p className="text-xs text-secondary-theme">距離 TOEIC 考試（{profile.examDate}）</p>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-4xl sm:text-5xl font-semibold tracking-tight text-primary-theme tabular-nums">
                {countdownDays}
              </span>
              <span className="text-lg text-secondary-theme">天</span>
            </div>
            <p className="text-xs text-secondary-theme mt-1.5">
              目標 {profile.targetScore} 分 · 目前預估 {profile.currentLevelEstimate} 分
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3 sm:gap-5">
            <div className="surface-elevated rounded-xl px-3.5 py-2.5">
              <div className="text-[11px] text-secondary-theme">累積學習</div>
              <div className="text-xl font-semibold text-primary-theme mt-0.5 tabular-nums">
                {metrics.totalLearned}
              </div>
            </div>
            <div className="surface-elevated rounded-xl px-3.5 py-2.5">
              <div className="text-[11px] text-secondary-theme">已掌握</div>
              <div className="text-xl font-semibold text-emerald-500 mt-0.5 tabular-nums">
                {metrics.masteredCount + metrics.familiarCount}
              </div>
            </div>
            <div className="surface-elevated rounded-xl px-3.5 py-2.5">
              <div className="text-[11px] text-secondary-theme">不熟悉</div>
              <div className="text-xl font-semibold text-amber-500 mt-0.5 tabular-nums">
                {metrics.weakCount}
              </div>
            </div>
          </div>
        </div>

        {/* Today New Words & Due Reviews */}
        <div className="grid grid-cols-2 gap-6">
          <div>
            <p className="text-xs text-secondary-theme">今日新單字</p>
            <div className="text-2xl sm:text-3xl font-semibold text-primary-theme mt-1 tabular-nums">
              {metrics.todayNewDone}
              <span className="text-secondary-theme font-normal">/{metrics.todayNewTarget}</span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-black/10 dark:bg-white/10 mt-3 overflow-hidden">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                style={{ width: `${newProgressPct}%` }}
              />
            </div>
            {metrics.carryoverCount > 0 && (
              <p className="text-[11px] text-amber-500 mt-1.5">
                另有 {metrics.carryoverCount} 個前期未完成單字已保留
              </p>
            )}
          </div>

          <div>
            <p className="text-xs text-secondary-theme">待複習</p>
            <div className="text-2xl sm:text-3xl font-semibold text-primary-theme mt-1 tabular-nums">
              {metrics.dueCount}
            </div>
            <p className="text-xs text-secondary-theme mt-2">到期單字（FSRS 排程）</p>
          </div>
        </div>

        {/* Primary CTA Button */}
        <div>
          <button
            onClick={primaryAction.onClick}
            className="w-full btn-primary-accent rounded-xl py-3.5 px-5 font-medium text-base flex items-center justify-center gap-2 cursor-pointer"
          >
            <span>{primaryAction.label}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
          <p className="text-center text-xs text-muted-theme mt-2">
            建議順序：到期複習 → {metrics.todayNewTarget} 個新單字 → 不熟悉單字驗收 → 實戰測驗
          </p>
        </div>

        {/* Action List Rows (matches mockup) */}
        <div className="divide-y divide-[var(--border-subtle)] border-t border-[var(--border-subtle)] pt-1">
          <button
            onClick={() => startStudySession('daily')}
            className="w-full py-3.5 flex items-center justify-between text-left hover:opacity-85 transition-opacity cursor-pointer"
          >
            <div className="flex items-center gap-3.5">
              <div className="w-9 h-9 rounded-lg surface-elevated flex items-center justify-center text-emerald-500">
                <Layers className="w-4 h-4" />
              </div>
              <div>
                <div className="text-sm font-medium text-primary-theme">開始今日新單字</div>
                <div className="text-xs text-secondary-theme">
                  已完成 {metrics.todayNewDone} / {metrics.todayNewTarget}（8 核心 · 5 中階 · 4 進階 · 3 片語）
                </div>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-muted-theme" />
          </button>

          <button
            onClick={() => startStudySession('due')}
            className="w-full py-3.5 flex items-center justify-between text-left hover:opacity-85 transition-opacity cursor-pointer"
          >
            <div className="flex items-center gap-3.5">
              <div className="w-9 h-9 rounded-lg surface-elevated flex items-center justify-center text-sky-500">
                <RotateCcw className="w-4 h-4" />
              </div>
              <div>
                <div className="text-sm font-medium text-primary-theme">複習到期單字</div>
                <div className="text-xs text-secondary-theme">
                  {metrics.dueCount > 0 ? `${metrics.dueCount} 個到期單字等待複習` : '目前沒有到期的複習單字'}
                </div>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-muted-theme" />
          </button>

          <button
            onClick={() => startStudySession('weak')}
            className="w-full py-3.5 flex items-center justify-between text-left hover:opacity-85 transition-opacity cursor-pointer"
          >
            <div className="flex items-center gap-3.5">
              <div className="w-9 h-9 rounded-lg surface-elevated flex items-center justify-center text-amber-500">
                <AlertCircle className="w-4 h-4" />
              </div>
              <div>
                <div className="text-sm font-medium text-primary-theme">弱點複習</div>
                <div className="text-xs text-secondary-theme">
                  {metrics.weakCount > 0
                    ? `${metrics.weakCount} 個不熟悉單字（含今日弱點驗收）`
                    : '尚無標記為不熟悉的單字'}
                </div>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-muted-theme" />
          </button>

          <button
            onClick={() => setActiveView('grammar')}
            className="w-full py-3.5 flex items-center justify-between text-left hover:opacity-85 transition-opacity cursor-pointer"
          >
            <div className="flex items-center gap-3.5">
              <div className="w-9 h-9 rounded-lg surface-elevated flex items-center justify-center text-emerald-500">
                <GraduationCap className="w-4 h-4" />
              </div>
              <div>
                <div className="text-sm font-medium text-primary-theme">文法教學（AI 動態白板課）</div>
                <div className="text-xs text-secondary-theme">
                  已完成 {(settings.completedGrammarIds ?? []).length} / {GRAMMAR_CHAPTERS.length} 章 · 關係代名詞、動名詞與不定詞圖解旁白
                </div>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-muted-theme" />
          </button>

          <button
            onClick={() => setActiveView('practice')}
            className="w-full py-3.5 flex items-center justify-between text-left hover:opacity-85 transition-opacity cursor-pointer"
          >
            <div className="flex items-center gap-3.5">
              <div className="w-9 h-9 rounded-lg surface-elevated flex items-center justify-center text-secondary-theme">
                <ClipboardCheck className="w-4 h-4" />
              </div>
              <div>
                <div className="text-sm font-medium text-primary-theme">每日實戰測驗</div>
                <div className="text-xs text-secondary-theme">
                  TOEIC Part 5 預覽演練 · Phase 2 完整擴充架構已就緒
                </div>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-muted-theme" />
          </button>
        </div>
      </section>

      {/* 7-Day Learning Trend */}
      <section className="surface-card rounded-2xl p-5 sm:p-6">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="text-sm font-semibold text-primary-theme">最近七天學習趨勢</h2>
            <p className="text-xs text-secondary-theme mt-0.5">
              每日實際評分複習次數（台灣時間 Asia/Taipei）
            </p>
          </div>
          <button
            onClick={() => setActiveView('analytics')}
            className="text-xs text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
          >
            查看完整分析
          </button>
        </div>

        <div className="grid grid-cols-7 gap-2 sm:gap-3 items-end h-32 pt-4">
          {metrics.last7Days.map((day) => {
            const heightPct = day.count === 0 ? 6 : Math.max(14, Math.round((day.count / maxBar) * 100));
            return (
              <div key={day.date} className="flex flex-col items-center gap-2 h-full justify-end">
                <span className="text-[11px] text-muted-theme tabular-nums">{day.count}</span>
                <div className="w-full max-w-[34px] flex-1 flex items-end">
                  <div
                    className={`w-full rounded-t-md transition-all duration-300 ${
                      day.count > 0 ? 'bg-emerald-600/80 dark:bg-emerald-500/75' : 'bg-black/8 dark:bg-white/8'
                    }`}
                    style={{ height: `${heightPct}%` }}
                  />
                </div>
                <span className="text-xs text-secondary-theme">{day.weekdayZh}</span>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
