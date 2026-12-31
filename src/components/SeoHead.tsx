import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { STUDIO } from '../lib/constants';

interface RouteSeoMeta {
  title: string;
  description: string;
  breadcrumbName?: string;
  robots?: string;
}

const ROUTE_SEO: Record<string, RouteSeoMeta> = {
  '/': {
    title: 'Panchi Beauty Studio – Beauty Parlour & Makeup, Godhra',
    description:
      'Top-rated beauty parlour in Godhra for wedding & party makeup, hair keratin, facials, nail art & grooming. Book 100 services online at Panchi Beauty Studio.',
  },
  '/services': {
    title: '100 Services & Prices – Panchi Beauty Studio Godhra',
    description:
      'View 100 beauty parlour services & rates in Godhra: HD makeup, hair keratin, L’Oreal colour, Korean facials, nail extensions, waxing & men’s grooming.',
    breadcrumbName: 'Services & Pricing',
  },
  '/gallery': {
    title: 'Makeup & Hair Portfolio – Panchi Beauty Studio Godhra',
    description:
      'Browse real makeup looks, floral hairstyles, Gujarati Patola & Panetar draping, and studio transformations by Panchi Beauty Studio in Godhra, Gujarat.',
    breadcrumbName: 'Gallery',
  },
  '/reviews': {
    title: 'Guest Reviews (4.3★) – Panchi Beauty Studio Godhra',
    description:
      'Read verified customer reviews for makeup, facials, hair styling, and grooming at Panchi Beauty Studio in Shala Pol, Godhra, Gujarat.',
    breadcrumbName: 'Reviews',
  },
  '/about': {
    title: 'About & Contact – Panchi Beauty Studio Godhra',
    description:
      'Visit Panchi Beauty Studio at Shala Pol, Kachhiyawad, Godhra-389001. Open daily 10:00 AM–8:00 PM. Call +91 8511284869 for salon & wedding bookings.',
    breadcrumbName: 'About & Contact',
  },
  '/booking': {
    title: 'Book Appointment Online – Panchi Beauty Studio Godhra',
    description:
      'Book your makeup, facial, hair keratin, nail extension, or outstation wedding makeup slot online at Panchi Beauty Studio in Godhra and get an instant Booking ID.',
    breadcrumbName: 'Book Appointment',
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

const BREADCRUMB_SCRIPT_ID = 'dynamic-breadcrumb-ld';

function updateBreadcrumbSchema(origin: string, pathname: string, crumbName?: string) {
  const existing = document.getElementById(BREADCRUMB_SCRIPT_ID);
  if (!crumbName || pathname === '/') {
    existing?.remove();
    return;
  }

  const schema = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: STUDIO.name,
        item: `${origin}/`,
      },
      {
        '@type': 'ListItem',
        position: 2,
        name: crumbName,
        item: `${origin}${pathname}`,
      },
    ],
  };

  let script = existing as HTMLScriptElement | null;
  if (!script) {
    script = document.createElement('script');
    script.id = BREADCRUMB_SCRIPT_ID;
    script.type = 'application/ld+json';
    document.head.appendChild(script);
  }
  script.textContent = JSON.stringify(schema);
}

export function SeoHead() {
  const { pathname } = useLocation();

  useEffect(() => {
    const meta = ROUTE_SEO[pathname] ?? ROUTE_SEO['/'];
    const origin = window.location.origin;
    const currentUrl = `${origin}${window.location.pathname}`;
    const previewImage = `${origin}${STUDIO.images.storefront}`;

    document.title = meta.title;

    let canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.setAttribute('rel', 'canonical');
      document.head.appendChild(canonical);
    }
    canonical.setAttribute('href', currentUrl);

    upsertMeta('name', 'description', meta.description);
    upsertMeta(
      'name',
      'robots',
      meta.robots ?? 'index, follow, max-image-preview:large, max-snippet:-1'
    );
    upsertMeta('name', 'application-name', STUDIO.name);

    upsertMeta('property', 'og:site_name', STUDIO.name);
    upsertMeta('property', 'og:url', currentUrl);
    upsertMeta('property', 'og:title', meta.title);
    upsertMeta('property', 'og:description', meta.description);
    upsertMeta('property', 'og:image', previewImage);

    upsertMeta('name', 'twitter:title', meta.title);
    upsertMeta('name', 'twitter:description', meta.description);
    upsertMeta('name', 'twitter:image', previewImage);

    updateBreadcrumbSchema(origin, pathname, meta.breadcrumbName);
  }, [pathname]);

  return null;
}
