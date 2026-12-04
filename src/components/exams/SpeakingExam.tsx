import React, { useCallback, useEffect, useRef, useState } from 'react';
import { SPEAKING_PROMPTS } from '../../data/examContent';
import { MistakeItem, SectionResult, SpeakingEvaluation, TargetBand } from '../../types/ielts';
import { MaterialIcon } from '../MaterialIcon';
import {
  CdContrastTheme,
  CdExamTopBar,
  CdTextSize,
  formatExamClock,
  getContrastClasses,
  getTextSizeClass,
} from './CdIeltsChrome';

interface SpeakingExamProps {
  candidateName?: string;
  fullMockMode?: boolean;
  targetBand: TargetBand;
  onExit: () => void;
  onComplete: (result: SectionResult, newMistakes: MistakeItem[]) => void;
  onProceedNext?: () => void;
  nextSectionLabel?: string;
}

interface TurnEntry {
  part: string;
  topic: string;
  question: string;
  answer: string;
  isIdCheck?: boolean;
  isPart2CueCard?: boolean;
}

interface SpeechRecognitionResultItem {
  isFinal: boolean;
  0: { transcript: string };
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: { resultIndex: number; results: ArrayLike<SpeechRecognitionResultItem> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export const SpeakingExam: React.FC<SpeakingExamProps> = ({
  candidateName = 'Candidate',
  fullMockMode = false,
  targetBand,
  onExit,
  onComplete,
  onProceedNext,
  nextSectionLabel,
}) => {
  const buildInitialTurns = (): TurnEntry[] => [
    {
      part: 'ID Check',
      topic: 'Candidate Identification',
      question:
        'Good afternoon. My name is Dr. Taylor. Can you tell me your full name, please, and what I should call you?',
      answer: '',
      isIdCheck: true,
    },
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
  const [interimText, setInterimText] = useState('');
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [part2Stage, setPart2Stage] = useState<'intro' | 'prep' | 'speaking' | 'done'>('intro');
  const [prepSeconds, setPrepSeconds] = useState(60);
  const [speakSeconds, setSpeakSeconds] = useState(120);
  const [part2Notes, setPart2Notes] = useState('');
  const [loadingEval, setLoadingEval] = useState(false);
  const [loadingFollowup, setLoadingFollowup] = useState(false);
  const [confirmExit, setConfirmExit] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [audioTested, setAudioTested] = useState(false);
  const [evaluation, setEvaluation] = useState<SpeakingEvaluation | null>(null);
  const [textSize, setTextSize] = useState<CdTextSize>('standard');
  const [contrast, setContrast] = useState<CdContrastTheme>('standard');
  const [isHidden, setIsHidden] = useState(false);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const committedAnswerRef = useRef('');
  const stepIdxRef = useRef(stepIdx);
  stepIdxRef.current = stepIdx;

  const speakQuestion = useCallback((text: string, onEnd?: () => void) => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'en-GB';
      utter.rate = 0.95;
      const voices = window.speechSynthesis.getVoices();
      const gbVoice = voices.find((v) => v.lang.startsWith('en-GB'));
      if (gbVoice) utter.voice = gbVoice;
      if (onEnd) {
        utter.onend = onEnd;
        utter.onerror = onEnd;
      }
      window.speechSynthesis.speak(utter);
    } else if (onEnd) {
      globalThis.setTimeout(onEnd, 1200);
    }
  }, []);

  // Total interview timer (11-14 min official window)
  useEffect(() => {
    if (!started || evaluation) return;
    const id = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(id);
  }, [started, evaluation]);

  const currentTurn = turns[stepIdx];

  // Auto-speak question & sequence Part 2 prep timer ONLY after examiner finishes intro
  useEffect(() => {
    if (!started || evaluation || !currentTurn) return;
    setInterimText('');
    committedAnswerRef.current = currentTurn.answer || '';

    if (currentTurn.isPart2CueCard) {
      setPart2Stage('intro');
      setPrepSeconds(60);
      setSpeakSeconds(120);
      speakQuestion(
        'Now I am going to give you a topic and I would like you to talk about it for one to two minutes. Before you talk, you have one minute to think about what you are going to say. You can make some notes if you wish.',
        () => {
          setPart2Stage('prep');
        }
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
            speakQuestion(
              'All right? Remember you have one to two minutes for this, so do not worry if I stop you. I will tell you when the time is up. Can you start speaking now, please?'
            );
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

  const toggleMic = () => {
    if (isRecording) {
      recognitionRef.current?.stop();
      setIsRecording(false);
      setInterimText('');
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      setErrorMsg('Voice recognition is unavailable in this browser. Please type your spoken response below.');
      return;
    }

    const rec = new SpeechRec();
    rec.lang = 'en-GB';
    rec.interimResults = true;
    rec.continuous = true;

    const baseText = (turns[stepIdxRef.current]?.answer || '').trim();
    committedAnswerRef.current = baseText;

    rec.onresult = (event) => {
      let finals = '';
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const res = event.results[i];
        if (res.isFinal) finals += res[0].transcript + ' ';
        else interim += res[0].transcript;
      }
      if (finals.trim()) {
        committedAnswerRef.current = [committedAnswerRef.current, finals.trim()]
          .filter(Boolean)
          .join(' ');
        const targetIdx = stepIdxRef.current;
        const updated = committedAnswerRef.current;
        setTurns((prev) => prev.map((t, idx) => (idx === targetIdx ? { ...t, answer: updated } : t)));
      }
      setInterimText(interim);
    };

    rec.onerror = () => {
      setIsRecording(false);
      setInterimText('');
    };
    rec.onend = () => {
      setIsRecording(false);
      setInterimText('');
    };
    recognitionRef.current = rec;
    setErrorMsg(null);
    setIsRecording(true);
    rec.start();
  };

  const handleNextQuestion = () => {
    recognitionRef.current?.stop();
    setIsRecording(false);
    setInterimText('');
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
      if (!res.ok) throw new Error(data.error || 'Failed to generate examiner follow-up question.');
      if (data.question) {
        recognitionRef.current?.stop();
        setIsRecording(false);
        setInterimText('');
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
      setErrorMsg(err instanceof Error ? err.message : 'AI Examiner error');
    } finally {
      setLoadingFollowup(false);
    }
  };

  const handleEvaluate = async () => {
    recognitionRef.current?.stop();
    setIsRecording(false);
    setInterimText('');

    const gradedTurns = turns.filter((t) => !t.isIdCheck);
    const hasAnyAnswer = gradedTurns.some((t) => t.answer.trim().length > 0);
    if (!hasAnyAnswer) {
      setErrorMsg('Please answer at least one examiner question in Parts 1–3 before completing the interview.');
      return;
    }

    setLoadingEval(true);
    setErrorMsg(null);

    try {
      const res = await fetch('/api/evaluate-speaking', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          transcript: gradedTurns.map((t) => ({
            part: t.part,
            question: t.question,
            answer: t.answer,
          })),
          targetBand,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Speaking evaluation error');

      const evalData = data as SpeakingEvaluation;
      setEvaluation(evalData);

      const newMistakes: MistakeItem[] = (evalData.upgradedPhrases || []).map((up, idx) => ({
        id: `m-sp-${Date.now()}-${idx}`,
        section: 'speaking',
        category: 'AI Speaking Phrasing Upgrade',
        source: 'Official Mock • Speaking',
        question: 'Spoken naturalness & lexical upgrade',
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
      setErrorMsg(err instanceof Error ? err.message : 'Connection error with grading server.');
    } finally {
      setLoadingEval(false);
    }
  };

  const c = getContrastClasses(contrast);
  const textClass = getTextSizeClass(textSize);
  const part2SpokenSeconds = 120 - speakSeconds;

  /* ---------- Pre-Test Screen ---------- */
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
            IELTS Speaking • Official 3-Part Interview
          </span>
        </header>

        <main className="flex-1 flex items-center justify-center p-lg">
          <section className={`max-w-2xl w-full border rounded-lg p-xl flex flex-col gap-lg ${c.pane}`}>
            <div className="flex items-center justify-between gap-md flex-wrap pb-md border-b border-light-outline dark:border-dark-outline">
              <div className="flex items-center gap-md">
                <div className="w-12 h-12 rounded-md bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
                  <MaterialIcon name="mic" className="text-[26px]" />
                </div>
                <div>
                  <h1 className="font-headline text-headline-md">IELTS Speaking Interview</h1>
                  <p className={`font-body text-body-sm ${c.muted}`}>
                    Time: 11–14 minutes • 3 Parts • Face-to-Face Examiner Format
                  </p>
                </div>
              </div>
              <span className="font-mono text-mono-sm px-sm py-xs rounded-sm bg-primary/10 text-primary">
                Candidate: {candidateName}
              </span>
            </div>

            <div className={`p-md rounded-md border flex flex-col gap-sm ${c.subPane}`}>
              <p className="font-title text-title-sm">OFFICIAL INTERVIEW STRUCTURE</p>
              <ul className={`list-disc pl-lg flex flex-col gap-xs text-body-sm ${c.muted}`}>
                <li><strong>Greeting &amp; Part 1 (4–5 min):</strong> Identity check + 6 introductory questions across 2 everyday topics.</li>
                <li><strong>Part 2 (3–4 min):</strong> Cue Card with strict <strong>1-minute preparation</strong> (+ optional scratchpad notes) and <strong>1–2 minute long turn</strong>, followed by a rounding-off question.</li>
                <li><strong>Part 3 (4–5 min):</strong> 4 analytical discussion questions linked to Part 2 + examiner follow-ups.</li>
                <li>Just like a real IELTS Speaking test, progression is strictly sequential — you cannot return to previous questions.</li>
              </ul>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-md">
              <button
                type="button"
                onClick={() => {
                  setAudioTested(true);
                  speakQuestion('Audio check. Welcome to the IELTS Speaking interview.');
                }}
                className="inline-flex items-center gap-xs px-md py-sm rounded-sm border border-primary text-primary font-label text-label-md hover:bg-primary-container/30"
              >
                <MaterialIcon name="volume_up" className="text-[18px]" />
                <span>{audioTested ? 'Test Examiner Voice Again' : 'Test Examiner Voice'}</span>
              </button>

              <button
                type="button"
                onClick={() => setStarted(true)}
                className="inline-flex items-center gap-xs px-xl py-sm min-h-[44px] rounded-sm bg-primary text-on-primary font-label text-label-lg hover:opacity-95"
              >
                <MaterialIcon name="play_arrow" className="text-[20px]" />
                <span>Begin Interview</span>
              </button>
            </div>
          </section>
        </main>
      </div>
    );
  }

  return (
    <div className={`min-h-screen flex flex-col ${c.shell}`}>
      <CdExamTopBar
        candidateName={candidateName}
        sectionLabel="Speaking Interview"
        subLabel={`Step ${stepIdx + 1} of ${turns.length} • ${currentTurn?.part || 'Complete'}`}
        secondsLeft={elapsedSeconds}
        isCountUp
        maxSeconds={14 * 60}
        textSize={textSize}
        onTextSizeChange={setTextSize}
        contrast={contrast}
        onContrastChange={setContrast}
        isHidden={isHidden}
        onToggleHide={() => setIsHidden((v) => !v)}
        onExit={() => (evaluation ? onExit() : setConfirmExit(true))}
        onSubmit={handleEvaluate}
        submitLabel={loadingEval ? 'Grading...' : 'Finish & Grade'}
        submitDisabled={loadingEval}
        submitted={Boolean(evaluation)}
      />

      <main className="flex-1 max-w-4xl w-full mx-auto p-lg flex flex-col gap-lg">
        {errorMsg && (
          <div className="p-md rounded-sm bg-error-container text-on-error-container flex items-center gap-sm">
            <MaterialIcon name="error" className="text-[20px] shrink-0" />
            <span className="font-body text-body-sm">{errorMsg}</span>
          </div>
        )}

        {evaluation ? (
          <section className={`border-2 border-success rounded-lg p-lg flex flex-col gap-lg ${c.pane}`}>
            <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-md pb-md border-b ${c.border}`}>
              <div>
                <span className="font-label text-label-md text-success">Official Speaking Assessment</span>
                <h2 className="font-headline text-headline-lg tabular-nums">
                  Overall Speaking Band: {evaluation.overallBand.toFixed(1)}
                </h2>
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
                    <span>{nextSectionLabel || (fullMockMode ? 'View Official Test Report Form' : 'Next')}</span>
                    <MaterialIcon name="arrow_forward" className="text-[18px]" />
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-md">
              {[
                { label: 'Fluency & Coherence', score: evaluation.fluency },
                { label: 'Lexical Resource', score: evaluation.lexical },
                { label: 'Grammar Range & Accuracy', score: evaluation.grammar },
                { label: 'Pronunciation', score: evaluation.pronunciationScore },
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

            {(evaluation.strengths?.length > 0 || evaluation.improvements?.length > 0) && (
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
            )}

            {evaluation.upgradedPhrases.length > 0 && (
              <div className="flex flex-col gap-sm">
                <h3 className="font-title text-title-md">Band 7.5+ Spoken Upgrades (Saved to Mistakes Bank)</h3>
                {evaluation.upgradedPhrases.map((up, i) => (
                  <div key={i} className={`p-md rounded-sm border flex flex-col gap-xs text-body-sm ${c.subPane}`}>
                    <p className="text-error line-through">{up.original}</p>
                    <p className="text-success font-medium">{up.improved}</p>
                    <p className={c.muted}>{up.explanation}</p>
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
                  className={`px-md py-xs rounded-sm font-label text-label-sm whitespace-nowrap shrink-0 border ${
                    stepIdx === idx
                      ? 'bg-primary text-on-primary border-primary'
                      : idx < stepIdx
                      ? 'bg-success-container text-on-success-container border-success/40'
                      : `${c.pane} ${c.muted}`
                  }`}
                >
                  {idx + 1}. {t.part}
                </div>
              ))}
            </div>

            {/* Active Examiner Card */}
            <section className={`border rounded-lg p-lg flex flex-col gap-md ${c.pane}`}>
              <div className="flex items-center justify-between gap-md flex-wrap">
                <span className="font-label text-label-md text-primary">
                  {currentTurn.part} • {currentTurn.topic}
                </span>
                <button
                  type="button"
                  onClick={() => speakQuestion(currentTurn.question)}
                  className={`inline-flex items-center gap-xs px-md py-xs rounded-sm border text-label-md hover:border-primary ${c.border}`}
                >
                  <MaterialIcon name="volume_up" className="text-[18px] text-primary" />
                  <span>Repeat Question</span>
                </button>
              </div>

              <h2 className="font-headline text-headline-md">{currentTurn.question}</h2>

              {currentTurn.isPart2CueCard && (
                <div className="p-md rounded-sm bg-primary-container/40 dark:bg-primary-container/15 border border-primary/30 flex flex-col gap-md">
                  <div className="flex items-center justify-between flex-wrap gap-sm">
                    <span className="font-title text-title-sm">You should say:</span>
                    <div className="flex items-center gap-sm">
                      {part2Stage === 'intro' ? (
                        <span className="inline-flex items-center gap-xs px-sm py-xs rounded-sm bg-primary/15 text-primary font-mono text-mono-sm">
                          Examiner reading instructions...
                        </span>
                      ) : part2Stage === 'prep' ? (
                        <>
                          <span className="inline-flex items-center gap-xs px-sm py-xs rounded-sm bg-warning-container text-on-warning-container font-mono text-mono-sm tabular-nums">
                            <MaterialIcon name="timer" className="text-[16px]" />
                            <span>Prep Time: {prepSeconds}s</span>
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setPart2Stage('speaking');
                              speakQuestion('All right, please start speaking now.');
                            }}
                            className="px-sm py-xs rounded-sm bg-primary text-on-primary font-label text-label-sm"
                          >
                            Start Speaking Early
                          </button>
                        </>
                      ) : part2Stage === 'speaking' ? (
                        <span className="inline-flex items-center gap-xs px-sm py-xs rounded-sm bg-error text-white font-mono text-mono-sm tabular-nums">
                          <MaterialIcon name="mic" className="text-[16px]" />
                          <span>
                            Long Turn: {formatExamClock(speakSeconds)} left
                            {part2SpokenSeconds < 60 ? ` (Min 1:00: ${60 - part2SpokenSeconds}s)` : ' (Min 1m reached ✓)'}
                          </span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-xs px-sm py-xs rounded-sm bg-success-container text-on-success-container font-mono text-mono-sm">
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
                    <label htmlFor="part2-notes" className={`font-label text-label-sm ${c.muted}`}>
                      Candidate Notes (1-minute preparation scratchpad — not graded):
                    </label>
                    <textarea
                      id="part2-notes"
                      rows={2}
                      value={part2Notes}
                      onChange={(e) => setPart2Notes(e.target.value)}
                      placeholder="Jot down keywords and bullet points..."
                      className={`w-full p-sm rounded-sm border text-body-sm focus:outline-none focus:ring-2 focus:ring-primary ${c.pane}`}
                    />
                  </div>
                </div>
              )}

              {/* Answer Input + Live Voice Dictation */}
              <div className="flex flex-col gap-sm">
                <div className="flex items-center justify-between flex-wrap gap-sm">
                  <label htmlFor="speaking-answer" className={`font-label text-label-md ${c.muted}`}>
                    Your Spoken Response (Live Voice Recognition or Text Fallback)
                  </label>
                  <button
                    type="button"
                    onClick={toggleMic}
                    disabled={currentTurn.isPart2CueCard && (part2Stage === 'intro' || part2Stage === 'prep')}
                    className={`inline-flex items-center gap-xs px-md py-xs rounded-sm font-label text-label-md border transition-colors disabled:opacity-50 ${
                      isRecording
                        ? 'bg-error text-white border-error animate-pulse'
                        : `${c.subPane} hover:border-primary`
                    }`}
                  >
                    <MaterialIcon name={isRecording ? 'stop' : 'mic'} className="text-[18px]" />
                    <span>{isRecording ? 'Stop Microphone' : 'Record Voice'}</span>
                  </button>
                </div>

                {interimText && (
                  <p className="font-mono text-mono-sm text-primary italic px-sm py-xs rounded-sm bg-primary/10">
                    Hearing: “{interimText}”
                  </p>
                )}

                <textarea
                  id="speaking-answer"
                  rows={6}
                  value={currentTurn.answer}
                  disabled={currentTurn.isPart2CueCard && (part2Stage === 'intro' || part2Stage === 'prep')}
                  onChange={(e) => {
                    const val = e.target.value;
                    committedAnswerRef.current = val;
                    setTurns((prev) =>
                      prev.map((t, idx) => (idx === stepIdx ? { ...t, answer: val } : t))
                    );
                  }}
                  placeholder={
                    currentTurn.isPart2CueCard && (part2Stage === 'intro' || part2Stage === 'prep')
                      ? 'Use your 1-minute preparation time to make notes above before speaking...'
                      : 'Press "Record Voice" and speak in English, or type your response...'
                  }
                  className={`w-full p-md rounded-sm border font-body ${textClass} focus:outline-none focus:ring-2 focus:ring-primary disabled:opacity-60 ${c.subPane}`}
                />
              </div>

              <footer className={`pt-md border-t flex flex-wrap items-center justify-between gap-sm ${c.border}`}>
                <button
                  type="button"
                  disabled={
                    loadingFollowup ||
                    !currentTurn.answer.trim() ||
                    Boolean(currentTurn.isPart2CueCard) ||
                    Boolean(currentTurn.isIdCheck)
                  }
                  onClick={handleGenerateFollowup}
                  className={`inline-flex items-center gap-xs px-md py-sm rounded-sm border text-label-md hover:border-primary disabled:opacity-50 ${c.border}`}
                >
                  <MaterialIcon name="forum" className="text-[18px] text-primary" />
                  <span>{loadingFollowup ? 'Examiner thinking...' : 'Examiner Follow-Up Question'}</span>
                </button>

                <div className="flex items-center gap-sm">
                  {stepIdx < turns.length - 1 ? (
                    <button
                      type="button"
                      onClick={handleNextQuestion}
                      className="inline-flex items-center gap-xs px-lg py-sm rounded-sm bg-primary text-on-primary font-label text-label-lg hover:opacity-95"
                    >
                      <span>Next Question</span>
                      <MaterialIcon name="arrow_forward" className="text-[18px]" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={loadingEval}
                      onClick={handleEvaluate}
                      className="inline-flex items-center gap-xs px-lg py-sm rounded-sm bg-primary text-on-primary font-label text-label-lg hover:opacity-95 disabled:opacity-60"
                    >
                      <span>{loadingEval ? 'Grading Interview...' : 'Finish Speaking Interview'}</span>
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
          <div className="max-w-md w-full bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface border border-light-outline dark:border-dark-outline rounded-lg p-lg flex flex-col gap-md">
            <h2 className="font-title text-title-md">Exit Speaking Interview?</h2>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              The current interview will be terminated without evaluation.
            </p>
            <div className="flex justify-end gap-sm">
              <button
                type="button"
                onClick={() => setConfirmExit(false)}
                className="px-md py-sm rounded-sm border border-light-outline dark:border-dark-outline text-label-md"
              >
                Continue
              </button>
              <button
                type="button"
                onClick={() => {
                  recognitionRef.current?.stop();
                  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
                  onExit();
                }}
                className="px-md py-sm rounded-sm bg-error text-white text-label-md"
              >
                Exit
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
