import { DailyTaskItem, MistakeItem, SectionKey, StudyDuration } from '../types/ielts';

export {
  LISTENING_QUESTIONS,
  LISTENING_SEGMENTS,
  listeningRawToBand,
  type ListeningDialogueLine,
  type ListeningQuestion,
  type ListeningQuestionType,
  type ListeningSegment,
} from './listeningData';

export {
  READING_PASSAGES,
  READING_QUESTIONS,
  readingRawToBand,
  type ReadingPassage,
  type ReadingQuestion,
  type ReadingQuestionType,
} from './readingData';

export const WRITING_PROMPTS = {
  task1: {
    title: 'Writing Task 1 — Academic Data Chart',
    instruction:
      'The chart below shows global renewable electricity generation capacity (in GW) across Solar, Wind, and Hydroelectric sources between 2015 and 2025. Summarise the information by selecting and reporting the main features, and make comparisons where relevant.',
    minWords: 150,
    recommendedMin: 20,
    data: [
      { year: '2015', solar: 230, wind: 430, hydro: 1060 },
      { year: '2018', solar: 480, wind: 590, hydro: 1150 },
      { year: '2021', solar: 850, wind: 820, hydro: 1230 },
      { year: '2025', solar: 1620, wind: 1180, hydro: 1310 },
    ],
  },
  task2: {
    title: 'Writing Task 2 — Opinion Essay',
    instruction:
      'Some people argue that universities should focus primarily on theoretical academic subjects, whereas others believe higher education should prioritise practical skills directly relevant to future careers. To what extent do you agree or disagree?',
    minWords: 250,
    recommendedMin: 40,
  },
};

export const SPEAKING_PROMPTS = {
  part1: [
    {
      id: 'sp-1',
      topic: 'Work & Studies',
      question: 'Let us talk about what you do. Do you currently work or are you a student?',
    },
    {
      id: 'sp-2',
      topic: 'Work & Studies',
      question: 'What aspect of your daily work or studies do you find most enjoyable, and why?',
    },
    {
      id: 'sp-3',
      topic: 'Work & Studies',
      question: 'Is there anything you would like to change about your daily schedule in the future?',
    },
    {
      id: 'sp-4',
      topic: 'Reading & Learning',
      question: 'Now let us move on to reading. Do you prefer printed books or digital articles when learning something new?',
    },
    {
      id: 'sp-5',
      topic: 'Reading & Learning',
      question: 'Did you enjoy reading as a child, or did your interest develop later?',
    },
    {
      id: 'sp-6',
      topic: 'Reading & Learning',
      question: 'Do you think people read less deeply today than they did twenty years ago?',
    },
  ],
  part2: {
    topic: 'Cue Card — A Skill Requiring Patience',
    question: 'Describe a complex skill you learned recently that required patience and regular practice.',
    bullets: [
      'What the skill is and why you decided to learn it',
      'How you practised it and what difficulties you faced',
      'Who or what helped you stay motivated',
      'And explain how you felt once you noticed clear progress.',
    ],
    roundingOff: 'Do you still practise this skill regularly today?',
  },
  part3: [
    {
      id: 'sp-7',
      topic: 'Skill Mastery & Patience',
      question: 'In the age of short digital tutorials, do you think people today have less patience for mastering difficult skills?',
    },
    {
      id: 'sp-8',
      topic: 'Skill Mastery & Patience',
      question: 'Why do some people give up quickly when learning something complex while others persist?',
    },
    {
      id: 'sp-9',
      topic: 'Education & Practicality',
      question: 'How should universities balance traditional theoretical study with hands-on practical training?',
    },
    {
      id: 'sp-10',
      topic: 'Education & Practicality',
      question: 'To what extent will artificial intelligence change which skills are considered most valuable in the next decade?',
    },
  ],
};

export const DEFAULT_TODAY_TASKS: DailyTaskItem[] = [
  {
    id: 'task-reading',
    section: 'reading',
    title: 'Reading Passage 2',
    subtitle: 'Фокус: True/False/Not Given',
    durationMin: 20,
    completed: false,
  },
  {
    id: 'task-writing',
    section: 'writing',
    title: 'Writing Task 2: Opinion Essay',
    subtitle: 'Минимум 250 слов + AI-разбор',
    durationMin: 40,
    completed: false,
  },
  {
    id: 'task-speaking',
    section: 'speaking',
    title: 'Speaking Part 2',
    subtitle: '1 карточка Cue Card с AI',
    durationMin: 10,
    completed: false,
  },
];

