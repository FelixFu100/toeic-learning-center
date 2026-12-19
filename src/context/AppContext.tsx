import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  AppView,
  ConfidenceLevel,
  DailyAssignment,
  GrammarAttempt,
  GrammarErrorType,
  GrammarMistakeEntry,
  GrammarQuestion,
  GrammarTopicSrs,
  MistakeRecord,
  PracticeQuestion,
  ReviewLog,
  ReviewRating,
  StudyMaterial,
  StudyMode,
  UserProfile,
  UserSettings,
  UserVocabularyProgress,
  VocabularyItem,
} from '../types/models';
import {
  DEFAULT_LOCAL_USER_ID,
  createDefaultProfile,
  createDefaultSettings,
  db,
  initializeLocalDatabase,
  progressPrimaryKey,
} from '../db/indexedDb';
import { applyFsrsRating, createInitialProgress, sortReviewQueue } from '../services/fsrsEngine';
import { ensureDailyAssignment, getCarryoverNewWordIds } from '../services/dailyScheduler';
import { computeDashboardMetrics, DashboardMetrics } from '../services/analyticsService';
import { isSupabaseConfigured, supabase } from '../services/supabaseClient';
import {
  enqueueSyncItem,
  migrateLocalDataToUser,
  SyncStatusSummary,
  syncWithCloud,
} from '../services/syncService';
import { getTaipeiDateString, normalizeWord } from '../utils/date';
import { speechService } from '../services/speechService';
import { computeNextGrammarSrs } from '../services/grammarAdaptiveEngine';
import {
  DriveSyncResult,
  GoogleDriveSyncConfig,
  loadGoogleDriveConfig,
  saveGoogleDriveConfig,
  syncViaAppsScript,
  syncViaGoogleOAuth,
} from '../services/googleDriveSyncService';

export interface UndoReviewSnapshot {
  vocabularyId: string;
  previousProgress: UserVocabularyProgress | null;
  reviewLogId: string;
  previousCompletedIds: string[] | null;
  assignmentId: string | null;
}

export interface ActiveStudyLaunch {
  mode: StudyMode;
  cardIds: string[];
  title: string;
  launchedAt: number;
}

interface AppContextValue {
  ready: boolean;
  userId: string;
  authEmail: string | null;
  activeView: AppView;
  setActiveView: (view: AppView) => void;
  studyLaunch: ActiveStudyLaunch | null;
  startStudySession: (mode: StudyMode, customCardIds?: string[], customTitle?: string) => void;
  vocabulary: VocabularyItem[];
  progressMap: Map<string, UserVocabularyProgress>;
  todayAssignment: DailyAssignment | null;
  carryoverIds: string[];
  reviewLogs: ReviewLog[];
  questions: PracticeQuestion[];
  mistakes: MistakeRecord[];
  grammarAttempts: GrammarAttempt[];
  grammarTopicSrs: GrammarTopicSrs[];
  grammarMistakes: GrammarMistakeEntry[];
  studyMaterials: StudyMaterial[];
  quickAddOpen: boolean;
  openQuickAdd: (prefillWord?: string) => void;
  closeQuickAdd: () => void;
  quickAddPrefill: string;
  profile: UserProfile;
  settings: UserSettings;
  metrics: DashboardMetrics;
  syncStatus: SyncStatusSummary;
  syncing: boolean;
  driveConfig: GoogleDriveSyncConfig;
  driveSyncing: boolean;
  updateDriveConfig: (patch: Partial<GoogleDriveSyncConfig>) => void;
  triggerDriveSync: (interactive?: boolean) => Promise<DriveSyncResult>;
  toastMessage: string | null;
  showToast: (msg: string) => void;
  // Actions
  refreshAllData: () => Promise<void>;
  rateCard: (vocabularyId: string, rating: ReviewRating, mode: StudyMode, durationMs: number) => Promise<UndoReviewSnapshot>;
  undoRating: (snapshot: UndoReviewSnapshot) => Promise<void>;
  toggleFavorite: (vocabularyId: string) => Promise<void>;
  savePersonalVocabulary: (item: Partial<VocabularyItem> & { word: string; meaningZh: string }) => Promise<VocabularyItem>;
  addWordToMemoryQueue: (
    item: Partial<VocabularyItem> & { word: string; meaningZh: string },
    studyImmediately?: boolean,
  ) => Promise<VocabularyItem>;
  deletePersonalVocabulary: (vocabularyId: string) => Promise<void>;
  saveStudyMaterial: (material: Partial<StudyMaterial> & { title: string }) => Promise<StudyMaterial>;
  deleteStudyMaterial: (materialId: string) => Promise<void>;
  updateSettings: (patch: Partial<UserSettings>) => Promise<void>;
  updateProfile: (patch: Partial<UserProfile>) => Promise<void>;
  recordPracticeAnswer: (question: PracticeQuestion, selectedKey: string) => Promise<boolean>;
  recordGrammarAttempt: (params: {
    question: GrammarQuestion;
    selectedKey: 'A' | 'B' | 'C' | 'D';
    confidence: ConfidenceLevel;
    usedHint: boolean;
    timeSpentMs: number;
    mode: GrammarAttempt['mode'];
    errorType?: GrammarErrorType;
  }) => Promise<GrammarAttempt>;
  updateGrammarMistakeMeta: (
    questionId: string,
    patch: Partial<Pick<GrammarMistakeEntry, 'errorType' | 'isFavorite' | 'resolved'>>,
  ) => Promise<void>;
  triggerSync: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<{ ok: boolean; message: string }>;
  signUpWithEmail: (email: string, password: string) => Promise<{ ok: boolean; message: string }>;
  signOutAccount: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [ready, setReady] = useState(false);
  const [userId, setUserId] = useState<string>(DEFAULT_LOCAL_USER_ID);
  const [authEmail, setAuthEmail] = useState<string | null>(null);
  const [activeView, setActiveView] = useState<AppView>('today');
  const [studyLaunch, setStudyLaunch] = useState<ActiveStudyLaunch | null>(null);

