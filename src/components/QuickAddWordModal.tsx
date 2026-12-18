import React, { useEffect, useState } from 'react';
import { Loader2, Plus, Sparkles, Volume2, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { EnrichedWordDraft, enrichEnglishWord } from '../services/wordEnrichService';
import { VOCAB_CATEGORIES, VocabCategory } from '../types/models';
import { speechService } from '../services/speechService';

export const QuickAddWordModal: React.FC = () => {
  const {
    quickAddOpen,
    quickAddPrefill,
    closeQuickAdd,
    vocabulary,
    settings,
    addWordToMemoryQueue,
    showToast,
  } = useApp();

  const [inputWord, setInputWord] = useState('');
  const [loading, setLoading] = useState(false);
  const [draft, setDraft] = useState<EnrichedWordDraft | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (quickAddOpen) {
      setInputWord(quickAddPrefill);
      setDraft(null);
      setErrorMsg(null);
    }
  }, [quickAddOpen, quickAddPrefill]);

  if (!quickAddOpen) return null;

  const handleAutoEnrich = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleaned = inputWord.trim();
    if (!cleaned) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const enriched = await enrichEnglishWord(cleaned, settings.geminiApiKey, vocabulary);
      setDraft(enriched);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '自動補全失敗，請稍後再試。');
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async (studyImmediately: boolean) => {
    if (!draft || !draft.word.trim() || !draft.meaningZh.trim()) return;
    setSaving(true);
    try {
      await addWordToMemoryQueue(
        {
          id: draft.existingId,
          word: draft.word,
          ipa: draft.ipa,
          pos: draft.pos,
          meaningZh: draft.meaningZh,
          wordFamily: draft.wordFamily,
          collocations: draft.collocations,
          exampleEn: draft.exampleEn,
          exampleZh: draft.exampleZh,
          synonyms: draft.synonyms,
          confusableWords: draft.confusableWords,
          usageNote: draft.usageNote,
          category: draft.category,
          tier: draft.tier,
          difficultyLevel: draft.difficultyLevel,
        },
        studyImmediately,
      );
      showToast(
        studyImmediately
          ? `已新增「${draft.word}」並立即開啟記憶卡！`
          : `已將「${draft.word}」加入今日單字記憶！`,
      );
      closeQuickAdd();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="surface-card rounded-2xl w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-primary-theme flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-emerald-500" />
              即時新增單字／片語（自動補全）
            </h2>
            <p className="text-xs text-secondary-theme mt-0.5">
              只需輸入英文單字或片語，自動補上音標、詞性、繁體中文、搭配詞與例句，立即加入單字記憶。
            </p>
          </div>
          <button
            type="button"
            onClick={closeQuickAdd}
            aria-label="關閉視窗"
            className="p-1.5 rounded-lg text-secondary-theme hover:text-primary-theme cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-4 flex-1">
          <form onSubmit={handleAutoEnrich} className="flex gap-2">
            <input
              type="text"
              autoFocus
              value={inputWord}
              onChange={(e) => setInputWord(e.target.value)}
              placeholder="輸入英文單字或片語，例如：mitigate、carry out、thermal throttling"
              className="flex-1 rounded-xl surface-elevated px-3.5 py-2.5 text-sm text-primary-theme placeholder:text-muted-theme focus:outline-none focus:border-emerald-500"
            />
            <button
              type="submit"
              disabled={loading || !inputWord.trim()}
              className="btn-primary-accent px-4 py-2.5 rounded-xl text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 disabled:opacity-40 cursor-pointer whitespace-nowrap"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              <span>{loading ? '補全中…' : '自動補全'}</span>
            </button>
          </form>

          {errorMsg && (
            <div className="rounded-xl p-3 bg-rose-500/10 border border-rose-500/30 text-xs text-rose-500">
              {errorMsg}
            </div>
          )}

          {draft && (
            <div className="space-y-3.5 pt-2 border-t border-[var(--border-subtle)]">
              <div className="flex items-center justify-between text-xs">
                <span className="text-emerald-500 font-medium">{draft.sourceLabel}</span>
                <button
                  type="button"
                  onClick={() =>
                    speechService.speak(draft.word, {
                      accent: settings.speechAccent,
                      rate: settings.speechRate,
                      voiceUri: settings.speechVoiceUri || undefined,
                    })
                  }
                  className="inline-flex items-center gap-1 text-secondary-theme hover:text-emerald-500 cursor-pointer"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  試聽發音
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-[11px] text-secondary-theme mb-1">英文單字／片語</label>
                  <input
                    value={draft.word}
                    onChange={(e) => setDraft({ ...draft, word: e.target.value })}
                    className="w-full rounded-xl surface-elevated px-3 py-2 text-sm font-semibold text-primary-theme"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-secondary-theme mb-1">IPA 音標</label>
                  <input
                    value={draft.ipa}
                    onChange={(e) => setDraft({ ...draft, ipa: e.target.value })}
                    className="w-full rounded-xl surface-elevated px-3 py-2 text-sm font-mono text-primary-theme"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-secondary-theme mb-1">詞性</label>
                  <input
                    value={draft.pos}
                    onChange={(e) => setDraft({ ...draft, pos: e.target.value })}
                    className="w-full rounded-xl surface-elevated px-3 py-2 text-sm text-primary-theme"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] text-secondary-theme mb-1">繁體中文解釋 *</label>
                  <input
                    value={draft.meaningZh}
                    onChange={(e) => setDraft({ ...draft, meaningZh: e.target.value })}
                    className="w-full rounded-xl surface-elevated px-3 py-2 text-sm text-primary-theme"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-secondary-theme mb-1">主題分類</label>
                  <select
                    value={draft.category}
                    onChange={(e) => setDraft({ ...draft, category: e.target.value as VocabCategory })}
                    className="w-full rounded-xl surface-elevated px-3 py-2 text-xs text-primary-theme"
                  >
                    {VOCAB_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {draft.collocations.length > 0 && (
                <div className="surface-elevated rounded-xl p-3 space-y-1">
                  <div className="text-[11px] font-semibold text-muted-theme uppercase">自動補全搭配詞</div>
                  {draft.collocations.map((col, idx) => (
                    <div key={idx} className="text-xs text-primary-theme">
                      {col.phraseEn}
                      {col.meaningZh && <span className="text-secondary-theme"> — {col.meaningZh}</span>}
                    </div>
                  ))}
                </div>
              )}

              <div>
                <label className="block text-[11px] text-secondary-theme mb-1">英文例句</label>
                <textarea
                  rows={2}
                  value={draft.exampleEn}
                  onChange={(e) => setDraft({ ...draft, exampleEn: e.target.value })}
                  className="w-full rounded-xl surface-elevated px-3 py-2 text-xs text-primary-theme"
                />
              </div>

              <div>
                <label className="block text-[11px] text-secondary-theme mb-1">例句繁體中文翻譯</label>
                <textarea
                  rows={2}
                  value={draft.exampleZh}
                  onChange={(e) => setDraft({ ...draft, exampleZh: e.target.value })}
                  className="w-full rounded-xl surface-elevated px-3 py-2 text-xs text-primary-theme"
                />
              </div>

              {draft.usageNote && (
                <div>
                  <label className="block text-[11px] text-secondary-theme mb-1">用法與文法提醒</label>
                  <input
                    value={draft.usageNote}
                    onChange={(e) => setDraft({ ...draft, usageNote: e.target.value })}
                    className="w-full rounded-xl surface-elevated px-3 py-2 text-xs text-primary-theme"
                  />
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={closeQuickAdd}
            className="surface-elevated px-4 py-2 rounded-xl text-xs text-primary-theme cursor-pointer"
          >
            取消
          </button>
          {draft && (
            <>
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSave(false)}
                className="surface-elevated px-4 py-2 rounded-xl text-xs font-medium text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                加入今日單字記憶
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSave(true)}
                className="btn-primary-accent px-4 py-2 rounded-xl text-xs font-medium cursor-pointer"
              >
                儲存並立刻背這張字卡
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
