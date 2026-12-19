import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Bookmark,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Compass,
  Eye,
  EyeOff,
  GraduationCap,
  Lightbulb,
  Loader2,
  MessageSquare,
  Pause,
  Play,
  RotateCcw,
  Send,
  SkipBack,
  SkipForward,
  Sparkles,
  Volume2,
  XCircle,
} from 'lucide-react';
import {
  GrammarChapter,
  GrammarDifficultyTier,
  WhiteboardScene,
  WhiteboardToken,
} from '../types/models';
import { GRAMMAR_CHAPTERS } from '../data/grammarLessons';
import { DIAGNOSTIC_QUESTIONS, GRAMMAR_QUESTION_BANK } from '../data/grammarQuestionBank';
import { useApp } from '../context/AppContext';
import {
  askAiGrammarTutor,
  generateCustomWhiteboardChapter,
  narrateWhiteboardScene,
  stopWhiteboardNarration,
  TutorMessage,
} from '../services/grammarTutorService';
import {
  buildDailyGrammarPlan,
  computeTopicMasteryList,
  computeWeeklyGrammarReport,
  GrammarMapStatus,
  selectAdaptiveGrammarQuestions,
} from '../services/grammarAdaptiveEngine';
import { speechService } from '../services/speechService';
import { GrammarQuizLaunch, GrammarQuizPanel } from './GrammarQuizPanel';
import { GrammarRadarChart } from './GrammarRadarChart';

type GrammarMainTab = 'coach' | 'whiteboard' | 'quiz' | 'mistakes' | 'analytics';

const CUSTOM_CHAPTERS_STORAGE_KEY = 'toeic_custom_grammar_chapters_v1';

