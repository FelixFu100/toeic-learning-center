import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  HelpCircle,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Volume2,
  XCircle,
} from 'lucide-react';
import {
  ConfidenceLevel,
  GRAMMAR_ERROR_TYPES,
  GrammarAttempt,
  GrammarErrorType,
  GrammarQuestion,
} from '../types/models';
import { GRAMMAR_QUESTION_BANK } from '../data/grammarQuestionBank';
import { useApp } from '../context/AppContext';
import { speechService } from '../services/speechService';

const QUIZ_RESUME_KEY = 'toeic_grammar_quiz_resume_v1';

export interface GrammarQuizLaunch {
  mode: GrammarAttempt['mode'];
  title: string;
  questions: GrammarQuestion[];
  deliveryMode: 'learning' | 'exam'; // 學習模式 vs 考試模式
  secondsPerQuestion: number; // 0 = untimed, 45 / 30 / 25 / 20
  launchedAt: number;
}

interface GrammarQuizPanelProps {
  launch: GrammarQuizLaunch | null;
  onStartQuickPreset: (preset: 'diagnostic' | 'adaptive_15' | 'express_6' | 'timed_25') => void;
  onFinish?: () => void;
}

interface SavedQuizAnswer {
  questionId: string;
  selectedKey: 'A' | 'B' | 'C' | 'D';
  isCorrect: boolean;
  confidence: ConfidenceLevel;
  usedHint: boolean;
  timeSpentMs: number;
  errorType?: GrammarErrorType;
}

