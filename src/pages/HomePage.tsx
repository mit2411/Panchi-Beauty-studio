import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Award,
  Crown,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { StudioImage } from '../components/StudioImage';
import { STUDIO, formatINR } from '../lib/constants';
import { FEATURED_SERVICES, SERVICES } from '../lib/services';

const GALLERY_PREVIEW = [
  {
    src: STUDIO.images.hero,
    alt: 'Bridal portrait session at Panchi Bridal Studio',
    title: 'Bridal Portrait',
    category: 'Bridal Makeup',
  },
  {
    src: STUDIO.images.makeup,
    alt: 'Luxury bridal makeup vanity with rose-gold brushes and blush palette',
    title: 'HD & Glam Artistry',
    category: 'Makeup',
  },
  {
    src: STUDIO.images.facial,
    alt: 'Botanical serum, rose quartz roller, and spa facial mask setup',
    title: 'Skin Rituals',
    category: 'Facials',
  },
  {
    src: STUDIO.images.hair,
    alt: 'Soft bridal waves styled with pearl and antique gold floral hairpins',
    title: 'Bridal Hair Styling',
    category: 'Hair Services',
  },
  {
    src: STUDIO.images.nails,
    alt: 'Sheer blush pink gel manicure with fine gold foil accents',
    title: 'Nail Extensions & Gel',
    category: 'Nails',
  },
  {
    src: STUDIO.images.interior,
    alt: 'Arched brass mirrors and dusty blush chairs inside Panchi Bridal Studio',
    title: 'Our Studio Space',
    category: 'Godhra',
  },
];

const WHY_CHOOSE_US = [
  {
    icon: Award,
    title: 'Expert Staff',
    description:
      'Trained stylists and makeup artists focused on flattering natural undertones and calm, unhurried service.',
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
      'Pre-bridal glow plans, wedding-day glam, hair styling, nail extensions, and family party makeovers.',
  },
];

