import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Award,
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
import { STUDIO, formatINR } from '../lib/constants';
import { FEATURED_SERVICES, SERVICES } from '../lib/services';
import { ReviewRecord, fetchReviews, subscribeToReviews } from '../lib/reviews';
import { isSupabaseConfigured } from '../lib/supabase';

const GALLERY_PREVIEW = [
  {
    src: STUDIO.images.bridalEmerald,
    alt: 'Bridal emerald and kundan makeup look at Panchi Beauty Studio',
    title: 'Signature Bridal Makeup',
    category: 'Bridal',
  },
  {
    src: STUDIO.images.bunRed,
    alt: 'Traditional bridal bun with red flowers and kundan hair brooch',
    title: 'Bridal Floral Updo',
    category: 'Hairstyles',
  },
  {
    src: STUDIO.images.greenPatola,
    alt: 'Gujarati Patola and green silk bridal saree look with gold jewelry',
    title: 'Gujarati Patola Draping',
    category: 'Bridal',
  },
  {
    src: STUDIO.images.artistWork,
    alt: 'Panchi Beauty Studio makeup artist working on bridal eye makeup',
    title: 'Behind The Chair',
    category: 'Team',
  },
  {
    src: STUDIO.images.maroonVelvet,
    alt: 'Royal maroon velvet bridal lehenga portrait with bangles and kaleere',
    title: 'Royal Velvet Bride',
    category: 'Bridal',
  },
  {
    src: STUDIO.images.floralWaves,
    alt: 'Long wavy bridal hairstyle with cascading flowers and baby breath',
    title: 'Cascading Floral Waves',
    category: 'Hairstyles',
  },
];

const WHY_CHOOSE_US = [
  {
    icon: Award,
    title: 'Expert Staff',
    description:
      'Experienced bridal artists and stylists dedicated to flattering undertones and calm, unhurried care.',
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
    title: 'Bridal Specialists',
    description:
      'Wedding-day glam, Panetar draping, floral hairstyles, nail art, pre-bridal facials, and family looks.',
  },
];

