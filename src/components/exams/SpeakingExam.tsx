import React, { useEffect, useRef, useState } from 'react';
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
  const initialTurns: TurnEntry[] = [
    { part: 'Part 1', topic: SPEAKING_PROMPTS.part1[0].topic, question: SPEAKING_PROMPTS.part1[0].question, answer: '' },
    { part: 'Part 1', topic: SPEAKING_PROMPTS.part1[1].topic, question: SPEAKING_PROMPTS.part1[1].question, answer: '' },
    { part: 'Part 2 (Cue Card)', topic: SPEAKING_PROMPTS.part2.topic, question: SPEAKING_PROMPTS.part2.question, answer: '' },
    { part: 'Part 3', topic: SPEAKING_PROMPTS.part3[0].topic, question: SPEAKING_PROMPTS.part3[0].question, answer: '' },
    { part: 'Part 3', topic: SPEAKING_PROMPTS.part3[1].topic, question: SPEAKING_PROMPTS.part3[1].question, answer: '' },
  ];

  const [turns, setTurns] = useState<TurnEntry[]>(initialTurns);
  const [stepIdx, setStepIdx] = useState(0);
  const [isRecording, setIsRecording] = useState(false);
  const [prepSeconds, setPrepSeconds] = useState(60);
  const [prepRunning, setPrepRunning] = useState(false);
  const [loadingEval, setLoadingEval] = useState(false);
  const [loadingFollowup, setLoadingFollowup] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [evaluation, setEvaluation] = useState<SpeakingEvaluation | null>(null);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  useEffect(() => {
    if (!prepRunning) return;
    const id = window.setInterval(() => {
      setPrepSeconds((prev) => {
        if (prev <= 1) {
          setPrepRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [prepRunning]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    };
  }, []);

  const currentTurn = turns[stepIdx];

  const speakQuestion = (text: string) => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'en-GB';
      utter.rate = 0.96;
      window.speechSynthesis.speak(utter);
    }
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
        source: 'Diagnostic Mock • Speaking',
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
            <span className="font-title text-title-md">IELTS Speaking AI-Examiner</span>
            <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Parts 1–3 • Голосовой и текстовый режим
            </span>
          </div>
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
                <span className="font-label text-label-md text-success">Speaking AI-разбор</span>
                <h2 className="font-headline text-headline-lg tabular-nums">
                  Итоговый Speaking Band: {evaluation.overallBand.toFixed(1)}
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
                { label: 'Delivery / Structure', score: evaluation.pronunciationScore },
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
            {/* Progress Stepper */}
            <div className="flex items-center gap-xs overflow-x-auto pb-xs">
              {turns.map((t, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setStepIdx(idx)}
                  className={`px-md py-xs rounded-md font-label text-label-md whitespace-nowrap shrink-0 border transition-colors ${
                    stepIdx === idx
                      ? 'bg-primary text-on-primary border-primary'
                      : t.answer.trim()
                      ? 'bg-success-container text-on-success-container border-success/40'
                      : 'bg-light-surface dark:bg-dark-surface border-light-outline dark:border-dark-outline'
                  }`}
                >
                  {idx + 1}. {t.part}
                </button>
              ))}
            </div>

            {/* Active Examiner Card */}
            <section className="bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline rounded-lg p-lg flex flex-col gap-md">
              <div className="flex items-center justify-between gap-md">
                <span className="font-label text-label-md text-primary">
                  {currentTurn.part} • {currentTurn.topic}
                </span>
                <button
                  type="button"
                  onClick={() => speakQuestion(currentTurn.question)}
                  className="inline-flex items-center gap-xs px-md py-xs rounded-md border border-light-outline dark:border-dark-outline text-label-md hover:border-primary"
                >
                  <MaterialIcon name="volume_up" className="text-[18px] text-primary" />
                  <span>Озвучить вопрос</span>
                </button>
              </div>

              <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                {currentTurn.question}
              </h2>

              {currentTurn.part.startsWith('Part 2') && (
                <div className="p-md rounded-md bg-primary-container/50 dark:bg-primary-container/15 border border-primary/30 flex flex-col gap-sm">
                  <div className="flex items-center justify-between">
                    <span className="font-title text-title-sm">You should say:</span>
                    <button
                      type="button"
                      onClick={() => {
                        setPrepSeconds(60);
                        setPrepRunning((v) => !v);
                      }}
                      className="inline-flex items-center gap-xs px-sm py-xs rounded-md bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline font-mono text-mono-sm tabular-nums"
                    >
                      <MaterialIcon name="timer" className="text-[16px] text-primary" />
                      <span>{prepRunning ? `Подготовка: ${prepSeconds}с` : 'Запустить 1 мин подготовки'}</span>
                    </button>
                  </div>
                  <ul className="list-disc pl-lg flex flex-col gap-xs text-body-sm">
                    {SPEAKING_PROMPTS.part2.bullets.map((b, i) => (
                      <li key={i}>{b}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Answer Input + Mic */}
              <div className="flex flex-col gap-sm">
                <div className="flex items-center justify-between">
                  <label htmlFor="speaking-answer" className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Ваш ответ (диктовка голосом или ввод с клавиатуры)
                  </label>
                  <button
                    type="button"
                    onClick={toggleMic}
                    className={`inline-flex items-center gap-xs px-md py-xs rounded-md font-label text-label-md border transition-colors ${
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
                  onChange={(e) => {
                    const val = e.target.value;
                    setTurns((prev) =>
                      prev.map((t, idx) => (idx === stepIdx ? { ...t, answer: val } : t))
                    );
                  }}
                  placeholder="Нажмите «Записать голос» или введите свой развернутый ответ на английском языке..."
                  className="w-full p-md rounded-md bg-light-background dark:bg-dark-background border border-light-outline dark:border-dark-outline font-body text-body-md focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>

              <footer className="pt-md border-t border-light-outline dark:border-dark-outline flex flex-wrap items-center justify-between gap-sm">
                <button
                  type="button"
                  disabled={loadingFollowup || !currentTurn.answer.trim()}
                  onClick={handleGenerateFollowup}
                  className="inline-flex items-center gap-xs px-md py-sm rounded-md border border-light-outline dark:border-dark-outline text-label-md hover:border-primary disabled:opacity-50"
                >
                  <MaterialIcon name="forum" className="text-[18px] text-primary" />
                  <span>{loadingFollowup ? 'AI думает...' : 'Уточняющий вопрос от AI'}</span>
                </button>

                <div className="flex items-center gap-sm">
                  {stepIdx > 0 && (
                    <button
                      type="button"
                      onClick={() => setStepIdx(stepIdx - 1)}
                      className="px-md py-sm rounded-md border border-light-outline dark:border-dark-outline text-label-md"
                    >
                      Назад
                    </button>
                  )}
                  {stepIdx < turns.length - 1 ? (
                    <button
                      type="button"
                      onClick={() => setStepIdx(stepIdx + 1)}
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
    </div>
  );
};
