import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '1mb' }));

interface ChatMessageInput {
  role: 'user' | 'assistant';
  text: string;
}

interface SectionSummaryInput {
  title: string;
  shortName?: string;
  percent: number;
  doneCount: number;
  totalCount: number;
  samplePendingGoals?: string[];
}

interface MentorChatBody {
  message?: string;
  history?: ChatMessageInput[];
  overallPercent?: number;
  totalGoals?: number;
  doneGoals?: number;
  sections?: SectionSummaryInput[];
}

const getAIClient = () => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
};

const extractErrorMessage = (error: unknown): { status: number; message: string } => {
  const errObj = error as { status?: number; code?: number; message?: string };
  const rawMsg = String(errObj?.message || '');
  const status = Number(errObj?.status || errObj?.code || 500);

  if (rawMsg.includes('API_KEY_INVALID') || rawMsg.includes('PERMISSION_DENIED') || status === 401 || status === 403) {
    return {
      status: 403,
      message: 'এআই গাইড ব্যবহারের API কী যাচাই করা যায়নি। অনুগ্রহ করে Settings > Secrets প্যানেলে API কী পরীক্ষা করুন।',
    };
  }
  if (rawMsg.includes('RESOURCE_EXHAUSTED') || status === 429) {
    return {
      status: 429,
      message: 'এ মুহূর্তে অনুরোধের সীমা পূর্ণ হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন অথবা Settings > Secrets থেকে পেইড API কী নির্বাচন করুন।',
    };
  }
  if (rawMsg.includes('NOT_FOUND') || status === 404) {
    return {
      status: 404,
      message: 'নির্ধারিত এআই মডেলটি পাওয়া যায়নি। কিছুক্ষণ পর আবার চেষ্টা করুন।',
    };
  }
  return {
    status: status >= 400 && status < 600 ? status : 500,
    message: 'গাইডের উত্তর আনতে সমস্যা হয়েছে। অনুগ্রহ করে একটু পর আবার চেষ্টা করুন।',
  };
};