export const GrammarQuizPanel: React.FC<GrammarQuizPanelProps> = ({
  launch,
  onStartQuickPreset,
}) => {
  const { settings, recordGrammarAttempt, updateGrammarMistakeMeta, showToast } = useApp();

  const [sessionTitle, setSessionTitle] = useState('');
  const [sessionMode, setSessionMode] = useState<GrammarAttempt['mode']>('diagnostic');
  const [deliveryMode, setDeliveryMode] = useState<'learning' | 'exam'>('learning');
  const [secondsLimit, setSecondsLimit] = useState<number>(0);
  const [questions, setQuestions] = useState<GrammarQuestion[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);

  const [selectedKey, setSelectedKey] = useState<'A' | 'B' | 'C' | 'D' | null>(null);
  const [confidence, setConfidence] = useState<ConfidenceLevel>('medium');
  const [showHint, setShowHint] = useState(false);
  const [submittedCurrent, setSubmittedCurrent] = useState(false);
  const [answers, setAnswers] = useState<SavedQuizAnswer[]>([]);
  const [finished, setFinished] = useState(false);
  const [paused, setPaused] = useState(false);
  const [questionElapsedSec, setQuestionElapsedSec] = useState(0);
  const [confirmedErrorType, setConfirmedErrorType] = useState<GrammarErrorType | ''>('');

  const qStartedAtRef = useRef<number>(Date.now());

  // Load new launch OR restore paused session from localStorage
  useEffect(() => {
    if (launch && launch.questions.length > 0) {
      setSessionTitle(launch.title);
      setSessionMode(launch.mode);
      setDeliveryMode(launch.deliveryMode);
      setSecondsLimit(launch.secondsPerQuestion);
      setQuestions(launch.questions);
      setCurrentIdx(0);
      setSelectedKey(null);
      setConfidence('medium');
      setShowHint(false);
      setSubmittedCurrent(false);
      setAnswers([]);
      setFinished(false);
      setPaused(false);
      setQuestionElapsedSec(0);
      setConfirmedErrorType('');
      qStartedAtRef.current = Date.now();
      return;
    }

    try {
      const raw = localStorage.getItem(QUIZ_RESUME_KEY);
      if (raw) {
        const saved = JSON.parse(raw) as {
          sessionTitle: string;
          sessionMode: GrammarAttempt['mode'];
          deliveryMode: 'learning' | 'exam';
          secondsLimit: number;
          questionIds: string[];
          currentIdx: number;
          answers: SavedQuizAnswer[];
        };
        const qMap = new Map(GRAMMAR_QUESTION_BANK.map((q) => [q.id, q]));
        const restored = saved.questionIds.map((id) => qMap.get(id)).filter(Boolean) as GrammarQuestion[];
        if (restored.length > 0 && saved.currentIdx < restored.length) {
          setSessionTitle(saved.sessionTitle);
          setSessionMode(saved.sessionMode);
          setDeliveryMode(saved.deliveryMode);
          setSecondsLimit(saved.secondsLimit);
          setQuestions(restored);
          setCurrentIdx(saved.currentIdx);
          setAnswers(saved.answers ?? []);
          setFinished(false);
          qStartedAtRef.current = Date.now();
        }
      }
    } catch {
      // ignore resume parse errors
    }
  }, [launch]);

  // Persist active quiz state so leaving midway never loses progress
  useEffect(() => {
    if (questions.length === 0 || finished) {
      try {
        localStorage.removeItem(QUIZ_RESUME_KEY);
      } catch {
        // ignore
      }
      return;
    }
    try {
      localStorage.setItem(
        QUIZ_RESUME_KEY,
        JSON.stringify({
          sessionTitle,
          sessionMode,
          deliveryMode,
          secondsLimit,
          questionIds: questions.map((q) => q.id),
          currentIdx,
          answers,
        }),
      );
    } catch {
      // ignore
    }
  }, [sessionTitle, sessionMode, deliveryMode, secondsLimit, questions, currentIdx, answers, finished]);

  // Per-question timer
  useEffect(() => {
    if (questions.length === 0 || finished || paused || submittedCurrent) return;
    const t = setInterval(() => {
      setQuestionElapsedSec((s) => s + 1);
    }, 1000);
    return () => clearInterval(t);
  }, [questions.length, finished, paused, submittedCurrent]);

  const currentQuestion = questions[currentIdx];

  const speakSentence = (text: string) => {
    speechService.speak(text, {
      accent: settings.speechAccent,
      rate: settings.speechRate,
      voiceUri: settings.speechVoiceUri || undefined,
    });
  };

  const handleConfirmAnswer = async () => {
    if (!currentQuestion || !selectedKey || submittedCurrent) return;
    const timeSpentMs = Math.max(1000, Date.now() - qStartedAtRef.current);
    const isCorrect = selectedKey === currentQuestion.correctKey;
    const defaultErr = currentQuestion.likelyErrorTypes[0] ?? '語意理解錯誤';

    await recordGrammarAttempt({
      question: currentQuestion,
      selectedKey,
      confidence,
      usedHint: showHint,
      timeSpentMs,
      mode: sessionMode,
      errorType: isCorrect ? undefined : defaultErr,
    });

    const entry: SavedQuizAnswer = {
      questionId: currentQuestion.id,
      selectedKey,
      isCorrect,
      confidence,
      usedHint: showHint,
      timeSpentMs,
      errorType: isCorrect ? undefined : defaultErr,
    };
    setAnswers((prev) => [...prev, entry]);
    setConfirmedErrorType(isCorrect ? '' : defaultErr);

    if (deliveryMode === 'exam') {
      // Exam mode: immediately advance without showing answer until the end
      if (currentIdx + 1 >= questions.length) {
        setFinished(true);
      } else {
        setCurrentIdx((i) => i + 1);
        setSelectedKey(null);
        setConfidence('medium');
        setShowHint(false);
        setQuestionElapsedSec(0);
        qStartedAtRef.current = Date.now();
      }
    } else {
      setSubmittedCurrent(true);
    }
  };

  const handleNextQuestion = () => {
    if (currentIdx + 1 >= questions.length) {
      setFinished(true);
    } else {
      setCurrentIdx((i) => i + 1);
      setSelectedKey(null);
      setConfidence('medium');
      setShowHint(false);
      setSubmittedCurrent(false);
      setQuestionElapsedSec(0);
      setConfirmedErrorType('');
      qStartedAtRef.current = Date.now();
    }
  };

  const handleAddSameConceptVariation = () => {
    if (!currentQuestion) return;
    const existingIds = new Set(questions.map((q) => q.id));
    const candidate = GRAMMAR_QUESTION_BANK.find(
      (q) => q.topicId === currentQuestion.topicId && !existingIds.has(q.id),
    );
    if (!candidate) {
      showToast('本單元所有變化題都已在本輪測驗中。');
      return;
    }
    const nextList = [...questions];
    nextList.splice(currentIdx + 1, 0, candidate);
    setQuestions(nextList);
    showToast(`已插入 1 題「${currentQuestion.topicLabel}」同觀念變化練習！`);
    handleNextQuestion();
  };

  const summaryStats = useMemo(() => {
    if (answers.length === 0) return { correct: 0, pct: 0, avgSec: 0 };
    const correct = answers.filter((a) => a.isCorrect).length;
    const pct = Math.round((correct / answers.length) * 100);
    const avgSec = Math.round(
      answers.reduce((acc, a) => acc + a.timeSpentMs, 0) / answers.length / 1000,
    );
    return { correct, pct, avgSec };
  }, [answers]);

  // Empty launcher state
  if (questions.length === 0) {
    return (
      <section className="surface-card rounded-2xl p-6 space-y-5">
        <div>
          <h2 className="text-base font-semibold text-primary-theme">選擇 TOEIC 文法實戰模式</h2>
          <p className="text-xs text-secondary-theme mt-1">
            支援「學習模式（每題即顯完整解析）」與「考試模式（交卷統一批改）」，並可設定每題限時（45s / 30s / 25s / 20s）。
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => onStartQuickPreset('diagnostic')}
            className="text-left surface-elevated rounded-xl p-4 hover:border-emerald-500/50 transition-colors cursor-pointer space-y-1"
          >
            <div className="text-sm font-semibold text-emerald-500">30 題個人化初始診斷測驗</div>
            <p className="text-xs text-secondary-theme">
              涵蓋 8 大文法類別（基礎20% / 中階50% / 進階30%），自動建立您的能力雷達圖與弱點排序。
            </p>
          </button>

          <button
            type="button"
            onClick={() => onStartQuickPreset('adaptive_15')}
            className="text-left surface-elevated rounded-xl p-4 hover:border-emerald-500/50 transition-colors cursor-pointer space-y-1"
          >
            <div className="text-sm font-semibold text-primary-theme">今日 15 題自適應補強（學習模式）</div>
            <p className="text-xs text-secondary-theme">
              依 50% 最弱項目 / 25% 歷史錯題變化 / 15% 新觀念 / 10% 跨單元混合自動組卷。
            </p>
          </button>

          <button
            type="button"
            onClick={() => onStartQuickPreset('express_6')}
            className="text-left surface-elevated rounded-xl p-4 hover:border-emerald-500/50 transition-colors cursor-pointer space-y-1"
          >
            <div className="text-sm font-semibold text-primary-theme">10 分鐘快速精華練習（6 題）</div>
            <p className="text-xs text-secondary-theme">
              適合平日時間緊湊時快速維持手感，優先挑選目前最弱的高投報考點。
            </p>
          </button>

          <button
            type="button"
            onClick={() => onStartQuickPreset('timed_25')}
            className="text-left surface-elevated rounded-xl p-4 hover:border-emerald-500/50 transition-colors cursor-pointer space-y-1"
          >
            <div className="text-sm font-semibold text-amber-500">TOEIC Part 5 限時實戰（考試模式 · 25秒/題）</div>
            <p className="text-xs text-secondary-theme">
              全程不顯示提示與答案，模擬正式考場節奏，交卷後統一顯示完整錯題深度解析。
            </p>
          </button>
        </div>
      </section>
    );
  }

  // Completed Summary (shows full Section-9 breakdown for ALL mistakes in exam mode!)
  if (finished) {
    const qMap = new Map(questions.map((q) => [q.id, q]));
    const wrongEntries = answers.filter((a) => !a.isCorrect);

    return (
      <div className="space-y-5">
        <section className="surface-card rounded-2xl p-6 text-center space-y-4">
          <CheckCircle2 className="w-11 h-11 text-emerald-500 mx-auto" />
          <div>
            <h2 className="text-xl font-semibold text-primary-theme">{sessionTitle} 完成！</h2>
            <p className="text-sm text-secondary-theme mt-1">
              答對 <strong className="text-primary-theme">{summaryStats.correct} / {answers.length}</strong> 題（正確率{' '}
              <strong className="text-emerald-500">{summaryStats.pct}%</strong>）· 平均每題{' '}
              <strong className="text-primary-theme">{summaryStats.avgSec} 秒</strong>
            </p>
            <p className="text-[11px] text-muted-theme mt-1.5">
              所有作答紀錄與錯題已自動寫入本機資料庫並同步至 Google 雲端硬碟；此分數為平台內部練習分級，非官方 TOEIC 分數換算。
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-2 pt-2">
            <button
              type="button"
              onClick={() => onStartQuickPreset('adaptive_15')}
              className="btn-primary-accent px-4 py-2 rounded-xl text-xs font-medium cursor-pointer"
            >
              開始下一輪自適應補強
            </button>
            <button
              type="button"
              onClick={() => setQuestions([])}
              className="surface-elevated px-4 py-2 rounded-xl text-xs text-primary-theme inline-flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              返回模式選擇
            </button>
          </div>
        </section>

        {wrongEntries.length > 0 && (
          <section className="space-y-3">
            <h3 className="text-sm font-semibold text-primary-theme">
              本輪錯題深度解析（共 {wrongEntries.length} 題，已自動加入個人錯題本）
            </h3>
            {wrongEntries.map((ans, idx) => {
              const q = qMap.get(ans.questionId);
              if (!q) return null;
              const myOpt = q.options.find((o) => o.key === ans.selectedKey);
              const rightOpt = q.options.find((o) => o.key === q.correctKey);
              return (
                <div key={`${ans.questionId}-${idx}`} className="surface-card rounded-2xl p-5 space-y-3 text-xs sm:text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-500 text-xs font-medium">
                      {q.topicLabel} · {q.subPoint}
                    </span>
                    <button
                      type="button"
                      onClick={() => speakSentence(q.completedSentenceEn)}
                      className="inline-flex items-center gap-1 text-xs text-emerald-500 hover:underline cursor-pointer"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      朗讀完整正確句
                    </button>
                  </div>
                  <p className="font-medium text-primary-theme">{q.stemEn}</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    <div className="rounded-lg bg-rose-500/10 px-3 py-2 text-rose-500">
                      我的答案：{ans.selectedKey}. {myOpt?.text}
                    </div>
                    <div className="rounded-lg bg-emerald-500/10 px-3 py-2 text-emerald-500">
                      正確答案：{q.correctKey}. {rightOpt?.text}
                    </div>
                  </div>
                  <div className="surface-elevated rounded-xl p-3.5 space-y-2 text-xs leading-relaxed">
                    <p className="text-primary-theme"><strong>完整句：</strong>{q.completedSentenceEn}</p>
                    <p className="text-secondary-theme"><strong>中文翻譯：</strong>{q.translationZh}</p>
                    <p className="text-secondary-theme"><strong>文法公式：</strong><span className="font-mono text-emerald-500">{q.grammarFormula}</span></p>
                    <p className="text-secondary-theme"><strong>句子結構：</strong>{q.structureAnalysisZh}</p>
                    <p className="text-rose-500"><strong>你選錯的原因 ({ans.selectedKey})：</strong>{q.distractorReasons[ans.selectedKey]}</p>
                    <p className="text-emerald-500"><strong>正確答案原因 ({q.correctKey})：</strong>{q.correctReasonZh}</p>
                    <p className="text-primary-theme"><strong>下次判斷方法：</strong>{q.nextTimeStrategyZh}</p>
                  </div>
                </div>
              );
            })}
          </section>
        )}
      </div>
    );
  }

  // Active Question Card
  const overTime = secondsLimit > 0 && questionElapsedSec > secondsLimit;

  return (
    <section className="surface-card rounded-2xl p-5 sm:p-6 space-y-5">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--border-subtle)]">
        <div>
          <div className="text-xs font-semibold text-emerald-500">{sessionTitle}</div>
          <div className="text-[11px] text-muted-theme mt-0.5">
            {currentQuestion.topicLabel} · {currentQuestion.subPoint} · 內部難度：{currentQuestion.difficulty}
          </div>
        </div>
        <div className="flex items-center gap-2">
          {/* Delivery Mode & Timer Switcher */}
          <select
            value={deliveryMode}
            onChange={(e) => setDeliveryMode(e.target.value as 'learning' | 'exam')}
            aria-label="作答模式"
            className="rounded-lg surface-elevated px-2 py-1 text-[11px] text-primary-theme"
          >
            <option value="learning">學習模式（即時詳解）</option>
            <option value="exam">考試模式（統一批改）</option>
          </select>
          <select
            value={secondsLimit}
            onChange={(e) => setSecondsLimit(Number(e.target.value))}
            aria-label="每題限時"
            className="rounded-lg surface-elevated px-2 py-1 text-[11px] text-primary-theme"
          >
            <option value={0}>不限時</option>
            <option value={45}>45秒/題 (初期)</option>
            <option value={30}>30秒/題 (中期)</option>
            <option value={25}>25秒/題 (進階)</option>
            <option value={20}>20秒/題 (衝刺)</option>
          </select>
          <span
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-mono tabular-nums ${
              overTime ? 'bg-rose-500/15 text-rose-500' : 'surface-elevated text-secondary-theme'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            {questionElapsedSec}s{secondsLimit > 0 ? ` / ${secondsLimit}s` : ''}
          </span>
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            className="p-1.5 rounded-lg surface-elevated text-secondary-theme cursor-pointer"
            title={paused ? '繼續作答' : '暫停'}
          >
            {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="flex items-center gap-3">
        <div className="flex-1 h-1.5 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
          <div
            className="h-full rounded-full bg-emerald-500 transition-all duration-300"
            style={{ width: `${Math.round(((currentIdx + 1) / questions.length) * 100)}%` }}
          />
        </div>
        <span className="text-xs font-mono text-secondary-theme tabular-nums">
          {currentIdx + 1} / {questions.length}
        </span>
      </div>

      {paused ? (
        <div className="py-10 text-center space-y-3">
          <p className="text-sm text-secondary-theme">測驗已暫停，進度已自動保存，離開頁面也不會遺失。</p>
          <button
            type="button"
            onClick={() => {
              setPaused(false);
              qStartedAtRef.current = Date.now();
            }}
            className="btn-primary-accent px-5 py-2 rounded-xl text-xs font-medium cursor-pointer"
          >
            繼續作答
          </button>
        </div>
      ) : (
        <>
          {/* Stem */}
          <p className="text-base sm:text-lg font-medium text-primary-theme leading-relaxed">
            {currentQuestion.stemEn}
          </p>

          {/* Optional Hint in Learning Mode */}
          {deliveryMode === 'learning' && !submittedCurrent && (
            <div>
              {showHint ? (
                <div className="rounded-xl p-3 bg-amber-500/10 border border-amber-500/25 text-xs text-amber-600 dark:text-amber-300">
                  <strong>結構提示：</strong>
                  {currentQuestion.grammarFormula}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowHint(true)}
                  className="text-xs text-muted-theme hover:text-primary-theme inline-flex items-center gap-1 cursor-pointer"
                >
                  <HelpCircle className="w-3.5 h-3.5" />
                  顯示文法公式提示（使用提示會略微調整掌握度加權）
                </button>
              )}
            </div>
          )}

          {/* Options */}
          <div className="space-y-2.5">
            {currentQuestion.options.map((opt) => {
              const isSelected = selectedKey === opt.key;
              const isCorrectOpt = opt.key === currentQuestion.correctKey;

              let cls = 'surface-elevated text-primary-theme hover:border-[var(--border-strong)]';
              if (submittedCurrent) {
                if (isCorrectOpt) {
                  cls = 'border border-emerald-500 bg-emerald-500/12 text-emerald-600 dark:text-emerald-300';
                } else if (isSelected && !isCorrectOpt) {
                  cls = 'border border-rose-500 bg-rose-500/12 text-rose-600 dark:text-rose-300';
                } else {
                  cls = 'surface-elevated text-muted-theme opacity-70';
                }
              } else if (isSelected) {
                cls = 'border border-emerald-500 bg-emerald-500/10 text-primary-theme';
              }

              return (
                <button
                  key={opt.key}
                  type="button"
                  disabled={submittedCurrent}
                  onClick={() => setSelectedKey(opt.key)}
                  className={`w-full text-left px-4 py-3 rounded-xl text-sm sm:text-base flex items-center justify-between cursor-pointer disabled:cursor-default ${cls}`}
                >
                  <span>
                    <strong className="font-mono mr-2.5">{opt.key}.</strong>
                    {opt.text}
                  </span>
                  {submittedCurrent && isCorrectOpt && <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />}
                  {submittedCurrent && isSelected && !isCorrectOpt && <XCircle className="w-4 h-4 text-rose-500 shrink-0" />}
                </button>
              );
            })}
          </div>

          {/* Confidence Selector + Confirm Button */}
          {!submittedCurrent ? (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
              <div className="flex items-center gap-1.5 text-xs">
                <span className="text-muted-theme">作答信心：</span>
                {(
                  [
                    { id: 'high', label: '有把握' },
                    { id: 'medium', label: '不太確定' },
                    { id: 'guess', label: '用猜的' },
                  ] as const
                ).map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setConfidence(c.id)}
                    className={`px-2.5 py-1 rounded-lg cursor-pointer ${
                      confidence === c.id
                        ? 'bg-emerald-600/15 text-emerald-500 font-medium'
                        : 'surface-elevated text-secondary-theme'
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                disabled={!selectedKey}
                onClick={handleConfirmAnswer}
                className="btn-primary-accent px-6 py-2.5 rounded-xl text-sm font-medium disabled:opacity-40 cursor-pointer"
              >
                {deliveryMode === 'exam' ? '儲存並下一題' : '確認答案'}
              </button>
            </div>
          ) : (
            /* Full Section-9 Structured Explanation Card */
            <div className="space-y-4 pt-3 border-t border-[var(--border-subtle)]">
              <div className="surface-elevated rounded-xl p-4 space-y-2.5 text-xs sm:text-sm leading-relaxed">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className={`font-semibold ${
                      selectedKey === currentQuestion.correctKey ? 'text-emerald-500' : 'text-rose-500'
                    }`}
                  >
                    {selectedKey === currentQuestion.correctKey
                      ? '答對了！'
                      : `答錯（已自動加入錯題本並排入 Day 1 間隔複習）`}
                  </span>
                  <button
                    type="button"
                    onClick={() => speakSentence(currentQuestion.completedSentenceEn)}
                    className="inline-flex items-center gap-1 text-xs text-emerald-500 hover:underline cursor-pointer"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    朗讀正確完整句
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  <div className="rounded-lg bg-[var(--bg-surface)] px-3 py-2 text-secondary-theme">
                    我的答案：<strong className="text-primary-theme">{selectedKey}. {currentQuestion.options.find((o) => o.key === selectedKey)?.text}</strong>
                  </div>
                  <div className="rounded-lg bg-emerald-500/10 px-3 py-2 text-emerald-600 dark:text-emerald-300">
                    正確答案：<strong>{currentQuestion.correctKey}. {currentQuestion.options.find((o) => o.key === currentQuestion.correctKey)?.text}</strong>
                  </div>
                </div>

                <p className="text-primary-theme">
                  <strong>代入完整句：</strong>
                  {currentQuestion.completedSentenceEn}
                </p>
                <p className="text-secondary-theme">
                  <strong>繁體中文翻譯：</strong>
                  {currentQuestion.translationZh}
                </p>
                <p className="text-secondary-theme">
                  <strong>文法公式：</strong>
                  <span className="font-mono text-xs text-emerald-500">{currentQuestion.grammarFormula}</span>
                </p>
                <p className="text-secondary-theme">
                  <strong>句子結構分析：</strong>
                  {currentQuestion.structureAnalysisZh}
                </p>
                {selectedKey && selectedKey !== currentQuestion.correctKey && (
                  <p className="text-rose-500">
                    <strong>選錯原因 ({selectedKey})：</strong>
                    {currentQuestion.distractorReasons[selectedKey]}
                  </p>
                )}
                <p className="text-emerald-600 dark:text-emerald-400">
                  <strong>正確答案成立原因 ({currentQuestion.correctKey})：</strong>
                  {currentQuestion.correctReasonZh}
                </p>

                <div className="space-y-1 pt-1 border-t border-[var(--border-subtle)] text-xs">
                  <div className="font-semibold text-primary-theme">全部選項排除分析：</div>
                  {(['A', 'B', 'C', 'D'] as const).map((k) => (
                    <div key={k} className="text-secondary-theme">
                      <span className="font-mono font-semibold text-primary-theme mr-1.5">({k})</span>
                      {currentQuestion.distractorReasons[k]}
                    </div>
                  ))}
                </div>

                <div className="rounded-lg bg-emerald-500/8 px-3 py-2 text-xs text-primary-theme">
                  <strong>下次遇到此題型的判斷方法：</strong>
                  {currentQuestion.nextTimeStrategyZh}
                </div>

                {/* User-confirmable error cause selector on wrong answers */}
                {selectedKey && selectedKey !== currentQuestion.correctKey && (
                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--border-subtle)] text-xs">
                    <span className="text-amber-500 font-medium">確認本次錯因（用於弱點統計）：</span>
                    <select
                      value={confirmedErrorType}
                      onChange={(e) => {
                        const val = e.target.value as GrammarErrorType;
                        setConfirmedErrorType(val);
                        void updateGrammarMistakeMeta(currentQuestion.id, { errorType: val });
                      }}
                      className="rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-2.5 py-1 text-xs text-primary-theme"
                    >
                      {GRAMMAR_ERROR_TYPES.map((et) => (
                        <option key={et} value={et}>
                          {et}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                {selectedKey !== currentQuestion.correctKey ? (
                  <button
                    type="button"
                    onClick={handleAddSameConceptVariation}
                    className="surface-elevated px-3.5 py-2 rounded-xl text-xs text-amber-500 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    立刻加練 1 題同觀念變化題
                  </button>
                ) : (
                  <span />
                )}
                <button
                  type="button"
                  onClick={handleNextQuestion}
                  className="btn-primary-accent px-5 py-2.5 rounded-xl text-xs sm:text-sm font-medium cursor-pointer"
                >
                  {currentIdx + 1 >= questions.length ? '查看總結報告' : '下一題'}
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
};
