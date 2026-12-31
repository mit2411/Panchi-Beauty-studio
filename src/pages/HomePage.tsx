import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Award,
  ChevronDown,
  Crown,
  Instagram,
  Mail,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  ShieldCheck,
  Sparkles,
  Star,
} from 'lucide-react';
import { StudioImage } from '../components/StudioImage';
import { STUDIO, buildWhatsAppUrl, formatINR } from '../lib/constants';
import { FEATURED_SERVICES, SERVICES } from '../lib/services';
import { ReviewRecord, fetchReviews, subscribeToReviews } from '../lib/reviews';
import { isSupabaseConfigured } from '../lib/supabase';

const GALLERY_PREVIEW = [
  {
    src: STUDIO.images.emeraldKundan,
    alt: 'Royal emerald and kundan makeup look at Panchi Beauty Studio',
    title: 'Signature Royal Makeup',
    category: 'Makeup',
  },
  {
    src: STUDIO.images.bunRed,
    alt: 'Traditional bun with red flowers and kundan hair brooch',
    title: 'Floral Kundan Updo',
    category: 'Hairstyles',
  },
  {
    src: STUDIO.images.greenPatola,
    alt: 'Gujarati Patola and green silk saree look with gold jewelry',
    title: 'Gujarati Patola Draping',
    category: 'Draping',
  },
  {
    src: STUDIO.images.artistWork,
    alt: 'Panchi Beauty Studio makeup artist working on eye makeup',
    title: 'Behind The Chair',
    category: 'Team',
  },
  {
    src: STUDIO.images.maroonVelvet,
    alt: 'Royal maroon velvet lehenga portrait with bangles and kaleere',
    title: 'Royal Velvet Look',
    category: 'Makeup',
  },
  {
    src: STUDIO.images.floralWaves,
    alt: 'Long wavy hairstyle with cascading flowers and baby breath',
    title: 'Cascading Floral Waves',
    category: 'Hairstyles',
  },
];

const WHY_CHOOSE_US = [
  {
    icon: Award,
    title: 'Expert Staff',
    description:
      'Experienced makeup artists and stylists dedicated to flattering undertones and calm, unhurried care.',
  },
  {
    icon: Sparkles,
    title: 'Premium Products',
    description:
      "Authentic L'Oreal Inoa & Majirel, O3+, Casmara, Korean K-beauty, and The Body Shop rituals.",
  },
  {
    icon: ShieldCheck,
    title: 'Hygienic Care',
    description:
      'Sanitised tools, fresh linens, and single-use essentials prepared carefully before every appointment.',
  },
  {
    icon: Crown,
    title: 'Wedding & Glam Specialists',
    description:
      'Wedding-day glam, Panetar draping, floral hairstyles, nail art, pre-wedding facials, and family looks.',
  },
];

const HOME_FAQS = [
  {
    question: 'Where is Panchi Beauty Studio located in Godhra?',
    answer:
      'Panchi Beauty Studio is located at 1 423 1, Shala Pol, Kachhiyawad, Godhra-389001, Gujarat. Call +91 8511284869 for directions or quick appointments.',
  },
  {
    question: 'What are the opening hours of Panchi Beauty Studio?',
    answer:
      'The studio is open daily from 10:00 AM to 8:00 PM, Monday through Sunday, with convenient 30-minute online booking slots.',
  },
  {
    question: 'How can I book an appointment online?',
    answer:
      'Open the Booking page, select one or more services from our 100-service menu, choose your preferred date and time slot, and submit to receive your Booking ID pass and invoice instantly.',
  },
  {
    question: 'Does Panchi Beauty Studio provide outstation wedding makeup from Godhra?',
    answer:
      'Yes. Our makeup team travels from Godhra to destination wedding venues across Panchmahal and Gujarat. Choose the Long-Distance Marriage Makeup tab on our Booking page to share your venue details.',
  },
  {
    question: 'What beauty, hair, and makeup services are available with prices?',
    answer:
      'We offer 100 services across Makeup (from ₹1,600), Facials & Skin Care (from ₹350), Hair Services including L’Oreal colour & Keratin (from ₹200), Nails & Extensions, Manicure & Pedicure (from ₹220), Waxing, Bleach/D-Tan, and Men’s Grooming (from ₹100).',
  },
];