app.post('/api/mentor/chat', async (req, res) => {
  try {
    const body = (req.body || {}) as MentorChatBody;
    const message = typeof body.message === 'string' ? body.message.trim() : '';

    if (!message) {
      res.status(400).json({ error: 'অনুগ্রহ করে আপনার প্রশ্নটি লিখুন।' });
      return;
    }

    if (message.length > 2000) {
      res.status(400).json({ error: 'প্রশ্নটি একটু সংক্ষিপ্ত করে লিখুন (সর্বোচ্চ ২০০০ অক্ষর)।' });
      return;
    }

    const ai = getAIClient();
    if (!ai) {
      res.status(503).json({
        error: 'এআই গাইড এখনো সক্রিয় হয়নি। Settings > Secrets প্যানেলে GEMINI_API_KEY সেট করুন।',
      });
      return;
    }

    const overallPercent = Number.isFinite(body.overallPercent) ? Math.min(100, Math.max(0, Math.round(body.overallPercent!))) : 0;
    const totalGoals = Number.isFinite(body.totalGoals) ? Math.max(0, Math.round(body.totalGoals!)) : 0;
    const doneGoals = Number.isFinite(body.doneGoals) ? Math.max(0, Math.round(body.doneGoals!)) : 0;

    const sectionLines = Array.isArray(body.sections)
      ? body.sections.slice(0, 12).map((sec, idx) => {
          const title = String(sec?.shortName || sec?.title || '').slice(0, 80);
          const pct = Number.isFinite(sec?.percent) ? Math.round(sec.percent) : 0;
          const done = Number.isFinite(sec?.doneCount) ? Math.round(sec.doneCount) : 0;
          const total = Number.isFinite(sec?.totalCount) ? Math.round(sec.totalCount) : 0;
          const pending = Array.isArray(sec?.samplePendingGoals)
            ? sec.samplePendingGoals.slice(0, 3).map((g) => String(g).slice(0, 100)).join('; ')
            : '';
          return `${idx + 1}. ${title}: ${pct}% (${done}/${total})${pending ? ` | পরবর্তী কাজ: ${pending}` : ''}`;
        }).join('\n')
      : '';

    const systemInstruction = `তুমি "সাইফুল ইসলাম রিফাত"-এর ব্যক্তিগত, প্রজ্ঞাপূর্ণ, সহানুভূতিশীল ও বাস্তববাদী বাংলা মেন্টর ও গাইড।
তার জীবন-লক্ষ্যের মূল ক্ষেত্রগুলো হলো: আন্তর্জাতিক মানের ইসলামী আলেম ও গবেষক, লেখক ও সাহিত্যিক, হাফেজ ও ক্বারি, বহুমুখী কণ্ঠশিল্পী ও সুরস্রষ্টা (হামদ, নাত, গজল, নাশিদ), শিক্ষক ও বক্তা, এবং ভাষা-প্রযুক্তিতে দক্ষ ব্যক্তিত্ব।

তার বর্তমান অগ্রগতির সারাংশ:
- সামগ্রিক অগ্রগতি: ${overallPercent}% (${doneGoals}/${totalGoals}টি ধাপ সম্পন্ন)
${sectionLines ? sectionLines : ''}

তোমার নির্দেশনা:
1. সর্বদা মার্জিত, স্পষ্ট, আন্তরিক ও প্রমিত বাংলায় উত্তর দাও।
2. উত্তর হবে বাস্তবসম্মত, ধাপে ধাপে অনুসরণযোগ্য এবং অপ্রয়োজনীয় বাড়াবাড়ি বা দীর্ঘ ভূমিকা ছাড়া সংক্ষিপ্ত ও কার্যকর।
3. কখনোই সব লক্ষ্য একসাথে করতে বলবে না; বরং অগ্রাধিকার, ছোট দৈনিক রুটিন, ধারাবাহিকতা ও সঠিক উস্তাদ/মেন্টর নির্বাচনের পরামর্শ দাও।
4. প্রাসঙ্গিক হলে নির্ভরযোগ্য কিতাব, অনুশীলন পদ্ধতি, সময়-বিভাজন (Time Blocking) এবং বাস্তব জীবনে কীভাবে একজন দক্ষ উস্তাদ/ক্বারি/সম্পাদক/ভোকাল কোচের তত্ত্বাবধানে শিখবে তা উল্লেখ করো।
5. ধর্মীয় বিষয়ে বিনয় ও সতর্কতার সাথে পরামর্শ দাও; চূড়ান্ত ফতোয়ার ক্ষেত্রে যোগ্য মুফতি ও প্রাতিষ্ঠানিক উস্তাদের শরণাপন্ন হতে বলো।`;

    const safeHistory = Array.isArray(body.history)
      ? body.history
          .slice(-10)
          .filter(
            (m): m is ChatMessageInput =>
              Boolean(m) &&
              (m.role === 'user' || m.role === 'assistant') &&
              typeof m.text === 'string' &&
              m.text.trim().length > 0
          )
          .map((m) => `${m.role === 'user' ? 'ব্যবহারকারী' : 'গাইড'}: ${m.text.trim().slice(0, 1500)}`)
      : [];

    const combinedPrompt = safeHistory.length > 0
      ? `পূর্ববর্তী কথোপকথন:\n${safeHistory.join('\n\n')}\n\nবর্তমান প্রশ্ন:\nব্যবহারকারী: ${message}\n\nগাইড হিসেবে উপযুক্ত, সংক্ষিপ্ত ও বাস্তবসম্মত বাংলা উত্তর দাও।`
      : message;

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: combinedPrompt,
      system_instruction: systemInstruction,
      generation_config: {
        thinking_level: 'low',
      },
      store: false,
    });

    const reply = interaction.output_text?.trim();
    if (!reply) {
      res.status(502).json({ error: 'এই মুহূর্তে কোনো উত্তর তৈরি করা যায়নি। আবার চেষ্টা করুন।' });
      return;
    }

    res.json({ reply });
  } catch (error) {
    console.error('Mentor chat error:', error);
    const { status, message } = extractErrorMessage(error);
    res.status(status).json({ error: message });
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });

    app.get('/@vite/client', async (_req, res, next) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (!result?.code) {
          next();
          return;
        }
        const patched = result.code
          .replace(/await wsTransport\.connect\(handlers\);/g, 'return;')
          .replace(/await wsTransport\.disconnect\(\);/g, 'return;')
          .replace(/wsTransport\.send\(data\);/g, 'return;');
        res.type('application/javascript').send(patched);
      } catch (err) {
        next(err);
      }
    });

    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.use((req, res, next) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
