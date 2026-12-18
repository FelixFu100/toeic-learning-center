import { beforeEach, describe, expect, it } from 'vitest';
import { db, initializeLocalDatabase } from '../db/indexedDb';
import { enrichEnglishWord } from '../services/wordEnrichService';
import { exportFullBackup, restoreFullBackup } from '../services/importExportService';

describe('Word Auto-Enrich & Studio Classroom Materials', () => {
  beforeEach(async () => {
    await db.delete();
    await db.open();
    await initializeLocalDatabase('enrich-user');
  });

  it('instantly enriches an existing curated TOEIC word with full IPA, POS, collocations, and example', async () => {
    const vocab = await db.vocabulary.toArray();
    const draft = await enrichEnglishWord('reimburse', undefined, vocab);
    expect(draft.word).toBe('reimburse');
    expect(draft.ipa).toBe('/ˌriːɪmˈbɜːrs/');
    expect(draft.pos).toBe('v.');
    expect(draft.collocations.length).toBeGreaterThanOrEqual(2);
    expect(draft.exampleEn).toContain('reimburse');
    expect(draft.alreadyExists).toBe(true);
  });

  it('seeds sample Studio Classroom material and preserves uploaded materials across backup/restore', async () => {
    const seeded = await db.studyMaterials.where('userId').equals('enrich-user').toArray();
    expect(seeded.length).toBe(1);
    expect(seeded[0].source).toBe('空中英語教室');
    expect(seeded[0].keyVocabulary.length).toBeGreaterThanOrEqual(2);
    expect(seeded[0].applications.length).toBeGreaterThanOrEqual(2);

    const backup = await exportFullBackup('enrich-user');
    expect(backup.studyMaterials?.length).toBe(1);

    await db.studyMaterials.clear();
    expect(await db.studyMaterials.count()).toBe(0);

    await restoreFullBackup(backup, 'enrich-user');
    expect(await db.studyMaterials.count()).toBe(1);
  });
});
