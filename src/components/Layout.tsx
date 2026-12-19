import React from 'react';
import {
  BarChart3,
  BookMarked,
  BookOpen,
  ClipboardCheck,
  Cloud,
  CloudOff,
  GraduationCap,
  Home,
  Layers,
  Plus,
  RefreshCw,
  Settings,
} from 'lucide-react';
import { AppView } from '../types/models';
import { useApp } from '../context/AppContext';

const NAV_ITEMS: Array<{
  id: AppView;
  label: string;
  shortLabel: string;
  icon: React.FC<{ className?: string }>;
  mobileBottom?: boolean;
}> = [
  { id: 'today', label: '今日學習', shortLabel: '今日', icon: Home, mobileBottom: true },
  { id: 'flashcards', label: '單字記憶', shortLabel: '字卡', icon: Layers, mobileBottom: true },
  { id: 'grammar', label: '文法教學', shortLabel: '文法', icon: GraduationCap, mobileBottom: true },
  { id: 'materials', label: '空中英語教材', shortLabel: '教材', icon: BookMarked, mobileBottom: true },
  { id: 'vocabulary', label: '單字庫', shortLabel: '字庫', icon: BookOpen, mobileBottom: true },
  { id: 'practice', label: '實戰測驗', shortLabel: '測驗', icon: ClipboardCheck, mobileBottom: true },
  { id: 'analytics', label: '學習分析', shortLabel: '分析', icon: BarChart3, mobileBottom: false },
  { id: 'settings', label: '設定', shortLabel: '設定', icon: Settings, mobileBottom: false },
];

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    activeView,
    setActiveView,
    openQuickAdd,
    metrics,
    syncStatus,
    syncing,
    driveConfig,
    driveSyncing,
    triggerSync,
    toastMessage,
  } = useApp();

  const remainingNew = Math.max(0, metrics.todayNewTarget - metrics.todayNewDone);
  const isCloudConnected = syncStatus.authenticated || (driveConfig.mode !== 'none' && Boolean(driveConfig.appsScriptUrl || driveConfig.googleClientId));
  const isBusySyncing = syncing || driveSyncing;

  return (
    <div className="min-h-screen flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 surface-card border-r border-t-0 border-b-0 border-l-0 z-30">
        <div className="px-6 py-6 flex items-center justify-between">
          <div>
            <div className="text-xs font-semibold tracking-[0.2em] text-emerald-600 dark:text-emerald-400">
              TOEIC
            </div>
            <div className="text-base font-semibold text-primary-theme mt-0.5">
              多益學習中心
            </div>
          </div>
          <button
            onClick={triggerSync}
            disabled={isBusySyncing}
            title={syncStatus.online ? '同步資料' : '目前為離線模式'}
            className="p-2 rounded-lg hover:bg-black/5 dark:hover:bg-white/5 text-secondary-theme transition-colors cursor-pointer"
            aria-label="同步學習進度"
          >
            {isBusySyncing ? (
              <RefreshCw className="w-4 h-4 animate-spin text-emerald-500" />
            ) : syncStatus.online ? (
              <Cloud className={`w-4 h-4 ${isCloudConnected ? 'text-emerald-500' : 'text-secondary-theme'}`} />
            ) : (
              <CloudOff className="w-4 h-4 text-amber-500" />
            )}
          </button>
        </div>

        <div className="px-3 pb-3">
          <button
            type="button"
            onClick={() => openQuickAdd()}
            className="w-full btn-primary-accent rounded-xl py-2.5 px-3 text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>快速新增單字／片語</span>
          </button>
        </div>

        <nav className="flex-1 px-3 space-y-1" aria-label="主導覽">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            const badge =
              item.id === 'flashcards' && (remainingNew > 0 || metrics.dueCount > 0)
                ? remainingNew + metrics.dueCount
                : null;
            return (
              <button
                key={item.id}
                onClick={() => setActiveView(item.id)}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                  active
                    ? 'bg-emerald-600/12 text-emerald-600 dark:text-emerald-400'
                    : 'text-secondary-theme hover:bg-black/5 dark:hover:bg-white/5 hover:text-primary-theme'
                }`}
                aria-current={active ? 'page' : undefined}
              >
                <span className="flex items-center gap-3">
                  <Icon className="w-4 h-4" />
                  {item.label}
                </span>
                {badge !== null && (
                  <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-600/15 text-emerald-600 dark:text-emerald-400 font-semibold">
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[var(--border-subtle)] text-xs text-muted-theme space-y-1">
          <div className="flex items-center justify-between">
            <span>同步狀態</span>
            <span className={syncStatus.online ? 'text-emerald-500' : 'text-amber-500'}>
              {!syncStatus.online
                ? '離線本機儲存'
                : driveConfig.mode !== 'none' && (driveConfig.appsScriptUrl || driveConfig.googleClientId)
                  ? 'Google 雲端硬碟'
                  : syncStatus.authenticated
                    ? 'Supabase 雲端'
                    : '本機模式'}
            </span>
          </div>
          {syncStatus.pendingCount > 0 && (
            <div className="text-amber-500">待同步紀錄：{syncStatus.pendingCount} 筆</div>
          )}
          <div className="flex items-center justify-between pt-1 opacity-75">
            <span>版本</span>
            <span className="font-mono">v1.5.1</span>
          </div>
        </div>
      </aside>

      {/* Mobile / Tablet Top Header */}
      <header className="lg:hidden sticky top-0 z-30 backdrop-blur-md bg-[var(--bg-canvas)]/90 border-b border-[var(--border-subtle)] pt-safe">
        <div className="max-w-3xl mx-auto px-4 h-12 flex items-center justify-between">
          <button
            onClick={() => setActiveView('today')}
            className="text-sm font-semibold tracking-[0.18em] text-primary-theme"
          >
            TOEIC
          </button>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => openQuickAdd()}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600/15 text-emerald-500 text-xs font-medium mr-1 cursor-pointer"
              aria-label="快速新增單字"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>快加單字</span>
            </button>
            {!syncStatus.online && (
              <span className="text-xs px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-500 mr-1">
                離線
              </span>
            )}
            <button
              onClick={() => setActiveView('analytics')}
              className={`p-2 rounded-lg transition-colors ${
                activeView === 'analytics'
                  ? 'text-emerald-500 bg-emerald-500/10'
                  : 'text-secondary-theme hover:text-primary-theme'
              }`}
              aria-label="學習分析"
            >
              <BarChart3 className="w-5 h-5" />
            </button>
            <button
              onClick={() => setActiveView('settings')}
              className={`p-2 rounded-lg transition-colors ${
                activeView === 'settings'
                  ? 'text-emerald-500 bg-emerald-500/10'
                  : 'text-secondary-theme hover:text-primary-theme'
              }`}
              aria-label="開啟設定"
            >
              <Settings className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 lg:pl-64 pb-24 lg:pb-10">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-8">
          {children}
        </div>
      </main>

      {/* Mobile Bottom Navigation (5 primary tabs, Settings in top-right like mockup) */}
      <nav
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 surface-card border-t border-b-0 border-l-0 border-r-0 pb-safe"
        aria-label="底部導覽"
      >
        <div className="max-w-xl mx-auto grid grid-cols-6 h-15">
          {NAV_ITEMS.filter((i) => i.mobileBottom).map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveView(item.id)}
                className={`flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
                  active ? 'text-emerald-600 dark:text-emerald-400' : 'text-secondary-theme'
                }`}
                aria-current={active ? 'page' : undefined}
              >
                <Icon className="w-5 h-5" />
                <span>{item.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Toast Notification */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 lg:bottom-6 right-4 left-4 sm:left-auto sm:max-w-sm z-50 surface-elevated shadow-xl rounded-xl px-4 py-3 text-sm text-primary-theme border border-[var(--border-strong)]"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
};
