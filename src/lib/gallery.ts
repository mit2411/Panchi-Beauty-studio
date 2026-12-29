import { STUDIO } from './constants';
import { isSupabaseConfigured, supabase } from './supabase';

export type GalleryCategory =
  | 'Signature Makeup'
  | 'Hairstyles'
  | 'Haldi & Festive'
  | 'Studio & Team';

export type GalleryFilter = 'All' | GalleryCategory;

export const GALLERY_CATEGORIES: GalleryCategory[] = [
  'Signature Makeup',
  'Hairstyles',
  'Haldi & Festive',
  'Studio & Team',
];

export const GALLERY_FILTERS: GalleryFilter[] = ['All', ...GALLERY_CATEGORIES];

export interface GalleryItem {
  id: string;
  src: string;
  alt: string;
  title: string;
  category: GalleryCategory;
  caption: string;
  sortOrder?: number;
  createdAt?: string;
}

export const DEFAULT_GALLERY_ITEMS: GalleryItem[] = [
  {
    id: 'emerald-kundan',
    src: STUDIO.images.emeraldKundan,
    alt: 'Royal close-up portrait with emerald kundan jewelry and white mogra gajra',
    title: 'Royal Emerald Kundan Look',
    category: 'Signature Makeup',
    caption: 'Bold berry lips, sculpted eyes, and traditional kundan styling.',
  },
  {
    id: 'ivory-outdoor',
    src: STUDIO.images.ivoryOutdoor,
    alt: 'Guest in ivory embroidered lehenga with green emerald jewelry in daylight',
    title: 'Daylight Ivory Wedding Look',
    category: 'Signature Makeup',
    caption: 'Soft natural daylight HD finish with full festive mehendi.',
  },
  {
    id: 'maroon-velvet',
    src: STUDIO.images.maroonVelvet,
    alt: 'Seated wedding portrait in deep maroon velvet lehenga with kaleere and bangles',
    title: 'Maroon Velvet Wedding Look',
    category: 'Signature Makeup',
    caption: 'Classic maroon velvet wedding look with gold kaleere and choker.',
  },
  {
    id: 'bun-red',
    src: STUDIO.images.bunRed,
    alt: 'Traditional bun hairstyle decorated with red flowers and kundan brooch',
    title: 'Celosia & Kundan Floral Bun',
    category: 'Hairstyles',
    caption: 'Structured low bun accented with deep crimson blooms and chandbali pin.',
  },
  {
    id: 'bun-white',
    src: STUDIO.images.bunWhite,
    alt: 'Traditional updo hair bun with white baby breath and red roses',
    title: 'Rose & Baby’s Breath Updo',
    category: 'Hairstyles',
    caption: 'Fresh red roses framed by delicate white gypsophila.',
  },
  {
    id: 'floral-waves',
    src: STUDIO.images.floralWaves,
    alt: 'Long flowing wavy hairstyle with tiered pink, yellow and purple floral accessories',
    title: 'Cascading Floral Waves',
    category: 'Hairstyles',
    caption: 'Soft curled length finished with layered haldi & mehendi florals.',
  },
  {
    id: 'haldi-bride',
    src: STUDIO.images.haldiBride,
    alt: 'Guest seated during haldi and mehendi in yellow outfit with floral jewelry',
    title: 'Haldi & Mehendi Glow',
    category: 'Haldi & Festive',
    caption: 'Fresh dewy makeup matched with handcrafted pink and lavender floral jewelry.',
  },
  {
    id: 'yellow-jacket',
    src: STUDIO.images.yellowJacket,
    alt: 'Guest wearing embroidered yellow jacket lehenga seated on sofa',
    title: 'Festive Mustard Jacket Look',
    category: 'Haldi & Festive',
    caption: 'Soft glam party makeup paired with voluminous half-tied curls.',
  },
  {
    id: 'green-patola',
    src: STUDIO.images.greenPatola,
    alt: 'Traditional Gujarati Patola and green silk saree look with gold jewelry',
    title: 'Gujarati Patola Draping',
    category: 'Signature Makeup',
    caption: 'Authentic Gharchola/Patola saree draping with traditional gold jewellery.',
  },
  {
    id: 'red-twirl',
    src: STUDIO.images.redTwirl,
    alt: 'Client twirling in red bandhani lehenga in front of Panchi Beauty Studio backdrop',
    title: 'Bandhani Reception Twirl',
    category: 'Haldi & Festive',
    caption: 'Joyful festive glam captured at Panchi Beauty Studio.',
  },
  {
    id: 'panetar-collage',
    src: STUDIO.images.panetarCollage,
    alt: 'White, green and maroon Panetar saree draping collage at Panchi Beauty Studio',
    title: 'Panetar Draping & Close-Up',
    category: 'Signature Makeup',
    caption: 'Detailed eye shimmer, nath placement, and crisp Gujarati Panetar pleats.',
  },
  {
    id: 'maroon-floral',
    src: STUDIO.images.maroonFloral,
    alt: 'Off-shoulder maroon velvet portrait against floral wall',
    title: 'Evening Reception Glam',
    category: 'Signature Makeup',
    caption: 'Luminous contour and deep wine lips against our floral studio backdrop.',
  },
  {
    id: 'artist-work',
    src: STUDIO.images.artistWork,
    alt: 'Panchi Beauty Studio makeup artist applying eye makeup',
    title: 'Live Studio Prep',
    category: 'Studio & Team',
    caption: 'Precision eye makeup artistry during a live studio makeup session.',
  },
  {
    id: 'studio-storefront',
    src: STUDIO.images.storefront,
    alt: 'Panchi Beauty Studio exterior storefront sign in Godhra',
    title: 'Our Godhra Studio',
    category: 'Studio & Team',
    caption: 'Find us at Shala Pol, Kachhiyawad, Godhra — Hair, Make-Up, Nail Art & Skin.',
  },
];

