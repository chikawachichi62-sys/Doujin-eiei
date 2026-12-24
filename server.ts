import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const MODEL_ID = 'gemini-helium';

interface GlossaryInput {
  sourceTerm: string;
  targetTranslation: string;
  category?: string;
  nuanceNote?: string;
}

interface CharacterInput {
  name: string;
  firstPerson?: string;
  secondPerson?: string;
  speechStyle?: string;
}

const TONE_LABELS: Record<string, string> = {
  natural_casual: 'Natural conversational everyday manga dialogue (ภาษาพูดมังงะลื่นไหล เป็นธรรมชาติ ไม่แข็งทื่อ)',
  expressive_doujin: 'Expressive indie doujinshi dialogue with emotional rhythm, natural Thai particles (นะ, ล่ะ, เถอะ, สิ, ดิ), and lively nuance',
  dramatic_fantasy: 'Dramatic fantasy / action manga tone with evocative phrasing and epic word choice',
  polite_literary: 'Polite, nuanced, lyrical literary tone for slice-of-life or emotional scenes',
  raw_slang: 'Punchy colloquial youth slang, cheeky teasing, and raw casual speech',
};

const LANG_LABELS: Record<string, string> = {
  ja: 'Japanese',
  ko: 'Korean',
  zh: 'Chinese',
  en: 'English',
  th: 'Thai',
};

function buildContextBlock(params: {
  sourceLang?: string;
  targetLang?: string;
  readingOrder?: string;
  translationTone?: string;
  worldContext?: string;
  recentDialogueContext?: string;
  characters?: CharacterInput[];
  glossaryTerms?: GlossaryInput[];
}): string {
  const srcName = LANG_LABELS[params.sourceLang || 'ja'] || 'Japanese';
  const tgtName = LANG_LABELS[params.targetLang || 'th'] || 'Thai';
  const toneDesc = TONE_LABELS[params.translationTone || 'expressive_doujin'] || TONE_LABELS.expressive_doujin;
  const orderDesc =
    params.readingOrder === 'ltr'
      ? 'Left-to-Right, Top-to-Bottom (Webtoon / Manhwa / Western comic order)'
      : 'Right-to-Left, Top-to-Bottom per panel (Traditional Japanese Manga / Doujinshi order)';

  const chars = (params.characters || [])
    .slice(0, 15)
    .map(
      (c) =>
        `- ${c.name}: 1st-person [${c.firstPerson || 'auto'}], 2nd-person [${c.secondPerson || 'auto'}], Style: ${c.speechStyle || 'natural'}`
    )
    .join('\n');

  const terms = (params.glossaryTerms || [])
    .slice(0, 45)
    .map(
      (t) =>
        `- "${t.sourceTerm}" => "${t.targetTranslation}"${t.category ? ` (${t.category})` : ''}${t.nuanceNote ? ` — ${t.nuanceNote.slice(0, 120)}` : ''}`
    )
    .join('\n');

  return [
    `Source Language: ${srcName}`,
    `Target Language: ${tgtName}`,
    `Manga Reading Order: ${orderDesc}`,
    `Localization Tone: ${toneDesc}`,
    params.worldContext ? `World & Relationship Context:\n${params.worldContext.slice(0, 1000)}` : '',
    params.recentDialogueContext
      ? `Previous Page Continuity Memory (keep pronouns, callbacks, and flow cohesive with this):\n${params.recentDialogueContext.slice(0, 1800)}`
      : '',
    chars ? `Character Speech & Pronoun Rules:\n${chars}` : '',
    terms ? `Specialized Doujin/Manga Glossary (ALWAYS prioritize these exact translations when the term appears):\n${terms}` : '',
  ]
    .filter(Boolean)
    .join('\n\n');
}

