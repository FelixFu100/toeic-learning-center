import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Layers,
  RotateCcw,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { useApp } from '../context/AppContext';

const PHASE_2_MODES = [
  '英文選中文',
  '中文選英文',
  '聽音辨字',
  '單字拼寫',
  '詞性辨識',
  '固定搭配',
  '句子填空',
  'TOEIC Part 5 文法與單字',
  'TOEIC Part 6 段落填空',
  'TOEIC Part 7 閱讀理解',
  'Part 1～4 聽力測驗（Phase 3）',
];

export const PracticeView: React.FC = () => {
  const { questions, mistakes, recordPracticeAnswer } = useApp();

  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [answers, setAnswers] = useState<Array<{ questionId: string; selectedKey: string; isCorrect: boolean }>>([]);
  const [finished, setFinished] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  useEffect(() => {
    if (finished) return;
    const timer = setInterval(() => setElapsedSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [finished]);

  const currentQuestion = questions[currentIdx];

  const formatTimer = (sec: number) => {
    const mm = String(Math.floor(sec / 60)).padStart(2, '0');
    const ss = String(sec % 60).padStart(2, '0');
    return `${mm}:${ss}`;
  };

  const handleConfirm = async () => {
    if (!currentQuestion || !selectedKey || submitted) return;
    const isCorrect = await recordPracticeAnswer(currentQuestion, selectedKey);
    setSubmitted(true);
    setAnswers((prev) => [...prev, { questionId: currentQuestion.id, selectedKey, isCorrect }]);
  };

  const handleNext = () => {
    if (currentIdx + 1 >= questions.length) {
      setFinished(true);
    } else {
      setCurrentIdx((i) => i + 1);
      setSelectedKey(null);
      setSubmitted(false);
    }
  };

  const handleRestart = () => {
    setCurrentIdx(0);
    setSelectedKey(null);
    setSubmitted(false);
    setAnswers([]);
    setFinished(false);
    setElapsedSeconds(0);
  };

  const scorePct = useMemo(() => {
    if (answers.length === 0) return 0;
    const correct = answers.filter((a) => a.isCorrect).length;
    return Math.round((correct / answers.length) * 100);
  }, [answers]);

  const unresolvedMistakes = mistakes.filter((m) => !m.resolved);

  return (
    <div className="space-y-6 max-w-2xl mx-auto">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.12em] uppercase text-emerald-600 dark:text-emerald-400">
            <Sparkles className="w-3.5 h-3.5" />
            Phase 2 預覽與擴充核心
          </span>
          <h1 className="text-2xl font-semibold text-primary-theme mt-1">實戰測驗</h1>
          <p className="text-xs text-secondary-theme mt-1">
            原創 TOEIC Part 5 風格試題（非 ETS 官方試題），錯題將自動寫入錯題本並納入分析。
          </p>
        </div>
        <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg surface-elevated text-xs text-secondary-theme tabular-nums">
          <Clock className="w-3.5 h-3.5" />
          <span>{formatTimer(elapsedSeconds)}</span>
        </div>
      </div>

      {/* Main Interactive Quiz Card (matches mockup) */}
      {!finished && currentQuestion ? (
        <section className="surface-card rounded-2xl p-5 sm:p-7 space-y-6">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs text-secondary-theme">
              <span className="font-mono tracking-wider uppercase">
                TOEIC PART 5 · QUESTION {String(currentIdx + 1).padStart(2, '0')}
              </span>
              <span className="px-2 py-0.5 rounded-md surface-elevated text-muted-theme">
                {currentQuestion.grammarPoint}
              </span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                style={{ width: `${Math.round(((currentIdx + 1) / questions.length) * 100)}%` }}
              />
            </div>
          </div>

          <p className="text-base sm:text-lg font-medium text-primary-theme leading-relaxed">
            {currentQuestion.stemEn}
          </p>

          <div className="space-y-2.5">
            {currentQuestion.options.map((opt) => {
              const isSelected = selectedKey === opt.key;
              const isCorrectOpt = opt.key === currentQuestion.correctKey;

              let styleClass =
                'surface-elevated text-primary-theme hover:border-[var(--border-strong)]';
              if (submitted) {
                if (isCorrectOpt) {
                  styleClass = 'border border-emerald-500 bg-emerald-500/12 text-emerald-600 dark:text-emerald-300';
                } else if (isSelected && !isCorrectOpt) {
                  styleClass = 'border border-rose-500 bg-rose-500/12 text-rose-600 dark:text-rose-300';
                } else {
                  styleClass = 'surface-elevated text-muted-theme opacity-75';
                }
              } else if (isSelected) {
                styleClass = 'border border-emerald-500 bg-emerald-500/10 text-primary-theme';
              }

              return (
                <button
                  key={opt.key}
                  type="button"
                  disabled={submitted}
                  onClick={() => setSelectedKey(opt.key)}
                  className={`w-full text-left px-4 py-3.5 rounded-xl text-sm sm:text-base transition-colors flex items-center justify-between cursor-pointer disabled:cursor-default ${styleClass}`}
                >
                  <span>
                    <strong className="mr-2.5 font-mono">{opt.key}.</strong>
                    {opt.text}
                  </span>
                  {submitted && isCorrectOpt && <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />}
                  {submitted && isSelected && !isCorrectOpt && <XCircle className="w-4 h-4 text-rose-500 shrink-0" />}
                </button>
              );
            })}
          </div>

          {!submitted ? (
            <button
              type="button"
              disabled={!selectedKey}
              onClick={handleConfirm}
              className="w-full btn-primary-accent rounded-xl py-3.5 font-medium text-sm sm:text-base disabled:opacity-40 cursor-pointer"
            >
              確認答案
            </button>
          ) : (
            <div className="space-y-4 pt-2 border-t border-[var(--border-subtle)]">
              {/* Detailed TOEIC Explanation */}
              <div className="surface-elevated rounded-xl p-4 space-y-3 text-sm">
                <div className="flex items-center justify-between">
                  <span
                    className={`font-semibold ${
                      selectedKey === currentQuestion.correctKey
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {selectedKey === currentQuestion.correctKey ? '答對了！' : `答錯（已自動加入錯題本）`}
                  </span>
                  <span className="text-xs text-muted-theme">
                    正確答案：{currentQuestion.correctKey}.{' '}
                    {currentQuestion.options.find((o) => o.key === currentQuestion.correctKey)?.text}
                  </span>
                </div>

                <div className="text-secondary-theme">
                  <strong className="text-primary-theme">中文翻譯：</strong>
                  {currentQuestion.translationZh}
                </div>

                <div className="text-secondary-theme">
                  <strong className="text-primary-theme">文法公式：</strong>
                  <span className="font-mono text-xs bg-black/5 dark:bg-white/5 px-1.5 py-0.5 rounded">
                    {currentQuestion.grammarFormula}
                  </span>
                </div>

                <div className="text-secondary-theme">
                  <strong className="text-primary-theme">詞性與解題分析：</strong>
                  {currentQuestion.posAnalysis} {currentQuestion.explanationZh}
                </div>

                <div className="space-y-1">
                  <div className="text-xs font-semibold text-primary-theme">其他選項排除原因：</div>
                  {Object.entries(currentQuestion.distractorNotes).map(([key, note]) => (
                    <div key={key} className="text-xs text-secondary-theme">
                      <span className="font-mono font-semibold text-primary-theme mr-1.5">({key})</span>
                      {note}
                    </div>
                  ))}
                </div>

                <div className="text-xs text-emerald-600 dark:text-emerald-400 pt-1">
                  補強建議：{currentQuestion.studyTip}
                </div>
              </div>

              <button
                type="button"
                onClick={handleNext}
                className="w-full btn-primary-accent rounded-xl py-3 font-medium text-sm cursor-pointer"
              >
                {currentIdx + 1 >= questions.length ? '查看測驗結果' : '下一題'}
              </button>
            </div>
          )}

          <div className="flex items-center justify-between text-xs text-muted-theme pt-1 tabular-nums">
            <span>
              {String(currentIdx + 1).padStart(2, '0')} / {String(questions.length).padStart(2, '0')}
            </span>
            <span>目前錯題本未解決：{unresolvedMistakes.length} 題</span>
          </div>
        </section>
      ) : (
        <section className="surface-card rounded-2xl p-8 text-center space-y-5">
          <CheckCircle2 className="w-11 h-11 text-emerald-500 mx-auto" />
          <div>
            <h2 className="text-xl font-semibold text-primary-theme">預覽測驗完成</h2>
            <p className="text-sm text-secondary-theme mt-1">
              正確率 <strong className="text-primary-theme">{scorePct}%</strong> · 作答時間{' '}
              <strong className="text-primary-theme">{formatTimer(elapsedSeconds)}</strong>
            </p>
            <p className="text-xs text-muted-theme mt-2">
              註：本 App 內部測驗正確率僅供日常練習參考，不代表正式 ETS TOEIC 測驗分數。
            </p>
          </div>
          <button
            type="button"
            onClick={handleRestart}
            className="btn-primary-accent px-5 py-2.5 rounded-xl text-sm font-medium inline-flex items-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            重新演練
          </button>
        </section>
      )}

      {/* Mistake Notebook Preview */}
      {unresolvedMistakes.length > 0 && (
        <section className="surface-card rounded-2xl p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-primary-theme">
            <AlertTriangle className="w-4 h-4 text-amber-500" />
            <span>錯題本（自動記錄文法弱點）</span>
          </div>
          <div className="space-y-2">
            {unresolvedMistakes.map((m) => {
              const q = questions.find((item) => item.id === m.questionId);
              if (!q) return null;
              return (
                <div key={m.id} className="surface-elevated rounded-xl p-3.5 text-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-amber-500">{m.grammarPoint}</span>
                    <span className="text-muted-theme">累計答錯 {m.timesWrong} 次</span>
                  </div>
                  <p className="text-primary-theme">{q.stemEn}</p>
                  <p className="text-secondary-theme">
                    正確答案：{q.correctKey}（{q.options.find((o) => o.key === q.correctKey)?.text}）
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Phase 2/3 Architecture Roadmap Card */}
      <section className="surface-card rounded-2xl p-5 space-y-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-primary-theme">
          <Layers className="w-4 h-4 text-emerald-500" />
          <span>已預留 Phase 2 / 3 資料庫與擴充測驗模組</span>
        </div>
        <p className="text-xs text-secondary-theme leading-relaxed">
          資料庫已預先建立 <code className="font-mono">questions</code>、<code className="font-mono">quiz_sessions</code>、
          <code className="font-mono">quiz_answers</code> 與 <code className="font-mono">mistake_records</code> 四張資料表，後續擴充每日 20 題混合測驗（8 題單字詞性 + 4 題固定搭配 + 8 題 Part 5）與錯題精準補強時無須重構現有架構。
        </p>
        <div className="flex flex-wrap gap-1.5 pt-1">
          {PHASE_2_MODES.map((m) => (
            <span
              key={m}
              className="text-[11px] px-2.5 py-1 rounded-lg surface-elevated text-secondary-theme"
            >
              {m}
            </span>
          ))}
        </div>
      </section>
    </div>
  );
};
