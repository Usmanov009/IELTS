import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI, Type } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '2mb' }));

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

app.post('/api/evaluate-writing', async (req, res) => {
  try {
    const { task1Prompt, task1Text, task2Prompt, task2Text, targetBand } = req.body as {
      task1Prompt?: string;
      task1Text?: string;
      task2Prompt?: string;
      task2Text?: string;
      targetBand?: string;
    };

    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'GEMINI_API_KEY не настроен на сервере. Добавьте ключ в Settings > Secrets для AI-оценки.',
      });
    }

    const prompt = `
Ты — сертифицированный экзаменатор IELTS Academic Writing.
Целевой балл студента: ${targetBand || '6.5'}.

TASK 1 PROMPT:
${task1Prompt || 'N/A'}

CANDIDATE TASK 1 RESPONSE:
${task1Text || '(No response submitted)'}

TASK 2 PROMPT:
${task2Prompt || 'N/A'}

CANDIDATE TASK 2 RESPONSE:
${task2Text || '(No response submitted)'}

Оцени работу строго по официальным дескрипторам IELTS Writing (шаг 0.5, от 3.0 до 9.0):
- TA (Task Achievement / Response)
- CC (Coherence and Cohesion)
- LR (Lexical Resource)
- GRA (Grammatical Range and Accuracy)

Дай конструктивный, предметный разбор на русском языке (с цитированием конкретных английских фраз кандидата).
Также выдели до 3 конкретных ошибок (grammar/lexical/structure) с исправленными вариантами уровня Band 7.0+ для занесения в банк ошибок.
`.trim();

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            overallBand: { type: Type.NUMBER },
            ta: { type: Type.NUMBER },
            cc: { type: Type.NUMBER },
            lr: { type: Type.NUMBER },
            gra: { type: Type.NUMBER },
            summary: { type: Type.STRING },
            strengths: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            improvements: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            rewrittenExamples: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  original: { type: Type.STRING },
                  improved: { type: Type.STRING },
                  explanation: { type: Type.STRING },
                },
              },
            },
          },
          required: ['overallBand', 'ta', 'cc', 'lr', 'gra', 'summary', 'strengths', 'improvements', 'rewrittenExamples'],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim());
    return res.json(parsed);
  } catch (error) {
    console.error('Writing evaluation error:', error);
    const message = error instanceof Error ? error.message : 'Ошибка оценки Writing';
    return res.status(500).json({ error: message });
  }
});

app.post('/api/evaluate-speaking', async (req, res) => {
  try {
    const { transcript, targetBand } = req.body as {
      transcript: Array<{ part: string; question: string; answer: string }>;
      targetBand?: string;
    };

    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'GEMINI_API_KEY не настроен на сервере. Добавьте ключ в Settings > Secrets для AI-оценки.',
      });
    }

    const formatted = (transcript || [])
      .map((item, idx) => `[${idx + 1}. ${item.part}]\nExaminer: ${item.question}\nCandidate: ${item.answer || '(No answer)'}`)
      .join('\n\n');

    const prompt = `
Ты — сертифицированный экзаменатор IELTS Speaking.
Целевой балл студента: ${targetBand || '6.5'}.

ТРАНСКРИПТ ЭКЗАМЕНА:
${formatted}

Оцени устные ответы по 4 официальным критериям IELTS Speaking (шаг 0.5, от 3.0 до 9.0):
- fluency (Fluency and Coherence)
- lexical (Lexical Resource)
- grammar (Grammatical Range and Accuracy)
- pronunciationNote (Оценка темпа, связности и произношения/структуры по тексту)

Дай краткий итоговый вердикт на русском языке, 2–3 сильные стороны, 2–3 рекомендации и до 3 примеров улучшения речи (оригинал -> уровень Band 7.5+ -> пояснение на русском).
`.trim();

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            overallBand: { type: Type.NUMBER },
            fluency: { type: Type.NUMBER },
            lexical: { type: Type.NUMBER },
            grammar: { type: Type.NUMBER },
            pronunciationScore: { type: Type.NUMBER },
            summary: { type: Type.STRING },
            strengths: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            improvements: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            upgradedPhrases: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  original: { type: Type.STRING },
                  improved: { type: Type.STRING },
                  explanation: { type: Type.STRING },
                },
              },
            },
          },
          required: [
            'overallBand',
            'fluency',
            'lexical',
            'grammar',
            'pronunciationScore',
            'summary',
            'strengths',
            'improvements',
            'upgradedPhrases',
          ],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim());
    return res.json(parsed);
  } catch (error) {
    console.error('Speaking evaluation error:', error);
    const message = error instanceof Error ? error.message : 'Ошибка оценки Speaking';
    return res.status(500).json({ error: message });
  }
});

app.post('/api/speaking-followup', async (req, res) => {
  try {
    const { topic, lastAnswer, part } = req.body as {
      topic: string;
      lastAnswer: string;
      part: string;
    };

    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'GEMINI_API_KEY не настроен на сервере.',
      });
    }

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `You are an IELTS Speaking Examiner conducting ${part} on the topic "${topic}". The candidate just said: "${lastAnswer}". Ask ONE concise, natural IELTS examiner follow-up question in English (max 22 words). Return only the question text.`,
    });

    return res.json({ question: (response.text ?? '').trim() });
  } catch (error) {
    console.error('Speaking followup error:', error);
    const message = error instanceof Error ? error.message : 'Ошибка генерации вопроса';
    return res.status(500).json({ error: message });
  }
});

async function startServer() {
  const port = Number(process.env.PORT) || 3000;

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`IELTS AI Simulator server running on http://0.0.0.0:${port}`);
  });
}

startServer();
