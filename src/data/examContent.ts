import { DailyTaskItem, MistakeItem, SectionKey, StudyDuration } from '../types/ielts';

export interface ListeningQuestion {
  id: string;
  part: 1 | 2 | 3 | 4;
  partTitle: string;
  type: 'gap_fill' | 'mcq';
  prompt: string;
  options?: string[];
  correctAnswer: string;
  acceptableAnswers?: string[];
  explanation: string;
}

export interface ListeningSegment {
  part: 1 | 2 | 3 | 4;
  title: string;
  speakerInfo: string;
  script: string;
}

export const LISTENING_SEGMENTS: ListeningSegment[] = [
  {
    part: 1,
    title: 'Part 1: City Library Membership Inquiry',
    speakerInfo: 'Everyday Dialogue • Librarian & Applicant',
    script:
      'Good morning, welcome to Central City Library. To register for an Academic Research Pass, could I take your surname? It is Henderson, H-E-N-D-E-R-S-O-N. Thank you. Your annual membership fee for full archive access is 45 pounds, and your pass will remain active for 12 months. Please remember to bring a utility bill as proof of your residential address when collecting your card on Tuesday.',
  },
  {
    part: 2,
    title: 'Part 2: Riverside Botanical Gardens Tour',
    speakerInfo: 'Monologue • Tour Coordinator',
    script:
      'Welcome everyone to the Riverside Botanical Gardens. Before we enter the glasshouse, notice that the West Pavilion is closed for roof maintenance until Friday. Our rare orchid collection has moved temporarily to the North Conservatory. Guided tours depart every hour on the half hour from the main fountain, and complimentary audio headsets are available at the information desk.',
  },
  {
    part: 3,
    title: 'Part 3: Urban Microclimate Research Project',
    speakerInfo: 'Academic Discussion • Two Students & Tutor',
    script:
      'Maya, how did your temperature sensors perform in the city centre last week? Well, Dr. Evans, the readings near the tram line were unexpectedly consistent, though battery drain accelerated during the cold snap. Liam suggested replacing the lithium cells before the final survey. Agreeing on a single calibration method across all six districts will be our top priority before Friday’s seminar.',
  },
  {
    part: 4,
    title: 'Part 4: Early Oceanic Navigation Techniques',
    speakerInfo: 'University Lecture • Maritime History',
    script:
      'Long before magnetic compasses reached Europe, Polynesian wayfinders crossed thousands of kilometres of open Pacific Ocean. Rather than relying on metallic instruments, navigators memorized star paths along the horizon and read subtle ocean swells rebounding off distant islands. Traditional stick charts, woven from coconut fronds and cowrie shells, served not as maps carried aboard canoes, but as memory aids studied prior to departure.',
  },
];

