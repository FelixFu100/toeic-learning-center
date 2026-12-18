import { beforeEach, describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import { db, initializeLocalDatabase, progressPrimaryKey } from '../db/indexedDb';
import {
  autoSuggestMapping,
  buildMappedPreview,
  executeVocabularyImport,
  parseJsonImport,
  parseTextOrCsv,
  parseXlsxBuffer,
} from '../services/importExportService';
import { applyFsrsRating, createInitialProgress } from '../services/fsrsEngine';

describe('Batch Vocabulary Import (TXT / CSV / XLSX / JSON) & Progress Preservation', () => {
  beforeEach(async () => {
    await db.delete();
    await db.open();
    await initializeLocalDatabase('import-user');
  });

  it('parses ChatGPT multi-line TXT blocks cleanly', () => {
    const chatgptTxt = `1. impedance /ɪmˈpiːdns/ (n.) 阻抗
word_family: impede (v.) 阻礙
collocations: impedance matching：阻抗匹配
example_en: High-speed PCB traces require strict impedance control.
example_zh: 高速電路板走線需要嚴格的阻抗控制。
category: 科技與工程
difficulty: 800

2. schematic /skɪˈmætɪk/ (n.) 電路原理圖
example_en: Please review the updated schematic before layout.
example_zh: 請在佈局前審查更新後的電路原理圖。
category: 科技與工程
difficulty: 760`;

    const raw = parseTextOrCsv(chatgptTxt, 'txt');
    expect(raw.rows).toHaveLength(2);
    expect(raw.rows[0].word).toBe('impedance');
    expect(raw.rows[0].ipa).toBe('/ɪmˈpiːdns/');
    expect(raw.rows[1].word).toBe('schematic');
  });

  it('parses CSV, JSON, and XLSX buffers accurately and preserves existing SRS progress on duplicate update', async () => {
    const existingVocab = await db.vocabulary.toArray();
    const reimburse = existingVocab.find((v) => v.normalizedWord === 'reimburse')!;
    expect(reimburse).toBeTruthy();

    // Create real FSRS learning progress for "reimburse"
    const p0 = createInitialProgress('import-user', reimburse.id, new Date('2026-12-17T08:00:00Z'));
    const rated = applyFsrsRating(p0, 3, new Date('2026-12-17T08:05:00Z'));
    await db.progress.put(rated.nextProgress);

    // 1. Test CSV import containing 1 duplicate ("reimburse") + 1 brand-new word + 1 invalid row
    const csv = [
      'word,ipa,pos,meaning,category,difficulty',
      'reimburse,/ˌriːɪmˈbɜːrs/,v.,報銷與墊付款償還,財務與會計,650',
      'oscilloscope,/əˈsɪləskoʊp/,n.,示波器,科技與工程,740',
      ',/bad/,n.,缺少英文單字,商務與辦公室,600',
    ].join('\n');

    const rawCsv = parseTextOrCsv(csv, 'csv');
    const mapping = autoSuggestMapping(rawCsv.headers);
    const preview = buildMappedPreview(rawCsv, mapping, existingVocab);

    expect(preview[0].isDuplicate).toBe(true);
    expect(preview[1].isDuplicate).toBe(false);
    expect(preview[2].errors.length).toBeGreaterThan(0);

    const res = await executeVocabularyImport(preview, 'import-user', 'update');
    expect(res).toEqual({ addedCount: 1, updatedCount: 1, skippedCount: 0, errorCount: 1 });

    // Verify existing FSRS progress for "reimburse" is 100% intact!
    const preservedProgress = await db.progress.get(progressPrimaryKey('import-user', reimburse.id));
    expect(preservedProgress?.reps).toBe(1);
    expect(preservedProgress?.stability).toBe(rated.nextProgress.stability);

    // 2. Test XLSX binary parsing
    const ws = XLSX.utils.json_to_sheet([
      { word: 'thermocouple', ipa: '/ˈθɜːrmoʊkʌpl/', pos: 'n.', meaning: '熱電偶溫度感測器', category: '科技與工程', difficulty: 780 },
    ]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
    const xlsxBuf = XLSX.write(wb, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer;
    const rawXlsx = parseXlsxBuffer(xlsxBuf);
    expect(rawXlsx.rows).toHaveLength(1);
    expect(rawXlsx.rows[0].word).toBe('thermocouple');

    // 3. Test JSON parsing
    const jsonText = JSON.stringify([
      { word: 'inductor', ipa: '/ɪnˈdʌktər/', pos: 'n.', meaning: '電感器', category: '科技與工程', difficulty: 750 },
    ]);
    const rawJson = parseJsonImport(jsonText);
    expect(rawJson.rows).toHaveLength(1);
    expect(rawJson.rows[0].word).toBe('inductor');
  });
});
