import React, { useMemo, useState } from 'react';
import {
  Bookmark,
  Download,
  Edit3,
  Layers,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import {
  MasteryLevel,
  VOCAB_CATEGORIES,
  VOCAB_TIER_LABELS,
  VocabCategory,
  VocabTier,
  VocabularyItem,
} from '../types/models';
import { useApp } from '../context/AppContext';
import { speechService } from '../services/speechService';
import { buildVocabularyExportBlob } from '../services/importExportService';
import { getTaipeiDateString } from '../utils/date';
import { ImportModal } from './ImportModal';

const MASTERY_LABELS: Record<MasteryLevel, string> = {
  new: '未學習',
  learning: '學習中',
  unfamiliar: '不熟悉',
  familiar: '熟悉',
  mastered: '已掌握',
};

export const VocabularyView: React.FC = () => {
  const {
    vocabulary,
    progressMap,
    settings,
    toggleFavorite,
    savePersonalVocabulary,
    deletePersonalVocabulary,
    openQuickAdd,
    startStudySession,
    showToast,
  } = useApp();

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [posFilter, setPosFilter] = useState<string>('all');
  const [difficultyFilter, setDifficultyFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [dateFilter, setDateFilter] = useState<string>('');

  const [showImport, setShowImport] = useState(false);
  const [editingWord, setEditingWord] = useState<VocabularyItem | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);

  // Add/Edit form state
  const [formWord, setFormWord] = useState('');
  const [formIpa, setFormIpa] = useState('');
  const [formPos, setFormPos] = useState('v.');
  const [formMeaning, setFormMeaning] = useState('');
  const [formExampleEn, setFormExampleEn] = useState('');
  const [formExampleZh, setFormExampleZh] = useState('');
  const [formCategory, setFormCategory] = useState<VocabCategory>('科技與工程');
  const [formTier, setFormTier] = useState<VocabTier>('business_mid');
  const [formDifficulty, setFormDifficulty] = useState(720);
  const [formUsageNote, setFormUsageNote] = useState('');

  const openAddForm = () => {
    setEditingWord(null);
    setFormWord('');
    setFormIpa('');
    setFormPos('v.');
    setFormMeaning('');
    setFormExampleEn('');
    setFormExampleZh('');
    setFormCategory('科技與工程');
    setFormTier('business_mid');
    setFormDifficulty(720);
    setFormUsageNote('');
    setShowAddModal(true);
  };

  const openEditForm = (item: VocabularyItem) => {
    setEditingWord(item);
    setFormWord(item.word);
    setFormIpa(item.ipa);
    setFormPos(item.pos);
    setFormMeaning(item.meaningZh);
    setFormExampleEn(item.exampleEn);
    setFormExampleZh(item.exampleZh);
    setFormCategory(item.category);
    setFormTier(item.tier);
    setFormDifficulty(item.difficultyLevel);
    setFormUsageNote(item.usageNote);
    setShowAddModal(true);
  };

  const handleSaveWord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formWord.trim() || !formMeaning.trim()) return;
    await savePersonalVocabulary({
      id: editingWord?.id,
      word: formWord,
      ipa: formIpa,
      pos: formPos,
      meaningZh: formMeaning,
      exampleEn: formExampleEn,
      exampleZh: formExampleZh,
      category: formCategory,
      tier: formTier,
      difficultyLevel: formDifficulty,
      usageNote: formUsageNote,
    });
    setShowAddModal(false);
    showToast(editingWord ? `已更新「${formWord}」。` : `已新增單字「${formWord}」。`);
  };

  const filteredList = useMemo(() => {
    const q = search.trim().toLowerCase();
    const nowMs = Date.now();

    return vocabulary.filter((item) => {
      const p = progressMap.get(item.id);
      if (q) {
        const match =
          item.word.toLowerCase().includes(q) ||
          item.meaningZh.toLowerCase().includes(q) ||
          item.exampleEn.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q);
        if (!match) return false;
      }

      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      if (posFilter !== 'all' && !item.pos.toLowerCase().includes(posFilter)) return false;

      if (difficultyFilter === '600' && item.difficultyLevel >= 700) return false;
      if (difficultyFilter === '700' && (item.difficultyLevel < 700 || item.difficultyLevel >= 800)) return false;
      if (difficultyFilter === '800' && item.difficultyLevel < 800) return false;

      if (statusFilter === 'favorite' && !p?.isFavorite) return false;
      if (statusFilter === 'weak' && !p?.isWeak) return false;
      if (statusFilter === 'due' && !(p?.firstLearnedAt && new Date(p.dueAt).getTime() <= nowMs)) return false;
      if (
        ['new', 'learning', 'unfamiliar', 'familiar', 'mastered'].includes(statusFilter) &&
        (p?.masteryLevel ?? 'new') !== statusFilter
      ) {
        return false;
      }

      if (dateFilter) {
        if (!p?.firstLearnedAt) return false;
        const learnedTaipei = getTaipeiDateString(new Date(p.firstLearnedAt));
        if (learnedTaipei !== dateFilter) return false;
      }

      return true;
    });
  }, [vocabulary, progressMap, search, categoryFilter, posFilter, difficultyFilter, statusFilter, dateFilter]);

  const handleExport = (format: 'json' | 'csv' | 'txt' | 'xlsx') => {
    const blob = buildVocabularyExportBlob(filteredList, format);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `toeic-vocabulary-${getTaipeiDateString()}.${format}`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`已匯出 ${filteredList.length} 筆單字（${format.toUpperCase()}）。`);
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-primary-theme">單字庫</h1>
          <p className="text-xs text-secondary-theme mt-0.5">
            共 {vocabulary.length} 個單字 · 目前篩選 {filteredList.length} 筆
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => openQuickAdd()}
            className="btn-primary-accent px-3.5 py-2 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            自動補全快加
          </button>
          <button
            type="button"
            onClick={openAddForm}
            className="surface-elevated px-3.5 py-2 rounded-xl text-xs font-medium text-primary-theme inline-flex items-center gap-1.5 hover:border-[var(--border-strong)] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            手動新增
          </button>
          <button
            type="button"
            onClick={() => setShowImport(true)}
            className="surface-elevated px-3.5 py-2 rounded-xl text-xs font-medium text-primary-theme inline-flex items-center gap-1.5 hover:border-[var(--border-strong)] cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5 text-emerald-500" />
            批次匯入
          </button>
          <div className="relative group">
            <button
              type="button"
              onClick={() => handleExport('xlsx')}
              className="surface-elevated px-3.5 py-2 rounded-xl text-xs font-medium text-primary-theme inline-flex items-center gap-1.5 hover:border-[var(--border-strong)] cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              匯出 XLSX
            </button>
          </div>
          <button
            type="button"
            onClick={() => handleExport('csv')}
            className="surface-elevated px-3 py-2 rounded-xl text-xs text-secondary-theme hover:text-primary-theme cursor-pointer"
          >
            CSV
          </button>
          <button
            type="button"
            onClick={() => handleExport('txt')}
            className="surface-elevated px-3 py-2 rounded-xl text-xs text-secondary-theme hover:text-primary-theme cursor-pointer"
          >
            TXT
          </button>
          <button
            type="button"
            onClick={() => handleExport('json')}
            className="surface-elevated px-3 py-2 rounded-xl text-xs text-secondary-theme hover:text-primary-theme cursor-pointer"
          >
            JSON
          </button>
        </div>
      </div>

      {/* Search & Filters */}
      <section className="surface-card rounded-2xl p-4 space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-muted-theme absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="搜尋英文單字、中文解釋、例句或主題…"
            className="w-full pl-10 pr-4 py-2.5 rounded-xl surface-elevated text-sm text-primary-theme placeholder:text-muted-theme focus:outline-none focus:border-emerald-500"
          />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="主題篩選"
            className="rounded-lg surface-elevated px-2.5 py-2 text-xs text-primary-theme"
          >
            <option value="all">所有主題</option>
            {VOCAB_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            value={posFilter}
            onChange={(e) => setPosFilter(e.target.value)}
            aria-label="詞性篩選"
            className="rounded-lg surface-elevated px-2.5 py-2 text-xs text-primary-theme"
          >
            <option value="all">所有詞性</option>
            <option value="v.">動詞 (v.)</option>
            <option value="n.">名詞 (n.)</option>
            <option value="adj.">形容詞 (adj.)</option>
            <option value="adv.">副詞 (adv.)</option>
            <option value="phr.">片語 (phr.)</option>
          </select>

          <select
            value={difficultyFilter}
            onChange={(e) => setDifficultyFilter(e.target.value)}
            aria-label="難度篩選"
            className="rounded-lg surface-elevated px-2.5 py-2 text-xs text-primary-theme"
          >
            <option value="all">所有難度</option>
            <option value="600">600–699 核心</option>
            <option value="700">700–799 中階</option>
            <option value="800">800–900 進階</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="熟悉度篩選"
            className="rounded-lg surface-elevated px-2.5 py-2 text-xs text-primary-theme"
          >
            <option value="all">所有狀態</option>
            <option value="favorite">已收藏</option>
            <option value="weak">不熟悉（弱點）</option>
            <option value="due">到期複習</option>
            <option value="new">未學習</option>
            <option value="learning">學習中</option>
            <option value="familiar">熟悉</option>
            <option value="mastered">已掌握</option>
          </select>

          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            aria-label="依首次學習日期篩選"
            className="rounded-lg surface-elevated px-2.5 py-2 text-xs text-primary-theme"
          />
        </div>

        {filteredList.length > 0 && (
          <div className="flex items-center justify-between pt-1">
            <span className="text-xs text-muted-theme">顯示 {filteredList.length} 個單字</span>
            <button
              type="button"
              onClick={() =>
                startStudySession(
                  'custom',
                  filteredList.slice(0, 30).map((v) => v.id),
                  `自訂篩選複習 (${Math.min(30, filteredList.length)} 字)`,
                )
              }
              className="text-xs text-emerald-600 dark:text-emerald-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <Layers className="w-3.5 h-3.5" />
              用目前篩選結果開始字卡複習
            </button>
          </div>
        )}
      </section>

      {/* Vocabulary List */}
      <div className="space-y-2.5">
        {filteredList.length === 0 ? (
          <div className="surface-card rounded-2xl p-8 text-center text-sm text-secondary-theme">
            沒有符合篩選條件的單字。
          </div>
        ) : (
          filteredList.map((item) => {
            const p = progressMap.get(item.id);
            const mastery = p?.masteryLevel ?? 'new';
            return (
              <article
                key={item.id}
                className="surface-card rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:border-[var(--border-strong)] transition-colors"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base sm:text-lg font-semibold text-primary-theme">{item.word}</h3>
                    {settings.showIpa && item.ipa && (
                      <span className="text-xs font-mono text-muted-theme">{item.ipa}</span>
                    )}
                    <span className="text-xs font-mono text-emerald-600 dark:text-emerald-400">{item.pos}</span>
                    <span className="text-[11px] px-2 py-0.5 rounded-md surface-elevated text-secondary-theme">
                      {item.category}
                    </span>
                    <span className="text-[11px] px-2 py-0.5 rounded-md surface-elevated text-muted-theme">
                      {MASTERY_LABELS[mastery]}
                    </span>
                    {p?.isWeak && (
                      <span className="text-[11px] px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-500">
                        弱點
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-primary-theme">{item.meaningZh}</p>
                  {item.exampleEn && (
                    <p className="text-xs text-secondary-theme line-clamp-1">{item.exampleEn}</p>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      speechService.speak(item.word, {
                        accent: settings.speechAccent,
                        rate: settings.speechRate,
                        voiceUri: settings.speechVoiceUri || undefined,
                        fallbackTtsEndpoint: settings.fallbackTtsEndpoint || undefined,
                      })
                    }
                    aria-label={`播放 ${item.word}`}
                    className="p-2 rounded-lg surface-elevated text-emerald-500 hover:border-emerald-500/40 cursor-pointer"
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleFavorite(item.id)}
                    aria-label="收藏切換"
                    className={`p-2 rounded-lg surface-elevated cursor-pointer ${
                      p?.isFavorite ? 'text-amber-500' : 'text-muted-theme hover:text-primary-theme'
                    }`}
                  >
                    <Bookmark className={`w-4 h-4 ${p?.isFavorite ? 'fill-current' : ''}`} />
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditForm(item)}
                    aria-label={`編輯 ${item.word}`}
                    className="p-2 rounded-lg surface-elevated text-secondary-theme hover:text-primary-theme cursor-pointer"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  {!item.isShared && (
                    <button
                      type="button"
                      onClick={() => deletePersonalVocabulary(item.id)}
                      aria-label={`刪除 ${item.word}`}
                      className="p-2 rounded-lg surface-elevated text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </article>
            );
          })
        )}
      </div>

      {/* Add / Edit Word Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveWord}
            className="surface-card rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-primary-theme">
                {editingWord ? `編輯單字：${editingWord.word}` : '新增個人單字'}
              </h2>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="p-1.5 rounded-lg text-secondary-theme hover:text-primary-theme cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-secondary-theme mb-1">英文單字 *</label>
                <input
                  required
                  value={formWord}
                  onChange={(e) => setFormWord(e.target.value)}
                  placeholder="例如：calibrate"
                  className="w-full rounded-xl surface-elevated px-3 py-2 text-sm text-primary-theme"
                />
              </div>
              <div>
                <label className="block text-xs text-secondary-theme mb-1">IPA 國際音標</label>
                <input
                  value={formIpa}
                  onChange={(e) => setFormIpa(e.target.value)}
                  placeholder="/ˈkælɪbreɪt/"
                  className="w-full rounded-xl surface-elevated px-3 py-2 text-sm font-mono text-primary-theme"
                />
              </div>
              <div>
                <label className="block text-xs text-secondary-theme mb-1">詞性</label>
                <input
                  value={formPos}
                  onChange={(e) => setFormPos(e.target.value)}
                  placeholder="v. / n. / adj."
                  className="w-full rounded-xl surface-elevated px-3 py-2 text-sm text-primary-theme"
                />
              </div>
              <div>
                <label className="block text-xs text-secondary-theme mb-1">主題分類</label>
                <select
                  value={formCategory}
                  onChange={(e) => setFormCategory(e.target.value as VocabCategory)}
                  className="w-full rounded-xl surface-elevated px-3 py-2 text-sm text-primary-theme"
                >
                  {VOCAB_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs text-secondary-theme mb-1">繁體中文解釋 *</label>
              <input
                required
                value={formMeaning}
                onChange={(e) => setFormMeaning(e.target.value)}
                placeholder="例如：校準、校正儀器"
                className="w-full rounded-xl surface-elevated px-3 py-2 text-sm text-primary-theme"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-secondary-theme mb-1">分層</label>
                <select
                  value={formTier}
                  onChange={(e) => setFormTier(e.target.value as VocabTier)}
                  className="w-full rounded-xl surface-elevated px-3 py-2 text-xs text-primary-theme"
                >
                  {(Object.keys(VOCAB_TIER_LABELS) as VocabTier[]).map((t) => (
                    <option key={t} value={t}>
                      {VOCAB_TIER_LABELS[t]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-secondary-theme mb-1">參考難度 (600–900)</label>
                <input
                  type="number"
                  min={500}
                  max={950}
                  step={10}
                  value={formDifficulty}
                  onChange={(e) => setFormDifficulty(Number(e.target.value))}
                  className="w-full rounded-xl surface-elevated px-3 py-2 text-sm text-primary-theme"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-secondary-theme mb-1">TOEIC 英文例句</label>
              <textarea
                rows={2}
                value={formExampleEn}
                onChange={(e) => setFormExampleEn(e.target.value)}
                className="w-full rounded-xl surface-elevated px-3 py-2 text-sm text-primary-theme"
              />
            </div>

            <div>
              <label className="block text-xs text-secondary-theme mb-1">例句繁體中文翻譯</label>
              <textarea
                rows={2}
                value={formExampleZh}
                onChange={(e) => setFormExampleZh(e.target.value)}
                className="w-full rounded-xl surface-elevated px-3 py-2 text-sm text-primary-theme"
              />
            </div>

            <div>
              <label className="block text-xs text-secondary-theme mb-1">用法與文法提醒</label>
              <input
                value={formUsageNote}
                onChange={(e) => setFormUsageNote(e.target.value)}
                className="w-full rounded-xl surface-elevated px-3 py-2 text-sm text-primary-theme"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="surface-elevated px-4 py-2 rounded-xl text-xs text-primary-theme cursor-pointer"
              >
                取消
              </button>
              <button
                type="submit"
                className="btn-primary-accent px-5 py-2 rounded-xl text-xs font-medium cursor-pointer"
              >
                儲存單字
              </button>
            </div>
          </form>
        </div>
      )}

      {showImport && <ImportModal onClose={() => setShowImport(false)} />}
    </div>
  );
};
