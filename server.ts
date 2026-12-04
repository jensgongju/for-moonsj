import 'dotenv/config';
import { GoogleGenAI } from '@google/genai';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MAX_CACHE_ENTRIES = 600;

// Dedicated Gemini TTS client (requires apiVersion: "v1beta" on @google/genai >= 3.0.0)
const ttsAi = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

const wavCache = new Map<string, string>();
const inFlightTts = new Map<string, Promise<string>>();

async function generateKoreanTtsWav(text: string): Promise<string> {
  if (!ttsAi) {
    throw Object.assign(new Error('GEMINI_API_KEY is not configured on the server.'), {
      statusCode: 503,
      code: 'API_KEY_MISSING',
    });
  }

  const cached = wavCache.get(text);
  if (cached) {
    return cached;
  }

  const existingFlight = inFlightTts.get(text);
  if (existingFlight) {
    return existingFlight;
  }

  const isSingleSyllable = text.length <= 2;
  const style = isSingleSyllable
    ? 'Pronounce this single Korean syllable with crystal-clear, distinct consonant and vowel articulation, short natural length, and no extra words.'
    : 'Read this Korean text clearly, naturally, and articulately with distinct syllable pronunciation.';

  const flightPromise = (async () => {
    const response = await ttsAi.models.generateContent({
      model: 'gemini-3.8-flash-lite-tts',
      contents: [
        {
          role: 'user',
          parts: [
            {
              text,
              speechMetadata: {
                style,
              },
            },
          ],
        },
      ],
      config: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: 'Kore' },
          },
        },
      },
    });

    const base64Audio =
      response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;

    if (!base64Audio) {
      throw Object.assign(new Error('TTS model returned no audio data.'), {
        statusCode: 502,
        code: 'EMPTY_AUDIO_RESPONSE',
      });
    }

    if (wavCache.size >= MAX_CACHE_ENTRIES) {
      const oldestKey = wavCache.keys().next().value;
      if (oldestKey !== undefined) {
        wavCache.delete(oldestKey);
      }
    }
    wavCache.set(text, base64Audio);
    return base64Audio;
  })();

  inFlightTts.set(text, flightPromise);
  try {
    return await flightPromise;
  } finally {
    inFlightTts.delete(text);
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/tts/status', (_req, res) => {
    res.json({ ready: Boolean(ttsAi), cachedCount: wavCache.size });
  });

  app.post('/api/tts', async (req, res) => {
    const rawText = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    if (!rawText || rawText.length > 200) {
      res.status(400).json({
        error: '유효한 한국어 텍스트(1~200자)가 필요합니다.',
        code: 'INVALID_TEXT',
      });
      return;
    }

    try {
      const audioBase64 = await generateKoreanTtsWav(rawText);
      res.json({ audioBase64, mimeType: 'audio/wav' });
    } catch (err: unknown) {
      const errorObj = err as { statusCode?: number; status?: number; code?: string; message?: string };
      const status = errorObj.statusCode || errorObj.status || 500;
      const message = errorObj.message || '음성 생성 중 오류가 발생했습니다.';
      res.status(status).json({
        error: message,
        code: errorObj.code || 'TTS_GENERATION_FAILED',
      });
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
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`VocalKey server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
