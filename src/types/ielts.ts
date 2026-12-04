export type StudyDuration = 30 | 60;
export type TargetBand = '6.0' | '6.5' | '7.0' | '7.5+';
export type AuthProvider = 'telegram' | 'google';
export type NavTab = 'home' | 'plan' | 'mocks' | 'mistakes';
export type SectionKey = 'listening' | 'reading' | 'writing' | 'speaking';

export type ActiveView =
  | { type: 'onboarding' }
  | { type: 'tab'; tab: NavTab }
  | {
      type: 'exam';
      section: SectionKey;
      context: 'diagnostic' | 'daily';
      taskId?: string;
      fullMockSequence?: boolean;
    }
  | { type: 'trf' };

export interface WritingEvaluation {
  overallBand: number;
  task1Band?: number;
  task2Band?: number;
  ta: number;
  cc: number;
  lr: number;
  gra: number;
  summary: string;
  strengths: string[];
  improvements: string[];
  rewrittenExamples: Array<{
    original: string;
    improved: string;
    explanation: string;
  }>;
}

export interface SpeakingEvaluation {
  overallBand: number;
  fluency: number;
  lexical: number;
  grammar: number;
  pronunciationScore: number;
  summary: string;
  strengths: string[];
  improvements: string[];
  upgradedPhrases: Array<{
    original: string;
    improved: string;
    explanation: string;
  }>;
}

export interface SectionResult {
  section: SectionKey;
  status: 'not_started' | 'completed';
  band?: number;
  correctCount?: number;
  totalCount?: number;
  completedAt?: string;
  writingEval?: WritingEvaluation;
  speakingEval?: SpeakingEvaluation;
}

export interface MistakeItem {
  id: string;
  section: SectionKey;
  category: string;
  source: string;
  question: string;
  userAnswer: string;
  correctAnswer: string;
  explanation: string;
  resolved: boolean;
  createdAt: string;
}

export interface DailyTaskItem {
  id: string;
  section: SectionKey;
  title: string;
  subtitle: string;
  durationMin: number;
  completed: boolean;
}

export interface UserProfile {
  name: string;
  authProvider: AuthProvider | null;
  duration: StudyDuration;
  targetBand: TargetBand;
  onboarded: boolean;
  streakDays: number;
  currentDay: number;
  startingBand: number;
  predictedBand: number;
}

export interface AppState {
  theme: 'light' | 'dark';
  profile: UserProfile;
  diagnostic: Record<SectionKey, SectionResult>;
  planUnlocked: boolean;
  completedPlanDays: number[];
  todayTasks: DailyTaskItem[];
  mistakes: MistakeItem[];
  mockHistory: Array<{
    id: string;
    label: string;
    date: string;
    overallBand: number;
    listening: number;
    reading: number;
    writing: number;
    speaking: number;
  }>;
}
