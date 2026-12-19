import Dexie, { Table } from 'dexie';
import {
  DailyAssignment,
  GrammarAttempt,
  GrammarMistakeEntry,
  GrammarTopicSrs,
  LearningSession,
  MistakeRecord,
  PracticeQuestion,
  ReviewLog,
  StudyMaterial,
  SyncQueueItem,
  UserProfile,
  UserSettings,
  UserVocabularyProgress,
  VocabularyItem,
} from '../types/models';
import { SEED_VOCABULARY } from '../data/seedVocabulary';
import { SEED_PRACTICE_QUESTIONS } from '../data/seedQuestions';

export const DEFAULT_LOCAL_USER_ID = 'local-default-user';

export function createDefaultProfile(userId: string = DEFAULT_LOCAL_USER_ID, email: string | null = null): UserProfile {
  return {
    id: userId,
    email,
    displayName: email ? email.split('@')[0] : 'TOEIC 學習者',
    currentLevelEstimate: 600,
    targetScore: 800,
    examDate: '2027-02-21',
    profession: '硬體研發工程師',
    updatedAt: new Date().toISOString(),
  };
}

export function createDefaultSettings(userId: string = DEFAULT_LOCAL_USER_ID): UserSettings {
  return {
    userId,
    dailyNewWordsTarget: 20,
    theme: 'dark',
    showIpa: true,
    speechAccent: 'en-US',
    speechRate: 0.85,
    speechVoiceUri: '',
    autoPlayAudio: false,
    timezone: 'Asia/Taipei',
    morningNotifyEnabled: true,
    morningNotifyTime: '08:00',
    eveningNotifyEnabled: true,
    eveningNotifyTime: '20:30',
    fallbackTtsEndpoint: import.meta.env.VITE_FALLBACK_TTS_ENDPOINT ?? '',
    updatedAt: new Date().toISOString(),
  };
}

export class ToeicLearningDB extends Dexie {
  vocabulary!: Table<VocabularyItem, string>;
  progress!: Table<UserVocabularyProgress, string>;
  dailyAssignments!: Table<DailyAssignment, string>;
  reviewLogs!: Table<ReviewLog, string>;
  learningSessions!: Table<LearningSession, string>;
  settings!: Table<UserSettings, string>;
  profile!: Table<UserProfile, string>;
  questions!: Table<PracticeQuestion, string>;
  mistakes!: Table<MistakeRecord, string>;
  studyMaterials!: Table<StudyMaterial, string>;
  grammarAttempts!: Table<GrammarAttempt, string>;
  grammarTopicSrs!: Table<GrammarTopicSrs, string>;
  grammarMistakes!: Table<GrammarMistakeEntry, string>;
  syncQueue!: Table<SyncQueueItem, number>;

  constructor(name: string = 'ToeicLearningCenterDB') {
    super(name);
    this.version(1).stores({
      vocabulary: 'id, normalizedWord, category, tier, difficultyLevel, isShared, ownerId, source',
      progress: 'id, userId, vocabularyId, [userId+vocabularyId], dueAt, masteryLevel, isFavorite, isWeak',
      dailyAssignments: 'id, userId, assignmentDate, [userId+assignmentDate]',
      reviewLogs: 'id, clientEventId, userId, vocabularyId, taipeiDate, reviewedAt',
      learningSessions: 'id, userId, sessionDate, mode, isCompleted',
      settings: 'userId',
      profile: 'id',
      questions: 'id, questionType, grammarPoint, vocabularyId',
      mistakes: 'id, userId, questionId, grammarPoint, resolved',
      syncQueue: '++id, entityType, entityId, createdAt',
    });
    this.version(2).stores({
      studyMaterials: 'id, userId, source, lessonDate, topicTag, updatedAt',
    });
    this.version(3).stores({
      grammarAttempts: 'id, userId, questionId, topicId, taipeiDate, attemptedAt',
      grammarTopicSrs: 'id, userId, topicId, nextReviewAt',
      grammarMistakes: 'id, userId, questionId, topicId, resolved, isFavorite, nextReviewAt',
    });
  }
}

export const db = new ToeicLearningDB();

/**
 * Safely seeds curated vocabulary & preview questions without ever overwriting
 * existing user progress, personal words, or modified records during app updates.
 */
