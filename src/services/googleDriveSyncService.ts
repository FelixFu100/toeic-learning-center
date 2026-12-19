import {
  BackupPayload,
  DailyAssignment,
  GrammarAttempt,
  GrammarMistakeEntry,
  GrammarTopicSrs,
  MistakeRecord,
  ReviewLog,
  StudyMaterial,
  UserVocabularyProgress,
  VocabularyItem,
} from '../types/models';
import { exportFullBackup, restoreFullBackup } from './importExportService';

export const DRIVE_FOLDER_NAME = 'TOEIC Learning Center';
export const DRIVE_DB_FILENAME = 'toeic-learning-db.json';

const DRIVE_CONFIG_KEY = 'toeic_gdrive_sync_config_v1';

export interface GoogleDriveSyncConfig {
  mode: 'none' | 'apps_script' | 'oauth';
  appsScriptUrl: string;
  appsScriptToken: string;
  googleClientId: string;
  folderName: string;
  folderUrl: string;
  lastSyncedAt: string | null;
  autoSync: boolean;
}

export function loadGoogleDriveConfig(): GoogleDriveSyncConfig {
  const defaultClientId = (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined) ?? '';
  const defaultScriptUrl = (import.meta.env.VITE_GOOGLE_APPS_SCRIPT_URL as string | undefined) ?? '';

  const fallback: GoogleDriveSyncConfig = {
    mode: defaultScriptUrl ? 'apps_script' : defaultClientId ? 'oauth' : 'none',
    appsScriptUrl: defaultScriptUrl,
    appsScriptToken: '',
    googleClientId: defaultClientId,
    folderName: DRIVE_FOLDER_NAME,
    folderUrl: 'https://drive.google.com/drive/folders/1dtcYvXTltuGXvGwR83DkSq_O1Pe2Orjt',
    lastSyncedAt: null,
    autoSync: true,
  };

  try {
    const raw = localStorage.getItem(DRIVE_CONFIG_KEY);
    if (!raw) return fallback;
    const saved = JSON.parse(raw) as Partial<GoogleDriveSyncConfig>;
    const mergedUrl = saved.appsScriptUrl?.trim() || defaultScriptUrl;
    const mergedMode =
      saved.mode && saved.mode !== 'none'
        ? saved.mode
        : mergedUrl
          ? 'apps_script'
          : fallback.mode;
    return {
      ...fallback,
      ...saved,
      appsScriptUrl: mergedUrl,
      mode: mergedMode,
    };
  } catch {
    return fallback;
  }
}

export function saveGoogleDriveConfig(config: GoogleDriveSyncConfig): void {
  try {
    localStorage.setItem(DRIVE_CONFIG_KEY, JSON.stringify(config));
  } catch {
    // ignore storage errors
  }
}

/**
 * Deterministic bidirectional merge of local and remote BackupPayloads.
 * Never loses reviews, completed words, or newer progress from another device.
 */
