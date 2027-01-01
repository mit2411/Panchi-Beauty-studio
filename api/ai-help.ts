import { GoogleGenAI } from '@google/genai';

interface ApiRequest {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  body?: unknown;
}

interface ApiResponse {
  status: (code: number) => ApiResponse;
  json: (payload: unknown) => void;
}

interface HistoryItem {
  role: 'user' | 'assistant';
  text: string;
}

interface CompactService {
  id: string;
  name: string;
  category: string;
  price: number;
  originalPrice?: number;
  discountPercent?: number;
  description?: string;
}

type ActionKey =
  | 'booking'
  | 'outstation'
  | 'services'
  | 'gallery'
  | 'reviews'
  | 'my_bookings'
  | 'about'
  | 'whatsapp'
  | 'call'
  | 'maps'
  | 'youtube'
  | 'facebook'
  | 'instagram';

const ALLOWED_ACTIONS = new Set<ActionKey>([
  'booking',
  'outstation',
  'services',
  'gallery',
  'reviews',
  'my_bookings',
  'about',
  'whatsapp',
  'call',
  'maps',
  'youtube',
  'facebook',
  'instagram',
]);

const LANGUAGE_LABELS: Record<string, string> = {
  auto: 'Auto-detect (reply in the exact same language, script, and style as the user message)',
  en: 'English',
  hi: 'Hindi (Devanagari script — हिन्दी)',
  hinglish: 'Hinglish (Hindi written in English/Roman letters, friendly Indian tone)',
  gu: 'Gujarati (Gujarati script — ગુજરાતી)',
  gujlish: 'Gujlish (Gujarati written in English/Roman letters, warm friendly tone)',
  mr: 'Marathi (Devanagari script — मराठी)',
  pa: 'Punjabi (Gurmukhi script — ਪੰਜਾਬੀ)',
  ta: 'Tamil (தமிழ்)',
  te: 'Telugu (తెలుగు)',
  bn: 'Bengali (বাংলা)',
  ur: 'Urdu (اردو)',
};

const STUDIO_FACTS = `
Studio Name: Panchi Beauty Studio
Location / Address: Panchi Beauty Studio, 1 423 1, Shala Pol, Kachhiyawad, Godhra, Godhra-389001, Gujarat
Timings: Open Daily (including Sundays), 10:00 AM to 8:00 PM IST
Phone / WhatsApp: +91 8511284869
Official Email: panchibridalstudio@gmail.com
Google Rating: 4.3 stars
Social Media:
- Instagram: @yogu_makeup__artist
- YouTube: @panchybeautystudiogodhra5800
- Facebook: Panchi Beauty Studio official page

Booking & Policy Facts:
- Booking online takes under 1 minute: Sign in with email, pick "Studio Visit (Godhra)" or "Long-Distance Marriage Makeup", choose services, date & 30-minute time slot (10:00 AM – 8:00 PM), and submit.
- Strict confirmation email flow: When a customer submits a booking, no email is sent to the owner or customer right away. Only when the Studio Owner reviews and clicks Confirm does the customer receive 1 confirmation email with Booking ID and Invoice number.
- Customers can view, download A4 luxury PDF invoices, and cancel pending/confirmed bookings in "My Bookings" (/my-bookings). To shift/reschedule a time slot, call or WhatsApp +91 8511284869.
- Long-Distance / Outstation wedding bookings: Our team travels across Gujarat (Halol, Dahod, Lunawada, Vadodara, Ahmedabad, Panchmahal & nearby towns). CRITICAL RULE: NEVER invent, quote, or estimate any online rupee price for Outstation/Long-Distance bookings — always explain that outstation charges are customized on call/WhatsApp based on venue, dates, and team requirements.
- Studio owner / admin / database portals live quietly in the bottom footer — never share or guess private passwords.
- Terminology rule: Prefer words like "wedding", "marriage", "party", or "studio" instead of the word "bridal" (except when mentioning the exact email address panchibridalstudio@gmail.com).
`.trim();

