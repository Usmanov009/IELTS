import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  LISTENING_QUESTIONS,
  LISTENING_SEGMENTS,
  ListeningQuestion,
  listeningRawToBand,
} from '../../data/examContent';
import { MistakeItem, SectionResult } from '../../types/ielts';
import { MaterialIcon } from '../MaterialIcon';

interface ListeningExamProps {
  onExit: () => void;
  onComplete: (result: SectionResult, newMistakes: MistakeItem[]) => void;
  onProceedNext?: () => void;
  nextSectionLabel?: string;
}

type ExamPhase = 'instructions' | 'running' | 'review_window' | 'submitted';

export const ListeningExam: React.FC<ListeningExamProps> = ({
  onExit,
  onComplete,
  onProceedNext,
  nextSectionLabel,
}) => {
  const [phase, setPhase] = useState<ExamPhase>('instructions');
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [flagged, setFlagged] = useState<Record<string, boolean>>({});
  const [secondsLeft, setSecondsLeft] = useState(32 * 60);
  const [activePart, setActivePart] = useState<1 | 2 | 3 | 4>(1);
  const [activeQuestionNum, setActiveQuestionNum] = useState<number>(1);
  const [audioProgress, setAudioProgress] = useState(0);
  const [currentSpeaker, setCurrentSpeaker] = useState<string>('Ready');
  const [prepCountdown, setPrepCountdown] = useState<number>(0);
  const [volume, setVolume] = useState<number>(0.9);
  const [soundTested, setSoundTested] = useState(false);
  const [showTranscript, setShowTranscript] = useState(false);
  const [confirmExit, setConfirmExit] = useState(false);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [earnedBand, setEarnedBand] = useState<number>(6.0);
  const [correctCount, setCorrectCount] = useState<number>(0);

  const answersRef = useRef(answers);
  answersRef.current = answers;
  const volumeRef = useRef(volume);
  volumeRef.current = volume;
  const cancelledRef = useRef(false);
  const submittedRef = useRef(false);
  const prepTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const fallbackTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const questionRefs = useRef<Record<number, HTMLDivElement | null>>({});

  const stopAllAudio = useCallback(() => {
    cancelledRef.current = true;
    if (prepTimerRef.current) clearInterval(prepTimerRef.current);
    if (fallbackTimerRef.current) clearInterval(fallbackTimerRef.current);
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }, []);

  useEffect(() => {
    return () => {
      stopAllAudio();
    };
  }, [stopAllAudio]);

  const finalizeSubmit = useCallback(() => {
    if (submittedRef.current) return;
    submittedRef.current = true;
    stopAllAudio();

    const currentAnswers = answersRef.current;
    let correct = 0;
    const newMistakes: MistakeItem[] = [];

    LISTENING_QUESTIONS.forEach((q) => {
      const userRaw = (currentAnswers[q.id] || '').trim();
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
          category: `${q.partTitle} (Q${q.number})`,
          source: 'Official Mock • Listening',
          question: q.prompt,
          userAnswer: userRaw || 'Нет ответа',
          correctAnswer: q.correctAnswer,
          explanation: q.explanation,
          resolved: false,
          createdAt: 'Сегодня',
        });
      }
    });

    const band = listeningRawToBand(correct);
    setCorrectCount(correct);
    setEarnedBand(band);
    setPhase('submitted');
    setConfirmSubmit(false);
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
  }, [onComplete, stopAllAudio]);

  // Master exam countdown timer with automatic submit at 00:00
  useEffect(() => {
    if (phase !== 'running' && phase !== 'review_window') return;
    const id = globalThis.setInterval(() => {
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
  }, [phase, finalizeSubmit]);

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const handleSoundCheck = () => {
    setSoundTested(true);
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(
        'Audio check. You are listening to the IELTS Academic Listening test.'
      );
      utter.lang = 'en-GB';
      utter.volume = volumeRef.current;
      utter.rate = 0.96;
      window.speechSynthesis.speak(utter);
    }
  };

  const startContinuousExamAudio = () => {
    cancelledRef.current = false;
    setPhase('running');
    setAudioProgress(0);

    const totalLines = LISTENING_SEGMENTS.reduce((sum, seg) => sum + seg.lines.length, 0);
    let completedLines = 0;
    let segIdx = 0;

    const pickVoiceProfile = (role: string, utter: SpeechSynthesisUtterance) => {
      utter.lang = 'en-GB';
      utter.volume = volumeRef.current;
      if (role === 'narrator') {
        utter.rate = 0.94;
        utter.pitch = 1.0;
      } else if (role === 'female1') {
        utter.rate = 0.98;
        utter.pitch = 1.15;
      } else if (role === 'female2') {
        utter.rate = 0.96;
        utter.pitch = 1.08;
      } else if (role === 'male1') {
        utter.rate = 0.98;
        utter.pitch = 0.88;
      } else {
        utter.rate = 0.94;
        utter.pitch = 0.82;
      }
    };

    const runSegment = () => {
      if (cancelledRef.current) return;
      if (segIdx >= LISTENING_SEGMENTS.length) {
        setAudioProgress(100);
        setCurrentSpeaker('2-Minute Final Check');
        setPhase('review_window');
        setSecondsLeft((prev) => Math.min(prev, 120));
        return;
      }

      const seg = LISTENING_SEGMENTS[segIdx];
      setActivePart(seg.part);
      let lineIdx = 0;

      const speakLine = () => {
        if (cancelledRef.current) return;
        if (lineIdx >= seg.lines.length) {
          segIdx += 1;
          runSegment();
          return;
        }

        const line = seg.lines[lineIdx];
        setCurrentSpeaker(`${seg.title.split(':')[0]} • ${line.speaker}`);

        const afterNarratorIntro = lineIdx === 0 && line.role === 'narrator';

        const advance = () => {
          if (cancelledRef.current) return;
          completedLines += 1;
          setAudioProgress(Math.round((completedLines / totalLines) * 100));
          lineIdx += 1;

          if (afterNarratorIntro) {
            let prep = seg.prepSeconds;
            setPrepCountdown(prep);
            prepTimerRef.current = globalThis.setInterval(() => {
              if (cancelledRef.current) {
                if (prepTimerRef.current) clearInterval(prepTimerRef.current);
                return;
              }
              prep -= 1;
              setPrepCountdown(prep);
              if (prep <= 0) {
                if (prepTimerRef.current) clearInterval(prepTimerRef.current);
                speakLine();
              }
            }, 1000);
          } else {
            speakLine();
          }
        };

        if ('speechSynthesis' in window) {
          const utter = new SpeechSynthesisUtterance(line.text);
          pickVoiceProfile(line.role, utter);
          utter.onend = advance;
          utter.onerror = advance;
          window.speechSynthesis.speak(utter);
        } else {
          // Timed fallback when Web Speech API is unavailable
          const words = line.text.split(/\s+/).length;
          const ms = Math.max(2000, words * 340);
          const timeoutId = globalThis.setTimeout(advance, ms);
          fallbackTimerRef.current = timeoutId as unknown as ReturnType<typeof setInterval>;
        }
      };

      speakLine();
    };

    runSegment();
  };

  const jumpToQuestion = (qNum: number, part: 1 | 2 | 3 | 4) => {
    setActivePart(part);
    setActiveQuestionNum(qNum);
    globalThis.setTimeout(() => {
      questionRefs.current[qNum]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 40);
  };

  const currentSegment = LISTENING_SEGMENTS.find((s) => s.part === activePart)!;
  const partQuestions = LISTENING_QUESTIONS.filter((q) => q.part === activePart);
  const answeredCount = Object.values(answers).filter((v) => v.trim().length > 0).length;

  // Group part questions by groupTitle so official instructions appear cleanly once per block
  const groupedPartQuestions = partQuestions.reduce<
    Array<{ groupTitle: string; groupInstruction: string; items: ListeningQuestion[] }>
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

  if (phase === 'instructions') {
    return (
      <div className="min-h-screen bg-light-background dark:bg-dark-background text-light-on-surface dark:text-dark-on-surface flex flex-col">
        <header className="bg-light-surface dark:bg-dark-surface border-b border-light-outline dark:border-dark-outline px-lg py-md flex items-center justify-between">
          <button
            type="button"
            onClick={() => {
              stopAllAudio();
              onExit();
            }}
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
                <MaterialIcon name="headphones" className="text-[26px]" />
              </div>
              <div>
                <h1 className="font-headline text-headline-md">IELTS Listening — Candidate Instructions</h1>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  4 Parts • 40 Questions • ~32 minutes total (30 min audio + 2 min review)
                </p>
              </div>
            </div>

            <div className="p-md rounded-md bg-light-background dark:bg-dark-background border border-light-outline dark:border-dark-outline flex flex-col gap-sm text-body-md">
              <p className="font-title text-title-sm">Official Examination Rules:</p>
              <ul className="list-disc pl-lg flex flex-col gap-xs text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                <li>You will hear four recordings (Parts 1–4) <strong>once only</strong>. Pausing or rewinding is disabled.</li>
                <li>Answer <strong>all 40 questions</strong> while listening. Follow exact word limits (e.g. <em>ONE WORD AND/OR A NUMBER</em>).</li>
                <li>Audio transcripts are hidden during the test and unlocked only after submission.</li>
                <li>After Part 4 ends, you get <strong>2 minutes</strong> to review answers before automatic submission.</li>
              </ul>
            </div>

            {/* Sound Check Widget like real CD-IELTS */}
            <div className="p-md rounded-md border border-light-outline dark:border-dark-outline flex flex-col sm:flex-row sm:items-center justify-between gap-md">
              <div className="flex items-center gap-md">
                <button
                  type="button"
                  onClick={handleSoundCheck}
                  className="inline-flex items-center gap-xs px-md py-sm rounded-md border border-primary text-primary font-label text-label-md hover:bg-primary-container/30"
                >
                  <MaterialIcon name="volume_up" className="text-[18px]" />
                  <span>{soundTested ? 'Проверить звук снова' : 'Тест звука (Audio Check)'}</span>
                </button>
                <div className="flex items-center gap-sm">
                  <MaterialIcon name="volume_down" className="text-[18px] text-light-on-surface-variant" />
                  <input
                    type="range"
                    min="0.1"
                    max="1"
                    step="0.1"
                    value={volume}
                    onChange={(e) => setVolume(Number(e.target.value))}
                    aria-label="Audio volume"
                    className="w-24 accent-primary"
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={startContinuousExamAudio}
                className="inline-flex items-center justify-center gap-xs px-xl py-sm min-h-[44px] rounded-md bg-primary text-on-primary font-label text-label-lg hover:opacity-95"
              >
                <MaterialIcon name="play_arrow" className="text-[20px]" />
                <span>Start Listening Test</span>
              </button>
            </div>
          </section>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-light-background dark:bg-dark-background text-light-on-surface dark:text-dark-on-surface flex flex-col pb-24">
      {/* Top Official Exam Bar */}
      <header className="sticky top-0 z-20 bg-light-surface dark:bg-dark-surface border-b border-light-outline dark:border-dark-outline px-lg py-sm flex flex-wrap items-center justify-between gap-md">
        <div className="flex items-center gap-md">
          <button
            type="button"
            onClick={() => {
              if (phase === 'submitted') {
                onExit();
              } else {
                setConfirmExit(true);
              }
            }}
            className="inline-flex items-center gap-xs px-md py-sm rounded-md border border-light-outline dark:border-dark-outline text-label-md hover:border-primary"
          >
            <MaterialIcon name="arrow_back" className="text-[18px]" />
            <span>Выйти</span>
          </button>
          <div className="flex flex-col">
            <span className="font-title text-title-md">IELTS Academic Listening</span>
            <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {currentSegment.title} • {answeredCount}/40 answered
            </span>
          </div>
        </div>

        <div className="flex items-center gap-md flex-wrap">
          {phase !== 'submitted' && (
            <div className="hidden sm:flex items-center gap-xs px-sm py-xs rounded-md border border-light-outline dark:border-dark-outline">
              <MaterialIcon name="volume_up" className="text-[16px] text-primary" />
              <input
                type="range"
                min="0.1"
                max="1"
                step="0.1"
                value={volume}
                onChange={(e) => setVolume(Number(e.target.value))}
                aria-label="Volume"
                className="w-20 accent-primary"
              />
            </div>
          )}

          <div
            className={`inline-flex items-center gap-xs px-md py-sm rounded-md border font-mono text-mono-md tabular-nums ${
              secondsLeft <= 120
                ? 'bg-warning-container text-on-warning-container border-warning'
                : 'bg-light-background dark:bg-dark-background border-light-outline dark:border-dark-outline'
            }`}
          >
            <MaterialIcon name="timer" className="text-[18px] text-primary" />
            <span>{formatTime(secondsLeft)}</span>
          </div>

          {phase !== 'submitted' && (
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

      <main className="flex-1 max-w-4xl w-full mx-auto p-lg flex flex-col gap-lg">
        {/* Live Audio Status Bar */}
        <section className="bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline rounded-lg p-md flex flex-col gap-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-sm">
            <div className="flex items-center gap-sm">
              <span
                className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                  phase === 'running'
                    ? 'bg-error animate-pulse'
                    : phase === 'review_window'
                    ? 'bg-warning'
                    : 'bg-success'
                }`}
              />
              <span className="font-title text-title-sm">
                {phase === 'running'
                  ? prepCountdown > 0
                    ? `Reading Time (${prepCountdown}s): Look at ${currentSegment.questionRange}`
                    : `Audio Playing (Single-Play): ${currentSpeaker}`
                  : phase === 'review_window'
                  ? 'Audio Finished — 2-Minute Answer Check Window'
                  : 'Listening Test Completed'}
              </span>
            </div>
            <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
              {audioProgress}% audio
            </span>
          </div>

          <div className="w-full h-2 rounded-full bg-light-background dark:bg-dark-background overflow-hidden border border-light-outline dark:border-dark-outline">
            <div
              className="h-full bg-primary transition-all duration-surface-enter"
              style={{ width: `${audioProgress}%` }}
            />
          </div>

          <div className="flex items-center justify-between flex-wrap gap-sm pt-xs">
            <div className="flex items-center gap-xs flex-wrap">
              {LISTENING_SEGMENTS.map((seg) => (
                <button
                  key={seg.part}
                  type="button"
                  onClick={() => setActivePart(seg.part)}
                  className={`px-md py-xs rounded-md font-label text-label-md border transition-colors ${
                    activePart === seg.part
                      ? 'bg-primary text-on-primary border-primary'
                      : 'bg-light-background dark:bg-dark-background border-light-outline dark:border-dark-outline text-light-on-surface-variant dark:text-dark-on-surface-variant hover:border-primary'
                  }`}
                >
                  Part {seg.part} ({seg.questionRange.replace('Questions ', 'Q')})
                </button>
              ))}
            </div>

            {phase === 'submitted' && (
              <button
                type="button"
                onClick={() => setShowTranscript((v) => !v)}
                className="font-label text-label-md text-primary hover:underline"
              >
                {showTranscript ? 'Скрыть аудиоскрипт' : 'Показать аудиоскрипт'}
              </button>
            )}
          </div>

          {phase === 'submitted' && showTranscript && (
            <div className="mt-xs p-md rounded-md bg-light-background dark:bg-dark-background border border-light-outline dark:border-dark-outline flex flex-col gap-xs max-h-72 overflow-y-auto">
              {currentSegment.lines.map((line, i) => (
                <p key={i} className="font-exam text-exam-passage text-body-sm">
                  <span className="font-semibold text-primary mr-xs">{line.speaker}:</span>
                  {line.text}
                </p>
              ))}
            </div>
          )}
        </section>

        {/* Results Banner */}
        {phase === 'submitted' && (
          <section className="bg-light-surface dark:bg-dark-surface border-2 border-success rounded-lg p-lg flex flex-col sm:flex-row sm:items-center justify-between gap-md">
            <div className="flex flex-col gap-xs">
              <span className="font-label text-label-md text-success">Official Listening Band Score</span>
              <h2 className="font-headline text-headline-md tabular-nums">
                Band {earnedBand.toFixed(1)} • {correctCount} / {LISTENING_QUESTIONS.length} correct
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Ошибки сохранены в раздел «Ошибки». Переключайтесь по Part 1–4 для просмотра аудиоскрипта и разбора.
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

        {/* Official Grouped Questions */}
        {groupedPartQuestions.map((group) => (
          <section
            key={group.groupTitle}
            className="bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline rounded-lg p-lg flex flex-col gap-lg"
          >
            <div className="pb-md border-b border-light-outline dark:border-dark-outline flex flex-col gap-xs">
              <h3 className="font-title text-title-md text-primary">{group.groupTitle}</h3>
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
                    <p className="font-title text-title-sm">
                      <span className="font-mono text-primary mr-sm tabular-nums">Q{q.number}.</span>
                      {q.prompt}
                    </p>
                    <div className="flex items-center gap-xs shrink-0">
                      {phase !== 'submitted' && (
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
                      {phase === 'submitted' && (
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
                      disabled={phase === 'submitted'}
                      value={userVal}
                      onChange={(e) => setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                      placeholder="Type your answer..."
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
                            disabled={phase === 'submitted'}
                            onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: opt }))}
                            className={`text-left px-md py-sm rounded-md border text-body-sm transition-colors flex items-center gap-sm ${
                              selected
                                ? 'border-primary bg-primary-container/60 text-on-primary-container dark:text-dark-on-surface font-medium'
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

                  {phase === 'submitted' && (
                    <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {q.explanation}
                    </p>
                  )}
                </div>
              );
            })}
          </section>
        ))}
      </main>

      {/* Official CD-IELTS Bottom 1-40 Question Navigator */}
      <footer className="fixed bottom-0 inset-x-0 z-20 bg-light-surface dark:bg-dark-surface border-t border-light-outline dark:border-dark-outline px-md py-sm">
        <div className="max-w-7xl mx-auto flex items-center gap-xs overflow-x-auto">
          {LISTENING_QUESTIONS.map((q) => {
            const isAnswered = Boolean((answers[q.id] || '').trim());
            const isFlagged = Boolean(flagged[q.id]);
            const isCurrent = activeQuestionNum === q.number;
            return (
              <button
                key={q.id}
                type="button"
                onClick={() => jumpToQuestion(q.number, q.part)}
                className={`min-w-[30px] h-7 px-1 rounded-sm font-mono text-[12px] tabular-nums border shrink-0 transition-colors relative ${
                  isCurrent
                    ? 'border-primary ring-2 ring-primary/40 font-semibold'
                    : ''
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
            <h2 className="font-title text-title-md">Выйти из Listening Exam?</h2>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Текущая попытка не будет сохранена, а аудиозапись будет остановлена.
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
                onClick={() => {
                  stopAllAudio();
                  onExit();
                }}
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
            <h2 className="font-title text-title-md">Завершить Listening?</h2>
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
