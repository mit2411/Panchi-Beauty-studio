import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  ChevronDown,
  Clock,
  Instagram,
  Mail,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  Star,
} from 'lucide-react';
import { StudioImage } from '../components/StudioImage';
import { STUDIO, buildWhatsAppUrl, formatINR } from '../lib/constants';
import { ServiceCategory } from '../lib/services';
import { useServices } from '../contexts/ServicesContext';
import { ReviewRecord, fetchReviews, subscribeToReviews } from '../lib/reviews';
import { isSupabaseConfigured } from '../lib/supabase';

const MENU_TABS: Array<'Popular' | ServiceCategory> = [
  'Popular',
  'Makeup',
  'Facials & Skin Care (Women)',
  'Hair Services',
  'Nails (Women)',
  'Manicure & Pedicure',
  "Men's Grooming",
];

const GALLERY_SHOWCASE = [
  {
    label: 'Signature Makeup',
    note: 'HD, party & wedding-day artistry',
    image: STUDIO.images.emeraldKundan,
    alt: 'Royal emerald kundan makeup look by Panchi Beauty Studio',
  },
  {
    label: 'Floral Hairstyles',
    note: 'Structured buns & kundan pins',
    image: STUDIO.images.bunRed,
    alt: 'Traditional floral bun hairstyle by Panchi Beauty Studio',
  },
  {
    label: 'Traditional Draping',
    note: 'Patola, Panetar & silk sarees',
    image: STUDIO.images.greenPatola,
    alt: 'Gujarati Patola saree draping by Panchi Beauty Studio',
  },
  {
    label: 'Cascading Waves',
    note: 'Haldi & festive floral looks',
    image: STUDIO.images.floralWaves,
    alt: 'Floral wavy hairstyle by Panchi Beauty Studio',
  },
];

