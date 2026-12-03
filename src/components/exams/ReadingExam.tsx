import React, { useEffect, useState } from 'react';
import {
  READING_PASSAGES,
  READING_QUESTIONS,
  rawScoreToIeltsBand,
} from '../../data/examContent';
import { MistakeItem, SectionResult } from '../../types/ielts';
import { MaterialIcon } from '../MaterialIcon';

interface ReadingExamProps {
  onExit: () => void;
  onComplete: (result: SectionResult, newMistakes: MistakeItem[]) => void;
}

export const ReadingExam: React.FC<ReadingExamProps> = ({ onExit, onComplete }) => {
  const [activePassageId, setActivePassageId] = useState<'p1' | 'p2'>('p1');
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [secondsLeft, setSecondsLeft] = useState(60 * 60);
  const [markerEnabled, setMarkerEnabled] = useState(true);
  // Map of paragraphId -> array of highlighted phrases
  const [highlights, setHighlights] = useState<Record<string, string[]>>({});
  const [submitted, setSubmitted] = useState(false);
  const [earnedBand, setEarnedBand] = useState(6.0);
  const [correctCount, setCorrectCount] = useState(0);

  useEffect(() => {
    if (submitted) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(id);
  }, [submitted]);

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

    // Split text sequentially using highlighted phrases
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

  const handleSubmit = () => {
    let correct = 0;
    const newMistakes: MistakeItem[] = [];

    READING_QUESTIONS.forEach((q) => {
      const userRaw = (answers[q.id] || '').trim();
      const normalized = userRaw.toLowerCase();
      const isCorrect =
        q.type === 'gap_fill'
          ? (q.acceptableAnswers ?? [q.correctAnswer.toLowerCase()]).includes(normalized)
          : userRaw === q.correctAnswer;

      if (isCorrect) {
        correct += 1;
      } else {
        newMistakes.push({
          id: `m-${Date.now()}-${q.id}`,
          section: 'reading',
          category: q.type === 'tfng' ? 'True / False / Not Given' : q.type === 'mcq' ? 'Multiple Choice' : 'Summary Completion',
          source: 'Diagnostic Mock • Reading',
          question: q.prompt,
          userAnswer: userRaw || 'Нет ответа',
          correctAnswer: q.correctAnswer,
          explanation: `${q.evidenceParagraph}: ${q.explanation}`,
          resolved: false,
          createdAt: 'Сегодня',
        });
      }
    });

    const band = rawScoreToIeltsBand(correct, READING_QUESTIONS.length);
    setCorrectCount(correct);
    setEarnedBand(band);
    setSubmitted(true);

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
  };

  const activePassage = READING_PASSAGES.find((p) => p.id === activePassageId)!;
  const passageQuestions = READING_QUESTIONS.filter((q) => q.passageId === activePassageId);
  const totalHighlights = Object.values(highlights).reduce((acc, arr) => acc + arr.length, 0);

  return (
    <div className="min-h-screen bg-light-background dark:bg-dark-background text-light-on-surface dark:text-dark-on-surface flex flex-col">
      {/* Top Exam Bar */}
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
            <span className="font-title text-title-md">IELTS Academic Reading (Split-Screen)</span>
            <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {activePassage.sourceRef}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-sm flex-wrap">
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
          <div className="inline-flex items-center gap-xs px-md py-sm rounded-md bg-light-background dark:bg-dark-background border border-light-outline dark:border-dark-outline font-mono text-mono-md tabular-nums">
            <MaterialIcon name="timer" className="text-[18px] text-primary" />
            <span>{formatTime(secondsLeft)}</span>
          </div>
          {!submitted && (
            <button
              type="button"
              onClick={handleSubmit}
              className="px-lg py-sm min-h-[40px] rounded-md bg-primary text-on-primary font-label text-label-lg hover:opacity-95"
            >
              Завершить тест
            </button>
          )}
        </div>
      </header>

      <div className="max-w-7xl w-full mx-auto px-lg pt-lg flex flex-col gap-md">
        {/* Passage Switcher + Results */}
        <div className="flex flex-wrap items-center justify-between gap-md">
          <div className="flex items-center gap-sm">
            {READING_PASSAGES.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setActivePassageId(p.id as 'p1' | 'p2')}
                className={`px-md py-sm rounded-md font-label text-label-lg border transition-colors ${
                  activePassageId === p.id
                    ? 'bg-primary text-on-primary border-primary'
                    : 'bg-light-surface dark:bg-dark-surface border-light-outline dark:border-dark-outline text-light-on-surface dark:text-dark-on-surface hover:border-primary'
                }`}
              >
                {p.label}: {p.title}
              </button>
            ))}
          </div>
          <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
            Отвечено: {Object.keys(answers).filter((k) => answers[k]?.trim()).length} / {READING_QUESTIONS.length}
          </span>
        </div>

        {submitted && (
          <section className="bg-light-surface dark:bg-dark-surface border-2 border-success rounded-lg p-lg flex flex-col sm:flex-row sm:items-center justify-between gap-md">
            <div className="flex flex-col gap-xs">
              <span className="font-label text-label-md text-success">Результат Academic Reading</span>
              <h2 className="font-headline text-headline-md tabular-nums">
                Band {earnedBand.toFixed(1)} • Верно {correctCount} из {READING_QUESTIONS.length}
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Ошибки сохранены в «Ошибки». Ниже указаны точные параграфы-доказательства из текста.
              </p>
            </div>
            <button
              type="button"
              onClick={onExit}
              className="px-lg py-sm min-h-[44px] rounded-md bg-primary text-on-primary font-label text-label-lg shrink-0"
            >
              Вернуться в Mock Exam
            </button>
          </section>
        )}
      </div>

      {/* Split-Screen Workspace */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-lg grid grid-cols-1 lg:grid-cols-2 gap-lg items-start">
        {/* Left Pane: Academic Passage with Yellow Marker */}
        <article className="bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline rounded-lg p-xl flex flex-col gap-md lg:sticky lg:top-[88px] lg:max-h-[calc(100vh-120px)] lg:overflow-y-auto">
          <div className="flex flex-col gap-xs pb-md border-b border-light-outline dark:border-dark-outline">
            <span className="font-label text-label-md text-primary">{activePassage.label}</span>
            <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
              {activePassage.title}
            </h1>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {activePassage.subtitle}
            </p>
            {markerEnabled && (
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Подсказка: выделите мышью любую фразу в тексте, чтобы подсветить её желтым маркером (нажмите на выделение, чтобы убрать).
              </p>
            )}
          </div>

          <div className="flex flex-col gap-md">
            {activePassage.paragraphs.map((para) => (
              <div
                key={para.id}
                onMouseUp={() => handleParagraphMouseUp(para.id)}
                className="font-exam text-exam-passage text-light-on-surface dark:text-dark-on-surface selection:bg-reading-highlight selection:text-on-reading-highlight"
              >
                <span className="font-mono text-mono-md text-primary mr-sm font-semibold">
                  [{para.label}]
                </span>
                {renderHighlightedText(para.id, para.text)}
              </div>
            ))}
          </div>
        </article>

        {/* Right Pane: Questions */}
        <section className="bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline rounded-lg p-lg flex flex-col gap-lg">
          {passageQuestions.map((q, idx) => {
            const userVal = answers[q.id] || '';
            const isCorrect =
              q.type === 'gap_fill'
                ? (q.acceptableAnswers ?? [q.correctAnswer.toLowerCase()]).includes(
                    userVal.trim().toLowerCase()
                  )
                : userVal === q.correctAnswer;

            return (
              <div
                key={q.id}
                className="pb-lg last:pb-0 border-b last:border-b-0 border-light-outline dark:border-dark-outline flex flex-col gap-sm"
              >
                <div className="flex items-start justify-between gap-md">
                  <p className="font-title text-title-sm">
                    <span className="font-mono text-primary mr-sm tabular-nums">
                      Q{activePassageId === 'p1' ? idx + 1 : idx + 6}.
                    </span>
                    {q.prompt}
                  </p>
                  {submitted && (
                    <span
                      className={`shrink-0 px-sm py-xs rounded-full font-label text-label-sm ${
                        isCorrect
                          ? 'bg-success-container text-on-success-container'
                          : 'bg-error-container text-on-error-container'
                      }`}
                    >
                      {isCorrect ? 'Верно' : `Ответ: ${q.correctAnswer}`}
                    </span>
                  )}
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
                ) : (
                  <div
                    className={
                      q.type === 'tfng'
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
                            q.type === 'tfng' ? 'text-center font-mono' : 'text-left'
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
      </main>
    </div>
  );
};