export async function fetchGalleryPhotos(): Promise<GalleryItem[]> {
  // 1. Primary: Server gallery endpoint (works cleanly via DATABASE_URL or Service Role)
  try {
    const resp = await fetch('/api/gallery-manager', { method: 'GET' });
    if (resp.ok) {
      const ct = resp.headers.get('content-type') || '';
      if (ct.includes('application/json')) {
        const json = (await resp.json()) as { ok?: boolean; items?: GalleryItem[] };
        if (json.ok && Array.isArray(json.items)) {
          return json.items;
        }
      }
    }
  } catch {
    // Fallback below
  }

  // 2. Fallback: Direct Supabase public read if configured
  if (isSupabaseConfigured) {
    try {
      const { data, error } = await supabase
        .from('gallery_photos')
        .select('id, sort_order, title, category, caption, image_url, created_at')
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: false })
        .limit(500);
      if (!error && data && data.length > 0) {
        return (
          data as Array<{
            id: string;
            sort_order: number;
            title: string;
            category: string;
            caption: string;
            image_url: string;
            created_at: string;
          }>
        ).map((row) => ({
          id: row.id,
          src: row.image_url,
          alt: row.title,
          title: row.title,
          category: row.category as GalleryCategory,
          caption: row.caption || '',
          sortOrder: Number(row.sort_order ?? 0),
          createdAt: row.created_at,
        }));
      }
    } catch {
      // Fallback below
    }
  }

  return DEFAULT_GALLERY_ITEMS;
}

export async function unlockGalleryManager(password: string): Promise<string> {
  const resp = await fetch('/api/gallery-manager', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'unlock', password }),
  });
  const json = (await resp.json().catch(() => ({}))) as {
    ok?: boolean;
    token?: string;
    error?: string;
  };
  if (!resp.ok || !json.ok || !json.token) {
    throw new Error(json.error || 'Incorrect Gallery Password.');
  }
  return json.token;
}

export async function addGalleryPhoto(params: {
  token: string;
  title: string;
  category: GalleryCategory;
  caption: string;
  imageDataUrl?: string;
  imageUrl?: string;
}): Promise<GalleryItem> {
  const resp = await fetch('/api/gallery-manager', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${params.token}`,
    },
    body: JSON.stringify({
      action: 'add',
      title: params.title,
      category: params.category,
      caption: params.caption,
      imageDataUrl: params.imageDataUrl,
      imageUrl: params.imageUrl,
    }),
  });
  const json = (await resp.json().catch(() => ({}))) as {
    ok?: boolean;
    item?: GalleryItem;
    error?: string;
    unauthorized?: boolean;
  };
  if (resp.status === 401) {
    throw new Error('SESSION_LOCKED');
  }
  if (!resp.ok || !json.ok || !json.item) {
    throw new Error(json.error || 'Unable to upload photo to gallery.');
  }
  return json.item;
}

export async function removeGalleryPhoto(token: string, photoId: string): Promise<void> {
  const resp = await fetch('/api/gallery-manager', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ action: 'delete', id: photoId }),
  });
  const json = (await resp.json().catch(() => ({}))) as {
    ok?: boolean;
    error?: string;
  };
  if (resp.status === 401) {
    throw new Error('SESSION_LOCKED');
  }
  if (!resp.ok || !json.ok) {
    throw new Error(json.error || 'Unable to remove photo.');
  }
}

export function cleanTitleFromFile(filename: string): string {
  return filename
    .replace(/\.[^.]+$/, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80) || 'Studio Look';
}

export async function optimizePhotoForUpload(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error(`"${file.name}" is not an image file.`);
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error(`Unable to read "${file.name}".`));
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const img = new Image();
      img.onerror = () => reject(new Error(`Invalid image format for "${file.name}".`));
      img.onload = () => {
        const maxDim = 1400;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        // Use WebP when supported for crisp quality & compact payload, fallback to JPEG
        let output = canvas.toDataURL('image/webp', 0.86);
        if (!output.startsWith('data:image/webp')) {
          output = canvas.toDataURL('image/jpeg', 0.86);
        }
        resolve(output);
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}
