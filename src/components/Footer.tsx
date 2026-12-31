import { Link } from 'react-router-dom';
import {
  Phone,
  Mail,
  MapPin,
  Instagram,
  Youtube,
  Facebook,
  Clock,
  Star,
  MessageCircle,
  Calendar,
  Navigation,
  Lock,
} from 'lucide-react';
import { STUDIO, buildWhatsAppUrl } from '../lib/constants';

export function Footer() {
  const whatsappUrl = buildWhatsAppUrl();

  const ownerPortals = [
    { to: '/admin', label: 'Admin Portal (Booking ID)' },
    { to: '/database', label: 'Database Portal' },
    { to: '/gallery?manage=1', label: 'Manage Gallery Photos' },
    { to: '/services?manage=1', label: 'Manage Services & Discounts' },
  ];

  return (
    <footer className="bg-[#120D0C] text-[#FBF9F6]">
      <div className="h-[1px] w-full bg-gradient-to-r from-transparent via-[#C29E61]/70 to-transparent" />

      <div className="max-w-[1600px] mx-auto px-5 sm:px-8 lg:px-12 xl:px-16 py-18 lg:py-22 grid grid-cols-1 md:grid-cols-12 gap-12">
        {/* Brand column */}
        <div className="md:col-span-5 space-y-5">
          <div className="flex items-center gap-4">
            <img
              src={STUDIO.logo}
              alt="Panchi Beauty Studio crest logo"
              draggable={false}
              className="w-16 h-16 rounded-full object-cover border border-[#C29E61]/80 bg-[#120D0C] shrink-0"
            />
            <div>
              <h2 className="font-serif text-3xl sm:text-4xl font-semibold tracking-tight text-[#FBF9F6] leading-none">
                {STUDIO.name}
              </h2>
              <p className="mt-1.5 text-[13px] text-[#E9CF9E] font-medium tracking-[0.1em]">
                Godhra · Gujarat
              </p>
            </div>
          </div>
          <p className="text-[15px] text-[#D8CBC5] max-w-md leading-relaxed">
            Wedding &amp; party makeup, hair styling, skin therapies, nail art, and men&apos;s
            grooming crafted calmly inside our studio at Shala Pol, Kachhiyawad.
          </p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[14px] text-[#D8CBC5]">
            <span className="inline-flex items-center gap-1.5 text-[#FBF9F6] tabular-nums font-medium">
              <Star className="w-4 h-4 fill-[#D4AF6A] text-[#D4AF6A]" />
              {STUDIO.googleRating} Google Rating
            </span>
            <span className="text-[#C29E61]/45" aria-hidden="true">|</span>
            <span className="inline-flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-[#D4AF6A]" />
              {STUDIO.timings}
            </span>
          </div>
        </div>

        {/* Navigation column */}
        <div className="md:col-span-3 space-y-4">
          <h3 className="text-[13px] font-semibold uppercase tracking-[0.16em] text-[#E9CF9E]">
            Studio Menu
          </h3>
          <ul className="space-y-3 text-[15px] text-[#E0D4CE]">
            <li>
              <Link to="/" className="hover:text-[#F0D8A8] transition-colors">
                Home
              </Link>
            </li>
            <li>
              <Link to="/services" className="hover:text-[#F0D8A8] transition-colors">
                All Services &amp; Prices
              </Link>
            </li>
            <li>
              <Link to="/gallery" className="hover:text-[#F0D8A8] transition-colors">
                Studio Lookbook
              </Link>
            </li>
            <li>
              <Link to="/reviews" className="hover:text-[#F0D8A8] transition-colors">
                Guest Reviews
              </Link>
            </li>
            <li>
              <Link to="/about" className="hover:text-[#F0D8A8] transition-colors">
                About Our Studio
              </Link>
            </li>
            <li>
              <Link to="/booking" className="hover:text-[#F0D8A8] transition-colors">
                Book Appointment
              </Link>
            </li>
          </ul>
        </div>

        {/* Contact column */}
        <div className="md:col-span-4 space-y-4">
          <h3 className="text-[13px] font-semibold uppercase tracking-[0.16em] text-[#E9CF9E]">
            Reservations &amp; Visit
          </h3>
          <ul className="space-y-3.5 text-[15px] text-[#E0D4CE]">
            <li className="flex items-start gap-3">
              <Phone className="w-4 h-4 mt-1 text-[#D4AF6A] shrink-0" />
              <a
                href={`tel:+91${STUDIO.phones[0]}`}
                data-allow-copy="true"
                className="hover:text-[#FBF9F6] transition-colors tabular-nums"
              >
                +91 {STUDIO.phones[0]}
              </a>
            </li>
            <li className="flex items-start gap-3">
              <MessageCircle className="w-4 h-4 mt-1 text-[#D4AF6A] shrink-0" />
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                data-allow-copy="true"
                className="hover:text-[#FBF9F6] transition-colors tabular-nums"
              >
                WhatsApp: +91 {STUDIO.phones[0]}
              </a>
            </li>
            <li className="flex items-start gap-3">
              <Mail className="w-4 h-4 mt-1 text-[#D4AF6A] shrink-0" />
              <a
                href={`mailto:${STUDIO.email}`}
                className="hover:text-[#FBF9F6] transition-colors break-all"
              >
                {STUDIO.email}
              </a>
            </li>
            <li className="flex items-start gap-3">
              <MapPin className="w-4 h-4 mt-1 text-[#D4AF6A] shrink-0" />
              <span>{STUDIO.address}</span>
            </li>
          </ul>
        </div>
      </div>

      {/* Cohesive Luxury Quick-Visit & Social Bar */}
      <div className="border-t border-white/12 bg-[#0C0908]">
        <div className="max-w-[1600px] mx-auto px-5 sm:px-8 lg:px-12 xl:px-16 py-6 flex flex-wrap items-center justify-center gap-3">
          <a
            href={`tel:+91${STUDIO.phones[0]}`}
            className="inline-flex items-center gap-2 px-5 py-3 text-[13px] font-semibold tracking-[0.06em] bg-transparent text-[#FBF9F6] border border-white/25 rounded-full hover:border-[#D4AF6A] hover:text-[#F0D8A8] active:scale-[0.98] transition-all whitespace-nowrap"
          >
            <Phone className="w-4 h-4 text-[#D4AF6A]" />
            <span>Call Now</span>
          </a>
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-5 py-3 text-[13px] font-semibold tracking-[0.06em] bg-transparent text-[#FBF9F6] border border-white/25 rounded-full hover:border-[#25D366] hover:text-[#7CE8A4] active:scale-[0.98] transition-all whitespace-nowrap"
          >
            <MessageCircle className="w-4 h-4 text-[#25D366]" />
            <span>WhatsApp</span>
          </a>
          <a
            href={STUDIO.mapsLinkUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-5 py-3 text-[13px] font-semibold tracking-[0.06em] bg-transparent text-[#FBF9F6] border border-white/25 rounded-full hover:border-[#D4AF6A] hover:text-[#F0D8A8] active:scale-[0.98] transition-all whitespace-nowrap"
          >
            <Navigation className="w-4 h-4 text-[#D4AF6A]" />
            <span>Directions</span>
          </a>
          <Link
            to="/booking"
            className="inline-flex items-center gap-2 px-6 py-3 text-[13px] font-semibold tracking-[0.04em] bg-[#E9CF9E] text-[#140E0D] border border-[#E9CF9E] rounded-full hover:bg-[#FBF9F6] active:scale-[0.98] transition-all whitespace-nowrap"
          >
            <Calendar className="w-4 h-4" />
            <span>Book Appointment</span>
          </Link>
          <a
            href={STUDIO.instagramUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-5 py-3 text-[13px] font-semibold tracking-[0.06em] bg-transparent text-[#FBF9F6] border border-white/25 rounded-full hover:border-[#D4AF6A] hover:text-[#F0D8A8] active:scale-[0.98] transition-all whitespace-nowrap"
          >
            <Instagram className="w-4 h-4 text-[#D4AF6A]" />
            <span>Instagram</span>
          </a>
          <a
            href={STUDIO.youtubeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-5 py-3 text-[13px] font-semibold tracking-[0.06em] bg-transparent text-[#FBF9F6] border border-white/25 rounded-full hover:border-[#FF4D4D] hover:text-[#FF9E9E] active:scale-[0.98] transition-all whitespace-nowrap"
          >
            <Youtube className="w-4 h-4 text-[#FF4D4D]" />
            <span>YouTube</span>
          </a>
          <a
            href={STUDIO.facebookUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-5 py-3 text-[13px] font-semibold tracking-[0.06em] bg-transparent text-[#FBF9F6] border border-white/25 rounded-full hover:border-[#4D9EFF] hover:text-[#9ECAFF] active:scale-[0.98] transition-all whitespace-nowrap"
          >
            <Facebook className="w-4 h-4 text-[#4D9EFF]" />
            <span>Facebook</span>
          </a>
        </div>
      </div>

      {/* Subtle Owner-Only Management Strip */}
      <div className="border-t border-white/10 bg-[#0A0707]">
        <div className="max-w-[1600px] mx-auto px-5 sm:px-8 lg:px-12 xl:px-16 py-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <p className="inline-flex flex-wrap items-center gap-2 text-[13px] text-[#BFB2AC]">
            <Lock className="w-4 h-4 text-[#D4AF6A] shrink-0" />
            <span className="font-semibold text-[#EED5A0]">
              For Studio Owner Only — Not for Customers:
            </span>
            <span>Restricted management portals for owner and authorized staff, not for general users.</span>
          </p>

          <nav
            aria-label="Owner management portals"
            className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px] text-[#D2C5BF]"
          >
            {ownerPortals.map((portal, idx) => (
              <span key={portal.to} className="inline-flex items-center gap-4">
                <Link
                  to={portal.to}
                  className="hover:text-[#F0D8A8] transition-colors whitespace-nowrap border-b border-transparent hover:border-[#D4AF6A]/60 pb-0.5"
                >
                  {portal.label}
                </Link>
                {idx < ownerPortals.length - 1 && (
                  <span className="text-white/20" aria-hidden="true">·</span>
                )}
              </span>
            ))}
          </nav>
        </div>
      </div>

      {/* Copyright */}
      <div className="border-t border-white/8 py-5 px-5 sm:px-8 lg:px-12 xl:px-16 bg-[#080605]">
        <div className="max-w-[1600px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-[13px] text-[#AEA099]">
          <p>© {new Date().getFullYear()} {STUDIO.name}. All rights reserved.</p>
          <p className="font-serif italic text-base text-[#D9BC84] tracking-normal">
            Shala Pol, Kachhiyawad · Godhra, Gujarat
          </p>
        </div>
      </div>
    </footer>
  );
}
