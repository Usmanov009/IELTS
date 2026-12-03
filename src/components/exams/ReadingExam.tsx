import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  READING_PASSAGES,
  READING_QUESTIONS,
  ReadingQuestion,
  readingRawToBand,
} from '../../data/examContent';
import { MistakeItem, SectionResult } from '../../types/ielts';
import { MaterialIcon } from '../MaterialIcon';

interface ReadingExamProps {
  onExit: () => void;
  onComplete: (result: SectionResult, newMistakes: MistakeItem[]) => void;
  onProceedNext?: () => void;
  nextSectionLabel?: string;
}

export const ReadingExam: React.FC<ReadingExamProps> = ({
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
  const [markerEnabled, setMarkerEnabled] = useState(true);
  const [largeFont, setLargeFont] = useState(false);
  const [highlights, setHighlights] = useState<Record<string, string[]>>({});
  const [submitted, setSubmitted] = useState(false);
  const [confirmExit, setConfirmExit] = useState(false);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [earnedBand, setEarnedBand] = useState(6.0);
  const [correctCount, setCorrectCount] = useState(0);

  const answersRef = useRef(answers);
  answersRef.current = answers;
  const submittedRef = useRef(false);
  const questionRefs = useRef<Record<number, HTMLDivElement | null>>({});

  const finalizeSubmit = useCallback(() => {
    if (submittedRef.current) return;
    submittedRef.current = true;

    const currentAnswers = answersRef.current;
    let correct = 0;
    const newMistakes: MistakeItem[] = [];

    READING_QUESTIONS.forEach((q) => {
      const userRaw = (currentAnswers[q.id] || '').trim();
      const normalized = userRaw.toLowerCase();
      const isCorrect =
        q.type === 'gap_fill'
          ? (q.acceptableAnswers ?? [q.correctAnswer.toLowerCase()]).includes(normalized)
          : userRaw === q.correctAnswer;

      if (isCorrect) {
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
          userAnswer: userRaw || 'Нет ответа',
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

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const handleParagraphMouseUp = (paragraphId: string) => {
    if (!markerEnabled) return;
    const selection = window.getSelection();
    const selectedText = selection?.toString().trim();
    if (!selectedText || selectedText.length < 3) return;

    setHighlights((prev) => {
      const current = prev[paragraphId] || [];
      if (current.includes(selectedText)) return prev;
      return { ...prev, [paragraphId]: [...current, selectedText] };
    });
    selection?.removeAllRanges();
  };

  const renderHighlightedText = (paragraphId: string, text: string) => {
    const phrases = highlights[paragraphId];
    if (!phrases || phrases.length === 0) return text;

    let parts: Array<{ text: string; highlighted: boolean }> = [{ text, highlighted: false }];
    phrases.forEach((phrase) => {
      const nextParts: Array<{ text: string; highlighted: boolean }> = [];
      parts.forEach((segment) => {
        if (segment.highlighted) {
          nextParts.push(segment);
          return;
        }
        const idx = segment.text.indexOf(phrase);
        if (idx === -1) {
          nextParts.push(segment);
          return;
        }
        if (idx > 0) {
          nextParts.push({ text: segment.text.slice(0, idx), highlighted: false });
        }
        nextParts.push({ text: phrase, highlighted: true });
        if (idx + phrase.length < segment.text.length) {
          nextParts.push({ text: segment.text.slice(idx + phrase.length), highlighted: false });
        }
      });
      parts = nextParts;
    });

    return parts.map((p, i) =>
      p.highlighted ? (
        <mark
          key={i}
          onClick={() => {
            setHighlights((prev) => ({
              ...prev,
              [paragraphId]: (prev[paragraphId] || []).filter((item) => item !== p.text),
            }));
          }}
          title="Нажмите, чтобы снять выделение"
          className="bg-reading-highlight text-on-reading-highlight px-0.5 rounded-sm cursor-pointer"
        >
          {p.text}
        </mark>
      ) : (
        <React.Fragment key={i}>{p.text}</React.Fragment>
      )
    );
  };

  const jumpToQuestion = (qNum: number, passageId: 'p1' | 'p2' | 'p3') => {
    setActivePassageId(passageId);
    setActiveQuestionNum(qNum);
    window.setTimeout(() => {
      questionRefs.current[qNum]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 40);
  };

  const activePassage = READING_PASSAGES.find((p) => p.id === activePassageId)!;
  const passageQuestions = READING_QUESTIONS.filter((q) => q.passageId === activePassageId);
  const totalHighlights = Object.values(highlights).reduce((acc, arr) => acc + arr.length, 0);
  const answeredCount = Object.values(answers).filter((v) => v.trim().length > 0).length;

  const groupedQuestions = passageQuestions.reduce<
    Array<{ groupTitle: string; groupInstruction: string; items: ReadingQuestion[] }>
  >((acc, q) => {
    const existing = acc.find((g) => g.groupTitle === q.groupTitle);
    if (existing) {
      existing.items.push(q);
    } else {
      acc.push({
        groupTitle: q.groupTitle,
        groupInstruction: q.groupInstruction,
        items: [q],
      });
    }
    return acc;
  }, []);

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
                <MaterialIcon name="menu_book" className="text-[26px]" />
              </div>
              <div>
                <h1 className="font-headline text-headline-md">IELTS Academic Reading — Instructions</h1>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  3 Academic Passages • 40 Questions • 60 minutes (No extra transfer time)
                </p>
              </div>
            </div>

            <div className="p-md rounded-md bg-light-background dark:bg-dark-background border border-light-outline dark:border-dark-outline flex flex-col gap-sm">
              <p className="font-title text-title-sm">Official Examination Rules:</p>
              <ul className="list-disc pl-lg flex flex-col gap-xs text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                <li>You have exactly <strong>60 minutes</strong> to read 3 passages and answer 40 questions.</li>
                <li>Use the split-screen text highlighter and question flags just like the official CD-IELTS interface.</li>
                <li>Strictly follow word limits (e.g., <em>ONE WORD ONLY</em>) and note the difference between <em>TRUE/FALSE/NOT GIVEN</em> and <em>YES/NO/NOT GIVEN</em>.</li>
                <li>When the timer reaches <code>00:00</code>, your test is automatically submitted.</li>
              </ul>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setStarted(true)}
                className="inline-flex items-center gap-xs px-xl py-sm min-h-[44px] rounded-md bg-primary text-on-primary font-label text-label-lg hover:opacity-95"
              >
                <MaterialIcon name="play_arrow" className="text-[20px]" />
                <span>Start Reading Test</span>
              </button>
            </div>
          </section>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-light-background dark:bg-dark-background text-light-on-surface dark:text-dark-on-surface flex flex-col pb-24">
      {/* Top Exam Bar */}
      <header className="sticky top-0 z-20 bg-light-surface dark:bg-dark-surface border-b border-light-outline dark:border-dark-outline px-lg py-sm flex flex-wrap items-center justify-between gap-md">
        <div className="flex items-center gap-md">
          <button
            type="button"
            onClick={() => (submitted ? onExit() : setConfirmExit(true))}
            className="inline-flex items-center gap-xs px-md py-sm rounded-md border border-light-outline dark:border-dark-outline text-label-md hover:border-primary"
          >
            <MaterialIcon name="arrow_back" className="text-[18px]" />
            <span>Выйти</span>
          </button>
          <div className="flex flex-col">
            <span className="font-title text-title-md">IELTS Academic Reading</span>
            <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {activePassage.sourceRef} • {answeredCount}/40 answered
            </span>
          </div>
        </div>

        <div className="flex items-center gap-sm flex-wrap">
          <button
            type="button"
            onClick={() => setLargeFont((v) => !v)}
            title="Toggle text size"
            className="px-md py-sm rounded-md border border-light-outline dark:border-dark-outline text-label-md hover:border-primary font-mono"
          >
            {largeFont ? 'A-' : 'A+'}
          </button>
          <button
            type="button"
            onClick={() => setMarkerEnabled((v) => !v)}
            className={`inline-flex items-center gap-xs px-md py-sm rounded-md border text-label-md transition-colors ${
              markerEnabled
                ? 'bg-reading-highlight text-on-reading-highlight border-warning'
                : 'bg-light-background dark:bg-dark-background border-light-outline dark:border-dark-outline'
            }`}
          >
            <MaterialIcon name="ink_highlighter" className="text-[18px]" />
            <span>Маркер: {markerEnabled ? 'Вкл' : 'Выкл'}</span>
          </button>
          {totalHighlights > 0 && (
            <button
              type="button"
              onClick={() => setHighlights({})}
              className="px-sm py-sm rounded-md border border-light-outline dark:border-dark-outline text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-error"
            >
              Очистить ({totalHighlights})
            </button>
          )}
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
          {!submitted && (
            <button
              type="button"
              onClick={() => setConfirmSubmit(true)}
              className="px-lg py-sm min-h-[40px] rounded-md bg-primary text-on-primary font-label text-label-lg hover:opacity-95"
            >
              Завершить тест
            </button>
          )}
        </div>
      </header>

      <div className="max-w-7xl w-full mx-auto px-lg pt-md flex flex-col gap-md">
        {/* Passage Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-md">
          <div className="flex items-center gap-sm flex-wrap">
            {READING_PASSAGES.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setActivePassageId(p.id)}
                className={`px-md py-sm rounded-md font-label text-label-md border transition-colors ${
                  activePassageId === p.id
                    ? 'bg-primary text-on-primary border-primary'
                    : 'bg-light-surface dark:bg-dark-surface border-light-outline dark:border-dark-outline text-light-on-surface dark:text-dark-on-surface hover:border-primary'
                }`}
              >
                {p.label} ({p.questionRange.replace('Questions ', 'Q')})
              </button>
            ))}
          </div>
          <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
            Отвечено: {answeredCount} / {READING_QUESTIONS.length}
          </span>
        </div>

        {submitted && (
          <section className="bg-light-surface dark:bg-dark-surface border-2 border-success rounded-lg p-lg flex flex-col sm:flex-row sm:items-center justify-between gap-md">
            <div className="flex flex-col gap-xs">
              <span className="font-label text-label-md text-success">Official Academic Reading Band Score</span>
              <h2 className="font-headline text-headline-md tabular-nums">
                Band {earnedBand.toFixed(1)} • {correctCount} / {READING_QUESTIONS.length} correct
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Ошибки сохранены в «Ошибки». Ниже указаны точные параграфы-доказательства из текста.
              </p>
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
          </section>
        )}
      </div>

      {/* Split-Screen Workspace */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-lg grid grid-cols-1 lg:grid-cols-2 gap-lg items-start">
        {/* Left Pane: Academic Passage */}
        <article className="bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline rounded-lg p-xl flex flex-col gap-md lg:sticky lg:top-[84px] lg:max-h-[calc(100vh-160px)] lg:overflow-y-auto">
          <div className="flex flex-col gap-xs pb-md border-b border-light-outline dark:border-dark-outline">
            <span className="font-label text-label-md text-primary">
              {activePassage.label} • {activePassage.questionRange}
            </span>
            <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
              {activePassage.title}
            </h1>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {activePassage.subtitle}
            </p>
            {markerEnabled && (
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Выделите мышью любую фразу, чтобы подсветить её желтым маркером (нажмите на выделение, чтобы убрать).
              </p>
            )}
          </div>

          <div className="flex flex-col gap-md">
            {activePassage.paragraphs.map((para) => (
              <div
                key={para.id}
                onMouseUp={() => handleParagraphMouseUp(para.id)}
                className={`font-exam text-light-on-surface dark:text-dark-on-surface selection:bg-reading-highlight selection:text-on-reading-highlight leading-relaxed ${
                  largeFont ? 'text-[17px]' : 'text-exam-passage'
                }`}
              >
                <span className="font-mono text-mono-md text-primary mr-sm font-semibold">
                  [{para.label}]
                </span>
                {renderHighlightedText(para.id, para.text)}
              </div>
            ))}
          </div>
        </article>

        {/* Right Pane: Grouped Questions */}
        <div className="flex flex-col gap-lg">
          {groupedQuestions.map((group) => (
            <section
              key={group.groupTitle}
              className="bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline rounded-lg p-lg flex flex-col gap-lg"
            >
              <div className="pb-md border-b border-light-outline dark:border-dark-outline flex flex-col gap-xs">
                <h2 className="font-title text-title-md text-primary">{group.groupTitle}</h2>
                <p className="font-body text-body-sm font-medium text-light-on-surface dark:text-dark-on-surface">
                  {group.groupInstruction}
                </p>
              </div>

              {group.items.map((q) => {
                const userVal = answers[q.id] || '';
                const isFlagged = Boolean(flagged[q.id]);
                const isCorrect =
                  q.type === 'gap_fill'
                    ? (q.acceptableAnswers ?? [q.correctAnswer.toLowerCase()]).includes(
                        userVal.trim().toLowerCase()
                      )
                    : userVal === q.correctAnswer;

                return (
                  <div
                    key={q.id}
                    ref={(el) => {
                      questionRefs.current[q.number] = el;
                    }}
                    onClick={() => setActiveQuestionNum(q.number)}
                    className="pb-lg last:pb-0 border-b last:border-b-0 border-light-outline dark:border-dark-outline flex flex-col gap-sm"
                  >
                    <div className="flex items-start justify-between gap-md">
                      <p className={`font-title ${largeFont ? 'text-[16px]' : 'text-title-sm'}`}>
                        <span className="font-mono text-primary mr-sm tabular-nums">Q{q.number}.</span>
                        {q.prompt}
                      </p>
                      <div className="flex items-center gap-xs shrink-0">
                        {!submitted && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setFlagged((prev) => ({ ...prev, [q.id]: !prev[q.id] }));
                            }}
                            title="Mark for review"
                            className={`p-xs rounded-sm border transition-colors ${
                              isFlagged
                                ? 'bg-warning-container text-on-warning-container border-warning'
                                : 'border-light-outline dark:border-dark-outline text-light-on-surface-variant'
                            }`}
                          >
                            <MaterialIcon name="flag" className="text-[16px]" />
                          </button>
                        )}
                        {submitted && (
                          <span
                            className={`px-sm py-xs rounded-full font-label text-label-sm ${
                              isCorrect
                                ? 'bg-success-container text-on-success-container'
                                : 'bg-error-container text-on-error-container'
                            }`}
                          >
                            {isCorrect ? 'Верно' : `Ответ: ${q.correctAnswer}`}
                          </span>
                        )}
                      </div>
                    </div>

                    {q.type === 'gap_fill' ? (
                      <input
                        type="text"
                        disabled={submitted}
                        value={userVal}
                        onChange={(e) => setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                        placeholder="ONE WORD ONLY..."
                        className="max-w-sm px-md py-sm rounded-md bg-light-background dark:bg-dark-background border border-light-outline dark:border-dark-outline text-body-md focus:outline-none focus:ring-2 focus:ring-primary"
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
                              className={`py-sm rounded-md border font-mono text-mono-md font-semibold transition-colors ${
                                selected
                                  ? 'border-primary bg-primary text-on-primary'
                                  : 'border-light-outline dark:border-dark-outline bg-light-background dark:bg-dark-background hover:border-primary'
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
                              className={`px-md py-sm rounded-md border text-body-sm font-medium transition-colors ${
                                q.type === 'tfng' || q.type === 'ynng'
                                  ? 'text-center font-mono'
                                  : 'text-left'
                              } ${
                                selected
                                  ? 'border-primary bg-primary text-on-primary'
                                  : 'border-light-outline dark:border-dark-outline bg-light-background dark:bg-dark-background hover:border-primary'
                              }`}
                            >
                              {opt}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {submitted && (
                      <div className="p-sm rounded-md bg-light-background dark:bg-dark-background text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        <span className="font-semibold text-primary mr-xs">{q.evidenceParagraph}:</span>
                        {q.explanation}
                      </div>
                    )}
                  </div>
                );
              })}
            </section>
          ))}
        </div>
      </main>

      {/* Official CD-IELTS Bottom 1-40 Question Navigator */}
      <footer className="fixed bottom-0 inset-x-0 z-20 bg-light-surface dark:bg-dark-surface border-t border-light-outline dark:border-dark-outline px-md py-sm">
        <div className="max-w-7xl mx-auto flex items-center gap-xs overflow-x-auto">
          {READING_QUESTIONS.map((q) => {
            const isAnswered = Boolean((answers[q.id] || '').trim());
            const isFlagged = Boolean(flagged[q.id]);
            const isCurrent = activeQuestionNum === q.number;
            return (
              <button
                key={q.id}
                type="button"
                onClick={() => jumpToQuestion(q.number, q.passageId)}
                className={`min-w-[30px] h-7 px-1 rounded-sm font-mono text-[12px] tabular-nums border shrink-0 transition-colors ${
                  isCurrent ? 'ring-2 ring-primary/40 font-semibold' : ''
                } ${
                  isFlagged
                    ? 'bg-warning-container text-on-warning-container border-warning'
                    : isAnswered
                    ? 'bg-primary text-on-primary border-primary'
                    : 'bg-light-background dark:bg-dark-background border-light-outline dark:border-dark-outline text-light-on-surface-variant dark:text-dark-on-surface-variant'
                }`}
              >
                {q.number}
              </button>
            );
          })}
        </div>
      </footer>

      {/* Confirm Exit Modal */}
      {confirmExit && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-md">
          <div className="max-w-md w-full bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline rounded-lg p-lg flex flex-col gap-md">
            <h2 className="font-title text-title-md">Выйти из Reading Exam?</h2>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Текущая попытка не будет сохранена.
            </p>
            <div className="flex justify-end gap-sm">
              <button
                type="button"
                onClick={() => setConfirmExit(false)}
                className="px-md py-sm rounded-md border border-light-outline dark:border-dark-outline text-label-md"
              >
                Продолжить тест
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

      {/* Confirm Submit Modal */}
      {confirmSubmit && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-md">
          <div className="max-w-md w-full bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline rounded-lg p-lg flex flex-col gap-md">
            <h2 className="font-title text-title-md">Завершить Reading?</h2>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Вы ответили на {answeredCount} из 40 вопросов. После завершения ответы изменить нельзя.
            </p>
            <div className="flex justify-end gap-sm">
              <button
                type="button"
                onClick={() => setConfirmSubmit(false)}
                className="px-md py-sm rounded-md border border-light-outline dark:border-dark-outline text-label-md"
              >
                Вернуться к тесту
              </button>
              <button
                type="button"
                onClick={finalizeSubmit}
                className="px-md py-sm rounded-md bg-primary text-on-primary text-label-md"
              >
                Завершить и проверить
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
