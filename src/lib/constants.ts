export const STUDIO = {
  name: 'Panchi Bridal Studio',
  tagline: 'Bridal & Beauty Studio in Godhra',
  phones: ['8511284869', '8460206567'] as const,
  email: 'panchibridalstudio@gmail.com',
  address:
    'Panchhi Bridal Studio 1 423 1, Shala Pol, Kachhiyawad, Godhra, Godhra-389001, Gujarat',
  timings: 'Open Daily · 10:00 AM – 8:00 PM',
  mapsEmbedUrl:
    'https://www.google.com/maps?q=Panchhi+Bridal+Studio+1+423+1,+Shala+Pol,+Kachhiyawad,+Godhra,+Godhra-389001,+Gujarat&output=embed',
  mapsLinkUrl:
    'https://www.google.com/maps/search/?api=1&query=Panchhi+Bridal+Studio+Shala+Pol+Kachhiyawad+Godhra+389001+Gujarat',
  ownerStory:
    'Founded in the heart of Kachhiyawad, Godhra, Panchi Bridal Studio was built around a simple belief: every bride and every guest deserves unhurried care, authentic products, and artistry that feels unmistakably like themselves.',
  heroImage: '/src/assets/images/hero_bridal_studio_1798441659699.jpg',
  images: {
    hero: '/src/assets/images/hero_bridal_studio_1798441659699.jpg',
    makeup: '/src/assets/images/featured_bridal_makeup_1798441660255.jpg',
    facial: '/src/assets/images/featured_skincare_facial_1798441660052.jpg',
    hair: '/src/assets/images/featured_hair_styling_1798441660400.jpg',
    nails: '/src/assets/images/featured_nail_art_1798441661831.jpg',
    interior: '/src/assets/images/featured_studio_interior_1798441660727.jpg',
  },
} as const;

export const ADMIN_EMAILS: string[] = [
  'mitpatel241120007@gmail.com',
  'panchibridalstudio@gmail.com',
  ...(import.meta.env.VITE_ADMIN_EMAIL
    ? [String(import.meta.env.VITE_ADMIN_EMAIL).trim().toLowerCase()]
    : []),
].filter((value, index, self) => value && self.indexOf(value) === index);

export const TIME_SLOTS: string[] = [
  '10:00 AM',
  '10:30 AM',
  '11:00 AM',
  '11:30 AM',
  '12:00 PM',
  '12:30 PM',
  '01:00 PM',
  '01:30 PM',
  '02:00 PM',
  '02:30 PM',
  '03:00 PM',
  '03:30 PM',
  '04:00 PM',
  '04:30 PM',
  '05:00 PM',
  '05:30 PM',
  '06:00 PM',
  '06:30 PM',
  '07:00 PM',
  '07:30 PM',
  '08:00 PM',
];

export type BookingStatus = 'pending' | 'confirmed' | 'completed' | 'cancelled';

export function formatINR(amount: number): string {
  return `₹${amount.toLocaleString('en-IN')}`;
}

export function getTodayISO(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
