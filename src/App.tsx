import { useEffect, useState } from 'react';
import { HomeView } from './components/HomeView';
import { MistakesView } from './components/MistakesView';
import { MockExamHubView } from './components/MockExamHubView';
import { OnboardingScreen } from './components/OnboardingScreen';
import { SidebarLayout } from './components/SidebarLayout';
import { StudyPlanView } from './components/StudyPlanView';
import { ListeningExam } from './components/exams/ListeningExam';
import { ReadingExam } from './components/exams/ReadingExam';
import { SpeakingExam } from './components/exams/SpeakingExam';
import { TestReportForm } from './components/exams/TestReportForm';
import { WritingExam } from './components/exams/WritingExam';
import { DEFAULT_TODAY_TASKS, INITIAL_MISTAKES } from './data/examContent';
import {
  ActiveView,
  AppState,
  AuthProvider,
  DailyTaskItem,
  MistakeItem,
  NavTab,
  SectionKey,
  SectionResult,
  StudyDuration,
  TargetBand,
} from './types/ielts';

const STORAGE_KEY = 'ielts_ai_sim_state_v1';

const DEFAULT_STATE: AppState = {
  theme: 'light',
  profile: {
    name: 'Алексей',
    authProvider: 'telegram',
    duration: 30,
    targetBand: '6.5',
    onboarded: false,
    streakDays: 7,
    currentDay: 8,
    startingBand: 5.5,
    predictedBand: 6.0,
  },
  diagnostic: {
    listening: { section: 'listening', status: 'not_started' },
    reading: { section: 'reading', status: 'not_started' },
    writing: { section: 'writing', status: 'not_started' },
    speaking: { section: 'speaking', status: 'not_started' },
  },
  planUnlocked: false,
  completedPlanDays: [1, 2, 3, 4, 5, 6, 7],
  todayTasks: DEFAULT_TODAY_TASKS,
  mistakes: INITIAL_MISTAKES,
  mockHistory: [
    {
      id: 'mock-prev',
      label: 'Недельный Mock #1',
      date: 'Неделя 1',
      overallBand: 6.0,
      listening: 6.0,
      reading: 6.0,
      writing: 5.5,
      speaking: 6.0,
    },
  ],
};

function loadInitialState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw) as Partial<AppState>;
    return {
      ...DEFAULT_STATE,
      ...parsed,
      profile: { ...DEFAULT_STATE.profile, ...(parsed.profile ?? {}) },
      diagnostic: { ...DEFAULT_STATE.diagnostic, ...(parsed.diagnostic ?? {}) },
    };
  } catch {
    return DEFAULT_STATE;
  }
}

