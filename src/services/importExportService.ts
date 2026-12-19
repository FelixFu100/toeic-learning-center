import * as XLSX from 'xlsx';
import {
  BackupPayload,
  ImportMappedRow,
  VOCAB_CATEGORIES,
  VocabCategory,
  VocabTier,
  VocabularyItem,
  WordCollocation,
  WordForm,
} from '../types/models';
import { db } from '../db/indexedDb';
import { normalizeWord } from '../utils/date';
import { enqueueSyncItem } from './syncService';

export const IMPORT_TARGET_FIELDS = [
  'word',
  'ipa',
  'pos',
  'meaning',
  'word_family',
  'collocations',
  'example_en',
  'example_zh',
  'category',
  'difficulty',
  'tier',
  'synonyms',
  'confusable_words',
  'usage_note',
] as const;

export type ImportTargetField = (typeof IMPORT_TARGET_FIELDS)[number];

export interface RawImportTable {
  headers: string[];
  rows: Record<string, string>[];
  detectedFormat: 'txt' | 'csv' | 'xlsx' | 'json';
}

export type ColumnMapping = Record<ImportTargetField, string>;

const HEADER_ALIASES: Record<ImportTargetField, string[]> = {
  word: ['word', 'english', 'term', '單字', '英文單字', '英文', 'vocabulary'],
  ipa: ['ipa', 'phonetic', '音標', '國際音標', 'kk'],
  pos: ['pos', 'part_of_speech', '詞性', 'part of speech'],
  meaning: ['meaning', 'meaning_zh', 'zh', 'chinese', '中文', '中文解釋', '解釋', '意思'],
  word_family: ['word_family', 'wordfamily', 'forms', '詞性變化', '衍生字'],
  collocations: ['collocations', 'collocation', 'phrases', '固定搭配', '搭配詞', '片語'],
  example_en: ['example_en', 'example', 'sentence', 'sentence_en', '英文例句', '例句'],
  example_zh: ['example_zh', 'translation', 'sentence_zh', '中文翻譯', '例句翻譯', '例句中文'],
  category: ['category', 'topic', 'domain', '主題', '分類'],
  difficulty: ['difficulty', 'difficulty_level', 'level', '難度', '程度'],
  tier: ['tier', 'level_tier', '分層'],
  synonyms: ['synonyms', 'synonym', '近義詞', '同義詞'],
  confusable_words: ['confusable_words', 'confusable', '易混淆單字', '易混淆'],
  usage_note: ['usage_note', 'note', 'grammar_note', '用法提醒', '備註'],
};

export function autoSuggestMapping(headers: string[]): ColumnMapping {
  const mapping = {} as ColumnMapping;
  const lowerHeaders = headers.map((h) => ({ raw: h, norm: h.trim().toLowerCase() }));

  for (const field of IMPORT_TARGET_FIELDS) {
    const aliases = HEADER_ALIASES[field];
    const match = lowerHeaders.find((h) => aliases.includes(h.norm));
    mapping[field] = match ? match.raw : '';
  }
  return mapping;
}

/**
 * Parses CSV line handling double-quoted commas cleanly.
 */
