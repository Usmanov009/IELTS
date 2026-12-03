import React, { useCallback, useEffect, useRef, useState } from 'react';
import { SPEAKING_PROMPTS } from '../../data/examContent';
import { MistakeItem, SectionResult, SpeakingEvaluation, TargetBand } from '../../types/ielts';
import { MaterialIcon } from '../MaterialIcon';

interface SpeakingExamProps {
  targetBand: TargetBand;
  onExit: () => void;
  onComplete: (result: SectionResult, newMistakes: MistakeItem[]) => void;
}

interface TurnEntry {
  part: string;
  topic: string;
  question: string;
  answer: string;
  isPart2CueCard?: boolean;
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export const SpeakingExam: React.FC<SpeakingExamProps> = ({
  targetBand,
  onExit,
  onComplete,
}) => {
  const buildInitialTurns = (): TurnEntry[] => [
    ...SPEAKING_PROMPTS.part1.map((q) => ({
      part: 'Part 1',
      topic: q.topic,
      question: q.question,
      answer: '',
    })),
    {
      part: 'Part 2 (Cue Card)',
      topic: SPEAKING_PROMPTS.part2.topic,
      question: SPEAKING_PROMPTS.part2.question,
      answer: '',
      isPart2CueCard: true,
    },
    {
      part: 'Part 2 (Rounding-off)',
      topic: SPEAKING_PROMPTS.part2.topic,
      question: SPEAKING_PROMPTS.part2.roundingOff,
      answer: '',
    },
    ...SPEAKING_PROMPTS.part3.map((q) => ({
      part: 'Part 3',
      topic: q.topic,
      question: q.question,
      answer: '',
    })),
  ];

  const [started, setStarted] = useState(false);
  const [turns, setTurns] = useState<TurnEntry[]>(buildInitialTurns);
  const [stepIdx, setStepIdx] = useState(0);
  const [isRecording, setIsRecording] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [part2Stage, setPart2Stage] = useState<'prep' | 'speaking' | 'done'>('prep');
  const [prepSeconds, setPrepSeconds] = useState(60);
  const [speakSeconds, setSpeakSeconds] = useState(120);
  const [part2Notes, setPart2Notes] = useState('');
  const [loadingEval, setLoadingEval] = useState(false);
  const [loadingFollowup, setLoadingFollowup] = useState(false);
  const [confirmExit, setConfirmExit] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [evaluation, setEvaluation] = useState<SpeakingEvaluation | null>(null);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  const speakQuestion = useCallback((text: string) => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'en-GB';
      utter.rate = 0.95;
      window.speechSynthesis.speak(utter);
    }
  }, []);

  // Total exam timer (11-14 min official duration)
  useEffect(() => {
    if (!started || evaluation) return;
    const id = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(id);
  }, [started, evaluation]);

  const currentTurn = turns[stepIdx];

  // Auto-speak question & trigger Part 2 preparation timer when advancing
  useEffect(() => {
    if (!started || evaluation || !currentTurn) return;
    if (currentTurn.isPart2CueCard) {
      setPart2Stage('prep');
      setPrepSeconds(60);
      setSpeakSeconds(120);
      speakQuestion(
        'Now I am going to give you a topic and I would like you to talk about it for one to two minutes. Before you talk, you have one minute to think about what you are going to say. You can make some notes if you wish.'
      );
    } else {
      speakQuestion(currentTurn.question);
    }
  }, [started, stepIdx, evaluation, speakQuestion]); // eslint-disable-line react-hooks/exhaustive-deps

  // Part 2 1-minute prep -> automatic 2-minute speaking transition
  useEffect(() => {
    if (!started || evaluation || !currentTurn?.isPart2CueCard) return;

    if (part2Stage === 'prep') {
      const id = window.setInterval(() => {
        setPrepSeconds((prev) => {
          if (prev <= 1) {
            clearInterval(id);
            setPart2Stage('speaking');
            speakQuestion('All right? Remember you have one to two minutes for this, so do not worry if I stop you. Please start speaking now.');
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
      return () => clearInterval(id);
    }

    if (part2Stage === 'speaking') {
      const id = window.setInterval(() => {
        setSpeakSeconds((prev) => {
          if (prev <= 1) {
            clearInterval(id);
            recognitionRef.current?.stop();
            setIsRecording(false);
            setPart2Stage('done');
            speakQuestion('Thank you.');
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
      return () => clearInterval(id);
    }
  }, [started, evaluation, currentTurn, part2Stage, speakQuestion]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    };
  }, []);

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const toggleMic = () => {
    if (isRecording) {
      recognitionRef.current?.stop();
      setIsRecording(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      setErrorMsg('Голосовой ввод недоступен в этом браузере. Пожалуйста, введите ваш ответ текстом ниже.');
      return;
    }

    const rec = new SpeechRec();
    rec.lang = 'en-US';
    rec.interimResults = false;
    rec.continuous = true;
    rec.onresult = (event) => {
      let added = '';
      for (let i = 0; i < event.results.length; i += 1) {
        added += event.results[i][0].transcript + ' ';
      }
      setTurns((prev) =>
        prev.map((t, idx) => (idx === stepIdx ? { ...t, answer: added.trim() } : t))
      );
    };
    rec.onerror = () => setIsRecording(false);
    rec.onend = () => setIsRecording(false);
    recognitionRef.current = rec;
    setErrorMsg(null);
    setIsRecording(true);
    rec.start();
  };

  const handleNextQuestion = () => {
    recognitionRef.current?.stop();
    setIsRecording(false);
    if (stepIdx < turns.length - 1) {
      setStepIdx((prev) => prev + 1);
    }
  };

  const handleGenerateFollowup = async () => {
    if (!currentTurn.answer.trim()) return;
    setLoadingFollowup(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/speaking-followup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: currentTurn.topic,
          lastAnswer: currentTurn.answer,
          part: currentTurn.part,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Не удалось сгенерировать уточняющий вопрос.');
      if (data.question) {
        recognitionRef.current?.stop();
        setIsRecording(false);
        const nextEntry: TurnEntry = {
          part: `${currentTurn.part} (Follow-up)`,
          topic: currentTurn.topic,
          question: data.question,
          answer: '',
        };
        setTurns((prev) => {
          const copy = [...prev];
          copy.splice(stepIdx + 1, 0, nextEntry);
          return copy;
        });
        setStepIdx(stepIdx + 1);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Ошибка AI-экзаменатора');
    } finally {
      setLoadingFollowup(false);
    }
  };

  const handleEvaluate = async () => {
    recognitionRef.current?.stop();
    setIsRecording(false);

    const hasAnyAnswer = turns.some((t) => t.answer.trim().length > 0);
    if (!hasAnyAnswer) {
      setErrorMsg('Ответьте хотя бы на один вопрос экзаменатора перед завершением.');
      return;
    }

    setLoadingEval(true);
    setErrorMsg(null);

    try {
      const res = await fetch('/api/evaluate-speaking', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          transcript: turns.map((t) => ({
            part: t.part,
            question: t.question,
            answer: t.answer,
          })),
          targetBand,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Ошибка оценки Speaking');

      const evalData = data as SpeakingEvaluation;
      setEvaluation(evalData);

      const newMistakes: MistakeItem[] = (evalData.upgradedPhrases || []).map((up, idx) => ({
        id: `m-sp-${Date.now()}-${idx}`,
        section: 'speaking',
        category: 'AI Speaking Phrasing Upgrade',
        source: 'Official Mock • Speaking',
        question: 'Естественность и лексика устной речи',
        userAnswer: up.original,
        correctAnswer: up.improved,
        explanation: up.explanation,
        resolved: false,
        createdAt: 'Сегодня',
      }));

      onComplete(
        {
          section: 'speaking',
          status: 'completed',
          band: evalData.overallBand,
          completedAt: new Date().toISOString(),
          speakingEval: evalData,
        },
        newMistakes
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Ошибка соединения с сервером.');
    } finally {
      setLoadingEval(false);
    }
  };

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
            IELTS Speaking • Official 3-Part Interview
          </span>
        </header>

        <main className="flex-1 flex items-center justify-center p-lg">
          <section className="max-w-2xl w-full bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline rounded-lg p-xl flex flex-col gap-lg">
            <div className="flex items-center gap-md">
              <div className="w-12 h-12 rounded-md bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
                <MaterialIcon name="mic" className="text-[26px]" />
              </div>
              <div>
                <h1 className="font-headline text-headline-md">IELTS Speaking — Official Interview Format</h1>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  3 Parts • {turns.length} Examiner Questions • 11–14 minutes
                </p>
              </div>
            </div>

            <div className="p-md rounded-md bg-light-background dark:bg-dark-background border border-light-outline dark:border-dark-outline flex flex-col gap-sm">
              <p className="font-title text-title-sm">Official Interview Structure:</p>
              <ul className="list-disc pl-lg flex flex-col gap-xs text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                <li><strong>Part 1 (4–5 min):</strong> 6 introductory questions across 2 everyday topics.</li>
                <li><strong>Part 2 (3–4 min):</strong> Cue Card with automatic <strong>1-minute preparation</strong> (+ notes scratchpad) and <strong>2-minute long turn</strong>, plus a brief rounding-off question.</li>
                <li><strong>Part 3 (4–5 min):</strong> 4 abstract discussion questions linked to Part 2 + AI examiner follow-ups.</li>
                <li>Just like a real interview, progression is sequential — you cannot go back to edit earlier responses.</li>
              </ul>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setStarted(true)}
                className="inline-flex items-center gap-xs px-xl py-sm min-h-[44px] rounded-md bg-primary text-on-primary font-label text-label-lg hover:opacity-95"
              >
                <MaterialIcon name="play_arrow" className="text-[20px]" />
                <span>Begin Speaking Interview</span>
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
            <span className="font-title text-title-md">IELTS Speaking AI-Examiner</span>
            <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Question {stepIdx + 1} of {turns.length} • {currentTurn.part}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-md">
          <div className="inline-flex items-center gap-xs px-md py-sm rounded-md bg-light-background dark:bg-dark-background border border-light-outline dark:border-dark-outline font-mono text-mono-md tabular-nums">
            <MaterialIcon name="timer" className="text-[18px] text-primary" />
            <span>{formatTime(elapsedSeconds)} / 14:00</span>
          </div>
          {!evaluation && (
            <button
              type="button"
              disabled={loadingEval}
              onClick={handleEvaluate}
              className="inline-flex items-center gap-xs px-lg py-sm min-h-[40px] rounded-md bg-primary text-on-primary font-label text-label-lg hover:opacity-95 disabled:opacity-60"
            >
              <MaterialIcon name={loadingEval ? 'hourglass_top' : 'auto_awesome'} className="text-[18px]" />
              <span>{loadingEval ? 'Оценка речи...' : 'Завершить и оценить'}</span>
            </button>
          )}
        </div>
      </header>

      <main className="flex-1 max-w-4xl w-full mx-auto p-lg flex flex-col gap-lg">
        {errorMsg && (
          <div className="p-md rounded-md bg-error-container text-on-error-container flex items-center gap-sm">
            <MaterialIcon name="error" className="text-[20px] shrink-0" />
            <span className="font-body text-body-md">{errorMsg}</span>
          </div>
        )}

        {evaluation ? (
          <section className="bg-light-surface dark:bg-dark-surface border-2 border-success rounded-lg p-lg flex flex-col gap-lg">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-md pb-md border-b border-light-outline dark:border-dark-outline">
              <div>
                <span className="font-label text-label-md text-success">Official Speaking Assessment</span>
                <h2 className="font-headline text-headline-lg tabular-nums">
                  Overall Speaking Band: {evaluation.overallBand.toFixed(1)}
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
                { label: 'Fluency & Coherence', score: evaluation.fluency },
                { label: 'Lexical Resource', score: evaluation.lexical },
                { label: 'Grammar Range', score: evaluation.grammar },
                { label: 'Pronunciation / Delivery', score: evaluation.pronunciationScore },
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

            <p className="font-body text-body-md">{evaluation.summary}</p>

            {evaluation.upgradedPhrases.length > 0 && (
              <div className="flex flex-col gap-sm">
                <h3 className="font-title text-title-md">Рекомендации уровня Band 7.5+</h3>
                {evaluation.upgradedPhrases.map((up, i) => (
                  <div
                    key={i}
                    className="p-md rounded-md bg-light-background dark:bg-dark-background border border-light-outline dark:border-dark-outline flex flex-col gap-xs text-body-sm"
                  >
                    <p className="text-error line-through">{up.original}</p>
                    <p className="text-success font-medium">{up.improved}</p>
                    <p className="text-light-on-surface-variant dark:text-dark-on-surface-variant">{up.explanation}</p>
                  </div>
                ))}
              </div>
            )}
          </section>
        ) : (
          <>
            {/* Sequential Progress Strip (read-only like real interview) */}
            <div className="flex items-center gap-xs overflow-x-auto pb-xs">
              {turns.map((t, idx) => (
                <div
                  key={idx}
                  className={`px-md py-xs rounded-md font-label text-label-sm whitespace-nowrap shrink-0 border ${
                    stepIdx === idx
                      ? 'bg-primary text-on-primary border-primary'
                      : idx < stepIdx
                      ? 'bg-success-container text-on-success-container border-success/40'
                      : 'bg-light-surface dark:bg-dark-surface border-light-outline dark:border-dark-outline text-light-on-surface-variant'
                  }`}
                >
                  {idx + 1}. {t.part}
                </div>
              ))}
            </div>

            {/* Active Examiner Card */}
            <section className="bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline rounded-lg p-lg flex flex-col gap-md">
              <div className="flex items-center justify-between gap-md flex-wrap">
                <span className="font-label text-label-md text-primary">
                  {currentTurn.part} • {currentTurn.topic}
                </span>
                <button
                  type="button"
                  onClick={() => speakQuestion(currentTurn.question)}
                  className="inline-flex items-center gap-xs px-md py-xs rounded-md border border-light-outline dark:border-dark-outline text-label-md hover:border-primary"
                >
                  <MaterialIcon name="volume_up" className="text-[18px] text-primary" />
                  <span>Повторить вопрос</span>
                </button>
              </div>

              <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                {currentTurn.question}
              </h2>

              {currentTurn.isPart2CueCard && (
                <div className="p-md rounded-md bg-primary-container/50 dark:bg-primary-container/15 border border-primary/30 flex flex-col gap-md">
                  <div className="flex items-center justify-between flex-wrap gap-sm">
                    <span className="font-title text-title-sm">You should say:</span>
                    <div className="flex items-center gap-sm">
                      {part2Stage === 'prep' ? (
                        <>
                          <span className="inline-flex items-center gap-xs px-sm py-xs rounded-md bg-warning-container text-on-warning-container font-mono text-mono-sm tabular-nums">
                            <MaterialIcon name="timer" className="text-[16px]" />
                            <span>Preparation: {prepSeconds}s</span>
                          </span>
                          <button
                            type="button"
                            onClick={() => setPart2Stage('speaking')}
                            className="px-sm py-xs rounded-md bg-primary text-on-primary font-label text-label-sm"
                          >
                            Начать говорить сейчас
                          </button>
                        </>
                      ) : part2Stage === 'speaking' ? (
                        <span className="inline-flex items-center gap-xs px-sm py-xs rounded-md bg-error text-white font-mono text-mono-sm tabular-nums">
                          <MaterialIcon name="mic" className="text-[16px]" />
                          <span>Speaking Turn: {formatTime(speakSeconds)} left</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-xs px-sm py-xs rounded-md bg-success-container text-on-success-container font-mono text-mono-sm">
                          2-Minute Turn Complete
                        </span>
                      )}
                    </div>
                  </div>
                  <ul className="list-disc pl-lg flex flex-col gap-xs text-body-sm">
                    {SPEAKING_PROMPTS.part2.bullets.map((b, i) => (
                      <li key={i}>{b}</li>
                    ))}
                  </ul>

                  {/* Official Part 2 Scratchpad Notes */}
                  <div className="flex flex-col gap-xs">
                    <label htmlFor="part2-notes" className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Candidate Notes (optional scratchpad during 1-min preparation — not graded):
                    </label>
                    <textarea
                      id="part2-notes"
                      rows={2}
                      value={part2Notes}
                      onChange={(e) => setPart2Notes(e.target.value)}
                      placeholder="Jot down keywords for your 2-minute talk..."
                      className="w-full p-sm rounded-md bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline text-body-sm focus:outline-none focus:ring-2 focus:ring-primary"
                    />
                  </div>
                </div>
              )}

              {/* Answer Input + Mic */}
              <div className="flex flex-col gap-sm">
                <div className="flex items-center justify-between flex-wrap gap-sm">
                  <label htmlFor="speaking-answer" className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Ваш ответ (диктовка голосом или текстовый ввод)
                  </label>
                  <button
                    type="button"
                    onClick={toggleMic}
                    disabled={currentTurn.isPart2CueCard && part2Stage === 'prep'}
                    className={`inline-flex items-center gap-xs px-md py-xs rounded-md font-label text-label-md border transition-colors disabled:opacity-50 ${
                      isRecording
                        ? 'bg-error text-white border-error'
                        : 'bg-light-background dark:bg-dark-background border-light-outline dark:border-dark-outline hover:border-primary'
                    }`}
                  >
                    <MaterialIcon name={isRecording ? 'stop' : 'mic'} className="text-[18px]" />
                    <span>{isRecording ? 'Остановить запись' : 'Записать голос'}</span>
                  </button>
                </div>

                <textarea
                  id="speaking-answer"
                  rows={6}
                  value={currentTurn.answer}
                  disabled={currentTurn.isPart2CueCard && part2Stage === 'prep'}
                  onChange={(e) => {
                    const val = e.target.value;
                    setTurns((prev) =>
                      prev.map((t, idx) => (idx === stepIdx ? { ...t, answer: val } : t))
                    );
                  }}
                  placeholder={
                    currentTurn.isPart2CueCard && part2Stage === 'prep'
                      ? 'Use your 1-minute preparation time to make notes above before speaking...'
                      : 'Нажмите «Записать голос» или введите свой развернутый ответ на английском языке...'
                  }
                  className="w-full p-md rounded-md bg-light-background dark:bg-dark-background border border-light-outline dark:border-dark-outline font-body text-body-md focus:outline-none focus:ring-2 focus:ring-primary disabled:opacity-60"
                />
              </div>

              <footer className="pt-md border-t border-light-outline dark:border-dark-outline flex flex-wrap items-center justify-between gap-sm">
                <button
                  type="button"
                  disabled={loadingFollowup || !currentTurn.answer.trim() || Boolean(currentTurn.isPart2CueCard)}
                  onClick={handleGenerateFollowup}
                  className="inline-flex items-center gap-xs px-md py-sm rounded-md border border-light-outline dark:border-dark-outline text-label-md hover:border-primary disabled:opacity-50"
                >
                  <MaterialIcon name="forum" className="text-[18px] text-primary" />
                  <span>{loadingFollowup ? 'Экзаменатор думает...' : 'Follow-up вопрос от экзаменатора'}</span>
                </button>

                <div className="flex items-center gap-sm">
                  {stepIdx < turns.length - 1 ? (
                    <button
                      type="button"
                      onClick={handleNextQuestion}
                      className="inline-flex items-center gap-xs px-lg py-sm rounded-md bg-primary text-on-primary font-label text-label-lg hover:opacity-95"
                    >
                      <span>Следующий вопрос</span>
                      <MaterialIcon name="arrow_forward" className="text-[18px]" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={loadingEval}
                      onClick={handleEvaluate}
                      className="inline-flex items-center gap-xs px-lg py-sm rounded-md bg-primary text-on-primary font-label text-label-lg hover:opacity-95 disabled:opacity-60"
                    >
                      <span>{loadingEval ? 'Оценка...' : 'Завершить Speaking'}</span>
                      <MaterialIcon name="check_circle" className="text-[18px]" />
                    </button>
                  )}
                </div>
              </footer>
            </section>
          </>
        )}
      </main>

      {/* Exit Modal */}
      {confirmExit && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-md">
          <div className="max-w-md w-full bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline rounded-lg p-lg flex flex-col gap-md">
            <h2 className="font-title text-title-md">Выйти из Speaking Interview?</h2>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Текущее интервью будет прервано без оценки.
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
                onClick={() => {
                  recognitionRef.current?.stop();
                  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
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
    </div>
  );
};
