import React, { useCallback, useEffect, useRef, useState } from 'react';
import { MaterialIcon } from '../MaterialIcon';

export type CdContrastTheme = 'standard' | 'white_on_black' | 'yellow_on_black';
export type CdTextSize = 'standard' | 'large' | 'xlarge';

export interface CdNavGroup {
  id: string;
  label: string;
  questions: Array<{
    id: string;
    number: number;
    answered: boolean;
    flagged: boolean;
  }>;
  active?: boolean;
  onSelectGroup?: () => void;
}

interface CdTopBarProps {
  candidateName: string;
  sectionLabel: string;
  subLabel?: string;
  secondsLeft: number;
  timerWarningAt?: number;
  isCountUp?: boolean;
  maxSeconds?: number;
  volume?: number;
  onVolumeChange?: (vol: number) => void;
  textSize: CdTextSize;
  onTextSizeChange: (size: CdTextSize) => void;
  contrast: CdContrastTheme;
  onContrastChange: (theme: CdContrastTheme) => void;
  isHidden: boolean;
  onToggleHide: () => void;
  onExit: () => void;
  onSubmit?: () => void;
  submitLabel?: string;
  submitDisabled?: boolean;
  submitted?: boolean;
}

export function formatExamClock(secs: number): string {
  const m = Math.floor(Math.max(0, secs) / 60);
  const s = Math.max(0, secs) % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function getContrastClasses(contrast: CdContrastTheme): {
  shell: string;
  bar: string;
  pane: string;
  subPane: string;
  muted: string;
  border: string;
} {
  if (contrast === 'white_on_black') {
    return {
      shell: 'bg-black text-white',
      bar: 'bg-[#111111] text-white border-[#333333]',
      pane: 'bg-[#0a0a0a] text-white border-[#333333]',
      subPane: 'bg-[#161616] text-white border-[#3a3a3a]',
      muted: 'text-gray-300',
      border: 'border-[#333333]',
    };
  }
  if (contrast === 'yellow_on_black') {
    return {
      shell: 'bg-black text-[#FFE600]',
      bar: 'bg-[#111111] text-[#FFE600] border-[#554D00]',
      pane: 'bg-[#0a0a0a] text-[#FFE600] border-[#554D00]',
      subPane: 'bg-[#161600] text-[#FFE600] border-[#665C00]',
      muted: 'text-[#E6CF00]',
      border: 'border-[#554D00]',
    };
  }
  return {
    shell: 'bg-light-background dark:bg-dark-background text-light-on-surface dark:text-dark-on-surface',
    bar: 'bg-light-surface dark:bg-dark-surface border-light-outline dark:border-dark-outline',
    pane: 'bg-light-surface dark:bg-dark-surface border-light-outline dark:border-dark-outline',
    subPane: 'bg-light-background dark:bg-dark-background border-light-outline dark:border-dark-outline',
    muted: 'text-light-on-surface-variant dark:text-dark-on-surface-variant',
    border: 'border-light-outline dark:border-dark-outline',
  };
}

export function getTextSizeClass(size: CdTextSize): string {
  if (size === 'large') return 'text-[17px] leading-[1.7]';
  if (size === 'xlarge') return 'text-[19px] leading-[1.75]';
  return 'text-[15.5px] leading-[1.65]';
}

export const CdExamTopBar: React.FC<CdTopBarProps> = ({
  candidateName,
  sectionLabel,
  subLabel,
  secondsLeft,
  timerWarningAt = 300,
  isCountUp = false,
  maxSeconds,
  volume,
  onVolumeChange,
  textSize,
  onTextSizeChange,
  contrast,
  onContrastChange,
  isHidden,
  onToggleHide,
  onExit,
  onSubmit,
  submitLabel = 'Submit Test',
  submitDisabled = false,
  submitted = false,
}) => {
  const [showSettings, setShowSettings] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const c = getContrastClasses(contrast);

  const isCritical = !isCountUp && secondsLeft <= 60;
  const isWarning = !isCountUp && secondsLeft <= timerWarningAt && secondsLeft > 60;

  return (
    <>
      <header className={`shrink-0 border-b px-md sm:px-lg py-sm flex flex-wrap items-center justify-between gap-sm ${c.bar}`}>
        {/* Left: Candidate & Test Identification (Official CD-IELTS style) */}
        <div className="flex items-center gap-md min-w-0">
          <button
            type="button"
            onClick={onExit}
            title="Exit Exam"
            className={`inline-flex items-center gap-xs px-sm py-xs rounded-sm border text-label-md hover:border-primary transition-colors ${c.border}`}
          >
            <MaterialIcon name="arrow_back" className="text-[16px]" />
            <span className="hidden sm:inline">Exit</span>
          </button>

          <div className="flex flex-col min-w-0">
            <div className="flex items-center gap-sm">
              <span className="font-mono text-[11px] uppercase tracking-wider px-xs py-0.5 rounded-sm bg-primary/15 text-primary font-semibold shrink-0">
                IELTS Academic
              </span>
              <span className="font-title text-title-sm truncate">{sectionLabel}</span>
            </div>
            <span className={`font-mono text-[11px] truncate ${c.muted}`}>
              Candidate: {candidateName || 'Candidate'} • {subLabel || 'Computer-Delivered Test'}
            </span>
          </div>
        </div>

        {/* Center: Official Countdown Clock */}
        <div
          className={`inline-flex items-center gap-xs px-md py-xs rounded-sm border font-mono text-mono-md tabular-nums ${
            isCritical
              ? 'bg-error text-white border-error animate-pulse'
              : isWarning
              ? 'bg-warning-container text-on-warning-container border-warning'
              : `${c.subPane}`
          }`}
        >
          <MaterialIcon name="schedule" className="text-[18px]" />
          <span>
            {formatExamClock(secondsLeft)}
            {isCountUp && maxSeconds ? ` / ${formatExamClock(maxSeconds)}` : ' left'}
          </span>
        </div>

        {/* Right: CD-IELTS Controls (Volume, Settings, Help, Hide, Submit) */}
        <div className="flex items-center gap-xs sm:gap-sm flex-wrap">
          {volume !== undefined && onVolumeChange && !submitted && (
            <div className={`hidden md:flex items-center gap-xs px-sm py-xs rounded-sm border ${c.border}`}>
              <MaterialIcon name="volume_up" className="text-[16px] text-primary" />
              <input
                type="range"
                min="0.1"
                max="1"
                step="0.05"
                value={volume}
                onChange={(e) => onVolumeChange(Number(e.target.value))}
                aria-label="Audio volume"
                className="w-20 accent-primary"
              />
            </div>
          )}

          <button
            type="button"
            onClick={() => setShowSettings(true)}
            className={`inline-flex items-center gap-xs px-sm py-xs rounded-sm border text-label-md hover:border-primary ${c.border}`}
          >
            <MaterialIcon name="settings" className="text-[16px]" />
            <span className="hidden sm:inline">Settings</span>
          </button>

          <button
            type="button"
            onClick={() => setShowHelp(true)}
            className={`inline-flex items-center gap-xs px-sm py-xs rounded-sm border text-label-md hover:border-primary ${c.border}`}
          >
            <MaterialIcon name="help_outline" className="text-[16px]" />
            <span className="hidden sm:inline">Help</span>
          </button>

          {!submitted && (
            <button
              type="button"
              onClick={onToggleHide}
              className={`inline-flex items-center gap-xs px-sm py-xs rounded-sm border text-label-md hover:border-primary ${c.border}`}
            >
              <MaterialIcon name={isHidden ? 'visibility' : 'visibility_off'} className="text-[16px]" />
              <span className="hidden sm:inline">{isHidden ? 'Resume' : 'Hide'}</span>
            </button>
          )}

          {!submitted && onSubmit && (
            <button
              type="button"
              disabled={submitDisabled}
              onClick={onSubmit}
              className="inline-flex items-center gap-xs px-md py-xs min-h-[34px] rounded-sm bg-primary text-on-primary font-label text-label-md hover:opacity-95 disabled:opacity-50"
            >
              <span>{submitLabel}</span>
              <MaterialIcon name="check" className="text-[16px]" />
            </button>
          )}
        </div>
      </header>

      {/* Official CD-IELTS Hide Screen Overlay (Timer continues running) */}
      {isHidden && (
        <div className="fixed inset-0 z-40 bg-[#14171D] text-white flex flex-col items-center justify-center p-lg gap-md">
          <MaterialIcon name="visibility_off" className="text-[48px] text-primary" />
          <h2 className="font-headline text-headline-md">Screen Hidden</h2>
          <p className="font-body text-body-md text-gray-300 text-center max-w-md">
            Your test screen is hidden for privacy. Note that the official examination timer continues running ({formatExamClock(secondsLeft)} remaining).
          </p>
          <button
            type="button"
            onClick={onToggleHide}
            className="px-xl py-sm min-h-[44px] rounded-md bg-primary text-on-primary font-label text-label-lg"
          >
            Resume Test
          </button>
        </div>
      )}

      {/* Official CD-IELTS Settings Modal (Text Size + Contrast) */}
      {showSettings && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-md">
          <div className="max-w-md w-full bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface border border-light-outline dark:border-dark-outline rounded-lg p-lg flex flex-col gap-md">
            <div className="flex items-center justify-between border-b border-light-outline dark:border-dark-outline pb-sm">
              <h2 className="font-title text-title-md">CD-IELTS Display Settings</h2>
              <button type="button" onClick={() => setShowSettings(false)} className="p-xs hover:text-primary">
                <MaterialIcon name="close" className="text-[20px]" />
              </button>
            </div>

            <div className="flex flex-col gap-xs">
              <span className="font-label text-label-md">Text Size</span>
              <div className="grid grid-cols-3 gap-xs">
                {(
                  [
                    { id: 'standard', label: 'Standard' },
                    { id: 'large', label: 'Large' },
                    { id: 'xlarge', label: 'Extra Large' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onTextSizeChange(opt.id)}
                    className={`py-sm px-sm rounded-sm border text-label-md ${
                      textSize === opt.id
                        ? 'bg-primary text-on-primary border-primary'
                        : 'border-light-outline dark:border-dark-outline'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-xs">
              <span className="font-label text-label-md">Screen Contrast</span>
              <div className="flex flex-col gap-xs">
                {(
                  [
                    { id: 'standard', label: 'Standard (Black on White / Dark Mode)' },
                    { id: 'white_on_black', label: 'High Contrast: White on Black' },
                    { id: 'yellow_on_black', label: 'High Contrast: Yellow on Black' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onContrastChange(opt.id)}
                    className={`text-left py-sm px-md rounded-sm border text-body-sm ${
                      contrast === opt.id
                        ? 'bg-primary text-on-primary border-primary'
                        : 'border-light-outline dark:border-dark-outline'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex justify-end pt-sm border-t border-light-outline dark:border-dark-outline">
              <button
                type="button"
                onClick={() => setShowSettings(false)}
                className="px-lg py-xs rounded-sm bg-primary text-on-primary font-label text-label-md"
              >
                OK
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Official CD-IELTS Help Modal */}
      {showHelp && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-md">
          <div className="max-w-lg w-full bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface border border-light-outline dark:border-dark-outline rounded-lg p-lg flex flex-col gap-md">
            <div className="flex items-center justify-between border-b border-light-outline dark:border-dark-outline pb-sm">
              <h2 className="font-title text-title-md">Test Help & Navigation</h2>
              <button type="button" onClick={() => setShowHelp(false)} className="p-xs hover:text-primary">
                <MaterialIcon name="close" className="text-[20px]" />
              </button>
            </div>
            <ul className="list-disc pl-lg flex flex-col gap-xs text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              <li><strong>Bottom Navigator:</strong> Click any question number to jump directly to it. Filled squares indicate answered questions; yellow circles indicate questions marked for <strong>Review</strong>.</li>
              <li><strong>Highlighting & Notes:</strong> Select any text in passages or questions to <strong>Highlight</strong> in yellow or attach a <strong>Note</strong>. Click a highlighted phrase to view or remove it.</li>
              <li><strong>Clock:</strong> The timer turns amber with 5 minutes remaining and flashes red in the final minute. When time reaches 00:00, your answers are automatically submitted.</li>
              <li><strong>Hide Button:</strong> Temporarily hides your screen while the exam timer keeps running.</li>
            </ul>
            <div className="flex justify-end pt-sm border-t border-light-outline dark:border-dark-outline">
              <button
                type="button"
                onClick={() => setShowHelp(false)}
                className="px-lg py-xs rounded-sm bg-primary text-on-primary font-label text-label-md"
              >
                Close Help
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

interface CdBottomNavProps {
  groups: CdNavGroup[];
  activeQuestionNum: number;
  isActiveFlagged?: boolean;
  onToggleActiveFlag?: () => void;
  onSelectQuestion: (qNum: number, groupId: string) => void;
  onPrev?: () => void;
  onNext?: () => void;
  canPrev?: boolean;
  canNext?: boolean;
  contrast: CdContrastTheme;
  hideReviewToggle?: boolean;
}

export const CdExamBottomBar: React.FC<CdBottomNavProps> = ({
  groups,
  activeQuestionNum,
  isActiveFlagged = false,
  onToggleActiveFlag,
  onSelectQuestion,
  onPrev,
  onNext,
  canPrev = true,
  canNext = true,
  contrast,
  hideReviewToggle = false,
}) => {
  const c = getContrastClasses(contrast);

  return (
    <footer className={`shrink-0 border-t px-md py-xs flex items-center justify-between gap-sm ${c.bar}`}>
      {/* Left: Review Checkbox (authentic CD-IELTS feature) */}
      <div className="flex items-center gap-sm shrink-0">
        {!hideReviewToggle && onToggleActiveFlag && (
          <label className={`inline-flex items-center gap-xs px-sm py-xs rounded-sm border cursor-pointer select-none text-label-md ${c.border}`}>
            <input
              type="checkbox"
              checked={isActiveFlagged}
              onChange={onToggleActiveFlag}
              className="accent-warning w-3.5 h-3.5"
            />
            <span>Review</span>
          </label>
        )}
      </div>

      {/* Center: Grouped Part/Passage Question Palette */}
      <div className="flex items-center gap-md overflow-x-auto py-0.5 flex-1 justify-start xl:justify-center">
        {groups.map((grp) => (
          <div key={grp.id} className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={grp.onSelectGroup}
              className={`px-xs py-0.5 rounded-sm font-label text-[11px] font-semibold mr-1 transition-colors ${
                grp.active ? 'bg-primary/15 text-primary' : `${c.muted} hover:text-primary`
              }`}
            >
              {grp.label}
            </button>
            <div className="flex items-center gap-1">
              {grp.questions.map((q) => {
                const isCurrent = activeQuestionNum === q.number;
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => onSelectQuestion(q.number, grp.id)}
                    title={`Question ${q.number}${q.flagged ? ' (Marked for review)' : q.answered ? ' (Answered)' : ''}`}
                    className={`min-w-[26px] h-[26px] px-1 font-mono text-[11px] tabular-nums border transition-all relative ${
                      q.flagged ? 'rounded-full' : 'rounded-sm'
                    } ${
                      isCurrent
                        ? 'ring-2 ring-primary border-primary font-bold scale-105'
                        : ''
                    } ${
                      q.flagged
                        ? 'bg-warning-container text-on-warning-container border-warning font-semibold'
                        : q.answered
                        ? 'bg-primary text-on-primary border-primary'
                        : `${c.subPane}`
                    }`}
                  >
                    {q.number}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Right: Previous / Next arrows */}
      <div className="flex items-center gap-xs shrink-0">
        {onPrev && (
          <button
            type="button"
            disabled={!canPrev}
            onClick={onPrev}
            title="Previous Question"
            className={`w-8 h-8 rounded-sm border flex items-center justify-center disabled:opacity-40 hover:border-primary ${c.border}`}
          >
            <MaterialIcon name="arrow_back" className="text-[18px]" />
          </button>
        )}
        {onNext && (
          <button
            type="button"
            disabled={!canNext}
            onClick={onNext}
            title="Next Question"
            className={`w-8 h-8 rounded-sm border flex items-center justify-center disabled:opacity-40 hover:border-primary ${c.border}`}
          >
            <MaterialIcon name="arrow_forward" className="text-[18px]" />
          </button>
        )}
      </div>
    </footer>
  );
};

/* ---------- Character-Offset Highlight & Notes Engine ---------- */

export interface TextAnnotation {
  id: string;
  blockId: string;
  start: number;
  end: number;
  text: string;
  note?: string;
}

export function useTextAnnotations() {
  const [annotations, setAnnotations] = useState<Record<string, TextAnnotation[]>>({});
  const [selectionMenu, setSelectionMenu] = useState<{
    blockId: string;
    start: number;
    end: number;
    text: string;
    x: number;
    y: number;
  } | null>(null);
  const [activeNoteModal, setActiveNoteModal] = useState<{
    blockId: string;
    annotationId?: string;
    start: number;
    end: number;
    text: string;
    note: string;
  } | null>(null);

  const handleTextMouseUp = useCallback((blockId: string, containerEl: HTMLElement | null) => {
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || !containerEl) {
      setSelectionMenu(null);
      return;
    }
    const raw = sel.toString();
    if (!raw || raw.trim().length < 2) {
      setSelectionMenu(null);
      return;
    }
    const range = sel.getRangeAt(0);
    if (!containerEl.contains(range.commonAncestorContainer)) {
      setSelectionMenu(null);
      return;
    }

    // Compute exact character offsets within containerEl textContent
    const preRange = document.createRange();
    preRange.selectNodeContents(containerEl);
    preRange.setEnd(range.startContainer, range.startOffset);
    const start = preRange.toString().length;
    const end = start + range.toString().length;
    if (end <= start) return;

    const rect = range.getBoundingClientRect();
    setSelectionMenu({
      blockId,
      start,
      end,
      text: raw.trim(),
      x: Math.min(window.innerWidth - 190, Math.max(12, rect.left + rect.width / 2 - 90)),
      y: Math.max(12, rect.top - 44),
    });
  }, []);

  const addHighlight = useCallback((blockId: string, start: number, end: number, text: string, note?: string) => {
    setAnnotations((prev) => {
      const existing = prev[blockId] || [];
      // Replace overlapping spans cleanly
      const filtered = existing.filter((a) => a.end <= start || a.start >= end);
      const next: TextAnnotation = {
        id: `ann-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        blockId,
        start,
        end,
        text,
        note,
      };
      return {
        ...prev,
        [blockId]: [...filtered, next].sort((a, b) => a.start - b.start),
      };
    });
    window.getSelection()?.removeAllRanges();
    setSelectionMenu(null);
  }, []);

  const updateNote = useCallback((blockId: string, annotationId: string, note: string) => {
    setAnnotations((prev) => ({
      ...prev,
      [blockId]: (prev[blockId] || []).map((a) =>
        a.id === annotationId ? { ...a, note: note.trim() || undefined } : a
      ),
    }));
  }, []);

  const removeAnnotation = useCallback((blockId: string, annotationId: string) => {
    setAnnotations((prev) => ({
      ...prev,
      [blockId]: (prev[blockId] || []).filter((a) => a.id !== annotationId),
    }));
  }, []);

  const clearAllAnnotations = useCallback(() => {
    setAnnotations({});
    setSelectionMenu(null);
  }, []);

  const totalCount = Object.values(annotations).reduce((sum, list) => sum + list.length, 0);

  return {
    annotations,
    totalCount,
    selectionMenu,
    setSelectionMenu,
    activeNoteModal,
    setActiveNoteModal,
    handleTextMouseUp,
    addHighlight,
    updateNote,
    removeAnnotation,
    clearAllAnnotations,
  };
}

export const AnnotatableBlock: React.FC<{
  blockId: string;
  text: string;
  annotations: TextAnnotation[];
  onMouseUp: (blockId: string, el: HTMLElement | null) => void;
  onClickAnnotation: (ann: TextAnnotation) => void;
  className?: string;
}> = ({ blockId, text, annotations, onMouseUp, onClickAnnotation, className }) => {
  const ref = useRef<HTMLSpanElement | null>(null);

  const renderSegments = () => {
    if (!annotations || annotations.length === 0) return text;
    const sorted = [...annotations].sort((a, b) => a.start - b.start);
    const nodes: React.ReactNode[] = [];
    let cursor = 0;

    sorted.forEach((ann) => {
      const s = Math.max(cursor, Math.min(ann.start, text.length));
      const e = Math.max(s, Math.min(ann.end, text.length));
      if (s > cursor) {
        nodes.push(<React.Fragment key={`t-${cursor}`}>{text.slice(cursor, s)}</React.Fragment>);
      }
      if (e > s) {
        nodes.push(
          <mark
            key={ann.id}
            onClick={(ev) => {
              ev.stopPropagation();
              onClickAnnotation(ann);
            }}
            title={ann.note ? `Note: ${ann.note} (click to edit/remove)` : 'Highlighted (click to add note or remove)'}
            className="bg-reading-highlight text-on-reading-highlight px-0.5 rounded-[2px] cursor-pointer relative inline"
          >
            {text.slice(s, e)}
            {ann.note && (
              <span className="inline-flex items-center justify-center ml-0.5 px-1 text-[10px] font-mono bg-warning text-on-warning rounded-full align-super">
                N
              </span>
            )}
          </mark>
        );
      }
      cursor = e;
    });

    if (cursor < text.length) {
      nodes.push(<React.Fragment key={`t-end`}>{text.slice(cursor)}</React.Fragment>);
    }
    return nodes;
  };

  return (
    <span
      ref={ref}
      onMouseUp={() => onMouseUp(blockId, ref.current)}
      className={`selection:bg-reading-highlight selection:text-on-reading-highlight ${className || ''}`}
    >
      {renderSegments()}
    </span>
  );
};

export const AnnotationFloatingToolbar: React.FC<{
  menu: {
    blockId: string;
    start: number;
    end: number;
    text: string;
    x: number;
    y: number;
  } | null;
  onHighlight: () => void;
  onAddNote: () => void;
  onClose: () => void;
}> = ({ menu, onHighlight, onAddNote, onClose }) => {
  useEffect(() => {
    if (!menu) return;
    const closeOnScroll = () => onClose();
    window.addEventListener('scroll', closeOnScroll, true);
    return () => window.removeEventListener('scroll', closeOnScroll, true);
  }, [menu, onClose]);

  if (!menu) return null;
  return (
    <div
      style={{ left: menu.x, top: menu.y }}
      className="fixed z-50 bg-[#1F242D] text-white border border-gray-600 rounded-md shadow-lg px-xs py-xs flex items-center gap-xs"
      onMouseDown={(e) => e.preventDefault()}
    >
      <button
        type="button"
        onClick={onHighlight}
        className="inline-flex items-center gap-xs px-sm py-1 rounded-sm hover:bg-white/10 text-label-sm"
      >
        <span className="w-3 h-3 rounded-xs bg-reading-highlight inline-block" />
        <span>Highlight</span>
      </button>
      <button
        type="button"
        onClick={onAddNote}
        className="inline-flex items-center gap-xs px-sm py-1 rounded-sm hover:bg-white/10 text-label-sm"
      >
        <MaterialIcon name="sticky_note_2" className="text-[14px] text-warning" />
        <span>Note</span>
      </button>
      <button
        type="button"
        onClick={onClose}
        className="p-1 rounded-sm hover:bg-white/10 text-gray-400"
      >
        <MaterialIcon name="close" className="text-[14px]" />
      </button>
    </div>
  );
};

export const AnnotationNoteModal: React.FC<{
  modal: {
    blockId: string;
    annotationId?: string;
    start: number;
    end: number;
    text: string;
    note: string;
  } | null;
  onChangeNote: (val: string) => void;
  onSave: () => void;
  onDelete?: () => void;
  onClose: () => void;
}> = ({ modal, onChangeNote, onSave, onDelete, onClose }) => {
  if (!modal) return null;
  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-md">
      <div className="max-w-md w-full bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface border border-light-outline dark:border-dark-outline rounded-lg p-lg flex flex-col gap-md">
        <div className="flex items-center justify-between">
          <h3 className="font-title text-title-sm">Candidate Highlight & Note</h3>
          <button type="button" onClick={onClose} className="p-xs hover:text-primary">
            <MaterialIcon name="close" className="text-[18px]" />
          </button>
        </div>
        <blockquote className="p-sm rounded-sm bg-reading-highlight/40 border-l-4 border-warning text-body-sm italic">
          “{modal.text}”
        </blockquote>
        <textarea
          rows={3}
          value={modal.note}
          onChange={(e) => onChangeNote(e.target.value)}
          placeholder="Write a quick note for yourself (optional)..."
          className="w-full p-sm rounded-sm bg-light-background dark:bg-dark-background border border-light-outline dark:border-dark-outline text-body-sm focus:outline-none focus:ring-2 focus:ring-primary"
        />
        <div className="flex items-center justify-between gap-sm">
          {modal.annotationId && onDelete ? (
            <button
              type="button"
              onClick={onDelete}
              className="px-sm py-xs rounded-sm text-error text-label-md hover:bg-error-container/40"
            >
              Remove Highlight
            </button>
          ) : (
            <span />
          )}
          <div className="flex items-center gap-xs">
            <button
              type="button"
              onClick={onClose}
              className="px-md py-xs rounded-sm border border-light-outline dark:border-dark-outline text-label-md"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={onSave}
              className="px-md py-xs rounded-sm bg-primary text-on-primary text-label-md"
            >
              Save
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
