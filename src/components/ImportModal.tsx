import React, { useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, FileText, Upload, X } from 'lucide-react';
import {
  autoSuggestMapping,
  buildMappedPreview,
  ColumnMapping,
  executeVocabularyImport,
  IMPORT_TARGET_FIELDS,
  ImportExecutionResult,
  ImportTargetField,
  parseJsonImport,
  parseTextOrCsv,
  parseXlsxBuffer,
  RawImportTable,
} from '../services/importExportService';
import { useApp } from '../context/AppContext';

const FIELD_LABELS: Record<ImportTargetField, string> = {
  word: 'word（英文單字 *必填）',
  ipa: 'ipa（國際音標）',
  pos: 'pos（詞性）',
  meaning: 'meaning（繁體中文解釋 *必填）',
  word_family: 'word_family（詞性變化）',
  collocations: 'collocations（固定搭配）',
  example_en: 'example_en（英文例句）',
  example_zh: 'example_zh（例句中文）',
  category: 'category（主題分類）',
  difficulty: 'difficulty（難度 600-900）',
  tier: 'tier（分層 core/business_mid/...）',
  synonyms: 'synonyms（近義詞）',
  confusable_words: 'confusable_words（易混淆單字）',
  usage_note: 'usage_note（用法提醒）',
};

interface ImportModalProps {
  onClose: () => void;
}

