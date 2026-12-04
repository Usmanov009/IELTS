import React, { useState } from 'react';
import { OFFICIAL_IELTS_RESOURCES } from '../data/officialResources';
import { AppState, SectionKey } from '../types/ielts';
import { MaterialIcon } from './MaterialIcon';

interface MockExamHubViewProps {
  state: AppState;
  onStartSection: (section: SectionKey) => void;
  onStartFullMock: () => void;
  onOpenPlan: () => void;
  onOpenHome: () => void;
  onOpenTrf?: () => void;
}

const SECTIONS: Array<{
  key: SectionKey;
  title: string;
  meta: string;
  description: string;
  icon: string;
}> = [
  {
    key: 'listening',
    title: 'Listening',
    meta: '30+2 мин • 40 вопросов (Parts 1–4)',
    description:
      'Однократное непрерывное воспроизведение, 40 вопросов Cambridge-формата, палитра 1–40 и 2 мин на проверку.',
    icon: 'headphones',
  },
  {
    key: 'reading',
    title: 'Reading',
    meta: '60 мин • 3 Passages • 40 вопросов',
    description:
      'Split-screen с 3 академическими текстами, T/F/NG, Y/N/NG, Matching, желтым маркером и палитрой 1–40.',
    icon: 'menu_book',
  },
  {
    key: 'writing',
    title: 'Writing',
    meta: '60 мин • Task 1 (1/3) & Task 2 (2/3)',
    description:
      'Task 1 (от 150 слов) и Task 2 (от 250 слов) без автоисправления с официальным взвешенным баллом AI.',
    icon: 'edit_note',
  },
  {
    key: 'speaking',
    title: 'Speaking',
    meta: '11–14 мин • 3-Part Interview',
    description:
      'Последовательное интервью: Part 1 (6 вопросов), Part 2 (1 мин подготовка + 2 мин речь), Part 3 и AI-разбор.',
    icon: 'mic',
  },
];

