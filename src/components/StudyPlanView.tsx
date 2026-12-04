import React, { useMemo, useState } from 'react';
import { generateStudyRoadmap } from '../data/examContent';
import { OFFICIAL_IELTS_RESOURCES } from '../data/officialResources';
import { AppState, SectionKey } from '../types/ielts';
import { MaterialIcon } from './MaterialIcon';

interface StudyPlanViewProps {
  state: AppState;
  onGoToMocks: () => void;
  onToggleDayComplete: (day: number) => void;
  onStartSectionDrill: (section: SectionKey) => void;
}

const SECTION_LABEL: Record<SectionKey, string> = {
  listening: 'Listening',
  reading: 'Reading',
  writing: 'Writing',
  speaking: 'Speaking',
};

export const StudyPlanView: React.FC<StudyPlanViewProps> = ({
  state,
  onGoToMocks,
  onToggleDayComplete,
  onStartSectionDrill,
}) => {
  const { profile, diagnostic, planUnlocked, completedPlanDays } = state;

  const weakestSection = useMemo<SectionKey>(() => {
    const entries = (['listening', 'reading', 'writing', 'speaking'] as SectionKey[]).map((key) => ({
      key,
      band: diagnostic[key].band ?? 5.5,
    }));
    entries.sort((a, b) => a.band - b.band);
    return entries[0].key;
  }, [diagnostic]);

  const weeks = useMemo(
    () => generateStudyRoadmap(profile.duration, weakestSection),
    [profile.duration, weakestSection]
  );

  const [selectedWeek, setSelectedWeek] = useState(1);

  const completedSectionsCount = (['listening', 'reading', 'writing', 'speaking'] as SectionKey[]).filter(
    (s) => diagnostic[s].status === 'completed'
  ).length;

  if (!planUnlocked) {
    return (
      <>
        <header className="flex flex-col gap-xs">
          <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
            Персональный план подготовки
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Адаптивный маршрут по сборникам Cambridge IELTS 11–19 на {profile.duration} дней.
          </p>
        </header>

        <section className="bg-light-surface dark:bg-dark-surface border border-dashed border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-xl flex flex-col items-center text-center gap-md">
          <div className="w-12 h-12 rounded-md bg-light-background dark:bg-dark-background border border-light-outline dark:border-dark-outline flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant">
            <MaterialIcon name="lock" className="text-[24px]" />
          </div>
          <div className="flex flex-col gap-xs max-w-lg">
            <h2 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">
              План откроется после стартового Mock Exam
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Сейчас завершено {completedSectionsCount} из 4 диагностических секций. Пройдите оставшиеся модули, чтобы система определила ваш точный исходный балл и слабые места.
            </p>
          </div>
          <button
            type="button"
            onClick={onGoToMocks}
            className="inline-flex items-center justify-center gap-sm px-lg py-sm min-h-[44px] rounded-md bg-primary text-on-primary font-label text-label-lg hover:opacity-95 transition-opacity"
          >
            <span>Перейти к стартовому Mock Exam</span>
            <MaterialIcon name="arrow_forward" className="text-[18px]" />
          </button>
        </section>
      </>
    );
  }

  const activeWeekObj = weeks.find((w) => w.week === selectedWeek) ?? weeks[0];

  return (
    <>
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-md">
        <div className="flex flex-col gap-xs">
          <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
            Персональный план на {profile.duration} дней
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Приоритетный фокус: {SECTION_LABEL[weakestSection]} • Цель: Band {profile.targetBand}
          </p>
        </div>
        <span className="inline-flex items-center gap-xs px-md py-sm rounded-full bg-success-container text-on-success-container font-mono text-mono-sm tabular-nums self-start">
          Выполнено дней: {completedPlanDays.length}/{profile.duration}
        </span>
      </header>

      {/* Week selector */}
      <div className="flex items-center gap-sm overflow-x-auto pb-xs">
        {weeks.map((w) => {
          const active = w.week === activeWeekObj.week;
          return (
            <button
              key={w.week}
              type="button"
              onClick={() => setSelectedWeek(w.week)}
              className={`px-md py-sm rounded-md font-label text-label-lg whitespace-nowrap shrink-0 border transition-colors ${
                active
                  ? 'bg-primary text-on-primary border-primary'
                  : 'bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface border-light-outline dark:border-dark-outline hover:border-primary'
              }`}
            >
              Неделя {w.week}
            </button>
          );
        })}
      </div>

      {/* Selected week detail */}
      <section className="bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline rounded-lg p-lg flex flex-col gap-md">
        <div className="flex flex-col gap-xs pb-md border-b border-light-outline dark:border-dark-outline">
          <h2 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
            {activeWeekObj.title}
          </h2>
          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {activeWeekObj.focus}
          </p>
        </div>

        <div className="flex flex-col gap-sm">
          {activeWeekObj.days.map((d) => {
            const done = completedPlanDays.includes(d.day);
            return (
              <div
                key={d.day}
                className="p-md rounded-md bg-light-background dark:bg-dark-background border border-light-outline dark:border-dark-outline flex flex-col sm:flex-row sm:items-center justify-between gap-md"
              >
                <div className="flex items-start gap-md">
                  <button
                    type="button"
                    onClick={() => onToggleDayComplete(d.day)}
                    aria-label={`Отметить день ${d.day}`}
                    className={`mt-0.5 w-6 h-6 rounded-sm border flex items-center justify-center shrink-0 transition-colors ${
                      done
                        ? 'bg-success border-success text-on-success'
                        : 'bg-light-surface dark:bg-dark-surface border-light-outline-variant dark:border-dark-outline-variant'
                    }`}
                  >
                    {done && <MaterialIcon name="check" className="text-[16px]" />}
                  </button>
                  <div className="flex flex-col gap-xs">
                    <div className="flex items-center gap-sm flex-wrap">
                      <span className="font-mono text-mono-sm text-primary tabular-nums">
                        День {d.day}
                      </span>
                      <span className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                        {d.title}
                      </span>
                    </div>
                    <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {d.cambridgeRef} • {SECTION_LABEL[d.section]} • ~{d.durationMin} мин
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onStartSectionDrill(d.section)}
                  className="inline-flex items-center justify-center gap-xs px-md py-sm min-h-[40px] rounded-md border border-light-outline dark:border-dark-outline bg-light-surface dark:bg-dark-surface text-label-md text-light-on-surface dark:text-dark-on-surface hover:border-primary shrink-0 transition-colors"
                >
                  <MaterialIcon name="play_arrow" className="text-[16px] text-primary" />
                  <span>Тренировать</span>
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Official Pre-Exam Reliable Sources */}
      <section className="bg-light-surface dark:bg-dark-surface border border-primary/30 rounded-lg p-lg flex flex-col gap-md">
        <div className="flex items-start gap-md">
          <div className="w-10 h-10 rounded-md bg-success-container text-on-success-container flex items-center justify-center shrink-0">
            <MaterialIcon name="verified" className="text-[22px]" />
          </div>
          <div className="flex flex-col gap-xs">
            <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
              Предэкзаменационный стандарт (последние 14 дней перед тестом)
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              В финальные две недели перед экзаменом решайте исключительно официальные материалы прошлых лет и тренажёры IDP / British Council, чтобы калибровать точность без искажений.
            </p>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-sm">
          {OFFICIAL_IELTS_RESOURCES.map((res) => (
            <a
              key={res.id}
              href={res.url}
              target="_blank"
              rel="noopener noreferrer"
              className="p-sm rounded-md bg-light-background dark:bg-dark-background border border-light-outline dark:border-dark-outline hover:border-primary flex items-center justify-between gap-sm text-body-sm"
            >
              <div className="flex flex-col">
                <span className="font-mono text-mono-sm text-primary font-semibold">{res.provider}</span>
                <span className="font-medium text-light-on-surface dark:text-dark-on-surface">{res.title}</span>
              </div>
              <MaterialIcon name="open_in_new" className="text-[16px] text-light-on-surface-variant shrink-0" />
            </a>
          ))}
        </div>
      </section>
    </>
  );
};
