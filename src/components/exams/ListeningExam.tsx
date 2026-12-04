import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  LISTENING_QUESTIONS,
  LISTENING_SEGMENTS,
  ListeningQuestion,
  listeningRawToBand,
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

interface ListeningExamProps {
  candidateName?: string;
  fullMockMode?: boolean;
  onExit: () => void;
  onComplete: (result: SectionResult, newMistakes: MistakeItem[]) => void;
  onProceedNext?: () => void;
  nextSectionLabel?: string;
}

type ExamPhase = 'instructions' | 'running' | 'review_window' | 'submitted';

function normalizeAnswer(val: string): string {
  return val
    .trim()
    .toLowerCase()
    .replace(/[£$.,!?]+$/g, '')
    .replace(/^£/g, '')
    .replace(/\s+/g, ' ');
}

function splitIntoSpeakableChunks(text: string): string[] {
  const sentences = text.match(/[^.!?]+[.!?]*/g) || [text];
  const chunks: string[] = [];
  let buf = '';
  for (const s of sentences) {
    const trimmed = s.trim();
    if (!trimmed) continue;
    if ((buf + ' ' + trimmed).length > 180 && buf) {
      chunks.push(buf.trim());
      buf = trimmed;
    } else {
      buf = buf ? `${buf} ${trimmed}` : trimmed;
    }
  }
  if (buf.trim()) chunks.push(buf.trim());
  return chunks.length > 0 ? chunks : [text];
}

