import React from 'react';
import { AppState, DailyTaskItem, SectionKey } from '../types/ielts';
import { MaterialIcon } from './MaterialIcon';

interface HomeViewProps {
  state: AppState;
  onStartDailyTask: (task: DailyTaskItem) => void;
  onGoToMocks: () => void;
}

const SECTION_ICON: Record<SectionKey, string> = {
  listening: 'headphones',
  reading: 'menu_book',
  writing: 'edit_note',
  speaking: 'mic',
};

export const HomeView: React.FC<HomeViewProps> = ({
  state,
  onStartDailyTask,
  onGoToMocks,
}) => {
  const { profile, todayTasks, mockHistory } = state;
  const progressPct = Math.min(100, Math.round((profile.currentDay / profile.duration) * 100));
  const currentWeek = Math.max(1, Math.ceil(profile.currentDay / 7));
  const bandDelta = Number((profile.predictedBand - profile.startingBand).toFixed(1));
  const totalMinutes = todayTasks.reduce((sum, t) => sum + t.durationMin, 0);
  const nextTask = todayTasks.find((t) => !t.completed) ?? todayTasks[0];
  const completedTasksCount = todayTasks.filter((t) => t.completed).length;

  const latestMock = mockHistory[mockHistory.length - 1];
  const prevMock = mockHistory.length > 1 ? mockHistory[mockHistory.length - 2] : null;
  const mockTrendText = latestMock
    ? prevMock
      ? `${prevMock.overallBand.toFixed(1)} → ${latestMock.overallBand.toFixed(1)}`
      : `${profile.startingBand.toFixed(1)} → ${latestMock.overallBand.toFixed(1)}`
    : `${profile.startingBand.toFixed(1)} → ${profile.predictedBand.toFixed(1)}`;

  return (
    <>
      {/* 1. Шапка: Приветствие, streak, цель */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-md">
        <div className="flex flex-col gap-xs">
          <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
            Добрый день, {profile.name}
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Фокус недели: точность в True/False/Not Given и структура эссе.
          </p>
        </div>
        <div className="flex items-center gap-sm shrink-0">
          <span className="inline-flex items-center gap-xs px-md py-sm rounded-full bg-warning-container text-on-warning-container font-label text-label-lg whitespace-nowrap">
            <MaterialIcon name="local_fire_department" className="text-[18px]" />
            <span className="tabular-nums">{profile.streakDays} дней подряд</span>
          </span>
          <span className="inline-flex items-center gap-xs px-md py-sm rounded-full bg-primary-container text-on-primary-container font-label text-label-lg tabular-nums whitespace-nowrap">
            Target: {profile.targetBand}
          </span>
        </div>
      </header>

      {/* 2. Карточка прогресса */}
      <section className="bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline rounded-lg p-lg grid grid-cols-1 md:grid-cols-3 gap-lg items-center">
        <div className="md:col-span-2 flex flex-col gap-sm">
          <div className="flex items-center justify-between">
            <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
              День {profile.currentDay} из {profile.duration}
            </span>
            <span className="font-mono text-mono-sm text-primary tabular-nums">
              {progressPct}% курса
            </span>
          </div>
          <div className="w-full h-2.5 rounded-full bg-light-background dark:bg-dark-background overflow-hidden border border-light-outline dark:border-dark-outline">
            <div
              className="h-full bg-primary rounded-full transition-all duration-surface-enter"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Неделя {currentWeek} • Прогресс пересчитывается автоматически после каждого недельного Mock Exam.
          </p>
        </div>

        <div className="md:border-l border-light-outline dark:border-dark-outline md:pl-lg flex flex-col gap-xs">
          <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Прогнозируемый балл
          </span>
          <div className="flex items-baseline gap-sm flex-wrap">
            <span className="font-display text-display-lg text-light-on-surface dark:text-dark-on-surface tabular-nums">
              {profile.predictedBand.toFixed(1)}
            </span>
            <span className="inline-flex items-center px-sm py-xs rounded-full bg-success-container text-on-success-container font-mono text-mono-sm tabular-nums whitespace-nowrap">
              {bandDelta >= 0 ? `+${bandDelta.toFixed(1)}` : bandDelta.toFixed(1)} с старта
            </span>
          </div>
        </div>
      </section>

      {/* Main Grid: Today's Task + Weekly Mock Countdown */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-lg items-stretch">
        {/* 3. Главная карточка дня («Задание на сегодня») */}
        <section className="lg:col-span-2 h-full bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline rounded-lg p-lg flex flex-col justify-between gap-lg">
          <div className="flex flex-col gap-md">
            <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-sm">
              <div className="flex flex-col gap-xs">
                <h2 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
                  Задание на сегодня
                </h2>
                <span className="font-label text-label-md text-primary">
                  Cambridge IELTS 17 • Test 2
                </span>
              </div>
              <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                {completedTasksCount}/{todayTasks.length} • Всего ~{totalMinutes} мин
              </span>
            </header>

            <ul className="flex flex-col gap-sm">
              {todayTasks.map((task) => (
                <li key={task.id}>
                  <button
                    type="button"
                    onClick={() => onStartDailyTask(task)}
                    className="w-full text-left p-md rounded-md bg-light-background dark:bg-dark-background border border-light-outline dark:border-dark-outline hover:border-primary transition-colors duration-state-change flex items-center justify-between gap-md"
                  >
                    <div className="flex items-center gap-md">
                      <MaterialIcon
                        name={task.completed ? 'check_circle' : SECTION_ICON[task.section]}
                        className={`text-[20px] ${task.completed ? 'text-success' : 'text-primary'}`}
                      />
                      <div className="flex flex-col">
                        <span className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                          {task.title}
                        </span>
                        <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          {task.subtitle}
                        </span>
                      </div>
                    </div>
                    <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums shrink-0">
                      {task.completed ? 'Готово' : `${task.durationMin} мин`}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <footer className="pt-md border-t border-light-outline dark:border-dark-outline flex items-center justify-end">
            <button
              type="button"
              onClick={() => onStartDailyTask(nextTask)}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-sm px-lg py-sm min-h-[44px] rounded-md bg-primary text-on-primary font-label text-label-lg transition-colors duration-state-change hover:opacity-95"
            >
              <MaterialIcon name="play_arrow" className="text-[20px]" />
              <span>
                {completedTasksCount === todayTasks.length
                  ? 'Повторить тренировку'
                  : 'Начать тренировку'}
              </span>
            </button>
          </footer>
        </section>

        {/* 4. Виджет «Ближайший недельный Mock Exam» */}
        <aside className="h-full bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline rounded-lg p-lg flex flex-col justify-between gap-md">
          <div className="flex flex-col gap-md">
            <div className="w-10 h-10 rounded-md bg-warning-container text-on-warning-container flex items-center justify-center">
              <MaterialIcon name="emoji_events" className="text-[22px]" />
            </div>
            <div className="flex flex-col gap-xs">
              <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Ближайший недельный Mock Exam
              </span>
              <h2 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface text-balance">
                Недельный Mock #2 через 2 дня (Воскресенье)
              </h2>
            </div>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty">
              Полный контрольный срез по 4 секциям для проверки прогресса и пересчета плана на Неделю {currentWeek + 1}.
            </p>
          </div>

          <div className="flex flex-col gap-sm">
            <div className="pt-md border-t border-light-outline dark:border-dark-outline flex items-center justify-between">
              <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Прошлый срез
              </span>
              <span className="font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
                {mockTrendText}
              </span>
            </div>
            <button
              type="button"
              onClick={onGoToMocks}
              className="w-full inline-flex items-center justify-center gap-xs px-md py-sm min-h-[40px] rounded-md border border-light-outline dark:border-dark-outline text-label-md text-light-on-surface dark:text-dark-on-surface hover:border-primary transition-colors"
            >
              <span>Открыть Mock-тесты</span>
              <MaterialIcon name="arrow_forward" className="text-[16px]" />
            </button>
          </div>
        </aside>
      </div>
    </>
  );
};