export function mergeBackupPayloads(
  local: BackupPayload,
  remote: BackupPayload | null,
  userId: string,
): BackupPayload {
  if (!remote || remote.schemaVersion !== 1) {
    return local;
  }

  // Profile: latest updatedAt wins
  const profile =
    !local.profile
      ? remote.profile
      : !remote.profile
        ? local.profile
        : new Date(remote.profile.updatedAt).getTime() > new Date(local.profile.updatedAt).getTime()
          ? { ...remote.profile, id: userId }
          : local.profile;

  // Settings: latest updatedAt wins
  const settings =
    !local.settings
      ? remote.settings
      : !remote.settings
        ? local.settings
        : new Date(remote.settings.updatedAt).getTime() > new Date(local.settings.updatedAt).getTime()
          ? { ...remote.settings, userId }
          : local.settings;

  // Personal vocabulary: union by id, latest updatedAt wins
  const vocabMap = new Map<string, VocabularyItem>();
  for (const v of remote.personalVocabulary ?? []) vocabMap.set(v.id, { ...v, ownerId: userId, isShared: false });
  for (const v of local.personalVocabulary ?? []) {
    const existing = vocabMap.get(v.id);
    if (!existing || new Date(v.updatedAt).getTime() >= new Date(existing.updatedAt).getTime()) {
      vocabMap.set(v.id, { ...v, ownerId: userId, isShared: false });
    }
  }

  // Progress: per vocabularyId, latest updatedAt wins (tie-breaker: higher reps)
  const progMap = new Map<string, UserVocabularyProgress>();
  for (const p of remote.progress ?? []) {
    progMap.set(p.vocabularyId, { ...p, id: `${userId}:${p.vocabularyId}`, userId });
  }
  for (const p of local.progress ?? []) {
    const existing = progMap.get(p.vocabularyId);
    const localTs = new Date(p.updatedAt).getTime();
    const remoteTs = existing ? new Date(existing.updatedAt).getTime() : -1;
    if (!existing || localTs > remoteTs || (localTs === remoteTs && p.reps >= existing.reps)) {
      progMap.set(p.vocabularyId, { ...p, id: `${userId}:${p.vocabularyId}`, userId });
    }
  }

  // Daily assignments: union completedVocabularyIds per date, prefer earlier created assignment's vocabularyIds
  const assignMap = new Map<string, DailyAssignment>();
  for (const a of remote.dailyAssignments ?? []) {
    assignMap.set(a.assignmentDate, { ...a, id: `${userId}:${a.assignmentDate}`, userId });
  }
  for (const a of local.dailyAssignments ?? []) {
    const existing = assignMap.get(a.assignmentDate);
    if (!existing) {
      assignMap.set(a.assignmentDate, { ...a, id: `${userId}:${a.assignmentDate}`, userId });
    } else {
      const mergedCompleted = Array.from(
        new Set([...(existing.completedVocabularyIds ?? []), ...(a.completedVocabularyIds ?? [])]),
      );
      const baseVocabIds =
        new Date(existing.createdAt).getTime() <= new Date(a.createdAt).getTime()
          ? existing.vocabularyIds
          : a.vocabularyIds;
      assignMap.set(a.assignmentDate, {
        ...existing,
        vocabularyIds: baseVocabIds,
        completedVocabularyIds: mergedCompleted,
        updatedAt: new Date().toISOString(),
      });
    }
  }

  // Review logs: union deduplicated by clientEventId
  const logMap = new Map<string, ReviewLog>();
  for (const l of remote.reviewLogs ?? []) logMap.set(l.clientEventId, { ...l, userId });
  for (const l of local.reviewLogs ?? []) logMap.set(l.clientEventId, { ...l, userId });

  // Mistakes: union by questionId, latest lastWrongAt wins
  const mistakeMap = new Map<string, MistakeRecord>();
  for (const m of remote.mistakes ?? []) {
    mistakeMap.set(m.questionId, { ...m, id: `${userId}:${m.questionId}`, userId });
  }
  for (const m of local.mistakes ?? []) {
    const existing = mistakeMap.get(m.questionId);
    if (!existing || new Date(m.lastWrongAt).getTime() >= new Date(existing.lastWrongAt).getTime()) {
      mistakeMap.set(m.questionId, { ...m, id: `${userId}:${m.questionId}`, userId });
    }
  }

  // Study materials (Studio Classroom etc.): union by id, latest updatedAt wins
  const materialMap = new Map<string, StudyMaterial>();
  for (const m of remote.studyMaterials ?? []) materialMap.set(m.id, { ...m, userId });
  for (const m of local.studyMaterials ?? []) {
    const existing = materialMap.get(m.id);
    if (!existing || new Date(m.updatedAt).getTime() >= new Date(existing.updatedAt).getTime()) {
      materialMap.set(m.id, { ...m, userId });
    }
  }

  // Grammar attempts: union deduplicated by id
  const gramAttemptMap = new Map<string, GrammarAttempt>();
  for (const a of remote.grammarAttempts ?? []) gramAttemptMap.set(a.id, { ...a, userId });
  for (const a of local.grammarAttempts ?? []) gramAttemptMap.set(a.id, { ...a, userId });

  // Grammar topic SRS: per topicId, latest updatedAt wins
  const gramSrsMap = new Map<string, GrammarTopicSrs>();
  for (const s of remote.grammarTopicSrs ?? []) {
    gramSrsMap.set(s.topicId, { ...s, id: `${userId}:${s.topicId}`, userId });
  }
  for (const s of local.grammarTopicSrs ?? []) {
    const existing = gramSrsMap.get(s.topicId);
    if (!existing || new Date(s.updatedAt).getTime() >= new Date(existing.updatedAt).getTime()) {
      gramSrsMap.set(s.topicId, { ...s, id: `${userId}:${s.topicId}`, userId });
    }
  }

  // Grammar mistakes: per questionId, latest lastWrongAt wins
  const gramMistakeMap = new Map<string, GrammarMistakeEntry>();
  for (const m of remote.grammarMistakes ?? []) {
    gramMistakeMap.set(m.questionId, { ...m, id: `${userId}:${m.questionId}`, userId });
  }
  for (const m of local.grammarMistakes ?? []) {
    const existing = gramMistakeMap.get(m.questionId);
    if (!existing || new Date(m.lastWrongAt).getTime() >= new Date(existing.lastWrongAt).getTime()) {
      gramMistakeMap.set(m.questionId, { ...m, id: `${userId}:${m.questionId}`, userId });
    }
  }

  return {
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    profile,
    settings,
    personalVocabulary: Array.from(vocabMap.values()),
    progress: Array.from(progMap.values()),
    dailyAssignments: Array.from(assignMap.values()),
    reviewLogs: Array.from(logMap.values()),
    mistakes: Array.from(mistakeMap.values()),
    studyMaterials: Array.from(materialMap.values()),
    grammarAttempts: Array.from(gramAttemptMap.values()),
    grammarTopicSrs: Array.from(gramSrsMap.values()),
    grammarMistakes: Array.from(gramMistakeMap.values()),
  };
}

