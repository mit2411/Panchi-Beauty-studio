import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Award,
  Clock,
  Crown,
  Instagram,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  ShieldCheck,
  Sparkles,
  Star,
} from 'lucide-react';
import { StudioImage } from '../components/StudioImage';
import { STUDIO, buildWhatsAppUrl } from '../lib/constants';
import { SERVICES } from '../lib/services';

const PILLARS = [
  {
    icon: Award,
    title: 'Personalised Artistry',
    text: 'Every makeup look, facial, and haircut begins with understanding your skin tone, hair texture, and personal comfort.',
  },
  {
    icon: Sparkles,
    title: 'Genuine Salon Formulations',
    text: "We work strictly with trusted lines including L'Oreal Inoa & Majirel, O3+, Casmara, Korean K-beauty, and The Body Shop.",
  },
  {
    icon: ShieldCheck,
    title: 'Strict Studio Hygiene',
    text: 'Tools are sterilised between appointments, fresh towels are prepared for every guest, and delicate waxing uses clean single-use supplies.',
  },
  {
    icon: Crown,
    title: 'Complete Family Studio',
    text: 'Wedding & party makeup, pre-wedding facials, nail extensions, mom & daughter haircuts, and dedicated men’s grooming under one roof.',
  },
];

export function AboutPage() {
  return (
    <div className="bg-[#FAF7F2]">
      {/* Header */}
      <section className="bg-gradient-to-b from-[#F9F1F2] via-[#FAF7F2] to-[#FAF7F2] border-b border-[#E5D5C5]">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="max-w-7xl mx-auto px-5 sm:px-8 py-14 sm:py-16"
        >
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-medium text-[#5F4F4D] mb-3">
            <span className="w-6 h-px bg-[#B08D57]" />
            <span className="uppercase tracking-[0.16em] text-[#A68246]">Our Story</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 text-[#241C1B] tabular-nums">
              <Star className="w-3.5 h-3.5 fill-[#B08D57] text-[#B08D57]" />
              {STUDIO.googleRating} Google Rating
            </span>
          </div>
          <h1 className="font-serif text-4xl sm:text-5xl font-semibold text-[#241C1B] mb-3">
            About {STUDIO.name}
          </h1>
          <p className="text-sm sm:text-base text-[#5F4F4D] max-w-2xl leading-relaxed">
            {STUDIO.tagline}. Timeless makeup artistry, hair care, nail art, and skincare rooted
            in warm Godhra hospitality.
          </p>
        </motion.div>
      </section>

      {/* Real Artist & Storefront Story */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 py-16 lg:py-24 border-b border-[#E7DCD6]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-stretch">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.12 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4 items-stretch"
          >
            <div className="p-1.5 rounded-2xl bg-white border border-[#E5D5C5] shadow-xs sm:col-span-2 aspect-[16/10]">
              <div className="w-full h-full rounded-xl overflow-hidden bg-[#F9F1F2]">
                <StudioImage
                  src={STUDIO.images.artistWork}
                  alt="Panchi Beauty Studio makeup artist working on a bride"
                  className="w-full h-full object-cover object-top transition-transform duration-500 hover:scale-[1.02]"
                  fallbackLabel="Panchi Beauty Studio Artist"
                />
              </div>
            </div>
            <div className="p-1.5 rounded-2xl bg-white border border-[#E5D5C5] shadow-xs aspect-[4/3]">
              <div className="w-full h-full rounded-xl overflow-hidden bg-[#F9F1F2]">
                <StudioImage
                  src={STUDIO.images.storefront}
                  alt="Panchi Beauty Studio storefront sign in Shala Pol, Godhra"
                  className="w-full h-full object-cover object-center transition-transform duration-500 hover:scale-[1.02]"
                  fallbackLabel="Godhra Studio Exterior"
                />
              </div>
            </div>
            <div className="p-1.5 rounded-2xl bg-white border border-[#E5D5C5] shadow-xs aspect-[4/3]">
              <div className="w-full h-full rounded-xl overflow-hidden bg-[#F9F1F2]">
                <StudioImage
                  src={STUDIO.images.redTwirl}
                  alt="Bride in red bandhani lehenga inside Panchi Beauty Studio"
                  className="w-full h-full object-cover object-top transition-transform duration-500 hover:scale-[1.02]"
                  fallbackLabel="Studio Portfolio"
                />
              </div>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.12 }}
            transition={{ duration: 0.45, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6 flex flex-col justify-center space-y-5"
          >
            <div className="flex items-center gap-2.5">
              <span className="w-6 h-px bg-[#B08D57]" />
              <p className="text-xs font-medium tracking-[0.16em] uppercase text-[#A68246]">
                Founder Philosophy
              </p>
            </div>
            <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#241C1B] leading-tight">
              Beauty that feels effortless, timeless, and deeply personal.
            </h2>
            <p className="text-sm sm:text-base text-[#5F4F4D] leading-relaxed">
              {STUDIO.ownerStory}
            </p>
            <p className="text-sm sm:text-base text-[#5F4F4D] leading-relaxed">
              Located in Shala Pol, Kachhiyawad, our studio brings together{' '}
              {SERVICES.length} carefully curated treatments spanning wedding &amp; party makeup, Gujarati
              Panetar &amp; Patola draping, floral hairstyles, nail art, L&apos;Oreal
              hair services, manicure and pedicure spas, body polishing, and men&apos;s
              grooming.
            </p>
            <p className="inline-flex items-center gap-2 text-sm font-medium text-[#241C1B] tabular-nums">
              <Star className="w-4 h-4 fill-[#B08D57] text-[#B08D57]" />
              <span>Rated {STUDIO.googleRating} / 5 on Google by our guests</span>
            </p>
            <div className="pt-2 flex flex-wrap gap-3">
              <Link
                to="/booking"
                className="inline-flex items-center gap-2 px-6 py-3 text-sm font-medium text-white bg-[#8C3949] rounded-md hover:bg-[#6E2937] transition-colors shadow-xs"
              >
                <span>Book Appointment</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/reviews"
                className="inline-flex items-center px-6 py-3 text-sm font-medium text-[#241C1B] bg-white border border-[#D9C49C] rounded-md hover:bg-[#F9F1F2] transition-colors"
              >
                Read &amp; Write Reviews
              </Link>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Why Choose Us */}
      <section className="bg-[#181312] text-[#F5EFEA] border-b border-[#2F2624]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-16 lg:py-24">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="max-w-xl mb-12"
          >
            <div className="flex items-center gap-2.5 mb-2">
              <span className="w-6 h-px bg-[#D9B97D]" />
              <p className="text-xs font-medium tracking-[0.16em] uppercase text-[#D9B97D]">
                Why Choose Us
              </p>
            </div>
            <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-white">
              Craft, care &amp; consistency in every appointment.
            </h2>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {PILLARS.map((pillar, index) => {
              const Icon = pillar.icon;
              return (
                <motion.div
                  key={pillar.title}
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.15 }}
                  transition={{ duration: 0.42, delay: index * 0.06, ease: [0.16, 1, 0.3, 1] }}
                  whileHover={{ y: -2 }}
                  className="bg-[#221B1A] border border-[#382D2B] rounded-xl p-7 space-y-3 hover:border-[#C7A76C] transition-colors"
                >
                  <div className="w-10 h-10 rounded-lg bg-[#2D2220] border border-[#493A37] flex items-center justify-center text-[#D9B97D]">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="font-serif text-xl font-semibold text-white">
                    {pillar.title}
                  </h3>
                  <p className="text-sm text-[#CFC4BE] leading-relaxed">{pillar.text}</p>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Timings & Location */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 py-16 lg:py-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-5 bg-white border border-[#E7DCD6] rounded-xl p-8 space-y-6 shadow-xs">
            <div>
              <div className="flex items-center gap-2.5 mb-2">
                <span className="w-5 h-px bg-[#B08D57]" />
                <p className="text-xs font-medium tracking-[0.16em] uppercase text-[#A68246]">
                  Studio Hours &amp; Contact
                </p>
              </div>
              <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#241C1B]">
                Plan Your Visit
              </h2>
            </div>

            <div className="space-y-4 text-sm text-[#5F4F4D]">
              <div className="flex items-start gap-3">
                <Clock className="w-4 h-4 mt-1 text-[#B08D57] shrink-0" />
                <div>
                  <p className="font-medium text-[#241C1B]">Timings</p>
                  <p className="tabular-nums">Monday – Sunday · 10:00 AM – 8:00 PM</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Phone className="w-4 h-4 mt-1 text-[#B08D57] shrink-0" />
                <div>
                  <p className="font-medium text-[#241C1B]">Phone</p>
                  <p className="tabular-nums flex flex-wrap gap-x-2">
                    {STUDIO.phones.map((phone, idx) => (
                      <span key={phone}>
                        <a href={`tel:+91${phone}`} className="hover:text-[#8C3949]">
                          +91 {phone}
                        </a>
                        {idx < STUDIO.phones.length - 1 && <span aria-hidden="true"> ·</span>}
                      </span>
                    ))}
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <MessageCircle className="w-4 h-4 mt-1 text-[#1F6E43] shrink-0" />
                <div>
                  <p className="font-medium text-[#241C1B]">WhatsApp</p>
                  <a
                    href={buildWhatsAppUrl()}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-allow-copy="true"
                    className="text-[#1F6E43] font-medium hover:underline tabular-nums"
                  >
                    Chat on WhatsApp (+91 {STUDIO.phones[0]})
                  </a>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Mail className="w-4 h-4 mt-1 text-[#B08D57] shrink-0" />
                <div>
                  <p className="font-medium text-[#241C1B]">Email</p>
                  <a
                    href={`mailto:${STUDIO.email}`}
                    className="hover:text-[#8C3949] break-all"
                  >
                    {STUDIO.email}
                  </a>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <MapPin className="w-4 h-4 mt-1 text-[#B08D57] shrink-0" />
                <div>
                  <p className="font-medium text-[#241C1B]">Address</p>
                  <p className="leading-relaxed">{STUDIO.address}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Instagram className="w-4 h-4 mt-1 text-[#B08D57] shrink-0" />
                <div>
                  <p className="font-medium text-[#241C1B]">Instagram</p>
                  <a
                    href={STUDIO.instagramUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[#8C3949] hover:text-[#6E2937] underline underline-offset-2"
                  >
                    {STUDIO.instagramHandle}
                  </a>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 min-h-[340px] p-1.5 rounded-2xl bg-white border border-[#E5D5C5] shadow-xs">
            <div className="w-full h-full min-h-[340px] rounded-xl overflow-hidden bg-[#F9F1F2]">
              <iframe
                title="Panchi Beauty Studio location"
                src={STUDIO.mapsEmbedUrl}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                className="w-full h-full min-h-[340px] border-0"
              />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