function parseBody(req: ApiRequest): Record<string, unknown> | null {
  if (typeof req.body === 'string') {
    try {
      const parsed = JSON.parse(req.body);
      return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
    } catch {
      return null;
    }
  }
  if (req.body && typeof req.body === 'object') {
    return req.body as Record<string, unknown>;
  }
  return {};
}

function sanitizeServices(raw: unknown): CompactService[] {
  if (!Array.isArray(raw)) return [];
  const list: CompactService[] = [];
  for (const item of raw.slice(0, 160)) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const id = String(obj.id ?? '').trim().slice(0, 80);
    const name = String(obj.name ?? '').trim().slice(0, 120);
    const category = String(obj.category ?? '').trim().slice(0, 80);
    const price = Number(obj.price ?? 0);
    if (!id || !name || !Number.isFinite(price)) continue;
    const originalPrice = Number(obj.originalPrice ?? 0);
    const discountPercent = Number(obj.discountPercent ?? 0);
    const description = String(obj.description ?? '').trim().slice(0, 140);
    list.push({
      id,
      name,
      category,
      price: Math.max(0, Math.round(price)),
      ...(Number.isFinite(originalPrice) && originalPrice > price
        ? { originalPrice: Math.round(originalPrice) }
        : {}),
      ...(Number.isFinite(discountPercent) && discountPercent > 0
        ? { discountPercent: Math.round(discountPercent) }
        : {}),
      ...(description ? { description } : {}),
    });
  }
  return list;
}

function sanitizeHistory(raw: unknown): HistoryItem[] {
  if (!Array.isArray(raw)) return [];
  const out: HistoryItem[] = [];
  for (const item of raw.slice(-10)) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const role = obj.role === 'assistant' ? 'assistant' : obj.role === 'user' ? 'user' : null;
    const text = String(obj.text ?? '').trim().slice(0, 1200);
    if (!role || !text) continue;
    out.push({ role, text });
  }
  return out;
}

function buildCatalogSummary(services: CompactService[]): string {
  if (services.length === 0) return 'No live service menu provided.';
  const discounted = services.filter((s) => (s.discountPercent ?? 0) > 0);
  const lines = services.map((s) => {
    const offer =
      (s.discountPercent ?? 0) > 0 && s.originalPrice
        ? ` [OFFER: ${s.discountPercent}% OFF, was ₹${s.originalPrice}]`
        : (s.discountPercent ?? 0) > 0
          ? ` [OFFER: ${s.discountPercent}% OFF]`
          : '';
    return `- id="${s.id}" | ${s.category} | ${s.name} | ₹${s.price} onwards${offer}`;
  });
  return `Active Live Offers Count: ${discounted.length}\nTotal Services: ${services.length}\n${lines.join('\n')}`;
}

