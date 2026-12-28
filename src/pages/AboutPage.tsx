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
  Phone,
  ShieldCheck,
  Sparkles,
  Star,
} from 'lucide-react';
import { StudioImage } from '../components/StudioImage';
import { STUDIO } from '../lib/constants';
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
    <div className="bg-[#FDFBF8]">
      {/* Header */}
      <section className="bg-[#FBF4F3] border-b border-[#E8DCD9]">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="max-w-7xl mx-auto px-5 sm:px-8 py-14 sm:py-16"
        >
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-medium text-[#655553] mb-3">
            <span className="uppercase tracking-[0.14em] text-[#A68246]">Our Story</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 text-[#261F1E] tabular-nums">
              <Star className="w-3.5 h-3.5 fill-[#A68246] text-[#A68246]" />
              {STUDIO.googleRating} Google Rating
            </span>
          </div>
          <h1 className="font-serif text-4xl sm:text-5xl font-semibold text-[#261F1E] mb-3">
            About {STUDIO.name}
          </h1>
          <p className="text-sm sm:text-base text-[#655553] max-w-2xl leading-relaxed">
            {STUDIO.tagline}. Timeless makeup artistry, hair care, nail art, and skincare rooted
            in warm Godhra hospitality.
          </p>
        </motion.div>
      </section>

      {/* Real Artist & Storefront Story */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 py-16 lg:py-24 border-b border-[#EFE6E3]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-stretch">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.12 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4 items-stretch"
          >
            <div className="rounded-xl overflow-hidden border border-[#E8DCD9] bg-[#FBF4F3] sm:col-span-2 aspect-[16/10]">
              <StudioImage
                src={STUDIO.images.artistWork}
                alt="Panchi Beauty Studio makeup artist working on a bride"
                className="w-full h-full object-cover object-top transition-transform duration-500 hover:scale-[1.02]"
                fallbackLabel="Panchi Beauty Studio Artist"
              />
            </div>
            <div className="rounded-xl overflow-hidden border border-[#E8DCD9] bg-[#FBF4F3] aspect-[4/3]">
              <StudioImage
                src={STUDIO.images.storefront}
                alt="Panchi Beauty Studio storefront sign in Shala Pol, Godhra"
                className="w-full h-full object-cover object-center transition-transform duration-500 hover:scale-[1.02]"
                fallbackLabel="Godhra Studio Exterior"
              />
            </div>
            <div className="rounded-xl overflow-hidden border border-[#E8DCD9] bg-[#FBF4F3] aspect-[4/3]">
              <StudioImage
                src={STUDIO.images.redTwirl}
                alt="Bride in red bandhani lehenga inside Panchi Beauty Studio"
                className="w-full h-full object-cover object-top transition-transform duration-500 hover:scale-[1.02]"
                fallbackLabel="Studio Portfolio"
              />
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.12 }}
            transition={{ duration: 0.45, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6 flex flex-col justify-center space-y-5"
          >
            <p className="text-xs font-medium tracking-[0.14em] uppercase text-[#A68246]">
              Founder Philosophy
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#261F1E] leading-tight">
              Beauty that feels effortless, timeless, and deeply personal.
            </h2>
            <p className="text-sm sm:text-base text-[#655553] leading-relaxed">
              {STUDIO.ownerStory}
            </p>
            <p className="text-sm sm:text-base text-[#655553] leading-relaxed">
              Located in Shala Pol, Kachhiyawad, our studio brings together{' '}
              {SERVICES.length} carefully curated treatments spanning wedding &amp; party makeup, Gujarati
              Panetar &amp; Patola draping, floral hairstyles, nail art, L&apos;Oreal
              hair services, manicure and pedicure spas, body polishing, and men&apos;s
              grooming.
            </p>
            <p className="inline-flex items-center gap-2 text-sm font-medium text-[#261F1E] tabular-nums">
              <Star className="w-4 h-4 fill-[#A68246] text-[#A68246]" />
              <span>Rated {STUDIO.googleRating} / 5 on Google by our guests</span>
            </p>
            <div className="pt-2 flex flex-wrap gap-3">
              <Link
                to="/booking"
                className="inline-flex items-center gap-2 px-6 py-3 text-sm font-medium text-white bg-[#9E4B5A] rounded-md hover:bg-[#7F3845] transition-colors"
              >
                <span>Book Appointment</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/reviews"
                className="inline-flex items-center px-6 py-3 text-sm font-medium text-[#261F1E] bg-white border border-[#E8DCD9] rounded-md hover:bg-[#FBF4F3] transition-colors"
              >
                Read &amp; Write Reviews
              </Link>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Why Choose Us */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 py-16 lg:py-24 border-b border-[#EFE6E3]">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="max-w-xl mb-12"
        >
          <p className="text-xs font-medium tracking-[0.14em] uppercase text-[#A68246] mb-2">
            Why Choose Us
          </p>
          <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#261F1E]">
            Craft, care &amp; consistency in every appointment.
          </h2>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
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
                className="bg-white border border-[#E8DCD9] rounded-lg p-7 space-y-3 hover:shadow-xs transition-shadow"
              >
                <div className="w-10 h-10 rounded-md bg-[#FBF4F3] border border-[#EFE6E3] flex items-center justify-center text-[#9E4B5A]">
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="font-serif text-xl font-semibold text-[#261F1E]">
                  {pillar.title}
                </h3>
                <p className="text-sm text-[#655553] leading-relaxed">{pillar.text}</p>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* Timings & Location */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 py-16 lg:py-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-5 bg-white border border-[#E8DCD9] rounded-xl p-8 space-y-6">
            <div>
              <p className="text-xs font-medium tracking-[0.14em] uppercase text-[#A68246] mb-2">
                Studio Hours &amp; Contact
              </p>
              <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#261F1E]">
                Plan Your Visit
              </h2>
            </div>

            <div className="space-y-4 text-sm text-[#655553]">
              <div className="flex items-start gap-3">
                <Clock className="w-4 h-4 mt-1 text-[#A68246] shrink-0" />
                <div>
                  <p className="font-medium text-[#261F1E]">Timings</p>
                  <p className="tabular-nums">Monday – Sunday · 10:00 AM – 8:00 PM</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Phone className="w-4 h-4 mt-1 text-[#A68246] shrink-0" />
                <div>
                  <p className="font-medium text-[#261F1E]">Phone</p>
                  <p className="tabular-nums flex flex-wrap gap-x-2">
                    {STUDIO.phones.map((phone, idx) => (
                      <span key={phone}>
                        <a href={`tel:+91${phone}`} className="hover:text-[#9E4B5A]">
                          +91 {phone}
                        </a>
                        {idx < STUDIO.phones.length - 1 && <span aria-hidden="true"> ·</span>}
                      </span>
                    ))}
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Mail className="w-4 h-4 mt-1 text-[#A68246] shrink-0" />
                <div>
                  <p className="font-medium text-[#261F1E]">Email</p>
                  <a
                    href={`mailto:${STUDIO.email}`}
                    className="hover:text-[#9E4B5A] break-all"
                  >
                    {STUDIO.email}
                  </a>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <MapPin className="w-4 h-4 mt-1 text-[#A68246] shrink-0" />
                <div>
                  <p className="font-medium text-[#261F1E]">Address</p>
                  <p className="leading-relaxed">{STUDIO.address}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Instagram className="w-4 h-4 mt-1 text-[#A68246] shrink-0" />
                <div>
                  <p className="font-medium text-[#261F1E]">Instagram</p>
                  <a
                    href={STUDIO.instagramUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[#9E4B5A] hover:text-[#7F3845] underline underline-offset-2"
                  >
                    {STUDIO.instagramHandle}
                  </a>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 min-h-[340px] rounded-xl overflow-hidden border border-[#E8DCD9] bg-[#FBF4F3]">
            <iframe
              title="Panchi Beauty Studio location"
              src={STUDIO.mapsEmbedUrl}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              className="w-full h-full min-h-[340px] border-0"
            />
          </div>
        </div>
      </section>
    </div>
  );
}