export interface DriveSyncResult {
  ok: boolean;
  message: string;
  folderUrl?: string;
  syncedAt?: string;
}

/**
 * Syncs IndexedDB bidirectionally with Google Drive via Google Apps Script Web App.
 * Uses text/plain POST to avoid CORS preflight blocks on Apps Script redirects.
 */
export async function syncViaAppsScript(
  userId: string,
  config: GoogleDriveSyncConfig,
): Promise<DriveSyncResult> {
  const url = config.appsScriptUrl.trim();
  if (!url || !url.startsWith('https://script.google.com/')) {
    return { ok: false, message: '請填入正確的 Google Apps Script 網頁應用程式網址 (https://script.google.com/macros/s/.../exec)。' };
  }

  try {
    // 1. Pull remote JSON
    const pullUrl = config.appsScriptToken
      ? `${url}${url.includes('?') ? '&' : '?'}token=${encodeURIComponent(config.appsScriptToken)}`
      : url;

    const pullResp = await fetch(pullUrl, { method: 'GET' });
    if (!pullResp.ok) {
      return { ok: false, message: `無法讀取 Google 雲端硬碟資料 (HTTP ${pullResp.status})` };
    }
    const pullJson = (await pullResp.json()) as {
      ok: boolean;
      error?: string;
      folderUrl?: string;
      data?: BackupPayload | null;
    };

    if (!pullJson.ok) {
      return { ok: false, message: pullJson.error ?? '讀取 Google 雲端硬碟失敗。' };
    }

    // 2. Merge local + remote
    const localBackup = await exportFullBackup(userId);
    const merged = mergeBackupPayloads(localBackup, pullJson.data ?? null, userId);

    // 3. Apply merged result locally
    await restoreFullBackup(merged, userId);

    // 4. Push merged JSON back to Google Drive
    const pushResp = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        action: 'push',
        token: config.appsScriptToken,
        data: merged,
      }),
    });

    if (!pushResp.ok) {
      return { ok: false, message: `寫入 Google 雲端硬碟失敗 (HTTP ${pushResp.status})` };
    }
    const pushJson = (await pushResp.json()) as { ok: boolean; error?: string; folderUrl?: string };
    if (!pushJson.ok) {
      return { ok: false, message: pushJson.error ?? '寫入 Google 雲端硬碟失敗。' };
    }

    const syncedAt = new Date().toISOString();
    saveGoogleDriveConfig({
      ...config,
      mode: 'apps_script',
      folderUrl: pushJson.folderUrl || pullJson.folderUrl || config.folderUrl,
      lastSyncedAt: syncedAt,
    });

    return {
      ok: true,
      message: `已同步至 Google 雲端硬碟「${DRIVE_FOLDER_NAME}/${DRIVE_DB_FILENAME}」。`,
      folderUrl: pushJson.folderUrl || pullJson.folderUrl,
      syncedAt,
    };
  } catch (err) {
    return {
      ok: false,
      message: `Google 雲端硬碟連線失敗：${err instanceof Error ? err.message : String(err)}`,
    };
  }
}

// ============================================================================
// Option B: Direct Google Identity Services OAuth2 + Drive REST API v3
// ============================================================================
let cachedOAuthToken: { token: string; expiresAt: number } | null = null;

function loadGisScript(): Promise<void> {
  return new Promise((resolve, reject) => {
    if ((window as unknown as { google?: { accounts?: { oauth2?: unknown } } }).google?.accounts?.oauth2) {
      resolve();
      return;
    }
    const existing = document.querySelector('script[src="https://accounts.google.com/gsi/client"]');
    if (existing) {
      existing.addEventListener('load', () => resolve());
      existing.addEventListener('error', () => reject(new Error('無法載入 Google 登入腳本')));
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('無法載入 Google 登入腳本（請確認網路連線）'));
    document.head.appendChild(script);
  });
}

