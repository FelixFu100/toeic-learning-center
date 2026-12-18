import { db, assignmentPrimaryKey, progressPrimaryKey } from '../db/indexedDb';
import {
  DailyAssignment,
  ReviewLog,
  SyncQueueItem,
  UserProfile,
  UserSettings,
  UserVocabularyProgress,
  VocabularyItem,
} from '../types/models';
import { isSupabaseConfigured, supabase } from './supabaseClient';
import { getTaipeiDateString } from '../utils/date';

export interface SyncStatusSummary {
  online: boolean;
  configured: boolean;
  authenticated: boolean;
  pendingCount: number;
  lastSyncedAt: string | null;
  error: string | null;
}

const LAST_SYNC_KEY = 'toeic_last_synced_at';

export function getLastSyncedAt(): string | null {
  try {
    return localStorage.getItem(LAST_SYNC_KEY);
  } catch {
    return null;
  }
}

export function setLastSyncedAt(iso: string): void {
  try {
    localStorage.setItem(LAST_SYNC_KEY, iso);
  } catch {
    // ignore storage errors
  }
}

/**
 * Adds a mutation to the local IndexedDB sync queue so offline work is never lost.
 * Deduplicates rapid consecutive upserts on the same entityId (keeping latest payload).
 */
export async function enqueueSyncItem(item: Omit<SyncQueueItem, 'id' | 'createdAt' | 'retryCount'>): Promise<void> {
  const existing = await db.syncQueue
    .where('entityId')
    .equals(item.entityId)
    .filter((q) => q.entityType === item.entityType)
    .first();

  const nowIso = new Date().toISOString();
  if (existing && existing.id !== undefined) {
    await db.syncQueue.update(existing.id, {
      operation: item.operation,
      payload: item.payload,
      createdAt: nowIso,
    });
  } else {
    await db.syncQueue.add({
      ...item,
      createdAt: nowIso,
      retryCount: 0,
    });
  }
}

/**
 * Migrates local guest data to an authenticated Supabase user ID on first login
 * so zero offline study progress is ever lost when signing in.
 */
export async function migrateLocalDataToUser(fromUserId: string, toUserId: string, email: string | null): Promise<void> {
  if (fromUserId === toUserId) return;

  await db.transaction(
    'rw',
    [db.progress, db.dailyAssignments, db.reviewLogs, db.settings, db.profile, db.vocabulary, db.mistakes, db.syncQueue],
    async () => {
      const localProgress = await db.progress.where('userId').equals(fromUserId).toArray();
      for (const p of localProgress) {
        const targetKey = progressPrimaryKey(toUserId, p.vocabularyId);
        const exists = await db.progress.get(targetKey);
        if (!exists) {
          const migrated: UserVocabularyProgress = { ...p, id: targetKey, userId: toUserId };
          await db.progress.put(migrated);
          await enqueueSyncItem({ entityType: 'progress', entityId: targetKey, operation: 'upsert', payload: migrated });
        }
      }

      const localAssignments = await db.dailyAssignments.where('userId').equals(fromUserId).toArray();
      for (const a of localAssignments) {
        const targetKey = assignmentPrimaryKey(toUserId, a.assignmentDate);
        const exists = await db.dailyAssignments.get(targetKey);
        if (!exists) {
          const migrated: DailyAssignment = { ...a, id: targetKey, userId: toUserId };
          await db.dailyAssignments.put(migrated);
          await enqueueSyncItem({
            entityType: 'daily_assignment',
            entityId: targetKey,
            operation: 'upsert',
            payload: migrated,
          });
        }
      }

      const localLogs = await db.reviewLogs.where('userId').equals(fromUserId).toArray();
      for (const log of localLogs) {
        const migrated: ReviewLog = { ...log, userId: toUserId };
        await db.reviewLogs.put(migrated);
        await enqueueSyncItem({ entityType: 'review_log', entityId: migrated.id, operation: 'upsert', payload: migrated });
      }

      const localSettings = await db.settings.get(fromUserId);
      const targetSettings = await db.settings.get(toUserId);
      if (localSettings && !targetSettings) {
        const migrated: UserSettings = { ...localSettings, userId: toUserId };
        await db.settings.put(migrated);
        await enqueueSyncItem({ entityType: 'settings', entityId: toUserId, operation: 'upsert', payload: migrated });
      }

      const localProfile = await db.profile.get(fromUserId);
      const targetProfile = await db.profile.get(toUserId);
      if (localProfile && !targetProfile) {
        const migrated: UserProfile = {
          ...localProfile,
          id: toUserId,
          email: email ?? localProfile.email,
        };
        await db.profile.put(migrated);
        await enqueueSyncItem({ entityType: 'profile', entityId: toUserId, operation: 'upsert', payload: migrated });
      }

      const personalVocab = await db.vocabulary.filter((v) => v.ownerId === fromUserId && !v.isShared).toArray();
      for (const v of personalVocab) {
        const migrated: VocabularyItem = { ...v, ownerId: toUserId };
        await db.vocabulary.put(migrated);
        await enqueueSyncItem({ entityType: 'vocabulary', entityId: migrated.id, operation: 'upsert', payload: migrated });
      }
    },
  );
}

