import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { WRITING_PROMPTS } from '../../data/examContent';
import { MistakeItem, SectionResult, TargetBand, WritingEvaluation } from '../../types/ielts';
import { MaterialIcon } from '../MaterialIcon';
import {
  CdContrastTheme,
  CdExamBottomBar,
  CdExamTopBar,
  CdNavGroup,
  CdTextSize,
  getContrastClasses,
  getTextSizeClass,
} from './CdIeltsChrome';

interface WritingExamProps {
  candidateName?: string;
  fullMockMode?: boolean;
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
  candidateName = 'Candidate',
  fullMockMode = false,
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
  const [textSize, setTextSize] = useState<CdTextSize>('standard');
  const [contrast, setContrast] = useState<CdContrastTheme>('standard');
  const [isHidden, setIsHidden] = useState(false);
  const [splitPercent, setSplitPercent] = useState(46);
  const [clipboardText, setClipboardText] = useState('');

  const task1Ref = useRef(task1Text);
  task1Ref.current = task1Text;
  const task2Ref = useRef(task2Text);
  task2Ref.current = task2Text;
  const autoSubmittedRef = useRef(false);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const workspaceRef = useRef<HTMLDivElement | null>(null);
  const draggingSplitRef = useRef(false);

  const submitToExaminer = useCallback(
    async (isAutoSubmit = false) => {
      const t1 = task1Ref.current;
      const t2 = task2Ref.current;
      const c1 = countWords(t1);
      const c2 = countWords(t2);

      if (!isAutoSubmit && c1 < 10 && c2 < 10) {
        setConfirmSubmit(false);
        setErrorMsg('Please write at least a brief response for Task 1 or Task 2 before submitting.');
        return;
      }

      setConfirmSubmit(false);
      setIsHidden(false);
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
          throw new Error(data.error || 'Could not retrieve AI Examiner evaluation.');
        }

        const evalData = data as WritingEvaluation;
        setEvaluation(evalData);

        const mistakes: MistakeItem[] = (evalData.rewrittenExamples || []).map((ex, idx) => ({
          id: `m-w-${Date.now()}-${idx}`,
          section: 'writing',
          category: 'AI Writing Feedback (LR / GRA)',
          source: 'Official Mock • Writing',
          question: 'Academic style & grammar improvement',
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
        setErrorMsg(err instanceof Error ? err.message : 'Connection error with grading server.');
      } finally {
        setLoading(false);
      }
    },
    [onComplete, targetBand]
  );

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

  // Draggable split-screen divider
  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (!draggingSplitRef.current || !workspaceRef.current) return;
      const rect = workspaceRef.current.getBoundingClientRect();
      const pct = ((e.clientX - rect.left) / rect.width) * 100;
      setSplitPercent(Math.min(65, Math.max(35, pct)));
    };
    const onUp = () => {
      draggingSplitRef.current = false;
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, []);

  const w1Count = countWords(task1Text);
  const w2Count = countWords(task2Text);
  const chartData = WRITING_PROMPTS.task1.data;
  const maxVal = 1800;

  const activeText = activeTask === 'task1' ? task1Text : task2Text;
  const setActiveText = (next: string) => {
    if (activeTask === 'task1') setTask1Text(next);
    else setTask2Text(next);
  };