export function HomePage() {
  return (
    <div className="bg-[#FDFBF8]">
      {/* 1. Hero Section */}
      <section className="relative overflow-hidden border-b border-[#E8DCD9] bg-[#FBF4F3]">
        <div className="relative min-h-[540px] lg:min-h-[620px] flex items-center">
          <StudioImage
            src={STUDIO.heroImage}
            alt="Indian bride at Panchi Bridal Studio in soft blush and antique gold lehenga"
            className="absolute inset-0 w-full h-full object-cover object-[72%_center] lg:object-center"
            fallbackLabel="Panchi Bridal Studio · Godhra"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#FDFBF8]/95 via-[#FDFBF8]/80 to-[#FDFBF8]/15"
          />
          <div className="relative z-10 max-w-7xl mx-auto w-full px-5 sm:px-8 py-20 lg:py-28">
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
              className="max-w-xl"
            >
              <p className="text-xs font-medium tracking-[0.16em] uppercase text-[#A68246] mb-4">
                {STUDIO.tagline}
              </p>
              <h1 className="font-serif text-[clamp(2.4rem,4.6vw,4rem)] font-semibold leading-[1.1] tracking-tight text-[#261F1E] mb-5">
                Timeless bridal artistry &amp; serene everyday beauty.
              </h1>
              <p className="text-base text-[#524543] leading-relaxed mb-8 max-w-md">
                From HD bridal makeup and Korean glass-skin facials to L&apos;Oreal hair care,
                nails, and men&apos;s grooming — discover {SERVICES.length} curated services in
                Kachhiyawad, Godhra.
              </p>
              <div className="flex flex-wrap items-center gap-3.5">
                <Link
                  to="/booking"
                  className="inline-flex items-center gap-2 px-6 py-3 text-sm font-medium text-white bg-[#9E4B5A] rounded-md hover:bg-[#7F3845] transition-colors whitespace-nowrap"
                >
                  <span>Book Appointment</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to="/services"
                  className="inline-flex items-center gap-2 px-6 py-3 text-sm font-medium text-[#261F1E] bg-white/90 border border-[#D8C9C5] rounded-md hover:bg-white transition-colors whitespace-nowrap"
                >
                  <span>View Services</span>
                </Link>
              </div>
              <p className="mt-7 text-xs text-[#655553] tabular-nums">
                Open Daily · 10:00 AM – 8:00 PM · Call {STUDIO.phones[0]}
              </p>
            </motion.div>
          </div>
        </div>
      </section>

      {/* 2. About Preview */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 py-20 lg:py-24 border-b border-[#EFE6E3]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
          <div className="lg:col-span-5">
            <p className="text-xs font-medium tracking-[0.14em] uppercase text-[#A68246] mb-3">
              About Our Studio
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#261F1E] leading-tight">
              A calm sanctuary for brides &amp; families in Godhra.
            </h2>
          </div>
          <div className="lg:col-span-7 space-y-5">
            <p className="text-base text-[#655553] leading-relaxed max-w-2xl">
              {STUDIO.ownerStory} Whether you are preparing for your wedding morning, a family
              sangeet, or a quiet self-care facial, every appointment blends gentle technique with
              trusted professional brands.
            </p>
            <Link
              to="/about"
              className="inline-flex items-center gap-2 text-sm font-medium text-[#9E4B5A] hover:text-[#7F3845] transition-colors border-b border-[#D9C49C] pb-0.5"
            >
              <span>Read More</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* 3. Featured Services (6 popular ones) */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 py-20 lg:py-24">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-12">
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
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7">
          {FEATURED_SERVICES.map((service) => (
            <article
              key={service.id}
              className="group bg-white border border-[#E8DCD9] rounded-lg overflow-hidden flex flex-col transition-transform duration-200 hover:-translate-y-0.5 hover:shadow-md"
            >
              <div className="aspect-[4/3] w-full overflow-hidden bg-[#FBF4F3]">
                <StudioImage
                  src={service.image || STUDIO.images.interior}
                  alt={service.name}
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  fallbackLabel={service.category}
                />
              </div>
              <div className="p-5 flex-1 flex flex-col">
                <p className="text-xs text-[#A68246] mb-1.5">
                  {service.category}
                </p>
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
            </article>
          ))}
        </div>
      </section>

      {/* 4. Why Choose Us */}
      <section className="bg-[#FBF4F3] border-y border-[#E8DCD9]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-20 lg:py-24">
          <div className="max-w-xl mb-12">
            <p className="text-xs font-medium tracking-[0.14em] uppercase text-[#A68246] mb-2">
              Studio Standard
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#261F1E]">
              Why Choose Panchi Bridal Studio
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
            {WHY_CHOOSE_US.map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="space-y-3">
                  <div className="w-10 h-10 rounded-md bg-white border border-[#E8DCD9] flex items-center justify-center text-[#9E4B5A]">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="font-serif text-xl font-semibold text-[#261F1E]">
                    {item.title}
                  </h3>
                  <p className="text-sm text-[#655553] leading-relaxed">
                    {item.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 5. Gallery Preview */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 py-20 lg:py-24 border-b border-[#EFE6E3]">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-12">
          <div>
            <p className="text-xs font-medium tracking-[0.14em] uppercase text-[#A68246] mb-2">
              Inside The Studio
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#261F1E]">
              Gallery Preview
            </h2>
          </div>
          <Link
            to="/gallery"
            className="inline-flex items-center gap-2 text-sm font-medium text-[#9E4B5A] hover:text-[#7F3845] transition-colors whitespace-nowrap"
          >
            <span>Open full gallery</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {GALLERY_PREVIEW.map((photo) => (
            <Link
              key={photo.title}
              to="/gallery"
              className="group block overflow-hidden rounded-lg border border-[#E8DCD9] bg-white"
            >
              <div className="aspect-[4/3] overflow-hidden bg-[#FBF4F3]">
                <StudioImage
                  src={photo.src}
                  alt={photo.alt}
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  fallbackLabel={photo.title}
                />
              </div>
              <div className="px-4 py-3 flex items-center justify-between text-xs">
                <span className="font-medium text-[#261F1E]">{photo.title}</span>
                <span className="text-[#655553]">{photo.category}</span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* 6. Contact & Google Maps */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 py-20 lg:py-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-5 flex flex-col justify-between space-y-8">
            <div>
              <p className="text-xs font-medium tracking-[0.14em] uppercase text-[#A68246] mb-2">
                Visit Us In Godhra
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#261F1E] mb-4">
                Contact &amp; Directions
              </h2>
              <p className="text-sm text-[#655553] leading-relaxed">
                Drop in for a consultation or reserve your preferred time slot online. Our team
                is happy to guide you through bridal prep and service packages.
              </p>
            </div>

            <div className="space-y-5 text-sm">
              <div className="flex items-start gap-3">
                <Phone className="w-4 h-4 mt-1 text-[#A68246] shrink-0" />
                <div>
                  <p className="font-medium text-[#261F1E] mb-0.5">Phone Numbers</p>
                  <div className="flex flex-wrap gap-x-2 text-[#655553] tabular-nums">
                    <a href={`tel:+91${STUDIO.phones[0]}`} className="hover:text-[#9E4B5A]">
                      +91 {STUDIO.phones[0]}
                    </a>
                    <span aria-hidden="true">·</span>
                    <a href={`tel:+91${STUDIO.phones[1]}`} className="hover:text-[#9E4B5A]">
                      +91 {STUDIO.phones[1]}
                    </a>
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
          </div>

          <div className="lg:col-span-7 min-h-[340px] rounded-lg overflow-hidden border border-[#E8DCD9] bg-[#FBF4F3]">
            <iframe
              title="Panchi Bridal Studio location map in Godhra"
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