/**
 * Flushes local sync queue to Supabase and pulls remote updates with timestamp conflict resolution.
 */
export async function syncWithCloud(userId: string): Promise<SyncStatusSummary> {
  const online = typeof navigator !== 'undefined' ? navigator.onLine : true;
  const pendingCountBefore = await db.syncQueue.count();

  if (!isSupabaseConfigured || !supabase) {
    return {
      online,
      configured: false,
      authenticated: false,
      pendingCount: pendingCountBefore,
      lastSyncedAt: getLastSyncedAt(),
      error: null,
    };
  }

  const { data: sessionData } = await supabase.auth.getSession();
  const sessionUser = sessionData.session?.user;
  if (!sessionUser || sessionUser.id !== userId) {
    return {
      online,
      configured: true,
      authenticated: false,
      pendingCount: pendingCountBefore,
      lastSyncedAt: getLastSyncedAt(),
      error: null,
    };
  }

  if (!online) {
    return {
      online: false,
      configured: true,
      authenticated: true,
      pendingCount: pendingCountBefore,
      lastSyncedAt: getLastSyncedAt(),
      error: '目前為離線狀態，學習紀錄已安全保存在本機 IndexedDB，恢復連線後將自動同步。',
    };
  }

  try {
    // 1. Push local sync queue
    const queue = await db.syncQueue.orderBy('id').toArray();
    for (const item of queue) {
      let ok = false;

      if (item.entityType === 'profile') {
        const p = item.payload as UserProfile;
        const { error } = await supabase.from('users').upsert({
          id: userId,
          email: p.email,
          display_name: p.displayName,
          current_level_estimate: p.currentLevelEstimate,
          target_score: p.targetScore,
          exam_date: p.examDate,
          profession: p.profession,
          updated_at: p.updatedAt,
        });
        ok = !error;
      } else if (item.entityType === 'settings') {
        const s = item.payload as UserSettings;
        const { error } = await supabase.from('user_settings').upsert({
          user_id: userId,
          daily_new_words_target: s.dailyNewWordsTarget,
          theme: s.theme,
          show_ipa: s.showIpa,
          speech_accent: s.speechAccent,
          speech_rate: s.speechRate,
          speech_voice_uri: s.speechVoiceUri || null,
          auto_play_audio: s.autoPlayAudio,
          timezone: s.timezone,
          morning_notify_enabled: s.morningNotifyEnabled,
          morning_notify_time: s.morningNotifyTime,
          evening_notify_enabled: s.eveningNotifyEnabled,
          evening_notify_time: s.eveningNotifyTime,
          updated_at: s.updatedAt,
        });
        ok = !error;
      } else if (item.entityType === 'progress') {
        const pr = item.payload as UserVocabularyProgress;
        // Only push UUID-compatible vocabulary IDs if vocabulary table uses UUIDs, or sync via matching normalized word
        const { error } = await supabase.from('user_vocabulary_progress').upsert(
          {
            user_id: userId,
            vocabulary_id: pr.vocabularyId,
            state: pr.state,
            stability: pr.stability,
            difficulty: pr.difficulty,
            elapsed_days: pr.elapsedDays,
            scheduled_days: pr.scheduledDays,
            reps: pr.reps,
            lapses: pr.lapses,
            due_at: pr.dueAt,
            last_review_at: pr.lastReviewAt,
            first_learned_at: pr.firstLearnedAt,
            consecutive_lapses: pr.consecutiveLapses,
            mastery_level: pr.masteryLevel,
            is_favorite: pr.isFavorite,
            is_weak: pr.isWeak,
            priority_boost: pr.priorityBoost,
            rating_history: pr.ratingHistory,
            updated_at: pr.updatedAt,
          },
          { onConflict: 'user_id,vocabulary_id' },
        );
        ok = !error;
      } else if (item.entityType === 'review_log') {
        const log = item.payload as ReviewLog;
        const { error } = await supabase.from('review_logs').upsert(
          {
            client_event_id: log.clientEventId,
            user_id: userId,
            vocabulary_id: log.vocabularyId,
            rating: log.rating,
            state_before: log.stateBefore,
            stability_after: log.stabilityAfter,
            difficulty_after: log.difficultyAfter,
            scheduled_days: log.scheduledDays,
            duration_ms: log.durationMs,
            mode: log.mode,
            reviewed_at: log.reviewedAt,
          },
          { onConflict: 'user_id,client_event_id' },
        );
        ok = !error;
      } else if (item.entityType === 'daily_assignment') {
        const da = item.payload as DailyAssignment;
        const { error } = await supabase.from('daily_assignments').upsert(
          {
            user_id: userId,
            assignment_date: da.assignmentDate,
            vocabulary_ids: da.vocabularyIds,
            completed_vocabulary_ids: da.completedVocabularyIds,
            target_count: da.targetCount,
            updated_at: da.updatedAt,
          },
          { onConflict: 'user_id,assignment_date' },
        );
        ok = !error;
      } else if (item.entityType === 'vocabulary') {
        if (item.operation === 'delete') {
          const { error } = await supabase.from('vocabulary').delete().eq('id', item.entityId).eq('owner_id', userId);
          ok = !error;
        } else {
          const v = item.payload as VocabularyItem;
          const { error } = await supabase.from('vocabulary').upsert({
            id: v.id,
            owner_id: userId,
            is_shared: false,
            word: v.word,
            normalized_word: v.normalizedWord,
            ipa: v.ipa,
            pos: v.pos,
            meaning_zh: v.meaningZh,
            example_en: v.exampleEn,
            example_zh: v.exampleZh,
            synonyms: v.synonyms,
            confusable_words: v.confusableWords,
            usage_note: v.usageNote,
            category: v.category,
            tier: v.tier,
            difficulty_level: v.difficultyLevel,
            source: v.source,
            updated_at: v.updatedAt,
          });
          ok = !error;
        }
      }

      if (ok && item.id !== undefined) {
        await db.syncQueue.delete(item.id);
      } else if (item.id !== undefined) {
        await db.syncQueue.update(item.id, { retryCount: item.retryCount + 1 });
      }
    }

    // 2. Pull remote progress & settings with last-write-wins timestamp conflict resolution
    const { data: remoteProgress } = await supabase
      .from('user_vocabulary_progress')
      .select('*')
      .eq('user_id', userId);

    if (remoteProgress) {
      for (const rp of remoteProgress) {
        const key = progressPrimaryKey(userId, rp.vocabulary_id);
        const local = await db.progress.get(key);
        const remoteTime = new Date(rp.updated_at).getTime();
        const localTime = local ? new Date(local.updatedAt).getTime() : 0;
        if (!local || remoteTime > localTime) {
          await db.progress.put({
            id: key,
            userId,
            vocabularyId: rp.vocabulary_id,
            state: rp.state,
            stability: Number(rp.stability),
            difficulty: Number(rp.difficulty),
            elapsedDays: rp.elapsed_days,
            scheduledDays: rp.scheduled_days,
            reps: rp.reps,
            lapses: rp.lapses,
            dueAt: rp.due_at,
            lastReviewAt: rp.last_review_at,
            firstLearnedAt: rp.first_learned_at,
            consecutiveLapses: rp.consecutive_lapses,
            masteryLevel: rp.mastery_level,
            isFavorite: rp.is_favorite,
            isWeak: rp.is_weak,
            priorityBoost: rp.priority_boost,
            ratingHistory: rp.rating_history ?? [],
            updatedAt: rp.updated_at,
          });
        }
      }
    }

    const { data: remoteSettings } = await supabase
      .from('user_settings')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle();

    if (remoteSettings) {
      const localS = await db.settings.get(userId);
      const remoteTime = new Date(remoteSettings.updated_at).getTime();
      const localTime = localS ? new Date(localS.updatedAt).getTime() : 0;
      if (!localS || remoteTime > localTime) {
        await db.settings.put({
          userId,
          dailyNewWordsTarget: remoteSettings.daily_new_words_target,
          theme: remoteSettings.theme,
          showIpa: remoteSettings.show_ipa,
          speechAccent: remoteSettings.speech_accent,
          speechRate: Number(remoteSettings.speech_rate),
          speechVoiceUri: remoteSettings.speech_voice_uri ?? '',
          autoPlayAudio: remoteSettings.auto_play_audio,
          timezone: remoteSettings.timezone,
          morningNotifyEnabled: remoteSettings.morning_notify_enabled,
          morningNotifyTime: remoteSettings.morning_notify_time,
          eveningNotifyEnabled: remoteSettings.evening_notify_enabled,
          eveningNotifyTime: remoteSettings.evening_notify_time,
          fallbackTtsEndpoint: localS?.fallbackTtsEndpoint ?? '',
          updatedAt: remoteSettings.updated_at,
        });
      }
    }

    const { data: remoteLogs } = await supabase
      .from('review_logs')
      .select('*')
      .eq('user_id', userId)
      .order('reviewed_at', { ascending: false })
      .limit(500);

    if (remoteLogs) {
      for (const rl of remoteLogs) {
        const exists = await db.reviewLogs.where('clientEventId').equals(rl.client_event_id).first();
        if (!exists) {
          await db.reviewLogs.put({
            id: rl.id,
            clientEventId: rl.client_event_id,
            userId,
            vocabularyId: rl.vocabulary_id,
            rating: rl.rating,
            stateBefore: rl.state_before,
            stabilityAfter: Number(rl.stability_after),
            difficultyAfter: Number(rl.difficulty_after),
            scheduledDays: rl.scheduled_days,
            durationMs: rl.duration_ms,
            mode: rl.mode,
            reviewedAt: rl.reviewed_at,
            taipeiDate: getTaipeiDateString(new Date(rl.reviewed_at)),
          });
        }
      }
    }

    const nowIso = new Date().toISOString();
    setLastSyncedAt(nowIso);
    const pendingAfter = await db.syncQueue.count();

    return {
      online: true,
      configured: true,
      authenticated: true,
      pendingCount: pendingAfter,
      lastSyncedAt: nowIso,
      error: null,
    };
  } catch (err) {
    const pendingAfter = await db.syncQueue.count();
    return {
      online: true,
      configured: true,
      authenticated: true,
      pendingCount: pendingAfter,
      lastSyncedAt: getLastSyncedAt(),
      error: err instanceof Error ? err.message : '雲端同步失敗，已保留本機排隊資料。',
    };
  }
}