function splitDelimitedLine(line: string, delimiter: string): string[] {
  if (delimiter !== ',') {
    return line.split(delimiter).map((cell) => cell.trim());
  }
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

/**
 * Parses ChatGPT structured multi-line TXT blocks (e.g. "1. allocate /ˈæləkeɪt/ ..." or "word: ...").
 */
function parseStructuredTxtBlocks(text: string): RawImportTable {
  const blocks = text
    .replace(/\r\n/g, '\n')
    .split(/\n{2,}|^-{3,}$/m)
    .map((b) => b.trim())
    .filter(Boolean);

  const headers = ['word', 'ipa', 'pos', 'meaning', 'word_family', 'collocations', 'example_en', 'example_zh', 'category', 'difficulty'];
  const rows: Record<string, string>[] = [];

  for (const block of blocks) {
    const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
    if (lines.length === 0) continue;

    const record: Record<string, string> = {};
    for (const h of headers) record[h] = '';

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const kv = line.match(/^([^:：]+)[:：]\s*(.+)$/);
      if (kv) {
        const key = kv[1].trim().toLowerCase();
        const val = kv[2].trim();
        if (/^(word|單字|英文)$/.test(key)) record.word = val;
        else if (/^(ipa|音標|國際音標)$/.test(key)) record.ipa = val;
        else if (/^(pos|詞性)$/.test(key)) record.pos = val;
        else if (/^(meaning|中文|解釋|中文解釋)$/.test(key)) record.meaning = val;
        else if (/^(word_family|詞性變化|衍生字)$/.test(key)) record.word_family = val;
        else if (/^(collocations?|固定搭配|搭配詞)$/.test(key)) record.collocations = val;
        else if (/^(example(_en)?|例句|英文例句)$/.test(key)) record.example_en = val;
        else if (/^(example_zh|翻譯|中文翻譯|例句翻譯)$/.test(key)) record.example_zh = val;
        else if (/^(category|主題|分類)$/.test(key)) record.category = val;
        else if (/^(difficulty|難度)$/.test(key)) record.difficulty = val;
      } else if (i === 0 && !record.word) {
        // Handle first line like "1. allocate /ˈæləkeɪt/ (v.) 分配、配置"
        const cleaned = line.replace(/^\d+[.)]\s*/, '').replace(/\*\*/g, '');
        const ipaMatch = cleaned.match(/(\/[^/]+\/)/);
        if (ipaMatch) record.ipa = ipaMatch[1];
        const withoutIpa = cleaned.replace(/\/[^/]+\//, '').trim();
        const parts = withoutIpa.split(/\s+[-—–]\s+|\s+/);
        record.word = parts[0] ?? '';
        const rest = withoutIpa.slice(record.word.length).trim();
        const posMatch = rest.match(/^\(?([a-z]+\.)\)?\s*(.*)$/i);
        if (posMatch) {
          record.pos = posMatch[1];
          record.meaning = posMatch[2].replace(/^[-—–]\s*/, '').trim();
        } else if (rest) {
          record.meaning = rest.replace(/^[-—–]\s*/, '').trim();
        }
      }
    }

    if (record.word) {
      rows.push(record);
    }
  }

  return { headers, rows, detectedFormat: 'txt' };
}

/**
 * Parses UTF-8 TXT or CSV content into a normalized RawImportTable for column mapping & preview.
 */
export function parseTextOrCsv(content: string, format: 'txt' | 'csv'): RawImportTable {
  const cleaned = content.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').trim();
  if (!cleaned) {
    return { headers: [], rows: [], detectedFormat: format };
  }

  const lines = cleaned.split('\n').filter((l) => l.trim().length > 0);
  const firstLine = lines[0];

  // Detect delimiter for tabular TXT/CSV
  const tabCount = (firstLine.match(/\t/g) ?? []).length;
  const pipeCount = (firstLine.match(/\|/g) ?? []).length;
  const commaCount = (firstLine.match(/,/g) ?? []).length;

  let delimiter: string | null = null;
  if (format === 'csv') {
    delimiter = commaCount >= tabCount ? ',' : '\t';
  } else if (tabCount > 0) {
    delimiter = '\t';
  } else if (pipeCount > 0) {
    delimiter = '|';
  } else if (commaCount >= 2) {
    delimiter = ',';
  }

  if (!delimiter) {
    return parseStructuredTxtBlocks(cleaned);
  }

  const firstCells = splitDelimitedLine(firstLine, delimiter);
  const allAliasValues = Object.values(HEADER_ALIASES).flat();
  const looksLikeHeader = firstCells.some((c) => allAliasValues.includes(c.trim().toLowerCase()));

  const headers = looksLikeHeader
    ? firstCells.map((c, idx) => c.trim() || `col_${idx + 1}`)
    : firstCells.map((_, idx) => IMPORT_TARGET_FIELDS[idx] ?? `col_${idx + 1}`);

  const dataLines = looksLikeHeader ? lines.slice(1) : lines;
  const rows: Record<string, string>[] = [];

  for (const line of dataLines) {
    const cells = splitDelimitedLine(line, delimiter);
    if (cells.every((c) => !c)) continue;
    const obj: Record<string, string> = {};
    headers.forEach((h, i) => {
      obj[h] = cells[i] ?? '';
    });
    rows.push(obj);
  }

  return { headers, rows, detectedFormat: format };
}

/**
 * Parses JSON text (either array of vocab objects or { vocabulary: [...] }).
 */