export const LISTENING_QUESTIONS: ListeningQuestion[] = [
  {
    id: 'l-1',
    part: 1,
    partTitle: 'Part 1: Library Membership',
    type: 'gap_fill',
    prompt: 'Applicant surname: ________',
    correctAnswer: 'Henderson',
    acceptableAnswers: ['henderson'],
    explanation: 'В диалоге фамилия диктуется по буквам: H-E-N-D-E-R-S-O-N.',
  },
  {
    id: 'l-2',
    part: 1,
    partTitle: 'Part 1: Library Membership',
    type: 'gap_fill',
    prompt: 'Annual Academic Research Pass fee: £________',
    correctAnswer: '45',
    acceptableAnswers: ['45', 'forty-five', 'forty five'],
    explanation: 'Библиотекарь называет стоимость годового доступа: "45 pounds".',
  },
  {
    id: 'l-3',
    part: 1,
    partTitle: 'Part 1: Library Membership',
    type: 'mcq',
    prompt: 'What document must the applicant bring on Tuesday?',
    options: ['A passport photograph', 'A utility bill', 'A student ID card'],
    correctAnswer: 'A utility bill',
    explanation: 'Упоминается требование принести счёт за коммунальные услуги: "bring a utility bill as proof of your residential address".',
  },
  {
    id: 'l-4',
    part: 2,
    partTitle: 'Part 2: Botanical Gardens',
    type: 'mcq',
    prompt: 'Why is the West Pavilion currently closed?',
    options: ['Orchid exhibition setup', 'Roof maintenance', 'Staff training'],
    correctAnswer: 'Roof maintenance',
    explanation: 'Гид сообщает: "the West Pavilion is closed for roof maintenance until Friday".',
  },
  {
    id: 'l-5',
    part: 2,
    partTitle: 'Part 2: Botanical Gardens',
    type: 'gap_fill',
    prompt: 'Rare orchid collection temporary location: ________ Conservatory',
    correctAnswer: 'North',
    acceptableAnswers: ['north'],
    explanation: 'Коллекция орхидей временно перенесена в "North Conservatory".',
  },
  {
    id: 'l-6',
    part: 2,
    partTitle: 'Part 2: Botanical Gardens',
    type: 'mcq',
    prompt: 'Where do guided tours depart from?',
    options: ['The main fountain', 'The information desk', 'The glasshouse entrance'],
    correctAnswer: 'The main fountain',
    explanation: 'Экскурсии начинаются у главного фонтана: "depart every hour on the half hour from the main fountain".',
  },
  {
    id: 'l-7',
    part: 3,
    partTitle: 'Part 3: Urban Microclimate',
    type: 'mcq',
    prompt: 'What unexpected problem did Maya experience with the sensors?',
    options: ['Signal interference from trams', 'Rapid battery drain in cold weather', 'Missing data from six districts'],
    correctAnswer: 'Rapid battery drain in cold weather',
    explanation: 'Майя отмечает ускоренную разрядку батарей: "battery drain accelerated during the cold snap".',
  },
  {
    id: 'l-8',
    part: 3,
    partTitle: 'Part 3: Urban Microclimate',
    type: 'mcq',
    prompt: 'What is the team’s top priority before Friday’s seminar?',
    options: ['Purchasing new lithium cells', 'Agreeing on one calibration method', 'Installing more sensors near the tram line'],
    correctAnswer: 'Agreeing on one calibration method',
    explanation: 'В конце диалога выделяется приоритет: "Agreeing on a single calibration method across all six districts will be our top priority".',
  },
  {
    id: 'l-9',
    part: 4,
    partTitle: 'Part 4: Oceanic Navigation',
    type: 'gap_fill',
    prompt: 'Polynesian navigators tracked star paths along the ________.',
    correctAnswer: 'horizon',
    acceptableAnswers: ['horizon'],
    explanation: 'В лекции сказано: "memorized star paths along the horizon".',
  },
  {
    id: 'l-10',
    part: 4,
    partTitle: 'Part 4: Oceanic Navigation',
    type: 'gap_fill',
    prompt: 'Traditional stick charts were woven from coconut fronds and cowrie ________.',
    correctAnswer: 'shells',
    acceptableAnswers: ['shells', 'shell'],
    explanation: 'В тексте: "woven from coconut fronds and cowrie shells".',
  },
  {
    id: 'l-11',
    part: 4,
    partTitle: 'Part 4: Oceanic Navigation',
    type: 'mcq',
    prompt: 'How were stick charts actually used by Polynesian navigators?',
    options: ['Kept on canoes during storms', 'Studied as memory aids before voyages', 'Traded with European explorers'],
    correctAnswer: 'Studied as memory aids before voyages',
    explanation: 'Лектор подчеркивает: "served not as maps carried aboard canoes, but as memory aids studied prior to departure".',
  },
  {
    id: 'l-12',
    part: 4,
    partTitle: 'Part 4: Oceanic Navigation',
    type: 'mcq',
    prompt: 'What natural phenomenon helped navigators detect distant islands?',
    options: ['Rebounding ocean swells', 'Magnetic rock currents', 'Migrating whale pods'],
    correctAnswer: 'Rebounding ocean swells',
    explanation: 'Навигаторы читали отражение волн от островов: "read subtle ocean swells rebounding off distant islands".',
  },
];

export interface ReadingPassage {
  id: string;
  label: string;
  sourceRef: string;
  title: string;
  subtitle: string;
  paragraphs: Array<{ id: string; label: string; text: string }>;
}

export interface ReadingQuestion {
  id: string;
  passageId: string;
  type: 'tfng' | 'mcq' | 'gap_fill';
  prompt: string;
  options?: string[];
  correctAnswer: string;
  acceptableAnswers?: string[];
  evidenceParagraph: string;
  explanation: string;
}

