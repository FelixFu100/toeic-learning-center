import { VocabularyItem } from '../types/models';
import { normalizeWord } from '../utils/date';
import { SEED_VOCAB_PART_1 } from './seedVocabCore';
import { SEED_VOCAB_PART_2 } from './seedVocabAdvanced';

const SEED_TIMESTAMP = '2026-01-01T00:00:00.000Z';

export const SEED_VOCABULARY: VocabularyItem[] = [...SEED_VOCAB_PART_1, ...SEED_VOCAB_PART_2].map(
  (entry) => ({
    ...entry,
    ownerId: null,
    isShared: true,
    normalizedWord: normalizeWord(entry.word),
    source: 'curated',
    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  }),
);