async function requestDriveAccessToken(clientId: string, interactive: boolean): Promise<string> {
  if (cachedOAuthToken && Date.now() < cachedOAuthToken.expiresAt - 60000) {
    return cachedOAuthToken.token;
  }
  await loadGisScript();
  const g = (window as unknown as {
    google: {
      accounts: {
        oauth2: {
          initTokenClient: (cfg: {
            client_id: string;
            scope: string;
            callback: (resp: { access_token?: string; expires_in?: number; error?: string }) => void;
          }) => { requestAccessToken: (opts?: { prompt?: string }) => void };
        };
      };
    };
  }).google;

  return new Promise((resolve, reject) => {
    const client = g.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: 'https://www.googleapis.com/auth/drive.file',
      callback: (resp) => {
        if (resp.error || !resp.access_token) {
          reject(new Error(resp.error || 'Google 授權已取消'));
          return;
        }
        cachedOAuthToken = {
          token: resp.access_token,
          expiresAt: Date.now() + (resp.expires_in ?? 3500) * 1000,
        };
        resolve(resp.access_token);
      },
    });
    client.requestAccessToken({ prompt: interactive ? '' : 'none' });
  });
}

async function findOrCreateDriveFolderOAuth(token: string): Promise<string> {
  const q = encodeURIComponent(
    `name='${DRIVE_FOLDER_NAME}' and mimeType='application/vnd.google-apps.folder' and trashed=false`,
  );
  const search = await fetch(`https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name)`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = (await search.json()) as { files?: Array<{ id: string }> };
  if (data.files && data.files.length > 0) {
    return data.files[0].id;
  }

  const created = await fetch('https://www.googleapis.com/drive/v3/files', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name: DRIVE_FOLDER_NAME,
      mimeType: 'application/vnd.google-apps.folder',
    }),
  });
  const createdJson = (await created.json()) as { id: string };
  return createdJson.id;
}

export async function syncViaGoogleOAuth(
  userId: string,
  config: GoogleDriveSyncConfig,
  interactive: boolean = true,
): Promise<DriveSyncResult> {
  const clientId = config.googleClientId.trim();
  if (!clientId) {
    return { ok: false, message: '請先填入 Google OAuth Client ID，或改用更簡單的 Apps Script 同步網址。' };
  }

  try {
    const token = await requestDriveAccessToken(clientId, interactive);
    const folderId = await findOrCreateDriveFolderOAuth(token);

    const fileQuery = encodeURIComponent(
      `name='${DRIVE_DB_FILENAME}' and '${folderId}' in parents and trashed=false`,
    );
    const listResp = await fetch(`https://www.googleapis.com/drive/v3/files?q=${fileQuery}&fields=files(id,name)`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const listJson = (await listResp.json()) as { files?: Array<{ id: string }> };
    let fileId = listJson.files?.[0]?.id ?? null;

    let remoteData: BackupPayload | null = null;
    if (fileId) {
      const dl = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (dl.ok) {
        remoteData = (await dl.json()) as BackupPayload;
      }
    }

    const localBackup = await exportFullBackup(userId);
    const merged = mergeBackupPayloads(localBackup, remoteData, userId);
    await restoreFullBackup(merged, userId);

    const content = JSON.stringify(merged, null, 2);

    if (fileId) {
      await fetch(`https://www.googleapis.com/upload/drive/v3/files/${fileId}?uploadType=media`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: content,
      });
    } else {
      const boundary = 'toeic_sync_boundary_2027';
      const multipartBody =
        `--${boundary}\r\n` +
        `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
        JSON.stringify({ name: DRIVE_DB_FILENAME, parents: [folderId], mimeType: 'application/json' }) +
        `\r\n--${boundary}\r\n` +
        `Content-Type: application/json\r\n\r\n` +
        content +
        `\r\n--${boundary}--`;

      const up = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': `multipart/related; boundary=${boundary}`,
        },
        body: multipartBody,
      });
      const upJson = (await up.json()) as { id?: string };
      fileId = upJson.id ?? null;
    }

    const folderUrl = `https://drive.google.com/drive/folders/${folderId}`;
    const syncedAt = new Date().toISOString();
    saveGoogleDriveConfig({
      ...config,
      mode: 'oauth',
      folderUrl,
      lastSyncedAt: syncedAt,
    });

    return {
      ok: true,
      message: `已透過 Google 帳號同步至「${DRIVE_FOLDER_NAME}/${DRIVE_DB_FILENAME}」。`,
      folderUrl,
      syncedAt,
    };
  } catch (err) {
    return {
      ok: false,
      message: `Google Drive OAuth 同步失敗：${err instanceof Error ? err.message : String(err)}`,
    };
  }
}
