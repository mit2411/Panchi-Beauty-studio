import crypto from 'crypto';
import { Client as PgClient } from 'pg';
import { createClient } from '@supabase/supabase-js';

interface ApiRequest {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  body?: unknown;
}

interface ApiResponse {
  status: (code: number) => ApiResponse;
  json: (payload: unknown) => void;
}

const DEFAULT_SUPABASE_URL = 'https://bxqfftpjnbbqggqhvkku.supabase.co';
const BUCKET_NAME = 'gallery-photos';
const VALID_CATEGORIES = [
  'Signature Makeup',
  'Hairstyles',
  'Haldi & Festive',
  'Studio & Team',
] as const;
type ValidCategory = (typeof VALID_CATEGORIES)[number];

const DEFAULT_SEED_PHOTOS = [
  {
    id: 'emerald-kundan',
    sort_order: 101,
    title: 'Royal Emerald Kundan Look',
    category: 'Signature Makeup',
    caption: 'Bold berry lips, sculpted eyes, and traditional kundan styling.',
    image_url: '/assets/aistudio/1_c731a403.webp',
  },
  {
    id: 'ivory-outdoor',
    sort_order: 102,
    title: 'Daylight Ivory Wedding Look',
    category: 'Signature Makeup',
    caption: 'Soft natural daylight HD finish with full festive mehendi.',
    image_url: '/assets/aistudio/11_128359ac.webp',
  },
  {
    id: 'maroon-velvet',
    sort_order: 103,
    title: 'Maroon Velvet Wedding Look',
    category: 'Signature Makeup',
    caption: 'Classic maroon velvet wedding look with gold kaleere and choker.',
    image_url: '/assets/aistudio/6_95b3cd77.webp',
  },
  {
    id: 'bun-red',
    sort_order: 104,
    title: 'Celosia & Kundan Floral Bun',
    category: 'Hairstyles',
    caption: 'Structured low bun accented with deep crimson blooms and chandbali pin.',
    image_url: '/assets/aistudio/3_dd894fc2.webp',
  },
  {
    id: 'bun-white',
    sort_order: 105,
    title: 'Rose & Baby’s Breath Updo',
    category: 'Hairstyles',
    caption: 'Fresh red roses framed by delicate white gypsophila.',
    image_url: '/assets/aistudio/4_8df0402e.webp',
  },
  {
    id: 'floral-waves',
    sort_order: 106,
    title: 'Cascading Floral Waves',
    category: 'Hairstyles',
    caption: 'Soft curled length finished with layered haldi & mehendi florals.',
    image_url: '/assets/aistudio/14_a7bee77f.webp',
  },
  {
    id: 'haldi-bride',
    sort_order: 107,
    title: 'Haldi & Mehendi Glow',
    category: 'Haldi & Festive',
    caption: 'Fresh dewy makeup matched with handcrafted pink and lavender floral jewelry.',
    image_url: '/assets/aistudio/7_99ed313.webp',
  },
  {
    id: 'yellow-jacket',
    sort_order: 108,
    title: 'Festive Mustard Jacket Look',
    category: 'Haldi & Festive',
    caption: 'Soft glam party makeup paired with voluminous half-tied curls.',
    image_url: '/assets/aistudio/5_4dfdef30.webp',
  },
  {
    id: 'green-patola',
    sort_order: 109,
    title: 'Gujarati Patola Draping',
    category: 'Signature Makeup',
    caption: 'Authentic Gharchola/Patola saree draping with traditional gold jewellery.',
    image_url: '/assets/aistudio/10_62fcca8a.webp',
  },
  {
    id: 'red-twirl',
    sort_order: 110,
    title: 'Bandhani Reception Twirl',
    category: 'Haldi & Festive',
    caption: 'Joyful festive glam captured at Panchi Beauty Studio.',
    image_url: '/assets/aistudio/12_bfaa36aa.webp',
  },
  {
    id: 'panetar-collage',
    sort_order: 111,
    title: 'Panetar Draping & Close-Up',
    category: 'Signature Makeup',
    caption: 'Detailed eye shimmer, nath placement, and crisp Gujarati Panetar pleats.',
    image_url: '/assets/aistudio/13_f489e8bd.webp',
  },
  {
    id: 'maroon-floral',
    sort_order: 112,
    title: 'Evening Reception Glam',
    category: 'Signature Makeup',
    caption: 'Luminous contour and deep wine lips against our floral studio backdrop.',
    image_url: '/assets/aistudio/15_2cabb6e1.webp',
  },
  {
    id: 'artist-work',
    sort_order: 113,
    title: 'Live Studio Prep',
    category: 'Studio & Team',
    caption: 'Precision eye makeup artistry during a live studio makeup session.',
    image_url: '/assets/aistudio/9_b8360612.webp',
  },
  {
    id: 'studio-storefront',
    sort_order: 114,
    title: 'Our Godhra Studio',
    category: 'Studio & Team',
    caption: 'Find us at Shala Pol, Kachhiyawad, Godhra — Hair, Make-Up, Nail Art & Skin.',
    image_url: '/assets/aistudio/2_fa0f4784.webp',
  },
];

