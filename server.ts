import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI, Type } from '@google/genai';
import {
  buildReliablePracticePrompt,
  buildSpeakingEvaluationPrompt,
  buildSpeakingFollowupPrompt,
  buildWritingEvaluationPrompt,
  RELIABLE_PRACTICE_SYSTEM_PROMPT,
  SPEAKING_EXAMINER_SYSTEM_PROMPT,
  SPEAKING_FOLLOWUP_SYSTEM_PROMPT,
  WRITING_EXAMINER_SYSTEM_PROMPT,
} from './server/ieltsPrompts.ts';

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

    const wordCount = (txt?: string) => (txt?.trim() ? txt.trim().split(/\s+/).length : 0);
    const t1Words = wordCount(task1Text);
    const t2Words = wordCount(task2Text);

    const prompt = buildWritingEvaluationPrompt({
      task1Prompt: task1Prompt || 'N/A',
      task1Text: task1Text || '',
      t1Words,
      task2Prompt: task2Prompt || 'N/A',
      task2Text: task2Text || '',
      t2Words,
      targetBand: targetBand || '6.5',
    });

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction: WRITING_EXAMINER_SYSTEM_PROMPT,
        temperature: 0.2,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            overallBand: { type: Type.NUMBER },
            task1Band: { type: Type.NUMBER },
            task2Band: { type: Type.NUMBER },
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
          required: ['overallBand', 'task1Band', 'task2Band', 'ta', 'cc', 'lr', 'gra', 'summary', 'strengths', 'improvements', 'rewrittenExamples'],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim()) as {
      overallBand?: number;
      task1Band?: number;
      task2Band?: number;
    };
    if (typeof parsed.task1Band === 'number' && typeof parsed.task2Band === 'number') {
      const weighted = (parsed.task1Band + 2 * parsed.task2Band) / 3;
      parsed.overallBand = Math.round(weighted * 2) / 2;
    }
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

    const prompt = buildSpeakingEvaluationPrompt(formatted, targetBand || '6.5');

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction: SPEAKING_EXAMINER_SYSTEM_PROMPT,
        temperature: 0.2,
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

    const parsed = JSON.parse((response.text ?? '{}').trim()) as {
      overallBand?: number;
      fluency?: number;
      lexical?: number;
      grammar?: number;
      pronunciationScore?: number;
    };
    if (
      typeof parsed.fluency === 'number' &&
      typeof parsed.lexical === 'number' &&
      typeof parsed.grammar === 'number' &&
      typeof parsed.pronunciationScore === 'number'
    ) {
      const avg = (parsed.fluency + parsed.lexical + parsed.grammar + parsed.pronunciationScore) / 4;
      parsed.overallBand = Math.round(avg * 2) / 2;
    }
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
      contents: buildSpeakingFollowupPrompt(part, topic, lastAnswer),
      config: {
        systemInstruction: SPEAKING_FOLLOWUP_SYSTEM_PROMPT,
        temperature: 0.3,
      },
    });

    return res.json({ question: (response.text ?? '').trim() });
  } catch (error) {
    console.error('Speaking followup error:', error);
    const message = error instanceof Error ? error.message : 'Ошибка генерации вопроса';
    return res.status(500).json({ error: message });
  }
});

app.post('/api/generate-practice', async (req, res) => {
  try {
    const { section, topicHint } = req.body as {
      section?: 'reading' | 'writing' | 'speaking';
      topicHint?: string;
    };

    const targetSection = section === 'writing' || section === 'speaking' ? section : 'reading';
    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'GEMINI_API_KEY не настроен на сервере.',
      });
    }

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: buildReliablePracticePrompt(targetSection, topicHint),
      config: {
        systemInstruction: RELIABLE_PRACTICE_SYSTEM_PROMPT,
        temperature: 0.2,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            section: { type: Type.STRING },
            title: { type: Type.STRING },
            passageParagraphs: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  label: { type: Type.STRING },
                  text: { type: Type.STRING },
                },
              },
            },
            readingQuestions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  number: { type: Type.NUMBER },
                  type: { type: Type.STRING },
                  prompt: { type: Type.STRING },
                  correctAnswer: { type: Type.STRING },
                  evidenceQuote: { type: Type.STRING },
                  explanation: { type: Type.STRING },
                },
              },
            },
            writingPrompt: { type: Type.STRING },
            writingChecklist: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            collocations: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            speakingSet: {
              type: Type.OBJECT,
              properties: {
                part1Topic: { type: Type.STRING },
                part1Questions: { type: Type.ARRAY, items: { type: Type.STRING } },
                part2CueCard: { type: Type.STRING },
                part2Bullets: { type: Type.ARRAY, items: { type: Type.STRING } },
                part3Questions: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
            },
          },
          required: ['section', 'title'],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim()) as {
      section?: string;
      title?: string;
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
    };

    // Programmatic reliability check for Reading items:
    // Ensure gap_fill answers appear verbatim in the passage & evidenceQuote has grounding
    let verifiedCount = 0;
    let totalChecks = 0;
    if (targetSection === 'reading' && parsed.passageParagraphs && parsed.readingQuestions) {
      const fullPassage = parsed.passageParagraphs.map((p) => p.text).join(' ').toLowerCase();
      parsed.readingQuestions = parsed.readingQuestions.map((q) => {
        totalChecks += 1;
        const ans = (q.correctAnswer || '').trim();
        const isGap = q.type === 'gap_fill';
        const gapOk = !isGap || (ans.split(/\s+/).length === 1 && fullPassage.includes(ans.toLowerCase()));
        const quoteWords = (q.evidenceQuote || '')
          .toLowerCase()
          .split(/\s+/)
          .filter((w) => w.length > 3);
        const quoteOk =
          quoteWords.length === 0 ||
          quoteWords.filter((w) => fullPassage.includes(w)).length >= Math.ceil(quoteWords.length * 0.6);
        if (gapOk && quoteOk) verifiedCount += 1;
        return q;
      });
    }

    return res.json({
      ...parsed,
      verification: {
        verifiedCount,
        totalChecks,
        promptStandard: 'Cambridge IELTS Academic • Evidence-Grounded',
      },
    });
  } catch (error) {
    console.error('Practice generation error:', error);
    const message = error instanceof Error ? error.message : 'Ошибка генерации задания';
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
