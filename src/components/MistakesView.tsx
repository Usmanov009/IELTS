import React, { useMemo, useState } from 'react';
import { MistakeItem, SectionKey } from '../types/ielts';
import { MaterialIcon } from './MaterialIcon';

interface MistakesViewProps {
  mistakes: MistakeItem[];
  onToggleResolved: (id: string) => void;
  onPracticeSection: (section: SectionKey) => void;
}

const FILTER_OPTIONS: Array<{ id: 'all' | SectionKey; label: string }> = [
  { id: 'all', label: 'Все секции' },
  { id: 'listening', label: 'Listening' },
  { id: 'reading', label: 'Reading' },
  { id: 'writing', label: 'Writing' },
  { id: 'speaking', label: 'Speaking' },
];

export const MistakesView: React.FC<MistakesViewProps> = ({
  mistakes,
  onToggleResolved,
  onPracticeSection,
}) => {
  const [sectionFilter, setSectionFilter] = useState<'all' | SectionKey>('all');
  const [showResolved, setShowResolved] = useState<'active' | 'resolved'>('active');

  const filtered = useMemo(() => {
    return mistakes.filter((m) => {
      const matchesSection = sectionFilter === 'all' || m.section === sectionFilter;
      const matchesStatus = showResolved === 'active' ? !m.resolved : m.resolved;
      return matchesSection && matchesStatus;
    });
  }, [mistakes, sectionFilter, showResolved]);

  const activeCount = mistakes.filter((m) => !m.resolved).length;
  const resolvedCount = mistakes.filter((m) => m.resolved).length;

  return (
    <>
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-md">
        <div className="flex flex-col gap-xs">
          <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
            Банк ошибок и разбор AI
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Все промахи из Mock-тестов и рекомендации по Writing/Speaking собраны для повторения.
          </p>
        </div>

        <div className="flex items-center gap-xs p-xs rounded-md bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline self-start">
          <button
            type="button"
            onClick={() => setShowResolved('active')}
            className={`px-md py-xs rounded-sm font-label text-label-md transition-colors ${
              showResolved === 'active'
                ? 'bg-primary text-on-primary'
                : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
            }`}
          >
            На повторении ({activeCount})
          </button>
          <button
            type="button"
            onClick={() => setShowResolved('resolved')}
            className={`px-md py-xs rounded-sm font-label text-label-md transition-colors ${
              showResolved === 'resolved'
                ? 'bg-primary text-on-primary'
                : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
            }`}
          >
            Изучено ({resolvedCount})
          </button>
        </div>
      </header>

      {/* Section filter bar */}
      <div className="flex items-center gap-sm overflow-x-auto pb-xs">
        {FILTER_OPTIONS.map((opt) => {
          const active = sectionFilter === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => setSectionFilter(opt.id)}
              className={`px-md py-sm rounded-md font-label text-label-md whitespace-nowrap shrink-0 border transition-colors ${
                active
                  ? 'bg-primary-container text-on-primary-container border-primary'
                  : 'bg-light-surface dark:bg-dark-surface text-light-on-surface-variant dark:text-dark-on-surface-variant border-light-outline dark:border-dark-outline hover:border-primary'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <section className="bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline rounded-lg p-xl flex flex-col items-center text-center gap-sm">
          <MaterialIcon name="task_alt" className="text-[32px] text-success" />
          <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
            {showResolved === 'active' ? 'Нет активных ошибок в этой категории' : 'Список изученных ошибок пуст'}
          </h2>
          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Новые карточки автоматически добавляются после прохождения секций Mock Exam.
          </p>
        </section>
      ) : (
        <div className="flex flex-col gap-md">
          {filtered.map((item) => (
            <article
              key={item.id}
              className="bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline rounded-lg p-lg flex flex-col gap-md"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-sm">
                <div className="flex items-center gap-sm flex-wrap text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  <span className="font-title text-title-sm text-primary uppercase">{item.section}</span>
                  <span aria-hidden="true">·</span>
                  <span>{item.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>{item.source}</span>
                </div>
                <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {item.createdAt}
                </span>
              </div>

              <p className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                {item.question}
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-md">
                <div className="p-md rounded-md bg-error-container/50 dark:bg-error-container/15 border border-error/30 flex flex-col gap-xs">
                  <span className="font-label text-label-md text-error">Ваш ответ</span>
                  <span className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
                    {item.userAnswer || '—'}
                  </span>
                </div>
                <div className="p-md rounded-md bg-success-container/50 dark:bg-success-container/15 border border-success/30 flex flex-col gap-xs">
                  <span className="font-label text-label-md text-success">Эталон / Band 7.5+</span>
                  <span className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
                    {item.correctAnswer}
                  </span>
                </div>
              </div>

              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {item.explanation}
              </p>

              <footer className="pt-md border-t border-light-outline dark:border-dark-outline flex flex-wrap items-center justify-between gap-sm">
                <button
                  type="button"
                  onClick={() => onPracticeSection(item.section)}
                  className="inline-flex items-center gap-xs px-md py-sm rounded-md border border-light-outline dark:border-dark-outline text-label-md text-light-on-surface dark:text-dark-on-surface hover:border-primary transition-colors"
                >
                  <MaterialIcon name="replay" className="text-[16px]" />
                  <span>Закрепить в тренажере</span>
                </button>
                <button
                  type="button"
                  onClick={() => onToggleResolved(item.id)}
                  className={`inline-flex items-center gap-xs px-md py-sm rounded-md font-label text-label-md transition-colors ${
                    item.resolved
                      ? 'border border-light-outline dark:border-dark-outline text-light-on-surface-variant dark:text-dark-on-surface-variant'
                      : 'bg-primary text-on-primary hover:opacity-95'
                  }`}
                >
                  <MaterialIcon name={item.resolved ? 'undo' : 'check_circle'} className="text-[16px]" />
                  <span>{item.resolved ? 'Вернуть в повторение' : 'Отметить изученным'}</span>
                </button>
              </footer>
            </article>
          ))}
        </div>
      )}
    </>
  );
};
