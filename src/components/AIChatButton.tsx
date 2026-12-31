import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowUpRight,
  Calculator,
  Calendar,
  Check,
  Clock,
  Copy,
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

const STARTER_PROMPTS = [
  'Current offers & discounts',
  'Makeup prices',
  'Studio timings',
  'Godhra location',
  'Outstation wedding',
  'How to book?',
];

const STOP_WORDS = new Set([
  'for',
  'the',
  'and',
  'with',
  'what',
  'is',
  'are',
  'in',
  'at',
  'to',
  'of',
  'on',
  'me',
  'my',
  'a',
  'an',
  'do',
  'you',
  'have',
  'show',
  'tell',
  'please',
  'kitna',
  'kya',
  'hai',
  'ka',
  'ki',
  'ke',
  'price',
  'rate',
  'rates',
  'cost',
  'charges',
  'bhao',
  'service',
  'services',
  'muje',
  'mujhe',
  'chahiye',
  'batao',
  'dikhao',
  'wala',
  'wali',
  'women',
]);

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9+]+/g, ' ')
    .trim();
}

function searchMatchingServices(query: string, allServices: StudioService[], limit = 4): StudioService[] {
  const norm = normalizeText(query);
  if (!norm) return [];
  const tokens = norm.split(/\s+/).filter((t) => t.length >= 2 && !STOP_WORDS.has(t));
  if (tokens.length === 0) return [];

  const scored = allServices
    .map((svc) => {
      const nameNorm = normalizeText(svc.name);
      const catNorm = normalizeText(svc.category);
      const descNorm = normalizeText(svc.description);
      let score = 0;

      if (nameNorm === norm) score += 100;
      else if (nameNorm.includes(norm)) score += 45;

      for (const token of tokens) {
        if (nameNorm.includes(token)) score += 18;
        else if (catNorm.includes(token)) score += 10;
        else if (descNorm.includes(token)) score += 5;
      }

      if (score > 0 && (svc.discountPercent ?? 0) > 0) score += 2;
      return { svc, score };
    })
    .filter((entry) => entry.score >= 18)
    .sort((a, b) => b.score - a.score || a.svc.price - b.svc.price);

  return scored.slice(0, limit).map((e) => e.svc);
}

