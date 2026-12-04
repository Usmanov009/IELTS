import React from 'react';
import { AppState } from '../../types/ielts';
import { MaterialIcon } from '../MaterialIcon';

interface TestReportFormProps {
  state: AppState;
  onBackToMocks: () => void;
  onOpenPlan: () => void;
  onOpenMistakes: () => void;
}

function getCefrLevel(band: number): { level: string; label: string } {
  if (band >= 8.5) return { level: 'C2', label: 'Expert User' };
  if (band >= 7.0) return { level: 'C1', label: 'Very Good / Good User' };
  if (band >= 5.5) return { level: 'B2', label: 'Modest / Competent User' };
  if (band >= 4.0) return { level: 'B1', label: 'Limited User' };
  return { level: 'A2', label: 'Intermittent User' };
}

export const TestReportForm: React.FC<TestReportFormProps> = ({
  state,
  onBackToMocks,
  onOpenPlan,
  onOpenMistakes,
}) => {
  const { profile, diagnostic } = state;
  const l = diagnostic.listening.band ?? 0;
  const r = diagnostic.reading.band ?? 0;
  const w = diagnostic.writing.band ?? 0;
  const s = diagnostic.speaking.band ?? 0;
  const overall = Math.round(((l + r + w + s) / 4) * 2) / 2;
  const cefr = getCefrLevel(overall);

  const todayStr = new Date().toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  return (
    <div className="min-h-screen bg-light-background dark:bg-dark-background text-light-on-surface dark:text-dark-on-surface flex flex-col">
      <header className="bg-light-surface dark:bg-dark-surface border-b border-light-outline dark:border-dark-outline px-lg py-md flex items-center justify-between">
        <div className="flex items-center gap-sm">
          <MaterialIcon name="verified" className="text-[22px] text-primary" />
          <span className="font-title text-title-md">IELTS Official Test Report Form (TRF)</span>
        </div>
        <button
          type="button"
          onClick={onBackToMocks}
          className="px-md py-xs rounded-sm border border-light-outline dark:border-dark-outline text-label-md hover:border-primary"
        >
          Back to Mock Hub
        </button>
      </header>

      <main className="flex-1 max-w-4xl w-full mx-auto p-lg flex flex-col gap-lg">
        {/* TRF Document Card */}
        <section className="bg-light-surface dark:bg-dark-surface border-2 border-primary/40 rounded-lg p-xl flex flex-col gap-lg">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-md pb-md border-b border-light-outline dark:border-dark-outline">
            <div className="flex flex-col gap-xs">
              <span className="font-mono text-mono-sm uppercase tracking-widest text-primary">
                International English Language Testing System
              </span>
              <h1 className="font-headline text-headline-lg">Test Report Form — Academic</h1>
              <div className="flex flex-wrap gap-md text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant pt-xs">
                <span>
                  Candidate: <strong className="text-light-on-surface dark:text-dark-on-surface">{profile.name}</strong>
                </span>
                <span>
                  Date: <strong className="text-light-on-surface dark:text-dark-on-surface">{todayStr}</strong>
                </span>
                <span>
                  Target Band: <strong className="text-light-on-surface dark:text-dark-on-surface">{profile.targetBand}</strong>
                </span>
              </div>
            </div>

            <div className="flex items-center gap-md bg-primary-container text-on-primary-container px-lg py-md rounded-md shrink-0">
              <div className="flex flex-col">
                <span className="font-label text-label-sm uppercase">Overall Band Score</span>
                <span className="font-display text-display-lg tabular-nums">{overall.toFixed(1)}</span>
              </div>
              <div className="border-l border-on-primary-container/20 pl-md flex flex-col">
                <span className="font-mono text-mono-lg font-bold">{cefr.level}</span>
                <span className="font-label text-label-sm">{cefr.label}</span>
              </div>
            </div>
          </div>

          {/* 4 Official Section Scores */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-md">
            {[
              {
                key: 'Listening',
                band: l,
                sub:
                  diagnostic.listening.correctCount !== undefined
                    ? `${diagnostic.listening.correctCount}/40 raw`
                    : 'Completed',
              },
              {
                key: 'Reading',
                band: r,
                sub:
                  diagnostic.reading.correctCount !== undefined
                    ? `${diagnostic.reading.correctCount}/40 raw`
                    : 'Completed',
              },
              {
                key: 'Writing',
                band: w,
                sub:
                  diagnostic.writing.writingEval?.task1Band !== undefined
                    ? `T1: ${diagnostic.writing.writingEval.task1Band.toFixed(1)} • T2: ${diagnostic.writing.writingEval.task2Band?.toFixed(1)}`
                    : 'Weighted 1/3 + 2/3',
              },
              {
                key: 'Speaking',
                band: s,
                sub: '3-Part Interview',
              },
            ].map((item) => (
              <div
                key={item.key}
                className="p-md rounded-md bg-light-background dark:bg-dark-background border border-light-outline dark:border-dark-outline flex flex-col gap-xs"
              >
                <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {item.key}
                </span>
                <span className="font-mono text-[28px] leading-tight font-bold text-primary tabular-nums">
                  {item.band.toFixed(1)}
                </span>
                <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {item.sub}
                </span>
              </div>
            ))}
          </div>

          {/* Detailed Writing & Speaking Criteria Breakdown */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-md">
            {diagnostic.writing.writingEval && (
              <div className="p-md rounded-md bg-light-background dark:bg-dark-background border border-light-outline dark:border-dark-outline flex flex-col gap-sm">
                <h2 className="font-title text-title-sm text-primary">Writing Criterion Breakdown</h2>
                <div className="grid grid-cols-4 gap-xs font-mono text-mono-sm tabular-nums">
                  <div>TA/TR: <strong>{diagnostic.writing.writingEval.ta.toFixed(1)}</strong></div>
                  <div>CC: <strong>{diagnostic.writing.writingEval.cc.toFixed(1)}</strong></div>
                  <div>LR: <strong>{diagnostic.writing.writingEval.lr.toFixed(1)}</strong></div>
                  <div>GRA: <strong>{diagnostic.writing.writingEval.gra.toFixed(1)}</strong></div>
                </div>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {diagnostic.writing.writingEval.summary}
                </p>
              </div>
            )}

            {diagnostic.speaking.speakingEval && (
              <div className="p-md rounded-md bg-light-background dark:bg-dark-background border border-light-outline dark:border-dark-outline flex flex-col gap-sm">
                <h2 className="font-title text-title-sm text-primary">Speaking Criterion Breakdown</h2>
                <div className="grid grid-cols-4 gap-xs font-mono text-mono-sm tabular-nums">
                  <div>FC: <strong>{diagnostic.speaking.speakingEval.fluency.toFixed(1)}</strong></div>
                  <div>LR: <strong>{diagnostic.speaking.speakingEval.lexical.toFixed(1)}</strong></div>
                  <div>GRA: <strong>{diagnostic.speaking.speakingEval.grammar.toFixed(1)}</strong></div>
                  <div>PR: <strong>{diagnostic.speaking.speakingEval.pronunciationScore.toFixed(1)}</strong></div>
                </div>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {diagnostic.speaking.speakingEval.summary}
                </p>
              </div>
            )}
          </div>

          <footer className="pt-md border-t border-light-outline dark:border-dark-outline flex flex-wrap items-center justify-between gap-md">
            <button
              type="button"
              onClick={onOpenMistakes}
              className="inline-flex items-center gap-xs px-md py-sm min-h-[44px] rounded-md border border-light-outline dark:border-dark-outline font-label text-label-md hover:border-primary"
            >
              <MaterialIcon name="fact_check" className="text-[18px]" />
              <span>Review All Mistakes &amp; Explanations</span>
            </button>

            <div className="flex items-center gap-sm">
              <button
                type="button"
                onClick={onBackToMocks}
                className="px-md py-sm min-h-[44px] rounded-md border border-light-outline dark:border-dark-outline font-label text-label-md"
              >
                Mock Hub
              </button>
              <button
                type="button"
                onClick={onOpenPlan}
                className="inline-flex items-center gap-xs px-lg py-sm min-h-[44px] rounded-md bg-primary text-on-primary font-label text-label-lg"
              >
                <span>Open Personalized Study Plan</span>
                <MaterialIcon name="arrow_forward" className="text-[18px]" />
              </button>
            </div>
          </footer>
        </section>
      </main>
    </div>
  );
};
