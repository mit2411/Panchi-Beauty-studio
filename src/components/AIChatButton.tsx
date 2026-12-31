import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowUpRight,
  Calculator,
  Calendar,
  Check,
  Clock,
  Copy,
  Globe,
  Mail,
  MapPin,
  MessageCircle,
  Mic,
  MicOff,
  Minus,
  Phone,
  Plus,
  RotateCcw,
  Search,
  Send,
  Sparkles,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { STUDIO, buildWhatsAppUrl, formatINR } from '../lib/constants';
import { SERVICE_CATEGORIES, StudioService } from '../lib/services';
import { useServices } from '../contexts/ServicesContext';
import { useAuth } from '../contexts/AuthContext';

type WidgetTab = 'chat' | 'rates' | 'estimate';

interface ChatAction {
  label: string;
  to?: string;
  href?: string;
  external?: boolean;
}

interface ChatMessage {
  id: number;
  sender: 'bot' | 'user';
  text: string;
  services?: StudioService[];
  actions?: ChatAction[];
  followUps?: string[];
  isError?: boolean;
  timestamp: string;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface BrowserSpeechRecognition {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => BrowserSpeechRecognition;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

function getISTTimeInfo(): { isOpen: boolean; label: string; shortTime: string } {
  try {
    const now = new Date();
    const parts = new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(now);
    const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? '12');
    const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? '0');
    const totalMinutes = hour * 60 + minute;
    const isOpen = totalMinutes >= 10 * 60 && totalMinutes < 20 * 60;
    const shortTime = new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    }).format(now);
    return {
      isOpen,
      label: isOpen ? 'Open Now · Closes 8 PM' : 'Closed · Opens 10 AM',
      shortTime,
    };
  } catch {
    return { isOpen: true, label: 'Open Daily · 10 AM – 8 PM', shortTime: '' };
  }
}

function getNowClock(): string {
  try {
    return new Intl.DateTimeFormat('en-IN', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    }).format(new Date());
  } catch {
    return '';
  }
}

const LANGUAGE_OPTIONS = [
  { code: 'auto', label: 'Any Language (Auto)', speechLang: 'en-IN' },
  { code: 'en', label: 'English', speechLang: 'en-IN' },
  { code: 'hi', label: 'हिन्दी (Hindi)', speechLang: 'hi-IN' },
  { code: 'hinglish', label: 'Hinglish', speechLang: 'hi-IN' },
  { code: 'gu', label: 'ગુજરાતી (Gujarati)', speechLang: 'gu-IN' },
  { code: 'gujlish', label: 'Gujlish', speechLang: 'gu-IN' },
  { code: 'mr', label: 'मराठी (Marathi)', speechLang: 'mr-IN' },
  { code: 'pa', label: 'ਪੰਜਾਬੀ (Punjabi)', speechLang: 'pa-IN' },
  { code: 'ta', label: 'தமிழ் (Tamil)', speechLang: 'ta-IN' },
  { code: 'te', label: 'తెలుగు (Telugu)', speechLang: 'te-IN' },
  { code: 'bn', label: 'বাংলা (Bengali)', speechLang: 'bn-IN' },
  { code: 'ur', label: 'اردو (Urdu)', speechLang: 'ur-PK' },
] as const;

const STARTER_PROMPTS = [
  'Current offers & discounts',
  'Makeup rates batao',
  'સ્ટુડિયો ટાઇમિંગ શું છે?',
  'Godhra location',
  'Outstation wedding',
  'How to book?',
];

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9+]+/g, ' ')
    .trim();
}

function mapActionKeyToChatAction(key: string): ChatAction | null {
  switch (key) {
    case 'booking':
      return { label: 'Book Appointment', to: '/booking' };
    case 'outstation':
      return { label: 'Outstation Request', to: '/booking?mode=outstation' };
    case 'services':
      return { label: 'All Services', to: '/services' };
    case 'gallery':
      return { label: 'View Gallery', to: '/gallery' };
    case 'reviews':
      return { label: 'Reviews', to: '/reviews' };
    case 'my_bookings':
      return { label: 'My Bookings', to: '/my-bookings' };
    case 'about':
      return { label: 'About Studio', to: '/about' };
    case 'whatsapp':
      return { label: 'WhatsApp Studio', href: buildWhatsAppUrl(), external: true };
    case 'call':
      return { label: `Call +91 ${STUDIO.phones[0]}`, href: `tel:+91${STUDIO.phones[0]}`, external: true };
    case 'maps':
      return { label: 'Google Maps', href: STUDIO.mapsLinkUrl, external: true };
    case 'youtube':
      return { label: 'YouTube', href: STUDIO.youtubeUrl, external: true };
    case 'facebook':
      return { label: 'Facebook', href: STUDIO.facebookUrl, external: true };
    case 'instagram':
      return { label: 'Instagram', href: STUDIO.instagramUrl, external: true };
    default:
      return null;
  }
}