function buildSmartReply(
  raw: string,
  allServices: StudioService[]
): Omit<ChatMessage, 'id' | 'sender' | 'timestamp'> {
  const q = raw.toLowerCase().trim();
  const discounted = allServices.filter((s) => (s.discountPercent ?? 0) > 0);

  if (/(owner|admin|database|manage|password|dashboard|portal)/.test(q)) {
    return {
      text: `Owner and studio management links are placed safely at the very bottom footer of the website so customers have a clean, distraction-free experience.`,
      actions: [{ label: 'Book Appointment', to: '/booking' }],
      followUps: ['Studio timings', 'How to book?', 'Current offers & discounts'],
    };
  }

  if (/(offer|discount|sale|deal|sasta|coupon|promo|\boff\b|special)/.test(q)) {
    if (discounted.length > 0) {
      return {
        text: `Great news! ${discounted.length} ${
          discounted.length === 1 ? 'service currently has' : 'services currently have'
        } a live studio discount. Tap any card below to book or switch to the Offers tab to browse all discounted rates.`,
        services: discounted.slice(0, 4),
        actions: [
          { label: 'View All Services', to: '/services' },
          { label: 'Book Now', to: '/booking' },
        ],
        followUps: ['Makeup prices', 'Facial options', 'Studio timings'],
      };
    }
    return {
      text: `All our studio pricing starts transparently from ₹100 onwards across ${allServices.length} services. Ask about any service or use the Estimate tab to calculate your total before visiting.`,
      actions: [
        { label: 'Browse All Services', to: '/services' },
        { label: 'WhatsApp for Packages', href: buildWhatsAppUrl('Hello Panchi Beauty Studio! Please share any ongoing offers or combo packages.'), external: true },
      ],
      followUps: ['Makeup prices', 'Hair services', 'Facials & skin care'],
    };
  }

  if (
    /(outstation|long[\s-]?distance|venue|destination|travel|bahar|baroda|vadodara|ahmedabad|halol|dahod|dohad|lunawada|panchmahal|home service|doorstep)/.test(
      q
    )
  ) {
    return {
      text: `Yes! Our team accepts Long-Distance & Outstation wedding bookings across Gujarat (including Halol, Dahod, Vadodara, Ahmedabad & nearby towns). Outstation pricing is customized on call based on venue, dates, and team requirement — no online price is fixed here.`,
      actions: [
        { label: 'Request Outstation Booking', to: '/booking?mode=outstation' },
        {
          label: 'Discuss on WhatsApp',
          href: buildWhatsAppUrl('Hello Panchi Beauty Studio! I would like to inquire about a Long-Distance / Outstation wedding booking.'),
          external: true,
        },
        { label: `Call ${STUDIO.phones[0]}`, href: `tel:+91${STUDIO.phones[0]}`, external: true },
      ],
      followUps: ['Makeup prices', 'Studio timings', 'Godhra location'],
    };
  }

  if (/(time|timing|open|close|hour|when|sunday|khula|band|baje|kab)/.test(q)) {
    const info = getISTTimeInfo();
    return {
      text: `${STUDIO.name} is open daily from 10:00 AM to 8:00 PM (including Sundays). Right now it is ${info.label}. Pick any convenient 30-minute slot online.`,
      actions: [{ label: 'Choose a Time Slot', to: '/booking' }],
      followUps: ['Godhra location', 'How to book?', 'Popular prices'],
    };
  }

  if (/(address|where|location|map|direction|godhra|shala|kachhiyawad|kaha|kidhar|rasta|route)/.test(q)) {
    return {
      text: `You can visit us at: ${STUDIO.address}. We are right in the heart of Shala Pol, Kachhiyawad, Godhra.`,
      actions: [
        { label: 'Open Google Maps', href: STUDIO.mapsLinkUrl, external: true },
        { label: 'Studio Details', to: '/about' },
      ],
      followUps: ['Studio timings', 'Contact numbers', 'How to book?'],
    };
  }

  if (/(youtube|yt|video|vlog|channel)/.test(q)) {
    return {
      text: `Watch our makeup transformations, hairstyles, and studio looks on our official YouTube channel (${STUDIO.youtubeHandle}).`,
      actions: [
        { label: 'Open YouTube Channel', href: STUDIO.youtubeUrl, external: true },
        { label: 'View Gallery', to: '/gallery' },
      ],
      followUps: ['Instagram & Facebook', 'Makeup prices', 'Book an appointment'],
    };
  }

  if (/(facebook|fb)/.test(q)) {
    return {
      text: `Follow Panchi Beauty Studio on Facebook for our latest client looks, festive updates, and announcements.`,
      actions: [
        { label: 'Open Facebook Page', href: STUDIO.facebookUrl, external: true },
        { label: 'View Gallery', to: '/gallery' },
      ],
      followUps: ['YouTube channel', 'Godhra location', 'How to book?'],
    };
  }

  if (/(instagram|insta|ig|reel|photo|gallery|portfolio|look|shaadi photo)/.test(q)) {
    return {
      text: `Explore our latest looks in the Gallery or follow us on Instagram (${STUDIO.instagramHandle}), YouTube, and Facebook.`,
      actions: [
        { label: 'Open Gallery', to: '/gallery' },
        { label: 'Instagram', href: STUDIO.instagramUrl, external: true },
        { label: 'YouTube', href: STUDIO.youtubeUrl, external: true },
        { label: 'Facebook', href: STUDIO.facebookUrl, external: true },
      ],
      followUps: ['Makeup prices', 'Reviews & rating', 'Book an appointment'],
    };
  }

  if (/(rating|review|star|google|feedback|kaisa|bharosa)/.test(q)) {
    return {
      text: `${STUDIO.name} holds a ${STUDIO.googleRating}★ rating on Google. Read verified client experiences or leave your own live review on our Reviews page.`,
      actions: [{ label: 'Open Reviews', to: '/reviews' }],
      followUps: ['View Gallery', 'How to book?', 'Makeup prices'],
    };
  }

  if (/(invoice|bill|receipt|pdf|pass|booking id|download)/.test(q)) {
    return {
      text: `Once you book a Studio Visit, you can view and download your luxury A4 Booking Invoice & Pass anytime from My Bookings (with itemized prices & Booking ID).`,
      actions: [{ label: 'Go to My Bookings', to: '/my-bookings' }],
      followUps: ['How to book?', 'Cancel or reschedule', 'Contact numbers'],
    };
  }

  if (/(cancel|reschedule|change slot|shift)/.test(q)) {
    return {
      text: `You can cancel any pending or confirmed booking directly from My Bookings. To shift your date or slot, call or WhatsApp us on ${STUDIO.phones[0]}.`,
      actions: [
        { label: 'My Bookings', to: '/my-bookings' },
        { label: 'WhatsApp Studio', href: buildWhatsAppUrl('Hello Panchi Beauty Studio! I would like to reschedule my appointment.'), external: true },
      ],
      followUps: ['Studio timings', 'How to book?'],
    };
  }

  if (/(book|appointment|reserve|schedule|slot|login|signup|kaise book)/.test(q)) {
    return {
      text: `Booking takes under 1 minute: Sign in with your email, choose Studio Visit (Godhra) or Long-Distance Wedding, select your services, date & 30-minute slot (10 AM – 8 PM), and confirm. You get an instant Booking ID & pass!`,
      actions: [
        { label: 'Book Studio Visit', to: '/booking' },
        { label: 'Outstation Wedding', to: '/booking?mode=outstation' },
      ],
      followUps: ['Studio timings', 'Invoice & Booking Pass', 'Current offers & discounts'],
    };
  }

  if (/(contact|phone|call|number|whatsapp|email|mail|baat)/.test(q)) {
    return {
      text: `Reach us directly on Phone / WhatsApp at +91 ${STUDIO.phones[0]}, or email ${STUDIO.email}. We respond quickly for appointments and wedding inquiries.`,
      actions: [
        { label: `Call +91 ${STUDIO.phones[0]}`, href: `tel:+91${STUDIO.phones[0]}`, external: true },
        { label: 'Chat on WhatsApp', href: buildWhatsAppUrl(), external: true },
      ],
      followUps: ['Godhra location', 'Studio timings', 'Outstation wedding'],
    };
  }

  // Try direct fuzzy match across ALL live services (including custom services & discounts)
  const matchedServices = searchMatchingServices(raw, allServices, 4);
  if (matchedServices.length > 0) {
    return {
      text: `Here ${matchedServices.length === 1 ? 'is the best matching service' : `are ${matchedServices.length} matching services`} from our live menu (starting rates shown):`,
      services: matchedServices,
      actions: [{ label: 'See Full Menu', to: '/services' }],
      followUps: ['Current offers & discounts', 'How to book?', 'Outstation wedding'],
    };
  }

  if (/(makeup|make up|party|hd|glam|shaadi|wedding|engagement|sangeet|reception)/.test(q)) {
    const items = allServices.filter((s) => s.category === 'Makeup').slice(0, 4);
    return {
      text: `Our Makeup studio menu includes long-wear, camera-ready finishes using genuine professional products. For Outstation wedding bookings, please call or use the Long-Distance option.`,
      services: items,
      actions: [
        { label: 'Outstation Wedding', to: '/booking?mode=outstation' },
        { label: 'View All Services', to: '/services' },
      ],
      followUps: ['Outstation wedding', 'Hair services', 'Facials & skin care'],
    };
  }

  if (/(men|groom|beard|shave|ladka|boy)/.test(q)) {
    const items = allServices.filter((s) => s.category === "Men's Grooming").slice(0, 4);
    return {
      text: `Popular Men's Grooming services at ${STUDIO.name} (starting rates):`,
      services: items,
      actions: [{ label: 'Browse All Services', to: '/services' }],
      followUps: ['Facials & skin care', 'Studio timings', 'How to book?'],
    };
  }

  if (/(hair|baal|keratin|colour|color|highlight|balayage|mehndi|henna|blow|cut|straight|spa)/.test(q)) {
    const items = allServices
      .filter((s) => s.category === 'Hair Services')
      .filter((s) => /cut|keratin|balayage|blow/i.test(s.name))
      .slice(0, 4);
    return {
      text: `We offer ${
        allServices.filter((s) => s.category === 'Hair Services').length
      } Hair Services including cutting, styling, L'Oreal colours, highlights & keratin:`,
      services: items.length > 0 ? items : allServices.filter((s) => s.category === 'Hair Services').slice(0, 4),
      actions: [{ label: 'All Hair Services', to: '/services' }],
      followUps: ['Makeup prices', 'Current offers & discounts', 'How to book?'],
    };
  }

  if (/(facial|skin|glow|korean|o3|casmara|gold|cleanup|clean up|chehra)/.test(q)) {
    const items = allServices
      .filter((s) => s.category === 'Facials & Skin Care (Women)')
      .filter((s) => /clean|korean glass|o3\+ wedding|24k gold/i.test(s.name))
      .slice(0, 4);
    return {
      text: `From everyday Hydration Clean Up to Korean Glass Skin, O3+ Glow & 24K Gold luxury facials:`,
      services: items.length > 0 ? items : allServices.filter((s) => s.category === 'Facials & Skin Care (Women)').slice(0, 4),
      actions: [{ label: 'All Facials & Skin Care', to: '/services' }],
      followUps: ['Bleach & D-Tan', 'Makeup prices', 'How to book?'],
    };
  }

  if (/(nail|manicure|pedicure|extension|gel polish|nakhun)/.test(q)) {
    const items = allServices
      .filter((s) => s.category === 'Nails (Women)' || s.category === 'Manicure & Pedicure')
      .slice(0, 4);
    return {
      text: `Popular Nail Art, Extensions, Manicure & Pedicure services:`,
      services: items,
      actions: [{ label: 'Explore Nails & Spa', to: '/services' }],
      followUps: ['Waxing rates', 'Makeup prices', 'How to book?'],
    };
  }

  if (/(wax|bleach|dtan|d-tan|body|tan|polish)/.test(q)) {
    const items = allServices
      .filter((s) => s.category === 'Bleach / D-Tan / Body' || s.category === 'Waxing')
      .slice(0, 4);
    return {
      text: `Hygienic Bleach, D-Tan Body Polish & Waxing treatments:`,
      services: items,
      actions: [{ label: 'See Full Menu', to: '/services' }],
      followUps: ['Facials & skin care', 'Nails & Spa', 'How to book?'],
    };
  }

  if (/(price|cost|rate|menu|list|kitna|bhao|popular|all)/.test(q)) {
    const featured = allServices.filter((s) => s.featured).slice(0, 4);
    return {
      text: `We offer ${allServices.length} live services across ${SERVICE_CATEGORIES.length} categories starting from ₹100 onwards. Tap the Rates tab to search every service or Estimate tab to calculate your combo total!`,
      services: featured,
      actions: [{ label: 'Open Full Services Menu', to: '/services' }],
      followUps: ['Current offers & discounts', 'Makeup prices', 'Outstation wedding'],
    };
  }

  if (/(hi|hello|hey|namaste|kem cho|hii|hy)/.test(q)) {
    return {
      text: `Namaste! I'm your smart studio concierge at ${STUDIO.name}. Ask me in English or Hinglish about prices, offers, timings, Godhra location, Outstation weddings, or tap Rates / Estimate above.`,
      followUps: ['Current offers & discounts', 'Makeup prices', 'Outstation wedding'],
    };
  }

  return {
    text: `I couldn't find an exact match for "${raw}". Try searching a service name (like "keratin", "korean facial", "nails"), ask about timings / offers / outstation bookings, or switch to the Rates tab to filter all ${allServices.length} services.`,
    actions: [
      { label: 'Browse All Services', to: '/services' },
      { label: 'Ask on WhatsApp', href: buildWhatsAppUrl(`Hello Panchi Beauty Studio! I have a question: ${raw}`), external: true },
    ],
    followUps: ['Current offers & discounts', 'Studio timings', 'Contact numbers'],
  };
}

