import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  READING_PASSAGES,
  READING_QUESTIONS,
  ReadingQuestion,
  readingRawToBand,
} from '../../data/examContent';
import { MistakeItem, SectionResult } from '../../types/ielts';
import { MaterialIcon } from '../MaterialIcon';
import {
  AnnotatableBlock,
  AnnotationFloatingToolbar,
  AnnotationNoteModal,
  CdContrastTheme,
  CdExamBottomBar,
  CdExamTopBar,
  CdNavGroup,
  CdTextSize,
  getContrastClasses,
  getTextSizeClass,
  useTextAnnotations,
} from './CdIeltsChrome';

interface ReadingExamProps {
  candidateName?: string;
  fullMockMode?: boolean;
  onExit: () => void;
  onComplete: (result: SectionResult, newMistakes: MistakeItem[]) => void;
  onProceedNext?: () => void;
  nextSectionLabel?: string;
}

function normalizeAnswer(val: string): string {
  return val.trim().toLowerCase().replace(/[.,!?]+$/g, '').replace(/\s+/g, ' ');
}

export const ReadingExam: React.FC<ReadingExamProps> = ({
  candidateName = 'Candidate',
  fullMockMode = false,
  onExit,
  onComplete,
  onProceedNext,
  nextSectionLabel,
}) => {
  const [started, setStarted] = useState(false);
  const [activePassageId, setActivePassageId] = useState<'p1' | 'p2' | 'p3'>('p1');
  const [activeQuestionNum, setActiveQuestionNum] = useState<number>(1);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [flagged, setFlagged] = useState<Record<string, boolean>>({});
  const [secondsLeft, setSecondsLeft] = useState(60 * 60);
  const [submitted, setSubmitted] = useState(false);
  const [confirmExit, setConfirmExit] = useState(false);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [earnedBand, setEarnedBand] = useState(6.0);
  const [correctCount, setCorrectCount] = useState(0);
  const [textSize, setTextSize] = useState<CdTextSize>('standard');
  const [contrast, setContrast] = useState<CdContrastTheme>('standard');
  const [isHidden, setIsHidden] = useState(false);
  const [splitPercent, setSplitPercent] = useState(50);

  const ann = useTextAnnotations();
  const answersRef = useRef(answers);
  answersRef.current = answers;
  const submittedRef = useRef(false);
  const questionRefs = useRef<Record<number, HTMLElement | null>>({});
  const draggingSplitRef = useRef(false);
  const workspaceRef = useRef<HTMLDivElement | null>(null);

  const isQuestionCorrect = (q: ReadingQuestion, rawVal: string): boolean => {
    const trimmed = rawVal.trim();
    if (!trimmed) return false;
    if (q.type === 'gap_fill') {
      const normalized = normalizeAnswer(trimmed);
      const valid = (q.acceptableAnswers ?? [q.correctAnswer]).map((a) => normalizeAnswer(a));
      return valid.includes(normalized);
    }
    return trimmed === q.correctAnswer;
  };

  const finalizeSubmit = useCallback(() => {
    if (submittedRef.current) return;
    submittedRef.current = true;

    const currentAnswers = answersRef.current;
    let correct = 0;
    const newMistakes: MistakeItem[] = [];

    READING_QUESTIONS.forEach((q) => {
      const userRaw = (currentAnswers[q.id] || '').trim();
      const ok = isQuestionCorrect(q, userRaw);
      if (ok) {
        correct += 1;
      } else {
        const categoryMap: Record<ReadingQuestion['type'], string> = {
          tfng: 'True / False / Not Given',
          ynng: 'Yes / No / Not Given',
          mcq: 'Multiple Choice',
          matching: 'Matching Information',
          gap_fill: 'Notes / Summary Completion',
        };
        newMistakes.push({
          id: `m-${Date.now()}-${q.id}`,
          section: 'reading',
          category: `${categoryMap[q.type]} (Q${q.number})`,
          source: 'Official Mock • Reading',
          question: q.prompt,
          userAnswer: userRaw || 'No answer',
          correctAnswer: q.correctAnswer,
          explanation: `${q.evidenceParagraph}: ${q.explanation}`,
          resolved: false,
          createdAt: 'Сегодня',
        });
      }
    });

    const band = readingRawToBand(correct);
    setCorrectCount(correct);
    setEarnedBand(band);
    setSubmitted(true);
    setConfirmSubmit(false);
    setIsHidden(false);

    onComplete(
      {
        section: 'reading',
        status: 'completed',
        band,
        correctCount: correct,
        totalCount: READING_QUESTIONS.length,
        completedAt: new Date().toISOString(),
      },
      newMistakes
    );
  }, [onComplete]);

  useEffect(() => {
    if (!started || submitted) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(id);
          finalizeSubmit();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [started, submitted, finalizeSubmit]);

  // Draggable split-screen divider
  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (!draggingSplitRef.current || !workspaceRef.current) return;
      const rect = workspaceRef.current.getBoundingClientRect();
      const pct = ((e.clientX - rect.left) / rect.width) * 100;
      setSplitPercent(Math.min(68, Math.max(32, pct)));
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

  const jumpToQuestion = (qNum: number, groupId?: string) => {
    let targetPassage: 'p1' | 'p2' | 'p3' = 'p1';
    if (groupId === 'p1' || groupId === 'p2' || groupId === 'p3') {
      targetPassage = groupId;
    } else {
      const found = READING_QUESTIONS.find((q) => q.number === qNum);
      if (found) targetPassage = found.passageId;
    }
    setActivePassageId(targetPassage);
    setActiveQuestionNum(qNum);
    window.setTimeout(() => {
      questionRefs.current[qNum]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 50);
  };

  const activePassage = READING_PASSAGES.find((p) => p.id === activePassageId)!;
  const passageQuestions = READING_QUESTIONS.filter((q) => q.passageId === activePassageId);
  const answeredCount = Object.values(answers).filter((v) => v.trim().length > 0).length;

  const groupedQuestions = useMemo(() => {
    return passageQuestions.reduce<
      Array<{ groupTitle: string; groupInstruction: string; items: ReadingQuestion[] }>
    >((acc, q) => {
      const existing = acc.find((g) => g.groupTitle === q.groupTitle);
      if (existing) existing.items.push(q);
      else acc.push({ groupTitle: q.groupTitle, groupInstruction: q.groupInstruction, items: [q] });
      return acc;
    }, []);
  }, [passageQuestions]);

  const navGroups: CdNavGroup[] = useMemo(
    () =>
      READING_PASSAGES.map((p) => ({
        id: p.id,
        label: p.label,
        active: activePassageId === p.id,
        onSelectGroup: () => {
          setActivePassageId(p.id);
          const firstQ = READING_QUESTIONS.find((q) => q.passageId === p.id);
          if (firstQ) setActiveQuestionNum(firstQ.number);
        },
        questions: READING_QUESTIONS.filter((q) => q.passageId === p.id).map((q) => ({
          id: q.id,
          number: q.number,
          answered: Boolean((answers[q.id] || '').trim()),
          flagged: Boolean(flagged[q.id]),
        })),
      })),
    [activePassageId, answers, flagged]
  );

  const activeQuestionObj = READING_QUESTIONS.find((q) => q.number === activeQuestionNum);
  const c = getContrastClasses(contrast);
  const textClass = getTextSizeClass(textSize);

  const renderResultBadge = (q: ReadingQuestion) => {
    if (!submitted) return null;
    const ok = isQuestionCorrect(q, answers[q.id] || '');
    return (
      <span
        className={`ml-sm px-xs py-0.5 rounded-full font-label text-label-sm ${
          ok ? 'bg-success-container text-on-success-container' : 'bg-error-container text-on-error-container'
        }`}
      >
        {ok ? 'Correct' : `Key: ${q.correctAnswer}`}
      </span>
    );
  };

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
            IELTS Academic • Computer-Delivered Reading
          </span>
        </header>

        <main className="flex-1 flex items-center justify-center p-lg">
          <section className={`max-w-2xl w-full border rounded-lg p-xl flex flex-col gap-lg ${c.pane}`}>
            <div className="flex items-center justify-between gap-md flex-wrap pb-md border-b border-light-outline dark:border-dark-outline">
              <div className="flex items-center gap-md">
                <div className="w-12 h-12 rounded-md bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
                  <MaterialIcon name="menu_book" className="text-[26px]" />
                </div>
                <div>
                  <h1 className="font-headline text-headline-md">IELTS Academic Reading</h1>
                  <p className={`font-body text-body-sm ${c.muted}`}>
                    Time: 1 hour (60 minutes) • 3 Passages • 40 Questions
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
                <li>Answer <strong>all</strong> the questions. No extra time is given to transfer answers.</li>
                <li>You can switch freely between Passages 1, 2, and 3 and change answers at any time.</li>
                <li>Select text in any passage or question to <strong>Highlight</strong> or add a <strong>Note</strong>, and drag the centre divider to resize panes.</li>
                <li>Strictly follow word limits (e.g., <em>ONE WORD ONLY</em>) and note the distinction between <em>TRUE/FALSE/NOT GIVEN</em> and <em>YES/NO/NOT GIVEN</em>.</li>
                <li>When the clock reaches <code>00:00</code>, your test submits automatically.</li>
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

  /* ---------- Full Mock Mode Transition Screen After Reading Submission ---------- */
  if (submitted && fullMockMode) {
    return (
      <div className={`h-screen flex flex-col ${c.shell}`}>
        <CdExamTopBar
          candidateName={candidateName}
          sectionLabel="Reading Test Completed"
          subLabel="Part 2 of 4 Complete"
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
                End of Academic Reading Test
              </span>
              <h1 className="font-headline text-headline-md">
                Your Reading responses have been recorded ({answeredCount}/40 answered)
              </h1>
              <p className={`font-body text-body-md ${c.muted}`}>
                Proceed directly to the 60-minute Academic Writing test (Task 1 &amp; Task 2), just like the official CD-IELTS examination sitting.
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
                  <span>{nextSectionLabel || 'Continue to Academic Writing (60 min)'}</span>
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
        sectionLabel="Academic Reading"
        subLabel={`${activePassage.label} (${activePassage.questionRange}) • ${answeredCount}/40 answered`}
        secondsLeft={secondsLeft}
        timerWarningAt={300}
        textSize={textSize}
        onTextSizeChange={setTextSize}
        contrast={contrast}
        onContrastChange={setContrast}
        isHidden={isHidden}
        onToggleHide={() => setIsHidden((v) => !v)}
        onExit={() => (submitted ? onExit() : setConfirmExit(true))}
        onSubmit={() => setConfirmSubmit(true)}
        submitLabel="Finish Section"
        submitted={submitted}
      />

      {/* Passage Switcher & Highlight Bar */}
      <div className={`shrink-0 border-b px-md sm:px-lg py-xs flex flex-wrap items-center justify-between gap-sm ${c.bar}`}>
        <div className="flex items-center gap-xs flex-wrap">
          {READING_PASSAGES.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setActivePassageId(p.id)}
              className={`px-md py-1 rounded-sm font-label text-label-md border transition-colors ${
                activePassageId === p.id
                  ? 'bg-primary text-on-primary border-primary'
                  : `${c.subPane} hover:border-primary`
              }`}
            >
              {p.label} ({p.questionRange.replace('Questions ', 'Q')})
            </button>
          ))}
        </div>

        <div className="flex items-center gap-sm text-label-sm">
          <span className={`hidden sm:inline ${c.muted}`}>
            Tip: Select any text to Highlight or Add Note
          </span>
          {ann.totalCount > 0 && (
            <button
              type="button"
              onClick={ann.clearAllAnnotations}
              className={`px-sm py-0.5 rounded-sm border hover:text-error ${c.border}`}
            >
              Clear Highlights ({ann.totalCount})
            </button>
          )}
        </div>
      </div>

      {/* Standalone Results Banner */}
      {submitted && !fullMockMode && (
        <div className={`shrink-0 border-b-2 border-success px-lg py-md flex flex-col sm:flex-row sm:items-center justify-between gap-md ${c.pane}`}>
          <div className="flex flex-col gap-xs">
            <span className="font-label text-label-md text-success">Official Academic Reading Band Score</span>
            <h2 className="font-headline text-headline-md tabular-nums">
              Band {earnedBand.toFixed(1)} • {correctCount} / {READING_QUESTIONS.length} correct
            </h2>
            <p className={`font-body text-body-sm ${c.muted}`}>
              Mistakes have been saved to your Mistakes Bank. Evidence paragraphs are shown below each question.
            </p>
          </div>
          <div className="flex items-center gap-sm shrink-0">
            <button
              type="button"
              onClick={onExit}
              className={`px-md py-sm min-h-[40px] rounded-sm border font-label text-label-md ${c.border}`}
            >
              Back to Mock Hub
            </button>
            {onProceedNext && (
              <button
                type="button"
                onClick={onProceedNext}
                className="inline-flex items-center gap-xs px-lg py-sm min-h-[40px] rounded-sm bg-primary text-on-primary font-label text-label-md"
              >
                <span>{nextSectionLabel || 'Next Section'}</span>
                <MaterialIcon name="arrow_forward" className="text-[18px]" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Split-Screen Workspace with Draggable Resizer */}
      <main
        ref={workspaceRef}
        className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden"
      >
        {/* Left Pane: Academic Passage */}
        <article
          style={{ ['--split-w' as string]: `${splitPercent}%` }}
          className={`w-full lg:w-[var(--split-w)] h-1/2 lg:h-full overflow-y-auto p-lg sm:p-xl border-b lg:border-b-0 ${c.pane}`}
        >
          <div className="max-w-2xl mx-auto flex flex-col gap-md">
            <div className={`flex flex-col gap-xs pb-md border-b ${c.border}`}>
              <span className="font-label text-label-md text-primary">
                {activePassage.label} • {activePassage.questionRange}
              </span>
              <h1 className="font-headline text-headline-lg">{activePassage.title}</h1>
              <p className={`font-body text-body-sm italic ${c.muted}`}>{activePassage.subtitle}</p>
            </div>

            <div className="flex flex-col gap-md">
              {activePassage.paragraphs.map((para) => (
                <p key={para.id} className={`font-exam ${textClass}`}>
                  <span className="font-mono text-mono-md text-primary mr-sm font-bold">
                    {para.label}
                  </span>
                  <AnnotatableBlock
                    blockId={para.id}
                    text={para.text}
                    annotations={ann.annotations[para.id] || []}
                    onMouseUp={ann.handleTextMouseUp}
                    onClickAnnotation={(a) =>
                      ann.setActiveNoteModal({
                        blockId: a.blockId,
                        annotationId: a.id,
                        start: a.start,
                        end: a.end,
                        text: a.text,
                        note: a.note || '',
                      })
                    }
                  />
                </p>
              ))}
            </div>
          </div>
        </article>

        {/* Draggable Split Divider */}
        <div
          onMouseDown={() => {
            draggingSplitRef.current = true;
          }}
          onDoubleClick={() => setSplitPercent(50)}
          title="Drag to resize panes (double-click to reset)"
          className={`hidden lg:flex w-2 shrink-0 cursor-col-resize items-center justify-center border-x hover:bg-primary/20 transition-colors ${c.bar} ${c.border}`}
        >
          <div className="w-0.5 h-10 rounded-full bg-light-outline-variant dark:bg-dark-outline-variant" />
        </div>

        {/* Right Pane: Grouped Questions */}
        <div className={`flex-1 h-1/2 lg:h-full overflow-y-auto p-lg flex flex-col gap-lg ${c.shell}`}>
          {groupedQuestions.map((group) => {
            const isNotesOrSummary =
              group.items.length > 1 &&
              group.items.every((item) => item.type === 'gap_fill') &&
              (group.groupTitle === 'Questions 7–13' || group.groupTitle === 'Questions 23–26');

            return (
              <section key={group.groupTitle} className={`border rounded-md p-lg flex flex-col gap-md ${c.pane}`}>
                <div className={`pb-sm border-b flex flex-col gap-xs ${c.border}`}>
                  <h2 className="font-title text-title-md text-primary">{group.groupTitle}</h2>
                  <p className="font-body text-body-sm font-semibold">
                    <AnnotatableBlock
                      blockId={`r-inst-${group.groupTitle}`}
                      text={group.groupInstruction}
                      annotations={ann.annotations[`r-inst-${group.groupTitle}`] || []}
                      onMouseUp={ann.handleTextMouseUp}
                      onClickAnnotation={(a) =>
                        ann.setActiveNoteModal({
                          blockId: a.blockId,
                          annotationId: a.id,
                          start: a.start,
                          end: a.end,
                          text: a.text,
                          note: a.note || '',
                        })
                      }
                    />
                  </p>
                </div>

                {isNotesOrSummary ? (
                  /* Cohesive CD-IELTS Notes / Summary Completion Block */
                  <div className={`p-md rounded-sm border flex flex-col gap-sm ${c.subPane}`}>
                    <h3 className="font-title text-title-sm uppercase tracking-wide border-b pb-xs border-light-outline dark:border-dark-outline">
                      {group.groupTitle === 'Questions 7–13'
                        ? 'Vertical Farming: Key Features & Challenges'
                        : 'Summary: Reducing Cognitive Bias in Science'}
                    </h3>
                    <div className="flex flex-col gap-sm">
                      {group.items.map((q) => {
                        const userVal = answers[q.id] || '';
                        const isFlagged = Boolean(flagged[q.id]);
                        const [before, after] = q.prompt.split('________');
                        return (
                          <div
                            key={q.id}
                            ref={(el) => {
                              questionRefs.current[q.number] = el;
                            }}
                            onClick={() => setActiveQuestionNum(q.number)}
                            className={`p-xs rounded-sm ${
                              activeQuestionNum === q.number ? 'bg-primary/5' : ''
                            }`}
                          >
                            <div className="flex items-start justify-between gap-sm">
                              <div className={`flex flex-wrap items-center gap-1.5 ${textClass}`}>
                                <span>• {before}</span>
                                <span className="inline-flex items-center gap-1">
                                  <span className="font-mono text-xs font-bold px-1.5 py-0.5 rounded-sm bg-primary/15 text-primary">
                                    {q.number}
                                  </span>
                                  <input
                                    type="text"
                                    disabled={submitted}
                                    spellCheck={false}
                                    autoCorrect="off"
                                    autoCapitalize="off"
                                    autoComplete="off"
                                    value={userVal}
                                    onFocus={() => setActiveQuestionNum(q.number)}
                                    onChange={(e) =>
                                      setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                                    }
                                    placeholder={`Word ${q.number}`}
                                    className={`w-36 px-sm py-0.5 rounded-sm border font-mono text-body-sm focus:outline-none focus:ring-2 focus:ring-primary ${c.pane}`}
                                  />
                                </span>
                                {after && <span>{after}</span>}
                                {renderResultBadge(q)}
                              </div>

                              {!submitted && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setFlagged((prev) => ({ ...prev, [q.id]: !prev[q.id] }));
                                  }}
                                  className={`p-1 rounded-sm border shrink-0 ${
                                    isFlagged
                                      ? 'bg-warning-container text-on-warning-container border-warning'
                                      : `${c.border} ${c.muted}`
                                  }`}
                                >
                                  <MaterialIcon name="flag" className="text-[14px]" />
                                </button>
                              )}
                            </div>
                            {submitted && (
                              <p className={`text-body-sm mt-1 ${c.muted}`}>
                                <strong className="text-primary">{q.evidenceParagraph}:</strong> {q.explanation}
                              </p>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  /* Standard Question Items (TFNG, YNNG, Matching, MCQ, Sentence Completion) */
                  group.items.map((q) => {
                    const userVal = answers[q.id] || '';
                    const isFlagged = Boolean(flagged[q.id]);

                    return (
                      <div
                        key={q.id}
                        ref={(el) => {
                          questionRefs.current[q.number] = el;
                        }}
                        onClick={() => setActiveQuestionNum(q.number)}
                        className={`pb-md last:pb-0 border-b last:border-b-0 flex flex-col gap-sm ${c.border}`}
                      >
                        <div className="flex items-start justify-between gap-md">
                          <p className={`font-title ${textClass} font-semibold`}>
                            <span className="font-mono text-primary mr-sm tabular-nums">{q.number}.</span>
                            <AnnotatableBlock
                              blockId={`r-q-${q.id}`}
                              text={q.prompt.replace(/^\d+\.\s*/, '')}
                              annotations={ann.annotations[`r-q-${q.id}`] || []}
                              onMouseUp={ann.handleTextMouseUp}
                              onClickAnnotation={(a) =>
                                ann.setActiveNoteModal({
                                  blockId: a.blockId,
                                  annotationId: a.id,
                                  start: a.start,
                                  end: a.end,
                                  text: a.text,
                                  note: a.note || '',
                                })
                              }
                            />
                            {renderResultBadge(q)}
                          </p>
                          {!submitted && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setFlagged((prev) => ({ ...prev, [q.id]: !prev[q.id] }));
                              }}
                              className={`p-1 rounded-sm border shrink-0 ${
                                isFlagged
                                  ? 'bg-warning-container text-on-warning-container border-warning'
                                  : `${c.border} ${c.muted}`
                              }`}
                            >
                              <MaterialIcon name="flag" className="text-[15px]" />
                            </button>
                          )}
                        </div>

                        {q.type === 'gap_fill' ? (
                          <input
                            type="text"
                            disabled={submitted}
                            spellCheck={false}
                            autoCorrect="off"
                            autoCapitalize="off"
                            autoComplete="off"
                            value={userVal}
                            onFocus={() => setActiveQuestionNum(q.number)}
                            onChange={(e) => setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                            placeholder="Type ONE WORD ONLY..."
                            className={`max-w-sm px-md py-xs rounded-sm border font-mono text-body-md focus:outline-none focus:ring-2 focus:ring-primary ${c.subPane}`}
                          />
                        ) : q.type === 'matching' ? (
                          <div className="grid grid-cols-6 gap-xs max-w-sm">
                            {q.options?.map((opt) => {
                              const selected = userVal === opt;
                              return (
                                <button
                                  key={opt}
                                  type="button"
                                  disabled={submitted}
                                  onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: opt }))}
                                  className={`py-sm rounded-sm border font-mono text-mono-md font-semibold transition-colors ${
                                    selected
                                      ? 'border-primary bg-primary text-on-primary'
                                      : `${c.subPane} hover:border-primary`
                                  }`}
                                >
                                  {opt}
                                </button>
                              );
                            })}
                          </div>
                        ) : (
                          <div
                            className={
                              q.type === 'tfng' || q.type === 'ynng'
                                ? 'grid grid-cols-3 gap-sm'
                                : 'flex flex-col gap-xs'
                            }
                          >
                            {q.options?.map((opt) => {
                              const selected = userVal === opt;
                              return (
                                <button
                                  key={opt}
                                  type="button"
                                  disabled={submitted}
                                  onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: opt }))}
                                  className={`px-md py-sm rounded-sm border text-body-sm font-medium transition-colors ${
                                    q.type === 'tfng' || q.type === 'ynng'
                                      ? 'text-center font-mono'
                                      : 'text-left'
                                  } ${
                                    selected
                                      ? 'border-primary bg-primary text-on-primary'
                                      : `${c.subPane} hover:border-primary`
                                  }`}
                                >
                                  {opt}
                                </button>
                              );
                            })}
                          </div>
                        )}

                        {submitted && (
                          <div className={`p-sm rounded-sm text-body-sm ${c.subPane} ${c.muted}`}>
                            <span className="font-semibold text-primary mr-xs">{q.evidenceParagraph}:</span>
                            {q.explanation}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </section>
            );
          })}
        </div>
      </main>

      <CdExamBottomBar
        groups={navGroups}
        activeQuestionNum={activeQuestionNum}
        isActiveFlagged={activeQuestionObj ? Boolean(flagged[activeQuestionObj.id]) : false}
        onToggleActiveFlag={() => {
          if (!activeQuestionObj || submitted) return;
          setFlagged((prev) => ({
            ...prev,
            [activeQuestionObj.id]: !prev[activeQuestionObj.id],
          }));
        }}
        onSelectQuestion={(qNum, grpId) => jumpToQuestion(qNum, grpId)}
        onPrev={() => activeQuestionNum > 1 && jumpToQuestion(activeQuestionNum - 1)}
        onNext={() => activeQuestionNum < 40 && jumpToQuestion(activeQuestionNum + 1)}
        canPrev={activeQuestionNum > 1}
        canNext={activeQuestionNum < 40}
        contrast={contrast}
        hideReviewToggle={submitted}
      />

      {/* Highlight & Note Toolbars */}
      <AnnotationFloatingToolbar
        menu={ann.selectionMenu}
        onHighlight={() => {
          if (!ann.selectionMenu) return;
          const m = ann.selectionMenu;
          ann.addHighlight(m.blockId, m.start, m.end, m.text);
        }}
        onAddNote={() => {
          if (!ann.selectionMenu) return;
          const m = ann.selectionMenu;
          ann.setActiveNoteModal({
            blockId: m.blockId,
            start: m.start,
            end: m.end,
            text: m.text,
            note: '',
          });
          ann.setSelectionMenu(null);
        }}
        onClose={() => ann.setSelectionMenu(null)}
      />

      <AnnotationNoteModal
        modal={ann.activeNoteModal}
        onChangeNote={(val) =>
          ann.setActiveNoteModal((prev) => (prev ? { ...prev, note: val } : null))
        }
        onSave={() => {
          const m = ann.activeNoteModal;
          if (!m) return;
          if (m.annotationId) ann.updateNote(m.blockId, m.annotationId, m.note);
          else ann.addHighlight(m.blockId, m.start, m.end, m.text, m.note);
          ann.setActiveNoteModal(null);
        }}
        onDelete={() => {
          const m = ann.activeNoteModal;
          if (m?.annotationId) ann.removeAnnotation(m.blockId, m.annotationId);
          ann.setActiveNoteModal(null);
        }}
        onClose={() => ann.setActiveNoteModal(null)}
      />

      {/* Confirm Exit Modal */}
      {confirmExit && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-md">
          <div className="max-w-md w-full bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface border border-light-outline dark:border-dark-outline rounded-lg p-lg flex flex-col gap-md">
            <h2 className="font-title text-title-md">Exit Reading Test?</h2>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Your current Reading answers will not be saved.
            </p>
            <div className="flex justify-end gap-sm">
              <button
                type="button"
                onClick={() => setConfirmExit(false)}
                className="px-md py-sm rounded-sm border border-light-outline dark:border-dark-outline text-label-md"
              >
                Continue Test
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

      {/* Confirm Submit Modal */}
      {confirmSubmit && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-md">
          <div className="max-w-md w-full bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface border border-light-outline dark:border-dark-outline rounded-lg p-lg flex flex-col gap-md">
            <h2 className="font-title text-title-md">Submit Reading Answers?</h2>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              You have answered {answeredCount} of 40 questions. Once submitted, you cannot change your answers.
            </p>
            <div className="flex justify-end gap-sm">
              <button
                type="button"
                onClick={() => setConfirmSubmit(false)}
                className="px-md py-sm rounded-sm border border-light-outline dark:border-dark-outline text-label-md"
              >
                Return to Test
              </button>
              <button
                type="button"
                onClick={finalizeSubmit}
                className="px-md py-sm rounded-sm bg-primary text-on-primary text-label-md"
              >
                Submit Section
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