export const MockExamHubView: React.FC<MockExamHubViewProps> = ({
  state,
  onStartSection,
  onStartFullMock,
  onOpenPlan,
  onOpenHome,
  onOpenTrf,
}) => {
  const { diagnostic, profile, planUnlocked, mockHistory } = state;
  const completedKeys = SECTIONS.filter((s) => diagnostic[s.key].status === 'completed');
  const completedCount = completedKeys.length;
  const pct = Math.round((completedCount / 4) * 100);

  const [genSection, setGenSection] = useState<'reading' | 'writing' | 'speaking'>('reading');
  const [genTopic, setGenTopic] = useState('');
  const [genLoading, setGenLoading] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);
  const [genResult, setGenResult] = useState<{
    section: string;
    title: string;
    passageParagraphs?: Array<{ label: string; text: string }>;
    readingQuestions?: Array<{
      number: number;
      type: string;
      prompt: string;
      correctAnswer: string;
      evidenceQuote: string;
      explanation: string;
    }>;
    writingPrompt?: string;
    writingChecklist?: string[];
    collocations?: string[];
    speakingSet?: {
      part1Topic: string;
      part1Questions: string[];
      part2CueCard: string;
      part2Bullets: string[];
      part3Questions: string[];
    };
    verification?: {
      verifiedCount: number;
      totalChecks: number;
      promptStandard: string;
    };
  } | null>(null);
  const [showAnswers, setShowAnswers] = useState(false);

  const handleGenerateReliableDrill = async () => {
    setGenLoading(true);
    setGenError(null);
    setShowAnswers(false);
    try {
      const res = await fetch('/api/generate-practice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ section: genSection, topicHint: genTopic }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Не удалось сгенерировать задание.');
      setGenResult(data);
    } catch (err) {
      setGenError(err instanceof Error ? err.message : 'Ошибка соединения с сервером.');
    } finally {
      setGenLoading(false);
    }
  };

  const avgBand =
    completedCount === 4
      ? Math.round(
          ((diagnostic.listening.band! +
            diagnostic.reading.band! +
            diagnostic.writing.band! +
            diagnostic.speaking.band!) /
            4) *
            2
        ) / 2
      : null;

  return (
    <>
      {/* Header & Source Badge */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-md">
        <div className="flex flex-col gap-xs">
          <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface text-balance">
            Стартовый диагностический Mock Exam
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty">
            Сдавайте секции подряд или частями — прогресс сохраняется после каждого модуля.
          </p>
        </div>
        <span className="inline-flex items-center gap-xs px-md py-sm rounded-full bg-primary-container text-on-primary-container font-label text-label-md shrink-0 self-start whitespace-nowrap">
          <MaterialIcon name="verified" className="text-[16px]" />
          <span>На базе Cambridge IELTS Academic</span>
        </span>
      </header>

      {/* 1. Верхний прогресс-бар */}
      <section className="bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline rounded-lg p-lg flex flex-col gap-sm">
        <div className="flex items-center justify-between gap-md">
          <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
            Диагностика: пройдено {completedCount} из 4 секций
          </span>
          <span className="font-mono text-mono-md text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
            {pct}%
          </span>
        </div>
        <div className="w-full h-2.5 rounded-full bg-light-background dark:bg-dark-background overflow-hidden border border-light-outline dark:border-dark-outline">
          <div
            className="h-full bg-primary rounded-full transition-all duration-surface-enter"
            style={{ width: `${pct}%` }}
          />
        </div>
      </section>

      {/* 2. Полный официальный экзамен подряд (L -> R -> W -> S) */}
      <section className="bg-light-surface dark:bg-dark-surface border border-primary/40 rounded-lg p-lg flex flex-col sm:flex-row sm:items-center justify-between gap-md">
        <div className="flex items-start gap-md">
          <div className="w-11 h-11 rounded-md bg-primary text-on-primary flex items-center justify-center shrink-0">
            <MaterialIcon name="school" className="text-[22px]" />
          </div>
          <div className="flex flex-col gap-xs">
            <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
              Полный официальный Mock Exam (как реальный IELTS)
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Listening (40 Q) → Reading (40 Q) → Writing (Task 1 & 2) → Speaking (Parts 1–3) • Общее время ~2ч 45м
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onStartFullMock}
          className="inline-flex items-center justify-center gap-xs px-lg py-sm min-h-[44px] rounded-md bg-primary text-on-primary font-label text-label-lg hover:opacity-95 shrink-0"
        >
          <MaterialIcon name="play_arrow" className="text-[20px]" />
          <span>Начать полный экзамен</span>
        </button>
      </section>

      {/* 3. 4 крупные карточки секций (2x2 Grid) */}
      <section aria-label="Секции экзамена" className="grid grid-cols-1 md:grid-cols-2 gap-lg items-stretch">
        {SECTIONS.map((sec) => {
          const result = diagnostic[sec.key];
          const isDone = result.status === 'completed';
          return (
            <article
              key={sec.key}
              className="h-full bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline rounded-lg p-lg flex flex-col justify-between gap-md"
            >
              <div className="flex flex-col gap-sm">
                <div className="flex items-start justify-between gap-md">
                  <div className="flex items-center gap-sm">
                    <div className="w-10 h-10 rounded-md bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
                      <MaterialIcon name={sec.icon} className="text-[22px]" />
                    </div>
                    <div>
                      <h2 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">
                        {sec.title}
                      </h2>
                      <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {sec.meta}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`shrink-0 whitespace-nowrap px-sm py-xs rounded-full font-label text-label-md tabular-nums ${
                      isDone
                        ? 'bg-success-container text-on-success-container'
                        : 'bg-light-background dark:bg-dark-background border border-light-outline dark:border-dark-outline text-light-on-surface-variant dark:text-dark-on-surface-variant'
                    }`}
                  >
                    {isDone ? `Band ${result.band?.toFixed(1)}` : 'Не начато'}
                  </span>
                </div>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {sec.description}
                </p>
              </div>
              <footer className="pt-md border-t border-light-outline dark:border-dark-outline flex items-center justify-between gap-sm">
                <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                  {isDone && result.correctCount !== undefined && result.totalCount
                    ? `${result.correctCount}/${result.totalCount} верно`
                    : isDone
                    ? 'Оценено AI'
                    : ''}
                </span>
                <button
                  type="button"
                  onClick={() => onStartSection(sec.key)}
                  className={`inline-flex items-center justify-center gap-xs px-lg py-sm min-h-[44px] rounded-md font-label text-label-lg transition-colors duration-state-change ${
                    isDone
                      ? 'border border-light-outline dark:border-dark-outline bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface hover:border-primary'
                      : 'bg-primary text-on-primary hover:opacity-95'
                  }`}
                >
                  <span>{isDone ? 'Пройти снова' : 'Начать'}</span>
                  <MaterialIcon name={isDone ? 'replay' : 'play_arrow'} className="text-[18px]" />
                </button>
              </footer>
            </article>
          );
        })}
      </section>

      {/* 4. Нижняя карточка (Заблокировано или Разблокировано) */}
      {!planUnlocked ? (
        <section className="bg-light-surface dark:bg-dark-surface border border-dashed border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-lg flex items-center gap-md">
          <div className="w-11 h-11 rounded-md bg-light-background dark:bg-dark-background border border-light-outline dark:border-dark-outline flex items-center justify-center shrink-0 text-light-on-surface-variant dark:text-dark-on-surface-variant">
            <MaterialIcon name="lock" className="text-[22px]" />
          </div>
          <div className="flex flex-col gap-xs">
            <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
              Персональный план подготовки заблокирован
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Ваш план на {profile.duration} дней откроется сразу после завершения всех 4 секций.
            </p>
          </div>
        </section>
      ) : (
        <section className="bg-light-surface dark:bg-dark-surface border-2 border-success rounded-lg p-lg flex flex-col sm:flex-row sm:items-center justify-between gap-md">
          <div className="flex items-start gap-md">
            <div className="w-11 h-11 rounded-md bg-success-container text-on-success-container flex items-center justify-center shrink-0">
              <MaterialIcon name="verified" className="text-[22px]" />
            </div>
            <div className="flex flex-col gap-xs">
              <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                Диагностика завершена • Итоговый балл: Band {avgBand?.toFixed(1) ?? profile.predictedBand.toFixed(1)}
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Ваш персональный план на {profile.duration} дней по книгам Cambridge IELTS 11–19 сформирован и разблокирован.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-sm shrink-0 flex-wrap">
            {completedCount === 4 && onOpenTrf && (
              <button
                type="button"
                onClick={onOpenTrf}
                className="inline-flex items-center gap-xs px-md py-sm min-h-[44px] rounded-md border border-primary text-primary font-label text-label-lg hover:bg-primary-container/30"
              >
                <MaterialIcon name="description" className="text-[18px]" />
                <span>Сертификат TRF</span>
              </button>
            )}
            <button
              type="button"
              onClick={onOpenHome}
              className="px-md py-sm min-h-[44px] rounded-md border border-light-outline dark:border-dark-outline font-label text-label-lg text-light-on-surface dark:text-dark-on-surface hover:border-primary"
            >
              На Главную
            </button>
            <button
              type="button"
              onClick={onOpenPlan}
              className="inline-flex items-center gap-xs px-lg py-sm min-h-[44px] rounded-md bg-primary text-on-primary font-label text-label-lg hover:opacity-95"
            >
              <span>Открыть план</span>
              <MaterialIcon name="arrow_forward" className="text-[18px]" />
            </button>
          </div>
        </section>
      )}

      {/* Official IDP / British Council / Cambridge Reliable Materials */}
      <section className="bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline rounded-lg p-lg flex flex-col gap-md">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-sm">
          <div className="flex flex-col gap-xs">
            <div className="flex items-center gap-xs">
              <MaterialIcon name="verified_user" className="text-[20px] text-success" />
              <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                Официальные материалы (IDP • British Council • Cambridge)
              </h2>
            </div>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              За 7–14 дней до реального экзамена приоритетно используйте только проверенные официальные тесты прошлых лет и тренажёры организаторов IELTS.
            </p>
          </div>
          <span className="px-sm py-xs rounded-full bg-success-container text-on-success-container font-label text-label-sm self-start whitespace-nowrap">
            100% Reliable Sources
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-md">
          {OFFICIAL_IELTS_RESOURCES.map((res) => (
            <a
              key={res.id}
              href={res.url}
              target="_blank"
              rel="noopener noreferrer"
              className="p-md rounded-md bg-light-background dark:bg-dark-background border border-light-outline dark:border-dark-outline hover:border-primary transition-colors flex flex-col justify-between gap-sm"
            >
              <div className="flex flex-col gap-xs">
                <div className="flex items-center justify-between gap-sm">
                  <span className="font-mono text-mono-sm text-primary font-semibold">
                    {res.provider}
                  </span>
                  <MaterialIcon name="open_in_new" className="text-[16px] text-light-on-surface-variant" />
                </div>
                <h3 className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                  {res.title}
                </h3>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {res.description}
                </p>
              </div>
              <span className="font-label text-label-sm text-success">
                {res.useCase}
              </span>
            </a>
          ))}
        </div>
      </section>

      {/* Reliable Evidence-Grounded AI Practice Generator */}
      <section className="bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline rounded-lg p-lg flex flex-col gap-md">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-sm">
          <div className="flex flex-col gap-xs">
            <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
              Дополнительная практика по строгому Cambridge-промпту
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Генерация доп. заданий с обязательной проверкой цитат из текста (Evidence-Grounded) для исключения ошибок AI. Для финального прогона перед экзаменом используйте официальные источники выше.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-sm">
          <div className="flex items-center gap-xs">
            {(['reading', 'writing', 'speaking'] as const).map((sec) => (
              <button
                key={sec}
                type="button"
                onClick={() => setGenSection(sec)}
                className={`px-md py-xs rounded-md border font-label text-label-md capitalize ${
                  genSection === sec
                    ? 'bg-primary text-on-primary border-primary'
                    : 'bg-light-background dark:bg-dark-background border-light-outline dark:border-dark-outline'
                }`}
              >
                {sec}
              </button>
            ))}
          </div>
          <input
            type="text"
            value={genTopic}
            onChange={(e) => setGenTopic(e.target.value)}
            placeholder="Тема (необязательно, напр. Urban Climate)"
            className="flex-1 min-w-[220px] px-md py-xs rounded-md bg-light-background dark:bg-dark-background border border-light-outline dark:border-dark-outline text-body-sm"
          />
          <button
            type="button"
            disabled={genLoading}
            onClick={handleGenerateReliableDrill}
            className="inline-flex items-center gap-xs px-lg py-xs min-h-[40px] rounded-md bg-primary text-on-primary font-label text-label-md hover:opacity-95 disabled:opacity-60"
          >
            <MaterialIcon name={genLoading ? 'hourglass_top' : 'auto_awesome'} className="text-[18px]" />
            <span>{genLoading ? 'Проверка и генерация...' : 'Сгенерировать задание'}</span>
          </button>
        </div>

        {genError && (
          <p className="text-body-sm text-error">{genError}</p>
        )}

        {genResult && (
          <div className="p-md rounded-md bg-light-background dark:bg-dark-background border border-light-outline dark:border-dark-outline flex flex-col gap-md">
            <div className="flex flex-wrap items-center justify-between gap-sm border-b border-light-outline dark:border-dark-outline pb-sm">
              <div>
                <h3 className="font-title text-title-sm">{genResult.title}</h3>
                {genResult.verification && (
                  <span className="font-mono text-mono-sm text-success">
                    {genResult.verification.promptStandard}
                    {genResult.verification.totalChecks > 0
                      ? ` • Проверено вопросов: ${genResult.verification.verifiedCount}/${genResult.verification.totalChecks}`
                      : ''}
                  </span>
                )}
              </div>
              {genResult.readingQuestions && (
                <button
                  type="button"
                  onClick={() => setShowAnswers((v) => !v)}
                  className="px-md py-xs rounded-md border border-primary text-primary font-label text-label-sm"
                >
                  {showAnswers ? 'Скрыть ключи' : 'Показать ключи и цитаты'}
                </button>
              )}
            </div>

            {genResult.passageParagraphs && (
              <div className="flex flex-col gap-sm">
                {genResult.passageParagraphs.map((p) => (
                  <p key={p.label} className="font-exam text-body-sm leading-relaxed">
                    <strong className="font-mono text-primary mr-xs">{p.label}</strong>
                    {p.text}
                  </p>
                ))}
              </div>
            )}

            {genResult.readingQuestions && (
              <div className="flex flex-col gap-sm pt-sm border-t border-light-outline dark:border-dark-outline">
                {genResult.readingQuestions.map((q) => (
                  <div key={q.number} className="flex flex-col gap-xs text-body-sm">
                    <p className="font-medium">
                      <span className="font-mono text-primary mr-xs">Q{q.number}.</span>
                      {q.prompt} <span className="text-light-on-surface-variant">({q.type})</span>
                    </p>
                    {showAnswers && (
                      <p className="text-body-sm text-success">
                        <strong>Ответ:</strong> {q.correctAnswer} — <em>“{q.evidenceQuote}”</em> ({q.explanation})
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}

            {genResult.writingPrompt && (
              <div className="flex flex-col gap-sm text-body-sm">
                <p className="font-exam text-body-md">{genResult.writingPrompt}</p>
                {genResult.writingChecklist && (
                  <ul className="list-disc pl-lg text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {genResult.writingChecklist.map((c, i) => (
                      <li key={i}>{c}</li>
                    ))}
                  </ul>
                )}
                {genResult.collocations && (
                  <p className="font-mono text-mono-sm text-primary">
                    Collocations: {genResult.collocations.join(' • ')}
                  </p>
                )}
              </div>
            )}

            {genResult.speakingSet && (
              <div className="flex flex-col gap-sm text-body-sm">
                <p className="font-semibold text-primary">Part 1 ({genResult.speakingSet.part1Topic}):</p>
                <ul className="list-disc pl-lg">
                  {genResult.speakingSet.part1Questions.map((q, i) => (
                    <li key={i}>{q}</li>
                  ))}
                </ul>
                <p className="font-semibold text-primary mt-xs">Part 2 Cue Card: {genResult.speakingSet.part2CueCard}</p>
                <ul className="list-disc pl-lg">
                  {genResult.speakingSet.part2Bullets.map((b, i) => (
                    <li key={i}>{b}</li>
                  ))}
                </ul>
                <p className="font-semibold text-primary mt-xs">Part 3 Discussion:</p>
                <ul className="list-disc pl-lg">
                  {genResult.speakingSet.part3Questions.map((q, i) => (
                    <li key={i}>{q}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </section>

      {/* History if available */}
      {mockHistory.length > 0 && (
        <section className="bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline rounded-lg p-lg flex flex-col gap-md">
          <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
            История контрольных срезов
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-light-outline dark:border-dark-outline text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  <th className="py-sm pr-md font-medium">Экзамен</th>
                  <th className="py-sm px-md font-medium">Дата</th>
                  <th className="py-sm px-md font-medium">L</th>
                  <th className="py-sm px-md font-medium">R</th>
                  <th className="py-sm px-md font-medium">W</th>
                  <th className="py-sm px-md font-medium">S</th>
                  <th className="py-sm pl-md font-medium text-right">Overall</th>
                </tr>
              </thead>
              <tbody>
                {mockHistory.map((item) => (
                  <tr
                    key={item.id}
                    className="border-b last:border-b-0 border-light-outline dark:border-dark-outline text-body-sm"
                  >
                    <td className="py-sm pr-md font-medium text-light-on-surface dark:text-dark-on-surface">
                      {item.label}
                    </td>
                    <td className="py-sm px-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {item.date}
                    </td>
                    <td className="py-sm px-md font-mono tabular-nums">{item.listening.toFixed(1)}</td>
                    <td className="py-sm px-md font-mono tabular-nums">{item.reading.toFixed(1)}</td>
                    <td className="py-sm px-md font-mono tabular-nums">{item.writing.toFixed(1)}</td>
                    <td className="py-sm px-md font-mono tabular-nums">{item.speaking.toFixed(1)}</td>
                    <td className="py-sm pl-md font-mono font-semibold text-primary tabular-nums text-right">
                      {item.overallBand.toFixed(1)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </>
  );
};