export const READING_PASSAGES: ReadingPassage[] = [
  {
    id: 'p1',
    label: 'Passage 1',
    sourceRef: 'Cambridge IELTS 17 • Test 2',
    title: 'The Architecture of Vertical Farming',
    subtitle: 'How controlled-environment agriculture is reshaping urban food supply chains.',
    paragraphs: [
      {
        id: 'p1-a',
        label: 'A',
        text: 'As global urban populations expand, conventional open-field agriculture faces mounting pressure from unpredictable rainfall, soil degradation, and long-distance refrigerated transport. Vertical farming—the practice of cultivating crops in vertically stacked layers indoors—has emerged as a targeted response rather than a wholesale replacement for traditional grain production.',
      },
      {
        id: 'p1-b',
        label: 'B',
        text: 'Inside modern hydroponic and aeroponic facilities, nutrient-rich water circulates in closed loops, reducing freshwater consumption by up to 95 percent compared with conventional irrigation. Because pests cannot easily penetrate sealed grow rooms, synthetic pesticides are virtually eliminated from daily operations.',
      },
      {
        id: 'p1-c',
        label: 'C',
        text: 'Nevertheless, energy expenditure remains the primary commercial bottleneck. Artificial light-emitting diodes (LEDs) and climate-control systems demand substantial electricity, meaning leafy greens and culinary herbs—fast-growing crops with high retail value—dominate indoor harvests, whereas staple crops such as wheat and rice remain economically unviable indoors.',
      },
      {
        id: 'p1-d',
        label: 'D',
        text: 'Several European municipalities have begun co-locating vertical farms next to data centres and industrial bakeries. By capturing waste heat expelled by servers or ovens, operators cut winter heating bills dramatically, turning urban infrastructure into mutually supportive energy ecosystems.',
      },
    ],
  },
  {
    id: 'p2',
    label: 'Passage 2',
    sourceRef: 'Cambridge IELTS 17 • Test 2',
    title: 'Confirmation Bias in Scientific Discovery',
    subtitle: 'Why empirical researchers design blind protocols to outsmart human intuition.',
    paragraphs: [
      {
        id: 'p2-a',
        label: 'A',
        text: 'Even rigorous scientists are not immune to cognitive shortcuts. Confirmation bias—the tendency to search for, interpret, and recall evidence in ways that affirm pre-existing hypotheses—frequently shapes how experimental anomalies are treated in the early stages of research.',
      },
      {
        id: 'p2-b',
        label: 'B',
        text: 'A classic illustration occurred in late nineteenth-century astronomy when several respected observers reported faint linear canals across the surface of Mars. Later high-resolution photography proved these patterns to be optical illusions created when the human eye bridged unrelated craters under poor atmospheric visibility.',
      },
      {
        id: 'p2-c',
        label: 'C',
        text: 'To counter such perceptual traps, contemporary clinical and particle physics trials rely on double-blind analysis and pre-registered protocols. In particle accelerators, for example, analysts often add a hidden artificial offset to measurement data until all statistical filters are locked, ensuring nobody can subtly nudge thresholds toward a hoped-for discovery.',
      },
    ],
  },
];

