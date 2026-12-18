import Dexie, { Table } from 'dexie';
import {
  DailyAssignment,
  LearningSession,
  MistakeRecord,
  PracticeQuestion,
  ReviewLog,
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
}

export function progressPrimaryKey(userId: string, vocabularyId: string): string {
  return `${userId}:${vocabularyId}`;
}

export function assignmentPrimaryKey(userId: string, assignmentDate: string): string {
  return `${userId}:${assignmentDate}`;
}