const GRAMMAR_SCHEMA = {
  type: 'object',
  properties: {
    literalTranslation: { type: 'string' },
    naturalTranslation: { type: 'string' },
    politenessLevel: { type: 'string' },
    mangaNuance: { type: 'string' },
    tokens: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          surface: { type: 'string' },
          reading: { type: 'string' },
          romaji: { type: 'string' },
          partOfSpeech: { type: 'string' },
          baseForm: { type: 'string' },
          meaning: { type: 'string' },
          grammarRole: { type: 'string' },
        },
        required: ['surface', 'reading', 'romaji', 'partOfSpeech', 'baseForm', 'meaning', 'grammarRole'],
      },
    },
    grammarPoints: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          pattern: { type: 'string' },
          title: { type: 'string' },
          explanation: { type: 'string' },
          casualVsPolite: { type: 'string' },
        },
        required: ['pattern', 'title', 'explanation', 'casualVsPolite'],
      },
    },
  },
  required: ['literalTranslation', 'naturalTranslation', 'politenessLevel', 'mangaNuance', 'tokens', 'grammarPoints'],
};

async function runWithRetry<T>(fn: () => Promise<T>, maxAttempts = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err: unknown) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isRetryable = msg.includes('429') || msg.includes('503') || msg.includes('500') || msg.includes('UNAVAILABLE');
      if (!isRetryable || attempt === maxAttempts) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 1000 * attempt));
    }
  }
  throw lastError;
}

function formatApiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('API_KEY_INVALID') || raw.includes('403') || raw.includes('PERMISSION_DENIED')) {
    return {
      status: 403,
      message: 'API key ไม่ถูกต้องหรือไม่มีสิทธิ์ใช้งาน กรุณาตรวจสอบใน Settings > Secrets',
    };
  }
  if (raw.includes('429') || raw.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message: 'โควต้าการใช้งาน Gemini API เต็มชั่วคราว กรุณารอสักครู่แล้วลองใหม่อีกครั้ง',
    };
  }
  return {
    status: 500,
    message: `เกิดข้อผิดพลาดในการประมวลผล AI: ${raw.slice(0, 260)}`,
  };
}