  // Official CD-IELTS Cut / Copy / Paste editor controls
  const handleEditorAction = (action: 'cut' | 'copy' | 'paste') => {
    const el = textareaRef.current;
    if (!el || evaluation) return;
    const start = el.selectionStart ?? 0;
    const end = el.selectionEnd ?? 0;

    if (action === 'copy' || action === 'cut') {
      if (end <= start) return;
      const selected = activeText.slice(start, end);
      setClipboardText(selected);
      navigator.clipboard?.writeText(selected).catch(() => {});
      if (action === 'cut') {
        const updated = activeText.slice(0, start) + activeText.slice(end);
        setActiveText(updated);
        requestAnimationFrame(() => {
          el.focus();
          el.setSelectionRange(start, start);
        });
      }
      return;
    }

    if (action === 'paste') {
      const insertText = (txt: string) => {
        if (!txt) return;
        const updated = activeText.slice(0, start) + txt + activeText.slice(end);
        setActiveText(updated);
        requestAnimationFrame(() => {
          el.focus();
          const pos = start + txt.length;
          el.setSelectionRange(pos, pos);
        });
      };

      if (navigator.clipboard?.readText) {
        navigator.clipboard
          .readText()
          .then((txt) => insertText(txt || clipboardText))
          .catch(() => insertText(clipboardText));
      } else {
        insertText(clipboardText);
      }
    }
  };

  const navGroups: CdNavGroup[] = useMemo(
    () => [
      {
        id: 'task1',
        label: 'Part 1 (150+ words)',
        active: activeTask === 'task1',
        onSelectGroup: () => setActiveTask('task1'),
        questions: [
          {
            id: 'w-task1',
            number: 1,
            answered: w1Count > 0,
            flagged: false,
          },
        ],
      },
      {
        id: 'task2',
        label: 'Part 2 (250+ words)',
        active: activeTask === 'task2',
        onSelectGroup: () => setActiveTask('task2'),
        questions: [
          {
            id: 'w-task2',
            number: 2,
            answered: w2Count > 0,
            flagged: false,
          },
        ],
      },
    ],
    [activeTask, w1Count, w2Count]
  );

  const c = getContrastClasses(contrast);
  const textClass = getTextSizeClass(textSize);

