import { FormEvent, useRef, useState } from 'react';
import { MessageCircle, X, Send } from 'lucide-react';
import { Link } from 'react-router-dom';
import { STUDIO } from '../lib/constants';
import { SERVICES } from '../lib/services';

interface ChatMessage {
  id: number;
  sender: 'bot' | 'user';
  text: string;
  link?: { to: string; label: string };
}

const QUICK_PROMPTS = [
  'Studio timings',
  'Address & location',
  'How to book?',
  'Popular prices',
  'Contact numbers',
  'Reviews & rating',
];

function getReply(raw: string): { text: string; link?: { to: string; label: string } } {
  const q = raw.toLowerCase();

  if (/(time|timing|open|close|hour|when|sunday)/.test(q)) {
    return {
      text: `${STUDIO.name} is open daily from 10:00 AM to 8:00 PM. You can pick any 30-minute appointment slot during these hours.`,
      link: { to: '/booking', label: 'Choose a time slot' },
    };
  }

  if (/(rating|review|star|google|feedback)/.test(q)) {
    return {
      text: `${STUDIO.name} holds a ${STUDIO.googleRating}★ Google rating. Anyone can read or post a live review on our Reviews page — new reviews appear instantly for all visitors.`,
      link: { to: '/reviews', label: 'Open Reviews' },
    };
  }

  if (/(address|where|location|map|direction|godhra|shala|kachhiyawad)/.test(q)) {
    return {
      text: `We are located at: ${STUDIO.address}. You can view the exact Google Map on our Home and About pages.`,
      link: { to: '/about', label: 'View studio details' },
    };
  }

  if (/(book|appointment|reserve|schedule|slot|login|supabase)/.test(q)) {
    return {
      text: `Sign in with your email and password on the Sign In page, open Book Appointment, select your service, date, and 30-minute slot (10:00 AM – 8:00 PM). All your bookings are saved in your account under My Bookings.`,
      link: { to: '/booking', label: 'Book an appointment' },
    };
  }

  if (/(admin|portal|owner)/.test(q)) {
    return {
      text: `The studio Admin Portal is protected by Supabase admin email & password login. Sign in on the Admin Portal page to view all customer bookings, update statuses, and moderate reviews.`,
      link: { to: '/admin', label: 'Open Admin Portal' },
    };
  }

  if (/(contact|phone|call|number|whatsapp|email|mail)/.test(q)) {
    return {
      text: `Call us on ${STUDIO.phones.join(', ')}, or email ${STUDIO.email}. We are happy to assist with wedding consultations and bookings.`,
    };
  }

  if (/(wedding|makeup|party|hd|glam)/.test(q)) {
    return {
      text: `Makeup services start at ₹1,600 onwards for Party Makeup, ₹2,500 onwards for HD Finish Make Up, and ₹3,000 onwards for Luxe Glam-Up Make Up. For full wedding packages, please call us directly.`,
      link: { to: '/services', label: 'Explore makeup menu' },
    };
  }

  if (/(men|groom|beard|haircut for men)/.test(q)) {
    return {
      text: `Men's Grooming starts at ₹100 onwards (Feet Nail Cut & File), Haircut For Men is ₹300 onwards, Beard Trimming & Styling is ₹220 onwards, and men's facials start from ₹1,410 onwards.`,
      link: { to: '/services', label: 'View grooming services' },
    };
  }

  if (/(hair|keratin|colour|color|highlight|balayage|mehndi|henna|blow)/.test(q)) {
    return {
      text: `Hair Services range from Henna/Mehndi Application (₹200 onwards) and Blow Dry (₹400 onwards) to Hair Cutting (₹650 onwards), L'Oreal Inoa/Majirel colours (₹1,000–₹3,900 onwards), and Hair Keratin (₹4,000 onwards).`,
      link: { to: '/services', label: 'View hair services' },
    };
  }

  if (/(facial|skin|glow|korean|o3|casmara|gold)/.test(q)) {
    return {
      text: `Women's facials start from Hydration Facial & Clean Up (₹350 onwards), Korean Glass Skin Facial (₹2,100 onwards), O3+ Wedding Glow Facial (₹2,000 onwards), up to Soundarya 24K Gold Age-Defying Facial (₹6,000 onwards).`,
      link: { to: '/services', label: 'See all facials' },
    };
  }

  if (/(nail|manicure|pedicure|wax|bleach|dtan|d-tan|price|cost|rate|menu|service)/.test(q)) {
    return {
      text: `We offer ${SERVICES.length} services across 8 categories: Men's Grooming (from ₹100), Makeup (from ₹1,600), Facials (from ₹350), Nails (from ₹100), Manicure & Pedicure (from ₹220), Hair Services (from ₹200), Bleach/D-Tan/Body (from ₹350), and Waxing (from ₹320).`,
      link: { to: '/services', label: 'Browse all services' },
    };
  }

  if (/(cancel|reschedule|change)/.test(q)) {
    return {
      text: `You can cancel any pending or confirmed appointment directly from My Bookings. To reschedule a slot, please call ${STUDIO.phones[0]} or book a new preferred time.`,
      link: { to: '/my-bookings', label: 'Go to My Bookings' },
    };
  }

  return {
    text: `I can help with studio timings, Godhra address, 4.3★ Google rating, live reviews, booking steps, service prices, and contact numbers. Try asking a question or tap a quick option above.`,
  };
}

