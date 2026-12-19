export type VocabCategory =
  | '商務與辦公室'
  | '人力資源'
  | '財務與會計'
  | '採購與物流'
  | '製造與品質管理'
  | '科技與工程'
  | '客戶服務'
  | '行銷與業務'
  | '旅遊與交通'
  | '合約及行政管理';

export const VOCAB_CATEGORIES: VocabCategory[] = [
  '商務與辦公室',
  '人力資源',
  '財務與會計',
  '採購與物流',
  '製造與品質管理',
  '科技與工程',
  '客戶服務',
  '行銷與業務',
  '旅遊與交通',
  '合約及行政管理',
];

export type VocabTier = 'core' | 'business_mid' | 'upper_mid' | 'collocation';

export const VOCAB_TIER_LABELS: Record<VocabTier, string> = {
  core: 'TOEIC 核心高頻',
  business_mid: '中階商務',
  upper_mid: '中高階進階',
  collocation: '固定搭配與片語',
};

export type MasteryLevel = 'new' | 'learning' | 'unfamiliar' | 'familiar' | 'mastered';

export type ReviewRating = 1 | 2 | 3 | 4; // 1=Again, 2=Hard, 3=Good, 4=Easy

export type StudyMode = 'daily' | 'due' | 'weak' | 'favorite' | 'custom';

export type AppView = 'today' | 'flashcards' | 'vocabulary' | 'grammar' | 'materials' | 'practice' | 'analytics' | 'settings';

export interface WordForm {
  formWord: string;
  pos: string;
  meaningZh: string;
}

export interface WordCollocation {
  phraseEn: string;
  meaningZh: string;
}

export interface VocabularyItem {
  id: string;
  ownerId: string | null;
  isShared: boolean;
  word: string;
  normalizedWord: string;
  ipa: string;
  pos: string; // e.g., "v.", "n., v."
  meaningZh: string;
  wordFamily: WordForm[];
  collocations: WordCollocation[];
  exampleEn: string;
  exampleZh: string;
  synonyms: string[];
  confusableWords: string[];
  usageNote: string;
  category: VocabCategory;
  tier: VocabTier;
  /** Internal study difficulty guide (600-900); not an official ETS statistic */
  difficultyLevel: number;
  source: 'curated' | 'manual' | 'imported';
  createdAt: string;
  updatedAt: string;
}

export interface RatingHistoryEntry {
  rating: ReviewRating;
  reviewedAt: string;
  scheduledDays: number;
}

export interface UserVocabularyProgress {
  id: string; // `${userId}:${vocabularyId}` locally
  userId: string;
  vocabularyId: string;
  // FSRS core fields
  state: number; // 0=New, 1=Learning, 2=Review, 3=Relearning
  stability: number;
  difficulty: number;
  elapsedDays: number;
  scheduledDays: number;
  reps: number;
  lapses: number;
  dueAt: string; // ISO
  lastReviewAt: string | null;
  // Learning metadata
  firstLearnedAt: string | null;
  consecutiveLapses: number;
  masteryLevel: MasteryLevel;
  isFavorite: boolean;
  isWeak: boolean;
  priorityBoost: number;
  ratingHistory: RatingHistoryEntry[];
  updatedAt: string;
}