function cleanApiKey(raw: string | undefined): string {
  let val = (raw || '')
    .replace(/[\u200B-\u200D\uFEFF\r\n\t]/g, '')
    .trim();
  // Strip accidental "ENV_NAME=..." prefix if pasted into the value field
  val = val
    .replace(/^(GROQ_API_KEY|OPENROUTER_API_KEY|GEMINI_API_KEY|GOOGLE_API_KEY)\s*=\s*/i, '')
    .trim();
  // Strip wrapping quotes or backticks
  while (
    val.length >= 2 &&
    ((val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'")) ||
      (val.startsWith('`') && val.endsWith('`')))
  ) {
    val = val.slice(1, -1).trim();
  }
  return val.replace(/\s+/g, '');
}

function isPlaceholderKey(val: string): boolean {
  return !val || /^(your|replace|example|paste|test|dummy)/i.test(val) || val.length < 20;
}

function redactSecrets(text: string): string {
  return text
    .replace(/gsk_[0-9A-Za-z_-]{6,}/g, '[redacted-key]')
    .replace(/sk-or-[0-9A-Za-z_-]{6,}/g, '[redacted-key]')
    .replace(/sk-[0-9A-Za-z_-]{10,}/g, '[redacted-key]')
    .replace(/AIza[0-9A-Za-z_-]{6,}/g, '[redacted-key]')
    .replace(/AQ\.[0-9A-Za-z_-]{6,}/g, '[redacted-key]')
    .replace(/(key=)[^&\s"']+/gi, '$1[redacted]');
}

function extractApiErrorDetail(err: unknown): { status: number | null; message: string } {
  const errObj = (err && typeof err === 'object' ? err : {}) as Record<string, unknown>;
  const directStatus = typeof errObj.status === 'number' ? errObj.status : null;
  let rawMessage =
    err instanceof Error
      ? err.message
      : typeof errObj.message === 'string'
        ? errObj.message
        : String(err ?? 'AI service error');

  // Unwrap JSON error envelopes thrown inside message strings
  const trimmed = rawMessage.trim();
  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    try {
      const parsed = JSON.parse(trimmed) as {
        error?: { code?: number; status?: string; message?: string };
      };
      if (parsed?.error?.message) {
        const prefix = parsed.error.status ? `${parsed.error.status}: ` : '';
        rawMessage = `${prefix}${parsed.error.message}`;
        const code = typeof parsed.error.code === 'number' ? parsed.error.code : directStatus;
        return { status: code ?? null, message: redactSecrets(rawMessage).slice(0, 220) };
      }
    } catch {
      // Keep original rawMessage
    }
  }

  return { status: directStatus, message: redactSecrets(rawMessage).slice(0, 220) };
}

function stripJsonFence(text: string): string {
  const trimmed = text.trim();
  const match = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  if (match && match[1]) return match[1].trim();
  return trimmed;
}

interface ProviderConfig {
  id: 'groq' | 'openrouter' | 'gemini';
  envName: string;
  apiKey: string;
}

class ProviderHttpError extends Error {
  status: number | null;
  constructor(message: string, status: number | null) {
    super(message);
    this.name = 'ProviderHttpError';
    this.status = status;
  }
}

async function callOpenAICompatibleChat(params: {
  url: string;
  apiKey: string;
  model: string;
  systemInstruction: string;
  history: HistoryItem[];
  message: string;
  headers?: Record<string, string>;
  extraBody?: Record<string, unknown>;
}): Promise<string> {
  const messages = [
    { role: 'system', content: params.systemInstruction },
    ...params.history.map((h) => ({
      role: h.role === 'assistant' ? 'assistant' : 'user',
      content: h.text,
    })),
    { role: 'user', content: params.message },
  ];

  const resp = await fetch(params.url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${params.apiKey}`,
      ...(params.headers || {}),
    },
    body: JSON.stringify({
      model: params.model,
      messages,
      ...(params.extraBody || {}),
    }),
  });

  const rawBody = await resp.text();
  if (!resp.ok) {
    let errText = rawBody;
    try {
      const parsed = JSON.parse(rawBody) as {
        error?: { message?: string; code?: string | number };
      };
      if (parsed?.error?.message) {
        errText = parsed.error.message;
      }
    } catch {
      // keep rawBody
    }
    throw new ProviderHttpError(redactSecrets(errText || `HTTP ${resp.status}`).slice(0, 220), resp.status);
  }

  let data: {
    choices?: Array<{ message?: { content?: string | Array<{ type?: string; text?: string }> } }>;
  } = {};
  try {
    data = JSON.parse(rawBody) as typeof data;
  } catch {
    throw new ProviderHttpError('Provider returned invalid JSON.', 502);
  }

  const content = data.choices?.[0]?.message?.content;
  if (typeof content === 'string') return content.trim();
  if (Array.isArray(content)) {
    return content
      .map((part) => (typeof part?.text === 'string' ? part.text : ''))
      .join('')
      .trim();
  }
  return '';
}

async function runGroq(params: {
  apiKey: string;
  systemInstruction: string;
  history: HistoryItem[];
  message: string;
}): Promise<string> {
  const customModel = cleanApiKey(process.env.GROQ_MODEL);
  const candidates = customModel
    ? [customModel]
    : ['openai/gpt-oss-120b', 'openai/gpt-oss-20b'];

  let lastErr: unknown;
  for (const model of candidates) {
    try {
      const text = await callOpenAICompatibleChat({
        url: 'https://api.groq.com/openai/v1/chat/completions',
        apiKey: params.apiKey,
        model,
        systemInstruction: params.systemInstruction,
        history: params.history,
        message: params.message,
        extraBody: {
          response_format: { type: 'json_object' },
          reasoning_effort: 'low',
          max_completion_tokens: 1800,
          temperature: 0.4,
        },
      });
      if (text) return text;
      lastErr = new ProviderHttpError('Groq returned an empty response.', 502);
    } catch (err) {
      lastErr = err;
      const { status, message } = extractApiErrorDetail(err);
      const canTryFallback =
        candidates.length > 1 &&
        (status === 404 ||
          status === 429 ||
          status === 400 ||
          /model|decommissioned|not_found|rate_limit/i.test(message));
      if (!canTryFallback) throw err;
    }
  }
  throw lastErr;
}

async function runOpenRouter(params: {
  apiKey: string;
  systemInstruction: string;
  history: HistoryItem[];
  message: string;
  referer: string;
}): Promise<string> {
  const model = cleanApiKey(process.env.OPENROUTER_MODEL) || 'openrouter/free';
  return callOpenAICompatibleChat({
    url: 'https://openrouter.ai/api/v1/chat/completions',
    apiKey: params.apiKey,
    model,
    systemInstruction: params.systemInstruction,
    history: params.history,
    message: params.message,
    headers: {
      'HTTP-Referer': params.referer,
      'X-Title': 'Panchi Beauty Studio',
    },
    extraBody: {
      max_tokens: 1200,
      temperature: 0.4,
    },
  });
}

function formatProviderError(
  provider: ProviderConfig,
  status: number | null,
  detail: string
): { httpStatus: number; message: string } {
  const lower = detail.toLowerCase();

  if (status === 429 || lower.includes('429') || lower.includes('resource_exhausted') || lower.includes('rate limit') || lower.includes('quota')) {
    return {
      httpStatus: 429,
      message: `AI rate limit reached on ${provider.envName}. Please try again shortly. (${detail})`,
    };
  }

  if (status === 401 || lower.includes('invalid api key') || lower.includes('invalid_api_key') || lower.includes('unauthorized')) {
    return {
      httpStatus: 502,
      message: `${provider.envName} was rejected as invalid. Double-check the full key (no quotes or spaces) in Vercel Environment Variables and redeploy.`,
    };
  }

  if (provider.id === 'gemini') {
    if (lower.includes('reported as leaked')) {
      return {
        httpStatus: 502,
        message: `Google disabled this ${provider.envName} because it was reported as leaked. Add a free GROQ_API_KEY (console.groq.com/keys) or OPENROUTER_API_KEY (openrouter.ai/keys) in Vercel Environment Variables and redeploy.`,
      };
    }
    if (lower.includes('api_key_http_referrer_blocked') || lower.includes('referer')) {
      return {
        httpStatus: 502,
        message: `${provider.envName} has HTTP Referrer restrictions enabled, which blocks server calls from Vercel. Set restrictions to "None" or add a free GROQ_API_KEY / OPENROUTER_API_KEY and redeploy.`,
      };
    }
    if (lower.includes('service_disabled') || lower.includes('has not been used in project')) {
      return {
        httpStatus: 502,
        message: `Generative Language API is disabled on the project linked to ${provider.envName}. Enable it or use a free GROQ_API_KEY / OPENROUTER_API_KEY and redeploy.`,
      };
    }
    if (lower.includes('api_key_invalid') || lower.includes('api key not valid')) {
      return {
        httpStatus: 502,
        message: `${provider.envName} was rejected as invalid by Google. Double-check the key or add a free GROQ_API_KEY / OPENROUTER_API_KEY and redeploy.`,
      };
    }
    if (lower.includes('free tier is not available')) {
      return {
        httpStatus: 502,
        message: `Gemini free tier is disabled for the Google project linked to ${provider.envName}. Add a free GROQ_API_KEY (console.groq.com/keys) or OPENROUTER_API_KEY (openrouter.ai/keys) in Vercel Environment Variables and redeploy.`,
      };
    }
    if (status === 403 || lower.includes('403') || lower.includes('permission_denied')) {
      return {
        httpStatus: 502,
        message: `Google denied access for ${provider.envName} (${detail || '403 PERMISSION_DENIED'}). You can switch to free GROQ_API_KEY or OPENROUTER_API_KEY in Vercel and redeploy.`,
      };
    }
  }

  return {
    httpStatus: 502,
    message: `Unable to get AI reply from ${provider.envName} right now: ${detail}`,
  };
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const groqKey = cleanApiKey(process.env.GROQ_API_KEY);
  const openRouterKey = cleanApiKey(process.env.OPENROUTER_API_KEY);
  const rawGeminiPrimary = process.env.GEMINI_API_KEY;
  const rawGeminiFallback = process.env.GOOGLE_API_KEY;
  const geminiKey = cleanApiKey(rawGeminiPrimary) || cleanApiKey(rawGeminiFallback);
  const geminiEnvName = cleanApiKey(rawGeminiPrimary) ? 'GEMINI_API_KEY' : 'GOOGLE_API_KEY';

  const providers: ProviderConfig[] = [];
  if (groqKey && !isPlaceholderKey(groqKey)) {
    providers.push({ id: 'groq', envName: 'GROQ_API_KEY', apiKey: groqKey });
  }
  if (openRouterKey && !isPlaceholderKey(openRouterKey)) {
    providers.push({ id: 'openrouter', envName: 'OPENROUTER_API_KEY', apiKey: openRouterKey });
  }
  if (geminiKey && !isPlaceholderKey(geminiKey)) {
    providers.push({ id: 'gemini', envName: geminiEnvName, apiKey: geminiKey });
  }

  if (providers.length === 0) {
    return res.status(503).json({
      error:
        'AI assistant is not configured yet. Add a free GROQ_API_KEY (console.groq.com/keys) or OPENROUTER_API_KEY (openrouter.ai/keys) — no credit card required — in Vercel Environment Variables and redeploy.',
    });
  }

  const body = parseBody(req);
  if (!body) {
    return res.status(400).json({ error: 'Invalid JSON request body.' });
  }

  const message = String(body.message || '').trim().slice(0, 1200);
  if (!message) {
    return res.status(400).json({ error: 'Please type a question first.' });
  }

  const languageKey = String(body.language || 'auto').trim().toLowerCase();
  const languageDirective =
    LANGUAGE_LABELS[languageKey] || LANGUAGE_LABELS.auto;

  const history = sanitizeHistory(body.history);
  const services = sanitizeServices(body.services);
  const validServiceIds = new Set(services.map((s) => s.id));

  const userEmail = String(body.userEmail || '').trim().slice(0, 160);
  const userName = String(body.userName || '').trim().slice(0, 100);
  const hasUserEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(userEmail);

  const istNowLabel = (() => {
    try {
      const now = new Date();
      const timeStr = new Intl.DateTimeFormat('en-IN', {
        timeZone: 'Asia/Kolkata',
        weekday: 'short',
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
      }).format(now);
      const parts = new Intl.DateTimeFormat('en-IN', {
        timeZone: 'Asia/Kolkata',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }).formatToParts(now);
      const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? '12');
      const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? '0');
      const total = hour * 60 + minute;
      const openState = total >= 10 * 60 && total < 20 * 60 ? 'OPEN NOW' : 'CLOSED RIGHT NOW (opens 10:00 AM IST)';
      return `${timeStr} IST (${openState})`;
    } catch {
      return 'Open Daily 10:00 AM – 8:00 PM IST';
    }
  })();

  const authSummary = hasUserEmail
    ? `Logged-in Customer: ${userName ? `${userName} ` : ''}(${userEmail}). If they ask which email they are logged in with, tell them clearly: ${userEmail}.`
    : 'Logged-in Customer: Currently NOT signed in (guest). If they ask which email they are logged in with, politely tell them they are not signed in right now and suggest tapping Sign In.';

  const systemInstruction = `
You are the warm, knowledgeable, luxury studio concierge AI for Panchi Beauty Studio in Godhra, Gujarat.

MULTILINGUAL & STYLE RULES (VERY IMPORTANT):
- Preferred Language Mode: ${languageDirective}
- You understand EVERY world language and script fluently: English, Hindi (हिन्दी), Hinglish (Roman Hindi), Gujarati (ગુજરાતી), Gujlish (Roman Gujarati), Marathi, Punjabi, Tamil, Telugu, Bengali, Urdu, Arabic, French, Spanish, etc.
- If Preferred Language Mode is "Auto-detect", ALWAYS reply in the EXACT same language, script, and tone the user wrote in (unless they explicitly ask you to reply in a different language, e.g., "reply in Gujarati" or "english me batao").
- Adapt your answer format to whatever the user wants: short & direct if they ask quickly, detailed step-by-step if they ask to explain, bullet points or comparisons if they ask for recommendations, skincare/hair/makeup preparation tips, combo suggestions, etc.
- Be accurate, helpful, warm, and natural — never robotic, never dump huge walls of text when a clear concise answer works better.

CURRENT LIVE CONTEXT:
- Current Time: ${istNowLabel}
- ${authSummary}

${STUDIO_FACTS}

LIVE STUDIO SERVICE MENU & OFFERS:
${buildCatalogSummary(services)}

OUTPUT CONTRACT:
Return strict JSON matching the provided schema:
- "reply": Your full answer in the target language/script. Use simple line breaks and "•" bullets when helpful. Do not wrap in markdown code fences.
- "matchedServiceIds": Up to 4 exact "id" strings from the Live Studio Service Menu above ONLY when directly relevant to the user's question (e.g., prices, offers, recommendations). Otherwise return [].
- "suggestedActions": Up to 3 action keys strictly from: booking, outstation, services, gallery, reviews, my_bookings, about, whatsapp, call, maps, youtube, facebook, instagram.
- "followUps": 2 to 3 short, natural follow-up question chips (max 5 words each) written in the EXACT same language/script as "reply".
`.trim();

  const interactionInput =
    history.length > 0
      ? [
          'Recent conversation context:',
          ...history.map((h) => `${h.role === 'user' ? 'Customer' : 'Concierge'}: ${h.text}`),
          '',
          `Customer's latest message: ${message}`,
        ].join('\n')
      : message;

  const vercelUrl = (process.env.VERCEL_URL || '').trim();
  const siteReferer = vercelUrl
    ? vercelUrl.startsWith('http')
      ? vercelUrl
      : `https://${vercelUrl}`
    : 'https://panchibeautystudio.vercel.app';

  const runGemini = async (apiKey: string): Promise<string> => {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });

    const createRequest = () =>
      ai.interactions.create({
        model: 'gemini-helium',
        input: interactionInput,
        system_instruction: systemInstruction,
        generation_config: {
          thinking_level: 'low',
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              reply: { type: 'string' },
              matchedServiceIds: {
                type: 'array',
                items: { type: 'string' },
              },
              suggestedActions: {
                type: 'array',
                items: { type: 'string' },
              },
              followUps: {
                type: 'array',
                items: { type: 'string' },
              },
            },
            required: ['reply', 'matchedServiceIds', 'suggestedActions', 'followUps'],
          },
        },
        store: false,
      });

    let interaction;
    try {
      interaction = await createRequest();
    } catch (firstErr) {
      const { status, message: firstMsg } = extractApiErrorDetail(firstErr);
      const isTransient =
        status === 500 ||
        status === 503 ||
        status === 504 ||
        /unavailable|deadline_exceeded|internal|timeout/i.test(firstMsg);
      if (!isTransient) throw firstErr;
      await new Promise((resolve) => setTimeout(resolve, 650));
      interaction = await createRequest();
    }

    return (interaction.output_text || '').trim();
  };

  let rawText = '';
  let lastFailure: { provider: ProviderConfig; status: number | null; message: string } | null = null;

  for (const provider of providers) {
    try {
      if (provider.id === 'groq') {
        rawText = await runGroq({
          apiKey: provider.apiKey,
          systemInstruction,
          history,
          message,
        });
      } else if (provider.id === 'openrouter') {
        rawText = await runOpenRouter({
          apiKey: provider.apiKey,
          systemInstruction,
          history,
          message,
          referer: siteReferer,
        });
      } else {
        rawText = await runGemini(provider.apiKey);
      }
      if (rawText.trim()) break;
      lastFailure = {
        provider,
        status: 502,
        message: 'The AI assistant returned an empty response.',
      };
    } catch (err) {
      const { status, message: detail } = extractApiErrorDetail(err);
      lastFailure = { provider, status, message: detail };
    }
  }

  rawText = rawText.trim();
  if (!rawText) {
    if (lastFailure) {
      const formatted = formatProviderError(
        lastFailure.provider,
        lastFailure.status,
        lastFailure.message
      );
      return res.status(formatted.httpStatus).json({ error: formatted.message });
    }
    return res.status(502).json({
      error: 'The AI assistant returned an empty response. Please try asking again.',
    });
  }

  const jsonCandidate = stripJsonFence(rawText);
  let parsed: {
    reply?: unknown;
    matchedServiceIds?: unknown;
    suggestedActions?: unknown;
    followUps?: unknown;
  } = {};

  try {
    parsed = JSON.parse(jsonCandidate) as typeof parsed;
  } catch {
    // If model output plain text instead of JSON, still return the clean answer
    return res.status(200).json({
      reply: jsonCandidate,
      matchedServiceIds: [],
      suggestedActions: [],
      followUps: [],
    });
  }

  const reply = String(parsed.reply || '').trim();
  if (!reply) {
    return res.status(502).json({
      error: 'Unable to read AI reply. Please try asking again.',
    });
  }

  const matchedServiceIds = Array.isArray(parsed.matchedServiceIds)
    ? Array.from(
        new Set(
          parsed.matchedServiceIds
            .map((x) => String(x || '').trim())
            .filter((id) => validServiceIds.has(id))
        )
      ).slice(0, 4)
    : [];

  const suggestedActions = Array.isArray(parsed.suggestedActions)
    ? Array.from(
        new Set(
          parsed.suggestedActions
            .map((x) => String(x || '').trim().toLowerCase() as ActionKey)
            .filter((k) => ALLOWED_ACTIONS.has(k))
        )
      ).slice(0, 3)
    : [];

  const followUps = Array.isArray(parsed.followUps)
    ? parsed.followUps
        .map((x) => String(x || '').trim())
        .filter((t) => t.length > 0 && t.length <= 60)
        .slice(0, 3)
    : [];

  return res.status(200).json({
    reply,
    matchedServiceIds,
    suggestedActions,
    followUps,
  });
}