export const ImportModal: React.FC<ImportModalProps> = ({ onClose }) => {
  const { userId, vocabulary, refreshAllData, showToast } = useApp();

  const [rawTable, setRawTable] = useState<RawImportTable | null>(null);
  const [mapping, setMapping] = useState<ColumnMapping | null>(null);
  const [pasteText, setPasteText] = useState('');
  const [duplicatePolicy, setDuplicatePolicy] = useState<'skip' | 'update'>('skip');
  const [parseError, setParseError] = useState<string | null>(null);
  const [result, setResult] = useState<ImportExecutionResult | null>(null);
  const [importing, setImporting] = useState(false);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setParseError(null);
    setResult(null);

    try {
      const ext = file.name.split('.').pop()?.toLowerCase() ?? 'txt';
      let table: RawImportTable;

      if (ext === 'xlsx' || ext === 'xls') {
        const buf = await file.arrayBuffer();
        table = parseXlsxBuffer(buf);
      } else if (ext === 'json') {
        const text = await file.text();
        table = parseJsonImport(text);
      } else if (ext === 'csv') {
        const text = await file.text();
        table = parseTextOrCsv(text, 'csv');
      } else {
        const text = await file.text();
        table = parseTextOrCsv(text, 'txt');
      }

      if (table.rows.length === 0) {
        setParseError('檔案內找不到可解析的單字資料列，請確認編碼為 UTF-8 且格式正確。');
        return;
      }

      setRawTable(table);
      setMapping(autoSuggestMapping(table.headers));
    } catch (err) {
      setParseError(`檔案解析失敗：${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const handleParsePasted = () => {
    if (!pasteText.trim()) return;
    setParseError(null);
    setResult(null);
    try {
      const trimmed = pasteText.trim();
      const table = trimmed.startsWith('[') || trimmed.startsWith('{')
        ? parseJsonImport(trimmed)
        : parseTextOrCsv(trimmed, 'txt');
      if (table.rows.length === 0) {
        setParseError('無法從貼上的文字中解析出單字，請使用 Tab / 逗號 / | 分隔，或貼上 ChatGPT 單字格式。');
        return;
      }
      setRawTable(table);
      setMapping(autoSuggestMapping(table.headers));
    } catch (err) {
      setParseError(`解析失敗：${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const previewRows = useMemo(() => {
    if (!rawTable || !mapping) return [];
    return buildMappedPreview(rawTable, mapping, vocabulary);
  }, [rawTable, mapping, vocabulary]);

  const stats = useMemo(() => {
    const total = previewRows.length;
    const errors = previewRows.filter((r) => r.errors.length > 0).length;
    const duplicates = previewRows.filter((r) => r.errors.length === 0 && r.isDuplicate).length;
    const validNew = previewRows.filter((r) => r.errors.length === 0 && !r.isDuplicate).length;
    return { total, errors, duplicates, validNew };
  }, [previewRows]);

  const handleCommit = async () => {
    if (previewRows.length === 0) return;
    setImporting(true);
    try {
      const res = await executeVocabularyImport(previewRows, userId, duplicatePolicy);
      setResult(res);
      await refreshAllData();
      showToast(`匯入完成：新增 ${res.addedCount}、更新 ${res.updatedCount}、略過 ${res.skippedCount}。`);
    } catch (err) {
      setParseError(`寫入失敗：${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="surface-card rounded-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-primary-theme">批次匯入單字</h2>
            <p className="text-xs text-secondary-theme mt-0.5">
              支援 TXT (UTF-8 / ChatGPT 格式)、CSV、XLSX、JSON，匯入時自動保留既有 FSRS 學習紀錄。
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/5 text-secondary-theme cursor-pointer"
            aria-label="關閉匯入視窗"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-5 flex-1">
          {!rawTable ? (
            <div className="space-y-4">
              <label className="block border-2 border-dashed border-[var(--border-strong)] rounded-xl p-6 text-center cursor-pointer hover:border-emerald-500/60 transition-colors">
                <Upload className="w-7 h-7 text-emerald-500 mx-auto mb-2" />
                <div className="text-sm font-medium text-primary-theme">選擇檔案（.txt / .csv / .xlsx / .json）</div>
                <div className="text-xs text-muted-theme mt-1">
                  建議包含欄位：word, ipa, pos, meaning, word_family, collocations, example_en, example_zh, category, difficulty
                </div>
                <input
                  type="file"
                  accept=".txt,.csv,.xlsx,.xls,.json"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>

              <div className="space-y-2">
                <label className="text-xs font-medium text-secondary-theme flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5" />
                  或直接貼上 ChatGPT 每日多益單字教材 / Tab 分隔文字：
                </label>
                <textarea
                  value={pasteText}
                  onChange={(e) => setPasteText(e.target.value)}
                  rows={5}
                  placeholder={`範例（Tab / 逗號 / | 或區塊格式皆可）：\nword\tipa\tpos\tmeaning\texample_en\texample_zh\nbenchmark\t/ˈbentʃmɑːrk/\tn.\t基準、標竿\tThe chip set a new benchmark.\t該晶片樹立了新標竿。`}
                  className="w-full rounded-xl surface-elevated px-3.5 py-2.5 text-xs font-mono text-primary-theme focus:outline-none focus:border-emerald-500"
                />
                <button
                  type="button"
                  onClick={handleParsePasted}
                  disabled={!pasteText.trim()}
                  className="btn-primary-accent px-4 py-2 rounded-xl text-xs font-medium disabled:opacity-40 cursor-pointer"
                >
                  解析並前往欄位對應預覽
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Column Mapping */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-primary-theme">
                    步驟 1：欄位對應（偵測格式：{rawTable.detectedFormat.toUpperCase()} · 共 {rawTable.rows.length} 筆）
                  </h3>
                  <button
                    type="button"
                    onClick={() => {
                      setRawTable(null);
                      setMapping(null);
                      setResult(null);
                    }}
                    className="text-xs text-secondary-theme hover:text-primary-theme underline cursor-pointer"
                  >
                    重新選擇檔案
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {IMPORT_TARGET_FIELDS.map((field) => (
                    <div key={field} className="flex items-center justify-between gap-2 surface-elevated rounded-lg px-3 py-2">
                      <span className="text-xs text-secondary-theme truncate">{FIELD_LABELS[field]}</span>
                      <select
                        value={mapping?.[field] ?? ''}
                        onChange={(e) =>
                          setMapping((prev) => (prev ? { ...prev, [field]: e.target.value } : prev))
                        }
                        className="text-xs rounded-md bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-2 py-1 text-primary-theme max-w-[150px]"
                      >
                        <option value="">（不對應）</option>
                        {rawTable.headers.map((h) => (
                          <option key={h} value={h}>
                            {h}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              </div>

              {/* Duplicate Policy & Validation Stats */}
              <div className="flex flex-wrap items-center justify-between gap-3 surface-elevated rounded-xl p-3.5 text-xs">
                <div className="flex flex-wrap gap-3">
                  <span className="text-emerald-500 font-medium">可新增：{stats.validNew}</span>
                  <span className="text-amber-500 font-medium">已存在重複：{stats.duplicates}</span>
                  <span className="text-rose-500 font-medium">格式錯誤：{stats.errors}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-secondary-theme">重複單字處理：</span>
                  <select
                    value={duplicatePolicy}
                    onChange={(e) => setDuplicatePolicy(e.target.value as 'skip' | 'update')}
                    className="rounded-md bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-2 py-1 text-primary-theme"
                  >
                    <option value="skip">略過重複（保留原字與學習紀錄）</option>
                    <option value="update">更新欄位內容（保留既有學習紀錄）</option>
                  </select>
                </div>
              </div>

              {/* Preview Table */}
              <div className="space-y-2">
                <h3 className="text-sm font-semibold text-primary-theme">步驟 2：資料預覽（前 15 筆）</h3>
                <div className="overflow-x-auto border border-[var(--border-subtle)] rounded-xl">
                  <table className="w-full text-xs text-left">
                    <thead className="surface-elevated text-secondary-theme">
                      <tr>
                        <th className="px-3 py-2">#</th>
                        <th className="px-3 py-2">狀態</th>
                        <th className="px-3 py-2">單字</th>
                        <th className="px-3 py-2">詞性</th>
                        <th className="px-3 py-2">中文解釋</th>
                        <th className="px-3 py-2">主題</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-subtle)]">
                      {previewRows.slice(0, 15).map((r) => (
                        <tr key={r.sourceRowIndex} className="hover:bg-black/3 dark:hover:bg-white/3">
                          <td className="px-3 py-2 text-muted-theme">{r.sourceRowIndex}</td>
                          <td className="px-3 py-2">
                            {r.errors.length > 0 ? (
                              <span className="text-rose-500">{r.errors.join('；')}</span>
                            ) : r.isDuplicate ? (
                              <span className="text-amber-500">重複</span>
                            ) : (
                              <span className="text-emerald-500">正常</span>
                            )}
                          </td>
                          <td className="px-3 py-2 font-medium text-primary-theme">{r.word || '—'}</td>
                          <td className="px-3 py-2 font-mono text-secondary-theme">{r.pos}</td>
                          <td className="px-3 py-2 text-secondary-theme max-w-[200px] truncate">{r.meaningZh || '—'}</td>
                          <td className="px-3 py-2 text-muted-theme">{r.category}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {result && (
                <div className="rounded-xl p-4 bg-emerald-500/10 border border-emerald-500/30 flex items-center gap-3 text-xs text-emerald-600 dark:text-emerald-300">
                  <CheckCircle2 className="w-5 h-5 shrink-0" />
                  <div>
                    匯入完成：新增 <strong>{result.addedCount}</strong> 筆、更新 <strong>{result.updatedCount}</strong> 筆、略過{' '}
                    <strong>{result.skippedCount}</strong> 筆、錯誤未匯入 <strong>{result.errorCount}</strong> 筆。既有學習進度已完整保留。
                  </div>
                </div>
              )}
            </div>
          )}

          {parseError && (
            <div className="rounded-xl p-3.5 bg-rose-500/10 border border-rose-500/30 flex items-start gap-2 text-xs text-rose-600 dark:text-rose-300">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{parseError}</span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-[var(--border-subtle)] flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="surface-elevated px-4 py-2 rounded-xl text-xs text-primary-theme cursor-pointer"
          >
            關閉
          </button>
          {rawTable && !result && (
            <button
              type="button"
              disabled={importing || stats.validNew + (duplicatePolicy === 'update' ? stats.duplicates : 0) === 0}
              onClick={handleCommit}
              className="btn-primary-accent px-5 py-2 rounded-xl text-xs font-medium disabled:opacity-40 cursor-pointer"
            >
              {importing ? '匯入中…' : `確認匯入 (${stats.validNew + (duplicatePolicy === 'update' ? stats.duplicates : 0)} 筆)`}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
