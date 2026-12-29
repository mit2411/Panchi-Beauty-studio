import { Link } from 'react-router-dom';
import { Phone, Mail, MapPin, Instagram, Clock, Star } from 'lucide-react';
import { STUDIO } from '../lib/constants';

export function Footer() {
  return (
    <footer className="bg-[#181312] border-t border-[#C7A76C]/30 text-[#FAF7F2]">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 py-16 grid grid-cols-1 md:grid-cols-12 gap-10">
        {/* Brand summary */}
        <div className="md:col-span-5 space-y-4">
          <div className="flex items-center gap-3.5">
            <img
              src={STUDIO.logo}
              alt="Panchi Beauty Studio crest logo"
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
            <li>
              <Link to="/admin" className="hover:text-[#FAF7F2] transition-colors">
                Admin Portal (Booking ID)
              </Link>
            </li>
            <li>
              <Link to="/database" className="hover:text-[#FAF7F2] transition-colors">
                Database Portal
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
            <li className="pt-1">
              <a
                href={STUDIO.instagramUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 text-xs font-medium text-[#D9B97D] hover:text-[#FAF7F2] transition-colors"
              >
                <Instagram className="w-3.5 h-3.5" />
                <span>{STUDIO.instagramHandle} · Instagram</span>
              </a>
            </li>
          </ul>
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
