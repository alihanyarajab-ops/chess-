import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Dedicated v1beta audio client for Gemini 3.8 TTS (never exposed to browser)
const audioAi = process.env.GEMINI_API_KEY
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

interface VoicePersona {
  geminiVoice: 'Fenrir' | 'Charon' | 'Puck' | 'Kore' | 'Zephyr';
  baseStyleAr: string;
  baseStyleEn: string;
  langCodeAr: string;
  langCodeEn: string;
}

const VOICE_PERSONAS: Record<string, VoicePersona> = {
  // Flagship Studio Arabic Commentators
  'ar-derradji-legend': {
    geminiVoice: 'Fenrir',
    baseStyleAr:
      'Legendary Arabic sports commentator in the unforgettable dramatic style of Hafid Derradji — deep booming warm chest voice, natural human breathing, rising stadium passion, crisp expressive Arabic, zero robotic tone',
    baseStyleEn:
      'Electric stadium sports commentator with deep resonant voice, natural human breath, soaring dramatic rhythm, and authentic warmth',
    langCodeAr: 'ar-XA',
    langCodeEn: 'en-US',
  },
  'ar-SY-LaithNeural': {
    geminiVoice: 'Fenrir',
    baseStyleAr:
      'Passionate Levantine-Arabic broadcast commentator — rich resonant voice, lively human inflection, expressive pauses, authentic studio presence',
    baseStyleEn: 'Passionate broadcast analyst with rich natural warmth',
    langCodeAr: 'ar-XA',
    langCodeEn: 'en-US',
  },
  'ar-SA-HamedNeural': {
    geminiVoice: 'Charon',
    baseStyleAr:
      'Commanding, charismatic Gulf Arabic grandmaster commentator — calm gravitas that surges with thrill on big moves, authentic human phrasing and natural breath',
    baseStyleEn: 'Commanding, charismatic championship broadcaster with natural poise',
    langCodeAr: 'ar-XA',
    langCodeEn: 'en-GB',
  },
  'ar-EG-ShakirNeural': {
    geminiVoice: 'Puck',
    baseStyleAr:
      'Warm, witty, friendly Arabic club storyteller — smiling natural human tone, lively conversational rhythm, deeply engaging and never flat',
    baseStyleEn: 'Warm, friendly, smiling storyteller with lively conversational energy',
    langCodeAr: 'ar-XA',
    langCodeEn: 'en-US',
  },
  'ar-SA-ZariyahNeural': {
    geminiVoice: 'Kore',
    baseStyleAr:
      'Sharp, articulate, confident Arab female chess master — crystalline natural human voice, poised analytical warmth with real excitement on tactics',
    baseStyleEn: 'Sharp, articulate female chess analyst with natural warmth',
    langCodeAr: 'ar-XA',
    langCodeEn: 'en-US',
  },
  'ar-EG-SalmaNeural': {
    geminiVoice: 'Zephyr',
    baseStyleAr:
      'Encouraging, gentle, wise Arab female chess coach — soft human smile in the voice, clear teaching cadence, natural pauses and warmth',
    baseStyleEn: 'Encouraging, gentle female chess coach with soft natural cadence',
    langCodeAr: 'ar-XA',
    langCodeEn: 'en-US',
  },
  'ar-QA-MoazNeural': {
    geminiVoice: 'Charon',
    baseStyleAr: 'Calm, world-class grandmaster analyst with effortless confidence and human warmth',
    baseStyleEn: 'Calm Norwegian world champion style, understated dry wit and confidence',
    langCodeAr: 'ar-XA',
    langCodeEn: 'en-US',
  },
  'ar-AE-HamdanNeural': {
    geminiVoice: 'Puck',
    baseStyleAr: 'Fast, energetic, playful blitz chess streamer in lively natural Arabic',
    baseStyleEn: 'Fast, energetic, playful blitz chess streamer with authentic excitement',
    langCodeAr: 'ar-XA',
    langCodeEn: 'en-US',
  },
  'ar-JO-TaimNeural': {
    geminiVoice: 'Charon',
    baseStyleAr: 'Focused, thoughtful, deeply calm young world champion in expressive Arabic',
    baseStyleEn: 'Focused, humble, thoughtful young world champion',
    langCodeAr: 'ar-XA',
    langCodeEn: 'en-IN',
  },
  'ar-MA-JamalNeural': {
    geminiVoice: 'Fenrir',
    baseStyleAr: 'Dynamic, creative, fiery Maghrebi-flair Arabic commentator with magnetic warmth',
    baseStyleEn: 'Dynamic, creative prodigy speaking naturally and expressively',
    langCodeAr: 'ar-XA',
    langCodeEn: 'en-US',
  },
  // English personas
  'en-US-AndrewNeural': {
    geminiVoice: 'Fenrir',
    baseStyleAr: 'Passionate Arabic commentator with real stadium energy',
    baseStyleEn: 'Passionate, electric live chess commentator, authentic human emotion and breath',
    langCodeAr: 'ar-XA',
    langCodeEn: 'en-US',
  },
  'en-GB-RyanNeural': {
    geminiVoice: 'Charon',
    baseStyleAr: 'Authoritative Arabic broadcast voice',
    baseStyleEn: 'Distinguished British championship commentator, rich human timbre and subtle drama',
    langCodeAr: 'ar-XA',
    langCodeEn: 'en-GB',
  },
  'en-US-GuyNeural': {
    geminiVoice: 'Puck',
    baseStyleAr: 'Warm friendly Arabic voice',
    baseStyleEn: 'Warm, approachable American chess coach with conversational smiles',
    langCodeAr: 'ar-XA',
    langCodeEn: 'en-US',
  },
  'en-US-AriaNeural': {
    geminiVoice: 'Kore',
    baseStyleAr: 'Articulate female Arabic analyst',
    baseStyleEn: 'Articulate, insightful female chess analyst with natural human phrasing',
    langCodeAr: 'ar-XA',
    langCodeEn: 'en-US',
  },
  'en-IN-PrabhatNeural': {
    geminiVoice: 'Charon',
    baseStyleAr: 'Thoughtful calm Arabic analyst',
    baseStyleEn: 'Calm, focused championship grandmaster voice with authentic warmth',
    langCodeAr: 'ar-XA',
    langCodeEn: 'en-IN',
  },
  'fr-FR-HenriNeural': {
    geminiVoice: 'Fenrir',
    baseStyleAr: 'Creative dynamic Arabic voice',
    baseStyleEn: 'Creative, charismatic young grandmaster voice with lively pace',
    langCodeAr: 'ar-XA',
    langCodeEn: 'en-US',
  },
  'no-NO-FinnNeural': {
    geminiVoice: 'Charon',
    baseStyleAr: 'Calm confident Arabic voice',
    baseStyleEn: 'Calm, understated world champion voice with effortless confidence',
    langCodeAr: 'ar-XA',
    langCodeEn: 'en-US',
  },
};