function loadCustomChapters(): GrammarChapter[] {
  try {
    const raw = localStorage.getItem(CUSTOM_CHAPTERS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveCustomChapters(chapters: GrammarChapter[]): void {
  try {
    localStorage.setItem(CUSTOM_CHAPTERS_STORAGE_KEY, JSON.stringify(chapters));
  } catch {
    // ignore
  }
}

const TOKEN_ROLE_STYLES: Record<WhiteboardToken['role'], string> = {
  subject: 'bg-sky-500/15 border-sky-500/40 text-sky-600 dark:text-sky-300',
  verb: 'bg-emerald-500/15 border-emerald-500/45 text-emerald-600 dark:text-emerald-300',
  connector: 'bg-amber-500/15 border-amber-500/45 text-amber-600 dark:text-amber-300',
  highlight: 'bg-purple-500/15 border-purple-500/40 text-purple-600 dark:text-purple-300',
  object: 'bg-black/5 dark:bg-white/8 border-[var(--border-strong)] text-primary-theme',
  normal: 'bg-transparent border-dashed border-[var(--border-strong)] text-secondary-theme',
};

const MAP_STATUS_BADGE: Record<GrammarMapStatus, string> = {
  尚未學習: 'surface-elevated text-muted-theme',
  待診斷: 'bg-zinc-500/15 text-secondary-theme',
  學習中: 'bg-sky-500/15 text-sky-500',
  需要補強: 'bg-rose-500/15 text-rose-500',
  基本掌握: 'bg-emerald-500/15 text-emerald-500',
  穩定掌握: 'bg-emerald-600/20 text-emerald-400 border border-emerald-500/40',
  到期複習: 'bg-amber-500/15 text-amber-500',
};

export const GrammarView: React.FC = () => {
  const {
    profile,
    settings,
    grammarAttempts,
    grammarTopicSrs,
    grammarMistakes,
    updateSettings,
    updateGrammarMistakeMeta,
    showToast,
  } = useApp();

  const [mainTab, setMainTab] = useState<GrammarMainTab>('coach');
  const [quizLaunch, setQuizLaunch] = useState<GrammarQuizLaunch | null>(null);

  const [customChapters, setCustomChapters] = useState<GrammarChapter[]>(() => loadCustomChapters());
  const allChapters = useMemo(() => [...GRAMMAR_CHAPTERS, ...customChapters], [customChapters]);

  const [selectedChapterId, setSelectedChapterId] = useState<string>(GRAMMAR_CHAPTERS[0].id);
  const activeChapter = useMemo(
    () => allChapters.find((c) => c.id === selectedChapterId) ?? allChapters[0],
    [allChapters, selectedChapterId],
  );

  // Whiteboard player state
  const [sceneIndex, setSceneIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [narrationPhase, setNarrationPhase] = useState<'zh' | 'en' | 'idle'>('idle');
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(0.95);
  const [showStructureColors, setShowStructureColors] = useState(true);
  const isPlayingRef = useRef(false);

  // Whiteboard bottom sub-tab
  const [subTab, setSubTab] = useState<'quiz' | 'tutor'>('quiz');
  const [quizAnswers, setQuizAnswers] = useState<Record<string, string>>({});
  const [tutorInput, setTutorInput] = useState('');
  const [tutorLoading, setTutorLoading] = useState(false);
  const [tutorMessages, setTutorMessages] = useState<TutorMessage[]>([]);
  const [customTopic, setCustomTopic] = useState('');
  const [generatingTopic, setGeneratingTopic] = useState(false);

  // Mistake notebook filters
  const [mistakeTopicFilter, setMistakeTopicFilter] = useState<string>('all');
  const [mistakeDiffFilter, setMistakeDiffFilter] = useState<string>('all');
  const [mistakeStatusFilter, setMistakeStatusFilter] = useState<string>('unresolved');

  const completedIds = useMemo(() => new Set(settings.completedGrammarIds ?? []), [settings.completedGrammarIds]);

  // Real adaptive computations
  const masteryList = useMemo(
    () =>
      computeTopicMasteryList(
        GRAMMAR_CHAPTERS,
        grammarAttempts,
        grammarTopicSrs,
        grammarMistakes,
        completedIds,
      ),
    [grammarAttempts, grammarTopicSrs, grammarMistakes, completedIds],
  );

  const dailyPlan = useMemo(
    () => buildDailyGrammarPlan(GRAMMAR_CHAPTERS, masteryList, grammarAttempts, profile.examDate),
    [masteryList, grammarAttempts, profile.examDate],
  );

  const weeklyReport = useMemo(
    () => computeWeeklyGrammarReport(masteryList, grammarAttempts),
    [masteryList, grammarAttempts],
  );

  const questionById = useMemo(
    () => new Map(GRAMMAR_QUESTION_BANK.map((q) => [q.id, q])),
    [],
  );

  useEffect(() => {
    return () => {
      isPlayingRef.current = false;
      stopWhiteboardNarration();
    };
  }, []);

  const stopAudio = () => {
    isPlayingRef.current = false;
    stopWhiteboardNarration();
    setIsPlaying(false);
    setNarrationPhase('idle');
  };

  const selectChapter = (chapterId: string, openWhiteboardTab: boolean = false) => {
    stopAudio();
    setSelectedChapterId(chapterId);
    setSceneIndex(0);
    setQuizAnswers({});
    setTutorMessages([]);
    if (openWhiteboardTab) setMainTab('whiteboard');
  };

  const launchQuizPreset = (preset: 'diagnostic' | 'adaptive_15' | 'express_6' | 'timed_25') => {
    stopAudio();
    if (preset === 'diagnostic') {
      setQuizLaunch({
        mode: 'diagnostic',
        title: '30 題個人化 TOEIC 文法診斷測驗',
        questions: DIAGNOSTIC_QUESTIONS,
        deliveryMode: 'learning',
        secondsPerQuestion: 45,
        launchedAt: Date.now(),
      });
    } else if (preset === 'express_6') {
      setQuizLaunch({
        mode: 'adaptive_daily',
        title: '10 分鐘快速精華練習（6 題）',
        questions: selectAdaptiveGrammarQuestions(
          GRAMMAR_QUESTION_BANK,
          masteryList,
          grammarMistakes,
          grammarAttempts,
          6,
        ),
        deliveryMode: 'learning',
        secondsPerQuestion: 30,
        launchedAt: Date.now(),
      });
    } else if (preset === 'timed_25') {
      setQuizLaunch({
        mode: 'timed_exam',
        title: 'TOEIC Part 5 限時實戰（考試模式 · 25秒/題）',
        questions: selectAdaptiveGrammarQuestions(
          GRAMMAR_QUESTION_BANK,
          masteryList,
          grammarMistakes,
          grammarAttempts,
          15,
        ),
        deliveryMode: 'exam',
        secondsPerQuestion: 25,
        launchedAt: Date.now(),
      });
    } else {
      setQuizLaunch({
        mode: 'adaptive_daily',
        title: '今日 15 題自適應文法補強',
        questions: selectAdaptiveGrammarQuestions(
          GRAMMAR_QUESTION_BANK,
          masteryList,
          grammarMistakes,
          grammarAttempts,
          15,
        ),
        deliveryMode: 'learning',
        secondsPerQuestion: 30,
        launchedAt: Date.now(),
      });
    }
    setMainTab('quiz');
  };

  const launchTopicDrill = (topicId: string, titleLabel: string) => {
    stopAudio();
    const pool = GRAMMAR_QUESTION_BANK.filter((q) => q.topicId === topicId);
    if (pool.length === 0) {
      showToast('此單元目前尚無專項題目，將為您啟動綜合補強測驗。');
      launchQuizPreset('adaptive_15');
      return;
    }
    setQuizLaunch({
      mode: 'weak_focus',
      title: `專項弱點補強：${titleLabel}`,
      questions: pool,
      deliveryMode: 'learning',
      secondsPerQuestion: 30,
      launchedAt: Date.now(),
    });
    setMainTab('quiz');
  };

  // Whiteboard narration playback
  const currentScene: WhiteboardScene | undefined = activeChapter.scenes[sceneIndex];

  const playFromScene = async (startIdx: number) => {
    isPlayingRef.current = true;
    setIsPlaying(true);

    for (let idx = startIdx; idx < activeChapter.scenes.length; idx++) {
      if (!isPlayingRef.current) break;
      setSceneIndex(idx);
      const scene = activeChapter.scenes[idx];
      const finishedCleanly = await narrateWhiteboardScene(scene, {
        rate: playbackSpeed,
        englishAccent: settings.speechAccent,
        onPhaseChange: (phase) => setNarrationPhase(phase),
      });
      if (!finishedCleanly || !isPlayingRef.current) break;
      await new Promise((r) => setTimeout(r, 700));
    }

    if (isPlayingRef.current) {
      isPlayingRef.current = false;
      setIsPlaying(false);
      setNarrationPhase('idle');
      showToast(`「${activeChapter.titleZh}」動態白板課播放完畢！`);
    }
  };

  const handleTogglePlay = () => {
    if (isPlaying) stopAudio();
    else void playFromScene(sceneIndex);
  };

  const jumpToScene = (idx: number) => {
    const safeIdx = Math.max(0, Math.min(activeChapter.scenes.length - 1, idx));
    const wasPlaying = isPlayingRef.current;
    stopAudio();
    setSceneIndex(safeIdx);
    if (wasPlaying) {
      setTimeout(() => void playFromScene(safeIdx), 80);
    }
  };

  const toggleChapterCompleted = async (chapterId: string) => {
    const next = new Set(settings.completedGrammarIds ?? []);
    if (next.has(chapterId)) next.delete(chapterId);
    else next.add(chapterId);
    await updateSettings({ completedGrammarIds: Array.from(next) });
  };

  const handleSelectMiniQuiz = async (questionId: string, key: string) => {
    const nextAnswers = { ...quizAnswers, [questionId]: key };
    setQuizAnswers(nextAnswers);
    const allAnswered = activeChapter.miniQuiz.every((q) => Boolean(nextAnswers[q.id]));
    const allCorrect = activeChapter.miniQuiz.every((q) => nextAnswers[q.id] === q.correctKey);
    if (allAnswered && allCorrect && !completedIds.has(activeChapter.id)) {
      const nextCompleted = Array.from(new Set([...(settings.completedGrammarIds ?? []), activeChapter.id]));
      await updateSettings({ completedGrammarIds: nextCompleted });
      showToast(`全對通過「${activeChapter.titleZh}」隨堂檢核！`);
    }
  };

  const handleAskTutor = async (questionText?: string) => {
    const q = (questionText ?? tutorInput).trim();
    if (!q || tutorLoading) return;
    setTutorInput('');
    setTutorMessages((prev) => [
      ...prev,
      { id: crypto.randomUUID(), role: 'user', content: q, createdAt: new Date().toISOString() },
    ]);
    setTutorLoading(true);
    try {
      const reply = await askAiGrammarTutor(activeChapter, q, settings.geminiApiKey);
      setTutorMessages((prev) => [
        ...prev,
        { id: crypto.randomUUID(), role: 'tutor', content: reply, createdAt: new Date().toISOString() },
      ]);
    } catch (err) {
      setTutorMessages((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          role: 'tutor',
          content: err instanceof Error ? err.message : 'AI 家教暫時無法回應。',
          createdAt: new Date().toISOString(),
        },
      ]);
    } finally {
      setTutorLoading(false);
    }
  };

  const handleGenerateCustomChapter = async (e: React.FormEvent) => {
    e.preventDefault();
    const topic = customTopic.trim();
    if (!topic || generatingTopic) return;
    setGeneratingTopic(true);
    try {
      const generated = await generateCustomWhiteboardChapter(
        topic,
        settings.geminiApiKey ?? '',
        allChapters.length + 1,
      );
      const nextCustom = [...customChapters, { ...generated, priority: 3 as const }];
      setCustomChapters(nextCustom);
      saveCustomChapters(nextCustom);
      setCustomTopic('');
      selectChapter(generated.id, true);
      showToast(`已生成「${generated.titleZh}」動態白板課！`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : '生成失敗');
    } finally {
      setGeneratingTopic(false);
    }
  };

  const filteredMistakes = useMemo(() => {
    const nowMs = Date.now();
    return grammarMistakes
      .filter((m) => {
        if (mistakeTopicFilter !== 'all' && m.topicId !== mistakeTopicFilter) return false;
        if (mistakeDiffFilter !== 'all' && m.difficulty !== (mistakeDiffFilter as GrammarDifficultyTier)) return false;
        if (mistakeStatusFilter === 'unresolved' && m.resolved) return false;
        if (mistakeStatusFilter === 'resolved' && !m.resolved) return false;
        if (mistakeStatusFilter === 'due' && (m.resolved || new Date(m.nextReviewAt).getTime() > nowMs)) return false;
        if (mistakeStatusFilter === 'favorite' && !m.isFavorite) return false;
        return true;
      })
      .sort((a, b) => b.timesWrong - a.timesWrong || b.lastWrongAt.localeCompare(a.lastWrongAt));
  }, [grammarMistakes, mistakeTopicFilter, mistakeDiffFilter, mistakeStatusFilter]);

  const unresolvedMistakeCount = grammarMistakes.filter((m) => !m.resolved).length;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.14em] uppercase text-emerald-500">
            <GraduationCap className="w-3.5 h-3.5" />
            PERSONALIZED GRAMMAR COACH · 個人化多益文法家教
          </span>
          <h1 className="text-2xl font-semibold text-primary-theme mt-0.5">文法教學與弱點補強</h1>
          <p className="text-xs text-secondary-theme mt-1">
            每日建議 30–45 分鐘（距考試 {dailyPlan.daysToExam} 天）· 依您的真實弱點與錯題動態安排課程與測驗。
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => launchQuizPreset(dailyPlan.isDiagnosticRecommended ? 'diagnostic' : 'adaptive_15')}
            className="btn-primary-accent px-4 py-2 rounded-xl text-xs font-medium cursor-pointer"
          >
            {dailyPlan.isDiagnosticRecommended ? '開始 30 題文法診斷' : '一鍵開始今日任務'}
          </button>
          <button
            type="button"
            onClick={() => launchQuizPreset('express_6')}
            className="surface-elevated px-3.5 py-2 rounded-xl text-xs text-primary-theme cursor-pointer"
          >
            10 分鐘快速模式
          </button>
        </div>
      </div>

      {/* 5 Focused Sub-Navigation Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {(
          [
            { id: 'coach', label: '今日推薦與地圖', icon: Compass },
            { id: 'whiteboard', label: 'AI 白板課程', icon: BookOpen },
            { id: 'quiz', label: '診斷與實戰測驗', icon: ClipboardCheck },
            {
              id: 'mistakes',
              label: `錯題本${unresolvedMistakeCount > 0 ? ` (${unresolvedMistakeCount})` : ''}`,
              icon: AlertTriangle,
            },
            { id: 'analytics', label: '能力雷達與週報', icon: BarChart3 },
          ] as Array<{ id: GrammarMainTab; label: string; icon: React.FC<{ className?: string }> }>
        ).map((tab) => {
          const Icon = tab.icon;
          const active = mainTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                if (tab.id !== 'whiteboard') stopAudio();
                setMainTab(tab.id);
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
                active
                  ? 'bg-emerald-600/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/35'
                  : 'surface-card text-secondary-theme hover:text-primary-theme'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* ================================================================== */}
      {/* TAB 1: 今日推薦與文法知識地圖 (Coach & Knowledge Map)               */}
      {/* ================================================================== */}
      {mainTab === 'coach' && (
        <div className="space-y-5">
          {/* Today's Adaptive Coach Hero Card */}
          <section className="surface-card rounded-2xl p-5 sm:p-6 space-y-4 border-emerald-500/30">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
              <div className="space-y-1">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-500">
                  {dailyPlan.isDiagnosticRecommended
                    ? `初始能力診斷（已測 ${dailyPlan.diagnosticCompletedCount} / 30 題）`
                    : dailyPlan.isFinalExamSprint
                      ? `考前 ${dailyPlan.daysToExam} 天實戰衝刺模式`
                      : `今日個人化文法任務 · 預估 ${dailyPlan.standardMinutes}`}
                </span>
                <h2 className="text-lg sm:text-xl font-semibold text-primary-theme">
                  {dailyPlan.headlineZh}
                </h2>
                <p className="text-xs sm:text-sm text-secondary-theme leading-relaxed">
                  {dailyPlan.reasonZh}
                </p>
              </div>
              <div className="flex flex-wrap gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => selectChapter(dailyPlan.recommendedChapter.id, true)}
                  className="surface-elevated px-3.5 py-2 rounded-xl text-xs font-medium text-primary-theme cursor-pointer"
                >
                  看今日推薦白板課
                </button>
                <button
                  type="button"
                  onClick={() =>
                    launchQuizPreset(dailyPlan.isDiagnosticRecommended ? 'diagnostic' : 'adaptive_15')
                  }
                  className="btn-primary-accent px-4 py-2 rounded-xl text-xs font-medium cursor-pointer"
                >
                  {dailyPlan.isDiagnosticRecommended ? '開始 30 題診斷測驗' : '開始 15 題自適應測驗'}
                </button>
              </div>
            </div>

            {/* 4-Stage 30-45 Min Daily Grammar Flow */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-2">
              {dailyPlan.stages.map((st) => (
                <div key={st.step} className="surface-elevated rounded-xl p-3 space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-emerald-500">{st.step}</span>
                    <span className="text-muted-theme">{st.minutes}</span>
                  </div>
                  <div className="text-xs text-primary-theme leading-relaxed">{st.task}</div>
                </div>
              ))}
            </div>
          </section>

          {/* Complete 11-Unit Grammar Knowledge Map */}
          <section className="surface-card rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-primary-theme">個人化文法知識地圖（Priority 1 → 2 → 3）</h2>
                <p className="text-xs text-muted-theme mt-0.5">
                  穩定掌握條件：≥ 85% 正確率 ＋ 至少 10 道不同題目 ＋ 跨 2 個不同日期驗收（絕不虛高判定）。
                </p>
              </div>
            </div>

            <div className="space-y-2.5">
              {masteryList.map((m) => (
                <div
                  key={m.topicId}
                  className="surface-elevated rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] font-mono font-semibold text-emerald-500">
                        P{m.priority} · CH.{String(m.chapterNumber).padStart(2, '0')}
                      </span>
                      <span className="text-sm font-semibold text-primary-theme">{m.titleZh}</span>
                      <span className={`text-[11px] px-2 py-0.5 rounded-full font-medium ${MAP_STATUS_BADGE[m.mapStatus]}`}>
                        {m.mapStatus}
                      </span>
                    </div>
                    {m.historicalBackgroundZh && (
                      <p className="text-[11px] text-amber-600 dark:text-amber-400">
                        {m.historicalBackgroundZh}
                      </p>
                    )}
                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-secondary-theme">
                      <span>
                        本平台真實掌握：
                        <strong className="text-primary-theme ml-1">
                          {m.weightedScore !== null ? `${m.weightedScore}% (${m.bandLabel})` : m.bandLabel}
                        </strong>
                      </span>
                      <span>
                        有效樣本：{m.distinctQuestions} 題 / {m.distinctDates} 天
                      </span>
                      {m.unresolvedMistakes > 0 && (
                        <span className="text-rose-500">未解決錯題：{m.unresolvedMistakes}</span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => selectChapter(m.topicId, true)}
                      className="surface-card px-3 py-1.5 rounded-lg text-xs text-primary-theme hover:border-emerald-500/40 cursor-pointer"
                    >
                      白板教學
                    </button>
                    <button
                      type="button"
                      onClick={() => launchTopicDrill(m.topicId, m.titleZh)}
                      className="btn-primary-accent px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer"
                    >
                      專項測驗
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* ================================================================== */}
      {/* TAB 2: AI 動態白板課程 (AhaBoard Player + S/V/O/C/M + Word Families)*/}
      {/* ================================================================== */}
      {mainTab === 'whiteboard' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left Chapter List */}
          <div className="lg:col-span-4 space-y-3">
            <form onSubmit={handleGenerateCustomChapter} className="surface-card rounded-2xl p-3.5 space-y-2">
              <div className="text-xs font-semibold text-primary-theme flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-emerald-500" />
                AI 自訂文法白板課（即時生成）
              </div>
              <div className="flex gap-1.5">
                <input
                  value={customTopic}
                  onChange={(e) => setCustomTopic(e.target.value)}
                  placeholder="例如：假設語氣、倒裝句、使役動詞"
                  className="flex-1 rounded-lg surface-elevated px-2.5 py-1.5 text-xs text-primary-theme"
                />
                <button
                  type="submit"
                  disabled={generatingTopic || !customTopic.trim()}
                  className="btn-primary-accent px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer shrink-0"
                >
                  {generatingTopic ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                  生成
                </button>
              </div>
            </form>

            <div className="space-y-1.5 max-h-[580px] overflow-y-auto pr-0.5">
              {allChapters.map((ch) => {
                const active = ch.id === activeChapter.id;
                const done = completedIds.has(ch.id);
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => selectChapter(ch.id)}
                    className={`w-full text-left rounded-xl p-3 transition-colors cursor-pointer ${
                      active
                        ? 'surface-card border-emerald-500/50 bg-emerald-500/8'
                        : 'surface-card hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-mono text-emerald-500 font-semibold">
                        P{ch.priority} · CH.{String(ch.chapterNumber).padStart(2, '0')}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <span className="text-muted-theme">{ch.estimatedMinutes} 分鐘</span>
                        {done && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />}
                      </div>
                    </div>
                    <div className="text-sm font-semibold text-primary-theme mt-1">{ch.titleZh}</div>
                    <div className="text-[11px] text-secondary-theme truncate mt-0.5">{ch.titleEn}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Stage */}
          <div className="lg:col-span-8 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-500 font-medium">
                    Priority {activeChapter.priority} · TOEIC {activeChapter.toeicFrequency}
                  </span>
                  <span className="text-muted-theme">{activeChapter.titleEn}</span>
                </div>
                <h2 className="text-xl font-semibold text-primary-theme mt-1">{activeChapter.titleZh}</h2>
                {activeChapter.historicalBackgroundZh && (
                  <p className="text-xs text-amber-500 mt-0.5">{activeChapter.historicalBackgroundZh}</p>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowStructureColors((s) => !s)}
                  className="surface-elevated px-3 py-1.5 rounded-xl text-xs text-secondary-theme hover:text-primary-theme inline-flex items-center gap-1 cursor-pointer"
                >
                  {showStructureColors ? <Eye className="w-3.5 h-3.5 text-emerald-500" /> : <EyeOff className="w-3.5 h-3.5" />}
                  {showStructureColors ? '隱藏結構標色' : '顯示 S/V/O/C 標色'}
                </button>
                <button
                  type="button"
                  onClick={() => toggleChapterCompleted(activeChapter.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-medium inline-flex items-center gap-1 cursor-pointer ${
                    completedIds.has(activeChapter.id)
                      ? 'bg-emerald-500/15 text-emerald-500 border border-emerald-500/30'
                      : 'surface-elevated text-secondary-theme'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {completedIds.has(activeChapter.id) ? '已讀完' : '標記已讀'}
                </button>
              </div>
            </div>

            {/* Whiteboard Player */}
            {currentScene && (
              <section className="surface-card rounded-2xl overflow-hidden border-[var(--border-strong)] shadow-lg">
                <div className="px-4 sm:px-5 py-3 border-b border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2 bg-black/15 dark:bg-black/35">
                  <div className="flex items-center gap-2">
                    <span className={`w-2 h-2 rounded-full ${isPlaying ? 'bg-emerald-500 animate-pulse' : 'bg-zinc-500'}`} />
                    <span className="text-xs font-medium text-primary-theme">{currentScene.sceneTitle}</span>
                  </div>
                  <div className="flex items-center gap-2 text-[11px] text-secondary-theme">
                    {narrationPhase === 'zh' && (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500">AI 家教中文講解中…</span>
                    )}
                    {narrationPhase === 'en' && (
                      <span className="px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-400">英文例句朗讀中…</span>
                    )}
                    <span className="font-mono tabular-nums">
                      分鏡 {sceneIndex + 1} / {activeChapter.scenes.length}
                    </span>
                  </div>
                </div>

                <div
                  key={`${activeChapter.id}-${currentScene.id}`}
                  className="whiteboard-canvas p-5 sm:p-7 min-h-[280px] flex flex-col justify-center space-y-5 animate-board-in"
                >
                  {currentScene.keyPoints && currentScene.keyPoints.length > 0 && (
                    <div className="grid grid-cols-1 gap-2.5">
                      {currentScene.keyPoints.map((pt, i) => (
                        <div
                          key={i}
                          className="rounded-xl bg-[var(--bg-surface)]/95 border border-[var(--border-strong)] px-4 py-3 text-sm text-primary-theme flex items-start gap-3"
                        >
                          <span className="w-6 h-6 rounded-lg bg-emerald-500/15 text-emerald-500 font-mono text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                            {i + 1}
                          </span>
                          <span className="leading-relaxed">{pt}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  {currentScene.diagramTokens && currentScene.diagramTokens.length > 0 && (
                    <div className="space-y-4">
                      <div className="flex flex-wrap gap-2.5 items-stretch">
                        {currentScene.diagramTokens.map((tok, i) => (
                          <div
                            key={i}
                            className={`rounded-xl border px-3.5 py-2.5 flex flex-col justify-between ${
                              showStructureColors
                                ? TOKEN_ROLE_STYLES[tok.role]
                                : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] text-primary-theme'
                            }`}
                          >
                            <span className="text-sm sm:text-base font-semibold tracking-tight">{tok.text}</span>
                            {showStructureColors && tok.label && (
                              <span className="text-[11px] opacity-85 mt-1 font-normal">{tok.label}</span>
                            )}
                          </div>
                        ))}
                      </div>
                      {currentScene.diagramTranslationZh && (
                        <div className="text-xs sm:text-sm text-secondary-theme bg-[var(--bg-surface)]/80 rounded-xl px-4 py-2.5 border border-[var(--border-subtle)]">
                          中文語意：{currentScene.diagramTranslationZh}
                        </div>
                      )}
                    </div>
                  )}

                  {currentScene.comparison && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="rounded-xl bg-emerald-500/8 border border-emerald-500/30 p-4 space-y-2">
                        <div className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                          {currentScene.comparison.leftTitle}
                        </div>
                        <ul className="space-y-1.5 text-xs text-primary-theme leading-relaxed">
                          {currentScene.comparison.leftItems.map((it, i) => (
                            <li key={i}>• {it}</li>
                          ))}
                        </ul>
                      </div>
                      <div className="rounded-xl bg-rose-500/8 border border-rose-500/30 p-4 space-y-2">
                        <div className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                          {currentScene.comparison.rightTitle}
                        </div>
                        <ul className="space-y-1.5 text-xs text-primary-theme leading-relaxed">
                          {currentScene.comparison.rightItems.map((it, i) => (
                            <li key={i}>• {it}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  )}

                  {currentScene.formula && (
                    <div className="rounded-2xl bg-emerald-600/12 border-2 border-emerald-500/40 p-5 text-center space-y-2">
                      <div className="text-base sm:text-lg font-mono font-bold text-primary-theme">
                        {currentScene.formula}
                      </div>
                      {currentScene.formulaCaption && (
                        <div className="text-xs text-secondary-theme">{currentScene.formulaCaption}</div>
                      )}
                    </div>
                  )}

                  {currentScene.memoryHook && (
                    <div className="rounded-2xl bg-amber-500/10 border border-amber-500/35 p-4 flex items-center gap-3">
                      <Lightbulb className="w-6 h-6 text-amber-500 shrink-0" />
                      <div>
                        <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-500">
                          高記憶點口訣
                        </div>
                        <div className="text-sm sm:text-base font-semibold text-primary-theme mt-0.5">
                          {currentScene.memoryHook}
                        </div>
                      </div>
                    </div>
                  )}

                  {currentScene.spokenExampleEn && (
                    <div className="rounded-xl bg-[var(--bg-surface)]/95 border border-[var(--border-subtle)] px-4 py-3 flex items-center justify-between gap-3">
                      <div className="text-xs sm:text-sm text-primary-theme">
                        <span className="text-[11px] font-mono text-emerald-500 mr-2">EXAMPLE</span>
                        {currentScene.spokenExampleEn}
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          speechService.speak(currentScene.spokenExampleEn!, {
                            accent: settings.speechAccent,
                            rate: settings.speechRate,
                          })
                        }
                        aria-label="朗讀示範英文例句"
                        className="p-2 rounded-lg surface-elevated text-emerald-500 shrink-0 cursor-pointer"
                      >
                        <Volume2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>

                <div className="px-5 py-3.5 bg-[var(--bg-surface-elevated)] border-t border-[var(--border-subtle)] text-xs sm:text-sm text-secondary-theme leading-relaxed">
                  <strong className="text-primary-theme mr-1.5">AI 家教旁白：</strong>
                  {currentScene.narrationZh}
                </div>

                <div className="px-4 sm:px-5 py-3.5 border-t border-[var(--border-subtle)] space-y-3 bg-[var(--bg-surface)]">
                  <div
                    className="grid gap-1.5"
                    style={{ gridTemplateColumns: `repeat(${activeChapter.scenes.length}, minmax(0, 1fr))` }}
                  >
                    {activeChapter.scenes.map((sc, idx) => (
                      <button
                        key={sc.id}
                        type="button"
                        onClick={() => jumpToScene(idx)}
                        title={sc.sceneTitle}
                        className={`h-2 rounded-full transition-colors cursor-pointer ${
                          idx === sceneIndex
                            ? 'bg-emerald-500'
                            : idx < sceneIndex
                              ? 'bg-emerald-500/45'
                              : 'bg-black/15 dark:bg-white/15 hover:bg-emerald-500/30'
                        }`}
                      />
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={handleTogglePlay}
                        className="btn-primary-accent px-4 py-2 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                        {isPlaying ? '暫停講解' : '播放白板影片課'}
                      </button>
                      <button
                        type="button"
                        disabled={sceneIndex === 0}
                        onClick={() => jumpToScene(sceneIndex - 1)}
                        className="p-2 rounded-xl surface-elevated text-secondary-theme disabled:opacity-30 cursor-pointer"
                      >
                        <SkipBack className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        disabled={sceneIndex >= activeChapter.scenes.length - 1}
                        onClick={() => jumpToScene(sceneIndex + 1)}
                        className="p-2 rounded-xl surface-elevated text-secondary-theme disabled:opacity-30 cursor-pointer"
                      >
                        <SkipForward className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          stopAudio();
                          void playFromScene(sceneIndex);
                        }}
                        className="p-2 rounded-xl surface-elevated text-secondary-theme cursor-pointer"
                      >
                        <RotateCcw className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="flex items-center gap-1 text-xs">
                      {[0.85, 0.95, 1.15].map((spd) => (
                        <button
                          key={spd}
                          type="button"
                          onClick={() => setPlaybackSpeed(spd)}
                          className={`px-2 py-1 rounded-lg font-mono cursor-pointer ${
                            playbackSpeed === spd
                              ? 'bg-emerald-500/15 text-emerald-500 font-semibold'
                              : 'surface-elevated text-muted-theme'
                          }`}
                        >
                          {spd}x
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </section>
            )}

            {/* Word Families Table (specifically for Priority 1 Parts of Speech chapter) */}
            {activeChapter.wordFamilies && activeChapter.wordFamilies.length > 0 && (
              <section className="surface-card rounded-2xl p-5 space-y-3">
                <h3 className="text-sm font-semibold text-primary-theme">TOEIC 同字根詞性家族對照表</h3>
                <div className="space-y-3">
                  {activeChapter.wordFamilies.map((wf) => (
                    <div key={wf.root} className="surface-elevated rounded-xl p-3.5 space-y-2">
                      <div className="text-xs font-semibold text-emerald-500">{wf.root}</div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {wf.forms.map((f) => (
                          <div key={f.word} className="rounded-lg bg-[var(--bg-surface)] px-3 py-2 text-xs space-y-0.5">
                            <div className="flex items-center justify-between">
                              <span>
                                <strong className="text-primary-theme">{f.word}</strong>{' '}
                                <span className="font-mono text-emerald-500">{f.pos}</span>{' '}
                                <span className="text-secondary-theme">{f.meaningZh}</span>
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  speechService.speak(f.word, {
                                    accent: settings.speechAccent,
                                    rate: settings.speechRate,
                                  })
                                }
                                className="text-emerald-500 p-1 cursor-pointer"
                              >
                                <Volume2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            <div className="text-[11px] text-muted-theme">{f.usageNote}</div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Sub-Tabs: Mini-Quiz vs AI Tutor */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setSubTab('quiz')}
                  className={`px-4 py-2 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                    subTab === 'quiz'
                      ? 'bg-emerald-600/15 text-emerald-500 border border-emerald-500/35'
                      : 'surface-card text-secondary-theme'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  隨堂記憶檢核（{activeChapter.miniQuiz.length} 題）
                </button>
                <button
                  type="button"
                  onClick={() => setSubTab('tutor')}
                  className={`px-4 py-2 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                    subTab === 'tutor'
                      ? 'bg-emerald-600/15 text-emerald-500 border border-emerald-500/35'
                      : 'surface-card text-secondary-theme'
                  }`}
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  問 AI 文法家教
                </button>
              </div>
              <button
                type="button"
                onClick={() => launchTopicDrill(activeChapter.id, activeChapter.titleZh)}
                className="text-xs text-emerald-500 hover:underline cursor-pointer"
              >
                前往本章 Part 5 正式計分題庫 →
              </button>
            </div>

            {subTab === 'quiz' ? (
              <section className="space-y-3">
                {activeChapter.miniQuiz.map((q, qIdx) => {
                  const chosen = quizAnswers[q.id];
                  const answered = Boolean(chosen);
                  const isRight = chosen === q.correctKey;

                  return (
                    <div key={q.id} className="surface-card rounded-2xl p-4 sm:p-5 space-y-3">
                      <div className="text-sm font-medium text-primary-theme">
                        <span className="font-mono text-emerald-500 mr-2">Q{qIdx + 1}.</span>
                        {q.stemEn}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {q.options.map((opt) => {
                          let cls = 'surface-elevated text-primary-theme hover:border-[var(--border-strong)]';
                          if (answered) {
                            if (opt.key === q.correctKey) {
                              cls = 'border border-emerald-500 bg-emerald-500/12 text-emerald-600 dark:text-emerald-300';
                            } else if (opt.key === chosen) {
                              cls = 'border border-rose-500 bg-rose-500/12 text-rose-600 dark:text-rose-300';
                            } else {
                              cls = 'surface-elevated text-muted-theme opacity-70';
                            }
                          }
                          return (
                            <button
                              key={opt.key}
                              type="button"
                              disabled={answered}
                              onClick={() => handleSelectMiniQuiz(q.id, opt.key)}
                              className={`text-left px-3.5 py-2.5 rounded-xl text-xs sm:text-sm flex items-center justify-between cursor-pointer disabled:cursor-default ${cls}`}
                            >
                              <span>
                                <strong className="font-mono mr-2">{opt.key}.</strong>
                                {opt.text}
                              </span>
                              {answered && opt.key === q.correctKey && (
                                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                              )}
                              {answered && opt.key === chosen && opt.key !== q.correctKey && (
                                <XCircle className="w-4 h-4 text-rose-500 shrink-0" />
                              )}
                            </button>
                          );
                        })}
                      </div>
                      {answered && (
                        <div
                          className={`rounded-xl px-3.5 py-2.5 text-xs leading-relaxed ${
                            isRight
                              ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-300'
                              : 'bg-amber-500/10 text-amber-600 dark:text-amber-300'
                          }`}
                        >
                          <strong>{isRight ? '答對！' : `正確答案為 ${q.correctKey}：`}</strong>
                          {q.explanationZh}
                        </div>
                      )}
                    </div>
                  );
                })}
              </section>
            ) : (
              <section className="surface-card rounded-2xl p-4 sm:p-5 space-y-4">
                <div className="flex flex-wrap gap-1.5">
                  {[
                    '請用硬體研發工程師的工作情境，造 2 個本章文法的實用例句',
                    '整理這一章 TOEIC Part 5 最容易答錯的 3 個考點陷阱',
                    '幫我比較本章最容易混淆的兩個文法差異',
                  ].map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      disabled={tutorLoading}
                      onClick={() => handleAskTutor(prompt)}
                      className="text-xs px-3 py-1.5 rounded-lg surface-elevated text-secondary-theme hover:text-primary-theme cursor-pointer"
                    >
                      ✨ {prompt}
                    </button>
                  ))}
                </div>

                {tutorMessages.length > 0 && (
                  <div className="space-y-2.5 max-h-80 overflow-y-auto">
                    {tutorMessages.map((msg) => (
                      <div
                        key={msg.id}
                        className={`rounded-xl px-4 py-3 text-xs sm:text-sm leading-relaxed whitespace-pre-line ${
                          msg.role === 'user'
                            ? 'bg-emerald-600/15 text-primary-theme ml-8'
                            : 'surface-elevated text-primary-theme mr-4'
                        }`}
                      >
                        <div className="text-[10px] font-semibold uppercase text-muted-theme mb-1">
                          {msg.role === 'user' ? '我的提問' : 'AI 文法家教'}
                        </div>
                        {msg.content}
                      </div>
                    ))}
                  </div>
                )}

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void handleAskTutor();
                  }}
                  className="flex gap-2"
                >
                  <input
                    value={tutorInput}
                    onChange={(e) => setTutorInput(e.target.value)}
                    placeholder={`針對「${activeChapter.titleZh}」提出任何疑問…`}
                    className="flex-1 rounded-xl surface-elevated px-3.5 py-2.5 text-xs sm:text-sm text-primary-theme"
                  />
                  <button
                    type="submit"
                    disabled={tutorLoading || !tutorInput.trim()}
                    className="btn-primary-accent px-4 py-2.5 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 disabled:opacity-40 cursor-pointer"
                  >
                    {tutorLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                    提問
                  </button>
                </form>
              </section>
            )}
          </div>
        </div>
      )}

      {/* ================================================================== */}
      {/* TAB 3: 診斷與 TOEIC 實戰測驗                                       */}
      {/* ================================================================== */}
      {mainTab === 'quiz' && (
        <GrammarQuizPanel launch={quizLaunch} onStartQuickPreset={launchQuizPreset} />
      )}

      {/* ================================================================== */}
      {/* TAB 4: 個人文法錯題本                                              */}
      {/* ================================================================== */}
      {mainTab === 'mistakes' && (
        <div className="space-y-4">
          <section className="surface-card rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              <select
                value={mistakeTopicFilter}
                onChange={(e) => setMistakeTopicFilter(e.target.value)}
                className="rounded-lg surface-elevated px-2.5 py-1.5 text-xs text-primary-theme"
              >
                <option value="all">所有文法類別</option>
                {GRAMMAR_CHAPTERS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.category}（{c.titleZh.replace(/（Priority \d）/, '')}）
                  </option>
                ))}
              </select>

              <select
                value={mistakeDiffFilter}
                onChange={(e) => setMistakeDiffFilter(e.target.value)}
                className="rounded-lg surface-elevated px-2.5 py-1.5 text-xs text-primary-theme"
              >
                <option value="all">所有難度</option>
                <option value="基礎">基礎</option>
                <option value="中階">中階</option>
                <option value="進階">進階</option>
              </select>

              <select
                value={mistakeStatusFilter}
                onChange={(e) => setMistakeStatusFilter(e.target.value)}
                className="rounded-lg surface-elevated px-2.5 py-1.5 text-xs text-primary-theme"
              >
                <option value="unresolved">尚未掌握 ({unresolvedMistakeCount})</option>
                <option value="due">到期需複習</option>
                <option value="favorite">已收藏題目</option>
                <option value="resolved">已解決</option>
                <option value="all">全部錯題 ({grammarMistakes.length})</option>
              </select>
            </div>

            {filteredMistakes.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  const qs = filteredMistakes
                    .map((m) => questionById.get(m.questionId))
                    .filter(Boolean) as typeof GRAMMAR_QUESTION_BANK;
                  if (qs.length === 0) return;
                  setQuizLaunch({
                    mode: 'mistake_review',
                    title: `錯題本精準補強（${qs.length} 題）`,
                    questions: qs,
                    deliveryMode: 'learning',
                    secondsPerQuestion: 30,
                    launchedAt: Date.now(),
                  });
                  setMainTab('quiz');
                }}
                className="btn-primary-accent px-4 py-2 rounded-xl text-xs font-medium cursor-pointer"
              >
                用篩選錯題開始補強測驗 ({filteredMistakes.length})
              </button>
            )}
          </section>

          {filteredMistakes.length === 0 ? (
            <div className="surface-card rounded-2xl p-8 text-center text-sm text-secondary-theme">
              目前此篩選條件下沒有錯題紀錄。完成診斷或實戰測驗後，答錯的題目會自動附完整解析收錄於此。
            </div>
          ) : (
            <div className="space-y-3">
              {filteredMistakes.map((m) => {
                const q = questionById.get(m.questionId);
                if (!q) return null;
                return (
                  <article key={m.id} className="surface-card rounded-2xl p-5 space-y-3 text-xs sm:text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="px-2 py-0.5 rounded-md bg-rose-500/15 text-rose-500 font-medium">
                          {m.errorType}
                        </span>
                        <span className="px-2 py-0.5 rounded-md surface-elevated text-secondary-theme">
                          {q.topicLabel} · {m.difficulty}
                        </span>
                        <span className="text-muted-theme">錯 {m.timesWrong} 次</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            speechService.speak(q.completedSentenceEn, {
                              accent: settings.speechAccent,
                              rate: settings.speechRate,
                            })
                          }
                          className="p-1.5 rounded-lg surface-elevated text-emerald-500 cursor-pointer"
                          title="朗讀正確完整句"
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => updateGrammarMistakeMeta(m.questionId, { isFavorite: !m.isFavorite })}
                          className={`p-1.5 rounded-lg surface-elevated cursor-pointer ${
                            m.isFavorite ? 'text-amber-500' : 'text-muted-theme'
                          }`}
                          title="收藏錯題"
                        >
                          <Bookmark className={`w-3.5 h-3.5 ${m.isFavorite ? 'fill-current' : ''}`} />
                        </button>
                        <button
                          type="button"
                          onClick={() => updateGrammarMistakeMeta(m.questionId, { resolved: !m.resolved })}
                          className="px-2.5 py-1 rounded-lg surface-elevated text-xs text-primary-theme cursor-pointer"
                        >
                          {m.resolved ? '標為未掌握' : '標為已掌握'}
                        </button>
                      </div>
                    </div>

                    <p className="font-medium text-primary-theme">{q.stemEn}</p>
                    <div className="surface-elevated rounded-xl p-3.5 space-y-1.5 text-xs leading-relaxed">
                      <p className="text-primary-theme"><strong>正確完整句：</strong>{q.completedSentenceEn}</p>
                      <p className="text-secondary-theme"><strong>中文翻譯：</strong>{q.translationZh}</p>
                      <p className="text-secondary-theme"><strong>文法公式：</strong><span className="font-mono text-emerald-500">{q.grammarFormula}</span></p>
                      <p className="text-secondary-theme"><strong>句子結構：</strong>{q.structureAnalysisZh}</p>
                      <p className="text-emerald-500"><strong>正確原因 ({q.correctKey})：</strong>{q.correctReasonZh}</p>
                      <p className="text-primary-theme"><strong>下次判斷方法：</strong>{q.nextTimeStrategyZh}</p>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ================================================================== */}
      {/* TAB 5: 文法能力雷達圖與每週復盤報告                                */}
      {/* ================================================================== */}
      {mainTab === 'analytics' && (
        <div className="space-y-5">
          {/* Top KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="surface-card rounded-2xl p-4">
              <div className="text-xs text-secondary-theme">近 7 天練習題數</div>
              <div className="text-2xl font-semibold text-primary-theme mt-1 tabular-nums">
                {weeklyReport.thisWeekAttempts}
              </div>
              <div className="text-[11px] text-muted-theme mt-0.5">累積總樣本 {grammarAttempts.length} 題</div>
            </div>
            <div className="surface-card rounded-2xl p-4">
              <div className="text-xs text-secondary-theme">近 7 天正確率</div>
              <div className="text-2xl font-semibold text-emerald-500 mt-1 tabular-nums">
                {weeklyReport.thisWeekAccuracy !== null ? `${weeklyReport.thisWeekAccuracy}%` : '待診斷'}
              </div>
              <div className="text-[11px] text-muted-theme mt-0.5">
                {weeklyReport.accuracyDelta !== null
                  ? `較上週 ${weeklyReport.accuracyDelta >= 0 ? '+' : ''}${weeklyReport.accuracyDelta}%`
                  : '尚無上週對照資料'}
              </div>
            </div>
            <div className="surface-card rounded-2xl p-4">
              <div className="text-xs text-secondary-theme">近 30 天正確率</div>
              <div className="text-2xl font-semibold text-primary-theme mt-1 tabular-nums">
                {weeklyReport.last30DaysAccuracy !== null ? `${weeklyReport.last30DaysAccuracy}%` : '待診斷'}
              </div>
            </div>
            <div className="surface-card rounded-2xl p-4">
              <div className="text-xs text-secondary-theme">平均每題作答時間</div>
              <div className="text-2xl font-semibold text-primary-theme mt-1 tabular-nums">
                {weeklyReport.avgTimeSec > 0 ? `${weeklyReport.avgTimeSec} 秒` : '—'}
              </div>
              <div className="text-[11px] text-muted-theme mt-0.5">目標：Part 5 進階 ≤ 25 秒</div>
            </div>
          </div>

          {/* Radar Chart + Top 5 Weaknesses & Error Types */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <section className="surface-card rounded-2xl p-5 space-y-3">
              <h2 className="text-sm font-semibold text-primary-theme">文法能力雷達圖（真實作答計算）</h2>
              <GrammarRadarChart topics={masteryList} />
            </section>

            <section className="surface-card rounded-2xl p-5 space-y-4">
              <div>
                <h2 className="text-sm font-semibold text-primary-theme">最需補強弱點 Top 5</h2>
                <div className="space-y-2 mt-2.5">
                  {weeklyReport.topWeakTopics.map((t, idx) => (
                    <div key={t.topicId} className="surface-elevated rounded-xl px-3.5 py-2.5 flex items-center justify-between text-xs">
                      <span className="text-primary-theme truncate mr-2">
                        <strong className="font-mono text-amber-500 mr-1.5">#{idx + 1}</strong>
                        {t.titleZh.replace(/（Priority \d）/, '')}
                      </span>
                      <span className="text-secondary-theme shrink-0">
                        {t.weightedScore !== null ? `${t.weightedScore}%` : '待診斷'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-[var(--border-subtle)]">
                <h3 className="text-sm font-semibold text-primary-theme">重複錯誤原因排行</h3>
                {weeklyReport.topErrorTypes.length > 0 ? (
                  <div className="space-y-1.5 mt-2">
                    {weeklyReport.topErrorTypes.map((er) => (
                      <div key={er.errorType} className="flex items-center justify-between text-xs surface-elevated rounded-lg px-3 py-2">
                        <span className="text-primary-theme">{er.errorType}</span>
                        <span className="text-rose-500 font-medium">{er.count} 次</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-muted-theme mt-2">完成診斷或測驗後將自動彙整您的高頻錯因。</p>
                )}
              </div>
            </section>
          </div>

          {/* Weekly Learning Review & Next Week Plan */}
          <section className="surface-card rounded-2xl p-5 space-y-3">
            <h2 className="text-sm font-semibold text-primary-theme">
              每週文法復盤與下週建議順序（距 2027/02/21 考試剩餘 {dailyPlan.daysToExam} 天）
            </h2>
            <ol className="text-xs text-secondary-theme space-y-1.5 list-decimal pl-5">
              {weeklyReport.nextWeekOrder.map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ol>
            <p className="text-[11px] text-muted-theme pt-1">
              提醒：本系統難度標籤與正確率僅為內部教學診斷參考，不可直接宣稱為官方 TOEIC 分數換算。
            </p>
          </section>
        </div>
      )}
    </div>
  );
};