  /* ---------- Pre-Test Instructions Screen ---------- */
  if (!started) {
    return (
      <div className={`min-h-screen flex flex-col ${c.shell}`}>
        <header className={`border-b px-lg py-md flex items-center justify-between ${c.bar}`}>
          <button
            type="button"
            onClick={onExit}
            className={`inline-flex items-center gap-xs px-md py-xs rounded-sm border text-label-md hover:border-primary ${c.border}`}
          >
            <MaterialIcon name="arrow_back" className="text-[18px]" />
            <span>Exit</span>
          </button>
          <span className={`font-mono text-mono-sm ${c.muted}`}>
            IELTS Academic • Computer-Delivered Writing
          </span>
        </header>

        <main className="flex-1 flex items-center justify-center p-lg">
          <section className={`max-w-2xl w-full border rounded-lg p-xl flex flex-col gap-lg ${c.pane}`}>
            <div className="flex items-center justify-between gap-md flex-wrap pb-md border-b border-light-outline dark:border-dark-outline">
              <div className="flex items-center gap-md">
                <div className="w-12 h-12 rounded-md bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
                  <MaterialIcon name="edit_note" className="text-[26px]" />
                </div>
                <div>
                  <h1 className="font-headline text-headline-md">IELTS Academic Writing</h1>
                  <p className={`font-body text-body-sm ${c.muted}`}>
                    Time: 1 hour (60 minutes) • Part 1 &amp; Part 2
                  </p>
                </div>
              </div>
              <span className="font-mono text-mono-sm px-sm py-xs rounded-sm bg-primary/10 text-primary">
                Candidate: {candidateName}
              </span>
            </div>

            <div className={`p-md rounded-md border flex flex-col gap-sm ${c.subPane}`}>
              <p className="font-title text-title-sm">INSTRUCTIONS TO CANDIDATES</p>
              <ul className={`list-disc pl-lg flex flex-col gap-xs text-body-sm ${c.muted}`}>
                <li><strong>Part 1:</strong> Write at least <strong>150 words</strong> (recommended 20 minutes). Carries <strong>1/3</strong> of the final Writing band.</li>
                <li><strong>Part 2:</strong> Write at least <strong>250 words</strong> (recommended 40 minutes). Carries <strong>2/3</strong> of the final Writing band.</li>
                <li>Spellcheck and autocorrect are strictly disabled, matching official CD-IELTS test workstations.</li>
                <li>You may switch freely between Part 1 and Part 2 at any time. At <code>00:00</code>, responses submit automatically.</li>
              </ul>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setStarted(true)}
                className="inline-flex items-center gap-xs px-xl py-sm min-h-[44px] rounded-sm bg-primary text-on-primary font-label text-label-lg hover:opacity-95"
              >
                <MaterialIcon name="play_arrow" className="text-[20px]" />
                <span>Start Test</span>
              </button>
            </div>
          </section>
        </main>
      </div>
    );
  }

  /* ---------- Full Mock Mode Transition Screen After Writing Submission ---------- */
  if (evaluation && fullMockMode) {
    return (
      <div className={`h-screen flex flex-col ${c.shell}`}>
        <CdExamTopBar
          candidateName={candidateName}
          sectionLabel="Writing Test Completed"
          subLabel="Part 3 of 4 Complete"
          secondsLeft={0}
          textSize={textSize}
          onTextSizeChange={setTextSize}
          contrast={contrast}
          onContrastChange={setContrast}
          isHidden={false}
          onToggleHide={() => {}}
          onExit={onExit}
          submitted
        />
        <main className="flex-1 flex items-center justify-center p-lg">
          <section className={`max-w-xl w-full border rounded-lg p-xl flex flex-col gap-lg text-center items-center ${c.pane}`}>
            <div className="w-14 h-14 rounded-full bg-success-container text-on-success-container flex items-center justify-center">
              <MaterialIcon name="check_circle" className="text-[32px]" />
            </div>
            <div className="flex flex-col gap-xs">
              <span className="font-mono text-mono-sm uppercase tracking-wider text-primary">
                End of Academic Writing Test
              </span>
              <h1 className="font-headline text-headline-md">
                Your Writing scripts have been submitted (Part 1: {w1Count}w • Part 2: {w2Count}w)
              </h1>
              <p className={`font-body text-body-md ${c.muted}`}>
                Proceed to the final section: the 11–14 minute 3-Part Speaking Interview. Your Official Test Report Form will appear immediately after Speaking.
              </p>
            </div>
            <div className="flex items-center gap-md pt-sm">
              <button
                type="button"
                onClick={onExit}
                className={`px-md py-sm min-h-[44px] rounded-sm border font-label text-label-md ${c.border}`}
              >
                Save &amp; Exit
              </button>
              {onProceedNext && (
                <button
                  type="button"
                  onClick={onProceedNext}
                  className="inline-flex items-center gap-xs px-xl py-sm min-h-[44px] rounded-sm bg-primary text-on-primary font-label text-label-lg"
                >
                  <span>{nextSectionLabel || 'Continue to Speaking Interview (11–14 min)'}</span>
                  <MaterialIcon name="arrow_forward" className="text-[18px]" />
                </button>
              )}
            </div>
          </section>
        </main>
      </div>
    );
  }

  return (
    <div className={`h-screen flex flex-col overflow-hidden ${c.shell}`}>
      <CdExamTopBar
        candidateName={candidateName}
        sectionLabel="Academic Writing"
        subLabel={`${activeTask === 'task1' ? `Part 1 (${w1Count} words)` : `Part 2 (${w2Count} words)`}`}
        secondsLeft={secondsLeft}
        timerWarningAt={300}
        textSize={textSize}
        onTextSizeChange={setTextSize}
        contrast={contrast}
        onContrastChange={setContrast}
        isHidden={isHidden}
        onToggleHide={() => setIsHidden((v) => !v)}
        onExit={() => (evaluation ? onExit() : setConfirmExit(true))}
        onSubmit={() => setConfirmSubmit(true)}
        submitLabel={loading ? 'Grading...' : 'Finish Section'}
        submitDisabled={loading}
        submitted={Boolean(evaluation)}
      />

      {/* Part Switcher Header Strip */}
      <div className={`shrink-0 border-b px-md sm:px-lg py-xs flex flex-wrap items-center justify-between gap-sm ${c.bar}`}>
        <div className="flex items-center gap-xs">
          <button
            type="button"
            onClick={() => setActiveTask('task1')}
            className={`px-md py-1 rounded-sm font-label text-label-md border transition-colors ${
              activeTask === 'task1'
                ? 'bg-primary text-on-primary border-primary'
                : `${c.subPane} hover:border-primary`
            }`}
          >
            Part 1 • Academic Chart ({w1Count} words)
          </button>
          <button
            type="button"
            onClick={() => setActiveTask('task2')}
            className={`px-md py-1 rounded-sm font-label text-label-md border transition-colors ${
              activeTask === 'task2'
                ? 'bg-primary text-on-primary border-primary'
                : `${c.subPane} hover:border-primary`
            }`}
          >
            Part 2 • Essay ({w2Count} words)
          </button>
        </div>

        <span className={`font-mono text-mono-sm ${c.muted}`}>
          {activeTask === 'task1'
            ? 'Recommended: 20 min • Minimum: 150 words (1/3 weight)'
            : 'Recommended: 40 min • Minimum: 250 words (2/3 weight)'}
        </span>
      </div>

      {errorMsg && (
        <div className="shrink-0 px-lg py-sm bg-error-container text-on-error-container flex items-center justify-between gap-md">
          <div className="flex items-center gap-sm">
            <MaterialIcon name="error" className="text-[20px] shrink-0" />
            <span className="font-body text-body-sm">{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => submitToExaminer(false)}
            className="px-md py-xs rounded-sm bg-light-surface text-light-on-surface font-label text-label-sm shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {/* Standalone Evaluation Panel (Scrollable) */}
      {evaluation && !fullMockMode ? (
        <main className="flex-1 overflow-y-auto p-lg">
          <section className={`max-w-5xl mx-auto border-2 border-success rounded-lg p-lg flex flex-col gap-lg ${c.pane}`}>
            <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-md pb-md border-b ${c.border}`}>
              <div>
                <span className="font-label text-label-md text-success">Official Weighted Writing Evaluation</span>
                <h2 className="font-headline text-headline-lg tabular-nums">
                  Overall Writing Band: {evaluation.overallBand.toFixed(1)}
                </h2>
                {evaluation.task1Band !== undefined && evaluation.task2Band !== undefined && (
                  <p className={`font-mono text-mono-sm tabular-nums ${c.muted}`}>
                    Task 1 (1/3): Band {evaluation.task1Band.toFixed(1)} ({w1Count}w) • Task 2 (2/3): Band {evaluation.task2Band.toFixed(1)} ({w2Count}w)
                  </p>
                )}
              </div>
              <div className="flex items-center gap-sm shrink-0">
                <button
                  type="button"
                  onClick={onExit}
                  className={`px-md py-sm min-h-[44px] rounded-sm border font-label text-label-md ${c.border}`}
                >
                  Back to Mock Hub
                </button>
                {onProceedNext && (
                  <button
                    type="button"
                    onClick={onProceedNext}
                    className="inline-flex items-center gap-xs px-lg py-sm min-h-[44px] rounded-sm bg-primary text-on-primary font-label text-label-lg"
                  >
                    <span>{nextSectionLabel || 'Next Section'}</span>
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
              ].map((crit) => (
                <div key={crit.label} className={`p-md rounded-sm border flex flex-col gap-xs ${c.subPane}`}>
                  <span className={`font-label text-label-md ${c.muted}`}>{crit.label}</span>
                  <span className="font-mono text-mono-lg text-primary tabular-nums">
                    {crit.score.toFixed(1)}
                  </span>
                </div>
              ))}
            </div>

            <p className="font-body text-body-md">{evaluation.summary}</p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-md">
              <div className="p-md rounded-sm bg-success-container/40 dark:bg-success-container/15 border border-success/30 flex flex-col gap-xs">
                <h3 className="font-title text-title-sm text-success">Strengths</h3>
                <ul className="list-disc pl-md flex flex-col gap-xs text-body-sm">
                  {evaluation.strengths.map((s, i) => (
                    <li key={i}>{s}</li>
                  ))}
                </ul>
              </div>
              <div className="p-md rounded-sm bg-warning-container/40 dark:bg-warning-container/15 border border-warning/30 flex flex-col gap-xs">
                <h3 className="font-title text-title-sm text-warning">Areas to Improve</h3>
                <ul className="list-disc pl-md flex flex-col gap-xs text-body-sm">
                  {evaluation.improvements.map((s, i) => (
                    <li key={i}>{s}</li>
                  ))}
                </ul>
              </div>
            </div>

            {evaluation.rewrittenExamples.length > 0 && (
              <div className="flex flex-col gap-sm">
                <h3 className="font-title text-title-md">Band 7.0+ Rewritten Examples (Saved to Mistakes Bank)</h3>
                {evaluation.rewrittenExamples.map((ex, i) => (
                  <div key={i} className={`p-md rounded-sm border flex flex-col gap-xs text-body-sm ${c.subPane}`}>
                    <p className="text-error line-through">{ex.original}</p>
                    <p className="text-success font-medium">{ex.improved}</p>
                    <p className={c.muted}>{ex.explanation}</p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </main>
      ) : (
        /* Split-Screen CD-IELTS Writing Workspace */
        <main ref={workspaceRef} className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
          {/* Left Pane: Task Instructions + Chart */}
          <section
            style={{ ['--split-w' as string]: `${splitPercent}%` }}
            className={`w-full lg:w-[var(--split-w)] h-1/2 lg:h-full overflow-y-auto p-lg sm:p-xl border-b lg:border-b-0 flex flex-col gap-md ${c.pane}`}
          >
            <div className={`p-md rounded-sm border flex flex-col gap-xs ${c.subPane}`}>
              <h2 className="font-title text-title-md">
                {activeTask === 'task1' ? 'WRITING TASK 1' : 'WRITING TASK 2'}
              </h2>
              <p className={`font-body text-body-sm ${c.muted}`}>
                {activeTask === 'task1'
                  ? 'You should spend about 20 minutes on this task.'
                  : 'You should spend about 40 minutes on this task.'}
              </p>
              <p className={`font-exam ${textClass} mt-xs`}>
                {activeTask === 'task1'
                  ? WRITING_PROMPTS.task1.instruction
                  : WRITING_PROMPTS.task2.instruction}
              </p>
              <p className="font-body text-body-sm font-semibold mt-xs">
                {activeTask === 'task1' ? 'Write at least 150 words.' : 'Write at least 250 words.'}
              </p>
            </div>

            {activeTask === 'task1' && (
              <div className={`p-md rounded-sm border flex flex-col gap-sm ${c.subPane}`}>
                <div className="flex items-center justify-between text-label-md flex-wrap gap-sm">
                  <span className="font-semibold">
                    Global Renewable Electricity Capacity (GW), 2015–2025
                  </span>
                  <div className="flex items-center gap-md text-label-sm">
                    <span className="inline-flex items-center gap-xs">
                      <span className="w-2.5 h-2.5 rounded-xs bg-[#4F46E5] inline-block" /> Solar
                    </span>
                    <span className="inline-flex items-center gap-xs">
                      <span className="w-2.5 h-2.5 rounded-xs bg-[#10B981] inline-block" /> Wind
                    </span>
                    <span className="inline-flex items-center gap-xs">
                      <span className="w-2.5 h-2.5 rounded-xs bg-[#F59E0B] inline-block" /> Hydro
                    </span>
                  </div>
                </div>

                <svg
                  viewBox="0 0 460 225"
                  className="w-full h-56 overflow-visible"
                  role="img"
                  aria-label="Global renewable electricity capacity bar chart in GW from 2015 to 2025"
                >
                  {/* Y-axis label */}
                  <text
                    x="14"
                    y="105"
                    textAnchor="middle"
                    transform="rotate(-90 14 105)"
                    className="fill-current opacity-70 text-[10px] font-mono"
                  >
                    Capacity (GW)
                  </text>

                  {[0, 450, 900, 1350, 1800].map((tick) => {
                    const y = 185 - (tick / maxVal) * 145;
                    return (
                      <g key={tick}>
                        <line x1="54" y1={y} x2="440" y2={y} stroke="currentColor" strokeOpacity="0.14" />
                        <text x="48" y={y + 3} textAnchor="end" className="fill-current opacity-70 text-[10px] font-mono">
                          {tick}
                        </text>
                      </g>
                    );
                  })}

                  {chartData.map((row, idx) => {
                    const groupX = 74 + idx * 92;
                    const solarH = (row.solar / maxVal) * 145;
                    const windH = (row.wind / maxVal) * 145;
                    const hydroH = (row.hydro / maxVal) * 145;
                    return (
                      <g key={row.year}>
                        {/* Solar */}
                        <rect x={groupX} y={185 - solarH} width="20" height={solarH} rx="1" fill="#4F46E5" />
                        <text x={groupX + 10} y={181 - solarH} textAnchor="middle" className="fill-current text-[8.5px] font-mono font-semibold">
                          {row.solar}
                        </text>
                        {/* Wind */}
                        <rect x={groupX + 23} y={185 - windH} width="20" height={windH} rx="1" fill="#10B981" />
                        <text x={groupX + 33} y={181 - windH} textAnchor="middle" className="fill-current text-[8.5px] font-mono font-semibold">
                          {row.wind}
                        </text>
                        {/* Hydro */}
                        <rect x={groupX + 46} y={185 - hydroH} width="20" height={hydroH} rx="1" fill="#F59E0B" />
                        <text x={groupX + 56} y={181 - hydroH} textAnchor="middle" className="fill-current text-[8.5px] font-mono font-semibold">
                          {row.hydro}
                        </text>
                        {/* Year label */}
                        <text x={groupX + 33} y="203" textAnchor="middle" className="fill-current text-[11px] font-mono font-semibold">
                          {row.year}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>
            )}
          </section>

          {/* Draggable Split Divider */}
          <div
            onMouseDown={() => {
              draggingSplitRef.current = true;
            }}
            onDoubleClick={() => setSplitPercent(46)}
            title="Drag to resize panes (double-click to reset)"
            className={`hidden lg:flex w-2 shrink-0 cursor-col-resize items-center justify-center border-x hover:bg-primary/20 transition-colors ${c.bar} ${c.border}`}
          >
            <div className="w-0.5 h-10 rounded-full bg-light-outline-variant dark:bg-dark-outline-variant" />
          </div>

          {/* Right Pane: Distraction-Free CD-IELTS Essay Editor */}
          <section className={`flex-1 h-1/2 lg:h-full flex flex-col p-lg gap-sm ${c.shell}`}>
            {/* CD-IELTS Editor Toolbar (Cut / Copy / Paste + Spellcheck Off notice) */}
            <div className="flex items-center justify-between gap-sm flex-wrap">
              <div className="flex items-center gap-xs">
                <button
                  type="button"
                  onClick={() => handleEditorAction('cut')}
                  className={`inline-flex items-center gap-1 px-sm py-1 rounded-sm border text-label-sm hover:border-primary ${c.bar} ${c.border}`}
                >
                  <MaterialIcon name="content_cut" className="text-[14px]" />
                  <span>Cut</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleEditorAction('copy')}
                  className={`inline-flex items-center gap-1 px-sm py-1 rounded-sm border text-label-sm hover:border-primary ${c.bar} ${c.border}`}
                >
                  <MaterialIcon name="content_copy" className="text-[14px]" />
                  <span>Copy</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleEditorAction('paste')}
                  className={`inline-flex items-center gap-1 px-sm py-1 rounded-sm border text-label-sm hover:border-primary ${c.bar} ${c.border}`}
                >
                  <MaterialIcon name="content_paste" className="text-[14px]" />
                  <span>Paste</span>
                </button>
              </div>

              <span className={`font-mono text-mono-sm ${c.muted}`}>
                Spellcheck: OFF (Exam Standard)
              </span>
            </div>

            <textarea
              ref={textareaRef}
              value={activeText}
              onChange={(e) => setActiveText(e.target.value)}
              disabled={Boolean(evaluation) || loading}
              spellCheck={false}
              autoCorrect="off"
              autoCapitalize="off"
              autoComplete="off"
              placeholder={
                activeTask === 'task1'
                  ? 'Type your Part 1 report here...'
                  : 'Type your Part 2 essay here...'
              }
              className={`w-full flex-1 min-h-0 p-md rounded-sm border font-body ${textClass} focus:outline-none focus:ring-2 focus:ring-primary resize-none ${c.pane}`}
            />

            <div className="flex items-center justify-between text-label-md">
              <span className={`font-body text-body-sm ${c.muted}`}>
                {activeTask === 'task1' ? 'Part 1 Response' : 'Part 2 Response'}
              </span>
              <span
                className={`font-mono text-mono-md tabular-nums ${
                  (activeTask === 'task1' ? w1Count >= 150 : w2Count >= 250) ? 'text-success font-semibold' : ''
                }`}
              >
                Word count: {activeTask === 'task1' ? w1Count : w2Count}
              </span>
            </div>
          </section>
        </main>
      )}

      {!evaluation && (
        <CdExamBottomBar
          groups={navGroups}
          activeQuestionNum={activeTask === 'task1' ? 1 : 2}
          onSelectQuestion={(qNum) => setActiveTask(qNum === 1 ? 'task1' : 'task2')}
          onPrev={() => setActiveTask('task1')}
          onNext={() => setActiveTask('task2')}
          canPrev={activeTask === 'task2'}
          canNext={activeTask === 'task1'}
          contrast={contrast}
          hideReviewToggle
        />
      )}

      {/* Exit Modal */}
      {confirmExit && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-md">
          <div className="max-w-md w-full bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface border border-light-outline dark:border-dark-outline rounded-lg p-lg flex flex-col gap-md">
            <h2 className="font-title text-title-md">Exit Writing Test?</h2>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Your written responses will not be saved or graded.
            </p>
            <div className="flex justify-end gap-sm">
              <button
                type="button"
                onClick={() => setConfirmExit(false)}
                className="px-md py-sm rounded-sm border border-light-outline dark:border-dark-outline text-label-md"
              >
                Continue Writing
              </button>
              <button
                type="button"
                onClick={onExit}
                className="px-md py-sm rounded-sm bg-error text-white text-label-md"
              >
                Exit
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Submit Confirmation Modal */}
      {confirmSubmit && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-md">
          <div className="max-w-md w-full bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface border border-light-outline dark:border-dark-outline rounded-lg p-lg flex flex-col gap-md">
            <h2 className="font-title text-title-md">Submit Writing Scripts?</h2>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Part 1: {w1Count}/150 words • Part 2: {w2Count}/250 words.
              {(w1Count < 150 || w2Count < 250) &&
                ' Note: Writing below the minimum word count reduces Task Achievement / Task Response.'}
            </p>
            <div className="flex justify-end gap-sm">
              <button
                type="button"
                onClick={() => setConfirmSubmit(false)}
                className="px-md py-sm rounded-sm border border-light-outline dark:border-dark-outline text-label-md"
              >
                Keep Writing
              </button>
              <button
                type="button"
                onClick={() => submitToExaminer(false)}
                className="px-md py-sm rounded-sm bg-primary text-on-primary text-label-md"
              >
                Submit for Grading
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