export default function App() {
  const [state, setState] = useState<AppState>(loadInitialState);
  const [view, setView] = useState<ActiveView>(() =>
    loadInitialState().profile.onboarded
      ? { type: 'tab', tab: 'home' }
      : { type: 'onboarding' }
  );

  useEffect(() => {
    document.documentElement.classList.toggle('dark', state.theme === 'dark');
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage quota errors
    }
  }, [state]);

  const toggleTheme = () => {
    setState((prev) => ({
      ...prev,
      theme: prev.theme === 'dark' ? 'light' : 'dark',
    }));
  };

  const handleOnboardingComplete = (updates: {
    name: string;
    authProvider: AuthProvider | null;
    duration: StudyDuration;
    targetBand: TargetBand;
  }) => {
    setState((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        name: updates.name,
        authProvider: updates.authProvider,
        duration: updates.duration,
        targetBand: updates.targetBand,
        onboarded: true,
      },
    }));
    setView({ type: 'tab', tab: 'mocks' });
  };

  const handleSectionComplete = (
    result: SectionResult,
    newMistakes: MistakeItem[],
    context: 'diagnostic' | 'daily',
    taskId?: string
  ) => {
    setState((prev) => {
      const nextDiagnostic = {
        ...prev.diagnostic,
        [result.section]: result,
      };

      const allFourDone = (['listening', 'reading', 'writing', 'speaking'] as SectionKey[]).every(
        (key) => nextDiagnostic[key].status === 'completed'
      );

      let nextPredictedBand = prev.profile.predictedBand;
      let nextMockHistory = prev.mockHistory;

      if (allFourDone) {
        const l = nextDiagnostic.listening.band ?? 6.0;
        const r = nextDiagnostic.reading.band ?? 6.0;
        const w = nextDiagnostic.writing.band ?? 6.0;
        const s = nextDiagnostic.speaking.band ?? 6.0;
        const overall = Math.round(((l + r + w + s) / 4) * 2) / 2;
        nextPredictedBand = overall;

        const entry = {
          id: 'diagnostic-mock',
          label: 'Официальный Mock Exam',
          date: 'Сегодня',
          overallBand: overall,
          listening: l,
          reading: r,
          writing: w,
          speaking: s,
        };
        const existingIdx = prev.mockHistory.findIndex((h) => h.id === 'diagnostic-mock');
        if (existingIdx === -1) {
          nextMockHistory = [...prev.mockHistory, entry];
        } else {
          nextMockHistory = prev.mockHistory.map((h, i) => (i === existingIdx ? entry : h));
        }
      }

      const nextTodayTasks =
        context === 'daily' && taskId
          ? prev.todayTasks.map((t) => (t.id === taskId ? { ...t, completed: true } : t))
          : prev.todayTasks;

      return {
        ...prev,
        diagnostic: nextDiagnostic,
        planUnlocked: prev.planUnlocked || allFourDone,
        profile: {
          ...prev.profile,
          predictedBand: nextPredictedBand,
        },
        todayTasks: nextTodayTasks,
        mistakes: [...newMistakes, ...prev.mistakes],
        mockHistory: nextMockHistory,
      };
    });
  };

  const handleStartDailyTask = (task: DailyTaskItem) => {
    setView({
      type: 'exam',
      section: task.section,
      context: 'daily',
      taskId: task.id,
    });
  };

  const handleSelectTab = (tab: NavTab) => {
    setView({ type: 'tab', tab });
  };

  const unresolvedMistakesCount = state.mistakes.filter((m) => !m.resolved).length;

  if (view.type === 'onboarding') {
    return (
      <OnboardingScreen
        initialProfile={state.profile}
        theme={state.theme}
        onToggleTheme={toggleTheme}
        onComplete={handleOnboardingComplete}
        onSkipToHome={
          state.profile.onboarded ? () => setView({ type: 'tab', tab: 'home' }) : undefined
        }
      />
    );
  }

  if (view.type === 'trf') {
    return (
      <TestReportForm
        state={state}
        onBackToMocks={() => setView({ type: 'tab', tab: 'mocks' })}
        onOpenPlan={() => setView({ type: 'tab', tab: 'plan' })}
        onOpenMistakes={() => setView({ type: 'tab', tab: 'mistakes' })}
      />
    );
  }

  if (view.type === 'exam') {
    const returnTab: NavTab = view.context === 'daily' ? 'home' : 'mocks';
    const exitExam = () => setView({ type: 'tab', tab: returnTab });
    const completeExam = (res: SectionResult, mistakes: MistakeItem[]) =>
      handleSectionComplete(res, mistakes, view.context, view.taskId);

    const sequence: SectionKey[] = ['listening', 'reading', 'writing', 'speaking'];
    const seqIdx = sequence.indexOf(view.section);
    const nextSection =
      view.fullMockSequence && seqIdx >= 0 && seqIdx < sequence.length - 1
        ? sequence[seqIdx + 1]
        : undefined;
    const nextLabels: Record<SectionKey, string> = {
      listening: 'Continue to Listening (32 min)',
      reading: 'Continue to Academic Reading (60 min)',
      writing: 'Continue to Academic Writing (60 min)',
      speaking: 'Continue to Speaking Interview (11–14 min)',
    };
    const proceedNext = nextSection
      ? () =>
          setView({
            type: 'exam',
            section: nextSection,
            context: 'diagnostic',
            fullMockSequence: true,
          })
      : view.fullMockSequence && view.section === 'speaking'
      ? () => setView({ type: 'trf' })
      : undefined;

    if (view.section === 'listening') {
      return (
        <ListeningExam
          candidateName={state.profile.name}
          fullMockMode={Boolean(view.fullMockSequence)}
          onExit={exitExam}
          onComplete={completeExam}
          onProceedNext={proceedNext}
          nextSectionLabel={nextSection ? nextLabels[nextSection] : undefined}
        />
      );
    }
    if (view.section === 'reading') {
      return (
        <ReadingExam
          candidateName={state.profile.name}
          fullMockMode={Boolean(view.fullMockSequence)}
          onExit={exitExam}
          onComplete={completeExam}
          onProceedNext={proceedNext}
          nextSectionLabel={nextSection ? nextLabels[nextSection] : undefined}
        />
      );
    }
    if (view.section === 'writing') {
      return (
        <WritingExam
          candidateName={state.profile.name}
          fullMockMode={Boolean(view.fullMockSequence)}
          targetBand={state.profile.targetBand}
          onExit={exitExam}
          onComplete={completeExam}
          onProceedNext={proceedNext}
          nextSectionLabel={nextSection ? nextLabels[nextSection] : undefined}
        />
      );
    }
    return (
      <SpeakingExam
        candidateName={state.profile.name}
        fullMockMode={Boolean(view.fullMockSequence)}
        targetBand={state.profile.targetBand}
        onExit={exitExam}
        onComplete={completeExam}
        onProceedNext={proceedNext}
        nextSectionLabel={view.fullMockSequence ? 'View Official Test Report Form' : undefined}
      />
    );
  }

  return (
    <SidebarLayout
      activeTab={view.tab}
      onSelectTab={handleSelectTab}
      onOpenOnboarding={() => setView({ type: 'onboarding' })}
      profile={state.profile}
      planUnlocked={state.planUnlocked}
      unresolvedMistakesCount={unresolvedMistakesCount}
      theme={state.theme}
      onToggleTheme={toggleTheme}
    >
      {view.tab === 'home' && (
        <HomeView
          state={state}
          onStartDailyTask={handleStartDailyTask}
          onGoToMocks={() => setView({ type: 'tab', tab: 'mocks' })}
        />
      )}

      {view.tab === 'plan' && (
        <StudyPlanView
          state={state}
          onGoToMocks={() => setView({ type: 'tab', tab: 'mocks' })}
          onToggleDayComplete={(day) =>
            setState((prev) => ({
              ...prev,
              completedPlanDays: prev.completedPlanDays.includes(day)
                ? prev.completedPlanDays.filter((d) => d !== day)
                : [...prev.completedPlanDays, day],
            }))
          }
          onStartSectionDrill={(section) =>
            setView({ type: 'exam', section, context: 'daily' })
          }
        />
      )}

      {view.tab === 'mocks' && (
        <MockExamHubView
          state={state}
          onStartSection={(section) =>
            setView({ type: 'exam', section, context: 'diagnostic' })
          }
          onStartFullMock={() =>
            setView({
              type: 'exam',
              section: 'listening',
              context: 'diagnostic',
              fullMockSequence: true,
            })
          }
          onOpenPlan={() => setView({ type: 'tab', tab: 'plan' })}
          onOpenHome={() => setView({ type: 'tab', tab: 'home' })}
          onOpenTrf={() => setView({ type: 'trf' })}
        />
      )}

      {view.tab === 'mistakes' && (
        <MistakesView
          mistakes={state.mistakes}
          onToggleResolved={(id) =>
            setState((prev) => ({
              ...prev,
              mistakes: prev.mistakes.map((m) =>
                m.id === id ? { ...m, resolved: !m.resolved } : m
              ),
            }))
          }
          onPracticeSection={(section) =>
            setView({ type: 'exam', section, context: 'daily' })
          }
        />
      )}
    </SidebarLayout>
  );
}