export function HomePage() {
  const [recentReviews, setRecentReviews] = useState<ReviewRecord[]>([]);
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let active = true;
    const load = () => {
      fetchReviews(3)
        .then((rows) => {
          if (active) setRecentReviews(rows);
        })
        .catch(() => {});
    };
    load();
    const unsubscribe = subscribeToReviews(load);
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const revealEase: [number, number, number, number] = [0.16, 1, 0.3, 1];

  return (
    <div className="bg-[#FAF7F2]">
      {/* 1. Hero Section — Studio storefront photo only */}
      <section className="relative overflow-hidden border-b border-[#E5D5C5] bg-gradient-to-b from-[#F9F1F2] via-[#FAF7F2] to-[#FAF7F2]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-16 lg:py-24 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: revealEase }}
            className="lg:col-span-7 flex flex-col justify-center"
          >
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-medium text-[#655553] mb-5">
              <span className="w-6 h-px bg-[#B08D57]" aria-hidden="true" />
              <span className="uppercase tracking-[0.16em] text-[#A68246]">
                {STUDIO.tagline}
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 text-[#241C1B] tabular-nums">
                <Star className="w-3.5 h-3.5 fill-[#B08D57] text-[#B08D57]" />
                {STUDIO.googleRating} on Google
              </span>
            </div>

            <h1 className="font-serif text-[clamp(2.45rem,4.5vw,4.25rem)] font-semibold leading-[1.08] tracking-tight text-[#241C1B] mb-6">
              Timeless beauty artistry crafted with grace in Godhra.
            </h1>

            <p className="text-base text-[#524543] leading-relaxed mb-9 max-w-xl">
              From HD wedding makeup and Panetar draping to Korean glass-skin facials, L&apos;Oreal
              hair care, nail art, and men&apos;s grooming — explore all {SERVICES.length} services
              with transparent pricing at {STUDIO.name}.
            </p>

            <div className="flex flex-wrap items-center gap-4">
              <motion.div whileHover={{ y: -1 }} whileTap={{ scale: 0.985 }} transition={{ duration: 0.16 }}>
                <Link
                  to="/booking"
                  className="inline-flex items-center gap-2 px-7 py-3.5 text-sm font-medium text-white bg-[#8C3949] rounded-md hover:bg-[#6E2937] transition-colors whitespace-nowrap shadow-[0_10px_25px_-12px_rgba(140,57,73,0.7)]"
                >
                  <span>Book Appointment</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </motion.div>
              <motion.div whileHover={{ y: -1 }} whileTap={{ scale: 0.985 }} transition={{ duration: 0.16 }}>
                <Link
                  to="/services"
                  className="inline-flex items-center gap-2 px-7 py-3.5 text-sm font-medium text-[#241C1B] bg-white border border-[#D9C49C] rounded-md hover:bg-[#F9F1F2] transition-colors whitespace-nowrap"
                >
                  <span>View Services</span>
                </Link>
              </motion.div>
            </div>

            <p className="mt-8 text-xs text-[#655553] tabular-nums">
              Open Daily · 10:00 AM – 8:00 PM · Call {STUDIO.phones[0]}
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.55, delay: 0.08, ease: revealEase }}
            className="lg:col-span-5"
          >
            <div className="p-2.5 bg-white border border-[#E5D5C5] rounded-2xl shadow-[0_24px_54px_-26px_rgba(36,28,27,0.28)]">
              <div className="rounded-xl overflow-hidden bg-[#F9F1F2] aspect-[4/3]">
                <StudioImage
                  src={STUDIO.images.storefront}
                  alt="Panchi Beauty Studio storefront in Shala Pol, Godhra"
                  className="w-full h-full object-cover object-center transition-transform duration-700 hover:scale-[1.02]"
                  fallbackLabel="Panchi Beauty Studio Storefront"
                />
              </div>
            </div>
            <p className="text-center text-xs text-[#655553] mt-3.5 italic">
              Our studio entrance at Shala Pol, Kachhiyawad, Godhra
            </p>
          </motion.div>
        </div>
      </section>

      {/* 2. About Preview */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 py-20 lg:py-24 border-b border-[#EAE0DA]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.48, ease: revealEase }}
            className="lg:col-span-5"
          >
            <div className="p-2 bg-white border border-[#E5D5C5] rounded-2xl shadow-sm">
              <div className="rounded-xl overflow-hidden bg-[#F9F1F2] aspect-[4/3]">
                <StudioImage
                  src={STUDIO.images.artistWork}
                  alt="Makeup artist applying eye makeup at Panchi Beauty Studio"
                  className="w-full h-full object-cover object-top transition-transform duration-500 hover:scale-[1.02]"
                  fallbackLabel="Panchi Beauty Studio Team"
                />
              </div>
            </div>
          </motion.div>
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.48, delay: 0.08, ease: revealEase }}
            className="lg:col-span-7 space-y-5"
          >
            <div className="flex items-center gap-2.5">
              <span className="w-6 h-px bg-[#B08D57]" aria-hidden="true" />
              <p className="text-xs font-medium tracking-[0.16em] uppercase text-[#A68246]">
                About Our Studio
              </p>
            </div>
            <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#241C1B] leading-tight">
              Trusted by brides &amp; families across Godhra.
            </h2>
            <p className="text-base text-[#655553] leading-relaxed max-w-2xl">
              {STUDIO.ownerStory}
            </p>
            <div className="flex flex-wrap items-center gap-6 pt-1 text-sm">
              <span className="inline-flex items-center gap-1.5 font-medium text-[#241C1B] tabular-nums">
                <Star className="w-4 h-4 fill-[#B08D57] text-[#B08D57]" />
                {STUDIO.googleRating} ★ Google Rating
              </span>
              <Link
                to="/about"
                className="inline-flex items-center gap-2 font-medium text-[#8C3949] hover:text-[#6E2937] transition-colors border-b border-[#D9C49C] pb-0.5"
              >
                <span>Read More</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </motion.div>
        </div>
      </section>

      {/* 3. Featured Services */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 py-20 lg:py-24">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.45, ease: revealEase }}
          className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-12"
        >
          <div>
            <div className="flex items-center gap-2.5 mb-2">
              <span className="w-6 h-px bg-[#B08D57]" aria-hidden="true" />
              <p className="text-xs font-medium tracking-[0.16em] uppercase text-[#A68246]">
                Signature Menu
              </p>
            </div>
            <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#241C1B]">
              Featured Services
            </h2>
          </div>
          <Link
            to="/services"
            className="inline-flex items-center gap-2 text-sm font-medium text-[#8C3949] hover:text-[#6E2937] transition-colors whitespace-nowrap"
          >
            <span>Explore all {SERVICES.length} services</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </motion.div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7">
          {FEATURED_SERVICES.map((service, index) => (
            <motion.article
              key={service.id}
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.12 }}
              transition={{ duration: 0.42, delay: Math.min(index * 0.05, 0.25), ease: revealEase }}
              whileHover={{ y: -3 }}
              className="group bg-white border border-[#E7DCD6] rounded-xl overflow-hidden flex flex-col hover:border-[#C7A76C] hover:shadow-[0_18px_38px_-20px_rgba(110,41,55,0.2)] transition-all duration-300"
            >
              <div className="aspect-[4/3] w-full overflow-hidden bg-[#F9F1F2]">
                <StudioImage
                  src={service.image || '/src/assets/images/featured_studio_interior_1798441660727.jpg'}
                  alt={service.name}
                  className="w-full h-full object-cover object-center transition-transform duration-500 group-hover:scale-[1.03]"
                  fallbackLabel={service.category}
                />
              </div>
              <div className="p-6 flex-1 flex flex-col">
                <p className="text-[11px] uppercase tracking-[0.12em] text-[#A68246] mb-1.5">
                  {service.category}
                </p>
                <h3 className="font-serif text-xl font-semibold text-[#241C1B] leading-snug mb-2">
                  {service.name}
                </h3>
                <p className="text-sm text-[#655553] leading-relaxed mb-5 flex-1">
                  {service.description}
                </p>
                <div className="pt-3.5 border-t border-[#F0E6E0] flex items-center justify-between gap-4">
                  <span className="text-sm font-semibold text-[#241C1B] tabular-nums">
                    {formatINR(service.price)} onwards
                  </span>
                  <Link
                    to={`/booking?service=${encodeURIComponent(service.id)}`}
                    className="text-xs font-medium text-[#8C3949] hover:text-[#6E2937] transition-colors whitespace-nowrap"
                  >
                    Book Now →
                  </Link>
                </div>
              </div>
            </motion.article>
          ))}
        </div>

        {/* Outstation / Long-Distance Marriage Makeup Callout */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.15 }}
          transition={{ duration: 0.45, ease: revealEase }}
          className="mt-12 bg-[#F9F1F2] border border-[#E5D5C5] rounded-2xl p-7 sm:p-9 flex flex-col lg:flex-row lg:items-center justify-between gap-6 shadow-2xs"
        >
          <div className="space-y-2 max-w-2xl">
            <p className="inline-flex items-center gap-2 text-xs font-medium tracking-[0.16em] uppercase text-[#A68246]">
              <Navigation className="w-3.5 h-3.5" />
              <span>Outstation &amp; Destination Weddings</span>
            </p>
            <h3 className="font-serif text-2xl sm:text-3xl font-semibold text-[#241C1B]">
              Booking Makeup for a Long-Distance Marriage?
            </h3>
            <p className="text-sm text-[#5F4F4D] leading-relaxed">
              Our studio artists travel from Godhra to Vadodara, Ahmedabad, Surat, Udaipur, and
              destination venues across Gujarat and nearby states. Enter your city, ceremonies,
              and family looks for an instant travel estimate.
            </p>
          </div>
          <Link
            to="/booking?mode=outstation"
            className="inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-medium text-white bg-[#8C3949] rounded-md hover:bg-[#6E2937] transition-colors whitespace-nowrap shrink-0 shadow-xs"
          >
            <span>Book Outstation Marriage Makeup</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </motion.div>
      </section>

      {/* 4. Why Choose Us — Luxury dark espresso atelier band */}
      <section className="bg-[#181312] text-[#FAF7F2] border-y border-[#C7A76C]/30">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-20 lg:py-24">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.45, ease: revealEase }}
            className="max-w-xl mb-12"
          >
            <div className="flex items-center gap-2.5 mb-2">
              <span className="w-6 h-px bg-[#D9B97D]" aria-hidden="true" />
              <p className="text-xs font-medium tracking-[0.16em] uppercase text-[#D9B97D]">
                Studio Standard
              </p>
            </div>
            <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#FAF7F2]">
              Why Choose {STUDIO.name}
            </h2>
          </motion.div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
            {WHY_CHOOSE_US.map((item, index) => {
              const Icon = item.icon;
              return (
                <motion.div
                  key={item.title}
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.15 }}
                  transition={{ duration: 0.42, delay: index * 0.06, ease: revealEase }}
                  className="bg-[#221B1A] border border-[#C7A76C]/25 rounded-xl p-6 space-y-3.5"
                >
                  <div className="w-10 h-10 rounded-lg bg-[#181312] border border-[#C7A76C]/45 flex items-center justify-center text-[#D9B97D]">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="font-serif text-xl font-semibold text-[#FAF7F2]">
                    {item.title}
                  </h3>
                  <p className="text-sm text-[#CEC2BE] leading-relaxed">
                    {item.description}
                  </p>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 5. Gallery Preview */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 py-20 lg:py-24 border-b border-[#EAE0DA]">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.45, ease: revealEase }}
          className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-12"
        >
          <div>
            <div className="flex items-center gap-2.5 mb-2">
              <span className="w-6 h-px bg-[#B08D57]" aria-hidden="true" />
              <p className="text-xs font-medium tracking-[0.16em] uppercase text-[#A68246]">
                Real Brides &amp; Work
              </p>
            </div>
            <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#241C1B]">
              Gallery Preview
            </h2>
          </div>
          <Link
            to="/gallery"
            className="inline-flex items-center gap-2 text-sm font-medium text-[#8C3949] hover:text-[#6E2937] transition-colors whitespace-nowrap"
          >
            <span>See all 14 studio photos</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </motion.div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {GALLERY_PREVIEW.map((photo, index) => (
            <motion.div
              key={photo.title}
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.12 }}
              transition={{ duration: 0.42, delay: Math.min(index * 0.05, 0.25), ease: revealEase }}
              whileHover={{ y: -3 }}
            >
              <Link
                to="/gallery"
                className="group block p-1.5 rounded-xl border border-[#E7DCD6] bg-white hover:border-[#C7A76C] hover:shadow-md transition-all duration-200"
              >
                <div className="aspect-[4/3] rounded-lg overflow-hidden bg-[#F9F1F2]">
                  <StudioImage
                    src={photo.src}
                    alt={photo.alt}
                    className="w-full h-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.03]"
                    fallbackLabel={photo.title}
                  />
                </div>
                <div className="px-3 py-3 flex items-center justify-between text-xs">
                  <span className="font-medium text-[#241C1B]">{photo.title}</span>
                  <span className="text-[#A68246]">{photo.category}</span>
                </div>
              </Link>
            </motion.div>
          ))}
        </div>
      </section>

      {/* 6. Reviews Preview */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 py-20 lg:py-24 border-b border-[#EAE0DA]">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.45, ease: revealEase }}
          className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10"
        >
          <div>
            <div className="flex items-center gap-2.5 mb-2">
              <span className="w-6 h-px bg-[#B08D57]" aria-hidden="true" />
              <p className="text-xs font-medium tracking-[0.16em] uppercase text-[#A68246]">
                Guest Feedback
              </p>
            </div>
            <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#241C1B]">
              Reviews &amp; Google Rating
            </h2>
          </div>
          <Link
            to="/reviews"
            className="inline-flex items-center gap-2 text-sm font-medium text-[#8C3949] hover:text-[#6E2937] transition-colors whitespace-nowrap"
          >
            <span>Write a review live</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </motion.div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-stretch">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.45, ease: revealEase }}
            className="lg:col-span-4 bg-gradient-to-br from-[#F9F1F2] to-[#F4E7E9] border border-[#E5D5C5] rounded-xl p-8 flex flex-col justify-between"
          >
            <div>
              <p className="text-xs text-[#655553] mb-2">Verified Google Rating</p>
              <div className="flex items-baseline gap-2 mb-3">
                <span className="font-serif text-5xl font-semibold text-[#241C1B] tabular-nums">
                  {STUDIO.googleRating}
                </span>
                <span className="text-sm text-[#655553]">/ 5.0</span>
              </div>
              <div className="flex items-center gap-1 mb-4" aria-label="4.3 out of 5 stars">
                {[1, 2, 3, 4].map((star) => (
                  <Star key={star} className="w-5 h-5 fill-[#B08D57] text-[#B08D57]" />
                ))}
                <Star className="w-5 h-5 text-[#B08D57]" />
              </div>
              <p className="text-sm text-[#655553] leading-relaxed">
                Share your experience directly on our website — every new review publishes
                instantly so future brides can read honest feedback.
              </p>
            </div>
            <Link
              to="/reviews"
              className="mt-6 inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#8C3949] rounded-md hover:bg-[#6E2937] transition-colors"
            >
              <span>Leave a Review</span>
            </Link>
          </motion.div>

          <div className="lg:col-span-8">
            {recentReviews.length === 0 ? (
              <motion.div
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{ duration: 0.45, delay: 0.06, ease: revealEase }}
                className="h-full bg-white border border-[#E7DCD6] rounded-xl p-8 flex flex-col items-center justify-center text-center"
              >
                <h3 className="font-serif text-2xl font-semibold text-[#241C1B] mb-2">
                  Be the first to post a review
                </h3>
                <p className="text-sm text-[#655553] max-w-md mb-5">
                  Visited {STUDIO.name} recently? Share your thoughts on our signature
                  makeup, hair styling, or skin treatments — reviews appear live immediately.
                </p>
                <Link
                  to="/reviews"
                  className="text-sm font-medium text-[#8C3949] underline underline-offset-4 hover:text-[#6E2937]"
                >
                  Open Reviews Page →
                </Link>
              </motion.div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5 h-full">
                {recentReviews.map((review, index) => (
                  <motion.article
                    key={review.id}
                    initial={{ opacity: 0, y: 16 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.15 }}
                    transition={{ duration: 0.42, delay: index * 0.06, ease: revealEase }}
                    className="bg-white border border-[#E7DCD6] rounded-xl p-5 flex flex-col justify-between shadow-2xs"
                  >
                    <div>
                      <div className="flex items-center gap-0.5 mb-2" aria-label={`${review.rating} stars`}>
                        {Array.from({ length: 5 }).map((_, i) => (
                          <Star
                            key={i}
                            className={`w-3.5 h-3.5 ${
                              i < review.rating
                                ? 'fill-[#B08D57] text-[#B08D57]'
                                : 'text-[#DED2CE]'
                            }`}
                          />
                        ))}
                      </div>
                      <p className="text-sm text-[#241C1B] leading-relaxed mb-4">
                        &ldquo;{review.comment}&rdquo;
                      </p>
                    </div>
                    <div className="pt-3 border-t border-[#F0E6E0] text-xs">
                      <p className="font-medium text-[#241C1B]">{review.reviewerName}</p>
                      {review.serviceName && (
                        <p className="text-[#655553]">{review.serviceName}</p>
                      )}
                    </div>
                  </motion.article>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 6.5 Frequently Asked Questions (matches FAQPage structured data) */}
      <section className="max-w-5xl mx-auto px-5 sm:px-8 pt-20 lg:pt-24">
        <div className="text-center max-w-2xl mx-auto mb-10">
          <div className="inline-flex items-center gap-2.5 mb-2">
            <span className="w-6 h-px bg-[#B08D57]" aria-hidden="true" />
            <p className="text-xs font-medium tracking-[0.16em] uppercase text-[#A68246]">
              Quick Answers
            </p>
            <span className="w-6 h-px bg-[#B08D57]" aria-hidden="true" />
          </div>
          <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#241C1B]">
            Frequently Asked Questions
          </h2>
        </div>

        <div className="bg-white border border-[#E5D5C5] rounded-2xl divide-y divide-[#EFE5DF] overflow-hidden shadow-2xs">
          {HOME_FAQS.map((faq, idx) => {
            const isOpen = openFaqIndex === idx;
            return (
              <div key={faq.question}>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                  className="w-full px-6 py-4.5 flex items-center justify-between gap-4 text-left hover:bg-[#FDFBF8] transition-colors cursor-pointer"
                >
                  <span className="font-medium text-sm sm:text-[15px] text-[#241C1B]">
                    {faq.question}
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 shrink-0 text-[#A68246] transition-transform duration-200 ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="px-6 pb-5 text-sm text-[#5F4F4D] leading-relaxed">
                    {faq.answer}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* 7. Contact & Google Maps */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 py-20 lg:py-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.45, ease: revealEase }}
            className="lg:col-span-5 flex flex-col justify-between space-y-8"
          >
            <div>
              <div className="flex items-center gap-2.5 mb-2">
                <span className="w-6 h-px bg-[#B08D57]" aria-hidden="true" />
                <p className="text-xs font-medium tracking-[0.16em] uppercase text-[#A68246]">
                  Visit Us In Godhra
                </p>
              </div>
              <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#241C1B] mb-4">
                Contact &amp; Directions
              </h2>
              <p className="text-sm text-[#655553] leading-relaxed">
                Drop in for a consultation or reserve your preferred time slot online.
              </p>
            </div>

            <div className="space-y-5 text-sm">
              <div className="flex items-start gap-3">
                <Phone className="w-4 h-4 mt-1 text-[#A68246] shrink-0" />
                <div>
                  <p className="font-medium text-[#241C1B] mb-0.5">Phone Numbers</p>
                  <div className="flex flex-wrap gap-x-2 gap-y-1 text-[#655553] tabular-nums">
                    {STUDIO.phones.map((phone, idx) => (
                      <span key={phone}>
                        <a href={`tel:+91${phone}`} className="hover:text-[#8C3949]">
                          +91 {phone}
                        </a>
                        {idx < STUDIO.phones.length - 1 && <span aria-hidden="true"> ·</span>}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Mail className="w-4 h-4 mt-1 text-[#A68246] shrink-0" />
                <div>
                  <p className="font-medium text-[#241C1B] mb-0.5">Email</p>
                  <a
                    href={`mailto:${STUDIO.email}`}
                    className="text-[#655553] hover:text-[#8C3949] break-all"
                  >
                    {STUDIO.email}
                  </a>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <MapPin className="w-4 h-4 mt-1 text-[#A68246] shrink-0" />
                <div>
                  <p className="font-medium text-[#241C1B] mb-0.5">Studio Address</p>
                  <p className="text-[#655553] leading-relaxed">{STUDIO.address}</p>
                  <a
                    href={STUDIO.mapsLinkUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-block mt-2 text-xs font-medium text-[#8C3949] underline underline-offset-2 hover:text-[#6E2937]"
                  >
                    Open in Google Maps
                  </a>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Instagram className="w-4 h-4 mt-1 text-[#A68246] shrink-0" />
                <div>
                  <p className="font-medium text-[#241C1B] mb-0.5">Instagram</p>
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

            <div className="flex flex-wrap items-center gap-3">
              <Link
                to="/booking"
                className="inline-flex items-center gap-2 px-7 py-3 text-sm font-medium text-white bg-[#8C3949] rounded-md hover:bg-[#6E2937] transition-colors shadow-xs"
              >
                <span>Reserve an Appointment</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <a
                href={buildWhatsAppUrl()}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-6 py-3 text-sm font-medium text-white bg-[#1F6E43] rounded-md hover:bg-[#195936] transition-colors shadow-xs"
              >
                <MessageCircle className="w-4 h-4" />
                <span>WhatsApp</span>
              </a>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.45, delay: 0.08, ease: revealEase }}
            className="lg:col-span-7 min-h-[340px] p-2 bg-white border border-[#E5D5C5] rounded-2xl shadow-sm"
          >
            <iframe
              title="Panchi Beauty Studio location map in Godhra"
              src={STUDIO.mapsEmbedUrl}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              className="w-full h-full min-h-[340px] rounded-xl border-0"
            />
          </motion.div>
        </div>
      </section>
    </div>
  );
}