function getHeader(req: ApiRequest, name: string): string {
  const val = req.headers[name.toLowerCase()] ?? req.headers[name];
  if (Array.isArray(val)) return val[0] || '';
  return val || '';
}

function parseJsonBody(req: ApiRequest): Record<string, unknown> | null {
  if (typeof req.body === 'string') {
    try {
      const parsed = JSON.parse(req.body);
      return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
    } catch {
      return null;
    }
  }
  if (req.body && typeof req.body === 'object') {
    return req.body as Record<string, unknown>;
  }
  return {};
}

function timingSafeCompare(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function stripEnvQuotes(raw: string | undefined): string {
  let val = (raw || '').trim();
  if (
    (val.startsWith('"') && val.endsWith('"') && val.length >= 2) ||
    (val.startsWith("'") && val.endsWith("'") && val.length >= 2)
  ) {
    val = val.slice(1, -1).trim();
  }
  return val;
}

function getGalleryConfig() {
  const galleryPassword = stripEnvQuotes(process.env.GALLERY_PASSWORD);
  const dbUrl = stripEnvQuotes(
    process.env.DATABASE_URL ||
      process.env.POSTGRES_URL ||
      process.env.POSTGRES_URL_NON_POOLING ||
      process.env.POSTGRES_PRISMA_URL ||
      process.env.SUPABASE_DB_URL
  );
  const supabaseUrl = stripEnvQuotes(
    process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || DEFAULT_SUPABASE_URL
  ).replace(/\/+$/, '');
  const serviceRoleKey = stripEnvQuotes(process.env.SUPABASE_SERVICE_ROLE_KEY);

  const hmacKey = crypto
    .createHash('sha256')
    .update(`panchi-gallery-vault::${galleryPassword || serviceRoleKey || dbUrl || supabaseUrl}`)
    .digest();

  return { galleryPassword, dbUrl, supabaseUrl, serviceRoleKey, hmacKey };
}

function signGalleryToken(hmacKey: Buffer): string {
  const payload = { iat: Date.now(), exp: Date.now() + 2 * 60 * 60 * 1000 };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', hmacKey).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyGalleryToken(token: string, hmacKey: Buffer): boolean {
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return false;

  const expectedSig = crypto.createHmac('sha256', hmacKey).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return false;
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as {
      exp?: number;
    };
    return typeof parsed.exp === 'number' && parsed.exp > Date.now();
  } catch {
    return false;
  }
}