export const READING_QUESTIONS: ReadingQuestion[] = [
  {
    id: 'r-1',
    passageId: 'p1',
    type: 'tfng',
    prompt: 'Vertical farming is expected to completely replace traditional wheat and grain farming in the near future.',
    options: ['TRUE', 'FALSE', 'NOT GIVEN'],
    correctAnswer: 'FALSE',
    explanation: 'Параграф A прямо утверждает обратное: "a targeted response rather than a wholesale replacement for traditional grain production", а параграф C добавляет, что пшеница нерентабельна в помещениях.',
    evidenceParagraph: 'Paragraph A & C',
  },
  {
    id: 'r-2',
    passageId: 'p1',
    type: 'tfng',
    prompt: 'Closed-loop indoor farms can use up to 95% less freshwater than standard field irrigation.',
    options: ['TRUE', 'FALSE', 'NOT GIVEN'],
    correctAnswer: 'TRUE',
    explanation: 'В параграфе B указано: "reducing freshwater consumption by up to 95 percent compared with conventional irrigation".',
    evidenceParagraph: 'Paragraph B',
  },
  {
    id: 'r-3',
    passageId: 'p1',
    type: 'tfng',
    prompt: 'Consumers are generally willing to pay twice as much for pesticide-free indoor herbs.',
    options: ['TRUE', 'FALSE', 'NOT GIVEN'],
    correctAnswer: 'NOT GIVEN',
    explanation: 'В тексте говорится о высокой розничной цене трав (high retail value) и отказе от пестицидов, но не упоминается, готовы ли покупатели платить вдвое больше.',
    evidenceParagraph: 'Paragraph B & C',
  },
  {
    id: 'r-4',
    passageId: 'p1',
    type: 'gap_fill',
    prompt: 'Operators reduce winter heating expenses by capturing ________ heat from nearby data centres.',
    correctAnswer: 'waste',
    acceptableAnswers: ['waste'],
    explanation: 'Параграф D: "By capturing waste heat expelled by servers or ovens, operators cut winter heating bills dramatically."',
    evidenceParagraph: 'Paragraph D',
  },
  {
    id: 'r-5',
    passageId: 'p1',
    type: 'mcq',
    prompt: 'What is identified as the main commercial obstacle for vertical farming?',
    options: ['Shortage of urban land', 'High electricity costs for lighting and climate', 'Consumer distrust of hydroponics'],
    correctAnswer: 'High electricity costs for lighting and climate',
    explanation: 'Параграф C называет энергию главным барьером: "energy expenditure remains the primary commercial bottleneck".',
    evidenceParagraph: 'Paragraph C',
  },
  {
    id: 'r-6',
    passageId: 'p2',
    type: 'tfng',
    prompt: 'Confirmation bias only affects inexperienced researchers rather than senior scientists.',
    options: ['TRUE', 'FALSE', 'NOT GIVEN'],
    correctAnswer: 'FALSE',
    explanation: 'Параграф A подчеркивает: "Even rigorous scientists are not immune to cognitive shortcuts."',
    evidenceParagraph: 'Paragraph A',
  },
  {
    id: 'r-7',
    passageId: 'p2',
    type: 'tfng',
    prompt: 'Nineteenth-century observations of Martian canals were caused by optical illusions under poor viewing conditions.',
    options: ['TRUE', 'FALSE', 'NOT GIVEN'],
    correctAnswer: 'TRUE',
    explanation: 'Параграф B подтверждает: "optical illusions created when the human eye bridged unrelated craters under poor atmospheric visibility".',
    evidenceParagraph: 'Paragraph B',
  },
  {
    id: 'r-8',
    passageId: 'p2',
    type: 'tfng',
    prompt: 'Double-blind protocols were originally invented by nineteenth-century astronomers.',
    options: ['TRUE', 'FALSE', 'NOT GIVEN'],
    correctAnswer: 'NOT GIVEN',
    explanation: 'В тексте есть оба факта, но не сказано, кто именно и когда впервые изобрел double-blind протоколы.',
    evidenceParagraph: 'Paragraph B & C',
  },
  {
    id: 'r-9',
    passageId: 'p2',
    type: 'gap_fill',
    prompt: 'In particle physics, analysts add an artificial ________ to data until statistical filters are locked.',
    correctAnswer: 'offset',
    acceptableAnswers: ['offset'],
    explanation: 'Параграф C: "add a hidden artificial offset to measurement data until all statistical filters are locked".',
    evidenceParagraph: 'Paragraph C',
  },
  {
    id: 'r-10',
    passageId: 'p2',
    type: 'mcq',
    prompt: 'Why do particle physics teams lock statistical filters before revealing true offsets?',
    options: ['To speed up supercomputer calculations', 'To prevent unconscious bias in setting thresholds', 'To reduce laboratory electricity usage'],
    correctAnswer: 'To prevent unconscious bias in setting thresholds',
    explanation: 'Параграф C: "ensuring nobody can subtly nudge thresholds toward a hoped-for discovery".',
    evidenceParagraph: 'Paragraph C',
  },
];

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
      question: 'Do you currently work or study, and what aspect of your daily routine do you enjoy most?',
    },
    {
      id: 'sp-2',
      topic: 'Reading & Learning',
      question: 'Do you prefer reading printed books or digital articles when learning something new? Why?',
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
  },
  part3: [
    {
      id: 'sp-3',
      topic: 'Modern Learning Habits',
      question: 'In the age of instant digital tutorials, do you think people today have less patience for mastering difficult skills?',
    },
    {
      id: 'sp-4',
      topic: 'Education Systems',
      question: 'How should schools balance rapid technological literacy with deeper analytical thinking?',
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

  for (let w = 1; w <= totalWeeks; w++) {
    const startDay = (w - 1) * 7 + 1;
    const endDay = Math.min(w * 7, duration);
    const days = [];
    const sectionsCycle: SectionKey[] = [weakestSection, 'reading', 'writing', 'listening', 'speaking', weakestSection, 'reading'];

    for (let d = startDay; d <= endDay; d++) {
      const sec = sectionsCycle[(d - 1) % sectionsCycle.length];
      const book = cambridgePool[(d + w) % cambridgePool.length];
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

export function rawScoreToIeltsBand(correct: number, total: number): number {
  const scaled40 = Math.round((correct / Math.max(total, 1)) * 40);
  if (scaled40 >= 39) return 9.0;
  if (scaled40 >= 37) return 8.5;
  if (scaled40 >= 35) return 8.0;
  if (scaled40 >= 32) return 7.5;
  if (scaled40 >= 30) return 7.0;
  if (scaled40 >= 26) return 6.5;
  if (scaled40 >= 23) return 6.0;
  if (scaled40 >= 18) return 5.5;
  if (scaled40 >= 15) return 5.0;
  if (scaled40 >= 11) return 4.5;
  return 4.0;
}