export function AIChatButton() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 1,
      sender: 'bot',
      text: `Namaste! Welcome to ${STUDIO.name} (${STUDIO.googleRating}★ on Google). How can I help you with timings, prices, address, reviews, or booking today?`,
    },
  ]);
  const listRef = useRef<HTMLDivElement>(null);

  const sendQuestion = (question: string) => {
    const trimmed = question.trim();
    if (!trimmed) return;
    const reply = getReply(trimmed);
    const now = Date.now();
    setMessages((prev) => [
      ...prev,
      { id: now, sender: 'user', text: trimmed },
      { id: now + 1, sender: 'bot', text: reply.text, link: reply.link },
    ]);
    setInput('');
    window.setTimeout(() => {
      listRef.current?.scrollTo({
        top: listRef.current.scrollHeight,
        behavior: 'smooth',
      });
    }, 40);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    sendQuestion(input);
  };

  return (
    <div className="fixed bottom-5 right-5 z-40">
      {open && (
        <div
          role="dialog"
          aria-label="AI Help Assistant"
          className="mb-3 w-[min(92vw,360px)] rounded-xl border border-[#E8DCD9] bg-white shadow-2xl overflow-hidden flex flex-col"
        >
          <div className="px-4 py-3.5 bg-[#FBF4F3] border-b border-[#E8DCD9] flex items-center justify-between">
            <div>
              <h3 className="font-serif text-base font-semibold text-[#261F1E]">
                AI Help
              </h3>
              <p className="text-[11px] text-[#655553]">
                {STUDIO.name} · Timings, prices &amp; booking
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close help chat"
              className="p-1.5 rounded-md text-[#655553] hover:text-[#261F1E] hover:bg-white transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div
            ref={listRef}
            className="p-4 space-y-3 max-h-72 overflow-y-auto bg-[#FDFBF8]"
          >
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-lg px-3.5 py-2.5 text-xs leading-relaxed ${
                    msg.sender === 'user'
                      ? 'bg-[#9E4B5A] text-white'
                      : 'bg-white border border-[#E8DCD9] text-[#261F1E]'
                  }`}
                >
                  <p>{msg.text}</p>
                  {msg.link && (
                    <Link
                      to={msg.link.to}
                      onClick={() => setOpen(false)}
                      className="inline-block mt-2 font-medium text-[#9E4B5A] underline underline-offset-2 hover:text-[#7F3845]"
                    >
                      {msg.link.label}
                    </Link>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="px-3 py-2 bg-white border-t border-[#F2E9E6] flex flex-wrap gap-1.5">
            {QUICK_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => sendQuestion(prompt)}
                className="px-2.5 py-1 text-[11px] font-medium text-[#655553] bg-[#FBF4F3] hover:bg-[#F5E6E8] hover:text-[#261F1E] rounded-md transition-colors cursor-pointer whitespace-nowrap"
              >
                {prompt}
              </button>
            ))}
          </div>

          <form
            onSubmit={handleSubmit}
            className="p-3 bg-white border-t border-[#E8DCD9] flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about timings, prices..."
              aria-label="Ask a studio question"
              className="flex-1 text-xs px-3 py-2 rounded-md border border-[#E8DCD9] bg-[#FDFBF8] text-[#261F1E] placeholder:text-[#968683] focus:outline-none focus:border-[#9E4B5A]"
            />
            <button
              type="submit"
              aria-label="Send message"
              className="inline-flex items-center justify-center w-9 h-9 rounded-md bg-[#9E4B5A] text-white hover:bg-[#7F3845] transition-colors shrink-0 cursor-pointer"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}

      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-expanded={open}
          aria-label="Open AI Help chat"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#9E4B5A] text-white shadow-lg hover:bg-[#7F3845] transition-colors text-xs font-medium cursor-pointer"
        >
          {open ? <X className="w-4 h-4" /> : <MessageCircle className="w-4 h-4" />}
          <span>{open ? 'Close' : 'AI Help'}</span>
        </button>
      </div>
    </div>
  );
}