function buildPgClient(rawUrl: string): PgClient {
  const match = rawUrl.match(/^[a-z0-9+.-]+:\/\/([^:@/]+):([\s\S]*)@([^@/?#]+)(?:\/([^?#]*))?(?:[?#].*)?$/i);
  if (match) {
    const [, rawUser, rawPass, hostPort, rawDb] = match;
    let user = rawUser;
    let password = rawPass;
    let database = rawDb || 'postgres';
    try { user = decodeURIComponent(rawUser); } catch { /* keep raw */ }
    try { password = decodeURIComponent(rawPass); } catch { /* keep raw */ }
    try { database = decodeURIComponent(database) || 'postgres'; } catch { database = rawDb || 'postgres'; }
    let host = hostPort;
    let port = 5432;
    const lastColon = hostPort.lastIndexOf(':');
    if (lastColon > 0 && /^\d+$/.test(hostPort.slice(lastColon + 1))) {
      host = hostPort.slice(0, lastColon);
      port = Number(hostPort.slice(lastColon + 1));
    }
    return new PgClient({
      host,
      port: Number.isFinite(port) && port > 0 ? port : 5432,
      user,
      password,
      database,
      ssl: { rejectUnauthorized: false },
      connectionTimeoutMillis: 8000,
    });
  }
  return new PgClient({
    connectionString: rawUrl.replace(/([?&])sslmode=[^&]*&?/gi, '$1').replace(/[?&]$/, ''),
    ssl: { rejectUnauthorized: false },
    connectionTimeoutMillis: 8000,
  });
}

async function withPg<T>(dbUrl: string, fn: (client: PgClient) => Promise<T>): Promise<T> {
  const client = buildPgClient(dbUrl);
  await client.connect();
  try {
    return await fn(client);
  } finally {
    await client.end().catch(() => {});
  }
}

async function ensureGalleryTableAndSeed(client: PgClient): Promise<void> {
  const regRes = await client.query(`SELECT to_regclass('public.gallery_photos') AS tbl`);
  const existed = Boolean(regRes.rows[0]?.tbl);

  if (!existed) {
    await client.query(`
      CREATE TABLE IF NOT EXISTS public.gallery_photos (
        id text primary key,
        sort_order integer not null default 0,
        title text not null,
        category text not null check (category in ('Signature Makeup', 'Hairstyles', 'Haldi & Festive', 'Studio & Team')),
        caption text not null default '',
        image_url text not null,
        storage_path text default '',
        created_at timestamptz not null default now()
      );
      ALTER TABLE public.gallery_photos ENABLE ROW LEVEL SECURITY;
    `);
    await client
      .query(`GRANT SELECT ON public.gallery_photos TO anon, authenticated;`)
      .catch(() => {});
    await client
      .query(`GRANT INSERT, UPDATE, DELETE ON public.gallery_photos TO authenticated;`)
      .catch(() => {});
    await client
      .query(`
        DO $$
        BEGIN
          IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'gallery_photos' AND policyname = 'public_read_gallery_photos') THEN
            CREATE POLICY "public_read_gallery_photos" ON public.gallery_photos FOR SELECT USING (true);
          END IF;
        END $$;
      `)
      .catch(() => {});

    for (const item of DEFAULT_SEED_PHOTOS) {
      await client.query(
        `INSERT INTO public.gallery_photos (id, sort_order, title, category, caption, image_url)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (id) DO NOTHING`,
        [item.id, item.sort_order, item.title, item.category, item.caption, item.image_url]
      );
    }
  }
}

function mapGalleryRow(row: Record<string, unknown>) {
  const title = String(row.title ?? 'Studio Look');
  return {
    id: String(row.id),
    src: String(row.image_url ?? ''),
    alt: title,
    title,
    category: String(row.category ?? 'Signature Makeup') as ValidCategory,
    caption: String(row.caption ?? ''),
    sortOrder: Number(row.sort_order ?? 0),
    createdAt:
      row.created_at instanceof Date
        ? row.created_at.toISOString()
        : String(row.created_at ?? ''),
  };
}

function isValidHttpOrAssetUrl(url: string): boolean {
  const t = url.trim();
  if (t.startsWith('/assets/')) return true;
  try {
    const parsed = new URL(t);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function parseImageDataUrl(raw: string): { mime: string; ext: string; buffer: Buffer } | null {
  const match = raw.match(/^data:(image\/(?:jpeg|jpg|png|webp|gif));base64,([A-Za-z0-9+/=]+)$/i);
  if (!match) return null;
  const mime = match[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : match[1].toLowerCase();
  const ext =
    mime === 'image/png'
      ? 'png'
      : mime === 'image/webp'
        ? 'webp'
        : mime === 'image/gif'
          ? 'gif'
          : 'jpg';
  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length === 0 || buffer.length > 4 * 1024 * 1024) return null;
  return { mime, ext, buffer };
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  const cfg = getGalleryConfig();

  // PUBLIC READ (GET): lists all studio gallery photos in order
  if (req.method === 'GET') {
    try {
      if (cfg.dbUrl) {
        const items = await withPg(cfg.dbUrl, async (client) => {
          await ensureGalleryTableAndSeed(client);
          const q = await client.query(
            `SELECT id, sort_order, title, category, caption, image_url, created_at
             FROM public.gallery_photos
             ORDER BY sort_order ASC, created_at DESC
             LIMIT 500`
          );
          return q.rows.map((r) => mapGalleryRow(r as Record<string, unknown>));
        });
        return res.status(200).json({ ok: true, items });
      }

      if (cfg.serviceRoleKey) {
        const admin = createClient(cfg.supabaseUrl, cfg.serviceRoleKey, {
          auth: { persistSession: false, autoRefreshToken: false },
        });
        const { data, error } = await admin
          .from('gallery_photos')
          .select('id, sort_order, title, category, caption, image_url, created_at')
          .order('sort_order', { ascending: true })
          .order('created_at', { ascending: false })
          .limit(500);
        if (!error && data) {
          return res.status(200).json({
            ok: true,
            items: data.map((r) => mapGalleryRow(r as Record<string, unknown>)),
          });
        }
      }

      // Fallback when server env hasn't configured DATABASE_URL yet
      return res.status(200).json({
        ok: true,
        items: DEFAULT_SEED_PHOTOS.map((r) => mapGalleryRow(r as unknown as Record<string, unknown>)),
      });
    } catch (err) {
      return res.status(200).json({
        ok: true,
        items: DEFAULT_SEED_PHOTOS.map((r) => mapGalleryRow(r as unknown as Record<string, unknown>)),
        warning: err instanceof Error ? err.message : undefined,
      });
    }
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  const body = parseJsonBody(req);
  if (!body) {
    return res.status(400).json({ ok: false, error: 'Invalid JSON payload' });
  }

  const action = String(body.action || '').trim();

  // UNLOCK GALLERY MANAGER WITH OWNER'S CUSTOM GALLERY_PASSWORD
  if (action === 'unlock') {
    const submittedPassword = String(body.password || '');
    if (!submittedPassword) {
      return res.status(400).json({ ok: false, error: 'Please enter your Gallery Password.' });
    }
    if (!cfg.galleryPassword) {
      return res.status(500).json({
        ok: false,
        error:
          'Gallery password is not set yet. Add GALLERY_PASSWORD in Vercel → Settings → Environment Variables and redeploy.',
      });
    }
    const matches =
      timingSafeCompare(submittedPassword, cfg.galleryPassword) ||
      timingSafeCompare(submittedPassword.trim(), cfg.galleryPassword);
    if (!matches) {
      return res.status(401).json({
        ok: false,
        error:
          'Incorrect Gallery Password. Enter the exact GALLERY_PASSWORD saved in Vercel → Settings → Environment Variables.',
      });
    }
    const token = signGalleryToken(cfg.hmacKey);
    return res.status(200).json({ ok: true, token });
  }

  // All mutating gallery actions require valid Gallery Bearer token
  const authHeader = getHeader(req, 'authorization');
  const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!bearerToken || !cfg.galleryPassword || !verifyGalleryToken(bearerToken, cfg.hmacKey)) {
    return res.status(401).json({
      ok: false,
      unauthorized: true,
      error: 'Gallery lock expired. Re-enter your Gallery Password.',
    });
  }

  if (!cfg.dbUrl && !cfg.serviceRoleKey) {
    return res.status(500).json({
      ok: false,
      error:
        'DATABASE_URL is not configured on the server. Add DATABASE_URL in Vercel Environment Variables to save gallery photos.',
    });
  }

  // ADD PHOTO TO GALLERY
  if (action === 'add') {
    const title = String(body.title || '').trim().slice(0, 90) || 'Studio Look';
    const category = String(body.category || 'Signature Makeup').trim() as ValidCategory;
    const caption = String(body.caption || '').trim().slice(0, 240);
    const rawDataUrl = String(body.imageDataUrl || '').trim();
    const rawUrl = String(body.imageUrl || '').trim();

    if (!VALID_CATEGORIES.includes(category)) {
      return res.status(400).json({ ok: false, error: 'Invalid gallery category.' });
    }

    let finalImageUrl = '';
    let storagePath = '';
    const newId = `photo-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;

    if (rawDataUrl) {
      const parsedImg = parseImageDataUrl(rawDataUrl);
      if (!parsedImg) {
        return res.status(400).json({
          ok: false,
          error: 'Invalid or too-large image file (max 4MB JPG/PNG/WebP).',
        });
      }

      // If SUPABASE_SERVICE_ROLE_KEY is available, store file cleanly in Supabase Storage bucket
      if (cfg.serviceRoleKey) {
        try {
          const admin = createClient(cfg.supabaseUrl, cfg.serviceRoleKey, {
            auth: { persistSession: false, autoRefreshToken: false },
          });
          await admin.storage
            .createBucket(BUCKET_NAME, { public: true })
            .catch(() => {});
          const objectPath = `${newId}.${parsedImg.ext}`;
          const { error: upErr } = await admin.storage
            .from(BUCKET_NAME)
            .upload(objectPath, parsedImg.buffer, {
              contentType: parsedImg.mime,
              upsert: true,
            });
          if (!upErr) {
            const { data: pub } = admin.storage.from(BUCKET_NAME).getPublicUrl(objectPath);
            if (pub?.publicUrl) {
              finalImageUrl = pub.publicUrl;
              storagePath = objectPath;
            }
          }
        } catch {
          // Fallback cleanly to storing optimized image in Postgres column below
        }
      }

      if (!finalImageUrl) {
        finalImageUrl = rawDataUrl;
      }
    } else if (rawUrl) {
      if (!isValidHttpOrAssetUrl(rawUrl)) {
        return res.status(400).json({
          ok: false,
          error: 'Please enter a valid http/https image URL or upload a photo file.',
        });
      }
      finalImageUrl = rawUrl;
    } else {
      return res.status(400).json({
        ok: false,
        error: 'Please choose a photo file or enter an image URL.',
      });
    }

    try {
      let createdRow: Record<string, unknown> | null = null;
      if (cfg.dbUrl) {
        createdRow = await withPg(cfg.dbUrl, async (client) => {
          await ensureGalleryTableAndSeed(client);
          const ins = await client.query(
            `INSERT INTO public.gallery_photos (id, sort_order, title, category, caption, image_url, storage_path)
             VALUES ($1, 1, $2, $3, $4, $5, $6)
             RETURNING id, sort_order, title, category, caption, image_url, created_at`,
            [newId, title, category, caption, finalImageUrl, storagePath]
          );
          return ins.rows[0] as Record<string, unknown>;
        });
      } else {
        const admin = createClient(cfg.supabaseUrl, cfg.serviceRoleKey, {
          auth: { persistSession: false, autoRefreshToken: false },
        });
        const { data, error } = await admin
          .from('gallery_photos')
          .insert({
            id: newId,
            sort_order: 1,
            title,
            category,
            caption,
            image_url: finalImageUrl,
            storage_path: storagePath,
          })
          .select('id, sort_order, title, category, caption, image_url, created_at')
          .single();
        if (error || !data) {
          throw new Error(error?.message || 'Unable to save photo');
        }
        createdRow = data as Record<string, unknown>;
      }

      return res.status(200).json({
        ok: true,
        item: mapGalleryRow(createdRow),
      });
    } catch (err) {
      return res.status(500).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Unable to save photo.',
      });
    }
  }

  // REMOVE PHOTO FROM GALLERY
  if (action === 'delete') {
    const id = String(body.id || '').trim();
    if (!id || id.length > 140) {
      return res.status(400).json({ ok: false, error: 'Invalid photo ID.' });
    }

    try {
      let deletedStoragePath = '';
      if (cfg.dbUrl) {
        await withPg(cfg.dbUrl, async (client) => {
          await ensureGalleryTableAndSeed(client);
          const del = await client.query(
            `DELETE FROM public.gallery_photos WHERE id = $1 RETURNING storage_path`,
            [id]
          );
          deletedStoragePath = String(del.rows[0]?.storage_path || '');
        });
      } else {
        const admin = createClient(cfg.supabaseUrl, cfg.serviceRoleKey, {
          auth: { persistSession: false, autoRefreshToken: false },
        });
        const { data: existing } = await admin
          .from('gallery_photos')
          .select('storage_path')
          .eq('id', id)
          .maybeSingle();
        deletedStoragePath = String(
          (existing as { storage_path?: string } | null)?.storage_path || ''
        );
        const { error } = await admin.from('gallery_photos').delete().eq('id', id);
        if (error) throw new Error(error.message);
      }

      if (deletedStoragePath && cfg.serviceRoleKey) {
        const admin = createClient(cfg.supabaseUrl, cfg.serviceRoleKey, {
          auth: { persistSession: false, autoRefreshToken: false },
        });
        await admin.storage.from(BUCKET_NAME).remove([deletedStoragePath]).catch(() => {});
      }

      return res.status(200).json({ ok: true });
    } catch (err) {
      return res.status(500).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Unable to delete photo.',
      });
    }
  }

  return res.status(400).json({ ok: false, error: 'Unknown gallery action.' });
}
