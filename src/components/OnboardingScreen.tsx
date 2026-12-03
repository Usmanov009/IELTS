import React, { useState } from 'react';
import { AuthProvider, StudyDuration, TargetBand, UserProfile } from '../types/ielts';
import { MaterialIcon } from './MaterialIcon';

interface OnboardingScreenProps {
  initialProfile: UserProfile;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onComplete: (updates: {
    name: string;
    authProvider: AuthProvider | null;
    duration: StudyDuration;
    targetBand: TargetBand;
  }) => void;
  onSkipToHome?: () => void;
}

const BAND_OPTIONS: TargetBand[] = ['6.0', '6.5', '7.0', '7.5+'];

export const OnboardingScreen: React.FC<OnboardingScreenProps> = ({
  initialProfile,
  theme,
  onToggleTheme,
  onComplete,
  onSkipToHome,
}) => {
  const [name, setName] = useState(initialProfile.name || 'Алексей');
  const [authProvider, setAuthProvider] = useState<AuthProvider | null>(
    initialProfile.authProvider ?? 'telegram'
  );
  const [duration, setDuration] = useState<StudyDuration>(initialProfile.duration || 30);
  const [targetBand, setTargetBand] = useState<TargetBand>(initialProfile.targetBand || '6.5');
  const [showNameInput, setShowNameInput] = useState(false);

  const handleAuthSelect = (provider: AuthProvider) => {
    setAuthProvider(provider);
    setShowNameInput(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onComplete({
      name: name.trim() || 'Алексей',
      authProvider,
      duration,
      targetBand,
    });
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-lg bg-light-background dark:bg-dark-background">
      <div className="w-full max-w-[640px] flex items-center justify-between mb-md">
        {initialProfile.onboarded && onSkipToHome ? (
          <button
            type="button"
            onClick={onSkipToHome}
            className="inline-flex items-center gap-xs px-md py-sm rounded-md text-label-lg text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface transition-colors"
          >
            <MaterialIcon name="arrow_back" className="text-[18px]" />
            <span>Вернуться в кабинет</span>
          </button>
        ) : (
          <span />
        )}
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label="Переключить тему"
          className="inline-flex items-center justify-center w-10 h-10 rounded-md bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface border border-light-outline dark:border-dark-outline transition-colors duration-state-change hover:bg-light-background dark:hover:bg-dark-background"
        >
          <MaterialIcon name={theme === 'dark' ? 'light_mode' : 'dark_mode'} className="text-[20px]" />
        </button>
      </div>

      <form
        onSubmit={handleSubmit}
        className="w-full max-w-[640px] bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline rounded-lg p-xl flex flex-col gap-lg"
      >
        {/* 1. Логотип и заголовок */}
        <header className="flex flex-col items-center text-center gap-sm">
          <div className="w-12 h-12 rounded-md bg-primary-container text-on-primary-container flex items-center justify-center">
            <MaterialIcon name="school" className="text-[26px]" />
          </div>
          <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface text-balance">
            Ваш персональный IELTS-тренер
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-prose text-pretty">
            Подготовка до Band 6.5+ на базе официальных сборников Cambridge IELTS 11–19.
          </p>
        </header>

        {/* 2. Быстрый вход */}
        <section aria-label="Быстрый вход" className="flex flex-col gap-sm">
          <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Быстрый вход (выполняется 1 раз, сессия сохраняется)
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-md">
            <button
              type="button"
              onClick={() => handleAuthSelect('telegram')}
              className={`inline-flex items-center justify-center gap-sm px-md py-sm min-h-[44px] rounded-md bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-label text-label-lg transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                authProvider === 'telegram'
                  ? 'border-2 border-primary'
                  : 'border border-light-outline dark:border-dark-outline hover:border-primary'
              }`}
            >
              <MaterialIcon name="send" className="text-[20px] text-primary" />
              <span>Войти через Telegram</span>
              {authProvider === 'telegram' && (
                <MaterialIcon name="check_circle" className="text-[18px] text-primary" />
              )}
            </button>
            <button
              type="button"
              onClick={() => handleAuthSelect('google')}
              className={`inline-flex items-center justify-center gap-sm px-md py-sm min-h-[44px] rounded-md bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-label text-label-lg transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                authProvider === 'google'
                  ? 'border-2 border-primary'
                  : 'border border-light-outline dark:border-dark-outline hover:border-primary'
              }`}
            >
              <MaterialIcon name="account_circle" className="text-[20px]" />
              <span>Войти через Google</span>
              {authProvider === 'google' && (
                <MaterialIcon name="check_circle" className="text-[18px] text-primary" />
              )}
            </button>
          </div>

          {showNameInput && (
            <div className="mt-xs flex flex-col sm:flex-row sm:items-center gap-sm p-md rounded-md bg-light-background dark:bg-dark-background border border-light-outline dark:border-dark-outline">
              <label
                htmlFor="student-name"
                className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0"
              >
                Ваше имя для профиля:
              </label>
              <input
                id="student-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Например, Алексей"
                className="flex-1 px-md py-xs rounded-md bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>
          )}
        </section>

        {/* 3. Выбор срока подготовки */}
        <section aria-label="Выбор срока подготовки" className="flex flex-col gap-sm">
          <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
            Срок подготовки
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-md items-stretch">
            <button
              type="button"
              onClick={() => setDuration(30)}
              className={`text-left h-full bg-light-surface dark:bg-dark-surface rounded-lg p-md flex flex-col gap-xs transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                duration === 30
                  ? 'border-2 border-primary'
                  : 'border border-light-outline dark:border-dark-outline hover:border-primary'
              }`}
            >
              <div className="flex items-center justify-between gap-sm">
                <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                  30 дней (Интенсив)
                </span>
                {duration === 30 && (
                  <MaterialIcon name="check_circle" className="text-[20px] text-primary" />
                )}
              </div>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                2–3 часа в день, фокус на слабых местах.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setDuration(60)}
              className={`text-left h-full bg-light-surface dark:bg-dark-surface rounded-lg p-md flex flex-col gap-xs transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                duration === 60
                  ? 'border-2 border-primary'
                  : 'border border-light-outline dark:border-dark-outline hover:border-primary'
              }`}
            >
              <div className="flex items-center justify-between gap-sm">
                <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                  60 дней (Системно)
                </span>
                {duration === 60 && (
                  <MaterialIcon name="check_circle" className="text-[20px] text-primary" />
                )}
              </div>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                1–1.5 часа в день, полная проработка всех книг.
              </p>
            </button>
          </div>
        </section>

        {/* 4. Выбор целевого балла */}
        <section aria-label="Целевой балл" className="flex flex-col gap-sm">
          <div className="flex items-center justify-between">
            <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
              Целевой балл IELTS
            </span>
            <span className="font-mono text-mono-sm text-primary tabular-nums">
              Band {targetBand}
            </span>
          </div>
          <div className="grid grid-cols-4 gap-sm">
            {BAND_OPTIONS.map((band) => {
              const active = targetBand === band;
              return (
                <button
                  key={band}
                  type="button"
                  onClick={() => setTargetBand(band)}
                  className={`min-h-[44px] rounded-md border font-mono text-mono-md tabular-nums transition-colors duration-state-change ${
                    active
                      ? 'border-primary bg-primary text-on-primary'
                      : 'border-light-outline dark:border-dark-outline bg-light-background dark:bg-dark-background text-light-on-surface dark:text-dark-on-surface hover:border-primary'
                  }`}
                >
                  {band}
                </button>
              );
            })}
          </div>
        </section>

        {/* 5. Информационный блок */}
        <aside className="rounded-md bg-primary-container text-on-primary-container p-md flex items-start gap-md">
          <MaterialIcon name="info" className="text-[22px] shrink-0" />
          <p className="font-body text-body-sm text-pretty">
            Сначала вы пройдете реальный диагностический Mock Exam (как на официальном IELTS). На основе ваших баллов система составит точный план по книгам Cambridge IELTS.
          </p>
        </aside>

        {/* 6. Главная кнопка */}
        <button
          type="submit"
          className="w-full inline-flex items-center justify-center gap-sm px-lg py-sm min-h-[48px] rounded-md bg-primary text-on-primary font-label text-label-lg transition-colors duration-state-change hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
        >
          <span>Перейти к стартовому Mock Exam</span>
          <MaterialIcon name="arrow_forward" className="text-[20px]" />
        </button>
      </form>
    </div>
  );
};
