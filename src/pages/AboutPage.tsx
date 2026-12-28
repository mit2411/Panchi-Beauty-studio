import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  Clock,
  Crown,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { StudioImage } from '../components/StudioImage';
import { STUDIO } from '../lib/constants';
import { SERVICES } from '../lib/services';

const PILLARS = [
  {
    icon: Award,
    title: 'Personalised Artistry',
    text: 'Every bridal look, facial, and haircut begins with understanding your skin tone, hair texture, and personal comfort.',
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
    text: 'Bridal makeup, pre-wedding facials, nail extensions, mom & daughter haircuts, and dedicated men’s grooming under one calm roof.',
  },
];

export function AboutPage() {
  return (
    <div className="bg-[#FDFBF8]">
      {/* Header */}
      <section className="bg-[#FBF4F3] border-b border-[#E8DCD9]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-14 sm:py-16">
          <p className="text-xs font-medium tracking-[0.14em] uppercase text-[#A68246] mb-3">
            Our Story
          </p>
          <h1 className="font-serif text-4xl sm:text-5xl font-semibold text-[#261F1E] mb-3">
            About {STUDIO.name}
          </h1>
          <p className="text-sm sm:text-base text-[#655553] max-w-2xl leading-relaxed">
            {STUDIO.tagline}. Warm hospitality, refined bridal craftsmanship, and transparent
            pricing for every guest who steps through our doors.
          </p>
        </div>
      </section>

      {/* Owner Story */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 py-16 lg:py-24 border-b border-[#EFE6E3]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-stretch">
          <div className="lg:col-span-6 rounded-xl overflow-hidden border border-[#E8DCD9] bg-[#FBF4F3]">
            <StudioImage
              src={STUDIO.images.interior}
              alt="Inside Panchi Bridal Studio in Godhra"
              className="w-full h-full min-h-[340px] object-cover"
              fallbackLabel="Panchi Bridal Studio"
            />
          </div>
          <div className="lg:col-span-6 flex flex-col justify-center space-y-5">
            <p className="text-xs font-medium tracking-[0.14em] uppercase text-[#A68246]">
              Founder Philosophy
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#261F1E] leading-tight">
              Beauty that feels effortless, calm, and deeply personal.
            </h2>
            <p className="text-sm sm:text-base text-[#655553] leading-relaxed">
              {STUDIO.ownerStory}
            </p>
            <p className="text-sm sm:text-base text-[#655553] leading-relaxed">
              Located in the historic neighbourhood of Shala Pol, Kachhiyawad, our studio brings
              together {SERVICES.length} carefully curated treatments spanning bridal makeup,
              classic and Korean skincare, nail artistry, L&apos;Oreal hair care, manicure and
              pedicure spas, body polishing, and men&apos;s grooming.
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
                to="/services"
                className="inline-flex items-center px-6 py-3 text-sm font-medium text-[#261F1E] bg-white border border-[#E8DCD9] rounded-md hover:bg-[#FBF4F3] transition-colors"
              >
                View All Services
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Why Choose Us */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 py-16 lg:py-24 border-b border-[#EFE6E3]">
        <div className="max-w-xl mb-12">
          <p className="text-xs font-medium tracking-[0.14em] uppercase text-[#A68246] mb-2">
            Why Choose Us
          </p>
          <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#261F1E]">
            Craft, care &amp; consistency in every appointment.
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {PILLARS.map((pillar) => {
            const Icon = pillar.icon;
            return (
              <div
                key={pillar.title}
                className="bg-white border border-[#E8DCD9] rounded-lg p-7 space-y-3"
              >
                <div className="w-10 h-10 rounded-md bg-[#FBF4F3] border border-[#EFE6E3] flex items-center justify-center text-[#9E4B5A]">
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="font-serif text-xl font-semibold text-[#261F1E]">
                  {pillar.title}
                </h3>
                <p className="text-sm text-[#655553] leading-relaxed">{pillar.text}</p>
              </div>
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
                  <p className="tabular-nums">
                    <a href={`tel:+91${STUDIO.phones[0]}`} className="hover:text-[#9E4B5A]">
                      +91 {STUDIO.phones[0]}
                    </a>
                    {' · '}
                    <a href={`tel:+91${STUDIO.phones[1]}`} className="hover:text-[#9E4B5A]">
                      +91 {STUDIO.phones[1]}
                    </a>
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
            </div>
          </div>

          <div className="lg:col-span-7 min-h-[340px] rounded-xl overflow-hidden border border-[#E8DCD9] bg-[#FBF4F3]">
            <iframe
              title="Panchi Bridal Studio location"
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