function createWelcomeMessage(serviceCount: number, offerCount: number): ChatMessage {
  const offerNote =
    offerCount > 0
      ? ` ${offerCount} live ${offerCount === 1 ? 'offer is' : 'offers are'} active right now!`
      : '';
  return {
    id: 1,
    sender: 'bot',
    text: `Namaste! Welcome to ${STUDIO.name} (${STUDIO.googleRating}★ Google). Ask me anything in ANY language — English, हिन्दी, Hinglish, ગુજરાતી, Gujlish, मराठी & more — across ${serviceCount} live services.${offerNote}`,
    followUps:
      offerCount > 0
        ? ['Current offers & discounts', 'Makeup rates batao', 'સ્ટુડિયો ટાઇમિંગ શું છે?']
        : ['Makeup prices', 'Studio timings', 'Outstation wedding'],
    timestamp: getNowClock(),
  };
}

export function AIChatButton() {
  const { services } = useServices();
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<WidgetTab>('chat');
  const [language, setLanguage] = useState<string>('auto');
  const [input, setInput] = useState('');
  const [typing, setTyping] = useState(false);
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [listening, setListening] = useState(false);
  const [rateQuery, setRateQuery] = useState('');
  const [rateCategory, setRateCategory] = useState<string>('All');
  const [estimateQuery, setEstimateQuery] = useState('');
  const [selectedQty, setSelectedQty] = useState<Record<string, number>>({});

  const listRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const userEmail = user?.email?.trim() || '';
  const userName =
    user?.user_metadata && typeof user.user_metadata.full_name === 'string'
      ? user.user_metadata.full_name.trim()
      : '';

  const speechSupported = useMemo(() => Boolean(getSpeechRecognitionCtor()), []);
  const istInfo = useMemo(() => getISTTimeInfo(), [open]);
  const discountedServices = useMemo(
    () => services.filter((s) => (s.discountPercent ?? 0) > 0),
    [services]
  );

  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    createWelcomeMessage(services.length, discountedServices.length),
  ]);

  // Keep welcome message count accurate if custom services/discounts load after mount
  useEffect(() => {
    setMessages((prev) => {
      if (prev.length === 1 && prev[0].id === 1) {
        return [createWelcomeMessage(services.length, discountedServices.length)];
      }
      return prev;
    });
  }, [services.length, discountedServices.length]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
    };
  }, []);

  const scrollToBottom = () => {
    window.setTimeout(() => {
      listRef.current?.scrollTo({
        top: listRef.current.scrollHeight,
        behavior: 'smooth',
      });
    }, 45);
  };

  const sendQuestion = async (question: string) => {
    const trimmed = question.trim();
    if (!trimmed || typing) return;
    if (tab !== 'chat') setTab('chat');

    const now = Date.now();
    const recentHistory = messages
      .filter((m) => m.id !== 1 && !m.isError)
      .slice(-8)
      .map((m) => ({
        role: m.sender === 'user' ? ('user' as const) : ('assistant' as const),
        text: m.text,
      }));

    setMessages((prev) => [
      ...prev,
      { id: now, sender: 'user', text: trimmed, timestamp: getNowClock() },
    ]);
    setInput('');
    setTyping(true);
    scrollToBottom();

    try {
      const compactServices = services.slice(0, 150).map((s) => ({
        id: s.id,
        name: s.name,
        category: s.category,
        price: s.price,
        originalPrice: s.originalPrice,
        discountPercent: s.discountPercent,
        description: s.description,
      }));

      const resp = await fetch('/api/ai-help', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          history: recentHistory,
          language,
          userEmail: userEmail || undefined,
          userName: userName || undefined,
          services: compactServices,
        }),
      });

      const contentType = resp.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        throw new Error(
          resp.status === 404
            ? 'AI Help API (/api/ai-help) is not available on this preview host. Deploy to Vercel to chat live in any language.'
            : `AI Help API returned HTTP ${resp.status}. Please try again after deploying to Vercel.`
        );
      }

      const data = (await resp.json().catch(() => ({}))) as {
        reply?: string;
        matchedServiceIds?: string[];
        suggestedActions?: string[];
        followUps?: string[];
        error?: string;
      };

      if (!resp.ok || !data.reply) {
        throw new Error(data.error || 'Unable to get an AI response right now.');
      }

      const matchedServices = (data.matchedServiceIds || [])
        .map((id) => services.find((s) => s.id === id))
        .filter((s): s is StudioService => Boolean(s));

      const mappedActions = (data.suggestedActions || [])
        .map((k) => mapActionKeyToChatAction(k))
        .filter((a): a is ChatAction => Boolean(a));

      setMessages((prev) => [
        ...prev,
        {
          id: now + 1,
          sender: 'bot',
          text: data.reply!,
          services: matchedServices.length > 0 ? matchedServices : undefined,
          actions: mappedActions.length > 0 ? mappedActions : undefined,
          followUps: data.followUps && data.followUps.length > 0 ? data.followUps : undefined,
          timestamp: getNowClock(),
        },
      ]);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Unable to reach the AI assistant right now.';
      setMessages((prev) => [
        ...prev,
        {
          id: now + 1,
          sender: 'bot',
          text: msg,
          isError: true,
          actions: [
            {
              label: 'Ask on WhatsApp',
              href: buildWhatsAppUrl(`Hello Panchi Beauty Studio! I have a question: ${trimmed}`),
              external: true,
            },
            {
              label: `Call +91 ${STUDIO.phones[0]}`,
              href: `tel:+91${STUDIO.phones[0]}`,
              external: true,
            },
          ],
          timestamp: getNowClock(),
        },
      ]);
    } finally {
      setTyping(false);
      scrollToBottom();
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendQuestion(input);
  };

  const handleReset = () => {
    setTyping(false);
    setInput('');
    setMessages([createWelcomeMessage(services.length, discountedServices.length)]);
  };

  const handleCopy = async (msg: ChatMessage) => {
    try {
      await navigator.clipboard.writeText(msg.text);
      setCopiedId(msg.id);
      window.setTimeout(() => setCopiedId((curr) => (curr === msg.id ? null : curr)), 1600);
    } catch {
      // Clipboard blocked in restricted context
    }
  };

  const toggleVoice = () => {
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) return;
    try {
      const rec = new Ctor();
      const langOpt = LANGUAGE_OPTIONS.find((l) => l.code === language);
      rec.lang = langOpt?.speechLang || 'en-IN';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript?.trim();
        if (transcript) {
          setInput(transcript);
          void sendQuestion(transcript);
        }
      };
      rec.onerror = () => setListening(false);
      rec.onend = () => setListening(false);
      recognitionRef.current = rec;
      setListening(true);
      rec.start();
    } catch {
      setListening(false);
    }
  };

  const addToEstimate = (serviceId: string) => {
    setSelectedQty((prev) => ({
      ...prev,
      [serviceId]: (prev[serviceId] ?? 0) + 1,
    }));
  };

  const decFromEstimate = (serviceId: string) => {
    setSelectedQty((prev) => {
      const nextQty = (prev[serviceId] ?? 0) - 1;
      const copy = { ...prev };
      if (nextQty <= 0) delete copy[serviceId];
      else copy[serviceId] = nextQty;
      return copy;
    });
  };

  const estimateItems = useMemo(() => {
    return Object.entries(selectedQty)
      .map(([id, qty]) => {
        const svc = services.find((s) => s.id === id);
        return svc ? { svc, qty } : null;
      })
      .filter((x): x is { svc: StudioService; qty: number } => Boolean(x));
  }, [selectedQty, services]);

  const estimateCount = useMemo(
    () => estimateItems.reduce((sum, item) => sum + item.qty, 0),
    [estimateItems]
  );

  const estimateTotals = useMemo(() => {
    let total = 0;
    let originalTotal = 0;
    for (const { svc, qty } of estimateItems) {
      total += svc.price * qty;
      originalTotal += (svc.originalPrice && svc.originalPrice > svc.price ? svc.originalPrice : svc.price) * qty;
    }
    return { total, originalTotal, savings: Math.max(0, originalTotal - total) };
  }, [estimateItems]);

  const filteredRates = useMemo(() => {
    const q = normalizeText(rateQuery);
    return services.filter((svc) => {
      if (rateCategory === 'Offers' && (svc.discountPercent ?? 0) <= 0) return false;
      if (rateCategory !== 'All' && rateCategory !== 'Offers' && svc.category !== rateCategory) {
        return false;
      }
      if (!q) return true;
      return (
        normalizeText(svc.name).includes(q) ||
        normalizeText(svc.category).includes(q) ||
        normalizeText(svc.description).includes(q)
      );
    });
  }, [services, rateCategory, rateQuery]);

  const filteredEstimateCatalog = useMemo(() => {
    const q = normalizeText(estimateQuery);
    const list = q
      ? services.filter(
          (svc) =>
            normalizeText(svc.name).includes(q) || normalizeText(svc.category).includes(q)
        )
      : services.filter((svc) => svc.featured || (svc.discountPercent ?? 0) > 0).concat(
          services.filter((svc) => !svc.featured && (svc.discountPercent ?? 0) <= 0)
        );
    return list.slice(0, q ? 20 : 14);
  }, [services, estimateQuery]);

  const estimateWhatsAppUrl = useMemo(() => {
    if (estimateItems.length === 0) return buildWhatsAppUrl();
    const lines = estimateItems.map(
      ({ svc, qty }) => `• ${svc.name}${qty > 1 ? ` x${qty}` : ''} — ${formatINR(svc.price * qty)}`
    );
    const savingsLine =
      estimateTotals.savings > 0 ? `\nSavings: ${formatINR(estimateTotals.savings)}` : '';
    const msg = `Hello ${STUDIO.name}! I estimated these Studio Visit services:\n${lines.join(
      '\n'
    )}${savingsLine}\nEstimated Total: ${formatINR(estimateTotals.total)} onwards\n\nPlease confirm availability.`;
    return buildWhatsAppUrl(msg);
  }, [estimateItems, estimateTotals]);

  const lastBotFollowUps = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      if (messages[i].sender === 'bot' && messages[i].followUps?.length) {
        return messages[i].followUps!;
      }
    }
    return STARTER_PROMPTS.slice(0, 3);
  }, [messages]);

  return (
    <div className="fixed bottom-4 right-4 sm:bottom-5 sm:right-5 z-40">
      <AnimatePresence>
        {open && (
          <motion.div
            key="ai-concierge-panel"
            role="dialog"
            aria-label="Panchi AI Concierge"
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="mb-3 w-[min(94vw,400px)] h-[min(80vh,610px)] rounded-2xl border border-[#C7A76C]/45 bg-[#FAF7F2] shadow-[0_24px_70px_-18px_rgba(24,19,18,0.45)] overflow-hidden flex flex-col"
          >
            {/* Luxury Header */}
            <div className="relative px-4 py-3.5 bg-gradient-to-br from-[#5B1F2D] via-[#4A1824] to-[#2B0E16] text-white shrink-0">
              <div className="absolute inset-x-0 bottom-0 h-[1px] bg-gradient-to-r from-transparent via-[#C7A76C]/80 to-transparent" />
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="relative shrink-0">
                    <img
                      src={STUDIO.logo}
                      alt={STUDIO.name}
                      className="w-9 h-9 rounded-full object-cover border border-[#C7A76C]/70"
                    />
                    <span
                      className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-[#3C141E] ${
                        istInfo.isOpen ? 'bg-emerald-400' : 'bg-amber-300'
                      }`}
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <h3 className="font-serif text-[15px] font-semibold tracking-wide text-white truncate">
                        Panchi AI Concierge
                      </h3>
                      <Sparkles className="w-3.5 h-3.5 text-[#E5C98B] shrink-0" />
                    </div>
                    <p className="flex items-center gap-1 text-[10.5px] text-[#F1DEC0]/90 truncate">
                      <Clock className="w-3 h-3 shrink-0 text-[#E5C98B]" />
                      <span>{istInfo.label}</span>
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={handleReset}
                    title="Reset conversation"
                    aria-label="Reset conversation"
                    className="p-1.5 rounded-lg text-[#F1DEC0]/85 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    aria-label="Close AI Concierge"
                    className="p-1.5 rounded-lg text-[#F1DEC0]/85 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Smart Mode Tabs */}
              <div className="mt-3 grid grid-cols-3 gap-1 p-1 rounded-xl bg-black/25 border border-white/10">
                {(
                  [
                    { id: 'chat', label: 'AI Chat', icon: MessageCircle },
                    {
                      id: 'rates',
                      label: discountedServices.length > 0 ? `Rates (${discountedServices.length})` : 'Rates',
                      icon: Tag,
                    },
                    {
                      id: 'estimate',
                      label: estimateCount > 0 ? `Estimate (${estimateCount})` : 'Estimate',
                      icon: Calculator,
                    },
                  ] as const
                ).map(({ id, label, icon: Icon }) => {
                  const active = tab === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setTab(id)}
                      className={`relative flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${
                        active ? 'text-[#2B0E16]' : 'text-[#F1DEC0]/90 hover:text-white'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="ai-concierge-tab"
                          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                          className="absolute inset-0 rounded-lg bg-gradient-to-r from-[#E5C98B] to-[#C7A76C] shadow-sm"
                        />
                      )}
                      <Icon className="w-3.5 h-3.5 relative z-10 shrink-0" />
                      <span className="relative z-10 truncate">{label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Persistent Signed-In Email Bar */}
            <div className="px-3.5 py-2 bg-[#F3EAE3] border-b border-[#E5D5C5] flex items-center justify-between gap-2 shrink-0 text-[11px]">
              {userEmail ? (
                <Link
                  to="/my-bookings"
                  onClick={() => setOpen(false)}
                  title={userEmail}
                  className="flex items-center gap-1.5 min-w-0 text-[#3B2624] hover:text-[#4D1524] transition-colors"
                >
                  <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                  <Mail className="w-3 h-3 text-[#875F1E] shrink-0" />
                  <span className="text-[#6B5650] shrink-0">Logged in:</span>
                  <span className="font-semibold text-[#241C1B] truncate">{userEmail}</span>
                </Link>
              ) : (
                <>
                  <span className="flex items-center gap-1.5 text-[#6B5650] truncate">
                    <span className="w-2 h-2 rounded-full bg-[#B5A194] shrink-0" />
                    <span>Not signed in</span>
                  </span>
                  <Link
                    to="/login"
                    onClick={() => setOpen(false)}
                    className="font-semibold text-[#4D1524] underline underline-offset-2 shrink-0"
                  >
                    Sign In
                  </Link>
                </>
              )}
            </div>

            {/* TAB 1: SMART CHAT */}
            {tab === 'chat' && (
              <>
                <div
                  ref={listRef}
                  className="flex-1 overflow-y-auto px-3.5 py-3.5 space-y-3 bg-[#FAF7F2]"
                >
                  {messages.map((msg) => (
                    <motion.div
                      key={msg.id}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.2 }}
                      className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className={`max-w-[90%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed shadow-sm ${
                          msg.sender === 'user'
                            ? 'bg-gradient-to-br from-[#6E2937] to-[#5B1F2D] text-white rounded-br-sm'
                            : msg.isError
                              ? 'bg-[#FFF5F5] border border-[#F5C2C7] text-[#7A1E32] rounded-bl-sm'
                              : 'bg-white border border-[#E5D7C6] text-[#181312] rounded-bl-sm'
                        }`}
                      >
                        <p className="whitespace-pre-line">{msg.text}</p>

                        {/* Inline Live Service Cards */}
                        {msg.services && msg.services.length > 0 && (
                          <div className="mt-2.5 space-y-1.5">
                            {msg.services.map((svc) => {
                              const hasDiscount =
                                (svc.discountPercent ?? 0) > 0 &&
                                svc.originalPrice &&
                                svc.originalPrice > svc.price;
                              return (
                                <div
                                  key={svc.id}
                                  className="p-2 rounded-xl bg-[#FAF7F2] border border-[#E8DCD0] flex items-center justify-between gap-2"
                                >
                                  <div className="min-w-0">
                                    <p className="text-[11px] font-semibold text-[#181312] truncate">
                                      {svc.name}
                                    </p>
                                    <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                                      <span className="text-[10.5px] font-semibold text-[#5B1F2D]">
                                        {formatINR(svc.price)} onwards
                                      </span>
                                      {hasDiscount && (
                                        <>
                                          <span className="text-[10px] line-through text-[#8D7D76]">
                                            {formatINR(svc.originalPrice!)}
                                          </span>
                                          <span className="px-1.5 py-0.5 rounded bg-[#5B1F2D] text-[#F1DEC0] text-[9px] font-bold">
                                            {svc.discountPercent}% OFF
                                          </span>
                                        </>
                                      )}
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-1 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        addToEstimate(svc.id);
                                        setTab('estimate');
                                      }}
                                      title="Add to estimate"
                                      className="p-1.5 rounded-lg border border-[#D8C5B0] bg-white text-[#5B1F2D] hover:bg-[#F3E9DE] transition-colors cursor-pointer"
                                    >
                                      <Plus className="w-3 h-3" />
                                    </button>
                                    <Link
                                      to={`/booking?service=${encodeURIComponent(svc.id)}`}
                                      onClick={() => setOpen(false)}
                                      className="px-2 py-1 rounded-lg bg-[#5B1F2D] text-white text-[10px] font-medium hover:bg-[#4A1824] transition-colors"
                                    >
                                      Book
                                    </Link>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}

                        {/* Action Buttons */}
                        {msg.actions && msg.actions.length > 0 && (
                          <div className="mt-2.5 flex flex-wrap gap-1.5">
                            {msg.actions.map((action) =>
                              action.to ? (
                                <Link
                                  key={action.label}
                                  to={action.to}
                                  onClick={() => setOpen(false)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#5B1F2D] text-white text-[10.5px] font-medium hover:bg-[#4A1824] transition-colors"
                                >
                                  <span>{action.label}</span>
                                  <ArrowUpRight className="w-3 h-3" />
                                </Link>
                              ) : (
                                <a
                                  key={action.label}
                                  href={action.href}
                                  target={action.external && action.href?.startsWith('http') ? '_blank' : undefined}
                                  rel={action.external && action.href?.startsWith('http') ? 'noopener noreferrer' : undefined}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#C7A76C] bg-[#FBF6EE] text-[#5B1F2D] text-[10.5px] font-medium hover:bg-[#F3E8D7] transition-colors"
                                >
                                  <span>{action.label}</span>
                                  <ArrowUpRight className="w-3 h-3" />
                                </a>
                              )
                            )}
                          </div>
                        )}

                        {/* Meta row for bot messages */}
                        {msg.sender === 'bot' && (
                          <div className="mt-1.5 flex items-center justify-between gap-2 text-[9.5px] text-[#8D7D76]">
                            <span>{msg.timestamp}</span>
                            <button
                              type="button"
                              onClick={() => handleCopy(msg)}
                              className="inline-flex items-center gap-1 hover:text-[#5B1F2D] transition-colors cursor-pointer"
                            >
                              {copiedId === msg.id ? (
                                <>
                                  <Check className="w-2.5 h-2.5 text-emerald-600" />
                                  <span className="text-emerald-700">Copied</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-2.5 h-2.5" />
                                  <span>Copy</span>
                                </>
                              )}
                            </button>
                          </div>
                        )}
                      </div>
                    </motion.div>
                  ))}

                  {typing && (
                    <div className="flex justify-start">
                      <div className="px-3.5 py-2.5 rounded-2xl rounded-bl-sm bg-white border border-[#E5D7C6] flex items-center gap-1.5">
                        {[0, 1, 2].map((idx) => (
                          <motion.span
                            key={idx}
                            animate={{ opacity: [0.3, 1, 0.3], y: [0, -2, 0] }}
                            transition={{
                              duration: 0.75,
                              repeat: Infinity,
                              delay: idx * 0.14,
                            }}
                            className="w-1.5 h-1.5 rounded-full bg-[#5B1F2D]"
                          />
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Context-aware Smart Suggestions */}
                <div className="px-3 py-2 bg-white border-t border-[#ECE1D4] flex gap-1.5 overflow-x-auto shrink-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  {Array.from(new Set([...lastBotFollowUps, ...STARTER_PROMPTS])).map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => sendQuestion(prompt)}
                      className="px-2.5 py-1 text-[10.5px] font-medium text-[#5B1F2D] bg-[#FAF2E8] hover:bg-[#EFE1D0] border border-[#E6D4BE] rounded-full transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>

                {/* Language Selector Bar */}
                <div className="px-3 py-1.5 bg-[#FAF7F2] border-t border-[#ECE1D4] flex items-center justify-between gap-2 shrink-0">
                  <span className="inline-flex items-center gap-1 text-[10.5px] font-medium text-[#5F4F4D]">
                    <Globe className="w-3 h-3 text-[#875F1E]" />
                    <span>Reply language</span>
                  </span>
                  <select
                    aria-label="Choose AI reply language"
                    value={language}
                    onChange={(e) => setLanguage(e.target.value)}
                    className="text-[11px] font-medium text-[#241C1B] bg-white border border-[#DECDBE] rounded-lg px-2 py-1 focus:outline-none focus:border-[#5B1F2D] cursor-pointer"
                  >
                    {LANGUAGE_OPTIONS.map((opt) => (
                      <option key={opt.code} value={opt.code}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Input Bar */}
                <form
                  onSubmit={handleSubmit}
                  className="px-3 py-2.5 bg-white border-t border-[#E5D7C6] flex items-center gap-1.5 shrink-0"
                >
                  <input
                    type="text"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder="Ask in any language (हिन्दी / ગુજરાતી / English)..."
                    aria-label="Ask Panchi AI Concierge"
                    className="flex-1 text-xs px-3 py-2 rounded-xl border border-[#DFCFC0] bg-[#FAF7F2] text-[#181312] placeholder:text-[#96867E] focus:outline-none focus:border-[#5B1F2D]"
                  />
                  {speechSupported && (
                    <button
                      type="button"
                      onClick={toggleVoice}
                      title={listening ? 'Stop listening' : 'Speak your question'}
                      aria-label={listening ? 'Stop voice input' : 'Start voice input'}
                      className={`inline-flex items-center justify-center w-9 h-9 rounded-xl border transition-colors shrink-0 cursor-pointer ${
                        listening
                          ? 'bg-red-600 border-red-600 text-white animate-pulse'
                          : 'bg-[#FAF2E8] border-[#DFCFC0] text-[#5B1F2D] hover:bg-[#EFE1D0]'
                      }`}
                    >
                      {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                    </button>
                  )}
                  <button
                    type="submit"
                    disabled={typing}
                    aria-label="Send message"
                    className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-gradient-to-br from-[#6E2937] to-[#5B1F2D] text-white hover:brightness-110 transition-all shrink-0 cursor-pointer disabled:opacity-60"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </form>
              </>
            )}

            {/* TAB 2: LIVE RATES & OFFERS FINDER */}
            {tab === 'rates' && (
              <div className="flex-1 flex flex-col min-h-0 bg-[#FAF7F2]">
                <div className="p-3 bg-white border-b border-[#E5D7C6] space-y-2 shrink-0">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-[#8D7D76] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={rateQuery}
                      onChange={(e) => setRateQuery(e.target.value)}
                      placeholder={`Search all ${services.length} services...`}
                      className="w-full text-xs pl-8 pr-3 py-2 rounded-xl border border-[#DFCFC0] bg-[#FAF7F2] text-[#181312] placeholder:text-[#96867E] focus:outline-none focus:border-[#5B1F2D]"
                    />
                  </div>
                  <div className="flex gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                    {['All', ...(discountedServices.length > 0 ? ['Offers'] : []), ...SERVICE_CATEGORIES].map(
                      (cat) => {
                        const active = rateCategory === cat;
                        return (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => setRateCategory(cat)}
                            className={`px-2.5 py-1 rounded-full text-[10.5px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                              active
                                ? 'bg-[#5B1F2D] text-white'
                                : cat === 'Offers'
                                ? 'bg-[#F8E7DA] text-[#5B1F2D] border border-[#C7A76C]/60'
                                : 'bg-[#FAF2E8] text-[#5E4E48] hover:bg-[#EFE1D0]'
                            }`}
                          >
                            {cat === 'Offers' ? `Offers (${discountedServices.length})` : cat}
                          </button>
                        );
                      }
                    )}
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto p-3 space-y-2">
                  {filteredRates.length === 0 ? (
                    <div className="py-10 text-center text-xs text-[#7D6C65]">
                      No services match &ldquo;{rateQuery}&rdquo;.
                    </div>
                  ) : (
                    filteredRates.map((svc) => {
                      const hasDiscount =
                        (svc.discountPercent ?? 0) > 0 &&
                        svc.originalPrice &&
                        svc.originalPrice > svc.price;
                      const qty = selectedQty[svc.id] ?? 0;
                      return (
                        <div
                          key={svc.id}
                          className="p-2.5 rounded-xl bg-white border border-[#E5D7C6] flex items-center justify-between gap-2.5"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-[9.5px] uppercase tracking-wider text-[#8D7D76] truncate">
                                {svc.category}
                              </span>
                              {svc.isCustom && (
                                <span className="px-1.5 py-0.5 rounded bg-[#C7A76C]/25 text-[#5B1F2D] text-[8.5px] font-bold">
                                  NEW
                                </span>
                              )}
                            </div>
                            <p className="text-[11.5px] font-semibold text-[#181312] leading-snug mt-0.5">
                              {svc.name}
                            </p>
                            <div className="flex flex-wrap items-center gap-1.5 mt-1">
                              <span className="text-[11px] font-bold text-[#5B1F2D]">
                                {formatINR(svc.price)} onwards
                              </span>
                              {hasDiscount && (
                                <>
                                  <span className="text-[10px] line-through text-[#9A8A83]">
                                    {formatINR(svc.originalPrice!)}
                                  </span>
                                  <span className="px-1.5 py-0.5 rounded bg-[#5B1F2D] text-[#F1DEC0] text-[9px] font-bold">
                                    {svc.discountPercent}% OFF
                                  </span>
                                </>
                              )}
                            </div>
                          </div>

                          <div className="flex flex-col gap-1 shrink-0">
                            <Link
                              to={`/booking?service=${encodeURIComponent(svc.id)}`}
                              onClick={() => setOpen(false)}
                              className="px-2.5 py-1 rounded-lg bg-[#5B1F2D] text-white text-[10px] font-medium text-center hover:bg-[#4A1824] transition-colors"
                            >
                              Book
                            </Link>
                            <button
                              type="button"
                              onClick={() => addToEstimate(svc.id)}
                              className="px-2 py-1 rounded-lg border border-[#C7A76C] bg-[#FBF6EE] text-[#5B1F2D] text-[10px] font-medium hover:bg-[#F3E8D7] transition-colors cursor-pointer"
                            >
                              {qty > 0 ? `+1 (${qty})` : '+ Add'}
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}

            {/* TAB 3: INSTANT STUDIO PRICE ESTIMATOR */}
            {tab === 'estimate' && (
              <div className="flex-1 flex flex-col min-h-0 bg-[#FAF7F2]">
                <div className="px-3 py-2 bg-[#F8EFE3] border-b border-[#E5D7C6] text-[10.5px] text-[#5E4942] shrink-0">
                  Studio Visit estimate only. For <strong className="text-[#5B1F2D]">Outstation weddings</strong>, pricing is discussed on call.
                </div>

                <div className="flex-1 overflow-y-auto p-3 space-y-3">
                  {/* Selected Summary */}
                  {estimateItems.length > 0 && (
                    <div className="p-2.5 rounded-xl bg-white border border-[#C7A76C]/60 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-semibold text-[#5B1F2D]">
                          Selected ({estimateCount})
                        </span>
                        <button
                          type="button"
                          onClick={() => setSelectedQty({})}
                          className="inline-flex items-center gap-1 text-[10px] text-[#8D7D76] hover:text-red-700 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                          Clear
                        </button>
                      </div>
                      <div className="space-y-1.5">
                        {estimateItems.map(({ svc, qty }) => (
                          <div
                            key={svc.id}
                            className="flex items-center justify-between gap-2 text-[11px]"
                          >
                            <span className="text-[#181312] truncate flex-1">{svc.name}</span>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => decFromEstimate(svc.id)}
                                className="w-5 h-5 rounded bg-[#FAF2E8] border border-[#E0CFC0] flex items-center justify-center text-[#5B1F2D] cursor-pointer"
                              >
                                <Minus className="w-2.5 h-2.5" />
                              </button>
                              <span className="w-4 text-center font-semibold">{qty}</span>
                              <button
                                type="button"
                                onClick={() => addToEstimate(svc.id)}
                                className="w-5 h-5 rounded bg-[#FAF2E8] border border-[#E0CFC0] flex items-center justify-center text-[#5B1F2D] cursor-pointer"
                              >
                                <Plus className="w-2.5 h-2.5" />
                              </button>
                              <span className="w-16 text-right font-semibold text-[#5B1F2D]">
                                {formatINR(svc.price * qty)}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                      <div className="pt-2 border-t border-[#ECE1D4] flex items-end justify-between">
                        <div>
                          <p className="text-[10px] text-[#7D6C65]">Estimated Studio Total</p>
                          {estimateTotals.savings > 0 && (
                            <p className="text-[10px] font-semibold text-emerald-700">
                              You save {formatINR(estimateTotals.savings)}!
                            </p>
                          )}
                        </div>
                        <p className="font-serif text-lg font-bold text-[#5B1F2D]">
                          {formatINR(estimateTotals.total)}
                        </p>
                      </div>
                      <div className="grid grid-cols-2 gap-1.5 pt-1">
                        <a
                          href={estimateWhatsAppUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="py-1.5 px-2 rounded-lg bg-[#1F7A4D] text-white text-[10.5px] font-medium text-center hover:brightness-110 transition-all"
                        >
                          Send on WhatsApp
                        </a>
                        <Link
                          to={`/booking?service=${encodeURIComponent(estimateItems[0].svc.id)}`}
                          onClick={() => setOpen(false)}
                          className="py-1.5 px-2 rounded-lg bg-[#5B1F2D] text-white text-[10.5px] font-medium text-center hover:bg-[#4A1824] transition-colors"
                        >
                          Book Appointment
                        </Link>
                      </div>
                    </div>
                  )}

                  {/* Quick Add Search */}
                  <div className="space-y-2">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-[#8D7D76] absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={estimateQuery}
                        onChange={(e) => setEstimateQuery(e.target.value)}
                        placeholder="Add services to estimate..."
                        className="w-full text-xs pl-8 pr-3 py-2 rounded-xl border border-[#DFCFC0] bg-white text-[#181312] placeholder:text-[#96867E] focus:outline-none focus:border-[#5B1F2D]"
                      />
                    </div>
                    <div className="space-y-1.5">
                      {filteredEstimateCatalog.map((svc) => {
                        const qty = selectedQty[svc.id] ?? 0;
                        return (
                          <button
                            key={svc.id}
                            type="button"
                            onClick={() => addToEstimate(svc.id)}
                            className="w-full p-2 rounded-xl bg-white border border-[#E5D7C6] hover:border-[#C7A76C] flex items-center justify-between gap-2 text-left transition-colors cursor-pointer"
                          >
                            <div className="min-w-0">
                              <p className="text-[11px] font-medium text-[#181312] truncate">
                                {svc.name}
                              </p>
                              <p className="text-[10px] text-[#7D6C65]">
                                {formatINR(svc.price)} onwards
                                {(svc.discountPercent ?? 0) > 0 && (
                                  <span className="ml-1.5 text-[#5B1F2D] font-semibold">
                                    ({svc.discountPercent}% OFF)
                                  </span>
                                )}
                              </p>
                            </div>
                            <span className="px-2 py-1 rounded-lg bg-[#FAF2E8] border border-[#E0CFC0] text-[#5B1F2D] text-[10px] font-semibold shrink-0">
                              {qty > 0 ? `+1 (${qty})` : '+ Add'}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Persistent Quick-Contact Dock */}
            <div className="grid grid-cols-4 border-t border-[#E5D7C6] bg-[#181312] text-[#F1DEC0] shrink-0">
              <a
                href={`tel:+91${STUDIO.phones[0]}`}
                className="flex flex-col items-center justify-center py-2 text-[9.5px] font-medium hover:bg-white/10 transition-colors"
              >
                <Phone className="w-3.5 h-3.5 mb-0.5 text-[#E5C98B]" />
                Call
              </a>
              <a
                href={buildWhatsAppUrl()}
                target="_blank"
                rel="noopener noreferrer"
                className="flex flex-col items-center justify-center py-2 text-[9.5px] font-medium hover:bg-white/10 transition-colors"
              >
                <MessageCircle className="w-3.5 h-3.5 mb-0.5 text-emerald-400" />
                WhatsApp
              </a>
              <a
                href={STUDIO.mapsLinkUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex flex-col items-center justify-center py-2 text-[9.5px] font-medium hover:bg-white/10 transition-colors"
              >
                <MapPin className="w-3.5 h-3.5 mb-0.5 text-[#E5C98B]" />
                Map
              </a>
              <Link
                to="/booking"
                onClick={() => setOpen(false)}
                className="flex flex-col items-center justify-center py-2 text-[9.5px] font-medium bg-[#5B1F2D] text-white hover:bg-[#6E2937] transition-colors"
              >
                <Calendar className="w-3.5 h-3.5 mb-0.5 text-[#E5C98B]" />
                Book
              </Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Luxury Floating Launcher */}
      <div className="flex justify-end">
        <motion.button
          type="button"
          whileHover={{ scale: 1.04 }}
          whileTap={{ scale: 0.96 }}
          onClick={() => setOpen((prev) => !prev)}
          aria-expanded={open}
          aria-label="Open Panchi AI Concierge"
          className="relative inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-gradient-to-br from-[#5B1F2D] via-[#4A1824] to-[#2B0E16] text-white border border-[#C7A76C]/70 shadow-[0_12px_32px_-8px_rgba(43,14,22,0.65)] hover:brightness-110 transition-all text-xs font-medium cursor-pointer"
        >
          {open ? (
            <X className="w-4 h-4 text-[#E5C98B]" />
          ) : (
            <>
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#E5C98B] opacity-75" />
                <span
                  className={`relative inline-flex rounded-full h-2 w-2 ${
                    istInfo.isOpen ? 'bg-emerald-400' : 'bg-[#E5C98B]'
                  }`}
                />
              </span>
              <Sparkles className="w-4 h-4 text-[#E5C98B]" />
            </>
          )}
          <span className="tracking-wide">{open ? 'Close' : 'AI Help'}</span>
          {!open && discountedServices.length > 0 && (
            <span className="px-1.5 py-0.5 rounded-full bg-[#E5C98B] text-[#2B0E16] text-[9.5px] font-bold leading-none">
              {discountedServices.length} Offer
            </span>
          )}
        </motion.button>
      </div>
    </div>
  );
}