async function createApp() {
  const app = express();
  app.use(express.json({ limit: '16mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // 1. Automatic Manga OCR + Context-Aware Doujin Translation + Grammar Breakdown
  app.post('/api/manga/ocr-translate', async (req, res) => {
    try {
      const {
        imageBase64,
        mimeType = 'image/jpeg',
        sourceLang = 'ja',
        targetLang = 'th',
        readingOrder = 'rtl',
        translationTone = 'expressive_doujin',
        worldContext = '',
        recentDialogueContext = '',
        characters = [],
        glossaryTerms = [],
      } = req.body ?? {};

      if (!imageBase64 || typeof imageBase64 !== 'string') {
        res.status(400).json({ error: 'กรุณาอัปโหลดหรือเลือกภาพหน้ามังงะก่อนสแกน OCR' });
        return;
      }

      const cleanBase64 = imageBase64.replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, '');
      const contextBlock = buildContextBlock({
        sourceLang,
        targetLang,
        readingOrder,
        translationTone,
        worldContext,
        recentDialogueContext,
        characters,
        glossaryTerms,
      });

      const systemInstruction = `You are KomaLex, an elite Doujinshi & Manga OCR Reader, Thai Localization Editor, and Language Grammar Teacher.

CRITICAL RULES:
1. OCR ACCURACY: Read ALL text inside speech bubbles, thought bubbles, narration boxes, and clear SFX on this manga page. Handle vertical Japanese text (tategaki, read top-to-bottom, columns right-to-left) accurately with zero garbled characters.
2. PRECISE BOUNDING BOXES: For every detected text region, return tight normalized coordinates (ymin, xmin, ymax, xmax) from 0 to 1000 covering the interior text area inside the speech bubble (stay slightly inside the bubble's ink border so a white mask cleanly covers original text without erasing the black bubble outline).
3. MANGA READING ORDER: Number the bubbles sequentially (order: 1, 2, 3...) strictly following the requested reading order across panels.
4. FLUENT DOUJIN TRANSLATION: Translate cohesively as a single continuous scene in ${LANG_LABELS[targetLang] || 'Thai'}. Sound like an authentic, top-tier Thai manga/doujin publisher—natural rhythm, expressive emotional particles, character-consistent pronouns, NEVER robotic literal machine translation! Always apply matching Glossary Terms and Character Speech Rules.
5. GRAMMAR TEACHING: For each bubble, teach the grammar clearly in Thai (or target language): give word-by-word tokens (with furigana/reading, romaji, part of speech, dictionary base form, meaning, grammatical role) AND highlight key grammar points / spoken doujin contractions (e.g. 〜ったら, 〜ちゃダメ, 〜んだからねっ, 〜だぞ, 〜ってば).`;

      const prompt = `Analyze this manga/doujin page, detect every speech bubble/text region, transcribe the original text accurately, translate it fluently and cohesively using the context below, and provide a complete grammar breakdown for each bubble.

${contextBlock}

Return strictly valid JSON matching the requested schema.`;

      const interaction = await runWithRetry(() =>
        ai.interactions.create({
          model: MODEL_ID,
          system_instruction: systemInstruction,
          input: [
            {
              type: 'image',
              mime_type: mimeType,
              data: cleanBase64,
            },
            {
              type: 'text',
              text: prompt,
            },
          ],
          generation_config: {
            thinking_level: 'medium',
          },
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                pageSummary: {
                  type: 'string',
                  description: 'Short 1-2 sentence summary of what happens on this page for rolling context memory.',
                },
                bubbles: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      order: { type: 'integer' },
                      ymin: { type: 'number', description: 'Top coordinate 0-1000' },
                      xmin: { type: 'number', description: 'Left coordinate 0-1000' },
                      ymax: { type: 'number', description: 'Bottom coordinate 0-1000' },
                      xmax: { type: 'number', description: 'Right coordinate 0-1000' },
                      bubbleType: {
                        type: 'string',
                        enum: ['speech', 'thought', 'shout', 'narration', 'sfx'],
                      },
                      speaker: { type: 'string' },
                      originalText: { type: 'string' },
                      reading: { type: 'string' },
                      translatedText: { type: 'string' },
                      matchedTerms: {
                        type: 'array',
                        items: { type: 'string' },
                      },
                      grammar: GRAMMAR_SCHEMA,
                    },
                    required: [
                      'order',
                      'ymin',
                      'xmin',
                      'ymax',
                      'xmax',
                      'bubbleType',
                      'speaker',
                      'originalText',
                      'reading',
                      'translatedText',
                      'matchedTerms',
                      'grammar',
                    ],
                  },
                },
              },
              required: ['pageSummary', 'bubbles'],
            },
          },
        })
      );

      const rawJson = interaction.output_text?.trim();
      if (!rawJson) {
        res.status(502).json({ error: 'โมเดลไม่ได้ส่งผลลัพธ์กลับมา กรุณาลองใหม่อีกครั้ง' });
        return;
      }

      const parsed = JSON.parse(rawJson);
      res.json(parsed);
    } catch (err) {
      const formatted = formatApiError(err);
      console.error('OCR Translate Error:', err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 2. Re-translate a single bubble with updated text, speaker, or tone while preserving page flow
  app.post('/api/manga/retranslate-bubble', async (req, res) => {
    try {
      const {
        originalText = '',
        speaker = '',
        toneOverride,
        sourceLang = 'ja',
        targetLang = 'th',
        readingOrder = 'rtl',
        translationTone = 'expressive_doujin',
        worldContext = '',
        recentDialogueContext = '',
        characters = [],
        glossaryTerms = [],
        surroundingBubbles = [],
      } = req.body ?? {};

      if (!originalText.trim()) {
        res.status(400).json({ error: 'กรุณากรอกข้อความต้นฉบับก่อนแปลใหม่' });
        return;
      }

      const contextBlock = buildContextBlock({
        sourceLang,
        targetLang,
        readingOrder,
        translationTone: toneOverride || translationTone,
        worldContext,
        recentDialogueContext,
        characters,
        glossaryTerms,
      });

      const surroundingText = Array.isArray(surroundingBubbles) && surroundingBubbles.length > 0
        ? `Other bubbles on the same page (keep continuity & flow cohesive):\n${surroundingBubbles
            .slice(0, 12)
            .map((b: { order?: number; speaker?: string; originalText?: string; translatedText?: string }) =>
              `#${b.order ?? '?'} [${b.speaker || 'Unknown'}]: ${b.originalText || ''} -> ${b.translatedText || ''}`
            )
            .join('\n')}`
        : '';

      const interaction = await runWithRetry(() =>
        ai.interactions.create({
          model: MODEL_ID,
          system_instruction:
            'You are KomaLex, an expert Doujin/Manga Thai Localization Editor and Grammar Teacher. Produce fluent, natural manga dialogue matching the speaker, tone, glossary, and surrounding bubbles, along with an accurate grammar explanation in Thai.',
          input: `${contextBlock}\n\n${surroundingText}\n\nTarget Bubble to Translate & Explain:\nSpeaker: ${speaker || 'Auto-detect'}\nOriginal Text: ${originalText}\n\nReturn strictly valid JSON.`,
          generation_config: {
            thinking_level: 'low',
          },
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                reading: { type: 'string' },
                translatedText: { type: 'string' },
                matchedTerms: { type: 'array', items: { type: 'string' } },
                grammar: GRAMMAR_SCHEMA,
              },
              required: ['reading', 'translatedText', 'matchedTerms', 'grammar'],
            },
          },
        })
      );

      const rawJson = interaction.output_text?.trim();
      if (!rawJson) {
        res.status(502).json({ error: 'ไม่สามารถแปลช่องคำพูดใหม่ได้ในขณะนี้' });
        return;
      }

      res.json(JSON.parse(rawJson));
    } catch (err) {
      const formatted = formatApiError(err);
      console.error('Retranslate Bubble Error:', err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 3. Standalone Deep Grammar Tutor + Mini Quiz
  app.post('/api/grammar/analyze', async (req, res) => {
    try {
      const {
        sentence = '',
        sourceLang = 'ja',
        targetLang = 'th',
        worldContext = '',
        glossaryTerms = [],
      } = req.body ?? {};

      if (!sentence.trim()) {
        res.status(400).json({ error: 'กรุณากรอกประโยคที่ต้องการแปลและวิเคราะห์ไวยากรณ์' });
        return;
      }

      const contextBlock = buildContextBlock({
        sourceLang,
        targetLang,
        translationTone: 'expressive_doujin',
        worldContext,
        glossaryTerms,
      });

      const interaction = await runWithRetry(() =>
        ai.interactions.create({
          model: MODEL_ID,
          system_instruction:
            'You are KomaLex Grammar Sensei, specializing in teaching Japanese/Korean/Chinese/English grammar through real Manga & Doujinshi dialogue. Explain every word, particle, verb conjugation, spoken contraction, and emotional nuance clearly in Thai, and create 1 short interactive multiple-choice quiz question testing the learner on a key grammar point from this exact sentence.',
          input: `${contextBlock}\n\nSentence to translate and teach:\n${sentence.trim()}\n\nReturn strictly valid JSON.`,
          generation_config: {
            thinking_level: 'low',
          },
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                sourceSentence: { type: 'string' },
                reading: { type: 'string' },
                translatedSentence: { type: 'string' },
                literalTranslation: { type: 'string' },
                politenessLevel: { type: 'string' },
                mangaNuance: { type: 'string' },
                tokens: GRAMMAR_SCHEMA.properties.tokens,
                grammarPoints: GRAMMAR_SCHEMA.properties.grammarPoints,
                quiz: {
                  type: 'object',
                  properties: {
                    question: { type: 'string' },
                    options: {
                      type: 'array',
                      items: { type: 'string' },
                    },
                    correctIndex: { type: 'integer' },
                    explanation: { type: 'string' },
                  },
                  required: ['question', 'options', 'correctIndex', 'explanation'],
                },
              },
              required: [
                'sourceSentence',
                'reading',
                'translatedSentence',
                'literalTranslation',
                'politenessLevel',
                'mangaNuance',
                'tokens',
                'grammarPoints',
                'quiz',
              ],
            },
          },
        })
      );

      const rawJson = interaction.output_text?.trim();
      if (!rawJson) {
        res.status(502).json({ error: 'ไม่สามารถวิเคราะห์ไวยากรณ์ได้ในขณะนี้' });
        return;
      }

      res.json(JSON.parse(rawJson));
    } catch (err) {
      const formatted = formatApiError(err);
      console.error('Grammar Analyze Error:', err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`KomaLex Studio server running on http://0.0.0.0:${port}`);
  });
}

void createApp();