export const ListeningExam: React.FC<ListeningExamProps> = ({
  candidateName = 'Candidate',
  fullMockMode = false,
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
  const [prepLabel, setPrepLabel] = useState<string>('');
  const [volume, setVolume] = useState<number>(0.9);
  const [soundTested, setSoundTested] = useState(false);
  const [showTranscript, setShowTranscript] = useState(false);
  const [confirmExit, setConfirmExit] = useState(false);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [earnedBand, setEarnedBand] = useState<number>(6.0);
  const [correctCount, setCorrectCount] = useState<number>(0);
  const [textSize, setTextSize] = useState<CdTextSize>('standard');
  const [contrast, setContrast] = useState<CdContrastTheme>('standard');
  const [isHidden, setIsHidden] = useState(false);

  const ann = useTextAnnotations();
  const answersRef = useRef(answers);
  answersRef.current = answers;
  const volumeRef = useRef(volume);
  volumeRef.current = volume;
  const cancelledRef = useRef(false);
  const submittedRef = useRef(false);
  const prepTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const fallbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const questionRefs = useRef<Record<number, HTMLElement | null>>({});

  const stopAllAudio = useCallback(() => {
    cancelledRef.current = true;
    if (prepTimerRef.current) clearInterval(prepTimerRef.current);
    if (fallbackTimerRef.current) clearTimeout(fallbackTimerRef.current);
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }, []);

  useEffect(() => {
    return () => {
      stopAllAudio();
    };
  }, [stopAllAudio]);

  const isQuestionCorrect = (q: ListeningQuestion, rawVal: string): boolean => {
    const trimmed = rawVal.trim();
    if (!trimmed) return false;
    if (q.type === 'gap_fill') {
      const normalized = normalizeAnswer(trimmed);
      const validList = (q.acceptableAnswers ?? [q.correctAnswer]).map((a) => normalizeAnswer(a));
      return validList.includes(normalized);
    }
    return trimmed === q.correctAnswer;
  };

  const finalizeSubmit = useCallback(() => {
    if (submittedRef.current) return;
    submittedRef.current = true;
    stopAllAudio();

    const currentAnswers = answersRef.current;
    let correct = 0;
    const newMistakes: MistakeItem[] = [];

    LISTENING_QUESTIONS.forEach((q) => {
      const userRaw = (currentAnswers[q.id] || '').trim();
      const ok = isQuestionCorrect(q, userRaw);
      if (ok) {
        correct += 1;
      } else {
        newMistakes.push({
          id: `m-${Date.now()}-${q.id}`,
          section: 'listening',
          category: `${q.partTitle} (Q${q.number})`,
          source: 'Official Mock • Listening',
          question: q.prompt,
          userAnswer: userRaw || 'No answer',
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
    setIsHidden(false);
    if (!fullMockMode) {
      setShowTranscript(true);
    }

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
  }, [fullMockMode, onComplete, stopAllAudio]);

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

  const speakUtterance = useCallback(
    (text: string, role: string, onDone: () => void) => {
      if (cancelledRef.current) return;
      const chunks = splitIntoSpeakableChunks(text);
      let idx = 0;

      const voices =
        'speechSynthesis' in window ? window.speechSynthesis.getVoices() : [];
      const gbVoices = voices.filter((v) => v.lang.startsWith('en-GB'));
      const enVoices = voices.filter((v) => v.lang.startsWith('en'));
      const pool = gbVoices.length >= 2 ? gbVoices : enVoices;

      const assignVoice = (utter: SpeechSynthesisUtterance) => {
        utter.lang = 'en-GB';
        utter.volume = volumeRef.current;
        if (pool.length > 0) {
          const femaleVoice = pool.find((v) => /female|libby|sonia|kate|hazel|serena|samantha/i.test(v.name));
          const maleVoice = pool.find((v) => /male|ryan|george|daniel|oliver|arthur|alex/i.test(v.name));
          if (role === 'female1' || role === 'female2') {
            if (femaleVoice) utter.voice = femaleVoice;
          } else if (role === 'male1' || role === 'male2') {
            if (maleVoice) utter.voice = maleVoice;
          } else if (pool[0]) {
            utter.voice = pool[0];
          }
        }
        if (role === 'narrator') {
          utter.rate = 0.94;
          utter.pitch = 1.0;
        } else if (role === 'female1') {
          utter.rate = 0.98;
          utter.pitch = 1.12;
        } else if (role === 'female2') {
          utter.rate = 0.96;
          utter.pitch = 1.05;
        } else if (role === 'male1') {
          utter.rate = 0.98;
          utter.pitch = 0.9;
        } else {
          utter.rate = 0.94;
          utter.pitch = 0.84;
        }
      };

      const nextChunk = () => {
        if (cancelledRef.current) return;
        if (idx >= chunks.length) {
          onDone();
          return;
        }
        const chunkText = chunks[idx];
        idx += 1;
        if ('speechSynthesis' in window) {
          const utter = new SpeechSynthesisUtterance(chunkText);
          assignVoice(utter);
          utter.onend = nextChunk;
          utter.onerror = nextChunk;
          window.speechSynthesis.speak(utter);
        } else {
          const words = chunkText.split(/\s+/).length;
          fallbackTimerRef.current = globalThis.setTimeout(nextChunk, Math.max(1800, words * 330));
        }
      };

      nextChunk();
    },
    []
  );

  const handleSoundCheck = () => {
    setSoundTested(true);
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(
        'Audio check. You are listening to the IELTS Academic Listening test. If you can hear this clearly, press Start Test.'
      );
      utter.lang = 'en-GB';
      utter.volume = volumeRef.current;
      utter.rate = 0.96;
      window.speechSynthesis.speak(utter);
    }
  };

  const runCountdown = (seconds: number, label: string, onFinish: () => void) => {
    if (cancelledRef.current) return;
    let remaining = seconds;
    setPrepLabel(label);
    setPrepCountdown(remaining);
    if (prepTimerRef.current) clearInterval(prepTimerRef.current);
    prepTimerRef.current = globalThis.setInterval(() => {
      if (cancelledRef.current) {
        if (prepTimerRef.current) clearInterval(prepTimerRef.current);
        return;
      }
      remaining -= 1;
      setPrepCountdown(remaining);
      if (remaining <= 0) {
        if (prepTimerRef.current) clearInterval(prepTimerRef.current);
        setPrepLabel('');
        onFinish();
      }
    }, 1000);
  };

  const startContinuousExamAudio = () => {
    cancelledRef.current = false;
    setPhase('running');
    setAudioProgress(0);

    const totalLines = LISTENING_SEGMENTS.reduce((sum, seg) => sum + seg.lines.length, 0);
    let completedLines = 0;
    let segIdx = 0;

    const runSegment = () => {
      if (cancelledRef.current) return;
      if (segIdx >= LISTENING_SEGMENTS.length) {
        setAudioProgress(100);
        setCurrentSpeaker('2-Minute Final Check');
        speakUtterance(
          'That is the end of the Listening test. You now have two minutes to check your answers.',
          'narrator',
          () => {
            if (cancelledRef.current) return;
            setPhase('review_window');
            setSecondsLeft((prev) => Math.min(prev, 120));
          }
        );
        return;
      }

      const seg = LISTENING_SEGMENTS[segIdx];
      setActivePart(seg.part);
      setActiveQuestionNum((seg.part - 1) * 10 + 1);
      let lineIdx = 0;

      const speakLine = () => {
        if (cancelledRef.current) return;
        if (lineIdx >= seg.lines.length) {
          const checkSecs = seg.postCheckSeconds ?? 15;
          setCurrentSpeaker(`Part ${seg.part} • Check Answers`);
          speakUtterance(
            `That is the end of Part ${seg.part}. You now have ${checkSecs} seconds to check your answers to Part ${seg.part}.`,
            'narrator',
            () => {
              runCountdown(checkSecs, `Checking Part ${seg.part} answers`, () => {
                segIdx += 1;
                runSegment();
              });
            }
          );
          return;
        }

        const currentLineIdx = lineIdx;
        const line = seg.lines[currentLineIdx];
        setCurrentSpeaker(`Part ${seg.part} • ${line.speaker}`);

        const afterNarratorIntro = currentLineIdx === 0 && line.role === 'narrator';
        const hasSubBreak =
          seg.subBreakAfterLine !== undefined &&
          currentLineIdx === seg.subBreakAfterLine &&
          seg.subBreakText;

        speakUtterance(line.text, line.role, () => {
          if (cancelledRef.current) return;
          completedLines += 1;
          setAudioProgress(Math.round((completedLines / totalLines) * 100));
          lineIdx += 1;

          if (afterNarratorIntro) {
            runCountdown(
              seg.prepSeconds,
              `Reading Time: Look at ${seg.questionRange}`,
              speakLine
            );
          } else if (hasSubBreak) {
            setCurrentSpeaker(`Part ${seg.part} • Narrator`);
            speakUtterance(seg.subBreakText!, 'narrator', () => {
              runCountdown(
                seg.subBreakSeconds ?? 15,
                `Reading Time: Look at next questions`,
                speakLine
              );
            });
          } else {
            speakLine();
          }
        });
      };

      speakLine();
    };

    runSegment();
  };

  const jumpToQuestion = (qNum: number, partId?: string) => {
    const targetPart = partId
      ? (Number(partId.replace('part-', '')) as 1 | 2 | 3 | 4)
      : ((Math.floor((qNum - 1) / 10) + 1) as 1 | 2 | 3 | 4);
    setActivePart(targetPart);
    setActiveQuestionNum(qNum);
    globalThis.setTimeout(() => {
      questionRefs.current[qNum]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 50);
  };

  const currentSegment = LISTENING_SEGMENTS.find((s) => s.part === activePart)!;
  const partQuestions = LISTENING_QUESTIONS.filter((q) => q.part === activePart);
  const answeredCount = Object.values(answers).filter((v) => v.trim().length > 0).length;

  const groupedPartQuestions = useMemo(() => {
    return partQuestions.reduce<
      Array<{ groupTitle: string; groupInstruction: string; items: ListeningQuestion[] }>
    >((acc, q) => {
      const existing = acc.find((g) => g.groupTitle === q.groupTitle);
      if (existing) existing.items.push(q);
      else acc.push({ groupTitle: q.groupTitle, groupInstruction: q.groupInstruction, items: [q] });
      return acc;
    }, []);
  }, [partQuestions]);

  const navGroups: CdNavGroup[] = useMemo(
    () =>
      LISTENING_SEGMENTS.map((seg) => ({
        id: `part-${seg.part}`,
        label: `Part ${seg.part}`,
        active: activePart === seg.part,
        onSelectGroup: () => {
          setActivePart(seg.part);
          setActiveQuestionNum((seg.part - 1) * 10 + 1);
        },
        questions: LISTENING_QUESTIONS.filter((q) => q.part === seg.part).map((q) => ({
          id: q.id,
          number: q.number,
          answered: Boolean((answers[q.id] || '').trim()),
          flagged: Boolean(flagged[q.id]),
        })),
      })),
    [activePart, answers, flagged]
  );

  const activeQuestionObj = LISTENING_QUESTIONS.find((q) => q.number === activeQuestionNum);
  const c = getContrastClasses(contrast);
  const textClass = getTextSizeClass(textSize);

  const renderInlineBadge = (q: ListeningQuestion) => {
    const userVal = answers[q.id] || '';
    const isCorrect = isQuestionCorrect(q, userVal);
    if (phase !== 'submitted') return null;
    return (
      <span
        className={`ml-sm px-xs py-0.5 rounded-full font-label text-label-sm ${
          isCorrect ? 'bg-success-container text-on-success-container' : 'bg-error-container text-on-error-container'
        }`}
      >
        {isCorrect ? 'Correct' : `Key: ${q.correctAnswer}`}
      </span>
    );
  };

  /* ---------- Pre-Test Candidate Details & Audio Check (CD-IELTS Authentic) ---------- */
  if (phase === 'instructions') {
    return (
      <div className={`min-h-screen flex flex-col ${c.shell}`}>
        <header className={`border-b px-lg py-md flex items-center justify-between ${c.bar}`}>
          <button
            type="button"
            onClick={() => {
              stopAllAudio();
              onExit();
            }}
            className={`inline-flex items-center gap-xs px-md py-xs rounded-sm border text-label-md hover:border-primary ${c.border}`}
          >
            <MaterialIcon name="arrow_back" className="text-[18px]" />
            <span>Exit</span>
          </button>
          <span className={`font-mono text-mono-sm ${c.muted}`}>
            IELTS Academic • Computer-Delivered Listening
          </span>
        </header>

        <main className="flex-1 flex items-center justify-center p-lg">
          <section className={`max-w-2xl w-full border rounded-lg p-xl flex flex-col gap-lg ${c.pane}`}>
            <div className="flex items-center justify-between gap-md flex-wrap pb-md border-b border-light-outline dark:border-dark-outline">
              <div className="flex items-center gap-md">
                <div className="w-12 h-12 rounded-md bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
                  <MaterialIcon name="headphones" className="text-[26px]" />
                </div>
                <div>
                  <h1 className="font-headline text-headline-md">IELTS Academic Listening</h1>
                  <p className={`font-body text-body-sm ${c.muted}`}>
                    Time: Approximately 30 minutes + 2 minutes to check answers • 40 Questions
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
                <li>Answer <strong>all</strong> the questions.</li>
                <li>You can change your answers at any time during the test.</li>
                <li>You will hear four recordings (Parts 1–4) <strong>once only</strong>. Pausing or rewinding is disabled.</li>
                <li>Follow word limits strictly (e.g., <em>ONE WORD AND/OR A NUMBER</em>). Spelling counts.</li>
                <li>At the end of Part 4, you will have <strong>2 minutes</strong> to check your answers before automatic submission.</li>
              </ul>
            </div>

            {/* Official CD-IELTS Sound Check */}
            <div className={`p-md rounded-md border flex flex-col sm:flex-row sm:items-center justify-between gap-md ${c.border}`}>
              <div className="flex items-center gap-md flex-wrap">
                <button
                  type="button"
                  onClick={handleSoundCheck}
                  className="inline-flex items-center gap-xs px-md py-sm rounded-sm border border-primary text-primary font-label text-label-md hover:bg-primary-container/30"
                >
                  <MaterialIcon name="volume_up" className="text-[18px]" />
                  <span>{soundTested ? 'Test Sound Again' : 'Test Sound'}</span>
                </button>
                <div className="flex items-center gap-sm">
                  <MaterialIcon name="volume_down" className={`text-[18px] ${c.muted}`} />
                  <input
                    type="range"
                    min="0.1"
                    max="1"
                    step="0.05"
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
                className="inline-flex items-center justify-center gap-xs px-xl py-sm min-h-[44px] rounded-sm bg-primary text-on-primary font-label text-label-lg hover:opacity-95"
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

  /* ---------- Full Mock Mode Transition Screen After Listening Submission ---------- */
  if (phase === 'submitted' && fullMockMode) {
    return (
      <div className={`h-screen flex flex-col ${c.shell}`}>
        <CdExamTopBar
          candidateName={candidateName}
          sectionLabel="Listening Test Completed"
          subLabel="Part 1 of 4 Complete"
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
                End of Listening Test
              </span>
              <h1 className="font-headline text-headline-md">
                Your Listening responses have been recorded ({answeredCount}/40 answered)
              </h1>
              <p className={`font-body text-body-md ${c.muted}`}>
                Just like the official IELTS examination, section scores will be revealed on your final Official Test Report Form after completing Reading, Writing, and Speaking.
              </p>
            </div>
            <div className="flex items-center gap-md pt-sm">
              <button
                type="button"
                onClick={onExit}
                className={`px-md py-sm min-h-[44px] rounded-sm border font-label text-label-md ${c.border}`}
              >
                Save & Exit
              </button>
              {onProceedNext && (
                <button
                  type="button"
                  onClick={onProceedNext}
                  className="inline-flex items-center gap-xs px-xl py-sm min-h-[44px] rounded-sm bg-primary text-on-primary font-label text-label-lg"
                >
                  <span>{nextSectionLabel || 'Continue to Academic Reading (60 min)'}</span>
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
        sectionLabel="Listening"
        subLabel={`${currentSegment.title} • ${answeredCount}/40 answered`}
        secondsLeft={secondsLeft}
        timerWarningAt={120}
        volume={volume}
        onVolumeChange={setVolume}
        textSize={textSize}
        onTextSizeChange={setTextSize}
        contrast={contrast}
        onContrastChange={setContrast}
        isHidden={isHidden}
        onToggleHide={() => setIsHidden((v) => !v)}
        onExit={() => (phase === 'submitted' ? onExit() : setConfirmExit(true))}
        onSubmit={() => setConfirmSubmit(true)}
        submitLabel="Finish Section"
        submitted={phase === 'submitted'}
      />

      {/* Scrollable Main Content */}
      <main className="flex-1 overflow-y-auto px-md sm:px-lg py-md">
        <div className="max-w-5xl mx-auto flex flex-col gap-md pb-md">
          {/* Live Single-Play Audio Status Banner */}
          <section className={`border rounded-md p-md flex flex-col gap-sm ${c.pane}`}>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-sm">
              <div className="flex items-center gap-sm">
                <span
                  className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                    phase === 'running'
                      ? prepCountdown > 0
                        ? 'bg-warning animate-pulse'
                        : 'bg-error animate-pulse'
                      : phase === 'review_window'
                      ? 'bg-warning'
                      : 'bg-success'
                  }`}
                />
                <span className="font-title text-title-sm">
                  {phase === 'running'
                    ? prepCountdown > 0
                      ? `${prepLabel} (${prepCountdown}s)`
                      : `Playing (Single-Play): ${currentSpeaker}`
                    : phase === 'review_window'
                    ? 'Audio Finished — 2-Minute Answer Check Window'
                    : 'Listening Test Completed'}
                </span>
              </div>
              <div className="flex items-center gap-sm">
                {ann.totalCount > 0 && (
                  <button
                    type="button"
                    onClick={ann.clearAllAnnotations}
                    className={`text-label-sm px-sm py-0.5 rounded-sm border hover:text-error ${c.border}`}
                  >
                    Clear Highlights ({ann.totalCount})
                  </button>
                )}
                <span className={`font-mono text-mono-sm tabular-nums ${c.muted}`}>
                  {audioProgress}% audio
                </span>
              </div>
            </div>

            <div className={`w-full h-1.5 rounded-full overflow-hidden border ${c.subPane}`}>
              <div
                className="h-full bg-primary transition-all duration-surface-enter"
                style={{ width: `${audioProgress}%` }}
              />
            </div>

            {/* Part Switcher */}
            <div className="flex items-center justify-between flex-wrap gap-sm pt-xs">
              <div className="flex items-center gap-xs flex-wrap">
                {LISTENING_SEGMENTS.map((seg) => (
                  <button
                    key={seg.part}
                    type="button"
                    onClick={() => setActivePart(seg.part)}
                    className={`px-md py-xs rounded-sm font-label text-label-md border transition-colors ${
                      activePart === seg.part
                        ? 'bg-primary text-on-primary border-primary'
                        : `${c.subPane} hover:border-primary`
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
                  {showTranscript ? 'Hide Audio Transcript' : 'Show Audio Transcript'}
                </button>
              )}
            </div>

            {phase === 'submitted' && showTranscript && (
              <div className={`mt-xs p-md rounded-sm border flex flex-col gap-xs max-h-64 overflow-y-auto ${c.subPane}`}>
                {currentSegment.lines.map((line, i) => (
                  <p key={i} className={`font-exam ${textClass}`}>
                    <span className="font-semibold text-primary mr-xs">{line.speaker}:</span>
                    {line.text}
                  </p>
                ))}
              </div>
            )}
          </section>

          {/* Standalone Results Banner */}
          {phase === 'submitted' && !fullMockMode && (
            <section className={`border-2 border-success rounded-md p-lg flex flex-col sm:flex-row sm:items-center justify-between gap-md ${c.pane}`}>
              <div className="flex flex-col gap-xs">
                <span className="font-label text-label-md text-success">Official Listening Band Score</span>
                <h2 className="font-headline text-headline-md tabular-nums">
                  Band {earnedBand.toFixed(1)} • {correctCount} / {LISTENING_QUESTIONS.length} correct
                </h2>
                <p className={`font-body text-body-sm ${c.muted}`}>
                  Mistakes have been saved to your Mistakes Bank. Switch Parts 1–4 to inspect transcripts and answer explanations.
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
            </section>
          )}

          {/* Question Groups */}
          {groupedPartQuestions.map((group) => {
            const isFormTable = activePart === 1 && group.items[0]?.type === 'gap_fill';
            const isMapGroup = activePart === 2 && group.items[0]?.type === 'matching';
            const isLectureNotes = activePart === 4 && group.items[0]?.type === 'gap_fill';

            return (
              <section key={group.groupTitle} className={`border rounded-md p-lg flex flex-col gap-md ${c.pane}`}>
                <div className={`pb-sm border-b flex flex-col gap-xs ${c.border}`}>
                  <h2 className="font-title text-title-md text-primary">{group.groupTitle}</h2>
                  <p className="font-body text-body-sm font-semibold">
                    <AnnotatableBlock
                      blockId={`l-inst-${group.groupTitle}`}
                      text={group.groupInstruction}
                      annotations={ann.annotations[`l-inst-${group.groupTitle}`] || []}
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

                {/* Part 1 Official Form Completion Table */}
                {isFormTable ? (
                  <div className={`border rounded-sm overflow-hidden ${c.border}`}>
                    <div className={`px-md py-sm border-b font-title text-title-sm tracking-wide uppercase ${c.subPane} ${c.border}`}>
                      Riverside Sports &amp; Aquatic Centre — Membership Registration Form
                    </div>
                    <div className="divide-y divide-light-outline dark:divide-dark-outline">
                      {group.items.map((q) => {
                        const userVal = answers[q.id] || '';
                        const isFlagged = Boolean(flagged[q.id]);
                        const parts = q.prompt.split('________');
                        const [labelPart, valuePart] = parts[0].split(':');
                        return (
                          <div
                            key={q.id}
                            ref={(el) => {
                              questionRefs.current[q.number] = el;
                            }}
                            onClick={() => setActiveQuestionNum(q.number)}
                            className={`p-md flex flex-col gap-xs ${
                              activeQuestionNum === q.number ? 'bg-primary/5' : ''
                            }`}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-sm">
                              <div className={`flex flex-wrap items-center gap-xs ${textClass}`}>
                                <span className="font-semibold min-w-[190px]">{labelPart}:</span>
                                <span>{valuePart}</span>
                                <span className="inline-flex items-center gap-1">
                                  <span className="font-mono text-xs font-bold px-1.5 py-0.5 rounded-sm bg-primary/15 text-primary">
                                    {q.number}
                                  </span>
                                  <input
                                    type="text"
                                    disabled={phase === 'submitted'}
                                    spellCheck={false}
                                    autoCorrect="off"
                                    autoCapitalize="off"
                                    autoComplete="off"
                                    value={userVal}
                                    onFocus={() => setActiveQuestionNum(q.number)}
                                    onChange={(e) =>
                                      setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                                    }
                                    placeholder={`Answer ${q.number}`}
                                    className={`w-44 px-sm py-1 rounded-sm border font-mono text-body-sm focus:outline-none focus:ring-2 focus:ring-primary ${c.subPane}`}
                                  />
                                </span>
                                {parts[1] && <span>{parts[1]}</span>}
                                {renderInlineBadge(q)}
                              </div>

                              {phase !== 'submitted' && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setFlagged((prev) => ({ ...prev, [q.id]: !prev[q.id] }));
                                  }}
                                  className={`p-1 rounded-sm border ${
                                    isFlagged
                                      ? 'bg-warning-container text-on-warning-container border-warning'
                                      : `${c.border} ${c.muted}`
                                  }`}
                                  title="Mark for review"
                                >
                                  <MaterialIcon name="flag" className="text-[15px]" />
                                </button>
                              )}
                            </div>
                            {phase === 'submitted' && (
                              <p className={`text-body-sm ${c.muted}`}>{q.explanation}</p>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : isMapGroup ? (
                  /* Part 2 Authentic Park Map + Letter Questions Q16-20 */
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-lg items-start">
                    {/* SVG Map of Westfield Heritage Museum & Sculpture Park */}
                    <div className={`border rounded-sm p-md flex flex-col gap-sm ${c.subPane}`}>
                      <span className="font-title text-title-sm text-center">
                        Westfield Heritage Museum &amp; Sculpture Park
                      </span>
                      <svg
                        viewBox="0 0 460 320"
                        className="w-full h-auto rounded-sm bg-[#F8FAFC] dark:bg-[#10141B] border border-light-outline dark:border-dark-outline"
                        role="img"
                        aria-label="Westfield Heritage Museum and Sculpture Park Map"
                      >
                        {/* Park outer boundary */}
                        <rect x="16" y="16" width="428" height="288" rx="8" fill="none" stroke="#64748B" strokeWidth="2" />
                        {/* Compass Rose */}
                        <g transform="translate(412, 46)">
                          <circle cx="0" cy="0" r="16" fill="none" stroke="#64748B" strokeWidth="1" />
                          <path d="M0,-12 L3,-3 L12,0 L3,3 L0,12 L-3,3 L-12,0 L-3,-3 Z" fill="#4F46E5" opacity="0.8" />
                          <text x="0" y="-18" textAnchor="middle" fontSize="9" fontWeight="bold" fill="currentColor">N</text>
                        </g>

                        {/* River Valley along South */}
                        <path d="M16,280 Q130,266 230,282 T444,274 L444,304 L16,304 Z" fill="#38BDF8" opacity="0.22" />
                        <text x="230" y="296" textAnchor="middle" fontSize="10" fill="#0284C7" fontStyle="italic">
                          River Valley (Southern Boundary Wall)
                        </text>

                        {/* Duck Pond in Northeast */}
                        <ellipse cx="365" cy="72" rx="44" ry="24" fill="#38BDF8" opacity="0.3" stroke="#0284C7" strokeWidth="1" />
                        <text x="365" y="75" textAnchor="middle" fontSize="9.5" fill="#0369A1" fontWeight="600">
                          Duck Pond
                        </text>

                        {/* Paths */}
                        <path d="M230,260 L230,90" stroke="#94A3B8" strokeWidth="4" strokeDasharray="5,4" fill="none" />
                        <path d="M100,175 L390,175" stroke="#94A3B8" strokeWidth="3" strokeDasharray="4,4" fill="none" />

                        {/* Main Gate (South/Bottom Entrance) */}
                        <rect x="200" y="256" width="60" height="16" rx="2" fill="#E2E8F0" stroke="#475569" />
                        <text x="230" y="267" textAnchor="middle" fontSize="9" fill="#0F172A" fontWeight="700">
                          MAIN GATE
                        </text>

                        {/* Central Sundial */}
                        <circle cx="230" cy="175" r="16" fill="#FEF3C7" stroke="#D97706" strokeWidth="1.5" />
                        <text x="230" y="178" textAnchor="middle" fontSize="8" fill="#78350F" fontWeight="700">
                          Sundial
                        </text>

                        {/* North Conservatory */}
                        <rect x="70" y="78" width="90" height="36" rx="4" fill="#D1FAE5" stroke="#059669" />
                        <text x="115" y="99" textAnchor="middle" fontSize="9.5" fill="#065F46" fontWeight="600">
                          Conservatory
                        </text>

                        {/* Glass Pavilion */}
                        <rect x="44" y="140" width="70" height="32" rx="4" fill="#E0E7FF" stroke="#4F46E5" />
                        <text x="79" y="159" textAnchor="middle" fontSize="9" fill="#312E81" fontWeight="600">
                          Glass Pavilion
                        </text>

                        {/* Map Letter Pins A–H */}
                        {[
                          { letter: 'A', x: 392, y: 42 }, // NE corner beside Duck Pond -> Orchard Shelter (Q18)
                          { letter: 'B', x: 158, y: 236 }, // Just inside Main Gate on the left -> Courtyard Shop (Q16)
                          { letter: 'C', x: 360, y: 175 }, // Eastern gravel path distractor
                          { letter: 'D', x: 115, y: 44 }, // Tucked behind Conservatory -> Workshop Studio (Q20)
                          { letter: 'E', x: 64, y: 205 }, // West lawn distractor
                          { letter: 'F', x: 230, y: 86 }, // Tall brick building straight past Sundial -> Old Watermill (Q17)
                          { letter: 'G', x: 298, y: 236 }, // Inside gate right distractor
                          { letter: 'H', x: 340, y: 256 }, // Along southern boundary wall -> Viewing Terrace (Q19)
                        ].map((pin) => (
                          <g key={pin.letter} transform={`translate(${pin.x}, ${pin.y})`}>
                            <circle cx="0" cy="0" r="13" fill="#4F46E5" stroke="#FFFFFF" strokeWidth="2" />
                            <text x="0" y="4" textAnchor="middle" fontSize="11" fontWeight="700" fill="#FFFFFF">
                              {pin.letter}
                            </text>
                          </g>
                        ))}
                      </svg>
                    </div>

                    {/* Q16–20 Letter Pickers */}
                    <div className="flex flex-col gap-sm">
                      {group.items.map((q) => {
                        const userVal = answers[q.id] || '';
                        const isFlagged = Boolean(flagged[q.id]);
                        return (
                          <div
                            key={q.id}
                            ref={(el) => {
                              questionRefs.current[q.number] = el;
                            }}
                            onClick={() => setActiveQuestionNum(q.number)}
                            className={`p-md rounded-sm border flex flex-col gap-sm ${c.subPane} ${
                              activeQuestionNum === q.number ? 'ring-1 ring-primary' : ''
                            }`}
                          >
                            <div className="flex items-center justify-between gap-sm">
                              <span className={`font-title text-title-sm`}>
                                {q.prompt}
                                {renderInlineBadge(q)}
                              </span>
                              {phase !== 'submitted' && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setFlagged((prev) => ({ ...prev, [q.id]: !prev[q.id] }));
                                  }}
                                  className={`p-1 rounded-sm border ${
                                    isFlagged
                                      ? 'bg-warning-container text-on-warning-container border-warning'
                                      : `${c.border} ${c.muted}`
                                  }`}
                                >
                                  <MaterialIcon name="flag" className="text-[15px]" />
                                </button>
                              )}
                            </div>
                            <div className="grid grid-cols-8 gap-1">
                              {q.options?.map((opt) => {
                                const selected = userVal === opt;
                                return (
                                  <button
                                    key={opt}
                                    type="button"
                                    disabled={phase === 'submitted'}
                                    onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: opt }))}
                                    className={`py-1.5 rounded-sm border font-mono text-mono-sm font-semibold transition-colors ${
                                      selected
                                        ? 'bg-primary text-on-primary border-primary'
                                        : `${c.pane} hover:border-primary`
                                    }`}
                                  >
                                    {opt}
                                  </button>
                                );
                              })}
                            </div>
                            {phase === 'submitted' && (
                              <p className={`text-body-sm ${c.muted}`}>{q.explanation}</p>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : isLectureNotes ? (
                  /* Part 4 Authentic Structured Lecture Notes Sheet */
                  <div className={`border rounded-sm p-lg flex flex-col gap-md ${c.subPane}`}>
                    <h3 className="font-headline text-headline-sm text-center border-b pb-sm border-light-outline dark:border-dark-outline">
                      Polynesian Wayfinding &amp; Early Oceanic Navigation
                    </h3>
                    <ul className="flex flex-col gap-sm list-disc pl-lg">
                      {group.items.map((q) => {
                        const userVal = answers[q.id] || '';
                        const isFlagged = Boolean(flagged[q.id]);
                        const [before, after] = q.prompt.split('________');
                        return (
                          <li
                            key={q.id}
                            ref={(el) => {
                              questionRefs.current[q.number] = el;
                            }}
                            onClick={() => setActiveQuestionNum(q.number)}
                            className={`py-1 ${textClass}`}
                          >
                            <div className="flex items-start justify-between gap-sm">
                              <div className="flex flex-wrap items-center gap-1.5 leading-relaxed">
                                <span>{before}</span>
                                <span className="inline-flex items-center gap-1">
                                  <span className="font-mono text-xs font-bold px-1.5 py-0.5 rounded-sm bg-primary/15 text-primary">
                                    {q.number}
                                  </span>
                                  <input
                                    type="text"
                                    disabled={phase === 'submitted'}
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
                                {renderInlineBadge(q)}
                              </div>
                              {phase !== 'submitted' && (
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
                            {phase === 'submitted' && (
                              <p className={`text-body-sm mt-1 ${c.muted}`}>{q.explanation}</p>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ) : (
                  /* Standard MCQ & Matching Blocks */
                  <div className="flex flex-col gap-md">
                    {group.items.map((q) => {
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
                                blockId={`l-q-${q.id}`}
                                text={q.prompt.replace(/^\d+\.\s*/, '')}
                                annotations={ann.annotations[`l-q-${q.id}`] || []}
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
                              {renderInlineBadge(q)}
                            </p>
                            {phase !== 'submitted' && (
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

                          <div className="flex flex-col gap-xs">
                            {q.options?.map((opt) => {
                              const selected = userVal === opt;
                              return (
                                <button
                                  key={opt}
                                  type="button"
                                  disabled={phase === 'submitted'}
                                  onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: opt }))}
                                  className={`text-left px-md py-sm rounded-sm border text-body-sm transition-colors flex items-center gap-sm ${
                                    selected
                                      ? 'border-primary bg-primary/15 font-medium'
                                      : `${c.subPane} hover:border-primary`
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

                          {phase === 'submitted' && (
                            <p className={`text-body-sm ${c.muted}`}>{q.explanation}</p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      </main>

      {/* Official CD-IELTS Bottom Navigator */}
      <CdExamBottomBar
        groups={navGroups}
        activeQuestionNum={activeQuestionNum}
        isActiveFlagged={activeQuestionObj ? Boolean(flagged[activeQuestionObj.id]) : false}
        onToggleActiveFlag={() => {
          if (!activeQuestionObj || phase === 'submitted') return;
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
        hideReviewToggle={phase === 'submitted'}
      />

      {/* Annotation Toolbars */}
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
            <h2 className="font-title text-title-md">Exit Listening Test?</h2>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Your current Listening answers will not be saved and the audio playback will stop.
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
                onClick={() => {
                  stopAllAudio();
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

      {/* Confirm Submit Modal */}
      {confirmSubmit && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-md">
          <div className="max-w-md w-full bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface border border-light-outline dark:border-dark-outline rounded-lg p-lg flex flex-col gap-md">
            <h2 className="font-title text-title-md">Submit Listening Answers?</h2>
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
