import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Clock,
  Instagram,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Star,
} from 'lucide-react';
import { StudioImage } from '../components/StudioImage';
import { STUDIO, buildWhatsAppUrl } from '../lib/constants';
import { useServices } from '../contexts/ServicesContext';

const PILLARS = [
  {
    num: '01',
    title: 'Personalised Artistry',
    text: 'Every makeup look, facial, and haircut begins with understanding your skin tone, hair texture, and personal comfort.',
  },
  {
    num: '02',
    title: 'Genuine Formulations',
    text: "We work strictly with trusted lines including L'Oreal Inoa & Majirel, O3+, Casmara, Korean K-beauty, and The Body Shop.",
  },
  {
    num: '03',
    title: 'Strict Studio Hygiene',
    text: 'Tools are sterilised between appointments, fresh towels are prepared for every guest, and delicate waxing uses clean single-use supplies.',
  },
  {
    num: '04',
    title: 'Complete Family Studio',
    text: 'Wedding & party makeup, pre-wedding facials, nail extensions, mom & daughter haircuts, and dedicated men’s grooming under one roof.',
  },
];

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export function AboutPage() {
  const { services } = useServices();

  return (
    <div className="bg-[#FFFCFA] text-[#181110]">
      {/* Clean Editorial Header */}
      <section className="salon-hero-glow border-b border-[#EAE0D7]">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: EASE }}
          className="max-w-[1600px] mx-auto px-5 sm:px-8 lg:px-12 xl:px-16 py-14 sm:py-20"
        >
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-medium text-[#5A4843] mb-3">
            <span className="text-[#875F1E] font-semibold">Our Story</span>
            <span aria-hidden="true" className="text-[#CBBBA9]">·</span>
            <span className="inline-flex items-center gap-1.5 text-[#181110] font-semibold tabular-nums">
              <Star className="w-4 h-4 fill-[#A67C37] text-[#A67C37]" />
              {STUDIO.googleRating} Google Rating
            </span>
          </div>
          <h1 className="font-serif text-4xl sm:text-6xl font-semibold text-[#181110] mb-4 leading-tight">
            About <em className="italic font-medium text-[#681E31]">{STUDIO.name}</em>
          </h1>
          <p className="text-base sm:text-lg text-[#463835] max-w-2xl leading-relaxed">
            {STUDIO.tagline}. Warm Godhra hospitality, hygiene, and timeless beauty artistry.
          </p>
        </motion.div>
      </section>

      {/* Studio & Team Photos ONLY */}
      <section className="salon-bg-lattice border-b border-[#E7DDD4]">
        <div className="max-w-[1600px] mx-auto px-5 sm:px-8 lg:px-12 xl:px-16 py-20 lg:py-24 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
          <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div className="rounded-2xl overflow-hidden bg-white p-2 border border-[#E5D8CC] shadow-[0_18px_42px_-24px_rgba(24,17,16,0.2)]">
              <div className="rounded-xl overflow-hidden aspect-[4/3] bg-[#F2EAE3]">
                <StudioImage
                  src={STUDIO.images.storefront}
                  alt="Panchi Beauty Studio storefront in Shala Pol, Godhra"
                  className="w-full h-full object-cover object-center transition-transform duration-700 hover:scale-[1.03]"
                  fallbackLabel="Panchi Beauty Studio"
                />
              </div>
              <p className="text-center text-sm font-medium text-[#5A4843] pt-3 pb-1">Our Studio</p>
            </div>

            <div className="rounded-2xl overflow-hidden bg-white p-2 border border-[#E5D8CC] shadow-[0_18px_42px_-24px_rgba(24,17,16,0.2)] sm:mt-8">
              <div className="rounded-xl overflow-hidden aspect-[4/3] bg-[#F2EAE3]">
                <StudioImage
                  src={STUDIO.images.artistWork}
                  alt="Panchi Beauty Studio makeup artist and team at work"
                  className="w-full h-full object-cover object-top transition-transform duration-700 hover:scale-[1.03]"
                  fallbackLabel="Panchi Beauty Studio Team"
                />
              </div>
              <p className="text-center text-sm font-medium text-[#5A4843] pt-3 pb-1">Our Team</p>
            </div>
          </div>

          <div className="lg:col-span-6 space-y-5">
            <p className="text-sm font-semibold text-[#875F1E]">Founder Philosophy</p>
            <h2 className="font-serif text-4xl sm:text-5xl font-semibold text-[#181110] leading-tight">
              Beauty that feels effortless, timeless &amp; deeply personal.
            </h2>
            <p className="text-base sm:text-[17px] text-[#463835] leading-[1.8]">
              {STUDIO.ownerStory}
            </p>
            <p className="text-base sm:text-[17px] text-[#463835] leading-[1.8]">
              Located in Shala Pol, Kachhiyawad, our studio brings together{' '}
              <span className="font-semibold text-[#181110] tabular-nums">{services.length}</span>{' '}
              carefully curated treatments spanning wedding &amp; party makeup, draping, floral
              hairstyles, nail art, L&apos;Oreal hair care, spa manicures &amp; pedicures, body
              polishing, and men&apos;s grooming.
            </p>
            <div className="pt-2 flex flex-wrap gap-3.5">
              <Link
                to="/booking"
                className="inline-flex items-center gap-2 px-7 py-3.5 text-[15px] font-semibold text-white bg-[#681E31] rounded-full hover:bg-[#4B1423] active:scale-[0.98] transition-all"
              >
                <span>Book Appointment</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/gallery"
                className="inline-flex items-center px-7 py-3.5 text-[15px] font-semibold text-[#181110] bg-white border border-[#D4C5B6] rounded-full hover:border-[#681E31] hover:text-[#681E31] active:scale-[0.98] transition-all"
              >
                View Photo Gallery
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Studio Pillars */}
      <section className="salon-bg-rose border-b border-[#E5D8CC]">
        <div className="max-w-[1600px] mx-auto px-5 sm:px-8 lg:px-12 xl:px-16 py-20 lg:py-24">
          <div className="max-w-xl mb-12">
            <p className="text-sm font-semibold text-[#875F1E] mb-2">Why Choose Us</p>
            <h2 className="font-serif text-4xl sm:text-5xl font-semibold text-[#181110]">
              Craft, care &amp; consistency in every appointment.
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 pt-4 border-t border-[#E2D4C7]">
            {PILLARS.map((pillar, idx) => (
              <motion.div
                key={pillar.num}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{ duration: 0.45, delay: idx * 0.06, ease: EASE }}
                className="pt-4 space-y-2"
              >
                <span className="font-serif text-2xl font-semibold text-[#875F1E] tabular-nums">
                  {pillar.num}.
                </span>
                <h3 className="font-serif text-2xl font-semibold text-[#181110]">
                  {pillar.title}
                </h3>
                <p className="text-[15px] text-[#4F403C] leading-relaxed">{pillar.text}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Visit & Map */}
      <section className="bg-[#FFFCFA]">
        <div className="max-w-[1600px] mx-auto px-5 sm:px-8 lg:px-12 xl:px-16 py-20 lg:py-24 grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-5 bg-white border border-[#E7DDD4] rounded-2xl p-8 space-y-6">
            <div>
              <p className="text-sm font-semibold text-[#875F1E] mb-1.5">
                Studio Hours &amp; Contact
              </p>
              <h2 className="font-serif text-4xl font-semibold text-[#181110]">Plan Your Visit</h2>
            </div>

            <div className="space-y-4 text-[15px] text-[#463835]">
              <div className="flex items-start gap-3">
                <Clock className="w-5 h-5 mt-0.5 text-[#A67C37] shrink-0" />
                <div>
                  <p className="font-semibold text-[#181110]">Timings</p>
                  <p className="tabular-nums">Monday – Sunday · 10:00 AM – 8:00 PM</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Phone className="w-5 h-5 mt-0.5 text-[#A67C37] shrink-0" />
                <div>
                  <p className="font-semibold text-[#181110]">Phone</p>
                  <a
                    href={`tel:+91${STUDIO.phones[0]}`}
                    className="hover:text-[#681E31] tabular-nums"
                  >
                    +91 {STUDIO.phones[0]}
                  </a>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <MessageCircle className="w-5 h-5 mt-0.5 text-[#1D6B41] shrink-0" />
                <div>
                  <p className="font-semibold text-[#181110]">WhatsApp</p>
                  <a
                    href={buildWhatsAppUrl()}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-allow-copy="true"
                    className="text-[#1D6B41] font-medium hover:underline tabular-nums"
                  >
                    Chat on WhatsApp (+91 {STUDIO.phones[0]})
                  </a>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Mail className="w-5 h-5 mt-0.5 text-[#A67C37] shrink-0" />
                <div>
                  <p className="font-semibold text-[#181110]">Email</p>
                  <a
                    href={`mailto:${STUDIO.email}`}
                    className="hover:text-[#681E31] break-all"
                  >
                    {STUDIO.email}
                  </a>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <MapPin className="w-5 h-5 mt-0.5 text-[#A67C37] shrink-0" />
                <div>
                  <p className="font-semibold text-[#181110]">Address</p>
                  <p className="leading-relaxed">{STUDIO.address}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Instagram className="w-5 h-5 mt-0.5 text-[#A67C37] shrink-0" />
                <div>
                  <p className="font-semibold text-[#181110]">Instagram</p>
                  <a
                    href={STUDIO.instagramUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[#681E31] font-medium hover:underline"
                  >
                    {STUDIO.instagramHandle}
                  </a>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 min-h-[380px] rounded-2xl overflow-hidden bg-white p-2 border border-[#E7DDD4] shadow-[0_20px_48px_-26px_rgba(24,17,16,0.18)]">
            <iframe
              title="Panchi Beauty Studio location"
              src={STUDIO.mapsEmbedUrl}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              className="w-full h-full min-h-[380px] rounded-xl border-0"
            />
          </div>
        </div>
      </section>
    </div>
  );
}