function createWelcomeMessage(serviceCount: number, offerCount: number): ChatMessage {
  const offerNote =
    offerCount > 0
      ? ` ${offerCount} live ${offerCount === 1 ? 'offer is' : 'offers are'} active right now!`
      : '';
  return {
    id: 1,
    sender: 'bot',
    text: `Namaste! Welcome to ${STUDIO.name} (${STUDIO.googleRating}★ Google). Ask me anything in English or Hinglish across ${serviceCount} live services.${offerNote}`,
    followUps: offerCount > 0
      ? ['Current offers & discounts', 'Makeup prices', 'Outstation wedding']
      : ['Makeup prices', 'Studio timings', 'Outstation wedding'],
    timestamp: getNowClock(),
  };
}

export function AIChatButton() {
  const { services } = useServices();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<WidgetTab>('chat');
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
  const typingTimerRef = useRef<number | null>(null);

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
      if (typingTimerRef.current) window.clearTimeout(typingTimerRef.current);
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

  const sendQuestion = (question: string) => {
    const trimmed = question.trim();
    if (!trimmed) return;
    if (tab !== 'chat') setTab('chat');
    if (typingTimerRef.current) window.clearTimeout(typingTimerRef.current);

    const now = Date.now();
    setMessages((prev) => [
      ...prev,
      { id: now, sender: 'user', text: trimmed, timestamp: getNowClock() },
    ]);
    setInput('');
    setTyping(true);
    scrollToBottom();

    typingTimerRef.current = window.setTimeout(() => {
      const reply = buildSmartReply(trimmed, services);
      setMessages((prev) => [
        ...prev,
        {
          id: now + 1,
          sender: 'bot',
          ...reply,
          timestamp: getNowClock(),
        },
      ]);
      setTyping(false);
      scrollToBottom();
    }, 280);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    sendQuestion(input);
  };

  const handleReset = () => {
    if (typingTimerRef.current) window.clearTimeout(typingTimerRef.current);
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
      rec.lang = 'en-IN';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript?.trim();
        if (transcript) {
          setInput(transcript);
          sendQuestion(transcript);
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

                {/* Input Bar */}
                <form
                  onSubmit={handleSubmit}
                  className="px-3 py-2.5 bg-white border-t border-[#E5D7C6] flex items-center gap-1.5 shrink-0"
                >
                  <input
                    type="text"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder="Ask in English / Hinglish..."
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
                    aria-label="Send message"
                    className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-gradient-to-br from-[#6E2937] to-[#5B1F2D] text-white hover:brightness-110 transition-all shrink-0 cursor-pointer"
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