function sanitizeText(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[<>&"']/g, ' ')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 480);
}

const FILE_AR: Record<string, string> = {
  a: 'إيه',
  b: 'بي',
  c: 'سي',
  d: 'دي',
  e: 'إي',
  f: 'إف',
  g: 'جي',
  h: 'إتش',
};

const DIGIT_AR: Record<string, string> = {
  '1': 'واحد',
  '2': 'اثنين',
  '3': 'ثلاثة',
  '4': 'أربعة',
  '5': 'خمسة',
  '6': 'ستة',
  '7': 'سبعة',
  '8': 'ثمانية',
};

const PIECE_SPEAK_AR: Record<string, string> = {
  K: 'الملك',
  Q: 'الوزير',
  R: 'القلعة',
  B: 'الفيل',
  N: 'الحصان',
};

// Converts robotic chess algebraic strings like "Nf3" / "Qxf7#" / "O-O" into natural spoken Arabic
function humanizeChessTextForSpeech(text: string, isArabic: boolean): string {
  if (!isArabic) {
    return text
      .replace(/\bO-O-O\b/g, 'castles queenside')
      .replace(/\bO-O\b/g, 'castles kingside')
      .replace(/#/g, ' checkmate')
      .replace(/\+/g, ' check');
  }

  let out = text
    .replace(/\bO-O-O\b/g, 'تبييت طويل')
    .replace(/\bO-O\b/g, 'تبييت قصير');

  // Replace standard SAN moves like Qxf7#, Nf3+, e4, cxd5
  out = out.replace(/\b([KQRBN])?([a-h])?([1-8])?(x)?([a-h])([1-8])(=([QRBN]))?([+#])?\b/g, (_m, piece, _disF, _disR, cap, file, rank, _eq, promo, check) => {
    const f = FILE_AR[file] || file;
    const r = DIGIT_AR[rank] || rank;
    const sq = `${f} ${r}`;
    const pName = piece ? PIECE_SPEAK_AR[piece] || '' : 'بيدق';
    const action = cap ? 'يأخذ' : 'إلى';
    const promoPart = promo ? ` وترقية إلى ${PIECE_SPEAK_AR[promo] || 'وزير'}` : '';
    const checkPart = check === '#' ? ' كش مات' : check === '+' ? ' كش' : '';
    return `${pName} ${action} ${sq}${promoPart}${checkPart}`;
  });

  // Also replace standalone square names like "f7", "e8"
  out = out.replace(/\b([a-h])([1-8])\b/g, (_m, f, r) => `${FILE_AR[f] || f} ${DIGIT_AR[r] || r}`);

  // Replace evaluation symbols cleanly
  out = out.replace(/([+-]\d+\.\d+)/g, (v) => v.replace('+', ' زائد ').replace('-', ' ناقص '));

  return out.replace(/\s+/g, ' ').trim();
}

function stripVocalTags(text: string): string {
  return text
    .replace(/<(breath|gasp|laugh|sigh|cheer)>/gi, '')
    .replace(/\|[^|]{1,12}\|/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function buildPerformanceScript(
  spokenText: string,
  excitement: 'calm' | 'tense' | 'excited' | 'legendary',
  isArabic: boolean,
  persona: VoicePersona
): { script: string; style: string; model: 'gemini-3.8-flash-tts' | 'gemini-3.8-flash-lite-tts' } {
  const baseStyle = isArabic ? persona.baseStyleAr : persona.baseStyleEn;

  if (excitement === 'legendary') {
    const tagged = `<gasp> ${spokenText}`;
    return {
      model: 'gemini-3.8-flash-tts',
      script: tagged,
      style: `${baseStyle}. Peak electrifying stadium climax! Authentic human breath and awe, warm soaring chest voice, expressive dramatic rhythm, thrilled joy and wonder — sound 100% like a real flesh-and-blood commentator in the booth, never synthetic or flat.`,
    };
  }
  if (excitement === 'excited') {
    const tagged = `<breath> ${spokenText}`;
    return {
      model: 'gemini-3.8-flash-tts',
      script: tagged,
      style: `${baseStyle}. High energy and thrilling live momentum, spontaneous human surprise, vivid pitch inflection, warm natural breath, completely authentic and alive.`,
    };
  }
  if (excitement === 'tense') {
    return {
      model: 'gemini-3.8-flash-tts',
      script: `<breath> ${spokenText}`,
      style: `${baseStyle}. Suspenseful and gripping live analysis, building genuine tension with natural human micro-pauses and focused warmth.`,
    };
  }
  return {
    model: 'gemini-3.8-flash-lite-tts',
    script: spokenText,
    style: `${baseStyle}. Relaxed, warm, genuinely human conversational storytelling with natural breathing and a subtle smile in the voice.`,
  };
}

interface CacheEntry {
  buf: Buffer;
  contentType: string;
  engine: string;
  expiresAt: number;
}

const ttsCache = new Map<string, CacheEntry>();
const CACHE_TTL_MS = 1000 * 60 * 60; // 1 hour
const MAX_CACHE_ENTRIES = 220;

function storeCache(key: string, entry: CacheEntry) {
  if (ttsCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = ttsCache.keys().next().value;
    if (oldestKey) ttsCache.delete(oldestKey);
  }
  ttsCache.set(key, entry);
}

const geminiCooldownUntil = new Map<string, number>();

function isModelCoolingDown(model: string): boolean {
  const until = geminiCooldownUntil.get(model);
  if (!until) return false;
  if (Date.now() >= until) {
    geminiCooldownUntil.delete(model);
    return false;
  }
  return true;
}

function noteModelError(model: string, err: unknown) {
  const msg = err instanceof Error ? err.message : String(err);
  if (/per day|daily/i.test(msg)) {
    // Daily quota exhausted — cool down for 30m so we don't spam failed calls
    geminiCooldownUntil.set(model, Date.now() + 1000 * 60 * 30);
    console.warn(`[TTS] ${model} hit daily quota — using fallback human voice.`);
  } else if (/429|rate limit|quota|resource_exhausted/i.test(msg)) {
    // Free-tier per-minute limit (e.g. 3 RPM) — parse retry hint or wait 45s
    const retryMatch = msg.match(/retry in (\d+)s/i);
    const waitSec = retryMatch ? Math.min(120, Math.max(15, parseInt(retryMatch[1], 10))) : 45;
    geminiCooldownUntil.set(model, Date.now() + waitSec * 1000);
    console.warn(`[TTS] ${model} hit RPM limit — cooling down ${waitSec}s.`);
  } else if (/timeout/i.test(msg)) {
    geminiCooldownUntil.set(model, Date.now() + 1000 * 30);
    console.warn(`[TTS] ${model} timed out — cooling down 30s.`);
  } else {
    console.warn(`[TTS] ${model} skipped:`, msg);
  }
}

async function callGeminiTtsModel(
  targetModel: 'gemini-3.8-flash-tts' | 'gemini-3.8-flash-lite-tts',
  script: string,
  style: string,
  language: string,
  voice: VoicePersona['geminiVoice'],
  timeoutMs: number
): Promise<{ buf: Buffer; contentType: string; engine: string }> {
  if (!audioAi) {
    throw new Error('Gemini audio client unavailable');
  }
  if (isModelCoolingDown(targetModel)) {
    throw new Error(`${targetModel} cooling down after 429`);
  }
  const interaction = await Promise.race([
    audioAi.interactions.create({
      model: targetModel,
      input: [
        {
          type: 'text',
          text: script,
          annotations: [
            {
              type: 'speech_metadata',
              style,
            },
          ],
        },
      ],
      response_format: { type: 'audio' },
      generation_config: {
        speech_config: [
          {
            language,
            voice,
          },
        ],
      },
      store: false,
    }),
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error(`${targetModel} timeout after ${timeoutMs}ms`)), timeoutMs)
    ),
  ]);

  const b64 = interaction.output_audio?.data;
  if (!b64) {
    throw new Error(`${targetModel} returned empty audio`);
  }
  const buf = Buffer.from(b64, 'base64');
  if (buf.length <= 200) {
    throw new Error(`${targetModel} returned invalid short audio`);
  }
  return {
    buf,
    contentType: interaction.output_audio?.mime_type || 'audio/wav',
    engine: targetModel,
  };
}

async function synthesizeWithGemini(
  spokenText: string,
  persona: VoicePersona,
  isArabic: boolean,
  excitement: 'calm' | 'tense' | 'excited' | 'legendary'
): Promise<{ buf: Buffer; contentType: string; engine: string } | null> {
  if (!audioAi) return null;

  const { script, style } = buildPerformanceScript(
    spokenText,
    excitement,
    isArabic,
    persona
  );
  const language = isArabic ? persona.langCodeAr : persona.langCodeEn;
  const plainFallbackScript = stripVocalTags(spokenText);

  // Use gemini-3.8-flash-lite-tts as primary live human voice (larger free-tier quota & fast),
  // reserving flagship gemini-3.8-flash-tts (10/day free tier) exclusively for legendary moments.
  const orderedModels: Array<'gemini-3.8-flash-tts' | 'gemini-3.8-flash-lite-tts'> =
    excitement === 'legendary'
      ? ['gemini-3.8-flash-tts', 'gemini-3.8-flash-lite-tts']
      : ['gemini-3.8-flash-lite-tts'];

  const candidates = orderedModels.filter((m) => !isModelCoolingDown(m));
  if (candidates.length === 0) return null;

  for (const targetModel of candidates) {
    try {
      const safeScript = targetModel === 'gemini-3.8-flash-tts' ? script : plainFallbackScript;
      const timeoutMs = targetModel === 'gemini-3.8-flash-tts' ? 9500 : 7500;
      return await callGeminiTtsModel(
        targetModel,
        safeScript,
        style,
        language,
        persona.geminiVoice,
        timeoutMs
      );
    } catch (err) {
      noteModelError(targetModel, err);
    }
  }
  return null;
}


async function handleTtsRequest(
  rawText: unknown,
  rawVoice: unknown,
  rawLang: unknown,
  rawExcitement: unknown,
  res: express.Response
) {
  const cleanText = sanitizeText(rawText);
  if (!cleanText) {
    return res.status(400).json({ error: 'Text is required' });
  }

  const isArabic =
    rawLang === 'ar' ||
    (rawLang !== 'en' && /[\u0600-\u06FF]/.test(cleanText));

  const voiceKey = typeof rawVoice === 'string' && VOICE_PERSONAS[rawVoice.trim()]
    ? rawVoice.trim()
    : isArabic
    ? 'ar-derradji-legend'
    : 'en-US-AndrewNeural';

  const excitement: 'calm' | 'tense' | 'excited' | 'legendary' =
    rawExcitement === 'legendary' ||
    rawExcitement === 'excited' ||
    rawExcitement === 'tense' ||
    rawExcitement === 'calm'
      ? rawExcitement
      : cleanText.includes('!!') || cleanText.includes('يا الله') || cleanText.includes('مات')
      ? 'legendary'
      : cleanText.includes('!') || cleanText.includes('كش')
      ? 'excited'
      : 'calm';

  const spokenText = humanizeChessTextForSpeech(cleanText, isArabic);
  const cacheKey = `${voiceKey}|${isArabic ? 'ar' : 'en'}|${excitement}|${spokenText}`;

  const cached = ttsCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    res.setHeader('Content-Type', cached.contentType);
    res.setHeader('X-Voice-Engine', cached.engine);
    res.setHeader('Cache-Control', 'public, max-age=3600');
    return res.send(cached.buf);
  }

  const persona = VOICE_PERSONAS[voiceKey];

  // Tier 1: Genuine Human Studio Voice (Gemini 3.8 TTS — zero Google Translate robotic voice!)
  const geminiResult = await synthesizeWithGemini(spokenText, persona, isArabic, excitement);
  if (geminiResult) {
    storeCache(cacheKey, { ...geminiResult, expiresAt: Date.now() + CACHE_TTL_MS });
    res.setHeader('Content-Type', geminiResult.contentType);
    res.setHeader('X-Voice-Engine', geminiResult.engine);
    res.setHeader('Cache-Control', 'public, max-age=3600');
    return res.send(geminiResult.buf);
  }

  // Never fall back to robotic Google Translate TTS — let client seamlessly play
  // the real studio-mastered local Gemini 3.8 MP3 clips instead.
  return res.status(503).json({
    error: 'Live human voice quota cooling down — using local studio clips',
    fallback: 'local_studio_clip',
  });
}

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'arabchess-studio-tts', studioVoice: Boolean(audioAi) });
  });

  app.get('/api/tts/voices', (_req, res) => {
    res.json({
      voices: Object.keys(VOICE_PERSONAS),
      studioVoiceEnabled: Boolean(audioAi),
    });
  });

  app.post('/api/tts', async (req, res) => {
    try {
      await handleTtsRequest(
        req.body?.text,
        req.body?.voice,
        req.body?.lang,
        req.body?.excitement,
        res
      );
    } catch (err) {
      return res.status(503).json({
        error: err instanceof Error ? err.message : 'TTS failed',
        fallback: 'speechSynthesis',
      });
    }
  });

  app.get('/api/tts', async (req, res) => {
    try {
      await handleTtsRequest(
        req.query?.text,
        req.query?.voice,
        req.query?.lang,
        req.query?.excitement,
        res
      );
    } catch (err) {
      return res.status(503).json({
        error: err instanceof Error ? err.message : 'TTS failed',
        fallback: 'speechSynthesis',
      });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`ArabChess Arena server listening on http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
