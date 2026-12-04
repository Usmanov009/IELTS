export interface OfficialIeltsResource {
  id: string;
  provider: 'IDP IELTS' | 'British Council' | 'IELTS Official (ielts.org)' | 'Cambridge University Press';
  title: string;
  description: string;
  useCase: string;
  url: string;
  recommendedPreExam: boolean;
}

export const OFFICIAL_IELTS_RESOURCES: OfficialIeltsResource[] = [
  {
    id: 'ielts-org-samples',
    provider: 'IELTS Official (ielts.org)',
    title: 'Official IELTS Sample Test Questions (Academic L/R/W/S)',
    description:
      'Официальные задания прошлых и эталонных форматов от совместных партнёров IELTS (British Council, IDP, Cambridge) с аудиозаписями и ключами.',
    useCase: 'Обязательно за 1–2 недели до экзамена для калибровки реальной сложности.',
    url: 'https://www.ielts.org',
    recommendedPreExam: true,
  },
  {
    id: 'bc-ielts-ready',
    provider: 'British Council',
    title: 'British Council Take IELTS & IELTS Ready Mock Tests',
    description:
      'Бесплатные официальные тренировочные тесты British Council и симулятор компьютерного формата (Familiarisation Test).',
    useCase: 'Лучший выбор для финальной проверки тайминга на интерфейсе British Council.',
    url: 'https://takeielts.britishcouncil.org',
    recommendedPreExam: true,
  },
  {
    id: 'idp-official-prep',
    provider: 'IDP IELTS',
    title: 'IDP Official IELTS Free Practice Tests & Familiarisation',
    description:
      'Официальные пробные тесты IDP, образцы Writing с реальными баллами экзаменаторов и тест знакомства с CD-IELTS.',
    useCase: 'Рекомендуется перед сдачей в центре IDP для точного соответствия формату.',
    url: 'https://www.idp.com/global/ielts/prepare/free-practice-tests/',
    recommendedPreExam: true,
  },
  {
    id: 'cambridge-books',
    provider: 'Cambridge University Press',
    title: 'Cambridge IELTS 14–19 Authentic Examination Papers',
    description:
      'Единственные официальные сборники реальных экзаменационных вариантов прошлых лет от разработчиков тестов IELTS.',
    useCase: 'Главный источник для финальных 14 дней перед экзаменом (4 полных теста в каждой книге).',
    url: 'https://www.cambridge.org/gb/cambridgeenglish/catalog/exams/ielts',
    recommendedPreExam: true,
  },
];
