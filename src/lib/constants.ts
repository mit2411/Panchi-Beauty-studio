export const STUDIO = {
  name: 'Panchi Beauty Studio',
  tagline: 'Hair, Make-Up, Nail Art & Skin Studio in Godhra',
  siteUrl: 'https://panchibeautystudio.vercel.app',
  logo: '/assets/aistudio/123_b55fc1ce.jpeg',
  googleRating: 4.3,
  phones: ['8511284869'] as const,
  whatsappNumber: '918511284869',
  email: 'panchibridalstudio@gmail.com',
  instagramUrl:
    'https://www.instagram.com/yogu_makeup__artist?utm_source=ig_web_button_share_sheet&knvt=ZDNlZDc0MzIxNw==',
  instagramHandle: '@yogu_makeup__artist',
  youtubeUrl: 'https://www.youtube.com/@panchybeautystudiogodhra5800',
  youtubeHandle: '@panchybeautystudiogodhra5800',
  facebookUrl: 'https://www.facebook.com/profile.php?id=61573237601388&sk=about',
  address:
    'Panchi Beauty Studio, 1 423 1, Shala Pol, Kachhiyawad, Godhra, Godhra-389001, Gujarat',
  timings: 'Open Daily · 10:00 AM – 8:00 PM',
  mapsEmbedUrl:
    'https://www.google.com/maps?q=Panchhi+Bridal+Studio+1+423+1,+Shala+Pol,+Kachhiyawad,+Godhra,+Godhra-389001,+Gujarat&output=embed',
  mapsLinkUrl:
    'https://www.google.com/maps/search/?api=1&query=Panchhi+Bridal+Studio+Shala+Pol+Kachhiyawad+Godhra+389001+Gujarat',
  ownerStory:
    'Founded in the heart of Shala Pol, Kachhiyawad, Godhra, Panchi Beauty Studio is led by passionate makeup artists dedicated to timeless makeup, traditional draping, hair artistry, nail art, and skin care. Every guest is cared for with patience, hygiene, and genuine professional products.',
  heroImage: '/assets/aistudio/11_128359ac.webp',
  images: {
    logo: '/assets/aistudio/123_b55fc1ce.jpeg',
    emeraldKundan: '/assets/aistudio/1_c731a403.webp',
    storefront: '/assets/aistudio/2_fa0f4784.webp',
    bunRed: '/assets/aistudio/3_dd894fc2.webp',
    bunWhite: '/assets/aistudio/4_8df0402e.webp',
    yellowJacket: '/assets/aistudio/5_4dfdef30.webp',
    maroonVelvet: '/assets/aistudio/6_95b3cd77.webp',
    haldiBride: '/assets/aistudio/7_99ed313.webp',
    artistWork: '/assets/aistudio/9_b8360612.webp',
    greenPatola: '/assets/aistudio/10_62fcca8a.webp',
    ivoryOutdoor: '/assets/aistudio/11_128359ac.webp',
    redTwirl: '/assets/aistudio/12_bfaa36aa.webp',
    panetarCollage: '/assets/aistudio/13_f489e8bd.webp',
    floralWaves: '/assets/aistudio/14_a7bee77f.webp',
    maroonFloral: '/assets/aistudio/15_2cabb6e1.webp',
  },
} as const;

export const ADMIN_EMAILS: string[] = [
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

export function format24HourTo12Hour(time24: string): string {
  const match = time24.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return time24;
  let hours = Number(match[1]);
  const minutes = match[2];
  if (!Number.isFinite(hours) || hours < 0 || hours > 23) return time24;
  const period = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12 || 12;
  return `${String(hours).padStart(2, '0')}:${minutes} ${period}`;
}

export function format12HourTo24Hour(time12: string): string {
  const match = time12.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!match) return '06:00';
  let hours = Number(match[1]);
  const minutes = match[2];
  const period = match[3].toUpperCase();
  if (period === 'PM' && hours < 12) hours += 12;
  if (period === 'AM' && hours === 12) hours = 0;
  return `${String(hours).padStart(2, '0')}:${minutes}`;
}

export type BookingStatus = 'pending' | 'confirmed' | 'completed' | 'cancelled';

export function formatINR(amount: number): string {
  const numeric = Number(amount);
  const safe = Number.isFinite(numeric) && numeric > 0 ? numeric : 0;
  return `₹${safe.toLocaleString('en-IN')}`;
}

export function buildWhatsAppUrl(
  message = 'Hello Panchi Beauty Studio! I would like to book an appointment or inquire about services.'
): string {
  return `https://wa.me/${STUDIO.whatsappNumber}?text=${encodeURIComponent(message)}`;
}

export function getTodayISO(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