  const [vocabulary, setVocabulary] = useState<VocabularyItem[]>([]);
  const [progressList, setProgressList] = useState<UserVocabularyProgress[]>([]);
  const [todayAssignment, setTodayAssignment] = useState<DailyAssignment | null>(null);
  const [carryoverIds, setCarryoverIds] = useState<string[]>([]);
  const [reviewLogs, setReviewLogs] = useState<ReviewLog[]>([]);
  const [questions, setQuestions] = useState<PracticeQuestion[]>([]);
  const [mistakes, setMistakes] = useState<MistakeRecord[]>([]);
  const [grammarAttempts, setGrammarAttempts] = useState<GrammarAttempt[]>([]);
  const [grammarTopicSrs, setGrammarTopicSrs] = useState<GrammarTopicSrs[]>([]);
  const [grammarMistakes, setGrammarMistakes] = useState<GrammarMistakeEntry[]>([]);
  const [studyMaterials, setStudyMaterials] = useState<StudyMaterial[]>([]);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [quickAddPrefill, setQuickAddPrefill] = useState('');
  const [profile, setProfile] = useState<UserProfile>(createDefaultProfile());
  const [settings, setSettings] = useState<UserSettings>(createDefaultSettings());

  const [syncing, setSyncing] = useState(false);
  const [driveConfig, setDriveConfig] = useState<GoogleDriveSyncConfig>(() => loadGoogleDriveConfig());
  const [driveSyncing, setDriveSyncing] = useState(false);
  const [syncStatus, setSyncStatus] = useState<SyncStatusSummary>({
    online: typeof navigator !== 'undefined' ? navigator.onLine : true,
    configured: isSupabaseConfigured,
    authenticated: false,
    pendingCount: 0,
    lastSyncedAt: null,
    error: null,
  });

  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const t = setTimeout(() => setToastMessage(null), 3200);
    return () => clearTimeout(t);
  }, [toastMessage]);

  // Apply theme class cleanly to documentElement
  useEffect(() => {
    const root = document.documentElement;
    const applyTheme = () => {
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      const shouldDark = settings.theme === 'dark' || (settings.theme === 'system' && prefersDark);
      root.classList.toggle('dark', shouldDark);
    };
    applyTheme();
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    mq.addEventListener('change', applyTheme);
    return () => mq.removeEventListener('change', applyTheme);
  }, [settings.theme]);

  // Initialize speech synthesis voices early
  useEffect(() => {
    speechService.init();
  }, []);

  const loadUserData = useCallback(async (uid: string, email: string | null) => {
    await initializeLocalDatabase(uid, email);

    const [loadedProfile, loadedSettings] = await Promise.all([
      db.profile.get(uid),
      db.settings.get(uid),
    ]);

    const effProfile = loadedProfile ?? createDefaultProfile(uid, email);
    const effSettings = loadedSettings ?? createDefaultSettings(uid);

    // Ensure today's daily assignment exists idempotently
    const assignment = await ensureDailyAssignment(
      uid,
      effSettings.dailyNewWordsTarget,
      effProfile.currentLevelEstimate,
    );

    const [
      allVocab,
      allProgress,
      allLogs,
      allQuestions,
      allMistakes,
      allMaterials,
      allGramAttempts,
      allGramSrs,
      allGramMistakes,
      carryover,
      pendingCount,
    ] = await Promise.all([
      db.vocabulary.toArray(),
      db.progress.where('userId').equals(uid).toArray(),
      db.reviewLogs.where('userId').equals(uid).toArray(),
      db.questions.toArray(),
      db.mistakes.where('userId').equals(uid).toArray(),
      db.studyMaterials.where('userId').equals(uid).toArray(),
      db.grammarAttempts.where('userId').equals(uid).toArray(),
      db.grammarTopicSrs.where('userId').equals(uid).toArray(),
      db.grammarMistakes.where('userId').equals(uid).toArray(),
      getCarryoverNewWordIds(uid),
      db.syncQueue.count(),
    ]);

    setProfile(effProfile);
    setSettings(effSettings);
    setTodayAssignment(assignment);
    setCarryoverIds(carryover);
    setVocabulary(allVocab);
    setProgressList(allProgress);
    setReviewLogs(allLogs);
    setQuestions(allQuestions);
    setMistakes(allMistakes);
    setGrammarAttempts(allGramAttempts);
    setGrammarTopicSrs(allGramSrs);
    setGrammarMistakes(allGramMistakes);
    setStudyMaterials(
      [...allMaterials].sort((a, b) => b.lessonDate.localeCompare(a.lessonDate) || b.updatedAt.localeCompare(a.updatedAt)),
    );
    setSyncStatus((prev) => ({ ...prev, pendingCount }));
  }, []);

  const refreshAllData = useCallback(async () => {
    await loadUserData(userId, authEmail);
  }, [userId, authEmail, loadUserData]);

  // Boot app & bind Supabase Auth listener + URL view parameter
  useEffect(() => {
    let mounted = true;

    const params = new URLSearchParams(window.location.search);
    const viewParam = params.get('view') as AppView | null;
    if (viewParam && ['today', 'flashcards', 'vocabulary', 'grammar', 'materials', 'practice', 'analytics', 'settings'].includes(viewParam)) {
      setActiveView(viewParam);
    }

    async function boot() {
      let activeUid = DEFAULT_LOCAL_USER_ID;
      let activeEmail: string | null = null;

      if (isSupabaseConfigured && supabase) {
        const { data } = await supabase.auth.getSession();
        if (data.session?.user) {
          activeUid = data.session.user.id;
          activeEmail = data.session.user.email ?? null;
        }
      }

      if (!mounted) return;
      setUserId(activeUid);
      setAuthEmail(activeEmail);
      await loadUserData(activeUid, activeEmail);

      if (mounted) {
        setReady(true);
      }

      // Auto-pull latest progress from Google Drive on startup if configured & unlocked
      const driveCfg = loadGoogleDriveConfig();
      if (driveCfg.autoSync && driveCfg.mode === 'apps_script' && driveCfg.appsScriptUrl && driveCfg.appsScriptToken) {
        const dRes = await syncViaAppsScript(activeUid, driveCfg);
        if (mounted) {
          setDriveConfig(loadGoogleDriveConfig());
          if (dRes.ok) {
            await loadUserData(activeUid, activeEmail);
          }
        }
      }

      if (activeUid !== DEFAULT_LOCAL_USER_ID) {
        const status = await syncWithCloud(activeUid);
        if (mounted) {
          setSyncStatus(status);
          await loadUserData(activeUid, activeEmail);
        }
      }
    }

    boot();

    let unsubAuth: (() => void) | null = null;
    if (isSupabaseConfigured && supabase) {
      const { data } = supabase.auth.onAuthStateChange(async (_event, session) => {
        if (!mounted) return;
        const newUid = session?.user?.id ?? DEFAULT_LOCAL_USER_ID;
        const newEmail = session?.user?.email ?? null;
        if (newUid !== DEFAULT_LOCAL_USER_ID) {
          await migrateLocalDataToUser(DEFAULT_LOCAL_USER_ID, newUid, newEmail);
        }
        setUserId(newUid);
        setAuthEmail(newEmail);
        await loadUserData(newUid, newEmail);
        if (newUid !== DEFAULT_LOCAL_USER_ID) {
          const status = await syncWithCloud(newUid);
          if (mounted) {
            setSyncStatus(status);
            await loadUserData(newUid, newEmail);
          }
        }
      });
      unsubAuth = () => data.subscription.unsubscribe();
    }

    return () => {
      mounted = false;
      if (unsubAuth) unsubAuth();
    };
  }, [loadUserData]);

  // Automatic sync when returning online or returning to app foreground
  useEffect(() => {
    const runDriveBackgroundSync = async () => {
      const cfg = loadGoogleDriveConfig();
      if (!cfg.autoSync || cfg.mode !== 'apps_script' || !cfg.appsScriptUrl || !cfg.appsScriptToken) return;
      if (!navigator.onLine) return;
      const dRes = await syncViaAppsScript(userId, cfg);
      setDriveConfig(loadGoogleDriveConfig());
      if (dRes.ok) {
        await loadUserData(userId, authEmail);
      }
    };

    const handleOnline = async () => {
      setSyncStatus((prev) => ({ ...prev, online: true, error: null }));
      await runDriveBackgroundSync();
      if (userId !== DEFAULT_LOCAL_USER_ID) {
        setSyncing(true);
        const res = await syncWithCloud(userId);
        setSyncStatus(res);
        setSyncing(false);
        await loadUserData(userId, authEmail);
        if (!res.error) showToast('網路已恢復，學習進度已自動同步。');
      }
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void runDriveBackgroundSync();
      }
    };
    const handleOffline = () => {
      setSyncStatus((prev) => ({ ...prev, online: false }));
      showToast('已切換至離線模式，學習紀錄將保存於本機。');
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [userId, authEmail, loadUserData, showToast]);

  const progressMap = useMemo(
    () => new Map(progressList.map((p) => [p.vocabularyId, p])),
    [progressList],
  );

  const metrics = useMemo(
    () => computeDashboardMetrics(vocabulary, progressList, todayAssignment, carryoverIds, reviewLogs),
    [vocabulary, progressList, todayAssignment, carryoverIds, reviewLogs],
  );

  const updateDriveConfig = useCallback((patch: Partial<GoogleDriveSyncConfig>) => {
    setDriveConfig((prev) => {
      const next = { ...prev, ...patch };
      saveGoogleDriveConfig(next);
      return next;
    });
  }, []);

  const triggerDriveSync = useCallback(
    async (interactive: boolean = true): Promise<DriveSyncResult> => {
      const currentCfg = loadGoogleDriveConfig();
      if (currentCfg.mode === 'none') {
        return { ok: false, message: '尚未設定 Google 雲端硬碟同步。' };
      }
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        return { ok: false, message: '目前為離線狀態，恢復網路後將自動同步至 Google 雲端硬碟。' };
      }
      setDriveSyncing(true);
      try {
        const res =
          currentCfg.mode === 'apps_script'
            ? await syncViaAppsScript(userId, currentCfg)
            : await syncViaGoogleOAuth(userId, currentCfg, interactive);
        setDriveConfig(loadGoogleDriveConfig());
        if (res.ok) {
          await loadUserData(userId, authEmail);
        }
        return res;
      } finally {
        setDriveSyncing(false);
      }
    },
    [userId, authEmail, loadUserData],
  );

  // Debounced auto-sync to Google Drive after reviews when Apps Script autoSync is enabled
  const scheduleDriveAutoSync = useCallback(() => {
    const cfg = loadGoogleDriveConfig();
    if (!cfg.autoSync || cfg.mode !== 'apps_script' || !cfg.appsScriptUrl || !cfg.appsScriptToken) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;
    window.clearTimeout((window as unknown as { __toeicDriveTimer?: number }).__toeicDriveTimer);
    (window as unknown as { __toeicDriveTimer?: number }).__toeicDriveTimer = window.setTimeout(() => {
      void triggerDriveSync(false);
    }, 2000);
  }, [triggerDriveSync]);

  const startStudySession = useCallback(
    (mode: StudyMode, customCardIds?: string[], customTitle?: string) => {
      const nowMs = Date.now();
      let cardIds: string[] = [];
      let title = customTitle ?? '今日新單字';

      if (mode === 'custom' && customCardIds) {
        cardIds = customCardIds;
      } else if (mode === 'due') {
        title = '到期複習單字';
        const due = sortReviewQueue(
          progressList.filter((p) => p.firstLearnedAt !== null && new Date(p.dueAt).getTime() <= nowMs),
        );
        cardIds = due.map((p) => p.vocabularyId);
      } else if (mode === 'weak') {
        title = '今日弱點驗收';
        const weak = sortReviewQueue(progressList.filter((p) => p.isWeak));
        cardIds = weak.map((p) => p.vocabularyId);
      } else if (mode === 'favorite') {
        title = '收藏單字複習';
        cardIds = progressList.filter((p) => p.isFavorite).map((p) => p.vocabularyId);
      } else {
        title = '今日新單字';
        const todayIds = todayAssignment?.vocabularyIds ?? [];
        const completedSet = new Set(todayAssignment?.completedVocabularyIds ?? []);
        const remainingToday = todayIds.filter((vid) => !completedSet.has(vid) && !progressMap.get(vid)?.firstLearnedAt);
        // Carry over unfinished new words from earlier days so they are never lost
        const combined = [...remainingToday, ...carryoverIds.filter((id) => !remainingToday.includes(id))];
        // If all today's new words are already done, allow reviewing today's full set
        cardIds = combined.length > 0 ? combined : todayIds;
      }

      setStudyLaunch({
        mode,
        cardIds,
        title,
        launchedAt: Date.now(),
      });
      setActiveView('flashcards');
    },
    [progressList, progressMap, todayAssignment, carryoverIds],
  );

  const rateCard = useCallback(
    async (
      vocabularyId: string,
      rating: ReviewRating,
      mode: StudyMode,
      durationMs: number,
    ): Promise<UndoReviewSnapshot> => {
      const now = new Date();
      const key = progressPrimaryKey(userId, vocabularyId);
      const existing = await db.progress.get(key);
      const base = existing ?? createInitialProgress(userId, vocabularyId, now);
      const { nextProgress, scheduledDays, stateBefore } = applyFsrsRating(base, rating, now);

      const logId = crypto.randomUUID();
      const reviewLog: ReviewLog = {
        id: logId,
        clientEventId: `${userId}:${vocabularyId}:${now.getTime()}:${logId.slice(0, 8)}`,
        userId,
        vocabularyId,
        rating,
        stateBefore,
        stabilityAfter: nextProgress.stability,
        difficultyAfter: nextProgress.difficulty,
        scheduledDays,
        durationMs,
        mode,
        reviewedAt: now.toISOString(),
        taipeiDate: getTaipeiDateString(now),
      };

      let previousCompletedIds: string[] | null = null;
      let updatedAssignmentId: string | null = null;

      await db.transaction('rw', [db.progress, db.reviewLogs, db.dailyAssignments, db.syncQueue], async () => {
        await db.progress.put(nextProgress);
        await db.reviewLogs.put(reviewLog);

        // Update any daily assignment containing this vocabularyId
        const assignments = await db.dailyAssignments.where('userId').equals(userId).toArray();
        for (const a of assignments) {
          if (a.vocabularyIds.includes(vocabularyId) && !a.completedVocabularyIds.includes(vocabularyId)) {
            previousCompletedIds = [...a.completedVocabularyIds];
            updatedAssignmentId = a.id;
            const updated: DailyAssignment = {
              ...a,
              completedVocabularyIds: [...a.completedVocabularyIds, vocabularyId],
              updatedAt: now.toISOString(),
            };
            await db.dailyAssignments.put(updated);
            await enqueueSyncItem({
              entityType: 'daily_assignment',
              entityId: updated.id,
              operation: 'upsert',
              payload: updated,
            });
            break;
          }
        }
      });

      await enqueueSyncItem({ entityType: 'progress', entityId: nextProgress.id, operation: 'upsert', payload: nextProgress });
      await enqueueSyncItem({ entityType: 'review_log', entityId: reviewLog.id, operation: 'upsert', payload: reviewLog });

      await loadUserData(userId, authEmail);
      scheduleDriveAutoSync();

      return {
        vocabularyId,
        previousProgress: existing ?? null,
        reviewLogId: logId,
        previousCompletedIds,
        assignmentId: updatedAssignmentId,
      };
    },
    [userId, authEmail, loadUserData],
  );

  const undoRating = useCallback(
    async (snapshot: UndoReviewSnapshot) => {
      const key = progressPrimaryKey(userId, snapshot.vocabularyId);
      await db.transaction('rw', [db.progress, db.reviewLogs, db.dailyAssignments, db.syncQueue], async () => {
        if (snapshot.previousProgress) {
          await db.progress.put(snapshot.previousProgress);
          await enqueueSyncItem({
            entityType: 'progress',
            entityId: snapshot.previousProgress.id,
            operation: 'upsert',
            payload: snapshot.previousProgress,
          });
        } else {
          await db.progress.delete(key);
        }

        await db.reviewLogs.delete(snapshot.reviewLogId);

        if (snapshot.assignmentId && snapshot.previousCompletedIds !== null) {
          const a = await db.dailyAssignments.get(snapshot.assignmentId);
          if (a) {
            const restored: DailyAssignment = {
              ...a,
              completedVocabularyIds: snapshot.previousCompletedIds,
              updatedAt: new Date().toISOString(),
            };
            await db.dailyAssignments.put(restored);
            await enqueueSyncItem({
              entityType: 'daily_assignment',
              entityId: restored.id,
              operation: 'upsert',
              payload: restored,
            });
          }
        }
      });

      await loadUserData(userId, authEmail);
      scheduleDriveAutoSync();
      showToast('已撤銷上一次評分。');
    },
    [userId, authEmail, loadUserData, showToast, scheduleDriveAutoSync],
  );

  const toggleFavorite = useCallback(
    async (vocabularyId: string) => {
      const key = progressPrimaryKey(userId, vocabularyId);
      const existing = await db.progress.get(key);
      const base = existing ?? createInitialProgress(userId, vocabularyId);
      const updated: UserVocabularyProgress = {
        ...base,
        isFavorite: !base.isFavorite,
        updatedAt: new Date().toISOString(),
      };
      await db.progress.put(updated);
      await enqueueSyncItem({ entityType: 'progress', entityId: updated.id, operation: 'upsert', payload: updated });
      await loadUserData(userId, authEmail);
      scheduleDriveAutoSync();
    },
    [userId, authEmail, loadUserData, scheduleDriveAutoSync],
  );

  const savePersonalVocabulary = useCallback(
    async (item: Partial<VocabularyItem> & { word: string; meaningZh: string }): Promise<VocabularyItem> => {
      const nowIso = new Date().toISOString();
      const existing = item.id ? await db.vocabulary.get(item.id) : undefined;
      const saved: VocabularyItem = {
        id: existing?.id ?? crypto.randomUUID(),
        ownerId: existing?.isShared ? null : userId,
        isShared: existing?.isShared ?? false,
        word: item.word.trim(),
        normalizedWord: normalizeWord(item.word),
        ipa: (item.ipa ?? existing?.ipa ?? '').trim(),
        pos: (item.pos ?? existing?.pos ?? 'n.').trim(),
        meaningZh: item.meaningZh.trim(),
        wordFamily: item.wordFamily ?? existing?.wordFamily ?? [],
        collocations: item.collocations ?? existing?.collocations ?? [],
        exampleEn: (item.exampleEn ?? existing?.exampleEn ?? '').trim(),
        exampleZh: (item.exampleZh ?? existing?.exampleZh ?? '').trim(),
        synonyms: item.synonyms ?? existing?.synonyms ?? [],
        confusableWords: item.confusableWords ?? existing?.confusableWords ?? [],
        usageNote: (item.usageNote ?? existing?.usageNote ?? '').trim(),
        category: item.category ?? existing?.category ?? '商務與辦公室',
        tier: item.tier ?? existing?.tier ?? 'business_mid',
        difficultyLevel: item.difficultyLevel ?? existing?.difficultyLevel ?? 700,
        source: existing?.source ?? 'manual',
        createdAt: existing?.createdAt ?? nowIso,
        updatedAt: nowIso,
      };
      await db.vocabulary.put(saved);
      if (!saved.isShared) {
        await enqueueSyncItem({ entityType: 'vocabulary', entityId: saved.id, operation: 'upsert', payload: saved });
      }
      await loadUserData(userId, authEmail);
      scheduleDriveAutoSync();
      return saved;
    },
    [userId, authEmail, loadUserData, scheduleDriveAutoSync],
  );

  const openQuickAdd = useCallback((prefillWord: string = '') => {
    setQuickAddPrefill(prefillWord);
    setQuickAddOpen(true);
  }, []);

  const closeQuickAdd = useCallback(() => {
    setQuickAddOpen(false);
    setQuickAddPrefill('');
  }, []);

  const addWordToMemoryQueue = useCallback(
    async (
      item: Partial<VocabularyItem> & { word: string; meaningZh: string },
      studyImmediately: boolean = false,
    ): Promise<VocabularyItem> => {
      const saved = await savePersonalVocabulary(item);
      // Add to today's daily assignment queue so it immediately appears in Flashcards memory!
      const todayKey = `${userId}:${getTaipeiDateString()}`;
      const existingAssign = await db.dailyAssignments.get(todayKey);
      if (existingAssign && !existingAssign.vocabularyIds.includes(saved.id)) {
        const updatedAssign: DailyAssignment = {
          ...existingAssign,
          vocabularyIds: [saved.id, ...existingAssign.vocabularyIds],
          targetCount: existingAssign.vocabularyIds.length + 1,
          updatedAt: new Date().toISOString(),
        };
        await db.dailyAssignments.put(updatedAssign);
      }
      await loadUserData(userId, authEmail);
      scheduleDriveAutoSync();
      if (studyImmediately) {
        startStudySession('custom', [saved.id], `即時記憶：${saved.word}`);
      }
      return saved;
    },
    [savePersonalVocabulary, userId, authEmail, loadUserData, scheduleDriveAutoSync, startStudySession],
  );

  const saveStudyMaterial = useCallback(
    async (material: Partial<StudyMaterial> & { title: string }): Promise<StudyMaterial> => {
      const nowIso = new Date().toISOString();
      const existing = material.id ? await db.studyMaterials.get(material.id) : undefined;
      const saved: StudyMaterial = {
        id: existing?.id ?? crypto.randomUUID(),
        userId,
        title: material.title.trim(),
        source: material.source ?? existing?.source ?? '空中英語教室',
        lessonDate: material.lessonDate ?? existing?.lessonDate ?? getTaipeiDateString(),
        topicTag: (material.topicTag ?? existing?.topicTag ?? '綜合閱讀').trim(),
        images: material.images ?? existing?.images ?? [],
        articleEn: (material.articleEn ?? existing?.articleEn ?? '').trim(),
        articleZh: (material.articleZh ?? existing?.articleZh ?? '').trim(),
        keyVocabulary: material.keyVocabulary ?? existing?.keyVocabulary ?? [],
        keyPatterns: material.keyPatterns ?? existing?.keyPatterns ?? [],
        applications: material.applications ?? existing?.applications ?? [],
        notes: (material.notes ?? existing?.notes ?? '').trim(),
        createdAt: existing?.createdAt ?? nowIso,
        updatedAt: nowIso,
      };
      await db.studyMaterials.put(saved);
      await loadUserData(userId, authEmail);
      scheduleDriveAutoSync();
      return saved;
    },
    [userId, authEmail, loadUserData, scheduleDriveAutoSync],
  );

  const deleteStudyMaterial = useCallback(
    async (materialId: string) => {
      await db.studyMaterials.delete(materialId);
      await loadUserData(userId, authEmail);
      scheduleDriveAutoSync();
      showToast('已刪除教材項目。');
    },
    [userId, authEmail, loadUserData, scheduleDriveAutoSync, showToast],
  );

  const deletePersonalVocabulary = useCallback(
    async (vocabularyId: string) => {
      const existing = await db.vocabulary.get(vocabularyId);
      if (!existing || existing.isShared) {
        showToast('內建核心單字不可刪除，僅可編輯或刪除個人新增單字。');
        return;
      }
      await db.vocabulary.delete(vocabularyId);
      await enqueueSyncItem({ entityType: 'vocabulary', entityId: vocabularyId, operation: 'delete', payload: { id: vocabularyId } });
      await loadUserData(userId, authEmail);
      showToast(`已刪除單字「${existing.word}」。`);
    },
    [userId, authEmail, loadUserData, showToast],
  );

  const updateSettings = useCallback(
    async (patch: Partial<UserSettings>) => {
      const updated: UserSettings = {
        ...settings,
        ...patch,
        userId,
        updatedAt: new Date().toISOString(),
      };
      await db.settings.put(updated);
      await enqueueSyncItem({ entityType: 'settings', entityId: userId, operation: 'upsert', payload: updated });
      setSettings(updated);
      scheduleDriveAutoSync();
    },
    [settings, userId, scheduleDriveAutoSync],
  );

  const updateProfile = useCallback(
    async (patch: Partial<UserProfile>) => {
      const updated: UserProfile = {
        ...profile,
        ...patch,
        id: userId,
        updatedAt: new Date().toISOString(),
      };
      await db.profile.put(updated);
      await enqueueSyncItem({ entityType: 'profile', entityId: userId, operation: 'upsert', payload: updated });
      setProfile(updated);
      scheduleDriveAutoSync();
    },
    [profile, userId, scheduleDriveAutoSync],
  );

  const recordPracticeAnswer = useCallback(
    async (question: PracticeQuestion, selectedKey: string): Promise<boolean> => {
      const isCorrect = selectedKey === question.correctKey;
      const mistakeId = `${userId}:${question.id}`;
      const existing = await db.mistakes.get(mistakeId);

      if (!isCorrect) {
        const record: MistakeRecord = {
          id: mistakeId,
          userId,
          questionId: question.id,
          grammarPoint: question.grammarPoint,
          selectedKey,
          correctKey: question.correctKey,
          timesWrong: (existing?.timesWrong ?? 0) + 1,
          resolved: false,
          lastWrongAt: new Date().toISOString(),
        };
        await db.mistakes.put(record);
      } else if (existing && !existing.resolved) {
        await db.mistakes.put({ ...existing, resolved: true });
      }

      await loadUserData(userId, authEmail);
      return isCorrect;
    },
    [userId, authEmail, loadUserData],
  );

  const recordGrammarAttempt = useCallback(
    async (params: {
      question: GrammarQuestion;
      selectedKey: 'A' | 'B' | 'C' | 'D';
      confidence: ConfidenceLevel;
      usedHint: boolean;
      timeSpentMs: number;
      mode: GrammarAttempt['mode'];
      errorType?: GrammarErrorType;
    }): Promise<GrammarAttempt> => {
      const now = new Date();
      const isCorrect = params.selectedKey === params.question.correctKey;
      const defaultErrorType: GrammarErrorType =
        params.errorType ?? params.question.likelyErrorTypes[0] ?? '語意理解錯誤';

      const attempt: GrammarAttempt = {
        id: crypto.randomUUID(),
        userId,
        questionId: params.question.id,
        topicId: params.question.topicId,
        subPoint: params.question.subPoint,
        difficulty: params.question.difficulty,
        selectedKey: params.selectedKey,
        isCorrect,
        confidence: params.confidence,
        usedHint: params.usedHint,
        errorType: isCorrect ? undefined : defaultErrorType,
        timeSpentMs: Math.max(500, params.timeSpentMs),
        mode: params.mode,
        taipeiDate: getTaipeiDateString(now),
        attemptedAt: now.toISOString(),
      };

      const srsKey = `${userId}:${params.question.topicId}`;
      const existingSrs = await db.grammarTopicSrs.get(srsKey);
      const nextSrs = computeNextGrammarSrs(existingSrs, userId, params.question.topicId, isCorrect, now);

      const mistakeKey = `${userId}:${params.question.id}`;
      const existingMistake = await db.grammarMistakes.get(mistakeKey);

      await db.transaction('rw', [db.grammarAttempts, db.grammarTopicSrs, db.grammarMistakes], async () => {
        await db.grammarAttempts.put(attempt);
        await db.grammarTopicSrs.put(nextSrs);

        if (!isCorrect) {
          const nextReview = new Date(now.getTime() + 86400000).toISOString(); // Day 1 review
          const mistakeRecord: GrammarMistakeEntry = {
            id: mistakeKey,
            userId,
            questionId: params.question.id,
            topicId: params.question.topicId,
            subPoint: params.question.subPoint,
            difficulty: params.question.difficulty,
            lastSelectedKey: params.selectedKey,
            errorType: defaultErrorType,
            timesWrong: (existingMistake?.timesWrong ?? 0) + 1,
            isFavorite: existingMistake?.isFavorite ?? false,
            resolved: false,
            nextReviewAt: nextReview,
            lastWrongAt: now.toISOString(),
          };
          await db.grammarMistakes.put(mistakeRecord);
        } else if (existingMistake && !existingMistake.resolved) {
          await db.grammarMistakes.put({
            ...existingMistake,
            resolved: true,
            nextReviewAt: nextSrs.nextReviewAt,
          });
        }
      });

      await loadUserData(userId, authEmail);
      scheduleDriveAutoSync();
      return attempt;
    },
    [userId, authEmail, loadUserData, scheduleDriveAutoSync],
  );

  const updateGrammarMistakeMeta = useCallback(
    async (
      questionId: string,
      patch: Partial<Pick<GrammarMistakeEntry, 'errorType' | 'isFavorite' | 'resolved'>>,
    ) => {
      const mistakeKey = `${userId}:${questionId}`;
      const existing = await db.grammarMistakes.get(mistakeKey);
      if (!existing) return;
      await db.grammarMistakes.put({ ...existing, ...patch });
      await loadUserData(userId, authEmail);
      scheduleDriveAutoSync();
    },
    [userId, authEmail, loadUserData, scheduleDriveAutoSync],
  );

  const triggerSync = useCallback(async () => {
    const cfg = loadGoogleDriveConfig();
    if (cfg.mode !== 'none' && (cfg.appsScriptUrl || cfg.googleClientId)) {
      const driveRes = await triggerDriveSync(true);
      showToast(driveRes.message);
      if (!isSupabaseConfigured) return;
    }

    setSyncing(true);
    const res = await syncWithCloud(userId);
    setSyncStatus(res);
    setSyncing(false);
    await loadUserData(userId, authEmail);
    if (res.error) {
      showToast(res.error);
    } else if (!res.configured) {
      if (cfg.mode === 'none') {
        showToast('目前為本機離線模式；可至「設定」連結 Google 雲端硬碟跨裝置同步。');
      }
    } else if (!res.authenticated) {
      showToast('請先於設定頁登入帳號以啟用跨裝置同步。');
    } else {
      showToast('雲端資料同步完成！');
    }
  }, [userId, authEmail, loadUserData, showToast, triggerDriveSync]);

  const signInWithEmail = useCallback(async (email: string, password: string) => {
    if (!isSupabaseConfigured || !supabase) {
      return { ok: false, message: '尚未設定 VITE_SUPABASE_URL 與 VITE_SUPABASE_ANON_KEY。' };
    }
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) return { ok: false, message: error.message };
    return { ok: true, message: '登入成功，正在同步學習進度…' };
  }, []);

  const signUpWithEmail = useCallback(async (email: string, password: string) => {
    if (!isSupabaseConfigured || !supabase) {
      return { ok: false, message: '尚未設定 VITE_SUPABASE_URL 與 VITE_SUPABASE_ANON_KEY。' };
    }
    const { error } = await supabase.auth.signUp({ email, password });
    if (error) return { ok: false, message: error.message };
    return { ok: true, message: '註冊成功！請檢查信箱驗證信（若已關閉信箱驗證則已自動登入）。' };
  }, []);

  const signOutAccount = useCallback(async () => {
    if (supabase) {
      await supabase.auth.signOut();
    }
    setUserId(DEFAULT_LOCAL_USER_ID);
    setAuthEmail(null);
    await loadUserData(DEFAULT_LOCAL_USER_ID, null);
    showToast('已登出帳號，返回本機離線模式。');
  }, [loadUserData, showToast]);

  const value: AppContextValue = {
    ready,
    userId,
    authEmail,
    activeView,
    setActiveView,
    studyLaunch,
    startStudySession,
    vocabulary,
    progressMap,
    todayAssignment,
    carryoverIds,
    reviewLogs,
    questions,
    mistakes,
    grammarAttempts,
    grammarTopicSrs,
    grammarMistakes,
    studyMaterials,
    quickAddOpen,
    openQuickAdd,
    closeQuickAdd,
    quickAddPrefill,
    profile,
    settings,
    metrics,
    syncStatus,
    syncing,
    driveConfig,
    driveSyncing,
    updateDriveConfig,
    triggerDriveSync,
    toastMessage,
    showToast,
    refreshAllData,
    rateCard,
    undoRating,
    toggleFavorite,
    savePersonalVocabulary,
    addWordToMemoryQueue,
    deletePersonalVocabulary,
    saveStudyMaterial,
    deleteStudyMaterial,
    updateSettings,
    updateProfile,
    recordPracticeAnswer,
    recordGrammarAttempt,
    updateGrammarMistakeMeta,
    triggerSync,
    signInWithEmail,
    signUpWithEmail,
    signOutAccount,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
