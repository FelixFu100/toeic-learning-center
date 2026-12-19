import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  CheckCircle2,
  Cloud,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  HardDrive,
  LogOut,
  Moon,
  RefreshCw,
  Sparkles,
  Sun,
  Upload,
  Volume2,
  XCircle,
} from 'lucide-react';
import appsScriptSource from '../../google-drive/Code.gs?raw';
import { useApp } from '../context/AppContext';
import { AvailableEnglishVoice, speechService } from '../services/speechService';
import { inspectPushCapabilities, subscribeWebPush } from '../services/pushService';
import { exportFullBackup, restoreFullBackup } from '../services/importExportService';
import { getExamCountdownDays, getTaipeiDateString } from '../utils/date';
import { BackupPayload } from '../types/models';
import { isSupabaseConfigured } from '../services/supabaseClient';
import { sanitizeGeminiApiKey, testGeminiApiKey } from '../services/geminiClient';

export const SettingsView: React.FC = () => {
  const {
    userId,
    authEmail,
    profile,
    settings,
    syncStatus,
    syncing,
    driveConfig,
    driveSyncing,
    updateDriveConfig,
    triggerDriveSync,
    updateProfile,
    updateSettings,
    triggerSync,
    signInWithEmail,
    signUpWithEmail,
    signOutAccount,
    refreshAllData,
    showToast,
  } = useApp();

  const [driveTab, setDriveTab] = useState<'apps_script' | 'oauth'>(
    driveConfig.mode === 'oauth' ? 'oauth' : 'apps_script',
  );
  const [driveMsg, setDriveMsg] = useState<string | null>(null);
  const [showGeminiKey, setShowGeminiKey] = useState(false);
  const [geminiTestState, setGeminiTestState] = useState<{
    testing: boolean;
    ok?: boolean;
    message?: string;
  }>({ testing: false });

  const [voices, setVoices] = useState<AvailableEnglishVoice[]>([]);
  const [speechTestErr, setSpeechTestErr] = useState<string | null>(null);
  const [pushMessage, setPushMessage] = useState<string | null>(null);
  const [pushLoading, setPushLoading] = useState(false);

  // Supabase Auth form
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [authMsg, setAuthMsg] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  const pushCap = useMemo(() => inspectPushCapabilities(), []);

  useEffect(() => {
    const loadVoices = () => {
      setVoices(speechService.getEnglishVoices(settings.speechAccent));
    };
    loadVoices();
    return speechService.onVoicesChanged(loadVoices);
  }, [settings.speechAccent]);

  const countdownDays = getExamCountdownDays(profile.examDate);
  const projectedExamWords = settings.dailyNewWordsTarget * countdownDays;
  const projectedRetained = Math.round(projectedExamWords * 0.8);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthBusy(true);
    setAuthMsg(null);
    const res =
      authMode === 'login'
        ? await signInWithEmail(emailInput.trim(), passwordInput)
        : await signUpWithEmail(emailInput.trim(), passwordInput);
    setAuthMsg(res.message);
    setAuthBusy(false);
    if (res.ok) {
      setPasswordInput('');
    }
  };

  const handleTestSpeech = async () => {
    setSpeechTestErr(null);
    const res = await speechService.speak('The company will reimburse your travel expenses.', {
      accent: settings.speechAccent,
      rate: settings.speechRate,
      voiceUri: settings.speechVoiceUri || undefined,
      fallbackTtsEndpoint: settings.fallbackTtsEndpoint || undefined,
    });
    if (!res.ok && res.error) {
      setSpeechTestErr(res.error);
    }
  };

  const handleEnablePush = async () => {
    setPushLoading(true);
    setPushMessage(null);
    const res = await subscribeWebPush(userId);
    setPushMessage(res.message);
    setPushLoading(false);
  };

  const handleExportBackup = async () => {
    const payload = await exportFullBackup(userId);
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `toeic-learning-backup-${getTaipeiDateString()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('已匯出完整學習紀錄備份檔 (JSON)。');
  };

  const handleRestoreBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as BackupPayload;
      const res = await restoreFullBackup(parsed, userId);
      await refreshAllData();
      showToast(`還原完成：恢復 ${res.restoredProgress} 筆學習進度與 ${res.restoredVocab} 個個人單字。`);
    } catch (err) {
      showToast(`備份還原失敗：${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const handleDriveSyncNow = async () => {
    setDriveMsg(null);
    updateDriveConfig({ mode: driveTab });
    const res = await triggerDriveSync(true);
    setDriveMsg(res.message);
    if (res.ok) {
      showToast(res.message);
    }
  };

  const handleTestGeminiKey = async () => {
    setGeminiTestState({ testing: true });
    const res = await testGeminiApiKey(settings.geminiApiKey ?? '');
    setGeminiTestState({ testing: false, ok: res.ok, message: res.message });
    if (res.ok) showToast(res.message);
  };

  const handleCopyAppsScript = async () => {
    try {
      await navigator.clipboard.writeText(appsScriptSource);
      showToast('已複製 Google Apps Script (Code.gs) 程式碼！');
    } catch {
      showToast('無法自動複製，請從 GitHub 專案中的 google-drive/Code.gs 取得。');
    }
  };

  return (
    <div className="space-y-6 max-w-2xl mx-auto">
      <div>
        <h1 className="text-2xl font-semibold text-primary-theme">設定</h1>
        <p className="text-xs text-secondary-theme mt-1">
          管理考試目標、每日單字量、語音播放、Google 雲端硬碟資料庫同步與每日推播通知。
        </p>
      </div>

      {/* 0. Google Drive Cloud Database Sync */}
      <section className="surface-card rounded-2xl p-5 space-y-4 border-emerald-500/30">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-primary-theme flex items-center gap-2">
            <HardDrive className="w-4 h-4 text-emerald-500" />
            Google 雲端硬碟資料庫同步（免費・跨裝置）
          </h2>
          <button
            type="button"
            onClick={handleDriveSyncNow}
            disabled={driveSyncing}
            className="btn-primary-accent px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${driveSyncing ? 'animate-spin' : ''}`} />
            {driveSyncing ? '同步中…' : '立即同步'}
          </button>
        </div>

        <div className="surface-elevated rounded-xl p-3.5 text-xs space-y-1.5">
          <div className="flex justify-between gap-2">
            <span className="text-secondary-theme">雲端資料夾與資料庫</span>
            <span className="font-mono text-primary-theme">
              {driveConfig.folderName}/toeic-learning-db.json
            </span>
          </div>
          {driveConfig.lastSyncedAt && (
            <div className="flex justify-between gap-2">
              <span className="text-secondary-theme">最近同步時間</span>
              <span className="text-emerald-500">
                {new Date(driveConfig.lastSyncedAt).toLocaleString('zh-TW')}
              </span>
            </div>
          )}
          {driveConfig.folderUrl && (
            <div className="pt-1">
              <a
                href={driveConfig.folderUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-emerald-500 hover:underline"
              >
                開啟 Google 雲端硬碟資料夾
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          )}
        </div>

        <div className="flex gap-2 text-xs">
          <button
            type="button"
            onClick={() => {
              setDriveTab('apps_script');
              if (driveConfig.appsScriptUrl) updateDriveConfig({ mode: 'apps_script' });
            }}
            className={`px-3 py-1.5 rounded-lg cursor-pointer ${
              driveTab === 'apps_script'
                ? 'bg-emerald-600/15 text-emerald-500 font-medium border border-emerald-500/30'
                : 'surface-elevated text-secondary-theme'
            }`}
          >
            方式 A：Apps Script 同步網址（推薦・免設定）
          </button>
          <button
            type="button"
            onClick={() => {
              setDriveTab('oauth');
              if (driveConfig.googleClientId) updateDriveConfig({ mode: 'oauth' });
            }}
            className={`px-3 py-1.5 rounded-lg cursor-pointer ${
              driveTab === 'oauth'
                ? 'bg-emerald-600/15 text-emerald-500 font-medium border border-emerald-500/30'
                : 'surface-elevated text-secondary-theme'
            }`}
          >
            方式 B：Google OAuth 2.0
          </button>
        </div>

        {driveTab === 'apps_script' ? (
          <div className="space-y-3">
            <div className="text-xs text-secondary-theme leading-relaxed space-y-1">
              <p>
                將專屬同步腳本部署於您的 Google 帳號，會自動建立 <strong className="text-primary-theme">TOEIC Learning Center</strong> 資料夾並以雙向合併方式同步 Android 平板、iPhone 與 MacBook 的進度：
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleCopyAppsScript}
                  className="surface-elevated px-3 py-1.5 rounded-lg text-xs text-primary-theme inline-flex items-center gap-1.5 hover:border-emerald-500/40 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5 text-emerald-500" />
                  一鍵複製 Code.gs 同步腳本
                </button>
                <a
                  href="https://script.google.com/home/start"
                  target="_blank"
                  rel="noreferrer"
                  className="surface-elevated px-3 py-1.5 rounded-lg text-xs text-emerald-500 inline-flex items-center gap-1 hover:underline"
                >
                  前往 Google Apps Script
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>

            <div>
              <label className="block text-xs text-secondary-theme mb-1">
                Apps Script 網頁應用程式網址（所有裝置貼上同一組網址即可自動同步）
              </label>
              <input
                type="url"
                value={driveConfig.appsScriptUrl}
                onChange={(e) =>
                  updateDriveConfig({
                    appsScriptUrl: e.target.value,
                    mode: e.target.value.trim() ? 'apps_script' : 'none',
                  })
                }
                placeholder="https://script.google.com/macros/s/xxxxx/exec"
                className="w-full rounded-xl surface-elevated px-3 py-2 text-xs font-mono text-primary-theme"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-secondary-theme mb-1">同步密鑰（選填，對應 Code.gs 的 SYNC_TOKEN）</label>
                <input
                  type="password"
                  value={driveConfig.appsScriptToken}
                  onChange={(e) => updateDriveConfig({ appsScriptToken: e.target.value })}
                  placeholder="若腳本未設密鑰則留空"
                  className="w-full rounded-xl surface-elevated px-3 py-2 text-xs text-primary-theme"
                />
              </div>
              <label className="flex items-center justify-between surface-elevated rounded-xl px-3.5 py-2 text-xs cursor-pointer self-end h-[34px]">
                <span className="text-primary-theme">每次背完單字自動同步至雲端硬碟</span>
                <input
                  type="checkbox"
                  checked={driveConfig.autoSync}
                  onChange={(e) => updateDriveConfig({ autoSync: e.target.checked })}
                  className="accent-emerald-600"
                />
              </label>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-xs text-secondary-theme leading-relaxed">
              若您已在 Google Cloud Console 建立 OAuth 2.0 Web Client ID，可填入下方直接使用 Google 帳號登入並透過 Drive API v3 同步。
            </p>
            <div>
              <label className="block text-xs text-secondary-theme mb-1">Google OAuth Client ID</label>
              <input
                type="text"
                value={driveConfig.googleClientId}
                onChange={(e) =>
                  updateDriveConfig({
                    googleClientId: e.target.value,
                    mode: e.target.value.trim() ? 'oauth' : 'none',
                  })
                }
                placeholder="1234567890-xxxx.apps.googleusercontent.com"
                className="w-full rounded-xl surface-elevated px-3 py-2 text-xs font-mono text-primary-theme"
              />
            </div>
          </div>
        )}

        {driveMsg && (
          <div className="rounded-xl p-3 surface-elevated text-xs text-primary-theme">
            {driveMsg}
          </div>
        )}
      </section>

      {/* 0.5 Optional Free Gemini AI Key for Screenshot OCR & Expert Word Enrichment */}
      <section className="surface-card rounded-2xl p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-primary-theme flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-emerald-500" />
            AI 智慧單字補全與空中英語截圖解析（選配免費 Gemini API Key）
          </h2>
          <a
            href="https://aistudio.google.com/apikey"
            target="_blank"
            rel="noreferrer"
            className="text-xs text-emerald-500 hover:underline inline-flex items-center gap-1 shrink-0"
          >
            免費取得 Key
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
        <p className="text-xs text-secondary-theme leading-relaxed">
          未填寫時，「快速新增單字」仍會透過免費線上字典與翻譯 API 自動補齊音標、詞性、中文與例句。若填入免費額度 Google AI Studio Gemini API Key，即可升級為「多益專家級補全」並解鎖 **空中英語教室截圖一鍵 AI 辨識（自動提取項目名稱、內文、單字、句型與應用）**。金鑰僅保存於您的本機與私人雲端硬碟資料庫，絕不上傳至 GitHub。
        </p>
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <input
              type={showGeminiKey ? 'text' : 'password'}
              value={settings.geminiApiKey ?? ''}
              onChange={(e) => {
                updateSettings({ geminiApiKey: sanitizeGeminiApiKey(e.target.value) });
                setGeminiTestState({ testing: false });
              }}
              placeholder="貼上 Gemini API Key（AQ.... 或 AIza...，選填）"
              className="w-full rounded-xl surface-elevated pl-3 pr-9 py-2 text-xs font-mono text-primary-theme"
            />
            <button
              type="button"
              onClick={() => setShowGeminiKey((v) => !v)}
              title={showGeminiKey ? '隱藏金鑰' : '顯示金鑰'}
              aria-label={showGeminiKey ? '隱藏金鑰' : '顯示金鑰'}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-secondary-theme hover:text-primary-theme cursor-pointer"
            >
              {showGeminiKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            </button>
          </div>
          <button
            type="button"
            onClick={handleTestGeminiKey}
            disabled={geminiTestState.testing || !settings.geminiApiKey?.trim()}
            className="surface-elevated px-3.5 py-2 rounded-xl text-xs font-medium text-emerald-500 hover:border-emerald-500/40 disabled:opacity-40 cursor-pointer whitespace-nowrap"
          >
            {geminiTestState.testing ? '測試中…' : '測試 Gemini Key'}
          </button>
        </div>
        {geminiTestState.message && (
          <div
            className={`rounded-xl p-3 text-xs leading-relaxed whitespace-pre-line border ${
              geminiTestState.ok
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-500'
                : 'bg-amber-500/10 border-amber-500/30 text-amber-500'
            }`}
          >
            {geminiTestState.message}
          </div>
        )}
      </section>

      {/* 1. Account & Cloud Sync (Supabase optional) */}
      <section className="surface-card rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-primary-theme flex items-center gap-2">
            <Cloud className="w-4 h-4 text-emerald-500" />
            帳號與跨裝置雲端同步（Supabase）
          </h2>
          <button
            type="button"
            onClick={triggerSync}
            disabled={syncing}
            className="surface-elevated px-3 py-1.5 rounded-lg text-xs text-primary-theme inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin text-emerald-500' : ''}`} />
            立即同步
          </button>
        </div>

        <div className="surface-elevated rounded-xl p-3.5 text-xs space-y-1">
          <div className="flex justify-between">
            <span className="text-secondary-theme">目前模式</span>
            <span className="font-medium text-primary-theme">
              {authEmail ? `已登入 (${authEmail})` : isSupabaseConfigured ? '本機模式（未登入）' : '本機離線模式（IndexedDB）'}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-secondary-theme">待同步佇列</span>
            <span className="text-primary-theme tabular-nums">{syncStatus.pendingCount} 筆</span>
          </div>
          {syncStatus.lastSyncedAt && (
            <div className="flex justify-between">
              <span className="text-secondary-theme">最近同步</span>
              <span className="text-muted-theme">{new Date(syncStatus.lastSyncedAt).toLocaleString('zh-TW')}</span>
            </div>
          )}
        </div>

        {!isSupabaseConfigured ? (
          <p className="text-xs text-secondary-theme leading-relaxed">
            目前所有學習紀錄皆安全保存於本機 IndexedDB，重開 App 不會遺失。若要啟用 Lenovo 平板、iPhone 與 MacBook 跨裝置同步，請依{' '}
            <code className="font-mono">README.md</code> 建立免費 Supabase 專案並在 <code className="font-mono">.env</code> 填入{' '}
            <code className="font-mono">VITE_SUPABASE_URL</code> 與 <code className="font-mono">VITE_SUPABASE_ANON_KEY</code>。
          </p>
        ) : authEmail ? (
          <button
            type="button"
            onClick={signOutAccount}
            className="surface-elevated px-4 py-2 rounded-xl text-xs text-rose-500 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            登出帳號
          </button>
        ) : (
          <form onSubmit={handleAuthSubmit} className="space-y-3">
            <div className="flex gap-2 text-xs">
              <button
                type="button"
                onClick={() => setAuthMode('login')}
                className={`px-3 py-1.5 rounded-lg cursor-pointer ${
                  authMode === 'login' ? 'bg-emerald-600/15 text-emerald-500 font-medium' : 'surface-elevated text-secondary-theme'
                }`}
              >
                登入既有帳號
              </button>
              <button
                type="button"
                onClick={() => setAuthMode('signup')}
                className={`px-3 py-1.5 rounded-lg cursor-pointer ${
                  authMode === 'signup' ? 'bg-emerald-600/15 text-emerald-500 font-medium' : 'surface-elevated text-secondary-theme'
                }`}
              >
                註冊新帳號
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="email"
                required
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                placeholder="Email 信箱"
                className="rounded-xl surface-elevated px-3 py-2 text-xs text-primary-theme"
              />
              <input
                type="password"
                required
                minLength={6}
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                placeholder="密碼（至少 6 碼）"
                className="rounded-xl surface-elevated px-3 py-2 text-xs text-primary-theme"
              />
            </div>
            <button
              type="submit"
              disabled={authBusy}
              className="btn-primary-accent px-4 py-2 rounded-xl text-xs font-medium cursor-pointer"
            >
              {authBusy ? '處理中…' : authMode === 'login' ? '登入並同步本機紀錄' : '建立帳號'}
            </button>
            {authMsg && <p className="text-xs text-secondary-theme">{authMsg}</p>}
          </form>
        )}
      </section>

      {/* 2. Exam Target & Daily Quota */}
      <section className="surface-card rounded-2xl p-5 space-y-4">
        <h2 className="text-sm font-semibold text-primary-theme">考試目標與每日新單字配額</h2>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs text-secondary-theme mb-1">TOEIC 考試日期</label>
            <input
              type="date"
              value={profile.examDate}
              onChange={(e) => updateProfile({ examDate: e.target.value })}
              className="w-full rounded-xl surface-elevated px-3 py-2 text-sm text-primary-theme"
            />
          </div>
          <div>
            <label className="block text-xs text-secondary-theme mb-1">目標分數</label>
            <input
              type="number"
              min={500}
              max={990}
              step={10}
              value={profile.targetScore}
              onChange={(e) => updateProfile({ targetScore: Number(e.target.value) })}
              className="w-full rounded-xl surface-elevated px-3 py-2 text-sm text-primary-theme"
            />
          </div>
          <div>
            <label className="block text-xs text-secondary-theme mb-1">目前程度估計</label>
            <input
              type="number"
              min={400}
              max={950}
              step={10}
              value={profile.currentLevelEstimate}
              onChange={(e) => updateProfile({ currentLevelEstimate: Number(e.target.value) })}
              className="w-full rounded-xl surface-elevated px-3 py-2 text-sm text-primary-theme"
            />
          </div>
        </div>

        <div className="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
          <div className="flex items-center justify-between">
            <label className="text-xs text-secondary-theme">每日新單字數量（預設 20 個）</label>
            <span className="text-sm font-semibold text-emerald-500 tabular-nums">
              {settings.dailyNewWordsTarget} 個 / 天
            </span>
          </div>
          <input
            type="range"
            min={10}
            max={50}
            step={5}
            value={settings.dailyNewWordsTarget}
            onChange={(e) => updateSettings({ dailyNewWordsTarget: Number(e.target.value) })}
            className="w-full accent-emerald-600"
          />
          <div className="grid grid-cols-3 gap-2 text-center pt-1">
            <div className="surface-elevated rounded-lg p-2">
              <div className="text-[11px] text-muted-theme">考前累積（{countdownDays}天）</div>
              <div className="text-sm font-semibold text-primary-theme tabular-nums">{projectedExamWords.toLocaleString()}</div>
            </div>
            <div className="surface-elevated rounded-lg p-2">
              <div className="text-[11px] text-muted-theme">假設 80% 保留</div>
              <div className="text-sm font-semibold text-emerald-500 tabular-nums">{projectedRetained.toLocaleString()}</div>
            </div>
            <div className="surface-elevated rounded-lg p-2">
              <div className="text-[11px] text-muted-theme">30 天累積</div>
              <div className="text-sm font-semibold text-primary-theme tabular-nums">{(settings.dailyNewWordsTarget * 30).toLocaleString()}</div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. In-App Speech Settings */}
      <section className="surface-card rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-primary-theme flex items-center gap-2">
            <Volume2 className="w-4 h-4 text-emerald-500" />
            App 內英文語音播放（Web Speech API）
          </h2>
          <button
            type="button"
            onClick={handleTestSpeech}
            className="surface-elevated px-3 py-1.5 rounded-lg text-xs text-emerald-500 hover:border-emerald-500/40 cursor-pointer"
          >
            試聽發音
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs text-secondary-theme mb-1">英語口音</label>
            <select
              value={settings.speechAccent}
              onChange={(e) =>
                updateSettings({
                  speechAccent: e.target.value as 'en-US' | 'en-GB',
                  speechVoiceUri: '',
                })
              }
              className="w-full rounded-xl surface-elevated px-3 py-2 text-xs text-primary-theme"
            >
              <option value="en-US">美式英文 (en-US)</option>
              <option value="en-GB">英式英文 (en-GB)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs text-secondary-theme mb-1">裝置英文語音（偵測到 {voices.length} 個）</label>
            <select
              value={settings.speechVoiceUri}
              onChange={(e) => updateSettings({ speechVoiceUri: e.target.value })}
              className="w-full rounded-xl surface-elevated px-3 py-2 text-xs text-primary-theme"
            >
              <option value="">自動選擇最佳英文語音</option>
              {voices.map((v) => (
                <option key={v.voiceURI} value={v.voiceURI}>
                  {v.name} ({v.lang})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-secondary-theme">朗讀語速（0.65x – 1.25x，預設 0.85x）</span>
            <span className="font-mono font-semibold text-primary-theme">{settings.speechRate.toFixed(2)}x</span>
          </div>
          <input
            type="range"
            min={0.65}
            max={1.25}
            step={0.05}
            value={settings.speechRate}
            onChange={(e) => updateSettings({ speechRate: Number(e.target.value) })}
            className="w-full accent-emerald-600"
          />
        </div>

        <div className="flex flex-col sm:flex-row gap-3 pt-1">
          <label className="flex items-center justify-between flex-1 surface-elevated rounded-xl px-3.5 py-2.5 text-xs cursor-pointer">
            <span className="text-primary-theme">顯示 IPA 國際音標</span>
            <input
              type="checkbox"
              checked={settings.showIpa}
              onChange={(e) => updateSettings({ showIpa: e.target.checked })}
              className="accent-emerald-600"
            />
          </label>
          <label className="flex items-center justify-between flex-1 surface-elevated rounded-xl px-3.5 py-2.5 text-xs cursor-pointer">
            <span className="text-primary-theme">切卡自動播放（預設關閉）</span>
            <input
              type="checkbox"
              checked={settings.autoPlayAudio}
              onChange={(e) => updateSettings({ autoPlayAudio: e.target.checked })}
              className="accent-emerald-600"
            />
          </label>
        </div>

        <div>
          <label className="block text-xs text-secondary-theme mb-1">選用：雲端 TTS 備援音訊端點（若裝置無英文語音時啟用）</label>
          <input
            type="url"
            value={settings.fallbackTtsEndpoint}
            onChange={(e) => updateSettings({ fallbackTtsEndpoint: e.target.value })}
            placeholder="留空則完全使用裝置內建 Web Speech API"
            className="w-full rounded-xl surface-elevated px-3 py-2 text-xs text-primary-theme"
          />
        </div>

        {speechTestErr && (
          <div className="rounded-xl p-3 bg-amber-500/10 border border-amber-500/30 text-xs text-amber-500">
            {speechTestErr}
          </div>
        )}
      </section>

      {/* 4. Theme */}
      <section className="surface-card rounded-2xl p-5 space-y-3">
        <h2 className="text-sm font-semibold text-primary-theme">外觀主題</h2>
        <div className="grid grid-cols-3 gap-2">
          {(
            [
              { id: 'dark', label: '深色模式', icon: Moon },
              { id: 'light', label: '淺色模式', icon: Sun },
              { id: 'system', label: '跟隨系統', icon: RefreshCw },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = settings.theme === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => updateSettings({ theme: t.id })}
                className={`py-2.5 px-3 rounded-xl text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                  active
                    ? 'bg-emerald-600/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/40'
                    : 'surface-elevated text-secondary-theme hover:text-primary-theme'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* 5. Push Notifications */}
      <section className="surface-card rounded-2xl p-5 space-y-4">
        <h2 className="text-sm font-semibold text-primary-theme flex items-center gap-2">
          <Bell className="w-4 h-4 text-emerald-500" />
          每日背景推播通知（Asia/Taipei）
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="surface-elevated rounded-xl p-3 space-y-2">
            <label className="flex items-center justify-between text-xs cursor-pointer">
              <span className="font-medium text-primary-theme">早安新單字提醒</span>
              <input
                type="checkbox"
                checked={settings.morningNotifyEnabled}
                onChange={(e) => updateSettings({ morningNotifyEnabled: e.target.checked })}
                className="accent-emerald-600"
              />
            </label>
            <input
              type="time"
              value={settings.morningNotifyTime}
              onChange={(e) => updateSettings({ morningNotifyTime: e.target.value })}
              className="w-full rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs text-primary-theme"
            />
          </div>

          <div className="surface-elevated rounded-xl p-3 space-y-2">
            <label className="flex items-center justify-between text-xs cursor-pointer">
              <span className="font-medium text-primary-theme">晚間未完成提醒（完成則自動取消）</span>
              <input
                type="checkbox"
                checked={settings.eveningNotifyEnabled}
                onChange={(e) => updateSettings({ eveningNotifyEnabled: e.target.checked })}
                className="accent-emerald-600"
              />
            </label>
            <input
              type="time"
              value={settings.eveningNotifyTime}
              onChange={(e) => updateSettings({ eveningNotifyTime: e.target.value })}
              className="w-full rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs text-primary-theme"
            />
          </div>
        </div>

        {/* Platform Web Push Capability Checklist */}
        <div className="surface-elevated rounded-xl p-3.5 space-y-1.5 text-xs">
          <div className="font-medium text-primary-theme mb-1">
            裝置推播支援檢查（目前平台：{pushCap.platformName}）
          </div>
          {[
            { ok: pushCap.isSecureContext, text: 'HTTPS 安全連線（或 localhost）' },
            { ok: pushCap.hasServiceWorker && pushCap.hasPushManager, text: 'Service Worker 與 Push API 支援' },
            {
              ok: !pushCap.iosNeedsHomeScreenInstall,
              text: pushCap.isIos
                ? 'iOS 已透過 Safari「加入主畫面」並從主畫面開啟 PWA'
                : '不需 iOS 主畫面限制（Android / macOS 皆支援）',
            },
            { ok: pushCap.hasVapidKey, text: '已配置伺服器 Web Push VAPID 金鑰' },
          ].map((row, idx) => (
            <div key={idx} className="flex items-center gap-2 text-secondary-theme">
              {row.ok ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
              ) : (
                <XCircle className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              )}
              <span>{row.text}</span>
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={handleEnablePush}
          disabled={pushLoading}
          className="btn-primary-accent px-4 py-2.5 rounded-xl text-xs font-medium cursor-pointer"
        >
          {pushLoading ? '註冊中…' : '授權並訂閱每日背景推播'}
        </button>

        {pushMessage && <p className="text-xs text-secondary-theme leading-relaxed">{pushMessage}</p>}
      </section>

      {/* 6. Backup & Restore */}
      <section className="surface-card rounded-2xl p-5 space-y-3">
        <h2 className="text-sm font-semibold text-primary-theme">完整資料備份與還原</h2>
        <p className="text-xs text-secondary-theme">
          匯出或還原所有個人單字、FSRS 記憶進度、每日學習紀錄與設定（JSON 格式）。更新 App 時不會清除任何學習資料。
        </p>
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={handleExportBackup}
            className="surface-elevated px-4 py-2 rounded-xl text-xs font-medium text-primary-theme inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-emerald-500" />
            匯出完整備份 (JSON)
          </button>
          <label className="surface-elevated px-4 py-2 rounded-xl text-xs font-medium text-primary-theme inline-flex items-center gap-1.5 cursor-pointer">
            <Upload className="w-3.5 h-3.5 text-sky-500" />
            還原備份檔案
            <input type="file" accept=".json" onChange={handleRestoreBackup} className="hidden" />
          </label>
        </div>
      </section>
    </div>
  );
};
