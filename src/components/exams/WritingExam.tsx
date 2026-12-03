import React, { useEffect, useState } from 'react';
import { WRITING_PROMPTS } from '../../data/examContent';
import { MistakeItem, SectionResult, TargetBand, WritingEvaluation } from '../../types/ielts';
import { MaterialIcon } from '../MaterialIcon';

interface WritingExamProps {
  targetBand: TargetBand;
  onExit: () => void;
  onComplete: (result: SectionResult, newMistakes: MistakeItem[]) => void;
}

function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export const WritingExam: React.FC<WritingExamProps> = ({
  targetBand,
  onExit,
  onComplete,
}) => {
  const [activeTask, setActiveTask] = useState<'task1' | 'task2'>('task1');
  const [task1Text, setTask1Text] = useState('');
  const [task2Text, setTask2Text] = useState('');
  const [secondsLeft, setSecondsLeft] = useState(60 * 60);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [evaluation, setEvaluation] = useState<WritingEvaluation | null>(null);

  useEffect(() => {
    if (evaluation) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(id);
  }, [evaluation]);

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const w1Count = countWords(task1Text);
  const w2Count = countWords(task2Text);

  const handleEvaluate = async () => {
    if (w1Count < 20 && w2Count < 20) {
      setErrorMsg('Напишите хотя бы краткий ответ для Task 1 или Task 2 (от 20 слов) перед отправкой на проверку AI.');
      return;
    }

    setLoading(true);
    setErrorMsg(null);

    try {
      const response = await fetch('/api/evaluate-writing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          task1Prompt: WRITING_PROMPTS.task1.instruction,
          task1Text,
          task2Prompt: WRITING_PROMPTS.task2.instruction,
          task2Text,
          targetBand,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Не удалось получить оценку от AI-экзаменатора.');
      }

      const evalData = data as WritingEvaluation;
      setEvaluation(evalData);

      const mistakes: MistakeItem[] = (evalData.rewrittenExamples || []).map((ex, idx) => ({
        id: `m-w-${Date.now()}-${idx}`,
        section: 'writing',
        category: 'AI Writing Feedback (LR / GRA)',
        source: 'Diagnostic Mock • Writing',
        question: 'Улучшение академического стиля и грамматики',
        userAnswer: ex.original,
        correctAnswer: ex.improved,
        explanation: ex.explanation,
        resolved: false,
        createdAt: 'Сегодня',
      }));

      onComplete(
        {
          section: 'writing',
          status: 'completed',
          band: evalData.overallBand,
          completedAt: new Date().toISOString(),
          writingEval: evalData,
        },
        mistakes
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Ошибка соединения с сервером оценки.');
    } finally {
      setLoading(false);
    }
  };

  const chartData = WRITING_PROMPTS.task1.data;
  const maxVal = 1800;

  return (
    <div className="min-h-screen bg-light-background dark:bg-dark-background text-light-on-surface dark:text-dark-on-surface flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-10 bg-light-surface dark:bg-dark-surface border-b border-light-outline dark:border-dark-outline px-lg py-md flex flex-wrap items-center justify-between gap-md">
        <div className="flex items-center gap-md">
          <button
            type="button"
            onClick={onExit}
            className="inline-flex items-center gap-xs px-md py-sm rounded-md border border-light-outline dark:border-dark-outline text-label-md hover:border-primary"
          >
            <MaterialIcon name="arrow_back" className="text-[18px]" />
            <span>Выйти</span>
          </button>
          <div className="flex flex-col">
            <span className="font-title text-title-md">IELTS Academic Writing</span>
            <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Оценка по критериям TA, CC, LR, GRA
            </span>
          </div>
        </div>

        <div className="flex items-center gap-md">
          <div className="inline-flex items-center gap-xs px-md py-sm rounded-md bg-light-background dark:bg-dark-background border border-light-outline dark:border-dark-outline font-mono text-mono-md tabular-nums">
            <MaterialIcon name="timer" className="text-[18px] text-primary" />
            <span>{formatTime(secondsLeft)}</span>
          </div>
          {!evaluation && (
            <button
              type="button"
              disabled={loading}
              onClick={handleEvaluate}
              className="inline-flex items-center gap-xs px-lg py-sm min-h-[40px] rounded-md bg-primary text-on-primary font-label text-label-lg hover:opacity-95 disabled:opacity-60"
            >
              <MaterialIcon name={loading ? 'hourglass_top' : 'auto_awesome'} className="text-[18px]" />
              <span>{loading ? 'Проверка AI...' : 'Отправить на проверку AI'}</span>
            </button>
          )}
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto p-lg flex flex-col gap-lg">
        {errorMsg && (
          <div className="p-md rounded-md bg-error-container text-on-error-container flex items-center justify-between gap-md">
            <div className="flex items-center gap-sm">
              <MaterialIcon name="error" className="text-[20px] shrink-0" />
              <span className="font-body text-body-md">{errorMsg}</span>
            </div>
            <button
              type="button"
              onClick={handleEvaluate}
              className="px-md py-xs rounded-md bg-light-surface text-light-on-surface font-label text-label-md shrink-0"
            >
              Повторить
            </button>
          </div>
        )}

        {evaluation && (
          <section className="bg-light-surface dark:bg-dark-surface border-2 border-success rounded-lg p-lg flex flex-col gap-lg">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-md pb-md border-b border-light-outline dark:border-dark-outline">
              <div>
                <span className="font-label text-label-md text-success">AI-проверка завершена</span>
                <h2 className="font-headline text-headline-lg tabular-nums">
                  Итоговый Writing Band: {evaluation.overallBand.toFixed(1)}
                </h2>
              </div>
              <button
                type="button"
                onClick={onExit}
                className="px-lg py-sm min-h-[44px] rounded-md bg-primary text-on-primary font-label text-label-lg self-start"
              >
                Вернуться в Mock Exam
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-md">
              {[
                { label: 'Task Achievement (TA)', score: evaluation.ta },
                { label: 'Coherence & Cohesion (CC)', score: evaluation.cc },
                { label: 'Lexical Resource (LR)', score: evaluation.lr },
                { label: 'Grammar Range (GRA)', score: evaluation.gra },
              ].map((c) => (
                <div
                  key={c.label}
                  className="p-md rounded-md bg-light-background dark:bg-dark-background border border-light-outline dark:border-dark-outline flex flex-col gap-xs"
                >
                  <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {c.label}
                  </span>
                  <span className="font-mono text-mono-lg text-primary tabular-nums">
                    {c.score.toFixed(1)}
                  </span>
                </div>
              ))}
            </div>

            <p className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
              {evaluation.summary}
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-md">
              <div className="p-md rounded-md bg-success-container/40 dark:bg-success-container/15 border border-success/30 flex flex-col gap-xs">
                <h3 className="font-title text-title-sm text-success">Сильные стороны</h3>
                <ul className="list-disc pl-md flex flex-col gap-xs text-body-sm">
                  {evaluation.strengths.map((s, i) => (
                    <li key={i}>{s}</li>
                  ))}
                </ul>
              </div>
              <div className="p-md rounded-md bg-warning-container/40 dark:bg-warning-container/15 border border-warning/30 flex flex-col gap-xs">
                <h3 className="font-title text-title-sm text-warning">Точки роста</h3>
                <ul className="list-disc pl-md flex flex-col gap-xs text-body-sm">
                  {evaluation.improvements.map((s, i) => (
                    <li key={i}>{s}</li>
                  ))}
                </ul>
              </div>
            </div>

            {evaluation.rewrittenExamples.length > 0 && (
              <div className="flex flex-col gap-sm">
                <h3 className="font-title text-title-md">Примеры улучшений (добавлены в «Ошибки»)</h3>
                {evaluation.rewrittenExamples.map((ex, i) => (
                  <div
                    key={i}
                    className="p-md rounded-md bg-light-background dark:bg-dark-background border border-light-outline dark:border-dark-outline flex flex-col gap-xs text-body-sm"
                  >
                    <p className="text-error line-through">{ex.original}</p>
                    <p className="text-success font-medium">{ex.improved}</p>
                    <p className="text-light-on-surface-variant dark:text-dark-on-surface-variant">{ex.explanation}</p>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Task Tabs */}
        <div className="flex items-center gap-sm">
          <button
            type="button"
            onClick={() => setActiveTask('task1')}
            className={`px-md py-sm rounded-md font-label text-label-lg border transition-colors ${
              activeTask === 'task1'
                ? 'bg-primary text-on-primary border-primary'
                : 'bg-light-surface dark:bg-dark-surface border-light-outline dark:border-dark-outline hover:border-primary'
            }`}
          >
            Task 1 • Описание графика ({w1Count}/150 слов)
          </button>
          <button
            type="button"
            onClick={() => setActiveTask('task2')}
            className={`px-md py-sm rounded-md font-label text-label-lg border transition-colors ${
              activeTask === 'task2'
                ? 'bg-primary text-on-primary border-primary'
                : 'bg-light-surface dark:bg-dark-surface border-light-outline dark:border-dark-outline hover:border-primary'
            }`}
          >
            Task 2 • Opinion Essay ({w2Count}/250 слов)
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-lg items-stretch">
          {/* Prompt + SVG Chart */}
          <section className="bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline rounded-lg p-lg flex flex-col gap-md">
            <h2 className="font-title text-title-lg">
              {activeTask === 'task1' ? WRITING_PROMPTS.task1.title : WRITING_PROMPTS.task2.title}
            </h2>
            <p className="font-exam text-exam-passage text-light-on-surface dark:text-dark-on-surface">
              {activeTask === 'task1'
                ? WRITING_PROMPTS.task1.instruction
                : WRITING_PROMPTS.task2.instruction}
            </p>

            {activeTask === 'task1' && (
              <div className="mt-sm p-md rounded-md bg-light-background dark:bg-dark-background border border-light-outline dark:border-dark-outline flex flex-col gap-sm">
                <div className="flex items-center justify-between text-label-md">
                  <span className="font-semibold">Global Renewable Energy Capacity (GW)</span>
                  <div className="flex items-center gap-md text-label-sm">
                    <span className="inline-flex items-center gap-xs">
                      <span className="w-2.5 h-2.5 rounded-sm bg-primary inline-block" /> Solar
                    </span>
                    <span className="inline-flex items-center gap-xs">
                      <span className="w-2.5 h-2.5 rounded-sm bg-success inline-block" /> Wind
                    </span>
                    <span className="inline-flex items-center gap-xs">
                      <span className="w-2.5 h-2.5 rounded-sm bg-warning inline-block" /> Hydro
                    </span>
                  </div>
                </div>

                <svg viewBox="0 0 420 200" className="w-full h-48 overflow-visible" role="img" aria-label="Renewable energy capacity chart">
                  {[0, 600, 1200, 1800].map((tick) => {
                    const y = 170 - (tick / maxVal) * 140;
                    return (
                      <g key={tick}>
                        <line x1="40" y1={y} x2="400" y2={y} stroke="currentColor" strokeOpacity="0.12" />
                        <text x="34" y={y + 4} textAnchor="end" className="fill-current opacity-60 text-[10px] font-mono">
                          {tick}
                        </text>
                      </g>
                    );
                  })}
                  {chartData.map((row, idx) => {
                    const groupX = 65 + idx * 85;
                    const solarH = (row.solar / maxVal) * 140;
                    const windH = (row.wind / maxVal) * 140;
                    const hydroH = (row.hydro / maxVal) * 140;
                    return (
                      <g key={row.year}>
                        <rect x={groupX} y={170 - solarH} width="18" height={solarH} rx="2" fill="#4F46E5" />
                        <rect x={groupX + 21} y={170 - windH} width="18" height={windH} rx="2" fill="#10B981" />
                        <rect x={groupX + 42} y={170 - hydroH} width="18" height={hydroH} rx="2" fill="#F59E0B" />
                        <text x={groupX + 30} y="188" textAnchor="middle" className="fill-current text-[11px] font-mono">
                          {row.year}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>
            )}

            <div className="mt-auto pt-md border-t border-light-outline dark:border-dark-outline text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {activeTask === 'task1'
                ? 'Рекомендуемый объем: от 150 слов • Время: ~20 минут.'
                : 'Рекомендуемый объем: от 250 слов • Время: ~40 минут.'}
            </div>
          </section>

          {/* Essay Editor */}
          <section className="bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline rounded-lg p-lg flex flex-col gap-md">
            <div className="flex items-center justify-between">
              <span className="font-title text-title-sm">Ваш текст ({activeTask === 'task1' ? 'Task 1' : 'Task 2'})</span>
              <span
                className={`font-mono text-mono-sm tabular-nums ${
                  (activeTask === 'task1' ? w1Count >= 150 : w2Count >= 250)
                    ? 'text-success'
                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                }`}
              >
                Слов: {activeTask === 'task1' ? w1Count : w2Count} /{' '}
                {activeTask === 'task1' ? 150 : 250}
              </span>
            </div>

            <textarea
              value={activeTask === 'task1' ? task1Text : task2Text}
              onChange={(e) =>
                activeTask === 'task1' ? setTask1Text(e.target.value) : setTask2Text(e.target.value)
              }
              disabled={Boolean(evaluation)}
              rows={14}
              placeholder={
                activeTask === 'task1'
                  ? 'Write your Task 1 report describing key trends and comparisons...'
                  : 'Write your Task 2 academic essay with clear thesis, body paragraphs, and conclusion...'
              }
              className="w-full flex-1 p-md rounded-md bg-light-background dark:bg-dark-background border border-light-outline dark:border-dark-outline font-body text-body-md focus:outline-none focus:ring-2 focus:ring-primary resize-y"
            />
          </section>
        </div>
      </main>
    </div>
  );
};
