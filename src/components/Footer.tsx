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
} from 'lucide-react';
import { STUDIO, buildWhatsAppUrl } from '../lib/constants';

export function Footer() {
  const whatsappUrl = buildWhatsAppUrl();

  return (
    <footer className="bg-[#181312] border-t border-[#C7A76C]/30 text-[#FAF7F2]">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 py-16 grid grid-cols-1 md:grid-cols-12 gap-10">
        {/* Brand summary */}
        <div className="md:col-span-5 space-y-4">
          <div className="flex items-center gap-3.5">
            <img
              src={STUDIO.logo}
              alt="Panchi Beauty Studio crest logo"
              draggable={false}
              className="w-14 h-14 rounded-xl object-cover border border-[#C7A76C]/70 bg-[#141414] shadow-sm shrink-0"
            />
            <div>
              <h2 className="font-serif text-2xl font-semibold text-[#FAF7F2]">
                {STUDIO.name}
              </h2>
              <p className="text-xs text-[#D9B97D] font-medium tracking-wide">
                {STUDIO.tagline}
              </p>
            </div>
          </div>
          <p className="text-sm text-[#CEC2BE] max-w-sm leading-relaxed">
            Wedding &amp; party makeup, hair styling, skin therapies, nail art,
            and men&apos;s grooming in Kachhiyawad, Godhra.
          </p>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#CEC2BE]">
            <span className="inline-flex items-center gap-1.5 font-medium text-[#FAF7F2] tabular-nums">
              <Star className="w-3.5 h-3.5 fill-[#D9B97D] text-[#D9B97D]" />
              {STUDIO.googleRating} Google Rating
            </span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-[#D9B97D]" />
              {STUDIO.timings}
            </span>
          </div>
        </div>

        {/* Quick links */}
        <div className="md:col-span-3 space-y-3">
          <h3 className="font-serif text-base font-semibold text-[#D9B97D]">
            Studio Links
          </h3>
          <ul className="space-y-2 text-sm text-[#CEC2BE]">
            <li>
              <Link to="/" className="hover:text-[#FAF7F2] transition-colors">
                Home
              </Link>
            </li>
            <li>
              <Link to="/services" className="hover:text-[#FAF7F2] transition-colors">
                All Services &amp; Prices
              </Link>
            </li>
            <li>
              <Link to="/gallery" className="hover:text-[#FAF7F2] transition-colors">
                Photo Gallery
              </Link>
            </li>
            <li>
              <Link to="/reviews" className="hover:text-[#FAF7F2] transition-colors">
                Customer Reviews
              </Link>
            </li>
            <li>
              <Link to="/about" className="hover:text-[#FAF7F2] transition-colors">
                About Studio
              </Link>
            </li>
            <li>
              <Link to="/booking" className="hover:text-[#FAF7F2] transition-colors">
                Book Appointment
              </Link>
            </li>
            <li className="pt-2 border-t border-white/10">
              <Link to="/admin" className="text-xs text-[#ACA09C] hover:text-[#D9B97D] transition-colors">
                Admin Portal (Booking ID)
              </Link>
            </li>
            <li>
              <Link to="/database" className="text-xs text-[#ACA09C] hover:text-[#D9B97D] transition-colors">
                Database Portal
              </Link>
            </li>
            <li>
              <Link to="/gallery?manage=1" className="text-xs text-[#ACA09C] hover:text-[#D9B97D] transition-colors">
                Manage Gallery Photos
              </Link>
            </li>
            <li>
              <Link to="/services?manage=1" className="text-xs text-[#ACA09C] hover:text-[#D9B97D] transition-colors">
                Manage Services &amp; Discounts
              </Link>
            </li>
          </ul>
        </div>

        {/* Contact */}
        <div className="md:col-span-4 space-y-3">
          <h3 className="font-serif text-base font-semibold text-[#D9B97D]">
            Visit &amp; Contact
          </h3>
          <ul className="space-y-2.5 text-sm text-[#CEC2BE]">
            <li className="flex items-start gap-2.5">
              <Phone className="w-4 h-4 mt-0.5 text-[#D9B97D] shrink-0" />
              <div className="flex flex-wrap gap-x-2 tabular-nums">
                {STUDIO.phones.map((phone, idx) => (
                  <span key={phone}>
                    <a
                      href={`tel:+91${phone}`}
                      data-allow-copy="true"
                      className="hover:text-[#FAF7F2] transition-colors"
                    >
                      +91 {phone}
                    </a>
                    {idx < STUDIO.phones.length - 1 && <span aria-hidden="true"> ·</span>}
                  </span>
                ))}
              </div>
            </li>
            <li className="flex items-start gap-2.5">
              <MessageCircle className="w-4 h-4 mt-0.5 text-[#25D366] shrink-0" />
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                data-allow-copy="true"
                className="hover:text-[#FAF7F2] transition-colors tabular-nums"
              >
                WhatsApp: +91 {STUDIO.phones[0]}
              </a>
            </li>
            <li className="flex items-start gap-2.5">
              <Mail className="w-4 h-4 mt-0.5 text-[#D9B97D] shrink-0" />
              <a
                href={`mailto:${STUDIO.email}`}
                className="hover:text-[#FAF7F2] transition-colors break-all"
              >
                {STUDIO.email}
              </a>
            </li>
            <li className="flex items-start gap-2.5">
              <MapPin className="w-4 h-4 mt-0.5 text-[#D9B97D] shrink-0" />
              <span>{STUDIO.address}</span>
            </li>
            <li className="pt-1 flex flex-wrap items-center gap-x-4 gap-y-1.5">
              <a
                href={STUDIO.instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#D9B97D] hover:text-[#FAF7F2] transition-colors"
              >
                <Instagram className="w-3.5 h-3.5" />
                <span>Instagram</span>
              </a>
              <a
                href={STUDIO.youtubeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#D9B97D] hover:text-[#FAF7F2] transition-colors"
              >
                <Youtube className="w-3.5 h-3.5" />
                <span>YouTube</span>
              </a>
              <a
                href={STUDIO.facebookUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#D9B97D] hover:text-[#FAF7F2] transition-colors"
              >
                <Facebook className="w-3.5 h-3.5" />
                <span>Facebook</span>
              </a>
            </li>
          </ul>
        </div>
      </div>

      {/* Bottom Black Quick-Visit & Social Buttons Bar */}
      <div className="border-t border-[#C7A76C]/20 bg-[#120E0D]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-5 flex flex-wrap items-center justify-center gap-2.5 sm:gap-3">
          <a
            href={`tel:+91${STUDIO.phones[0]}`}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md text-xs sm:text-sm font-medium bg-[#241C1B] text-[#FAF7F2] border border-[#C7A76C]/45 hover:border-[#D9B97D] hover:bg-[#2F2422] transition-colors whitespace-nowrap"
          >
            <Phone className="w-4 h-4 text-[#D9B97D]" />
            <span>Call Now</span>
          </a>
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md text-xs sm:text-sm font-medium bg-[#1F5E3B] text-white border border-[#25D366]/40 hover:bg-[#194D30] transition-colors whitespace-nowrap"
          >
            <MessageCircle className="w-4 h-4" />
            <span>WhatsApp</span>
          </a>
          <a
            href={STUDIO.mapsLinkUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md text-xs sm:text-sm font-medium bg-[#241C1B] text-[#FAF7F2] border border-[#C7A76C]/45 hover:border-[#D9B97D] hover:bg-[#2F2422] transition-colors whitespace-nowrap"
          >
            <Navigation className="w-4 h-4 text-[#D9B97D]" />
            <span>Directions</span>
          </a>
          <Link
            to="/booking"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md text-xs sm:text-sm font-medium bg-[#8C3949] text-white hover:bg-[#6E2937] transition-colors whitespace-nowrap"
          >
            <Calendar className="w-4 h-4" />
            <span>Book Appointment</span>
          </Link>
          <a
            href={STUDIO.instagramUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md text-xs sm:text-sm font-medium bg-[#241C1B] text-[#D9B97D] border border-[#C7A76C]/45 hover:border-[#D9B97D] hover:bg-[#2F2422] transition-colors whitespace-nowrap"
          >
            <Instagram className="w-4 h-4" />
            <span>Instagram</span>
          </a>
          <a
            href={STUDIO.youtubeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md text-xs sm:text-sm font-medium bg-[#241C1B] text-[#FAF7F2] border border-[#C7A76C]/45 hover:border-[#FF4D4D] hover:bg-[#2F1B1B] transition-colors whitespace-nowrap"
          >
            <Youtube className="w-4 h-4 text-[#FF4D4D]" />
            <span>YouTube</span>
          </a>
          <a
            href={STUDIO.facebookUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md text-xs sm:text-sm font-medium bg-[#241C1B] text-[#FAF7F2] border border-[#C7A76C]/45 hover:border-[#4D9EFF] hover:bg-[#1B222F] transition-colors whitespace-nowrap"
          >
            <Facebook className="w-4 h-4 text-[#4D9EFF]" />
            <span>Facebook</span>
          </a>
        </div>
      </div>

      <div className="border-t border-white/10 py-5 px-5 sm:px-8">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#ACA09C]">
          <p>© {new Date().getFullYear()} {STUDIO.name}. All rights reserved.</p>
          <p>Shala Pol, Kachhiyawad · Godhra, Gujarat</p>
        </div>
      </div>
    </footer>
  );
}