export async function initializeLocalDatabase(userId: string = DEFAULT_LOCAL_USER_ID, email: string | null = null): Promise<void> {
  await db.transaction('rw', [db.vocabulary, db.questions, db.profile, db.settings], async () => {
    const existingIds = new Set(await db.vocabulary.toCollection().primaryKeys());
    const missingSeedWords = SEED_VOCABULARY.filter((item) => !existingIds.has(item.id));
    if (missingSeedWords.length > 0) {
      await db.vocabulary.bulkPut(missingSeedWords);
    }

    const existingQIds = new Set(await db.questions.toCollection().primaryKeys());
    const missingQuestions = SEED_PRACTICE_QUESTIONS.filter((q) => !existingQIds.has(q.id));
    if (missingQuestions.length > 0) {
      await db.questions.bulkPut(missingQuestions);
    }

    const existingProfile = await db.profile.get(userId);
    if (!existingProfile) {
      await db.profile.put(createDefaultProfile(userId, email));
    }

    const existingSettings = await db.settings.get(userId);
    if (!existingSettings) {
      await db.settings.put(createDefaultSettings(userId));
    }
  });

  // Seed 1 example Studio Classroom material if user has zero materials yet
  const materialCount = await db.studyMaterials.where('userId').equals(userId).count();
  if (materialCount === 0) {
    const nowIso = new Date().toISOString();
    await db.studyMaterials.put({
      id: `sample-sc-${userId}`,
      userId,
      title: '範例單元 · Edge AI & Smart Devices（可自行上傳空中英語教室截圖取代）',
      source: '空中英語教室',
      lessonDate: '2026-12-18',
      topicTag: '科技與工程',
      images: [],
      articleEn:
        'As edge computing matures, modern hardware devices can process sensor data locally rather than relying solely on cloud servers. This shift lowers latency, protects user privacy, and reduces bandwidth costs across industrial applications.',
      articleZh:
        '隨著邊緣運算日趨成熟，現代硬體裝置能在本地端直接處理感測器資料，而不必完全仰賴雲端伺服器。這項轉變能降低延遲、保護使用者隱私，並減少工業應用中的頻寬成本。',
      keyVocabulary: [
        {
          word: 'latency',
          ipa: '/ˈleɪtənsi/',
          pos: 'n.',
          meaningZh: '延遲時間、潛伏期',
          exampleEn: 'Edge processing dramatically lowers response latency for industrial robots.',
          exampleZh: '邊緣運算大幅降低了工業機器人的回應延遲。',
        },
        {
          word: 'bandwidth',
          ipa: '/ˈbændwɪdθ/',
          pos: 'n.',
          meaningZh: '頻寬、資料傳輸容量',
          exampleEn: 'Compressing telemetry locally saves significant network bandwidth.',
          exampleZh: '在本地端壓縮遙測資料可節省可觀的網路頻寬。',
        },
      ],
      keyPatterns: [
        {
          pattern: 'rather than + V-ing / N',
          explanationZh: '「而不是…」，用於對比兩種技術方案或商務選擇，TOEIC Part 5/7 極常出現。',
          exampleEn: 'We chose an aluminum enclosure rather than plastic to improve heat dissipation.',
          exampleZh: '我們選用鋁合金外殼而非塑膠，以提升散熱表現。',
        },
      ],
      applications: [
        '硬體研發簡報：說明 Edge AI / 本地端推論優勢時，可直接套用 lowers latency, protects privacy, and reduces bandwidth costs。',
        'TOEIC Part 7 科技文章：看到 shift / transition / mature 等詞常考「技術演進帶來的好處」。',
        '日常英文 Email：用 rather than 清楚對比替代方案與建議作法。',
      ],
      notes: '這是一則預設範例，點擊上方「上傳新教材截圖」即可建立您自己的空中英語教室單元紀錄！',
      createdAt: nowIso,
      updatedAt: nowIso,
    });
  }
}

export function progressPrimaryKey(userId: string, vocabularyId: string): string {
  return `${userId}:${vocabularyId}`;
}

export function assignmentPrimaryKey(userId: string, assignmentDate: string): string {
  return `${userId}:${assignmentDate}`;
}
