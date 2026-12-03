import React, { useEffect, useRef, useState } from 'react';
import {
  LISTENING_QUESTIONS,
  LISTENING_SEGMENTS,
  rawScoreToIeltsBand,
} from '../../data/examContent';
import { MistakeItem, SectionResult } from '../../types/ielts';
import { MaterialIcon } from '../MaterialIcon';

interface ListeningExamProps {
  onExit: () => void;
  onComplete: (result: SectionResult, newMistakes: MistakeItem[]) => void;
}

export const ListeningExam: React.FC<ListeningExamProps> = ({ onExit, onComplete }) => {
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [secondsLeft, setSecondsLeft] = useState(30 * 60);
  const [activePart, setActivePart] = useState<1 | 2 | 3 | 4>(1);
  const [audioState, setAudioState] = useState<'idle' | 'playing' | 'finished'>('idle');
  const [audioProgress, setAudioProgress] = useState(0);
  const [showTranscript, setShowTranscript] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [earnedBand, setEarnedBand] = useState<number>(6.0);
  const [correctCount, setCorrectCount] = useState<number>(0);

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const playbackRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (submitted) return;
    timerRef.current = globalThis.setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (playbackRef.current) clearInterval(playbackRef.current);
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [submitted]);

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const handlePlayAllAudio = () => {
    if (audioState !== 'idle') return;
    setAudioState('playing');
    setAudioProgress(0);

    let segmentIndex = 0;
    const playNextSegment = () => {
      if (segmentIndex >= LISTENING_SEGMENTS.length) {
        setAudioState('finished');
        setAudioProgress(100);
        return;
      }
      const seg = LISTENING_SEGMENTS[segmentIndex];
      setActivePart(seg.part);

      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(seg.script);
        utter.lang = 'en-GB';
        utter.rate = 0.96;
        utter.onend = () => {
          segmentIndex += 1;
          setAudioProgress(Math.round((segmentIndex / LISTENING_SEGMENTS.length) * 100));
          playNextSegment();
        };
        utter.onerror = () => {
          segmentIndex += 1;
          setAudioProgress(Math.round((segmentIndex / LISTENING_SEGMENTS.length) * 100));
          playNextSegment();
        };
        window.speechSynthesis.speak(utter);
      } else {
        // Fallback timed progression if speechSynthesis unavailable
        playbackRef.current = globalThis.setInterval(() => {
          setAudioProgress((prev) => {
            if (prev >= 100) {
              if (playbackRef.current) clearInterval(playbackRef.current);
              setAudioState('finished');
              return 100;
            }
            return prev + 2;
          });
        }, 400);
      }
    };

    playNextSegment();
  };

  const handleSubmit = () => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    if (playbackRef.current) clearInterval(playbackRef.current);

    let correct = 0;
    const newMistakes: MistakeItem[] = [];

    LISTENING_QUESTIONS.forEach((q) => {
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
          section: 'listening',
          category: q.partTitle,
          source: 'Diagnostic Mock • Listening',
          question: q.prompt,
          userAnswer: userRaw || 'Нет ответа',
          correctAnswer: q.correctAnswer,
          explanation: q.explanation,
          resolved: false,
          createdAt: 'Сегодня',
        });
      }
    });

    const band = rawScoreToIeltsBand(correct, LISTENING_QUESTIONS.length);
    setCorrectCount(correct);
    setEarnedBand(band);
    setSubmitted(true);
    setShowTranscript(true);

    onComplete(
      {
        section: 'listening',
        status: 'completed',
        band,
        correctCount: correct,
        totalCount: LISTENING_QUESTIONS.length,
        completedAt: new Date().toISOString(),
      },
      newMistakes
    );
  };

  const currentSegment = LISTENING_SEGMENTS.find((s) => s.part === activePart)!;
  const partQuestions = LISTENING_QUESTIONS.filter((q) => q.part === activePart);

  return (
    <div className="min-h-screen bg-light-background dark:bg-dark-background text-light-on-surface dark:text-dark-on-surface flex flex-col">
      {/* Top Exam Bar */}
      <header className="sticky top-0 z-10 bg-light-surface dark:bg-dark-surface border-b border-light-outline dark:border-dark-outline px-lg py-md flex items-center justify-between gap-md">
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
            <span className="font-title text-title-md">IELTS Listening Simulator</span>
            <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Parts 1–4 • Cambridge Academic Format
            </span>
          </div>
        </div>

        <div className="flex items-center gap-md">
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

      <main className="flex-1 max-w-4xl w-full mx-auto p-lg flex flex-col gap-lg">
        {/* Audio Player Bar */}
        <section className="bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline rounded-lg p-lg flex flex-col gap-md">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-md">
            <div className="flex items-center gap-md">
              <div className="w-11 h-11 rounded-md bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
                <MaterialIcon name="headphones" className="text-[22px]" />
              </div>
              <div className="flex flex-col">
                <h2 className="font-title text-title-md">{currentSegment.title}</h2>
                <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {currentSegment.speakerInfo} • Однократное воспроизведение без паузы
                </span>
              </div>
            </div>

            {!submitted && (
              <button
                type="button"
                onClick={handlePlayAllAudio}
                disabled={audioState !== 'idle'}
                className={`inline-flex items-center justify-center gap-xs px-lg py-sm min-h-[44px] rounded-md font-label text-label-lg shrink-0 ${
                  audioState === 'idle'
                    ? 'bg-primary text-on-primary hover:opacity-95'
                    : 'bg-light-background dark:bg-dark-background text-light-on-surface-variant dark:text-dark-on-surface-variant border border-light-outline dark:border-dark-outline cursor-not-allowed'
                }`}
              >
                <MaterialIcon
                  name={audioState === 'playing' ? 'graphic_eq' : audioState === 'finished' ? 'check' : 'play_arrow'}
                  className="text-[20px]"
                />
                <span>
                  {audioState === 'idle'
                    ? 'Включить аудиозапись'
                    : audioState === 'playing'
                    ? 'Идет воспроизведение...'
                    : 'Запись завершена'}
                </span>
              </button>
            )}
          </div>

          <div className="w-full h-2 rounded-full bg-light-background dark:bg-dark-background overflow-hidden border border-light-outline dark:border-dark-outline">
            <div
              className="h-full bg-primary transition-all duration-surface-enter"
              style={{ width: `${audioProgress}%` }}
            />
          </div>

          <div className="flex items-center justify-between flex-wrap gap-sm">
            <div className="flex items-center gap-xs">
              {([1, 2, 3, 4] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setActivePart(p)}
                  className={`px-md py-xs rounded-md font-label text-label-md border transition-colors ${
                    activePart === p
                      ? 'bg-primary-container text-on-primary-container border-primary'
                      : 'bg-light-background dark:bg-dark-background border-light-outline dark:border-dark-outline text-light-on-surface-variant dark:text-dark-on-surface-variant'
                  }`}
                >
                  Part {p}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setShowTranscript((v) => !v)}
              className="font-label text-label-md text-primary hover:underline"
            >
              {showTranscript ? 'Скрыть аудиоскрипт' : 'Показать аудиоскрипт (режим тренировки)'}
            </button>
          </div>

          {showTranscript && (
            <div className="p-md rounded-md bg-light-background dark:bg-dark-background border border-light-outline dark:border-dark-outline font-exam text-exam-passage text-light-on-surface dark:text-dark-on-surface">
              {currentSegment.script}
            </div>
          )}
        </section>

        {/* Results Banner */}
        {submitted && (
          <section className="bg-light-surface dark:bg-dark-surface border-2 border-success rounded-lg p-lg flex flex-col sm:flex-row sm:items-center justify-between gap-md">
            <div className="flex flex-col gap-xs">
              <span className="font-label text-label-md text-success">Результат Listening</span>
              <h2 className="font-headline text-headline-md tabular-nums">
                Band {earnedBand.toFixed(1)} • Верно {correctCount} из {LISTENING_QUESTIONS.length}
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Ошибки автоматически сохранены в раздел «Ошибки». Переключайтесь по Part 1–4 для просмотра разбора.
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

        {/* Questions for Active Part */}
        <section className="bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline rounded-lg p-lg flex flex-col gap-lg">
          {partQuestions.map((q, idx) => {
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
                    <span className="font-mono text-primary mr-sm tabular-nums">Q{idx + 1}.</span>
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
                    placeholder="Введите слово или число..."
                    className="max-w-sm px-md py-sm rounded-md bg-light-background dark:bg-dark-background border border-light-outline dark:border-dark-outline text-body-md focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                ) : (
                  <div className="flex flex-col gap-xs">
                    {q.options?.map((opt) => {
                      const selected = userVal === opt;
                      return (
                        <button
                          key={opt}
                          type="button"
                          disabled={submitted}
                          onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: opt }))}
                          className={`text-left px-md py-sm rounded-md border text-body-md transition-colors flex items-center gap-sm ${
                            selected
                              ? 'border-primary bg-primary-container/60 text-on-primary-container dark:text-dark-on-surface'
                              : 'border-light-outline dark:border-dark-outline bg-light-background dark:bg-dark-background hover:border-primary'
                          }`}
                        >
                          <span
                            className={`w-4 h-4 rounded-full border shrink-0 flex items-center justify-center ${
                              selected ? 'border-primary bg-primary' : 'border-light-outline-variant'
                            }`}
                          >
                            {selected && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                          </span>
                          <span>{opt}</span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {submitted && (
                  <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {q.explanation}
                  </p>
                )}
              </div>
            );
          })}
        </section>
      </main>
    </div>
  );
};