export function HomePage() {
  const [recentReviews, setRecentReviews] = useState<ReviewRecord[]>([]);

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
    <div className="bg-[#FDFBF8]">
      {/* 1. Hero Section — Studio storefront photo only */}
      <section className="relative overflow-hidden border-b border-[#E8DCD9] bg-[#FBF4F3]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-14 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: revealEase }}
            className="lg:col-span-7 flex flex-col justify-center"
          >
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-medium text-[#655553] mb-4">
              <span className="uppercase tracking-[0.14em] text-[#A68246]">
                {STUDIO.tagline}
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 text-[#261F1E] tabular-nums">
                <Star className="w-3.5 h-3.5 fill-[#A68246] text-[#A68246]" />
                {STUDIO.googleRating} on Google
              </span>
            </div>

            <h1 className="font-serif text-[clamp(2.35rem,4.5vw,4.1rem)] font-semibold leading-[1.1] tracking-tight text-[#261F1E] mb-5">
              Real bridal artistry crafted with grace in Godhra.
            </h1>

            <p className="text-base text-[#524543] leading-relaxed mb-8 max-w-xl">
              From HD bridal makeup and Panetar draping to Korean glass-skin facials, L&apos;Oreal
              hair care, nail art, and men&apos;s grooming — explore all {SERVICES.length} services
              with transparent pricing at {STUDIO.name}.
            </p>

            <div className="flex flex-wrap items-center gap-3.5">
              <motion.div whileHover={{ y: -1 }} whileTap={{ scale: 0.985 }} transition={{ duration: 0.16 }}>
                <Link
                  to="/booking"
                  className="inline-flex items-center gap-2 px-6 py-3 text-sm font-medium text-white bg-[#9E4B5A] rounded-md hover:bg-[#7F3845] transition-colors whitespace-nowrap shadow-xs"
                >
                  <span>Book Appointment</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </motion.div>
              <motion.div whileHover={{ y: -1 }} whileTap={{ scale: 0.985 }} transition={{ duration: 0.16 }}>
                <Link
                  to="/services"
                  className="inline-flex items-center gap-2 px-6 py-3 text-sm font-medium text-[#261F1E] bg-white border border-[#D8C9C5] rounded-md hover:bg-[#FDFBF8] transition-colors whitespace-nowrap"
                >
                  <span>View Services</span>
                </Link>
              </motion.div>
            </div>

            <p className="mt-7 text-xs text-[#655553] tabular-nums">
              Open Daily · 10:00 AM – 8:00 PM · Call {STUDIO.phones[0]}
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.55, delay: 0.08, ease: revealEase }}
            className="lg:col-span-5"
          >
            <div className="rounded-xl overflow-hidden border border-[#E8DCD9] bg-white shadow-md aspect-[4/3]">
              <StudioImage
                src={STUDIO.images.storefront}
                alt="Panchi Beauty Studio storefront in Shala Pol, Godhra"
                className="w-full h-full object-cover object-center transition-transform duration-700 hover:scale-[1.02]"
                fallbackLabel="Panchi Beauty Studio Storefront"
              />
            </div>
            <p className="text-center text-xs text-[#655553] mt-3 italic">
              Our studio entrance at Shala Pol, Kachhiyawad, Godhra
            </p>
          </motion.div>
        </div>
      </section>

      {/* 2. About Preview */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 py-20 lg:py-24 border-b border-[#EFE6E3]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.48, ease: revealEase }}
            className="lg:col-span-5"
          >
            <div className="rounded-xl overflow-hidden border border-[#E8DCD9] bg-[#FBF4F3] aspect-[4/3]">
              <StudioImage
                src={STUDIO.images.artistWork}
                alt="Makeup artist applying bridal eye makeup at Panchi Beauty Studio"
                className="w-full h-full object-cover object-top transition-transform duration-500 hover:scale-[1.02]"
                fallbackLabel="Panchi Beauty Studio Team"
              />
            </div>
          </motion.div>
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.48, delay: 0.08, ease: revealEase }}
            className="lg:col-span-7 space-y-5"
          >
            <p className="text-xs font-medium tracking-[0.14em] uppercase text-[#A68246]">
              About Our Studio
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#261F1E] leading-tight">
              Trusted by brides &amp; families across Godhra.
            </h2>
            <p className="text-base text-[#655553] leading-relaxed max-w-2xl">
              {STUDIO.ownerStory}
            </p>
            <div className="flex flex-wrap items-center gap-6 pt-1 text-sm">
              <span className="inline-flex items-center gap-1.5 font-medium text-[#261F1E] tabular-nums">
                <Star className="w-4 h-4 fill-[#A68246] text-[#A68246]" />
                {STUDIO.googleRating} ★ Google Rating
              </span>
              <Link
                to="/about"
                className="inline-flex items-center gap-2 font-medium text-[#9E4B5A] hover:text-[#7F3845] transition-colors border-b border-[#D9C49C] pb-0.5"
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
            <p className="text-xs font-medium tracking-[0.14em] uppercase text-[#A68246] mb-2">
              Signature Menu
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#261F1E]">
              Featured Services
            </h2>
          </div>
          <Link
            to="/services"
            className="inline-flex items-center gap-2 text-sm font-medium text-[#9E4B5A] hover:text-[#7F3845] transition-colors whitespace-nowrap"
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
              className="group bg-white border border-[#E8DCD9] rounded-lg overflow-hidden flex flex-col hover:shadow-md transition-shadow duration-200"
            >
              <div className="aspect-[4/3] w-full overflow-hidden bg-[#FBF4F3]">
                <StudioImage
                  src={service.image || '/src/assets/images/featured_studio_interior_1798441660727.jpg'}
                  alt={service.name}
                  className="w-full h-full object-cover object-center transition-transform duration-500 group-hover:scale-[1.03]"
                  fallbackLabel={service.category}
                />
              </div>
              <div className="p-5 flex-1 flex flex-col">
                <p className="text-xs text-[#A68246] mb-1.5">{service.category}</p>
                <h3 className="font-serif text-lg font-semibold text-[#261F1E] leading-snug mb-2">
                  {service.name}
                </h3>
                <p className="text-sm text-[#655553] leading-relaxed mb-5 flex-1">
                  {service.description}
                </p>
                <div className="pt-3 border-t border-[#F2E9E6] flex items-center justify-between gap-4">
                  <span className="text-sm font-semibold text-[#261F1E] tabular-nums">
                    {formatINR(service.price)} onwards
                  </span>
                  <Link
                    to={`/booking?service=${encodeURIComponent(service.id)}`}
                    className="text-xs font-medium text-[#9E4B5A] hover:text-[#7F3845] transition-colors whitespace-nowrap"
                  >
                    Book Now →
                  </Link>
                </div>
              </div>
            </motion.article>
          ))}
        </div>
      </section>

      {/* 4. Why Choose Us */}
      <section className="bg-[#FBF4F3] border-y border-[#E8DCD9]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-20 lg:py-24">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.45, ease: revealEase }}
            className="max-w-xl mb-12"
          >
            <p className="text-xs font-medium tracking-[0.14em] uppercase text-[#A68246] mb-2">
              Studio Standard
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#261F1E]">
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
                  className="space-y-3"
                >
                  <div className="w-10 h-10 rounded-md bg-white border border-[#E8DCD9] flex items-center justify-center text-[#9E4B5A]">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="font-serif text-xl font-semibold text-[#261F1E]">
                    {item.title}
                  </h3>
                  <p className="text-sm text-[#655553] leading-relaxed">
                    {item.description}
                  </p>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 5. Gallery Preview */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 py-20 lg:py-24 border-b border-[#EFE6E3]">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.45, ease: revealEase }}
          className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-12"
        >
          <div>
            <p className="text-xs font-medium tracking-[0.14em] uppercase text-[#A68246] mb-2">
              Real Brides &amp; Work
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#261F1E]">
              Gallery Preview
            </h2>
          </div>
          <Link
            to="/gallery"
            className="inline-flex items-center gap-2 text-sm font-medium text-[#9E4B5A] hover:text-[#7F3845] transition-colors whitespace-nowrap"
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
                className="group block overflow-hidden rounded-lg border border-[#E8DCD9] bg-white hover:shadow-md transition-shadow duration-200"
              >
                <div className="aspect-[4/3] overflow-hidden bg-[#FBF4F3]">
                  <StudioImage
                    src={photo.src}
                    alt={photo.alt}
                    className="w-full h-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.03]"
                    fallbackLabel={photo.title}
                  />
                </div>
                <div className="px-4 py-3 flex items-center justify-between text-xs">
                  <span className="font-medium text-[#261F1E]">{photo.title}</span>
                  <span className="text-[#655553]">{photo.category}</span>
                </div>
              </Link>
            </motion.div>
          ))}
        </div>
      </section>

      {/* 6. Reviews Preview */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 py-20 lg:py-24 border-b border-[#EFE6E3]">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.45, ease: revealEase }}
          className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10"
        >
          <div>
            <p className="text-xs font-medium tracking-[0.14em] uppercase text-[#A68246] mb-2">
              Guest Feedback
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#261F1E]">
              Reviews &amp; Google Rating
            </h2>
          </div>
          <Link
            to="/reviews"
            className="inline-flex items-center gap-2 text-sm font-medium text-[#9E4B5A] hover:text-[#7F3845] transition-colors whitespace-nowrap"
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
            className="lg:col-span-4 bg-[#FBF4F3] border border-[#E8DCD9] rounded-xl p-8 flex flex-col justify-between"
          >
            <div>
              <p className="text-xs text-[#655553] mb-2">Verified Google Rating</p>
              <div className="flex items-baseline gap-2 mb-3">
                <span className="font-serif text-5xl font-semibold text-[#261F1E] tabular-nums">
                  {STUDIO.googleRating}
                </span>
                <span className="text-sm text-[#655553]">/ 5.0</span>
              </div>
              <div className="flex items-center gap-1 mb-4" aria-label="4.3 out of 5 stars">
                {[1, 2, 3, 4].map((star) => (
                  <Star key={star} className="w-5 h-5 fill-[#A68246] text-[#A68246]" />
                ))}
                <Star className="w-5 h-5 text-[#A68246]" />
              </div>
              <p className="text-sm text-[#655553] leading-relaxed">
                Share your experience directly on our website — every new review publishes
                instantly so future brides can read honest feedback.
              </p>
            </div>
            <Link
              to="/reviews"
              className="mt-6 inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#9E4B5A] rounded-md hover:bg-[#7F3845] transition-colors"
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
                className="h-full bg-white border border-[#E8DCD9] rounded-xl p-8 flex flex-col items-center justify-center text-center"
              >
                <h3 className="font-serif text-2xl font-semibold text-[#261F1E] mb-2">
                  Be the first to post a review
                </h3>
                <p className="text-sm text-[#655553] max-w-md mb-5">
                  Visited {STUDIO.name} recently? Share your thoughts on our bridal
                  makeup, hair styling, or skin treatments — reviews appear live immediately.
                </p>
                <Link
                  to="/reviews"
                  className="text-sm font-medium text-[#9E4B5A] underline underline-offset-4 hover:text-[#7F3845]"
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
                    className="bg-white border border-[#E8DCD9] rounded-xl p-5 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center gap-0.5 mb-2" aria-label={`${review.rating} stars`}>
                        {Array.from({ length: 5 }).map((_, i) => (
                          <Star
                            key={i}
                            className={`w-3.5 h-3.5 ${
                              i < review.rating
                                ? 'fill-[#A68246] text-[#A68246]'
                                : 'text-[#DED2CE]'
                            }`}
                          />
                        ))}
                      </div>
                      <p className="text-sm text-[#261F1E] leading-relaxed mb-4">
                        &ldquo;{review.comment}&rdquo;
                      </p>
                    </div>
                    <div className="pt-3 border-t border-[#F2E9E6] text-xs">
                      <p className="font-medium text-[#261F1E]">{review.reviewerName}</p>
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
              <p className="text-xs font-medium tracking-[0.14em] uppercase text-[#A68246] mb-2">
                Visit Us In Godhra
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#261F1E] mb-4">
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
                  <p className="font-medium text-[#261F1E] mb-0.5">Phone Numbers</p>
                  <div className="flex flex-wrap gap-x-2 gap-y-1 text-[#655553] tabular-nums">
                    {STUDIO.phones.map((phone, idx) => (
                      <span key={phone}>
                        <a href={`tel:+91${phone}`} className="hover:text-[#9E4B5A]">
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
                  <p className="font-medium text-[#261F1E] mb-0.5">Email</p>
                  <a
                    href={`mailto:${STUDIO.email}`}
                    className="text-[#655553] hover:text-[#9E4B5A] break-all"
                  >
                    {STUDIO.email}
                  </a>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <MapPin className="w-4 h-4 mt-1 text-[#A68246] shrink-0" />
                <div>
                  <p className="font-medium text-[#261F1E] mb-0.5">Studio Address</p>
                  <p className="text-[#655553] leading-relaxed">{STUDIO.address}</p>
                  <a
                    href={STUDIO.mapsLinkUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-block mt-2 text-xs font-medium text-[#9E4B5A] underline underline-offset-2 hover:text-[#7F3845]"
                  >
                    Open in Google Maps
                  </a>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Instagram className="w-4 h-4 mt-1 text-[#A68246] shrink-0" />
                <div>
                  <p className="font-medium text-[#261F1E] mb-0.5">Instagram</p>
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

            <div>
              <Link
                to="/booking"
                className="inline-flex items-center gap-2 px-6 py-3 text-sm font-medium text-white bg-[#9E4B5A] rounded-md hover:bg-[#7F3845] transition-colors"
              >
                <span>Reserve an Appointment</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.45, delay: 0.08, ease: revealEase }}
            className="lg:col-span-7 min-h-[340px] rounded-lg overflow-hidden border border-[#E8DCD9] bg-[#FBF4F3]"
          >
            <iframe
              title="Panchi Beauty Studio location map in Godhra"
              src={STUDIO.mapsEmbedUrl}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              className="w-full h-full min-h-[340px] border-0"
            />
          </motion.div>
        </div>
      </section>
    </div>
  );
}
