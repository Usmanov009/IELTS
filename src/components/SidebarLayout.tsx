import React from 'react';
import { NavTab, UserProfile } from '../types/ielts';
import { MaterialIcon } from './MaterialIcon';

interface SidebarLayoutProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  onOpenOnboarding: () => void;
  profile: UserProfile;
  planUnlocked: boolean;
  unresolvedMistakesCount: number;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  children: React.ReactNode;
}

export const SidebarLayout: React.FC<SidebarLayoutProps> = ({
  activeTab,
  onSelectTab,
  onOpenOnboarding,
  profile,
  planUnlocked,
  unresolvedMistakesCount,
  theme,
  onToggleTheme,
  children,
}) => {
  const navItems: Array<{ id: NavTab; label: string; icon: string; locked?: boolean; count?: number }> = [
    { id: 'home', label: 'Главная', icon: 'home' },
    { id: 'plan', label: 'План', icon: 'calendar_today', locked: !planUnlocked },
    { id: 'mocks', label: 'Мок-тесты', icon: 'assignment' },
    { id: 'mistakes', label: 'Ошибки', icon: 'psychology', count: unresolvedMistakesCount },
  ];

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-light-background dark:bg-dark-background text-light-on-surface dark:text-dark-on-surface">
      {/* Persistent Desktop Left Sidebar (240px) */}
      <aside className="w-full lg:w-[240px] shrink-0 bg-light-surface dark:bg-dark-surface border-b lg:border-b-0 lg:border-r border-light-outline dark:border-dark-outline p-lg flex flex-col justify-between gap-lg lg:min-h-screen">
        <div className="flex flex-col gap-lg">
          <div className="flex items-center justify-between gap-sm">
            <button
              type="button"
              onClick={() => onSelectTab('home')}
              className="flex items-center gap-sm text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-md"
            >
              <div className="w-9 h-9 rounded-md bg-primary text-on-primary flex items-center justify-center shrink-0">
                <MaterialIcon name="school" className="text-[20px]" />
              </div>
              <div className="flex flex-col">
                <span className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface whitespace-nowrap">
                  IELTS AI
                </span>
                <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant whitespace-nowrap tabular-nums">
                  Band {profile.targetBand}
                </span>
              </div>
            </button>
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label="Переключить тему"
              className="inline-flex items-center justify-center w-9 h-9 rounded-md bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface border border-light-outline dark:border-dark-outline transition-colors duration-state-change hover:bg-light-background dark:hover:bg-dark-background"
            >
              <MaterialIcon name={theme === 'dark' ? 'light_mode' : 'dark_mode'} className="text-[18px]" />
            </button>
          </div>

          <nav aria-label="Основная навигация" className="flex flex-row lg:flex-col gap-xs overflow-x-auto">
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex items-center justify-between gap-sm px-md py-sm rounded-md font-label text-label-lg whitespace-nowrap shrink-0 transition-colors duration-state-change ${
                    isActive
                      ? 'bg-primary-container text-on-primary-container'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-background dark:hover:bg-dark-background'
                  }`}
                >
                  <span className="flex items-center gap-sm">
                    <MaterialIcon name={item.icon} className="text-[20px]" />
                    <span>{item.label}</span>
                  </span>
                  {item.locked && <MaterialIcon name="lock" className="text-[16px]" />}
                  {!item.locked && item.count !== undefined && item.count > 0 && (
                    <span className="font-mono text-mono-sm tabular-nums opacity-80">{item.count}</span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="hidden lg:flex flex-col gap-sm">
          <div className="flex flex-col gap-xs p-md rounded-md bg-light-background dark:bg-dark-background border border-light-outline dark:border-dark-outline">
            <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Выбранный режим
            </span>
            <span className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
              {profile.duration} дней • {profile.duration === 30 ? 'Интенсив' : 'Системно'}
            </span>
            <span className="font-mono text-mono-sm text-primary tabular-nums">
              Target: Band {profile.targetBand}
            </span>
          </div>
          <button
            type="button"
            onClick={onOpenOnboarding}
            className="flex items-center justify-center gap-xs px-md py-sm rounded-md border border-light-outline dark:border-dark-outline text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface hover:bg-light-background dark:hover:bg-dark-background transition-colors"
          >
            <MaterialIcon name="tune" className="text-[16px]" />
            <span>Изменить цель</span>
          </button>
        </div>
      </aside>

      {/* Main Workspace */}
      <main className="flex-1 p-lg lg:p-xl max-w-5xl w-full mx-auto flex flex-col gap-lg">
        {children}
      </main>
    </div>
  );
};