export const INITIAL_MISTAKES: MistakeItem[] = [
  {
    id: 'm-init-1',
    section: 'reading',
    category: 'True / False / Not Given',
    source: 'Cambridge IELTS 17 • Test 1',
    question: 'Researchers expected the urban tree canopy project to cool streets by 4°C within one year.',
    userAnswer: 'FALSE',
    correctAnswer: 'NOT GIVEN',
    explanation: 'В тексте упомянуто снижение температуры на 4°C, но отсутствует информация о сроке в один год или ожиданиях исследователей.',
    resolved: false,
    createdAt: 'Вчера',
  },
  {
    id: 'm-init-2',
    section: 'writing',
    category: 'Lexical Resource (Collocation)',
    source: 'Writing Task 2 • Essay Practice',
    question: 'Natural phrasing for academic argument about job markets',
    userAnswer: 'Nowadays many young people make big mistakes when choosing a work.',
    correctAnswer: 'In contemporary labour markets, many graduates face difficult career decisions.',
    explanation: 'В академическом эссе IELTS избегайте разговорных сочетаний ("make big mistakes", "a work" неисчисляемое). Используйте устойчивые коллокации.',
    resolved: false,
    createdAt: '2 дня назад',
  },
  {
    id: 'm-init-3',
    section: 'listening',
    category: 'Part 3 • Distractor Trap',
    source: 'Cambridge IELTS 16 • Test 4',
    question: 'Which section of the lab report will Sam revise first?',
    userAnswer: 'Methodology',
    correctAnswer: 'Data Appendix',
    explanation: 'Сначала Сэм упоминает Methodology, но сразу поправляет себя фразой: "Actually, Dr. Patel asked me to fix the Data Appendix before anything else."',
    resolved: true,
    createdAt: '3 дня назад',
  },
];

export interface StudyWeek {
  week: number;
  title: string;
  focus: string;
  days: Array<{
    day: number;
    title: string;
    cambridgeRef: string;
    section: SectionKey;
    durationMin: number;
  }>;
}

export function generateStudyRoadmap(duration: StudyDuration, weakestSection: SectionKey): StudyWeek[] {
  const sectionLabel: Record<SectionKey, string> = {
    listening: 'Listening Parts 3–4',
    reading: 'Reading T/F/NG & Matching',
    writing: 'Writing Task 2 Coherence',
    speaking: 'Speaking Part 2–3 Fluency',
  };

  const totalWeeks = duration === 30 ? 4 : 8;
  const weeks: StudyWeek[] = [];

  const cambridgePool = [
    'Cambridge IELTS 17 • Test 1',
    'Cambridge IELTS 17 • Test 2',
    'Cambridge IELTS 18 • Test 1',
    'Cambridge IELTS 18 • Test 3',
    'Cambridge IELTS 19 • Test 2',
    'Cambridge IELTS 16 • Test 4',
    'Cambridge IELTS 15 • Test 2',
    'Cambridge IELTS 14 • Test 1',
  ];

  const finalPreExamPool = [
    'Cambridge IELTS 19 • Test 1 (Official)',
    'Cambridge IELTS 19 • Test 3 (Official)',
    'Cambridge IELTS 18 • Test 2 (Official)',
    'British Council • IELTS Ready Official Mock',
    'IDP IELTS • Official Familiarisation & Past Sample',
    'Cambridge IELTS 17 • Test 4 (Official)',
    'IELTS.org • Official Sample Test Questions',
  ];

  for (let w = 1; w <= totalWeeks; w++) {
    const startDay = (w - 1) * 7 + 1;
    const endDay = Math.min(w * 7, duration);
    const days = [];
    const sectionsCycle: SectionKey[] = [weakestSection, 'reading', 'writing', 'listening', 'speaking', weakestSection, 'reading'];

    for (let d = startDay; d <= endDay; d++) {
      const sec = sectionsCycle[(d - 1) % sectionsCycle.length];
      const isFinalStretch = w >= totalWeeks - 1;
      const book = isFinalStretch
        ? finalPreExamPool[(d + w) % finalPreExamPool.length]
        : cambridgePool[(d + w) % cambridgePool.length];
      const titlesBySection: Record<SectionKey, string> = {
        listening: 'Listening: Дистракторы и числа в Part 1–4',
        reading: 'Reading: True/False/Not Given и поиск аргументов',
        writing: 'Writing: Структура эссе и анализ графиков',
        speaking: 'Speaking: Cue Card и развернутые ответы Part 3',
      };
      days.push({
        day: d,
        title: d % 7 === 0 ? `Недельный Mock Exam #${w}` : titlesBySection[sec],
        cambridgeRef: book,
        section: sec,
        durationMin: duration === 30 ? 75 : 50,
      });
    }

    weeks.push({
      week: w,
      title:
        w === 1
          ? 'Неделя 1: Диагностика и базовые стратегии'
          : w === totalWeeks
          ? `Неделя ${w}: Финальная шлифовка перед экзаменом`
          : `Неделя ${w}: Углубление ${sectionLabel[weakestSection]}`,
      focus:
        w === 1
          ? `Устранение типовых ошибок и фокус на ${sectionLabel[weakestSection]}`
          : 'Тайм-менеджмент, академическая лексика и еженедельный Mock-срез',
      days,
    });
  }

  return weeks;
}
