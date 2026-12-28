import { Link } from 'react-router-dom';
import { Phone, Mail, MapPin, Instagram, Clock, Star } from 'lucide-react';
import { STUDIO } from '../lib/constants';

export function Footer() {
  return (
    <footer className="bg-[#FBF4F3] border-t border-[#E8DCD9] text-[#261F1E]">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 py-14 grid grid-cols-1 md:grid-cols-12 gap-10">
        {/* Brand summary */}
        <div className="md:col-span-5 space-y-4">
          <h2 className="font-serif text-2xl font-semibold text-[#261F1E]">
            {STUDIO.name}
          </h2>
          <p className="text-sm text-[#655553] max-w-sm leading-relaxed">
            {STUDIO.tagline}. Wedding &amp; party makeup, hair styling, skin therapies, nail art,
            and men&apos;s grooming in Kachhiyawad, Godhra.
          </p>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#655553]">
            <span className="inline-flex items-center gap-1.5 font-medium text-[#261F1E] tabular-nums">
              <Star className="w-3.5 h-3.5 fill-[#A68246] text-[#A68246]" />
              {STUDIO.googleRating} Google Rating
            </span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-[#A68246]" />
              {STUDIO.timings}
            </span>
          </div>
        </div>

        {/* Quick links */}
        <div className="md:col-span-3 space-y-3">
          <h3 className="font-serif text-base font-semibold text-[#261F1E]">
            Studio Links
          </h3>
          <ul className="space-y-2 text-sm text-[#655553]">
            <li>
              <Link to="/" className="hover:text-[#9E4B5A] transition-colors">
                Home
              </Link>
            </li>
            <li>
              <Link to="/services" className="hover:text-[#9E4B5A] transition-colors">
                All Services &amp; Prices
              </Link>
            </li>
            <li>
              <Link to="/gallery" className="hover:text-[#9E4B5A] transition-colors">
                Photo Gallery
              </Link>
            </li>
            <li>
              <Link to="/reviews" className="hover:text-[#9E4B5A] transition-colors">
                Customer Reviews
              </Link>
            </li>
            <li>
              <Link to="/about" className="hover:text-[#9E4B5A] transition-colors">
                About Studio
              </Link>
            </li>
            <li>
              <Link to="/booking" className="hover:text-[#9E4B5A] transition-colors">
                Book Appointment
              </Link>
            </li>
            <li>
              <Link to="/admin" className="hover:text-[#9E4B5A] transition-colors">
                Admin Portal
              </Link>
            </li>
          </ul>
        </div>

        {/* Contact */}
        <div className="md:col-span-4 space-y-3">
          <h3 className="font-serif text-base font-semibold text-[#261F1E]">
            Visit &amp; Contact
          </h3>
          <ul className="space-y-2.5 text-sm text-[#655553]">
            <li className="flex items-start gap-2.5">
              <Phone className="w-4 h-4 mt-0.5 text-[#A68246] shrink-0" />
              <div className="flex flex-wrap gap-x-2 tabular-nums">
                {STUDIO.phones.map((phone, idx) => (
                  <span key={phone}>
                    <a
                      href={`tel:+91${phone}`}
                      className="hover:text-[#9E4B5A] transition-colors"
                    >
                      +91 {phone}
                    </a>
                    {idx < STUDIO.phones.length - 1 && <span aria-hidden="true"> ·</span>}
                  </span>
                ))}
              </div>
            </li>
            <li className="flex items-start gap-2.5">
              <Mail className="w-4 h-4 mt-0.5 text-[#A68246] shrink-0" />
              <a
                href={`mailto:${STUDIO.email}`}
                className="hover:text-[#9E4B5A] transition-colors break-all"
              >
                {STUDIO.email}
              </a>
            </li>
            <li className="flex items-start gap-2.5">
              <MapPin className="w-4 h-4 mt-0.5 text-[#A68246] shrink-0" />
              <span>{STUDIO.address}</span>
            </li>
            <li className="pt-1">
              <a
                href={STUDIO.instagramUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 text-xs font-medium text-[#9E4B5A] hover:text-[#7F3845] transition-colors"
              >
                <Instagram className="w-3.5 h-3.5" />
                <span>{STUDIO.instagramHandle} · Instagram</span>
              </a>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-[#E8DCD9] py-5 px-5 sm:px-8">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#655553]">
          <p>© {new Date().getFullYear()} {STUDIO.name}. All rights reserved.</p>
          <p>Shala Pol, Kachhiyawad · Godhra, Gujarat</p>
        </div>
      </div>
    </footer>
  );
}
