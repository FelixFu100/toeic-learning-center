import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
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
import { GrammarChapter, WhiteboardScene, WhiteboardToken } from '../types/models';
import { GRAMMAR_CHAPTERS } from '../data/grammarLessons';
import { useApp } from '../context/AppContext';
import {
  askAiGrammarTutor,
  generateCustomWhiteboardChapter,
  narrateWhiteboardScene,
  stopWhiteboardNarration,
  TutorMessage,
} from '../services/grammarTutorService';
import { speechService } from '../services/speechService';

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

export const GrammarView: React.FC = () => {
  const { settings, updateSettings, showToast } = useApp();

  const [customChapters, setCustomChapters] = useState<GrammarChapter[]>(() => loadCustomChapters());
  const allChapters = useMemo(() => [...GRAMMAR_CHAPTERS, ...customChapters], [customChapters]);

  const [selectedChapterId, setSelectedChapterId] = useState<string>(GRAMMAR_CHAPTERS[0].id);
  const activeChapter = useMemo(
    () => allChapters.find((c) => c.id === selectedChapterId) ?? allChapters[0],
    [allChapters, selectedChapterId],
  );

  // Whiteboard Video Player state
  const [sceneIndex, setSceneIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [narrationPhase, setNarrationPhase] = useState<'zh' | 'en' | 'idle'>('idle');
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(0.95);
  const isPlayingRef = useRef(false);

  // Bottom tabs: Mini-Quiz vs. AI Tutor
  const [subTab, setSubTab] = useState<'quiz' | 'tutor'>('quiz');
  const [quizAnswers, setQuizAnswers] = useState<Record<string, string>>({});

  // AI Tutor chat state per chapter
  const [tutorInput, setTutorInput] = useState('');
  const [tutorLoading, setTutorLoading] = useState(false);
  const [tutorMessages, setTutorMessages] = useState<TutorMessage[]>([]);

  // Custom AI whiteboard generator
  const [customTopic, setCustomTopic] = useState('');
  const [generatingTopic, setGeneratingTopic] = useState(false);

  const completedIds = useMemo(() => new Set(settings.completedGrammarIds ?? []), [settings.completedGrammarIds]);

  // Stop narration cleanly on unmount or chapter change
  useEffect(() => {
    return () => {
      isPlayingRef.current = false;
      stopWhiteboardNarration();
    };
  }, []);

  const selectChapter = (chapterId: string) => {
    isPlayingRef.current = false;
    stopWhiteboardNarration();
    setIsPlaying(false);
    setNarrationPhase('idle');
    setSelectedChapterId(chapterId);
    setSceneIndex(0);
    setQuizAnswers({});
    setTutorMessages([]);
  };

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

      // Brief natural pause between scenes
      await new Promise((r) => setTimeout(r, 700));
    }

    if (isPlayingRef.current) {
      isPlayingRef.current = false;
      setIsPlaying(false);
      setNarrationPhase('idle');
      showToast(`「${activeChapter.titleZh}」動態白板課播放完畢！往下做 3 題隨堂檢核加深記憶。`);
    }
  };

  const handleTogglePlay = () => {
    if (isPlaying) {
      isPlayingRef.current = false;
      stopWhiteboardNarration();
      setIsPlaying(false);
      setNarrationPhase('idle');
    } else {
      void playFromScene(sceneIndex);
    }
  };

  const jumpToScene = (idx: number) => {
    const safeIdx = Math.max(0, Math.min(activeChapter.scenes.length - 1, idx));
    const wasPlaying = isPlayingRef.current;
    isPlayingRef.current = false;
    stopWhiteboardNarration();
    setIsPlaying(false);
    setNarrationPhase('idle');
    setSceneIndex(safeIdx);
    if (wasPlaying) {
      setTimeout(() => {
        void playFromScene(safeIdx);
      }, 80);
    }
  };

  const toggleChapterCompleted = async (chapterId: string) => {
    const next = new Set(settings.completedGrammarIds ?? []);
    if (next.has(chapterId)) next.delete(chapterId);
    else next.add(chapterId);
    await updateSettings({ completedGrammarIds: Array.from(next) });
  };

  const handleSelectQuizAnswer = async (questionId: string, key: string) => {
    const nextAnswers = { ...quizAnswers, [questionId]: key };
    setQuizAnswers(nextAnswers);

    // Auto-mark chapter mastered when all mini-quiz questions are answered correctly!
    const allAnswered = activeChapter.miniQuiz.every((q) => Boolean(nextAnswers[q.id]));
    const allCorrect = activeChapter.miniQuiz.every((q) => nextAnswers[q.id] === q.correctKey);
    if (allAnswered && allCorrect && !completedIds.has(activeChapter.id)) {
      const nextCompleted = Array.from(new Set([...(settings.completedGrammarIds ?? []), activeChapter.id]));
      await updateSettings({ completedGrammarIds: nextCompleted });
      showToast(`太棒了！全對通過「${activeChapter.titleZh}」，已標記為已完成並同步雲端！`);
    }
  };

  const handleAskTutor = async (questionText?: string) => {
    const q = (questionText ?? tutorInput).trim();
    if (!q || tutorLoading) return;
    setTutorInput('');
    const userMsg: TutorMessage = {
      id: crypto.randomUUID(),
      role: 'user',
      content: q,
      createdAt: new Date().toISOString(),
    };
    setTutorMessages((prev) => [...prev, userMsg]);
    setTutorLoading(true);
    try {
      const reply = await askAiGrammarTutor(activeChapter, q, settings.geminiApiKey);
      setTutorMessages((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          role: 'tutor',
          content: reply,
          createdAt: new Date().toISOString(),
        },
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
      const nextCustom = [...customChapters, generated];
      setCustomChapters(nextCustom);
      saveCustomChapters(nextCustom);
      setCustomTopic('');
      selectChapter(generated.id);
      showToast(`已生成「${generated.titleZh}」動態白板微課程，可直接按下播放！`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : '生成自訂白板課程失敗');
    } finally {
      setGeneratingTopic(false);
    }
  };

  const completedCount = allChapters.filter((c) => completedIds.has(c.id)).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.14em] uppercase text-emerald-500">
            <GraduationCap className="w-3.5 h-3.5" />
            AI WHITEBOARD TUTOR · 動態白板文法課
          </span>
          <h1 className="text-2xl font-semibold text-primary-theme mt-0.5">文法教學中心</h1>
          <p className="text-xs text-secondary-theme mt-1">
            仿 AhaBoard.ai 視覺動態白板＋中英雙語語音講解，用 2 分鐘圖解口訣掌握 TOEIC 核心文法。
          </p>
        </div>

        <div className="surface-elevated rounded-xl px-4 py-2 text-xs text-secondary-theme shrink-0">
          已完成章節：
          <strong className="text-emerald-500 font-semibold ml-1 tabular-nums">
            {completedCount} / {allChapters.length}
          </strong>
        </div>
      </div>

      {/* Main Responsive Two-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left Sidebar: 10 Core Chapters + On-Demand AI Topic Generator */}
        <div className="lg:col-span-4 space-y-3">
          {/* Custom AI Whiteboard Course Generator */}
          <form onSubmit={handleGenerateCustomChapter} className="surface-card rounded-2xl p-3.5 space-y-2">
            <div className="text-xs font-semibold text-primary-theme flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-emerald-500" />
              AI 自訂文法白板課（想學什麼即時生成）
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

          {/* Chapters List */}
          <div className="space-y-1.5 max-h-[540px] overflow-y-auto pr-0.5">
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
                      CH.{String(ch.chapterNumber).padStart(2, '0')} · {ch.category}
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

        {/* Right Main Stage: Animated Whiteboard Video Player + Mini-Quiz + AI Tutor */}
        <div className="lg:col-span-8 space-y-5">
          {/* Chapter Title & Completion Toggle */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2 text-xs">
                <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-500 font-medium">
                  TOEIC {activeChapter.toeicFrequency}
                </span>
                <span className="text-muted-theme">{activeChapter.titleEn}</span>
              </div>
              <h2 className="text-xl font-semibold text-primary-theme mt-1">{activeChapter.titleZh}</h2>
            </div>

            <button
              type="button"
              onClick={() => toggleChapterCompleted(activeChapter.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 shrink-0 cursor-pointer ${
                completedIds.has(activeChapter.id)
                  ? 'bg-emerald-500/15 text-emerald-500 border border-emerald-500/30'
                  : 'surface-elevated text-secondary-theme hover:text-primary-theme'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              {completedIds.has(activeChapter.id) ? '已完成本章' : '標記為已掌握'}
            </button>
          </div>

          {/* ============================================================== */}
          {/* AhaBoard-Style Animated Whiteboard Explainer Player            */}
          {/* ============================================================== */}
          {currentScene && (
            <section className="surface-card rounded-2xl overflow-hidden border-[var(--border-strong)] shadow-lg">
              {/* Whiteboard Top Status Bar */}
              <div className="px-4 sm:px-5 py-3 border-b border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2 bg-black/15 dark:bg-black/35">
                <div className="flex items-center gap-2">
                  <span
                    className={`w-2 h-2 rounded-full ${
                      isPlaying ? 'bg-emerald-500 animate-pulse' : 'bg-zinc-500'
                    }`}
                  />
                  <span className="text-xs font-medium text-primary-theme">
                    {currentScene.sceneTitle}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-[11px] text-secondary-theme">
                  {narrationPhase === 'zh' && (
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500">
                      AI 家教中文講解中…
                    </span>
                  )}
                  {narrationPhase === 'en' && (
                    <span className="px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-400">
                      英文例句朗讀中…
                    </span>
                  )}
                  <span className="font-mono tabular-nums">
                    分鏡 {sceneIndex + 1} / {activeChapter.scenes.length}
                  </span>
                </div>
              </div>

              {/* Whiteboard Dot-Grid Visual Canvas */}
              <div
                key={`${activeChapter.id}-${currentScene.id}`}
                className="whiteboard-canvas p-5 sm:p-7 min-h-[290px] flex flex-col justify-center space-y-5 animate-board-in"
              >
                {/* Visual Type 1: Concept Map Key Points */}
                {currentScene.keyPoints && currentScene.keyPoints.length > 0 && (
                  <div className="grid grid-cols-1 gap-2.5">
                    {currentScene.keyPoints.map((pt, i) => (
                      <div
                        key={i}
                        className="rounded-xl bg-[var(--bg-surface)]/95 border border-[var(--border-strong)] px-4 py-3 text-sm text-primary-theme flex items-start gap-3 shadow-xs"
                      >
                        <span className="w-6 h-6 rounded-lg bg-emerald-500/15 text-emerald-500 font-mono text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                          {i + 1}
                        </span>
                        <span className="leading-relaxed">{pt}</span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Visual Type 2: Color-Coded Sentence Structure Diagram */}
                {currentScene.diagramTokens && currentScene.diagramTokens.length > 0 && (
                  <div className="space-y-4">
                    <div className="flex flex-wrap gap-2.5 items-stretch">
                      {currentScene.diagramTokens.map((tok, i) => (
                        <div
                          key={i}
                          className={`rounded-xl border px-3.5 py-2.5 flex flex-col justify-between ${TOKEN_ROLE_STYLES[tok.role]}`}
                        >
                          <span className="text-sm sm:text-base font-semibold tracking-tight">
                            {tok.text}
                          </span>
                          {tok.label && (
                            <span className="text-[11px] opacity-85 mt-1 font-normal">
                              {tok.label}
                            </span>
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

                {/* Visual Type 3: Side-by-Side Comparison (✅ vs ❌) */}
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

                {/* Visual Type 4: Formula Block */}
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

                {/* Visual Type 5: Memory Hook Card */}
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

                {/* Spoken English Demo Example Pill (always clickable to replay in native English) */}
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
                      className="p-2 rounded-lg surface-elevated text-emerald-500 hover:border-emerald-500/40 shrink-0 cursor-pointer"
                    >
                      <Volume2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>

              {/* Tutor Live Subtitle Box */}
              <div className="px-5 py-3.5 bg-[var(--bg-surface-elevated)] border-t border-[var(--border-subtle)] text-xs sm:text-sm text-secondary-theme leading-relaxed">
                <strong className="text-primary-theme mr-1.5">AI 家教旁白：</strong>
                {currentScene.narrationZh}
              </div>

              {/* Video-Style Timeline Scrubber & Playback Controls */}
              <div className="px-4 sm:px-5 py-3.5 border-t border-[var(--border-subtle)] space-y-3 bg-[var(--bg-surface)]">
                {/* Segmented Scene Progress Bar */}
                <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${activeChapter.scenes.length}, minmax(0, 1fr))` }}>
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
                      aria-label="上一幕"
                      className="p-2 rounded-xl surface-elevated text-secondary-theme hover:text-primary-theme disabled:opacity-30 cursor-pointer"
                    >
                      <SkipBack className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      disabled={sceneIndex >= activeChapter.scenes.length - 1}
                      onClick={() => jumpToScene(sceneIndex + 1)}
                      aria-label="下一幕"
                      className="p-2 rounded-xl surface-elevated text-secondary-theme hover:text-primary-theme disabled:opacity-30 cursor-pointer"
                    >
                      <SkipForward className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        isPlayingRef.current = false;
                        stopWhiteboardNarration();
                        void playFromScene(sceneIndex);
                      }}
                      title="重播本幕"
                      className="p-2 rounded-xl surface-elevated text-secondary-theme hover:text-primary-theme cursor-pointer"
                    >
                      <RotateCcw className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Speed selector */}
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

          {/* Core Memory Slogan Highlight */}
          <div className="surface-card rounded-2xl px-4 py-3.5 flex items-center gap-3 border-emerald-500/25">
            <Lightbulb className="w-5 h-5 text-amber-500 shrink-0" />
            <div className="text-xs sm:text-sm">
              <span className="text-muted-theme mr-1.5">本章核心記憶點：</span>
              <strong className="text-primary-theme">{activeChapter.memorySlogan}</strong>
            </div>
          </div>

          {/* Sub-Tabs: 隨堂 3 題記憶檢核 vs. AI 文法家教追問 */}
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
                            onClick={() => handleSelectQuizAnswer(q.id, opt.key)}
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
                  '幫我出 2 題多益練習題讓我試試看',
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
    </div>
  );
};
