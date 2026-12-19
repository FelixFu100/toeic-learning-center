import React, { useMemo, useState } from 'react';
import {
  BookMarked,
  Check,
  Edit3,
  ExternalLink,
  FolderOpen,
  ImagePlus,
  Layers,
  Loader2,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import {
  MaterialImageAttachment,
  MaterialPatternEntry,
  MaterialVocabEntry,
  StudyMaterial,
} from '../types/models';
import { useApp } from '../context/AppContext';
import {
  compressImageToDataUrl,
  extractLessonsFromScreenshots,
} from '../services/materialOcrService';
import { enrichEnglishWord } from '../services/wordEnrichService';
import { speechService } from '../services/speechService';
import { getTaipeiDateString, normalizeWord } from '../utils/date';

const STUDIO_DRIVE_FOLDER_URL = 'https://drive.google.com/drive/folders/1VBZy8fdvUcUlBMTykKH5k8CYHvULQxzZ';

const MATERIAL_SOURCES: StudyMaterial['source'][] = [
  '空中英語教室',
  '大家說英語',
  '彭蒙惠英語',
  '商務文章',
  '其他教材',
];

export const MaterialsView: React.FC = () => {
  const {
    studyMaterials,
    vocabulary,
    settings,
    saveStudyMaterial,
    deleteStudyMaterial,
    addWordToMemoryQueue,
    startStudySession,
    updateSettings,
    showToast,
  } = useApp();

  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(studyMaterials[0]?.id ?? null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  // Hands-free automatic upload & extraction state
  const [autoProcessingStep, setAutoProcessingStep] = useState<string | null>(null);
  const [autoError, setAutoError] = useState<string | null>(null);
  const [inlineKeyInput, setInlineKeyInput] = useState('');

  // Editor form state
  const [title, setTitle] = useState('');
  const [source, setSource] = useState<StudyMaterial['source']>('空中英語教室');
  const [lessonDate, setLessonDate] = useState(getTaipeiDateString());
  const [topicTag, setTopicTag] = useState('科技與工程');
  const [images, setImages] = useState<MaterialImageAttachment[]>([]);
  const [articleEn, setArticleEn] = useState('');
  const [articleZh, setArticleZh] = useState('');
  const [keyVocabulary, setKeyVocabulary] = useState<MaterialVocabEntry[]>([]);
  const [keyPatterns, setKeyPatterns] = useState<MaterialPatternEntry[]>([]);
  const [applicationsText, setApplicationsText] = useState('');
  const [notes, setNotes] = useState('');

  // Quick vocab add inside material editor
  const [quickWordInput, setQuickWordInput] = useState('');
  const [quickWordLoading, setQuickWordLoading] = useState(false);

  // OCR extraction state
  const [ocrLoading, setOcrLoading] = useState(false);
  const [ocrError, setOcrError] = useState<string | null>(null);

  const existingWordSet = useMemo(
    () => new Set(vocabulary.map((v) => v.normalizedWord)),
    [vocabulary],
  );

  const filteredMaterials = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return studyMaterials;
    return studyMaterials.filter(
      (m) =>
        m.title.toLowerCase().includes(q) ||
        m.source.toLowerCase().includes(q) ||
        m.topicTag.toLowerCase().includes(q) ||
        m.articleEn.toLowerCase().includes(q) ||
        m.articleZh.toLowerCase().includes(q) ||
        m.keyVocabulary.some((v) => v.word.toLowerCase().includes(q)),
    );
  }, [studyMaterials, search]);

  const activeMaterial =
    studyMaterials.find((m) => m.id === selectedId) ?? filteredMaterials[0] ?? null;

  const openNewEditor = () => {
    setEditingId(null);
    setTitle('');
    setSource('空中英語教室');
    setLessonDate(getTaipeiDateString());
    setTopicTag('科技與工程');
    setImages([]);
    setArticleEn('');
    setArticleZh('');
    setKeyVocabulary([]);
    setKeyPatterns([]);
    setApplicationsText('');
    setNotes('');
    setOcrError(null);
    setEditorOpen(true);
  };

  const openEditMaterial = (m: StudyMaterial) => {
    setEditingId(m.id);
    setTitle(m.title);
    setSource(m.source);
    setLessonDate(m.lessonDate);
    setTopicTag(m.topicTag);
    setImages(m.images);
    setArticleEn(m.articleEn);
    setArticleZh(m.articleZh);
    setKeyVocabulary(m.keyVocabulary);
    setKeyPatterns(m.keyPatterns);
    setApplicationsText(m.applications.join('\n'));
    setNotes(m.notes);
    setOcrError(null);
    setEditorOpen(true);
  };

  /**
   * Fully automatic pipeline: compress screenshots -> AI multi-unit OCR & structuring ->
   * auto-save all lessons -> auto-import extracted vocabulary -> auto-sync to Google Drive.
   * Zero manual clicks required once Gemini API Key is saved.
   */
  const runAutoParseAndSave = async (
    uploadedImages: MaterialImageAttachment[],
    replaceExistingMaterialId?: string,
  ) => {
    const apiKey = settings.geminiApiKey?.trim() ?? '';
    setAutoError(null);

    if (!apiKey) {
      // Save raw screenshots immediately so files are never lost, then prompt once for key
      const fallbackSaved = await saveStudyMaterial({
        id: replaceExistingMaterialId,
        title: `待解析教材 · ${getTaipeiDateString()} (${uploadedImages.length} 張截圖)`,
        source: '空中英語教室',
        lessonDate: getTaipeiDateString(),
        topicTag: '待自動解析',
        images: uploadedImages,
        notes: '已保存截圖並同步至 Google 雲端硬碟；貼上免費 Gemini API Key 後可一鍵自動解析內文與單字。',
      });
      setSelectedId(fallbackSaved.id);
      setAutoError(
        '已保存截圖！請先在上方填入一次免費 Gemini API Key，之後上傳截圖就會 100% 自動解析內文、單字與重點應用。',
      );
      return;
    }

    try {
      setAutoProcessingStep(
        `步驟 2/3：AI 正在自動閱讀 ${uploadedImages.length} 張截圖，進行分課、擷取完整文章、翻譯、單字與 TOEIC 應用…`,
      );
      const lessons = await extractLessonsFromScreenshots(
        uploadedImages,
        apiKey,
        '空中英語教室',
        (progressMsg) => setAutoProcessingStep(progressMsg),
      );

      setAutoProcessingStep(
        `步驟 3/3：已辨識 ${lessons.length} 個單元！正在自動儲存教材、匯入重點單字至記憶庫並同步至 Google 雲端硬碟…`,
      );

      let firstSavedId: string | null = null;
      let totalVocabAdded = 0;
      const seenNorm = new Set(existingWordSet);

      for (let i = 0; i < lessons.length; i++) {
        const lesson = lessons[i];
        const lessonImages = lesson.imageIndices
          .map((idx) => uploadedImages[idx])
          .filter(Boolean);

        const saved = await saveStudyMaterial({
          id: i === 0 ? replaceExistingMaterialId : undefined,
          title: lesson.title,
          source: lesson.source,
          lessonDate: lesson.lessonDate,
          topicTag: lesson.topicTag,
          images: lessonImages.length > 0 ? lessonImages : uploadedImages,
          articleEn: lesson.articleEn,
          articleZh: lesson.articleZh,
          keyVocabulary: lesson.keyVocabulary,
          keyPatterns: lesson.keyPatterns,
          applications: lesson.applications,
          notes: `AI 於 ${getTaipeiDateString()} 自動解析整理，已同步加入單字記憶庫。`,
        });
        if (!firstSavedId) firstSavedId = saved.id;

        // Auto-add every extracted key vocabulary word into user's memory queue
        for (const v of lesson.keyVocabulary) {
          const norm = normalizeWord(v.word);
          if (!norm || seenNorm.has(norm)) continue;
          seenNorm.add(norm);
          await addWordToMemoryQueue({
            word: v.word,
            ipa: v.ipa,
            pos: v.pos || 'n.',
            meaningZh: v.meaningZh,
            exampleEn: v.exampleEn,
            exampleZh: v.exampleZh,
            category: '商務與辦公室',
            tier: v.word.includes(' ') ? 'collocation' : 'business_mid',
            difficultyLevel: 720,
            usageNote: `出自教材：${lesson.title}`,
          });
          totalVocabAdded += 1;
        }
      }

      if (firstSavedId) setSelectedId(firstSavedId);
      showToast(
        `全自動解析完成！已整理 ${lessons.length} 個單元，自動匯入 ${totalVocabAdded} 個新單字並同步至雲端硬碟。`,
      );
    } catch (err) {
      setAutoError(err instanceof Error ? err.message : '自動解析截圖失敗');
    } finally {
      setAutoProcessingStep(null);
    }
  };

  // Fixed dropzone upload -> triggers 100% hands-free auto-parse immediately!
  const handleDirectDropzoneUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;
    e.target.value = '';
    setAutoError(null);
    setAutoProcessingStep(`步驟 1/3：正在壓縮與讀取 ${files.length} 張截圖…`);
    try {
      const compressed = await Promise.all(files.map((f) => compressImageToDataUrl(f)));
      await runAutoParseAndSave(compressed);
    } catch (err) {
      setAutoProcessingStep(null);
      setAutoError(err instanceof Error ? err.message : '截圖讀取失敗');
    }
  };

  // Inside manual editor modal: append screenshots to current draft
  const handleUploadScreenshots = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;
    setOcrError(null);
    try {
      const compressed = await Promise.all(files.map((f) => compressImageToDataUrl(f)));
      setImages((prev) => [...prev, ...compressed]);
      if (!title.trim()) {
        setTitle(`${source} · ${lessonDate}`);
      }
      showToast(`已附加 ${compressed.length} 張截圖。`);
    } catch (err) {
      setOcrError(err instanceof Error ? err.message : '截圖處理失敗');
    } finally {
      e.target.value = '';
    }
  };

  const handleRunOcr = async () => {
    setOcrError(null);
    if (!settings.geminiApiKey?.trim()) {
      setOcrError('請先填入免費 Gemini API Key 即可啟用 AI 截圖自動解析。');
      return;
    }
    setOcrLoading(true);
    try {
      const lessons = await extractLessonsFromScreenshots(images, settings.geminiApiKey, source);
      const extracted = lessons[0];
      if (extracted) {
        if (extracted.title) setTitle(extracted.title);
        if (extracted.topicTag) setTopicTag(extracted.topicTag);
        if (extracted.lessonDate) setLessonDate(extracted.lessonDate);
        if (extracted.articleEn) setArticleEn(extracted.articleEn);
        if (extracted.articleZh) setArticleZh(extracted.articleZh);
        if (extracted.keyVocabulary.length > 0) setKeyVocabulary(extracted.keyVocabulary);
        if (extracted.keyPatterns.length > 0) setKeyPatterns(extracted.keyPatterns);
        if (extracted.applications.length > 0) setApplicationsText(extracted.applications.join('\n'));
      }
      showToast('AI 截圖解析完成！已自動填入項目名稱、內文、單字、句型與應用。');
    } catch (err) {
      setOcrError(err instanceof Error ? err.message : 'AI 解析截圖失敗');
    } finally {
      setOcrLoading(false);
    }
  };

  const handleSaveInlineKey = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = inlineKeyInput.trim();
    if (!trimmed) return;
    await updateSettings({ geminiApiKey: trimmed });
    setInlineKeyInput('');
    setAutoError(null);
    showToast('已儲存 Gemini API Key（將自動同步至您的平板與 iPhone），現在上傳截圖即全自動解析！');
  };

  const handleQuickAddVocabToLesson = async () => {
    const w = quickWordInput.trim();
    if (!w) return;
    setQuickWordLoading(true);
    try {
      const enriched = await enrichEnglishWord(w, settings.geminiApiKey, vocabulary);
      setKeyVocabulary((prev) => [
        ...prev,
        {
          word: enriched.word,
          ipa: enriched.ipa,
          pos: enriched.pos,
          meaningZh: enriched.meaningZh,
          exampleEn: enriched.exampleEn,
          exampleZh: enriched.exampleZh,
        },
      ]);
      setQuickWordInput('');
    } finally {
      setQuickWordLoading(false);
    }
  };

  const handleSaveMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const saved = await saveStudyMaterial({
      id: editingId ?? undefined,
      title: title.trim(),
      source,
      lessonDate,
      topicTag,
      images,
      articleEn,
      articleZh,
      keyVocabulary,
      keyPatterns,
      applications: applicationsText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean),
      notes,
    });
    setSelectedId(saved.id);
    setEditorOpen(false);
    showToast(`已儲存教材「${saved.title}」，並自動同步至 Google 雲端硬碟。`);
  };

  const handleImportSingleVocab = async (entry: MaterialVocabEntry) => {
    await addWordToMemoryQueue({
      word: entry.word,
      ipa: entry.ipa,
      pos: entry.pos || 'n.',
      meaningZh: entry.meaningZh,
      exampleEn: entry.exampleEn,
      exampleZh: entry.exampleZh,
      category: '商務與辦公室',
      tier: entry.word.includes(' ') ? 'collocation' : 'business_mid',
      difficultyLevel: 720,
    });
    showToast(`已將「${entry.word}」加入今日單字記憶！`);
  };

  const handleImportAllVocab = async (m: StudyMaterial) => {
    let added = 0;
    for (const entry of m.keyVocabulary) {
      if (!existingWordSet.has(normalizeWord(entry.word))) {
        await addWordToMemoryQueue({
          word: entry.word,
          ipa: entry.ipa,
          pos: entry.pos || 'n.',
          meaningZh: entry.meaningZh,
          exampleEn: entry.exampleEn,
          exampleZh: entry.exampleZh,
          category: '商務與辦公室',
          tier: entry.word.includes(' ') ? 'collocation' : 'business_mid',
          difficultyLevel: 720,
        });
        added += 1;
      }
    }
    showToast(
      added > 0
        ? `已一鍵匯入 ${added} 個空中英語教室重點單字到您的單字記憶！`
        : '這篇教材的重點單字皆已在您的單字記憶庫中。',
    );
  };

  const handleStudyLessonFlashcards = async (m: StudyMaterial) => {
    if (m.keyVocabulary.length === 0) return;
    const vocabByNorm = new Map(vocabulary.map((v) => [v.normalizedWord, v.id]));
    const cardIds: string[] = [];
    for (const entry of m.keyVocabulary) {
      const norm = normalizeWord(entry.word);
      const existingId = vocabByNorm.get(norm);
      if (existingId) {
        cardIds.push(existingId);
      } else {
        const saved = await addWordToMemoryQueue({
          word: entry.word,
          ipa: entry.ipa,
          pos: entry.pos || 'n.',
          meaningZh: entry.meaningZh,
          exampleEn: entry.exampleEn,
          exampleZh: entry.exampleZh,
          category: '商務與辦公室',
          tier: entry.word.includes(' ') ? 'collocation' : 'business_mid',
          difficultyLevel: 720,
        });
        cardIds.push(saved.id);
      }
    }
    if (cardIds.length > 0) {
      startStudySession('custom', cardIds, `教材字卡：${m.title.slice(0, 22)}`);
    }
  };

  const speak = (text: string) => {
    speechService.speak(text, {
      accent: settings.speechAccent,
      rate: settings.speechRate,
      voiceUri: settings.speechVoiceUri || undefined,
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <span className="text-[11px] font-semibold tracking-[0.14em] uppercase text-emerald-500">
            STUDIO CLASSROOM · 固定教材上傳區
          </span>
          <h1 className="text-2xl font-semibold text-primary-theme mt-0.5">空中英語教室與教材庫</h1>
          <p className="text-xs text-secondary-theme mt-1">
            上傳教材截圖並系統化整理項目名稱、英文內文、重點單字（一鍵加入記憶卡）與職場／多益應用。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href={STUDIO_DRIVE_FOLDER_URL}
            target="_blank"
            rel="noreferrer"
            className="surface-elevated px-3.5 py-2 rounded-xl text-xs text-secondary-theme hover:text-primary-theme inline-flex items-center gap-1.5"
          >
            <FolderOpen className="w-3.5 h-3.5 text-emerald-500" />
            雲端教材資料夾
            <ExternalLink className="w-3 h-3" />
          </a>
          <button
            type="button"
            onClick={openNewEditor}
            className="btn-primary-accent px-4 py-2 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ImagePlus className="w-4 h-4" />
            上傳新教材截圖
          </button>
        </div>
      </div>

      {/* One-time Inline Gemini API Key Setup Banner (only shown if not yet set) */}
      {!settings.geminiApiKey?.trim() && (
        <form
          onSubmit={handleSaveInlineKey}
          className="surface-card rounded-2xl p-4 border-amber-500/40 space-y-2.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-semibold text-primary-theme flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-amber-500" />
              一次性設定：貼上免費 Gemini API Key，之後上傳截圖即 100% 自動分課、擷取文章與匯入單字
            </div>
            <a
              href="https://aistudio.google.com/apikey"
              target="_blank"
              rel="noreferrer"
              className="text-xs text-emerald-500 hover:underline inline-flex items-center gap-1"
            >
              免費取得 Gemini API Key
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="password"
              value={inlineKeyInput}
              onChange={(e) => setInlineKeyInput(e.target.value)}
              placeholder="貼上 Gemini API Key（AQ.... 或 AIza...），設定一次自動同步至三台裝置"
              className="flex-1 rounded-xl surface-elevated px-3 py-2 text-xs font-mono text-primary-theme"
            />
            <button
              type="submit"
              disabled={!inlineKeyInput.trim()}
              className="btn-primary-accent px-4 py-2 rounded-xl text-xs font-medium disabled:opacity-40 cursor-pointer whitespace-nowrap"
            >
              儲存並啟用全自動解析
            </button>
          </div>
        </form>
      )}

      {/* Fixed Always-Visible Screenshot Upload Dropzone (100% Hands-Free Auto-Parse!) */}
      <label
        className={`block surface-card rounded-2xl p-5 border-dashed border-2 transition-colors ${
          autoProcessingStep
            ? 'border-emerald-500 bg-emerald-500/8 cursor-wait'
            : 'border-[var(--border-strong)] hover:border-emerald-500/60 cursor-pointer'
        }`}
      >
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-emerald-500/12 text-emerald-500 flex items-center justify-center shrink-0">
              {autoProcessingStep ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <ImagePlus className="w-5 h-5" />
              )}
            </div>
            <div>
              <div className="text-sm font-semibold text-primary-theme">
                {autoProcessingStep
                  ? '全自動教材內化處理中…'
                  : '固定上傳位置：選取空中英語教室截圖，上傳後直接全自動整理（免手動）'}
              </div>
              <div className="text-xs text-secondary-theme mt-0.5">
                {autoProcessingStep ||
                  '支援一次多選多課截圖：自動分課、擷取英文原文＋中文翻譯、重點單字（直接加入記憶庫）、句型文法與多益應用。'}
              </div>
            </div>
          </div>
          <span className="btn-primary-accent px-4 py-2 rounded-xl text-xs font-medium shrink-0">
            {autoProcessingStep ? '解析中…' : '上傳截圖並自動整理'}
          </span>
        </div>
        <input
          type="file"
          accept="image/*"
          multiple
          disabled={Boolean(autoProcessingStep)}
          onChange={handleDirectDropzoneUpload}
          className="hidden"
        />
      </label>

      {autoError && (
        <div className="rounded-xl p-3.5 bg-amber-500/10 border border-amber-500/30 text-xs text-amber-500">
          {autoError}
        </div>
      )}

      {/* Main Master-Detail Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left List: Uploaded Lesson Titles (項目名稱清單) */}
        <div className="lg:col-span-4 space-y-3">
          <div className="relative">
            <Search className="w-4 h-4 text-muted-theme absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="搜尋教材項目名稱或單字…"
              className="w-full pl-9 pr-3 py-2 rounded-xl surface-elevated text-xs text-primary-theme"
            />
          </div>

          <div className="space-y-2">
            {filteredMaterials.length === 0 ? (
              <div className="surface-card rounded-2xl p-6 text-center text-xs text-muted-theme">
                尚無教材項目，點擊上方「選擇截圖上傳」新增第一篇空中英語教室教材。
              </div>
            ) : (
              filteredMaterials.map((m) => {
                const isSelected = activeMaterial?.id === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setSelectedId(m.id)}
                    className={`w-full text-left rounded-2xl p-4 transition-colors cursor-pointer ${
                      isSelected
                        ? 'surface-card border-emerald-500/50 bg-emerald-500/6'
                        : 'surface-card hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] text-muted-theme">
                      <span className="text-emerald-500 font-medium">{m.source}</span>
                      <span>{m.lessonDate}</span>
                    </div>
                    <div className="text-sm font-semibold text-primary-theme mt-1 line-clamp-2">
                      {m.title}
                    </div>
                    <div className="flex items-center gap-2 mt-2 text-[11px] text-secondary-theme">
                      <span className="px-2 py-0.5 rounded-md surface-elevated">{m.topicTag}</span>
                      <span>單字 {m.keyVocabulary.length}</span>
                      <span>截圖 {m.images.length}</span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right Detail: Structured View (項目名稱 / 截圖 / 內文 / 單字 / 句型 / 應用) */}
        <div className="lg:col-span-8">
          {!activeMaterial ? (
            <div className="surface-card rounded-2xl p-10 text-center text-sm text-secondary-theme">
              請從左側選擇教材，或直接上傳新的空中英語教室截圖。
            </div>
          ) : (
            <article className="surface-card rounded-2xl p-5 sm:p-6 space-y-6">
              {/* Lesson Header */}
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-[var(--border-subtle)]">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500 font-medium">
                      {activeMaterial.source}
                    </span>
                    <span className="px-2 py-0.5 rounded-md surface-elevated text-secondary-theme">
                      {activeMaterial.topicTag}
                    </span>
                    <span className="text-muted-theme">{activeMaterial.lessonDate}</span>
                  </div>
                  <h2 className="text-xl font-semibold text-primary-theme mt-2">
                    {activeMaterial.title}
                  </h2>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {activeMaterial.images.length > 0 && (
                    <button
                      type="button"
                      disabled={Boolean(autoProcessingStep)}
                      onClick={() => runAutoParseAndSave(activeMaterial.images, activeMaterial.id)}
                      className="surface-elevated px-3 py-1.5 rounded-lg text-xs text-emerald-500 inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      AI 自動解析
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => openEditMaterial(activeMaterial)}
                    className="surface-elevated px-3 py-1.5 rounded-lg text-xs text-primary-theme inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    編輯
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteStudyMaterial(activeMaterial.id)}
                    className="surface-elevated p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                    aria-label="刪除教材"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* 1. Screenshots Gallery */}
              {activeMaterial.images.length > 0 && (
                <section className="space-y-2">
                  <h3 className="text-xs font-semibold tracking-[0.12em] uppercase text-muted-theme">
                    教材原始截圖（點擊放大）
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {activeMaterial.images.map((img) => (
                      <button
                        key={img.id}
                        type="button"
                        onClick={() => setLightboxUrl(img.dataUrl)}
                        className="rounded-xl overflow-hidden border border-[var(--border-subtle)] hover:border-emerald-500/50 cursor-pointer aspect-[4/3] bg-black/20"
                      >
                        <img
                          src={img.dataUrl}
                          alt={img.name}
                          className="w-full h-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                </section>
              )}

              {/* 2. Article Content (內文) */}
              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold tracking-[0.12em] uppercase text-muted-theme">
                    一、教材內文（英文原文與翻譯）
                  </h3>
                  {activeMaterial.articleEn && (
                    <button
                      type="button"
                      onClick={() => speak(activeMaterial.articleEn)}
                      className="inline-flex items-center gap-1 text-xs text-emerald-500 hover:underline cursor-pointer"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      朗讀整篇英文
                    </button>
                  )}
                </div>
                {activeMaterial.articleEn ? (
                  <div className="surface-elevated rounded-xl p-4 space-y-3">
                    <p className="text-sm sm:text-[15px] text-primary-theme leading-relaxed whitespace-pre-line">
                      {activeMaterial.articleEn}
                    </p>
                    {activeMaterial.articleZh && (
                      <p className="text-sm text-secondary-theme leading-relaxed pt-3 border-t border-[var(--border-subtle)] whitespace-pre-line">
                        {activeMaterial.articleZh}
                      </p>
                    )}
                  </div>
                ) : (
                  <p className="text-xs text-muted-theme">尚未填寫英文內文（可點右上角「編輯」補上或使用 AI 截圖解析）。</p>
                )}
              </section>

              {/* 3. Key Vocabulary (重點單字 — 一鍵加入單字記憶) */}
              <section className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold tracking-[0.12em] uppercase text-muted-theme">
                    二、本課重點單字與片語（{activeMaterial.keyVocabulary.length} 個）
                  </h3>
                  {activeMaterial.keyVocabulary.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleStudyLessonFlashcards(activeMaterial)}
                        className="btn-primary-accent px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Layers className="w-3.5 h-3.5" />
                        直接背本課字卡 ({activeMaterial.keyVocabulary.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => handleImportAllVocab(activeMaterial)}
                        className="surface-elevated px-3 py-1.5 rounded-lg text-xs font-medium text-emerald-500 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        全部加入今日記憶
                      </button>
                    </div>
                  )}
                </div>

                {activeMaterial.keyVocabulary.length === 0 ? (
                  <p className="text-xs text-muted-theme">尚未新增本課單字。</p>
                ) : (
                  <div className="space-y-2">
                    {activeMaterial.keyVocabulary.map((v, idx) => {
                      const alreadyInBank = existingWordSet.has(normalizeWord(v.word));
                      return (
                        <div
                          key={idx}
                          className="surface-elevated rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-semibold text-primary-theme">{v.word}</span>
                              {v.ipa && <span className="text-xs font-mono text-muted-theme">{v.ipa}</span>}
                              {v.pos && <span className="text-xs font-mono text-emerald-500">{v.pos}</span>}
                              <span className="text-sm text-primary-theme">{v.meaningZh}</span>
                            </div>
                            {v.exampleEn && (
                              <p className="text-xs text-secondary-theme">{v.exampleEn}</p>
                            )}
                            {v.exampleZh && (
                              <p className="text-xs text-muted-theme">{v.exampleZh}</p>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => speak(v.word)}
                              className="p-2 rounded-lg bg-[var(--bg-surface)] text-emerald-500 cursor-pointer"
                              aria-label={`播放 ${v.word}`}
                            >
                              <Volume2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleImportSingleVocab(v)}
                              className={`px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1 cursor-pointer ${
                                alreadyInBank
                                  ? 'bg-emerald-500/12 text-emerald-500'
                                  : 'btn-primary-accent'
                              }`}
                            >
                              {alreadyInBank ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                              {alreadyInBank ? '已加入記憶' : '加入單字記憶'}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* 4. Key Patterns & Grammar (重點句型與文法) */}
              {activeMaterial.keyPatterns.length > 0 && (
                <section className="space-y-2.5">
                  <h3 className="text-xs font-semibold tracking-[0.12em] uppercase text-muted-theme">
                    三、重點句型與文法結構
                  </h3>
                  <div className="space-y-2">
                    {activeMaterial.keyPatterns.map((p, idx) => (
                      <div key={idx} className="surface-elevated rounded-xl p-3.5 space-y-1 text-xs">
                        <div className="font-mono font-semibold text-emerald-500 text-sm">{p.pattern}</div>
                        <p className="text-secondary-theme">{p.explanationZh}</p>
                        {p.exampleEn && <p className="text-primary-theme pt-1">{p.exampleEn}</p>}
                        {p.exampleZh && <p className="text-muted-theme">{p.exampleZh}</p>}
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* 5. Practical Applications & Notes (實戰應用與筆記) */}
              <section className="space-y-2.5">
                <h3 className="text-xs font-semibold tracking-[0.12em] uppercase text-muted-theme">
                  四、職場、工程與 TOEIC 實戰應用
                </h3>
                {activeMaterial.applications.length > 0 ? (
                  <ul className="surface-elevated rounded-xl p-4 space-y-2 text-xs sm:text-sm text-secondary-theme list-disc pl-8">
                    {activeMaterial.applications.map((app, idx) => (
                      <li key={idx} className="leading-relaxed">
                        {app}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-muted-theme">尚未填寫實戰應用筆記。</p>
                )}
                {activeMaterial.notes && (
                  <div className="rounded-xl p-3.5 bg-emerald-500/8 border border-emerald-500/20 text-xs text-secondary-theme">
                    <strong className="text-primary-theme mr-1">個人筆記：</strong>
                    {activeMaterial.notes}
                  </div>
                )}
              </section>
            </article>
          )}
        </div>
      </div>

      {/* Material Create / Edit Modal */}
      {editorOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveMaterial}
            className="surface-card rounded-2xl w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden shadow-2xl"
          >
            <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between">
              <h2 className="text-base font-semibold text-primary-theme flex items-center gap-2">
                <BookMarked className="w-4 h-4 text-emerald-500" />
                {editingId ? '編輯教材內容' : '新增空中英語教室教材'}
              </h2>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="p-1.5 rounded-lg text-secondary-theme hover:text-primary-theme cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 flex-1">
              {/* Screenshot Upload & AI Parse Strip */}
              <div className="surface-elevated rounded-xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-semibold text-primary-theme">
                    教材截圖（已上傳 {images.length} 張）
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="surface-card px-3 py-1.5 rounded-lg text-xs text-primary-theme inline-flex items-center gap-1.5 cursor-pointer">
                      <ImagePlus className="w-3.5 h-3.5 text-emerald-500" />
                      新增截圖
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        onChange={handleUploadScreenshots}
                        className="hidden"
                      />
                    </label>
                    <button
                      type="button"
                      disabled={ocrLoading || images.length === 0}
                      onClick={handleRunOcr}
                      className="btn-primary-accent px-3.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 disabled:opacity-40 cursor-pointer"
                    >
                      {ocrLoading ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="w-3.5 h-3.5" />
                      )}
                      {ocrLoading ? 'AI 解析截圖中…' : 'AI 自動解析截圖（內文＋單字＋應用）'}
                    </button>
                  </div>
                </div>

                {images.length > 0 && (
                  <div className="flex gap-2 overflow-x-auto pb-1">
                    {images.map((img) => (
                      <div key={img.id} className="relative w-24 h-20 rounded-lg overflow-hidden shrink-0 border border-[var(--border-subtle)]">
                        <img src={img.dataUrl} alt={img.name} className="w-full h-full object-cover" />
                        <button
                          type="button"
                          onClick={() => setImages((prev) => prev.filter((x) => x.id !== img.id))}
                          className="absolute top-1 right-1 bg-black/70 text-white rounded-full p-0.5 cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {ocrError && (
                  <div className="rounded-lg p-2.5 bg-amber-500/10 border border-amber-500/30 text-xs text-amber-500">
                    {ocrError}
                  </div>
                )}
              </div>

              {/* Metadata */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs text-secondary-theme mb-1">項目名稱（課文標題）*</label>
                  <input
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="例如：12/18 空中英語教室 · Future of Robotics"
                    className="w-full rounded-xl surface-elevated px-3 py-2 text-sm text-primary-theme"
                  />
                </div>
                <div>
                  <label className="block text-xs text-secondary-theme mb-1">教材來源</label>
                  <select
                    value={source}
                    onChange={(e) => setSource(e.target.value as StudyMaterial['source'])}
                    className="w-full rounded-xl surface-elevated px-3 py-2 text-xs text-primary-theme"
                  >
                    {MATERIAL_SOURCES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs text-secondary-theme mb-1">教材日期</label>
                    <input
                      type="date"
                      value={lessonDate}
                      onChange={(e) => setLessonDate(e.target.value)}
                      className="w-full rounded-xl surface-elevated px-2.5 py-2 text-xs text-primary-theme"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-secondary-theme mb-1">主題分類</label>
                    <input
                      value={topicTag}
                      onChange={(e) => setTopicTag(e.target.value)}
                      placeholder="科技 / 商務"
                      className="w-full rounded-xl surface-elevated px-2.5 py-2 text-xs text-primary-theme"
                    />
                  </div>
                </div>
              </div>

              {/* Article */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-secondary-theme mb-1">英文內文</label>
                  <textarea
                    rows={4}
                    value={articleEn}
                    onChange={(e) => setArticleEn(e.target.value)}
                    placeholder="教材英文文章或對話內容…"
                    className="w-full rounded-xl surface-elevated px-3 py-2 text-xs text-primary-theme"
                  />
                </div>
                <div>
                  <label className="block text-xs text-secondary-theme mb-1">繁體中文翻譯 / 摘要</label>
                  <textarea
                    rows={4}
                    value={articleZh}
                    onChange={(e) => setArticleZh(e.target.value)}
                    placeholder="中文翻譯或重點摘要…"
                    className="w-full rounded-xl surface-elevated px-3 py-2 text-xs text-primary-theme"
                  />
                </div>
              </div>

              {/* Quick Vocab Enricher right inside the lesson */}
              <div className="surface-elevated rounded-xl p-3.5 space-y-2.5">
                <label className="block text-xs font-semibold text-primary-theme">
                  本課重點單字（輸入英文即自動補全詞性、音標與例句）
                </label>
                <div className="flex gap-2">
                  <input
                    value={quickWordInput}
                    onChange={(e) => setQuickWordInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        void handleQuickAddVocabToLesson();
                      }
                    }}
                    placeholder="輸入本課遇到的單字或片語後按新增…"
                    className="flex-1 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-3 py-1.5 text-xs text-primary-theme"
                  />
                  <button
                    type="button"
                    disabled={quickWordLoading || !quickWordInput.trim()}
                    onClick={handleQuickAddVocabToLesson}
                    className="btn-primary-accent px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
                  >
                    {quickWordLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                    自動補全加入
                  </button>
                </div>
                {keyVocabulary.length > 0 && (
                  <div className="space-y-1.5">
                    {keyVocabulary.map((v, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between gap-2 bg-[var(--bg-surface)] rounded-lg px-3 py-2 text-xs"
                      >
                        <div className="min-w-0 truncate">
                          <strong className="text-primary-theme">{v.word}</strong>{' '}
                          <span className="text-emerald-500 font-mono">{v.pos}</span>{' '}
                          <span className="text-secondary-theme">{v.meaningZh}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setKeyVocabulary((prev) => prev.filter((_, i) => i !== idx))}
                          className="text-rose-500 p-1 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Practical Applications */}
              <div>
                <label className="block text-xs text-secondary-theme mb-1">
                  職場 / TOEIC / 口說實戰應用（每行一項）
                </label>
                <textarea
                  rows={3}
                  value={applicationsText}
                  onChange={(e) => setApplicationsText(e.target.value)}
                  placeholder="例如：硬體設計審查會議可用此句型說明方案取捨…"
                  className="w-full rounded-xl surface-elevated px-3 py-2 text-xs text-primary-theme"
                />
              </div>

              <div>
                <label className="block text-xs text-secondary-theme mb-1">個人筆記</label>
                <input
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full rounded-xl surface-elevated px-3 py-2 text-xs text-primary-theme"
                />
              </div>
            </div>

            <div className="px-5 py-3.5 border-t border-[var(--border-subtle)] flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="surface-elevated px-4 py-2 rounded-xl text-xs text-primary-theme cursor-pointer"
              >
                取消
              </button>
              <button
                type="submit"
                className="btn-primary-accent px-5 py-2 rounded-xl text-xs font-medium cursor-pointer"
              >
                儲存教材並同步至雲端硬碟
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Fullscreen Image Lightbox */}
      {lightboxUrl && (
        <div
          onClick={() => setLightboxUrl(null)}
          className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4 cursor-zoom-out"
        >
          <img
            src={lightboxUrl}
            alt="教材截圖預覽"
            className="max-w-full max-h-[90vh] rounded-xl shadow-2xl"
          />
        </div>
      )}
    </div>
  );
};
