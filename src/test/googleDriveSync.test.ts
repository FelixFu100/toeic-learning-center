import { describe, expect, it } from 'vitest';
import { mergeBackupPayloads } from '../services/googleDriveSyncService';
import { BackupPayload } from '../types/models';

describe('Google Drive Bidirectional Merge', () => {
  it('merges progress by newer timestamp, unions daily completed words, and deduplicates review logs', () => {
    const local: BackupPayload = {
      schemaVersion: 1,
      exportedAt: '2026-12-18T10:00:00.000Z',
      profile: {
        id: 'u1',
        email: null,
        displayName: 'Local',
        currentLevelEstimate: 600,
        targetScore: 800,
        examDate: '2027-02-21',
        profession: 'Engineer',
        updatedAt: '2026-12-18T09:00:00.000Z',
      },
      settings: null,
      personalVocabulary: [],
      progress: [
        {
          id: 'u1:seed-001',
          userId: 'u1',
          vocabularyId: 'seed-001',
          state: 2,
          stability: 5,
          difficulty: 5,
          elapsedDays: 1,
          scheduledDays: 4,
          reps: 2,
          lapses: 0,
          dueAt: '2026-12-22T00:00:00.000Z',
          lastReviewAt: '2026-12-18T10:00:00.000Z',
          firstLearnedAt: '2026-12-17T08:00:00.000Z',
          consecutiveLapses: 0,
          masteryLevel: 'familiar',
          isFavorite: true,
          isWeak: false,
          priorityBoost: 0,
          ratingHistory: [],
          updatedAt: '2026-12-18T10:00:00.000Z',
        },
      ],
      dailyAssignments: [
        {
          id: 'u1:2026-12-18',
          userId: 'u1',
          assignmentDate: '2026-12-18',
          vocabularyIds: ['seed-001', 'seed-002', 'seed-003'],
          completedVocabularyIds: ['seed-001'],
          targetCount: 20,
          createdAt: '2026-12-18T00:00:00.000Z',
          updatedAt: '2026-12-18T10:00:00.000Z',
        },
      ],
      reviewLogs: [
        {
          id: 'l1',
          clientEventId: 'evt-1',
          userId: 'u1',
          vocabularyId: 'seed-001',
          rating: 3,
          stateBefore: 0,
          stabilityAfter: 5,
          difficultyAfter: 5,
          scheduledDays: 4,
          durationMs: 3000,
          mode: 'daily',
          reviewedAt: '2026-12-18T10:00:00.000Z',
          taipeiDate: '2026-12-18',
        },
      ],
      mistakes: [],
    };

    const remote: BackupPayload = {
      schemaVersion: 1,
      exportedAt: '2026-12-18T11:00:00.000Z',
      profile: {
        id: 'u1',
        email: 'yusiangfu@gmail.com',
        displayName: 'iPhone',
        currentLevelEstimate: 620,
        targetScore: 850,
        examDate: '2027-02-21',
        profession: 'Engineer',
        updatedAt: '2026-12-18T11:00:00.000Z',
      },
      settings: null,
      personalVocabulary: [],
      progress: [
        {
          id: 'u1:seed-002',
          userId: 'u1',
          vocabularyId: 'seed-002',
          state: 1,
          stability: 1,
          difficulty: 6,
          elapsedDays: 0,
          scheduledDays: 1,
          reps: 1,
          lapses: 0,
          dueAt: '2026-12-19T00:00:00.000Z',
          lastReviewAt: '2026-12-18T11:00:00.000Z',
          firstLearnedAt: '2026-12-18T11:00:00.000Z',
          consecutiveLapses: 0,
          masteryLevel: 'learning',
          isFavorite: false,
          isWeak: false,
          priorityBoost: 0,
          ratingHistory: [],
          updatedAt: '2026-12-18T11:00:00.000Z',
        },
      ],
      dailyAssignments: [
        {
          id: 'u1:2026-12-18',
          userId: 'u1',
          assignmentDate: '2026-12-18',
          vocabularyIds: ['seed-001', 'seed-002', 'seed-003'],
          completedVocabularyIds: ['seed-002'],
          targetCount: 20,
          createdAt: '2026-12-18T00:05:00.000Z',
          updatedAt: '2026-12-18T11:00:00.000Z',
        },
      ],
      reviewLogs: [
        {
          id: 'l1-dup',
          clientEventId: 'evt-1',
          userId: 'u1',
          vocabularyId: 'seed-001',
          rating: 3,
          stateBefore: 0,
          stabilityAfter: 5,
          difficultyAfter: 5,
          scheduledDays: 4,
          durationMs: 3000,
          mode: 'daily',
          reviewedAt: '2026-12-18T10:00:00.000Z',
          taipeiDate: '2026-12-18',
        },
        {
          id: 'l2',
          clientEventId: 'evt-2',
          userId: 'u1',
          vocabularyId: 'seed-002',
          rating: 4,
          stateBefore: 0,
          stabilityAfter: 6,
          difficultyAfter: 4,
          scheduledDays: 6,
          durationMs: 2500,
          mode: 'daily',
          reviewedAt: '2026-12-18T11:00:00.000Z',
          taipeiDate: '2026-12-18',
        },
      ],
      mistakes: [],
    };

    const merged = mergeBackupPayloads(local, remote, 'u1');
    expect(merged.profile?.targetScore).toBe(850);
    expect(merged.progress).toHaveLength(2);
    expect(merged.dailyAssignments[0].completedVocabularyIds.sort()).toEqual(['seed-001', 'seed-002']);
    expect(merged.reviewLogs).toHaveLength(2);
  });
});
