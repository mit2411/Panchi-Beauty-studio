import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { STUDIO } from '../lib/constants';

interface RouteSeoMeta {
  title: string;
  description: string;
  robots?: string;
}

const ROUTE_SEO: Record<string, RouteSeoMeta> = {
  '/': {
    title: 'Panchi Beauty Studio – Beauty, Hair & Makeup in Godhra',
    description:
      'Book party & wedding makeup, facials, hair keratin, nail art, and grooming at Panchi Beauty Studio in Godhra. View 100 services & rates.',
  },
  '/services': {
    title: 'Services & Pricing – Panchi Beauty Studio Godhra',
    description:
      'Explore all 100 beauty, makeup, facial, hair keratin, nail extension, waxing, and men’s grooming services with starting rates at Panchi Beauty Studio.',
  },
  '/gallery': {
    title: 'Studio Portfolio & Gallery – Panchi Beauty Studio',
    description:
      'Browse signature makeup looks, floral hairstyles, Gujarati Patola & Panetar draping, and studio work from Panchi Beauty Studio in Godhra.',
  },
  '/reviews': {
    title: 'Guest Reviews & 4.3★ Rating – Panchi Beauty Studio',
    description:
      'Read verified customer reviews and share your experience with Panchi Beauty Studio in Shala Pol, Godhra.',
  },
  '/about': {
    title: 'About & Contact – Panchi Beauty Studio Godhra',
    description:
      'Visit Panchi Beauty Studio at Shala Pol, Kachhiyawad, Godhra. Open daily 10:00 AM to 8:00 PM. Call +91 8511284869 for appointments.',
  },
  '/booking': {
    title: 'Book Appointment Online – Panchi Beauty Studio',
    description:
      'Reserve your makeup, hair styling, facial, nail extension, or grooming slot online at Panchi Beauty Studio in Godhra.',
  },
  '/login': {
    title: 'Sign In – Panchi Beauty Studio',
    description: 'Sign in or create an account to book and manage appointments at Panchi Beauty Studio.',
    robots: 'noindex, nofollow',
  },
  '/my-bookings': {
    title: 'My Bookings – Panchi Beauty Studio',
    description: 'View your scheduled appointments and reception Booking IDs at Panchi Beauty Studio.',
    robots: 'noindex, nofollow',
  },
  '/admin': {
    title: 'Admin Portal – Panchi Beauty Studio',
    description: 'Verify appointments and manage bookings at Panchi Beauty Studio.',
    robots: 'noindex, nofollow',
  },
  '/database': {
    title: 'Database Portal – Panchi Beauty Studio',
    description: 'Private owner management portal for Panchi Beauty Studio.',
    robots: 'noindex, nofollow',
  },
  '/reset-password': {
    title: 'Reset Password – Panchi Beauty Studio',
    description: 'Reset your Panchi Beauty Studio account password.',
    robots: 'noindex, nofollow',
  },
};

function upsertMeta(attr: 'name' | 'property', key: string, content: string) {
  let tag = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!tag) {
    tag = document.createElement('meta');
    tag.setAttribute(attr, key);
    document.head.appendChild(tag);
  }
  tag.setAttribute('content', content);
}

export function SeoHead() {
  const { pathname } = useLocation();

  useEffect(() => {
    const meta = ROUTE_SEO[pathname] ?? ROUTE_SEO['/'];
    const currentUrl = `${window.location.origin}${window.location.pathname}`;
    const logoUrl = `${window.location.origin}${STUDIO.logo}`;

    document.title = meta.title;

    let canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.setAttribute('rel', 'canonical');
      document.head.appendChild(canonical);
    }
    canonical.setAttribute('href', currentUrl);

    upsertMeta('name', 'description', meta.description);
    upsertMeta('name', 'robots', meta.robots ?? 'index, follow');
    upsertMeta('name', 'application-name', STUDIO.name);

    upsertMeta('property', 'og:site_name', STUDIO.name);
    upsertMeta('property', 'og:url', currentUrl);
    upsertMeta('property', 'og:title', meta.title);
    upsertMeta('property', 'og:description', meta.description);
    upsertMeta('property', 'og:image', logoUrl);

    upsertMeta('name', 'twitter:title', meta.title);
    upsertMeta('name', 'twitter:description', meta.description);
    upsertMeta('name', 'twitter:image', logoUrl);
  }, [pathname]);

  return null;
}
