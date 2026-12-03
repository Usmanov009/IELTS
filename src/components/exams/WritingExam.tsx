import React, { useCallback, useEffect, useRef, useState } from 'react';
import { WRITING_PROMPTS } from '../../data/examContent';
import { MistakeItem, SectionResult, TargetBand, WritingEvaluation } from '../../types/ielts';
import { MaterialIcon } from '../MaterialIcon';

interface WritingExamProps {
  targetBand: TargetBand;
  onExit: () => void;
  onComplete: (result: SectionResult, newMistakes: MistakeItem[]) => void;
  onProceedNext?: () => void;
  nextSectionLabel?: string;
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
  onProceedNext,
  nextSectionLabel,
}) => {
  const [started, setStarted] = useState(false);
  const [activeTask, setActiveTask] = useState<'task1' | 'task2'>('task1');
  const [task1Text, setTask1Text] = useState('');
  const [task2Text, setTask2Text] = useState('');
  const [secondsLeft, setSecondsLeft] = useState(60 * 60);
  const [loading, setLoading] = useState(false);
  const [confirmExit, setConfirmExit] = useState(false);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [evaluation, setEvaluation] = useState<WritingEvaluation | null>(null);

  const task1Ref = useRef(task1Text);
  task1Ref.current = task1Text;
  const task2Ref = useRef(task2Text);
  task2Ref.current = task2Text;
  const autoSubmittedRef = useRef(false);

  const submitToExaminer = useCallback(async (isAutoSubmit = false) => {
    const t1 = task1Ref.current;
    const t2 = task2Ref.current;
    const c1 = countWords(t1);
    const c2 = countWords(t2);

    if (!isAutoSubmit && c1 < 10 && c2 < 10) {
      setConfirmSubmit(false);
      setErrorMsg('Напишите хотя бы краткий ответ для Task 1 или Task 2 перед отправкой на проверку AI.');
      return;
    }

    setConfirmSubmit(false);
    setLoading(true);
    setErrorMsg(null);

    try {
      const response = await fetch('/api/evaluate-writing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          task1Prompt: WRITING_PROMPTS.task1.instruction,
          task1Text: t1,
          task2Prompt: WRITING_PROMPTS.task2.instruction,
          task2Text: t2,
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
        source: 'Official Mock • Writing',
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
  }, [onComplete, targetBand]);

  useEffect(() => {
    if (!started || evaluation) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(id);
          if (!autoSubmittedRef.current) {
            autoSubmittedRef.current = true;
            submitToExaminer(true);
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [started, evaluation, submitToExaminer]);

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const w1Count = countWords(task1Text);
  const w2Count = countWords(task2Text);
  const chartData = WRITING_PROMPTS.task1.data;
  const maxVal = 1800;

  if (!started) {
    return (
      <div className="min-h-screen bg-light-background dark:bg-dark-background text-light-on-surface dark:text-dark-on-surface flex flex-col">
        <header className="bg-light-surface dark:bg-dark-surface border-b border-light-outline dark:border-dark-outline px-lg py-md flex items-center justify-between">
          <button
            type="button"
            onClick={onExit}
            className="inline-flex items-center gap-xs px-md py-sm rounded-md border border-light-outline dark:border-dark-outline text-label-md hover:border-primary"
          >
            <MaterialIcon name="arrow_back" className="text-[18px]" />
            <span>Выйти</span>
          </button>
          <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            IELTS Academic • Computer-Delivered Format
          </span>
        </header>

        <main className="flex-1 flex items-center justify-center p-lg">
          <section className="max-w-2xl w-full bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline rounded-lg p-xl flex flex-col gap-lg">
            <div className="flex items-center gap-md">
              <div className="w-12 h-12 rounded-md bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
                <MaterialIcon name="edit_note" className="text-[26px]" />
              </div>
              <div>
                <h1 className="font-headline text-headline-md">IELTS Academic Writing — Instructions</h1>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Task 1 & Task 2 • 60 minutes total
                </p>
              </div>
            </div>

            <div className="p-md rounded-md bg-light-background dark:bg-dark-background border border-light-outline dark:border-dark-outline flex flex-col gap-sm">
              <p className="font-title text-title-sm">Official Examination Rules:</p>
              <ul className="list-disc pl-lg flex flex-col gap-xs text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                <li><strong>Task 1:</strong> Write at least <strong>150 words</strong> (recommended 20 minutes). Carries <strong>1/3</strong> of the final Writing band.</li>
                <li><strong>Task 2:</strong> Write at least <strong>250 words</strong> (recommended 40 minutes). Carries <strong>2/3</strong> of the final Writing band.</li>
                <li>Browser spellcheck is disabled during the test, matching official CD-IELTS exam workstations.</li>
                <li>You may switch freely between Task 1 and Task 2. At <code>00:00</code>, responses are submitted automatically.</li>
              </ul>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setStarted(true)}
                className="inline-flex items-center gap-xs px-xl py-sm min-h-[44px] rounded-md bg-primary text-on-primary font-label text-label-lg hover:opacity-95"
              >
                <MaterialIcon name="play_arrow" className="text-[20px]" />
                <span>Start Writing Test</span>
              </button>
            </div>
          </section>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-light-background dark:bg-dark-background text-light-on-surface dark:text-dark-on-surface flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-10 bg-light-surface dark:bg-dark-surface border-b border-light-outline dark:border-dark-outline px-lg py-md flex flex-wrap items-center justify-between gap-md">
        <div className="flex items-center gap-md">
          <button
            type="button"
            onClick={() => (evaluation ? onExit() : setConfirmExit(true))}
            className="inline-flex items-center gap-xs px-md py-sm rounded-md border border-light-outline dark:border-dark-outline text-label-md hover:border-primary"
          >
            <MaterialIcon name="arrow_back" className="text-[18px]" />
            <span>Выйти</span>
          </button>
          <div className="flex flex-col">
            <span className="font-title text-title-md">IELTS Academic Writing</span>
            <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Task 1 (1/3) + Task 2 (2/3) • TA/TR, CC, LR, GRA
            </span>
          </div>
        </div>

        <div className="flex items-center gap-md">
          <div
            className={`inline-flex items-center gap-xs px-md py-sm rounded-md border font-mono text-mono-md tabular-nums ${
              secondsLeft <= 300
                ? 'bg-warning-container text-on-warning-container border-warning'
                : 'bg-light-background dark:bg-dark-background border-light-outline dark:border-dark-outline'
            }`}
          >
            <MaterialIcon name="timer" className="text-[18px] text-primary" />
            <span>{formatTime(secondsLeft)}</span>
          </div>
          {!evaluation && (
            <button
              type="button"
              disabled={loading}
              onClick={() => setConfirmSubmit(true)}
              className="inline-flex items-center gap-xs px-lg py-sm min-h-[40px] rounded-md bg-primary text-on-primary font-label text-label-lg hover:opacity-95 disabled:opacity-60"
            >
              <MaterialIcon name={loading ? 'hourglass_top' : 'auto_awesome'} className="text-[18px]" />
              <span>{loading ? 'Проверка AI...' : 'Завершить и оценить'}</span>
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
              onClick={() => submitToExaminer(false)}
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
                <span className="font-label text-label-md text-success">Official Weighted Writing Evaluation</span>
                <h2 className="font-headline text-headline-lg tabular-nums">
                  Overall Writing Band: {evaluation.overallBand.toFixed(1)}
                </h2>
                {evaluation.task1Band !== undefined && evaluation.task2Band !== undefined && (
                  <p className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                    Task 1 (1/3): Band {evaluation.task1Band.toFixed(1)} • Task 2 (2/3): Band {evaluation.task2Band.toFixed(1)}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-sm shrink-0">
                <button
                  type="button"
                  onClick={onExit}
                  className="px-md py-sm min-h-[44px] rounded-md border border-light-outline dark:border-dark-outline font-label text-label-md"
                >
                  В Mock Hub
                </button>
                {onProceedNext && (
                  <button
                    type="button"
                    onClick={onProceedNext}
                    className="inline-flex items-center gap-xs px-lg py-sm min-h-[44px] rounded-md bg-primary text-on-primary font-label text-label-lg"
                  >
                    <span>{nextSectionLabel || 'Следующая секция'}</span>
                    <MaterialIcon name="arrow_forward" className="text-[18px]" />
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-md">
              {[
                { label: 'Task Achievement / Response', score: evaluation.ta },
                { label: 'Coherence & Cohesion', score: evaluation.cc },
                { label: 'Lexical Resource', score: evaluation.lr },
                { label: 'Grammar Range & Accuracy', score: evaluation.gra },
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
        <div className="flex items-center gap-sm flex-wrap">
          <button
            type="button"
            onClick={() => setActiveTask('task1')}
            className={`px-md py-sm rounded-md font-label text-label-lg border transition-colors ${
              activeTask === 'task1'
                ? 'bg-primary text-on-primary border-primary'
                : 'bg-light-surface dark:bg-dark-surface border-light-outline dark:border-dark-outline hover:border-primary'
            }`}
          >
            Task 1 • Academic Chart ({w1Count}/150 words)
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
            Task 2 • Opinion Essay ({w2Count}/250 words)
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
                <div className="flex items-center justify-between text-label-md flex-wrap gap-sm">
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
                ? 'Minimum: 150 words • Recommended time: 20 minutes • Weight: 1/3.'
                : 'Minimum: 250 words • Recommended time: 40 minutes • Weight: 2/3.'}
            </div>
          </section>

          {/* Essay Editor (spellcheck disabled like real CD-IELTS) */}
          <section className="bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline rounded-lg p-lg flex flex-col gap-md">
            <div className="flex items-center justify-between">
              <span className="font-title text-title-sm">Your Response ({activeTask === 'task1' ? 'Task 1' : 'Task 2'})</span>
              <span
                className={`font-mono text-mono-sm tabular-nums ${
                  (activeTask === 'task1' ? w1Count >= 150 : w2Count >= 250)
                    ? 'text-success'
                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                }`}
              >
                Words: {activeTask === 'task1' ? w1Count : w2Count} /{' '}
                {activeTask === 'task1' ? 150 : 250}
              </span>
            </div>

            <textarea
              value={activeTask === 'task1' ? task1Text : task2Text}
              onChange={(e) =>
                activeTask === 'task1' ? setTask1Text(e.target.value) : setTask2Text(e.target.value)
              }
              disabled={Boolean(evaluation)}
              spellCheck={false}
              autoCorrect="off"
              autoCapitalize="off"
              rows={15}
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

      {/* Exit Modal */}
      {confirmExit && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-md">
          <div className="max-w-md w-full bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline rounded-lg p-lg flex flex-col gap-md">
            <h2 className="font-title text-title-md">Выйти из Writing Exam?</h2>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Написанный текст не будет сохранён и отправлен на оценку.
            </p>
            <div className="flex justify-end gap-sm">
              <button
                type="button"
                onClick={() => setConfirmExit(false)}
                className="px-md py-sm rounded-md border border-light-outline dark:border-dark-outline text-label-md"
              >
                Продолжить
              </button>
              <button
                type="button"
                onClick={onExit}
                className="px-md py-sm rounded-md bg-error text-white text-label-md"
              >
                Выйти
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Submit Confirmation Modal */}
      {confirmSubmit && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-md">
          <div className="max-w-md w-full bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline rounded-lg p-lg flex flex-col gap-md">
            <h2 className="font-title text-title-md">Отправить Writing на проверку?</h2>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Task 1: {w1Count}/150 слов • Task 2: {w2Count}/250 слов.
              {(w1Count < 150 || w2Count < 250) &&
                ' Внимание: на реальном экзамене недобор слов снижает балл TA/TR.'}
            </p>
            <div className="flex justify-end gap-sm">
              <button
                type="button"
                onClick={() => setConfirmSubmit(false)}
                className="px-md py-sm rounded-md border border-light-outline dark:border-dark-outline text-label-md"
              >
                Дописать
              </button>
              <button
                type="button"
                onClick={() => submitToExaminer(false)}
                className="px-md py-sm rounded-md bg-primary text-on-primary text-label-md"
              >
                Отправить AI-экзаменатору
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