export function parseJsonImport(content: string): RawImportTable {
  const parsed = JSON.parse(content.replace(/^\uFEFF/, ''));
  const list: Record<string, unknown>[] = Array.isArray(parsed)
    ? parsed
    : Array.isArray(parsed?.vocabulary)
      ? parsed.vocabulary
      : Array.isArray(parsed?.personalVocabulary)
        ? parsed.personalVocabulary
        : [];

  if (list.length === 0) {
    return { headers: [], rows: [], detectedFormat: 'json' };
  }

  const headerSet = new Set<string>();
  const rows = list.map((item) => {
    const row: Record<string, string> = {};
    for (const [k, v] of Object.entries(item)) {
      headerSet.add(k);
      if (Array.isArray(v)) {
        row[k] = v
          .map((el) => {
            if (typeof el === 'string') return el;
            if (el && typeof el === 'object') {
              const e = el as Record<string, string>;
              if (e.formWord) return `${e.formWord} (${e.pos || ''}) ${e.meaningZh || ''}`.trim();
              if (e.phraseEn) return `${e.phraseEn}：${e.meaningZh || ''}`.trim();
            }
            return JSON.stringify(el);
          })
          .join('; ');
      } else if (v === null || v === undefined) {
        row[k] = '';
      } else {
        row[k] = String(v);
      }
    }
    return row;
  });

  return { headers: Array.from(headerSet), rows, detectedFormat: 'json' };
}

/**
 * Parses an XLSX binary buffer using SheetJS (xlsx).
 */
export function parseXlsxBuffer(buffer: ArrayBuffer): RawImportTable {
  const workbook = XLSX.read(buffer, { type: 'array' });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    return { headers: [], rows: [], detectedFormat: 'xlsx' };
  }
  const sheet = workbook.Sheets[firstSheetName];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
  if (rawRows.length === 0) {
    return { headers: [], rows: [], detectedFormat: 'xlsx' };
  }
  const headers = Object.keys(rawRows[0]);
  const rows = rawRows.map((r) => {
    const obj: Record<string, string> = {};
    for (const h of headers) {
      obj[h] = String(r[h] ?? '').trim();
    }
    return obj;
  });

  return { headers, rows, detectedFormat: 'xlsx' };
}

function parseWordFamilyRaw(raw: string): WordForm[] {
  if (!raw.trim()) return [];
  return raw
    .split(/[;；\n]/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((part) => {
      const m = part.match(/^([a-zA-Z-\s]+)\s*\(([^)]+)\)\s*(.*)$/);
      if (m) {
        return { formWord: m[1].trim(), pos: m[2].trim(), meaningZh: m[3].trim() };
      }
      return { formWord: part, pos: '', meaningZh: '' };
    });
}