export interface DailyAssignment {
  id: string; // `${userId}:${assignmentDate}`
  userId: string;
  assignmentDate: string; // Asia/Taipei YYYY-MM-DD
  vocabularyIds: string[];
  completedVocabularyIds: string[];
  targetCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface ReviewLog {
  id: string;
  clientEventId: string;
  userId: string;
  vocabularyId: string;
  rating: ReviewRating;
  stateBefore: number;
  stabilityAfter: number;
  difficultyAfter: number;
  scheduledDays: number;
  durationMs: number;
  mode: StudyMode;
  reviewedAt: string;
  taipeiDate: string; // YYYY-MM-DD for fast daily analytics
}

export interface LearningSession {
  id: string;
  userId: string;
  sessionDate: string; // Asia/Taipei YYYY-MM-DD
  mode: StudyMode;
  startedAt: string;
  endedAt: string | null;
  durationSeconds: number;
  cardsReviewed: number;
  isCompleted: boolean;
  resumeCardIds?: string[];
  resumeIndex?: number;
}

export interface UserProfile {
  id: string;
  email: string | null;
  displayName: string;
  currentLevelEstimate: number;
  targetScore: number;
  examDate: string; // YYYY-MM-DD, default 2027-02-21
  profession: string;
  updatedAt: string;
}

export interface UserSettings {
  userId: string;
  dailyNewWordsTarget: number; // default 20
  theme: 'dark' | 'light' | 'system';
  showIpa: boolean;
  speechAccent: 'en-US' | 'en-GB';
  speechRate: number; // 0.65 - 1.25, default 0.85
  speechVoiceUri: string;
  autoPlayAudio: boolean; // default false
  timezone: string; // default Asia/Taipei
  morningNotifyEnabled: boolean;
  morningNotifyTime: string; // '08:00'
  eveningNotifyEnabled: boolean;
  eveningNotifyTime: string; // '20:30'
  fallbackTtsEndpoint: string;
  geminiApiKey?: string;
  completedGrammarIds?: string[];
  updatedAt: string;
}

// Grammar Whiteboard Course (AhaBoard-style Interactive Visual Lessons)
export type WhiteboardVisualType =
  | 'concept_map'
  | 'comparison'
  | 'formula'
  | 'sentence_diagram'
  | 'memory_hook';

export interface WhiteboardToken {
  text: string;
  role: 'subject' | 'verb' | 'connector' | 'highlight' | 'object' | 'normal';
  label?: string;
}

export interface WhiteboardScene {
  id: string;
  sceneTitle: string;
  durationSec: number;
  visualType: WhiteboardVisualType;
  narrationZh: string;
  spokenExampleEn?: string;
  formula?: string;
  formulaCaption?: string;
  comparison?: {
    leftTitle: string;
    leftItems: string[];
    rightTitle: string;
    rightItems: string[];
  };
  diagramTokens?: WhiteboardToken[];
  diagramTranslationZh?: string;
  keyPoints?: string[];
  memoryHook?: string;
}

export interface GrammarMiniQuestion {
  id: string;
  stemEn: string;
  options: Array<{ key: 'A' | 'B' | 'C' | 'D'; text: string }>;
  correctKey: 'A' | 'B' | 'C' | 'D';
  explanationZh: string;
}

export interface GrammarChapter {
  id: string;
  chapterNumber: number;
  priority: 1 | 2 | 3;
  titleZh: string;
  titleEn: string;
  category: string;
  toeicFrequency: '極高頻' | '高頻' | '進階加分';
  estimatedMinutes: number;
  summaryZh: string;
  memorySlogan: string;
  /** Felix's historical learning context (reference only, never treated as permanent mastery) */
  historicalBackgroundZh?: string;
  wordFamilies?: Array<{
    root: string;
    forms: Array<{ word: string; pos: string; meaningZh: string; usageNote: string }>;
  }>;
  scenes: WhiteboardScene[];
  miniQuiz: GrammarMiniQuestion[];
  isCustomAi?: boolean;
}

export type GrammarErrorType =
  | '詞性判斷錯誤'
  | '時態判斷錯誤'
  | '主被動判斷錯誤'
  | '單複數錯誤'
  | '冠詞使用錯誤'
  | '可數性判斷錯誤'
  | '主詞動詞一致性錯誤'
  | '句子結構判斷錯誤'
  | '固定搭配錯誤'
  | '單字不熟悉'
  | '語意理解錯誤'
  | '粗心或時間不足';

export const GRAMMAR_ERROR_TYPES: GrammarErrorType[] = [
  '詞性判斷錯誤',
  '時態判斷錯誤',
  '主被動判斷錯誤',
  '單複數錯誤',
  '冠詞使用錯誤',
  '可數性判斷錯誤',
  '主詞動詞一致性錯誤',
  '句子結構判斷錯誤',
  '固定搭配錯誤',
  '單字不熟悉',
  '語意理解錯誤',
  '粗心或時間不足',
];

export type GrammarDifficultyTier = '基礎' | '中階' | '進階';
export type ConfidenceLevel = 'high' | 'medium' | 'guess';

export interface GrammarQuestion {
  id: string;
  topicId: string; // matches GrammarChapter.id
  topicLabel: string;
  subPoint: string; // e.g., "a number of / the number of", "be + Vpp 狀態 vs 被動"
  isDiagnostic: boolean;
  isVariation?: boolean;
  difficulty: GrammarDifficultyTier; // Internal teaching tier, NOT an official ETS score
  contextType: 'business' | 'engineering' | 'daily';
  stemEn: string;
  options: Array<{ key: 'A' | 'B' | 'C' | 'D'; text: string }>;
  correctKey: 'A' | 'B' | 'C' | 'D';
  completedSentenceEn: string;
  translationZh: string;
  grammarFormula: string;
  structureAnalysisZh: string;
  correctReasonZh: string;
  distractorReasons: Record<'A' | 'B' | 'C' | 'D', string>;
  nextTimeStrategyZh: string;
  likelyErrorTypes: GrammarErrorType[];
}

export interface GrammarAttempt {
  id: string;
  userId: string;
  questionId: string;
  topicId: string;
  subPoint: string;
  difficulty: GrammarDifficultyTier;
  selectedKey: 'A' | 'B' | 'C' | 'D';
  isCorrect: boolean;
  confidence: ConfidenceLevel;
  usedHint: boolean;
  errorType?: GrammarErrorType;
  timeSpentMs: number;
  mode: 'diagnostic' | 'adaptive_daily' | 'weak_focus' | 'mistake_review' | 'timed_exam';
  taipeiDate: string; // YYYY-MM-DD
  attemptedAt: string; // ISO
}

export interface GrammarTopicSrs {
  id: string; // `${userId}:${topicId}`
  userId: string;
  topicId: string;
  intervalIndex: number; // 0->1d, 1->3d, 2->7d, 3->14d, 4->30d, 5->60d
  nextReviewAt: string; // ISO
  lastPracticedAt: string; // ISO
  lapseCount: number;
  updatedAt: string;
}

export interface GrammarMistakeEntry {
  id: string; // `${userId}:${questionId}`
  userId: string;
  questionId: string;
  topicId: string;
  subPoint: string;
  difficulty: GrammarDifficultyTier;
  lastSelectedKey: 'A' | 'B' | 'C' | 'D';
  errorType: GrammarErrorType;
  timesWrong: number;
  isFavorite: boolean;
  resolved: boolean;
  nextReviewAt: string;
  lastWrongAt: string;
}

// Studio Classroom / Uploaded Study Materials
export interface MaterialVocabEntry {
  word: string;
  ipa: string;
  pos: string;
  meaningZh: string;
  exampleEn: string;
  exampleZh: string;
  addedToVocab?: boolean;
}

export interface MaterialPatternEntry {
  pattern: string;
  explanationZh: string;
  exampleEn: string;
  exampleZh: string;
}

export interface MaterialImageAttachment {
  id: string;
  name: string;
  dataUrl: string; // compressed JPEG data URL for offline viewing & Drive JSON sync
  uploadedAt: string;
}

export interface StudyMaterial {
  id: string;
  userId: string;
  title: string; // 項目名稱 / 課文標題
  source: '空中英語教室' | '大家說英語' | '彭蒙惠英語' | '商務文章' | '其他教材';
  lessonDate: string; // YYYY-MM-DD
  topicTag: string; // 主題標籤
  images: MaterialImageAttachment[];
  articleEn: string; // 教材英文內文
  articleZh: string; // 繁體中文翻譯 / 摘要
  keyVocabulary: MaterialVocabEntry[]; // 重點單字清單
  keyPatterns: MaterialPatternEntry[]; // 重點句型與文法
  applications: string[]; // 職場 / TOEIC / 口說實戰應用
  notes: string; // 個人學習筆記
  createdAt: string;
  updatedAt: string;
}

// Phase 2 Practice Center models (schema & interfaces ready)
export type QuestionType =
  | 'vocab_en_zh'
  | 'vocab_zh_en'
  | 'listening_word'
  | 'spelling'
  | 'pos'
  | 'collocation'
  | 'cloze'
  | 'part5'
  | 'part6'
  | 'part7';

export interface QuestionOption {
  key: 'A' | 'B' | 'C' | 'D';
  text: string;
}

export interface PracticeQuestion {
  id: string;
  questionType: QuestionType;
  grammarPoint: string;
  vocabularyId?: string;
  stemEn: string;
  options: QuestionOption[];
  correctKey: 'A' | 'B' | 'C' | 'D';
  translationZh: string;
  grammarFormula: string;
  posAnalysis: string;
  explanationZh: string;
  distractorNotes: Record<string, string>;
  studyTip: string;
  difficultyLevel: number;
}

export interface MistakeRecord {
  id: string;
  userId: string;
  questionId: string;
  grammarPoint: string;
  selectedKey: string;
  correctKey: string;
  timesWrong: number;
  resolved: boolean;
  lastWrongAt: string;
}

export interface SyncQueueItem {
  id?: number;
  entityType: 'progress' | 'review_log' | 'daily_assignment' | 'vocabulary' | 'settings' | 'profile';
  entityId: string;
  operation: 'upsert' | 'delete';
  payload: unknown;
  createdAt: string;
  retryCount: number;
}

export interface ImportMappedRow {
  word: string;
  ipa: string;
  pos: string;
  meaningZh: string;
  wordFamilyRaw: string;
  collocationsRaw: string;
  exampleEn: string;
  exampleZh: string;
  category: VocabCategory;
  difficultyLevel: number;
  tier: VocabTier;
  synonymsRaw?: string;
  confusableRaw?: string;
  usageNote?: string;
  sourceRowIndex: number;
  errors: string[];
  isDuplicate: boolean;
  existingVocabId?: string;
}

export interface BackupPayload {
  schemaVersion: number;
  exportedAt: string;
  profile: UserProfile | null;
  settings: UserSettings | null;
  personalVocabulary: VocabularyItem[];
  progress: UserVocabularyProgress[];
  dailyAssignments: DailyAssignment[];
  reviewLogs: ReviewLog[];
  mistakes: MistakeRecord[];
  studyMaterials?: StudyMaterial[];
  grammarAttempts?: GrammarAttempt[];
  grammarTopicSrs?: GrammarTopicSrs[];
  grammarMistakes?: GrammarMistakeEntry[];
}