const STUDIO_PROMISES = [
  {
    num: '01',
    title: 'Experienced Artists',
    description:
      'Dedicated stylists focused on skin undertones, comfort, and unhurried personal care.',
  },
  {
    num: '02',
    title: 'Genuine Products',
    description:
      "Authentic L'Oreal Inoa & Majirel, O3+, Casmara, Korean K-beauty, and The Body Shop lines.",
  },
  {
    num: '03',
    title: 'Strict Hygiene',
    description:
      'Sanitised tools, fresh linens, and single-use essentials prepared before every guest.',
  },
  {
    num: '04',
    title: 'Complete Family Studio',
    description:
      'Makeup, facials, hair care, nail art, waxing, and men’s grooming all under one roof.',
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

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export function HomePage() {
  const { services } = useServices();
  const [recentReviews, setRecentReviews] = useState<ReviewRecord[]>([]);
  const [activeTab, setActiveTab] = useState<'Popular' | ServiceCategory>('Popular');
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

  const displayedServices = useMemo(() => {
    if (activeTab === 'Popular') {
      const discounted = services.filter((s) => (s.discountPercent ?? 0) > 0);
      const featured = services.filter((s) => s.featured);
      const seen = new Set<string>();
      const combined = [...discounted, ...featured].filter((s) => {
        if (seen.has(s.id)) return false;
        seen.add(s.id);
        return true;
      });
      return combined.slice(0, 6);
    }
    return services.filter((s) => s.category === activeTab).slice(0, 6);
  }, [services, activeTab]);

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

  return (
    <div className="bg-[#FFFCFA] text-[#181110]">
      {/* 1. ARCHITECTURAL LUXURY HERO — STUDIO PHOTO ONLY */}
      <section className="salon-hero-glow border-b border-[#EAE0D7]">
        <div className="max-w-[1600px] mx-auto px-5 sm:px-8 lg:px-12 xl:px-16 pt-12 pb-12 sm:pt-16 sm:pb-16 lg:pt-20 lg:pb-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-center">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, ease: EASE }}
              className="lg:col-span-6 space-y-6"
            >
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-medium text-[#5A4843]">
                <span className="text-[#875F1E] font-semibold">Godhra, Gujarat</span>
                <span aria-hidden="true" className="text-[#CBBBA9]">·</span>
                <span className="inline-flex items-center gap-1.5 text-[#181110] font-semibold tabular-nums">
                  <Star className="w-4 h-4 fill-[#A67C37] text-[#A67C37]" />
                  {STUDIO.googleRating} Google Rating
                </span>
              </div>

              <h1 className="font-serif text-[clamp(2.85rem,5.2vw,4.5rem)] font-semibold leading-[1.08] tracking-[-0.02em] text-[#181110]">
                Timeless beauty,{' '}
                <em className="italic font-medium text-[#681E31]">effortlessly refined.</em>
              </h1>

              <p className="text-base sm:text-[17px] text-[#463835] leading-[1.75] max-w-xl">
                Welcome to {STUDIO.name} in Shala Pol, Godhra. Experience wedding &amp; party makeup,
                hair styling, skin care, nail art, and men&apos;s grooming across{' '}
                <span className="font-semibold text-[#181110] tabular-nums">{services.length}</span>{' '}
                curated services with transparent pricing.
              </p>

              <div className="flex flex-wrap items-center gap-3.5 pt-2">
                <Link
                  to="/booking"
                  className="inline-flex items-center gap-2.5 px-7 py-3.5 text-[15px] font-semibold text-white bg-[#681E31] rounded-full hover:bg-[#4B1423] active:scale-[0.98] transition-all shadow-[0_14px_28px_-12px_rgba(104,30,49,0.5)] whitespace-nowrap"
                >
                  <span>Book Appointment</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to="/services"
                  className="inline-flex items-center gap-2 px-7 py-3.5 text-[15px] font-semibold text-[#181110] bg-white border border-[#D4C5B6] rounded-full hover:border-[#681E31] hover:text-[#681E31] active:scale-[0.98] transition-all whitespace-nowrap"
                >
                  <span>View Services</span>
                </Link>
              </div>
            </motion.div>

            {/* Clean Editorial Studio Photo Frame */}
            <motion.div
              initial={{ opacity: 0, y: 24, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.7, delay: 0.08, ease: EASE }}
              className="lg:col-span-6"
            >
              <div className="relative rounded-2xl overflow-hidden bg-white p-2 border border-[#E5D8CC] shadow-[0_28px_60px_-28px_rgba(24,17,16,0.22)]">
                <div className="rounded-xl overflow-hidden aspect-[4/3] bg-[#F2EAE3]">
                  <StudioImage
                    src={STUDIO.images.storefront}
                    alt="Panchi Beauty Studio storefront in Shala Pol, Godhra"
                    className="w-full h-full object-cover object-center transition-transform duration-700 hover:scale-[1.03]"
                    fallbackLabel="Panchi Beauty Studio"
                  />
                </div>
              </div>
              <p className="mt-3 text-right text-sm text-[#5A4843]">
                1 423 1, Shala Pol, Kachhiyawad, Godhra
              </p>
            </motion.div>
          </div>

          {/* Crisp Full-Width Highlights Strip */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.18, ease: EASE }}
            className="mt-12 lg:mt-16 grid grid-cols-2 lg:grid-cols-4 border-t border-b border-[#E5D9CE] divide-y lg:divide-y-0 lg:divide-x divide-[#E5D9CE]"
          >
            {[
              { label: 'Google Rating', value: `${STUDIO.googleRating} / 5.0` },
              { label: 'Service Menu', value: `${services.length} Services` },
              { label: 'Open Daily', value: '10 AM – 8 PM' },
              { label: 'Call & WhatsApp', value: `+91 ${STUDIO.phones[0]}` },
            ].map((stat) => (
              <div key={stat.label} className="px-4 py-5 sm:py-6 text-center">
                <p className="text-[13px] font-medium text-[#6B5852]">{stat.label}</p>
                <p className="font-serif text-2xl sm:text-[26px] font-semibold text-[#181110] tabular-nums mt-1">
                  {stat.value}
                </p>
              </div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* Smooth Boutique Ribbon */}
      <div className="salon-bg-plum text-[#F6E6C6] overflow-hidden py-3.5 border-b border-[#A67C37]/35">
        <div className="salon-marquee-track font-serif text-lg sm:text-xl tracking-wide">
          {[0, 1].map((dup) => (
            <div key={dup} className="flex items-center shrink-0">
              {[
                'Wedding & Party Makeup',
                'Hair Keratin & Colour',
                'Korean Glass-Skin Facials',
                'Nail Art & Extensions',
                'Spa Manicure & Pedicure',
                "Men's Grooming",
                'Open Daily · 10 AM – 8 PM',
              ].map((label) => (
                <span key={`${dup}-${label}`} className="inline-flex items-center whitespace-nowrap">
                  <span className="px-6 italic">{label}</span>
                  <span className="text-[#D9B46F] text-xs" aria-hidden="true">◆</span>
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* 2. SIGNATURE SERVICES — FLAGSHIP SPLIT ATELIER MENU */}
      <section className="salon-bg-lattice border-b border-[#E7DDD4]">
        <div className="max-w-[1600px] mx-auto px-5 sm:px-8 lg:px-12 xl:px-16 py-20 lg:py-24">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.5, ease: EASE }}
            className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12"
          >
            <div className="space-y-2">
              <p className="text-sm font-semibold text-[#875F1E]">Transparent Rate Menu</p>
              <h2 className="font-serif text-4xl sm:text-5xl font-semibold text-[#181110] leading-tight">
                Signature Services
              </h2>
            </div>
            <Link
              to="/services"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full text-[15px] font-semibold text-[#681E31] bg-white border border-[#D4C5B6] hover:bg-[#681E31] hover:text-white hover:border-[#681E31] transition-all whitespace-nowrap"
            >
              <span>Full Menu ({services.length} Services)</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </motion.div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
            {/* Left Category Rail */}
            <aside className="lg:col-span-4 xl:col-span-3 bg-white border border-[#E7DDD4] rounded-2xl p-4 sm:p-5 lg:sticky lg:top-24 shadow-[0_14px_34px_-24px_rgba(24,17,16,0.16)]">
              <p className="px-3 pb-3 mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#875F1E] border-b border-[#EFE7DF]">
                Browse Categories
              </p>
              <div className="flex lg:flex-col gap-1.5 overflow-x-auto lg:overflow-visible [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {MENU_TABS.map((tab) => {
                  const active = activeTab === tab;
                  const count =
                    tab === 'Popular'
                      ? services.filter((s) => (s.discountPercent ?? 0) > 0 || s.featured).length
                      : services.filter((s) => s.category === tab).length;
                  return (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setActiveTab(tab)}
                      className={`relative w-auto lg:w-full flex items-center justify-between gap-3 px-4 py-3 rounded-xl text-left text-[15px] whitespace-nowrap lg:whitespace-normal shrink-0 transition-colors cursor-pointer ${
                        active
                          ? 'text-white font-semibold'
                          : 'text-[#3F312E] hover:bg-[#F8F3EE] hover:text-[#181110]'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="home-menu-active-rail"
                          transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                          className="absolute inset-0 rounded-xl bg-[#681E31] shadow-[0_10px_22px_-12px_rgba(104,30,49,0.55)]"
                        />
                      )}
                      <span className="relative z-10">{tab}</span>
                      <span
                        className={`relative z-10 text-xs font-semibold tabular-nums ${
                          active ? 'text-[#F3D8A4]' : 'text-[#8C776F]'
                        }`}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="hidden lg:block mt-5 pt-4 border-t border-[#EFE7DF] px-2 space-y-3">
                <p className="text-sm text-[#5A4843] leading-relaxed">
                  All rates shown are transparent starting prices with genuine salon formulations.
                </p>
                <Link
                  to="/booking"
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-[#181110] bg-[#F4DFB6] rounded-full hover:bg-[#ebd09d] transition-colors"
                >
                  <span>Book Now</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </aside>

            {/* Right Wide 2-Column Salon Menu Ledger */}
            <div className="lg:col-span-8 xl:col-span-9 bg-white border border-[#E7DDD4] rounded-2xl p-6 sm:p-8 lg:p-10 shadow-[0_16px_40px_-26px_rgba(24,17,16,0.16)]">
              <div className="flex items-baseline justify-between gap-4 pb-5 mb-2 border-b border-[#E7DDD4]">
                <h3 className="font-serif text-3xl sm:text-4xl font-semibold text-[#181110]">
                  {activeTab}
                </h3>
                <span className="text-sm font-medium text-[#7A645D] tabular-nums">
                  Showing {displayedServices.length} curated picks
                </span>
              </div>

              <AnimatePresence mode="wait">
                <motion.div
                  key={activeTab}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.24, ease: EASE }}
                  className="grid grid-cols-1 md:grid-cols-2 gap-x-10"
                >
                  {displayedServices.map((service, idx) => {
                    const hasDiscount =
                      (service.discountPercent ?? 0) > 0 &&
                      service.originalPrice &&
                      service.originalPrice > service.price;
                    return (
                      <motion.article
                        key={service.id}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.28, delay: idx * 0.035, ease: EASE }}
                        className="group py-6 border-b border-[#EEE6DE] flex flex-col justify-between gap-4 hover:bg-[#FCF9F6] -mx-3 px-3 rounded-xl transition-colors"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-3 mb-1.5">
                            <span className="font-serif italic text-base font-semibold text-[#A67C37] tabular-nums">
                              {String(idx + 1).padStart(2, '0')} · {service.category}
                            </span>
                            {hasDiscount && (
                              <span className="text-xs font-bold text-[#681E31] shrink-0">
                                Save {service.discountPercent}%
                              </span>
                            )}
                          </div>
                          <h4 className="font-serif text-[25px] font-semibold text-[#181110] leading-snug group-hover:text-[#681E31] transition-colors">
                            {service.name}
                          </h4>
                          <p className="text-[15px] text-[#4F403C] leading-relaxed mt-1.5">
                            {service.description}
                          </p>
                        </div>

                        <div className="flex items-center justify-between gap-4 pt-1">
                          <div className="tabular-nums flex items-baseline gap-2.5">
                            <span className="text-xl font-bold text-[#181110]">
                              {formatINR(service.price)}
                            </span>
                            {hasDiscount && (
                              <span className="text-sm line-through text-[#85726C]">
                                {formatINR(service.originalPrice!)}
                              </span>
                            )}
                            <span className="text-xs text-[#6B5852]">onwards</span>
                          </div>
                          <Link
                            to={`/booking?service=${encodeURIComponent(service.id)}`}
                            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full text-sm font-semibold text-[#681E31] bg-[#F7ECEA] hover:bg-[#681E31] hover:text-white active:scale-[0.97] transition-all whitespace-nowrap"
                          >
                            <span>Book</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </Link>
                        </div>
                      </motion.article>
                    );
                  })}
                </motion.div>
              </AnimatePresence>

              <div className="mt-8 pt-6 border-t border-[#E7DDD4] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <p className="text-sm text-[#5A4843]">
                  Want to compare hair, facial, nail, waxing &amp; men&apos;s grooming rates?
                </p>
                <Link
                  to="/services"
                  className="inline-flex items-center gap-2 text-[15px] font-semibold text-[#681E31] hover:text-[#4B1423] border-b border-[#681E31]/40 hover:border-[#681E31] pb-0.5 whitespace-nowrap"
                >
                  <span>Browse all {services.length} services</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. OUR STUDIO & TEAM — TEAM PHOTO ONLY */}
      <section className="salon-bg-rose border-b border-[#E5D8CC]">
        <div className="max-w-[1600px] mx-auto px-5 sm:px-8 lg:px-12 xl:px-16 py-20 lg:py-24 space-y-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-center">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{ duration: 0.55, ease: EASE }}
              className="lg:col-span-5"
            >
              <div className="rounded-2xl overflow-hidden bg-white p-2 border border-[#E5D8CC] shadow-[0_24px_54px_-26px_rgba(24,17,16,0.22)]">
                <div className="rounded-xl overflow-hidden aspect-[4/4.2] bg-[#ECE2DA]">
                  <StudioImage
                    src={STUDIO.images.artistWork}
                    alt="Panchi Beauty Studio makeup artist and team at work"
                    className="w-full h-full object-cover object-top transition-transform duration-700 hover:scale-[1.03]"
                    fallbackLabel="Panchi Beauty Studio Team"
                  />
                </div>
              </div>
              <p className="mt-3 text-sm text-[#5A4843]">
                Our Artist &amp; Team in action at {STUDIO.name}
              </p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{ duration: 0.55, delay: 0.08, ease: EASE }}
              className="lg:col-span-7 space-y-5"
            >
              <p className="text-sm font-semibold text-[#875F1E]">Our Studio &amp; Team</p>
              <h2 className="font-serif text-4xl sm:text-5xl font-semibold text-[#181110] leading-tight">
                Warm hospitality &amp; trusted artistry in Godhra.
              </h2>
              <p className="text-base sm:text-[17px] text-[#463835] leading-[1.8] max-w-2xl">
                {STUDIO.ownerStory}
              </p>
              <div className="pt-3 flex flex-wrap items-center gap-6">
                <span className="inline-flex items-center gap-1.5 text-[15px] font-semibold text-[#181110] tabular-nums">
                  <Star className="w-4 h-4 fill-[#A67C37] text-[#A67C37]" />
                  {STUDIO.googleRating} Google Rating
                </span>
                <Link
                  to="/about"
                  className="inline-flex items-center gap-2 text-[15px] font-semibold text-[#681E31] hover:text-[#4B1423] border-b border-[#681E31]/35 hover:border-[#681E31] pb-0.5 transition-colors"
                >
                  <span>Read Our Full Story</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </motion.div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 pt-4 border-t border-[#E2D4C7]">
            {STUDIO_PROMISES.map((item, idx) => (
              <motion.div
                key={item.num}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{ duration: 0.45, delay: idx * 0.06, ease: EASE }}
                className="pt-4 space-y-2"
              >
                <span className="font-serif text-2xl font-semibold text-[#875F1E] tabular-nums">
                  {item.num}.
                </span>
                <h3 className="font-serif text-2xl font-semibold text-[#181110]">
                  {item.title}
                </h3>
                <p className="text-[15px] text-[#4F403C] leading-relaxed">{item.description}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* 4. PHOTO GALLERY LOOKBOOK SHOWCASE */}
      <section className="bg-[#FFFCFA] border-b border-[#EAE0D7]">
        <div className="max-w-[1600px] mx-auto px-5 sm:px-8 lg:px-12 xl:px-16 py-20 lg:py-24 space-y-16">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.5, ease: EASE }}
            className="flex flex-col md:flex-row md:items-end justify-between gap-6"
          >
            <div className="space-y-2 max-w-2xl">
              <p className="text-sm font-semibold text-[#875F1E]">Photo Gallery</p>
              <h2 className="font-serif text-4xl sm:text-5xl font-semibold text-[#181110] leading-tight">
                Real looks crafted at {STUDIO.name}.
              </h2>
              <p className="text-base text-[#463835] leading-relaxed">
                Highlights from our makeup, floral hairstyles, and traditional draping sessions in
                Godhra.
              </p>
            </div>
            <Link
              to="/gallery"
              className="inline-flex items-center gap-2 px-7 py-3.5 text-[15px] font-semibold text-white bg-[#681E31] rounded-full hover:bg-[#4B1423] active:scale-[0.98] transition-all whitespace-nowrap shrink-0"
            >
              <span>View Full Gallery</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </motion.div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {GALLERY_SHOWCASE.map((item, idx) => (
              <motion.div
                key={item.label}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{ duration: 0.5, delay: idx * 0.06, ease: EASE }}
              >
                <Link
                  to="/gallery"
                  className="group block rounded-2xl overflow-hidden bg-[#F2EAE3] aspect-[3/4] relative shadow-[0_18px_40px_-24px_rgba(24,17,16,0.28)]"
                >
                  <StudioImage
                    src={item.image}
                    alt={item.alt}
                    className="w-full h-full object-cover object-top transition-transform duration-700 group-hover:scale-105"
                    fallbackLabel={item.label}
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-[#160B0E]/88 via-[#160B0E]/20 to-transparent"
                  />
                  <div className="absolute inset-x-0 bottom-0 p-6 text-white">
                    <h3 className="font-serif text-2xl font-semibold leading-tight">
                      {item.label}
                    </h3>
                    <p className="text-sm text-[#F2E6DA] mt-1">{item.note}</p>
                  </div>
                </Link>
              </motion.div>
            ))}
          </div>

          {/* Outstation Wedding Feature Banner (Price-Free) */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.55, ease: EASE }}
            className="salon-bg-plum rounded-2xl text-white p-8 sm:p-12 flex flex-col lg:flex-row lg:items-center justify-between gap-8"
          >
            <div className="space-y-3 max-w-2xl">
              <p className="inline-flex items-center gap-2 text-sm font-medium text-[#F1D59D]">
                <Navigation className="w-4 h-4" />
                <span>Outstation &amp; Destination Weddings</span>
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-white leading-tight">
                Need our makeup team at a wedding venue outside Godhra?
              </h2>
              <p className="text-base text-[#F4E6E2] leading-relaxed">
                We travel to Halol, Dahod, Vadodara, Ahmedabad, Surat, and venues across Gujarat.
                Share your wedding date &amp; city — pricing is customized directly on call.
              </p>
            </div>
            <Link
              to="/booking?mode=outstation"
              className="inline-flex items-center justify-center gap-2 px-7 py-3.5 text-[15px] font-semibold text-[#181110] bg-[#F4DFB6] rounded-full hover:bg-white active:scale-[0.98] transition-all whitespace-nowrap shrink-0"
            >
              <span>Request Outstation Booking</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </motion.div>
        </div>
      </section>

      {/* 5. REVIEWS & GOOGLE RATING */}
      <section className="salon-bg-champagne border-b border-[#E5D8CC]">
        <div className="max-w-[1600px] mx-auto px-5 sm:px-8 lg:px-12 xl:px-16 py-20 lg:py-24">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.5, ease: EASE }}
            className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-12"
          >
            <div>
              <p className="text-sm font-semibold text-[#875F1E] mb-2">Guest Love</p>
              <h2 className="font-serif text-4xl sm:text-5xl font-semibold text-[#181110]">
                Reviews &amp; Google Rating
              </h2>
            </div>
            <Link
              to="/reviews"
              className="inline-flex items-center gap-2 text-[15px] font-semibold text-[#681E31] hover:text-[#4B1423] border-b border-[#681E31]/35 hover:border-[#681E31] pb-0.5 whitespace-nowrap"
            >
              <span>Write a live review</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </motion.div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{ duration: 0.5, ease: EASE }}
              className="lg:col-span-4 salon-bg-plum rounded-2xl p-8 text-white flex flex-col justify-between"
            >
              <div>
                <p className="text-sm font-medium text-[#F1D59D] mb-3">Verified Google Rating</p>
                <div className="flex items-baseline gap-2 mb-3">
                  <span className="font-serif text-6xl sm:text-7xl font-semibold text-white tabular-nums leading-none">
                    {STUDIO.googleRating}
                  </span>
                  <span className="text-base text-[#EBD6D0]">/ 5.0</span>
                </div>
                <div className="flex items-center gap-1 mb-5" aria-label="4.3 out of 5 stars">
                  {[1, 2, 3, 4].map((star) => (
                    <Star key={star} className="w-5 h-5 fill-[#EFC97F] text-[#EFC97F]" />
                  ))}
                  <Star className="w-5 h-5 text-[#EFC97F]" />
                </div>
                <p className="text-[15px] text-[#F4E6E2] leading-relaxed">
                  Share your studio experience — new reviews appear live right away for every
                  visitor.
                </p>
              </div>
              <Link
                to="/reviews"
                className="mt-7 inline-flex items-center justify-center px-6 py-3.5 text-[15px] font-semibold text-[#181110] bg-[#F4DFB6] rounded-full hover:bg-white active:scale-[0.98] transition-all"
              >
                Leave a Review
              </Link>
            </motion.div>

            <div className="lg:col-span-8">
              {recentReviews.length === 0 ? (
                <div className="h-full bg-white border border-[#E7DDD4] rounded-2xl p-8 flex flex-col items-center justify-center text-center">
                  <h3 className="font-serif text-3xl font-semibold text-[#181110] mb-2">
                    Be the first to share a review
                  </h3>
                  <p className="text-base text-[#4F403C] max-w-md mb-5">
                    Visited {STUDIO.name} recently? Tell Godhra guests about your experience.
                  </p>
                  <Link
                    to="/reviews"
                    className="text-[15px] font-semibold text-[#681E31] underline underline-offset-4"
                  >
                    Open Reviews Page →
                  </Link>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-5 h-full">
                  {recentReviews.map((review, idx) => (
                    <motion.article
                      key={review.id}
                      initial={{ opacity: 0, y: 16 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true, amount: 0.15 }}
                      transition={{ duration: 0.45, delay: idx * 0.06, ease: EASE }}
                      className="salon-atelier-card border border-[#E7DDD4] rounded-2xl p-6 flex flex-col justify-between"
                    >
                      <div>
                        <div
                          className="flex items-center gap-0.5 mb-4"
                          aria-label={`${review.rating} stars`}
                        >
                          {Array.from({ length: 5 }).map((_, i) => (
                            <Star
                              key={i}
                              className={`w-4 h-4 ${
                                i < review.rating ? 'fill-[#A67C37] text-[#A67C37]' : 'text-[#E3D8CE]'
                              }`}
                            />
                          ))}
                        </div>
                        <p className="text-[15px] text-[#181110] leading-relaxed mb-5">
                          &ldquo;{review.comment}&rdquo;
                        </p>
                      </div>
                      <div className="pt-4 border-t border-[#EEE6DE] text-sm">
                        <p className="font-semibold text-[#181110]">{review.reviewerName}</p>
                        {review.serviceName && (
                          <p className="text-[#6B5852] mt-0.5">{review.serviceName}</p>
                        )}
                      </div>
                    </motion.article>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 6. FAQ & VISIT / GOOGLE MAPS */}
      <section className="bg-[#FFFCFA]">
        <div className="max-w-[1600px] mx-auto px-5 sm:px-8 lg:px-12 xl:px-16 pt-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{ duration: 0.5, ease: EASE }}
              className="lg:col-span-4 space-y-4 lg:sticky lg:top-24"
            >
              <p className="text-sm font-semibold text-[#875F1E]">Quick Answers</p>
              <h2 className="font-serif text-4xl sm:text-5xl font-semibold text-[#181110] leading-tight">
                Frequently Asked Questions
              </h2>
              <p className="text-[15px] text-[#4F403C] leading-relaxed">
                Everything you need to know before visiting {STUDIO.name} in Shala Pol, Godhra.
              </p>
            </motion.div>

            <div className="lg:col-span-8 bg-white border border-[#E7DDD4] rounded-2xl divide-y divide-[#EEE6DE] overflow-hidden">
              {HOME_FAQS.map((faq, idx) => {
                const isOpen = openFaqIndex === idx;
                return (
                  <div key={faq.question}>
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                      className="w-full px-6 py-5 flex items-center justify-between gap-4 text-left hover:bg-[#FAF6F2] transition-colors cursor-pointer"
                    >
                      <span className="font-semibold text-base text-[#181110]">
                        {faq.question}
                      </span>
                      <ChevronDown
                        className={`w-5 h-5 shrink-0 text-[#A67C37] transition-transform duration-300 ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    <AnimatePresence initial={false}>
                      {isOpen && (
                        <motion.div
                          key="answer"
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.28, ease: EASE }}
                          className="overflow-hidden"
                        >
                          <p className="px-6 pb-5 text-[15px] text-[#463835] leading-relaxed">
                            {faq.answer}
                          </p>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Contact & Directions */}
        <div className="max-w-[1600px] mx-auto px-5 sm:px-8 lg:px-12 xl:px-16 py-20 lg:py-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{ duration: 0.5, ease: EASE }}
              className="lg:col-span-5 bg-white border border-[#E7DDD4] rounded-2xl p-8 flex flex-col justify-between space-y-8"
            >
              <div>
                <p className="text-sm font-semibold text-[#875F1E] mb-2">Visit Us In Godhra</p>
                <h2 className="font-serif text-4xl font-semibold text-[#181110] mb-3 leading-tight">
                  Contact &amp; Directions
                </h2>
                <p className="text-[15px] text-[#4F403C] leading-relaxed">
                  Drop by our studio in Shala Pol or book your preferred 30-minute time slot online.
                </p>
              </div>

              <div className="space-y-4 text-[15px]">
                <div className="flex items-start gap-3">
                  <Phone className="w-5 h-5 mt-0.5 text-[#A67C37] shrink-0" />
                  <div>
                    <p className="font-semibold text-[#181110]">Phone</p>
                    <a
                      href={`tel:+91${STUDIO.phones[0]}`}
                      className="text-[#463835] hover:text-[#681E31] tabular-nums"
                    >
                      +91 {STUDIO.phones[0]}
                    </a>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Clock className="w-5 h-5 mt-0.5 text-[#A67C37] shrink-0" />
                  <div>
                    <p className="font-semibold text-[#181110]">Hours</p>
                    <p className="text-[#463835] tabular-nums">{STUDIO.timings}</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Mail className="w-5 h-5 mt-0.5 text-[#A67C37] shrink-0" />
                  <div>
                    <p className="font-semibold text-[#181110]">Email</p>
                    <a
                      href={`mailto:${STUDIO.email}`}
                      className="text-[#463835] hover:text-[#681E31] break-all"
                    >
                      {STUDIO.email}
                    </a>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <MapPin className="w-5 h-5 mt-0.5 text-[#A67C37] shrink-0" />
                  <div>
                    <p className="font-semibold text-[#181110]">Address</p>
                    <p className="text-[#463835] leading-relaxed">{STUDIO.address}</p>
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

              <div className="flex flex-wrap items-center gap-3">
                <Link
                  to="/booking"
                  className="inline-flex items-center gap-2 px-7 py-3.5 text-[15px] font-semibold text-white bg-[#681E31] rounded-full hover:bg-[#4B1423] active:scale-[0.98] transition-all"
                >
                  <span>Reserve Appointment</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <a
                  href={buildWhatsAppUrl()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-7 py-3.5 text-[15px] font-semibold text-white bg-[#1D6B41] rounded-full hover:bg-[#165433] active:scale-[0.98] transition-all"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>WhatsApp</span>
                </a>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{ duration: 0.5, delay: 0.08, ease: EASE }}
              className="lg:col-span-7 min-h-[380px] rounded-2xl overflow-hidden bg-white p-2 border border-[#E7DDD4] shadow-[0_20px_48px_-26px_rgba(24,17,16,0.18)]"
            >
              <iframe
                title="Panchi Beauty Studio location map in Godhra"
                src={STUDIO.mapsEmbedUrl}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                className="w-full h-full min-h-[380px] rounded-xl border-0"
              />
            </motion.div>
          </div>
        </div>
      </section>
    </div>
  );
}