function parseCollocationsRaw(raw: string): WordCollocation[] {
  if (!raw.trim()) return [];
  return raw
    .split(/[;；\n]/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((part) => {
      const split = part.split(/[:：—–-]\s*/);
      return {
        phraseEn: (split[0] ?? part).trim(),
        meaningZh: (split.slice(1).join(' ') ?? '').trim(),
      };
    });
}

function resolveCategory(raw: string): VocabCategory {
  const trimmed = raw.trim();
  const exact = VOCAB_CATEGORIES.find((c) => c === trimmed);
  if (exact) return exact;
  if (/人資|hr|human/i.test(trimmed)) return '人力資源';
  if (/財務|會計|finance|account/i.test(trimmed)) return '財務與會計';
  if (/採購|物流|supply|logist|procure/i.test(trimmed)) return '採購與物流';
  if (/製造|品質|qa|quality|manufactur/i.test(trimmed)) return '製造與品質管理';
  if (/科技|工程|tech|engineer|hardware|r&d/i.test(trimmed)) return '科技與工程';
  if (/客服|客戶|customer|service/i.test(trimmed)) return '客戶服務';
  if (/行銷|業務|market|sales/i.test(trimmed)) return '行銷與業務';
  if (/旅遊|交通|travel|transport/i.test(trimmed)) return '旅遊與交通';
  if (/合約|行政|legal|contract|admin/i.test(trimmed)) return '合約及行政管理';
  return '商務與辦公室';
}

function resolveTier(raw: string, difficulty: number, word: string): VocabTier {
  const t = raw.trim().toLowerCase();
  if (t === 'core' || t === 'business_mid' || t === 'upper_mid' || t === 'collocation') {
    return t;
  }
  if (word.includes(' ')) return 'collocation';
  if (difficulty >= 800) return 'upper_mid';
  if (difficulty >= 700) return 'business_mid';
  return 'core';
}

/**
 * Validates mapped rows and checks duplicates against existing vocabulary bank.
 */
export function buildMappedPreview(
  rawTable: RawImportTable,
  mapping: ColumnMapping,
  existingVocab: VocabularyItem[],
): ImportMappedRow[] {
  const existingByNorm = new Map(existingVocab.map((v) => [v.normalizedWord, v]));
  const seenInBatch = new Set<string>();

  return rawTable.rows.map((row, idx) => {
    const get = (field: ImportTargetField) => (mapping[field] ? (row[mapping[field]] ?? '').trim() : '');

    const word = get('word');
    const meaningZh = get('meaning');
    const ipa = get('ipa');
    const pos = get('pos') || 'n.';
    const wordFamilyRaw = get('word_family');
    const collocationsRaw = get('collocations');
    const exampleEn = get('example_en');
    const exampleZh = get('example_zh');
    const category = resolveCategory(get('category'));
    const parsedDiff = parseInt(get('difficulty'), 10);
    const difficultyLevel = Number.isFinite(parsedDiff) ? Math.max(500, Math.min(950, parsedDiff)) : 700;
    const tier = resolveTier(get('tier'), difficultyLevel, word);

    const errors: string[] = [];
    if (!word) errors.push('缺少英文單字 (word)');
    if (!meaningZh) errors.push('缺少中文解釋 (meaning)');

    const norm = normalizeWord(word);
    const existing = norm ? existingByNorm.get(norm) : undefined;
    const duplicatedInFile = Boolean(norm && seenInBatch.has(norm));
    if (norm) seenInBatch.add(norm);
    if (duplicatedInFile) errors.push('匯入檔案內有重複單字');

    return {
      word,
      ipa,
      pos,
      meaningZh,
      wordFamilyRaw,
      collocationsRaw,
      exampleEn,
      exampleZh,
      category,
      difficultyLevel,
      tier,
      synonymsRaw: get('synonyms'),
      confusableRaw: get('confusable_words'),
      usageNote: get('usage_note'),
      sourceRowIndex: idx + 1,
      errors,
      isDuplicate: Boolean(existing) || duplicatedInFile,
      existingVocabId: existing?.id,
    };
  });
}

export interface ImportExecutionResult {
  addedCount: number;
  updatedCount: number;
  skippedCount: number;
  errorCount: number;
}

/**
 * Commits validated import rows into IndexedDB while strictly preserving all existing
 * SRS progress records (user_vocabulary_progress is never wiped).
 */
export async function executeVocabularyImport(
  mappedRows: ImportMappedRow[],
  userId: string,
  duplicatePolicy: 'skip' | 'update',
): Promise<ImportExecutionResult> {
  const result: ImportExecutionResult = {
    addedCount: 0,
    updatedCount: 0,
    skippedCount: 0,
    errorCount: 0,
  };

  const nowIso = new Date().toISOString();

  for (const row of mappedRows) {
    if (row.errors.length > 0) {
      result.errorCount += 1;
      continue;
    }

    const norm = normalizeWord(row.word);

    if (row.isDuplicate && row.existingVocabId) {
      if (duplicatePolicy === 'skip') {
        result.skippedCount += 1;
        continue;
      }

      const existing = await db.vocabulary.get(row.existingVocabId);
      if (existing) {
        const updated: VocabularyItem = {
          ...existing,
          ipa: row.ipa || existing.ipa,
          pos: row.pos || existing.pos,
          meaningZh: row.meaningZh || existing.meaningZh,
          wordFamily: row.wordFamilyRaw ? parseWordFamilyRaw(row.wordFamilyRaw) : existing.wordFamily,
          collocations: row.collocationsRaw ? parseCollocationsRaw(row.collocationsRaw) : existing.collocations,
          exampleEn: row.exampleEn || existing.exampleEn,
          exampleZh: row.exampleZh || existing.exampleZh,
          category: row.category || existing.category,
          difficultyLevel: row.difficultyLevel || existing.difficultyLevel,
          synonyms: row.synonymsRaw
            ? row.synonymsRaw.split(/[,;、]/).map((s) => s.trim()).filter(Boolean)
            : existing.synonyms,
          confusableWords: row.confusableRaw
            ? row.confusableRaw.split(/[,;、]/).map((s) => s.trim()).filter(Boolean)
            : existing.confusableWords,
          usageNote: row.usageNote || existing.usageNote,
          updatedAt: nowIso,
        };
        await db.vocabulary.put(updated);
        if (!updated.isShared) {
          await enqueueSyncItem({ entityType: 'vocabulary', entityId: updated.id, operation: 'upsert', payload: updated });
        }
        result.updatedCount += 1;
        continue;
      }
    }

    const newItem: VocabularyItem = {
      id: crypto.randomUUID(),
      ownerId: userId,
      isShared: false,
      word: row.word,
      normalizedWord: norm,
      ipa: row.ipa,
      pos: row.pos,
      meaningZh: row.meaningZh,
      wordFamily: parseWordFamilyRaw(row.wordFamilyRaw),
      collocations: parseCollocationsRaw(row.collocationsRaw),
      exampleEn: row.exampleEn,
      exampleZh: row.exampleZh,
      synonyms: row.synonymsRaw ? row.synonymsRaw.split(/[,;、]/).map((s) => s.trim()).filter(Boolean) : [],
      confusableWords: row.confusableRaw
        ? row.confusableRaw.split(/[,;、]/).map((s) => s.trim()).filter(Boolean)
        : [],
      usageNote: row.usageNote ?? '',
      category: row.category,
      tier: row.tier,
      difficultyLevel: row.difficultyLevel,
      source: 'imported',
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    await db.vocabulary.put(newItem);
    await enqueueSyncItem({ entityType: 'vocabulary', entityId: newItem.id, operation: 'upsert', payload: newItem });
    result.addedCount += 1;
  }

  return result;
}

/**
 * Exports vocabulary to JSON, CSV, TXT (tab-delimited UTF-8), or XLSX.
 */
export function buildVocabularyExportBlob(items: VocabularyItem[], format: 'json' | 'csv' | 'txt' | 'xlsx'): Blob {
  const flatRows = items.map((v) => ({
    word: v.word,
    ipa: v.ipa,
    pos: v.pos,
    meaning: v.meaningZh,
    word_family: v.wordFamily.map((f) => `${f.formWord} (${f.pos}) ${f.meaningZh}`.trim()).join('; '),
    collocations: v.collocations.map((c) => `${c.phraseEn}：${c.meaningZh}`).join('; '),
    example_en: v.exampleEn,
    example_zh: v.exampleZh,
    category: v.category,
    difficulty: v.difficultyLevel,
    tier: v.tier,
    synonyms: v.synonyms.join(', '),
    confusable_words: v.confusableWords.join(', '),
    usage_note: v.usageNote,
  }));

  if (format === 'json') {
    return new Blob([JSON.stringify(items, null, 2)], { type: 'application/json;charset=utf-8' });
  }

  if (format === 'xlsx') {
    const ws = XLSX.utils.json_to_sheet(flatRows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'TOEIC Vocabulary');
    const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    return new Blob([out], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
  }

  const headers = Object.keys(flatRows[0] ?? { word: '', meaning: '' });
  const delimiter = format === 'txt' ? '\t' : ',';
  const escapeCell = (val: unknown) => {
    const s = String(val ?? '');
    if (delimiter === ',' && (s.includes(',') || s.includes('"') || s.includes('\n'))) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s.replace(/\r?\n/g, ' ');
  };

  const lines = [
    headers.join(delimiter),
    ...flatRows.map((row) => headers.map((h) => escapeCell(row[h as keyof typeof row])).join(delimiter)),
  ];
  // Include UTF-8 BOM for clean Excel compatibility
  return new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/plain;charset=utf-8' });
}

/**
 * Full backup export (profile, settings, personal vocabulary, SRS progress, daily assignments, logs).
 */
export async function exportFullBackup(userId: string): Promise<BackupPayload> {
  const [
    profile,
    settings,
    personalVocabulary,
    progress,
    dailyAssignments,
    reviewLogs,
    mistakes,
    studyMaterials,
    grammarAttempts,
    grammarTopicSrs,
    grammarMistakes,
  ] = await Promise.all([
    db.profile.get(userId),
    db.settings.get(userId),
    db.vocabulary.filter((v) => !v.isShared).toArray(),
    db.progress.where('userId').equals(userId).toArray(),
    db.dailyAssignments.where('userId').equals(userId).toArray(),
    db.reviewLogs.where('userId').equals(userId).toArray(),
    db.mistakes.where('userId').equals(userId).toArray(),
    db.studyMaterials.where('userId').equals(userId).toArray(),
    db.grammarAttempts.where('userId').equals(userId).toArray(),
    db.grammarTopicSrs.where('userId').equals(userId).toArray(),
    db.grammarMistakes.where('userId').equals(userId).toArray(),
  ]);

  return {
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    profile: profile ?? null,
    settings: settings ?? null,
    personalVocabulary,
    progress,
    dailyAssignments,
    reviewLogs,
    mistakes,
    studyMaterials,
    grammarAttempts,
    grammarTopicSrs,
    grammarMistakes,
  };
}

/**
 * Restores a full JSON backup non-destructively into IndexedDB.
 */
export async function restoreFullBackup(payload: BackupPayload, userId: string): Promise<{ restoredProgress: number; restoredVocab: number }> {
  if (!payload || payload.schemaVersion !== 1) {
    throw new Error('備份檔案格式不符或版本不支援。');
  }

  let restoredVocab = 0;
  let restoredProgress = 0;

  await db.transaction(
    'rw',
    [
      db.profile,
      db.settings,
      db.vocabulary,
      db.progress,
      db.dailyAssignments,
      db.reviewLogs,
      db.mistakes,
      db.studyMaterials,
      db.grammarAttempts,
      db.grammarTopicSrs,
      db.grammarMistakes,
    ],
    async () => {
      if (payload.profile) {
        await db.profile.put({ ...payload.profile, id: userId });
      }
      if (payload.settings) {
        await db.settings.put({ ...payload.settings, userId });
      }
      if (Array.isArray(payload.personalVocabulary) && payload.personalVocabulary.length > 0) {
        await db.vocabulary.bulkPut(payload.personalVocabulary.map((v) => ({ ...v, ownerId: userId, isShared: false })));
        restoredVocab = payload.personalVocabulary.length;
      }
      if (Array.isArray(payload.progress) && payload.progress.length > 0) {
        await db.progress.bulkPut(
          payload.progress.map((p) => ({
            ...p,
            id: `${userId}:${p.vocabularyId}`,
            userId,
          })),
        );
        restoredProgress = payload.progress.length;
      }
      if (Array.isArray(payload.dailyAssignments) && payload.dailyAssignments.length > 0) {
        await db.dailyAssignments.bulkPut(
          payload.dailyAssignments.map((a) => ({
            ...a,
            id: `${userId}:${a.assignmentDate}`,
            userId,
          })),
        );
      }
      if (Array.isArray(payload.reviewLogs) && payload.reviewLogs.length > 0) {
        await db.reviewLogs.bulkPut(payload.reviewLogs.map((l) => ({ ...l, userId })));
      }
      if (Array.isArray(payload.mistakes) && payload.mistakes.length > 0) {
        await db.mistakes.bulkPut(payload.mistakes.map((m) => ({ ...m, userId })));
      }
      if (Array.isArray(payload.studyMaterials) && payload.studyMaterials.length > 0) {
        await db.studyMaterials.bulkPut(payload.studyMaterials.map((sm) => ({ ...sm, userId })));
      }
      if (Array.isArray(payload.grammarAttempts) && payload.grammarAttempts.length > 0) {
        await db.grammarAttempts.bulkPut(payload.grammarAttempts.map((a) => ({ ...a, userId })));
      }
      if (Array.isArray(payload.grammarTopicSrs) && payload.grammarTopicSrs.length > 0) {
        await db.grammarTopicSrs.bulkPut(
          payload.grammarTopicSrs.map((s) => ({ ...s, id: `${userId}:${s.topicId}`, userId })),
        );
      }
      if (Array.isArray(payload.grammarMistakes) && payload.grammarMistakes.length > 0) {
        await db.grammarMistakes.bulkPut(
          payload.grammarMistakes.map((gm) => ({ ...gm, id: `${userId}:${gm.questionId}`, userId })),
        );
      }
    },
  );

  return { restoredProgress, restoredVocab };
}
