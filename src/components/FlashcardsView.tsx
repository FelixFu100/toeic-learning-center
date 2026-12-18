import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Keyboard,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Undo2,
  Volume2,
} from 'lucide-react';
import { ReviewRating, StudyMode, VocabularyItem } from '../types/models';
import { UndoReviewSnapshot, useApp } from '../context/AppContext';
import { createInitialProgress, previewRatingIntervals, sortReviewQueue } from '../services/fsrsEngine';
import { speechService } from '../services/speechService';

const RESUME_STORAGE_KEY = 'toeic_flashcard_resume_v1';

interface SavedResumeState {
  mode: StudyMode;
  title: string;
  cardIds: string[];
  index: number;
  savedAt: string;
}

export const FlashcardsView: React.FC = () => {
  const {
    userId,
    vocabulary,
    progressMap,
    todayAssignment,
    carryoverIds,
    studyLaunch,
    settings,
    rateCard,
    undoRating,
    toggleFavorite,
    openQuickAdd,
    setActiveView,
    showToast,
  } = useApp();

  const vocabById = useMemo(() => new Map(vocabulary.map((v) => [v.id, v])), [vocabulary]);

  const [mode, setMode] = useState<StudyMode>('daily');
  const [sessionTitle, setSessionTitle] = useState('今日新單字');
  const [queueIds, setQueueIds] = useState<string[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [isCompleted, setIsCompleted] = useState(false);
  const [speechError, setSpeechError] = useState<string | null>(null);
  const [speakingText, setSpeakingText] = useState<string | null>(null);
  const [undoStack, setUndoStack] = useState<UndoReviewSnapshot[]>([]);
  const [sessionReviewedCount, setSessionReviewedCount] = useState(0);
  const [retryCounter, setRetryCounter] = useState<Record<string, number>>({});
  const [showShortcutsHint, setShowShortcutsHint] = useState(false);

  const cardShownAtRef = useRef<number>(Date.now());
  const touchStartXRef = useRef<number | null>(null);

  // Build queue for a given mode
  const buildQueueForMode = useCallback(
    (targetMode: StudyMode): { ids: string[]; title: string } => {
      const nowMs = Date.now();
      const progressList = Array.from(progressMap.values());

      if (targetMode === 'due') {
        const due = sortReviewQueue(
          progressList.filter((p) => p.firstLearnedAt !== null && new Date(p.dueAt).getTime() <= nowMs),
        );
        return { ids: due.map((p) => p.vocabularyId), title: '到期複習單字' };
      }
      if (targetMode === 'weak') {
        const weak = sortReviewQueue(progressList.filter((p) => p.isWeak));
        return { ids: weak.map((p) => p.vocabularyId), title: '今日弱點驗收' };
      }
      if (targetMode === 'favorite') {
        return {
          ids: progressList.filter((p) => p.isFavorite).map((p) => p.vocabularyId),
          title: '收藏單字複習',
        };
      }
      const todayIds = todayAssignment?.vocabularyIds ?? [];
      const completedSet = new Set(todayAssignment?.completedVocabularyIds ?? []);
      const remaining = todayIds.filter((vid) => !completedSet.has(vid) && !progressMap.get(vid)?.firstLearnedAt);
      const combined = [...remaining, ...carryoverIds.filter((id) => !remaining.includes(id))];
      return { ids: combined.length > 0 ? combined : todayIds, title: '今日新單字' };
    },
    [progressMap, todayAssignment, carryoverIds],
  );

  // Initialize from explicit launch, saved pause state, or default daily queue
  useEffect(() => {
    if (studyLaunch) {
      setMode(studyLaunch.mode);
      setSessionTitle(studyLaunch.title);
      setQueueIds(studyLaunch.cardIds);
      setCurrentIndex(0);
      setIsFlipped(false);
      setIsPaused(false);
      setIsCompleted(false);
      setSessionReviewedCount(0);
      setRetryCounter({});
      cardShownAtRef.current = Date.now();
      return;
    }

    // Check paused resume state
    try {
      const raw = localStorage.getItem(RESUME_STORAGE_KEY);
      if (raw) {
        const saved = JSON.parse(raw) as SavedResumeState;
        const validIds = saved.cardIds.filter((id) => vocabById.has(id));
        if (validIds.length > 0 && saved.index < validIds.length) {
          setMode(saved.mode);
          setSessionTitle(saved.title);
          setQueueIds(validIds);
          setCurrentIndex(saved.index);
          setIsFlipped(false);
          setIsPaused(false);
          setIsCompleted(false);
          cardShownAtRef.current = Date.now();
          return;
        }
      }
    } catch {
      // ignore resume parse errors
    }

    const built = buildQueueForMode('daily');
    setMode('daily');
    setSessionTitle(built.title);
    setQueueIds(built.ids);
    setCurrentIndex(0);
    setIsFlipped(false);
    setIsCompleted(false);
    cardShownAtRef.current = Date.now();
    // Only run on explicit launch or initial mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [studyLaunch]);

  // Persist current session progress for pause/resume across reloads
  useEffect(() => {
    if (queueIds.length === 0 || isCompleted) {
      try {
        localStorage.removeItem(RESUME_STORAGE_KEY);
      } catch {
        // ignore
      }
      return;
    }
    const payload: SavedResumeState = {
      mode,
      title: sessionTitle,
      cardIds: queueIds,
      index: currentIndex,
      savedAt: new Date().toISOString(),
    };
    try {
      localStorage.setItem(RESUME_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // ignore
    }
  }, [mode, sessionTitle, queueIds, currentIndex, isCompleted]);

  const switchMode = (newMode: StudyMode) => {
    const built = buildQueueForMode(newMode);
    setMode(newMode);
    setSessionTitle(built.title);
    setQueueIds(built.ids);
    setCurrentIndex(0);
    setIsFlipped(false);
    setIsPaused(false);
    setIsCompleted(false);
    setSessionReviewedCount(0);
    setRetryCounter({});
    cardShownAtRef.current = Date.now();
  };

  const currentCard: VocabularyItem | undefined = queueIds[currentIndex]
    ? vocabById.get(queueIds[currentIndex])
    : undefined;

  const currentProgress = useMemo(() => {
    if (!currentCard) return null;
    return progressMap.get(currentCard.id) ?? createInitialProgress(userId, currentCard.id);
  }, [currentCard, progressMap, userId]);

  const intervalPreviews = useMemo(() => {
    if (!currentProgress) return { 1: '10 分鐘', 2: '1 天', 3: '3 天', 4: '7 天' } as Record<ReviewRating, string>;
    return previewRatingIntervals(currentProgress);
  }, [currentProgress]);

  const speakText = useCallback(
    async (text: string) => {
      setSpeechError(null);
      setSpeakingText(text);
      const res = await speechService.speak(text, {
        accent: settings.speechAccent,
        rate: settings.speechRate,
        voiceUri: settings.speechVoiceUri || undefined,
        fallbackTtsEndpoint: settings.fallbackTtsEndpoint || undefined,
      });
      setSpeakingText(null);
      if (!res.ok && res.error) {
        setSpeechError(res.error);
      }
    },
    [settings],
  );

  // Auto-play pronunciation ONLY when enabled in settings (default OFF)
  useEffect(() => {
    if (!settings.autoPlayAudio || !currentCard || isPaused || isCompleted) return;
    speakText(currentCard.word);
  }, [currentCard?.id, settings.autoPlayAudio, isPaused, isCompleted, speakText]);

  const handleRate = useCallback(
    async (rating: ReviewRating) => {
      if (!currentCard || isPaused) return;
      const durationMs = Math.max(500, Date.now() - cardShownAtRef.current);
      const snapshot = await rateCard(currentCard.id, rating, mode, durationMs);
      setUndoStack((prev) => [...prev.slice(-19), snapshot]);
      setSessionReviewedCount((c) => c + 1);

      // In weak verification mode, re-queue "Again" cards at most once (max 2 attempts total)
      // to reinforce recall WITHOUT causing infinite loops!
      let nextQueue = queueIds;
      if (mode === 'weak' && rating === 1) {
        const attempts = (retryCounter[currentCard.id] ?? 0) + 1;
        if (attempts < 2) {
          setRetryCounter((prev) => ({ ...prev, [currentCard.id]: attempts }));
          nextQueue = [...queueIds, currentCard.id];
          setQueueIds(nextQueue);
          showToast('已加入本輪弱點驗收末段再次確認（每字最多重練 1 次，避免無限循環）。');
        }
      }

      if (currentIndex + 1 >= nextQueue.length) {
        setIsCompleted(true);
        setIsFlipped(false);
      } else {
        setCurrentIndex((idx) => idx + 1);
        setIsFlipped(false);
        cardShownAtRef.current = Date.now();
      }
    },
    [currentCard, isPaused, rateCard, mode, queueIds, retryCounter, currentIndex, showToast],
  );

  const handleUndo = useCallback(async () => {
    const last = undoStack[undoStack.length - 1];
    if (!last) return;
    setUndoStack((prev) => prev.slice(0, -1));
    await undoRating(last);
    setIsCompleted(false);
    setCurrentIndex((idx) => Math.max(0, idx - 1));
    setIsFlipped(true);
    cardShownAtRef.current = Date.now();
  }, [undoStack, undoRating]);

  const goPrev = useCallback(() => {
    if (currentIndex > 0) {
      setCurrentIndex((idx) => idx - 1);
      setIsFlipped(false);
      cardShownAtRef.current = Date.now();
    }
  }, [currentIndex]);

  const goNext = useCallback(() => {
    if (currentIndex + 1 < queueIds.length) {
      setCurrentIndex((idx) => idx + 1);
      setIsFlipped(false);
      cardShownAtRef.current = Date.now();
    }
  }, [currentIndex, queueIds.length]);

  // Keyboard shortcuts: Space flip, P play word, E play example, 1-4 rate, Z undo, ArrowLeft/Right
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      if (!currentCard || isPaused || isCompleted) return;

      if (e.code === 'Space') {
        e.preventDefault();
        setIsFlipped((f) => !f);
      } else if (e.key.toLowerCase() === 'p') {
        e.preventDefault();
        speakText(currentCard.word);
      } else if (e.key.toLowerCase() === 'e' && currentCard.exampleEn) {
        e.preventDefault();
        speakText(currentCard.exampleEn);
      } else if (e.key === '1') {
        e.preventDefault();
        handleRate(1);
      } else if (e.key === '2') {
        e.preventDefault();
        handleRate(2);
      } else if (e.key === '3') {
        e.preventDefault();
        handleRate(3);
      } else if (e.key === '4') {
        e.preventDefault();
        handleRate(4);
      } else if (e.key.toLowerCase() === 'z' || e.key === 'Backspace') {
        if (undoStack.length > 0) {
          e.preventDefault();
          handleUndo();
        }
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goPrev();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        goNext();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentCard, isPaused, isCompleted, speakText, handleRate, handleUndo, undoStack.length, goPrev, goNext]);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartXRef.current = e.touches[0].clientX;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartXRef.current === null) return;
    const dx = e.changedTouches[0].clientX - touchStartXRef.current;
    touchStartXRef.current = null;
    if (Math.abs(dx) < 55) return;
    if (dx > 0) goPrev();
    else goNext();
  };

  const progressPct = queueIds.length > 0 ? Math.round(((Math.min(currentIndex + 1, queueIds.length)) / queueIds.length) * 100) : 0;

  return (
    <div className="space-y-4 max-w-2xl mx-auto">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-2">
        <button
          onClick={() => setActiveView('today')}
          className="inline-flex items-center gap-1.5 text-sm text-secondary-theme hover:text-primary-theme cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{sessionTitle}</span>
        </button>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => openQuickAdd()}
            title="只輸入英文即自動補全並加入記憶"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs bg-emerald-600/15 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-600/25 font-medium cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>新增單字</span>
          </button>
          {undoStack.length > 0 && (
            <button
              onClick={handleUndo}
              title="撤銷上次評分 (Z)"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs surface-elevated text-secondary-theme hover:text-primary-theme cursor-pointer"
            >
              <Undo2 className="w-3.5 h-3.5" />
              <span>撤銷</span>
            </button>
          )}
          <button
            onClick={() => setIsPaused((p) => !p)}
            title={isPaused ? '恢復學習' : '暫停學習'}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs surface-elevated text-secondary-theme hover:text-primary-theme cursor-pointer"
          >
            {isPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
            <span>{isPaused ? '恢復' : '暫停'}</span>
          </button>
          <button
            onClick={() => setShowShortcutsHint((s) => !s)}
            title="鍵盤快捷鍵說明"
            className="hidden sm:inline-flex items-center p-1.5 rounded-lg surface-elevated text-secondary-theme hover:text-primary-theme cursor-pointer"
          >
            <Keyboard className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Mode Switcher Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {(
          [
            { id: 'daily', label: '今日新單字' },
            { id: 'due', label: '到期複習' },
            { id: 'weak', label: '弱點驗收' },
            { id: 'favorite', label: '收藏單字' },
          ] as Array<{ id: StudyMode; label: string }>
        ).map((m) => (
          <button
            key={m.id}
            onClick={() => switchMode(m.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
              mode === m.id
                ? 'bg-emerald-600/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30'
                : 'surface-elevated text-secondary-theme hover:text-primary-theme'
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      {showShortcutsHint && (
        <div className="surface-elevated rounded-xl px-4 py-2.5 text-xs text-secondary-theme flex flex-wrap gap-x-4 gap-y-1">
          <span><kbd className="font-mono text-primary-theme">Space</kbd> 翻面</span>
          <span><kbd className="font-mono text-primary-theme">P</kbd> 單字發音</span>
          <span><kbd className="font-mono text-primary-theme">E</kbd> 例句朗讀</span>
          <span><kbd className="font-mono text-primary-theme">1-4</kbd> 記憶評分</span>
          <span><kbd className="font-mono text-primary-theme">Z</kbd> 撤銷</span>
          <span><kbd className="font-mono text-primary-theme">← / →</kbd> 切換卡片</span>
        </div>
      )}

      {/* Progress Bar */}
      {queueIds.length > 0 && !isCompleted && (
        <div className="flex items-center gap-3">
          <div className="flex-1 h-1.5 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full bg-emerald-500 transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <span className="text-xs font-medium text-secondary-theme tabular-nums">
            {currentIndex + 1} / {queueIds.length}
          </span>
        </div>
      )}

      {/* Speech Error Banner (explicit in-app feedback, never redirects) */}
      {speechError && (
        <div className="rounded-xl px-4 py-3 bg-amber-500/10 border border-amber-500/30 text-xs text-amber-600 dark:text-amber-300">
          {speechError}
        </div>
      )}

      {/* Empty Queue State */}
      {queueIds.length === 0 && (
        <div className="surface-card rounded-2xl p-10 text-center space-y-4">
          <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
          <div className="space-y-1">
            <h2 className="text-lg font-semibold text-primary-theme">目前此佇列沒有待學習單字</h2>
            <p className="text-sm text-secondary-theme">
              {mode === 'due'
                ? '所有到期單字皆已複習完成，系統會依 FSRS 演算法自動安排下次複習時間。'
                : mode === 'weak'
                  ? '太棒了！目前沒有標記為不熟悉的弱點單字。'
                  : '可切換上方模式或前往單字庫新增／匯入更多單字。'}
            </p>
          </div>
          <div className="flex items-center justify-center gap-3 pt-2">
            <button
              onClick={() => switchMode('daily')}
              className="btn-primary-accent px-4 py-2 rounded-xl text-sm font-medium cursor-pointer"
            >
              前往今日新單字
            </button>
            <button
              onClick={() => setActiveView('today')}
              className="surface-elevated px-4 py-2 rounded-xl text-sm text-primary-theme cursor-pointer"
            >
              返回首頁
            </button>
          </div>
        </div>
      )}

      {/* Paused Overlay */}
      {queueIds.length > 0 && isPaused && (
        <div className="surface-card rounded-2xl p-10 text-center space-y-4">
          <Pause className="w-10 h-10 text-emerald-500 mx-auto" />
          <div>
            <h2 className="text-lg font-semibold text-primary-theme">學習已暫停</h2>
            <p className="text-sm text-secondary-theme mt-1">
              進度已保存在第 {currentIndex + 1} / {queueIds.length} 張卡片，隨時可回來繼續。
            </p>
          </div>
          <button
            onClick={() => {
              setIsPaused(false);
              cardShownAtRef.current = Date.now();
            }}
            className="btn-primary-accent px-5 py-2.5 rounded-xl text-sm font-medium cursor-pointer"
          >
            繼續學習
          </button>
        </div>
      )}

      {/* Session Completed Summary */}
      {queueIds.length > 0 && isCompleted && (
        <div className="surface-card rounded-2xl p-8 sm:p-10 text-center space-y-5">
          <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto" />
          <div className="space-y-1.5">
            <h2 className="text-xl font-semibold text-primary-theme">{sessionTitle} 已完成！</h2>
            <p className="text-sm text-secondary-theme">
              本次共完成 <strong className="text-primary-theme">{sessionReviewedCount}</strong> 次記憶評分，FSRS 已自動排定下次複習時間。
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              onClick={() => setActiveView('today')}
              className="btn-primary-accent px-5 py-2.5 rounded-xl text-sm font-medium cursor-pointer"
            >
              回到今日學習
            </button>
            <button
              onClick={() => switchMode('weak')}
              className="surface-elevated px-4 py-2.5 rounded-xl text-sm text-primary-theme cursor-pointer"
            >
              進行弱點驗收
            </button>
            <button
              onClick={() => {
                setCurrentIndex(0);
                setIsCompleted(false);
                setIsFlipped(false);
              }}
              className="surface-elevated px-4 py-2.5 rounded-xl text-sm text-secondary-theme hover:text-primary-theme inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              再複習一次
            </button>
          </div>
        </div>
      )}

      {/* Active Flashcard */}
      {currentCard && !isPaused && !isCompleted && (
        <>
          <div
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            onClick={() => setIsFlipped((f) => !f)}
            role="button"
            tabIndex={0}
            aria-label={isFlipped ? '點擊翻回單字正面' : '點擊翻面查看中文解釋與例句'}
            onKeyDown={(e) => {
              if (e.key === 'Enter') setIsFlipped((f) => !f);
            }}
            className="surface-card rounded-2xl p-6 sm:p-8 min-h-[380px] flex flex-col justify-between cursor-pointer select-none transition-colors hover:border-[var(--border-strong)]"
          >
            {/* Card Top Metadata */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-semibold tracking-[0.14em] uppercase text-secondary-theme">
                  {currentCard.category}
                </span>
                <span className="text-[11px] px-2 py-0.5 rounded-md surface-elevated text-muted-theme">
                  參考難度 {currentCard.difficultyLevel}
                </span>
              </div>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  toggleFavorite(currentCard.id);
                }}
                aria-label={currentProgress?.isFavorite ? '取消收藏' : '收藏單字'}
                className={`p-2 rounded-lg transition-colors cursor-pointer ${
                  currentProgress?.isFavorite
                    ? 'text-amber-500 bg-amber-500/10'
                    : 'text-muted-theme hover:text-primary-theme'
                }`}
              >
                <Bookmark className={`w-4 h-4 ${currentProgress?.isFavorite ? 'fill-current' : ''}`} />
              </button>
            </div>

            {/* Word Focal Point (Always visible on Front & Back top) */}
            <div className={`text-center ${isFlipped ? 'py-4 border-b border-[var(--border-subtle)]' : 'py-14'}`}>
              <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight text-primary-theme break-words">
                {currentCard.word}
              </h2>
              {settings.showIpa && currentCard.ipa && (
                <p className="text-sm sm:text-base text-secondary-theme font-mono mt-2">
                  {currentCard.ipa}
                </p>
              )}

              {/* In-App Speech Controls */}
              <div
                className="flex items-center justify-center gap-2 mt-4"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  onClick={() => speakText(currentCard.word)}
                  aria-label={`播放 ${currentCard.word} 發音`}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl surface-elevated text-sm font-medium transition-colors cursor-pointer ${
                    speakingText === currentCard.word
                      ? 'text-emerald-500 border-emerald-500/40'
                      : 'text-primary-theme hover:border-[var(--border-strong)]'
                  }`}
                >
                  <Volume2 className="w-4 h-4 text-emerald-500" />
                  <span>發音 ({settings.speechAccent === 'en-GB' ? 'UK' : 'US'})</span>
                </button>
              </div>
            </div>

            {/* Front Hint OR Back Detailed Content */}
            {!isFlipped ? (
              <div className="pt-6 text-center">
                <p className="text-xs text-muted-theme">
                  點擊卡片或按 <kbd className="font-mono px-1.5 py-0.5 rounded surface-elevated text-secondary-theme">Space</kbd> 顯示中文解釋與例句
                </p>
              </div>
            ) : (
              <div className="pt-5 space-y-5 text-left" onClick={(e) => e.stopPropagation()}>
                {/* Meaning & Word Family */}
                <div className="space-y-1.5">
                  <div className="text-base sm:text-lg font-semibold text-primary-theme">
                    <span className="text-emerald-600 dark:text-emerald-400 font-mono mr-2">{currentCard.pos}</span>
                    {currentCard.meaningZh}
                  </div>
                  {currentCard.wordFamily.length > 0 && (
                    <div className="space-y-1 pt-1">
                      {currentCard.wordFamily.map((wf, idx) => (
                        <div key={idx} className="text-sm text-secondary-theme">
                          <span className="text-primary-theme font-medium">{wf.formWord}</span>{' '}
                          {wf.pos && <span className="text-muted-theme">({wf.pos})</span>}{' '}
                          <span>{wf.meaningZh}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Collocations */}
                {currentCard.collocations.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-[11px] font-semibold tracking-[0.14em] uppercase text-muted-theme">
                      COLLOCATIONS · 固定搭配
                    </div>
                    <div className="space-y-1.5">
                      {currentCard.collocations.map((col, idx) => (
                        <div key={idx} className="flex items-center justify-between gap-2 text-sm">
                          <div>
                            <span className="text-primary-theme font-medium">{col.phraseEn}</span>
                            {col.meaningZh && (
                              <span className="text-secondary-theme"> — {col.meaningZh}</span>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => speakText(col.phraseEn)}
                            aria-label={`播放搭配詞 ${col.phraseEn}`}
                            className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/5 text-secondary-theme hover:text-emerald-500 shrink-0 cursor-pointer"
                          >
                            <Volume2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Example Sentence */}
                {currentCard.exampleEn && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold tracking-[0.14em] uppercase text-muted-theme">
                        EXAMPLE · TOEIC 例句
                      </span>
                      <button
                        type="button"
                        onClick={() => speakText(currentCard.exampleEn)}
                        aria-label="朗讀完整例句"
                        className="inline-flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                        <span>朗讀例句</span>
                      </button>
                    </div>
                    <p className="text-sm sm:text-[15px] text-primary-theme leading-relaxed">
                      {currentCard.exampleEn}
                    </p>
                    {currentCard.exampleZh && (
                      <p className="text-sm text-secondary-theme leading-relaxed">
                        {currentCard.exampleZh}
                      </p>
                    )}
                  </div>
                )}

                {/* Synonyms, Confusable Words, Usage Note */}
                {(currentCard.synonyms.length > 0 ||
                  currentCard.confusableWords.length > 0 ||
                  currentCard.usageNote) && (
                  <div className="pt-3 border-t border-[var(--border-subtle)] space-y-2 text-xs">
                    {currentCard.synonyms.length > 0 && (
                      <div>
                        <span className="text-muted-theme">近義詞：</span>
                        <span className="text-secondary-theme">{currentCard.synonyms.join(', ')}</span>
                      </div>
                    )}
                    {currentCard.confusableWords.length > 0 && (
                      <div>
                        <span className="text-muted-theme">易混淆：</span>
                        <span className="text-secondary-theme">{currentCard.confusableWords.join(' · ')}</span>
                      </div>
                    )}
                    {currentCard.usageNote && (
                      <div className="surface-elevated rounded-xl px-3.5 py-2.5 text-secondary-theme leading-relaxed">
                        <span className="font-semibold text-primary-theme mr-1">用法提醒：</span>
                        {currentCard.usageNote}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Rating Buttons (4 FSRS grades matching mockup) */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <button
              type="button"
              onClick={() => handleRate(1)}
              className="rounded-xl py-3 px-3 border border-rose-500/40 bg-rose-500/8 hover:bg-rose-500/15 text-rose-600 dark:text-rose-400 transition-colors cursor-pointer"
            >
              <div className="text-sm font-semibold">1 · 忘記</div>
              <div className="text-[11px] opacity-80 mt-0.5">{intervalPreviews[1]}</div>
            </button>
            <button
              type="button"
              onClick={() => handleRate(2)}
              className="rounded-xl py-3 px-3 border border-amber-500/40 bg-amber-500/8 hover:bg-amber-500/15 text-amber-600 dark:text-amber-400 transition-colors cursor-pointer"
            >
              <div className="text-sm font-semibold">2 · 困難</div>
              <div className="text-[11px] opacity-80 mt-0.5">{intervalPreviews[2]}</div>
            </button>
            <button
              type="button"
              onClick={() => handleRate(3)}
              className="rounded-xl py-3 px-3 border border-emerald-500/45 bg-emerald-500/10 hover:bg-emerald-500/18 text-emerald-600 dark:text-emerald-400 transition-colors cursor-pointer"
            >
              <div className="text-sm font-semibold">3 · 記得</div>
              <div className="text-[11px] opacity-80 mt-0.5">{intervalPreviews[3]}</div>
            </button>
            <button
              type="button"
              onClick={() => handleRate(4)}
              className="rounded-xl py-3 px-3 border border-sky-500/40 bg-sky-500/8 hover:bg-sky-500/15 text-sky-600 dark:text-sky-400 transition-colors cursor-pointer"
            >
              <div className="text-sm font-semibold">4 · 熟悉</div>
              <div className="text-[11px] opacity-80 mt-0.5">{intervalPreviews[4]}</div>
            </button>
          </div>

          {/* Card Prev / Next Footer Controls */}
          <div className="flex items-center justify-between pt-1">
            <button
              type="button"
              onClick={goPrev}
              disabled={currentIndex === 0}
              className="inline-flex items-center gap-1 text-xs text-secondary-theme hover:text-primary-theme disabled:opacity-30 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
              上一張
            </button>
            <span className="text-[11px] text-muted-theme">左右滑動可切換單字</span>
            <button
              type="button"
              onClick={goNext}
              disabled={currentIndex + 1 >= queueIds.length}
              className="inline-flex items-center gap-1 text-xs text-secondary-theme hover:text-primary-theme disabled:opacity-30 cursor-pointer"
            >
              下一張
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </>
      )}
    </div>
  );
};
