import React from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { Layout } from './components/Layout';
import { DashboardView } from './components/DashboardView';
import { FlashcardsView } from './components/FlashcardsView';
import { VocabularyView } from './components/VocabularyView';
import { PracticeView } from './components/PracticeView';
import { AnalyticsView } from './components/AnalyticsView';
import { SettingsView } from './components/SettingsView';

const AppRouter: React.FC = () => {
  const { ready, activeView } = useApp();

  if (!ready) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--bg-canvas)] text-secondary-theme text-sm">
        正在載入 TOEIC Learning Center…
      </div>
    );
  }

  return (
    <Layout>
      {activeView === 'today' && <DashboardView />}
      {activeView === 'flashcards' && <FlashcardsView />}
      {activeView === 'vocabulary' && <VocabularyView />}
      {activeView === 'practice' && <PracticeView />}
      {activeView === 'analytics' && <AnalyticsView />}
      {activeView === 'settings' && <SettingsView />}
    </Layout>
  );
};

export default function App() {
  return (
    <AppProvider>
      <AppRouter />
    </AppProvider>
  );
}
