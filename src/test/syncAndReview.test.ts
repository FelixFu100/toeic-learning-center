import { beforeEach, describe, expect, it } from 'vitest';
import { db, initializeLocalDatabase, progressPrimaryKey } from '../db/indexedDb';
import { applyFsrsRating, createInitialProgress } from '../services/fsrsEngine';
import { ensureDailyAssignment } from '../services/dailyScheduler';
import { enqueueSyncItem, migrateLocalDataToUser } from '../services/syncService';
import { getTaipeiDateString } from '../utils/date';

describe('Offline Review Transaction & Sync Queue Integration', () => {
  beforeEach(async () => {
    await db.delete();
    await db.open();
    await initializeLocalDatabase('local-default-user');
  });

  it('commits review rating, updates daily assignment, and queues sync items atomically', async () => {
    const userId = 'local-default-user';
    const assignment = await ensureDailyAssignment(userId, 20, 600, '2026-12-18');
    const firstVocabId = assignment.vocabularyIds[0];

    const now = new Date('2026-12-18T09:00:00+08:00');
    const base = createInitialProgress(userId, firstVocabId, now);
    const { nextProgress, scheduledDays, stateBefore } = applyFsrsRating(base, 3, now);

    await db.transaction('rw', [db.progress, db.reviewLogs, db.dailyAssignments, db.syncQueue], async () => {
      await db.progress.put(nextProgress);
      await db.reviewLogs.put({
        id: 'log-1',
        clientEventId: 'evt-1',
        userId,
        vocabularyId: firstVocabId,
        rating: 3,
        stateBefore,
        stabilityAfter: nextProgress.stability,
        difficultyAfter: nextProgress.difficulty,
        scheduledDays,
        durationMs: 3200,
        mode: 'daily',
        reviewedAt: now.toISOString(),
        taipeiDate: getTaipeiDateString(now),
      });
      await db.dailyAssignments.put({
        ...assignment,
        completedVocabularyIds: [firstVocabId],
        updatedAt: now.toISOString(),
      });
      await enqueueSyncItem({
        entityType: 'daily_assignment',
        entityId: assignment.id,
        operation: 'upsert',
        payload: assignment,
      });
    });

    const savedProgress = await db.progress.get(progressPrimaryKey(userId, firstVocabId));
    expect(savedProgress?.reps).toBe(1);
    expect(await db.syncQueue.count()).toBe(1);

    // Also verify migrating local guest data to authenticated user succeeds cleanly
    await migrateLocalDataToUser(userId, 'cloud-user-uuid', 'engineer@example.com');
    const migrated = await db.progress.get(progressPrimaryKey('cloud-user-uuid', firstVocabId));
    expect(migrated?.reps).toBe(1);
    expect(await db.syncQueue.count()).toBeGreaterThan(1);
  });
});
