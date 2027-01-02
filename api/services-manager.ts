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
const VALID_CATEGORIES = [
  "Men's Grooming",
  'Makeup',
  'Facials & Skin Care (Women)',
  'Nails (Women)',
  'Manicure & Pedicure',
  'Hair Services',
  'Bleach / D-Tan / Body',
  'Waxing',
] as const;
type ValidCategory = (typeof VALID_CATEGORIES)[number];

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

function timingSafeCompare(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function getServicesConfig() {
  // Uses the EXACT same GALLERY_PASSWORD configured in Vercel Environment Variables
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

function signToken(hmacKey: Buffer): string {
  const payload = { iat: Date.now(), exp: Date.now() + 2 * 60 * 60 * 1000 };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', hmacKey).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyToken(token: string, hmacKey: Buffer): boolean {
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
  const match = rawUrl.match(
    /^[a-z0-9+.-]+:\/\/([^:@/]+):([\s\S]*)@([^@/?#]+)(?:\/([^?#]*))?(?:[?#].*)?$/i
  );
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

async function ensureServicesMetaTable(client: PgClient): Promise<void> {
  await client.query(`
    CREATE TABLE IF NOT EXISTS public.studio_services_meta (
      id text primary key,
      is_custom boolean not null default false,
      is_hidden boolean not null default false,
      name text not null default '',
      category text not null default 'Makeup',
      description text not null default '',
      base_price integer not null default 0 check (base_price >= 0 and base_price <= 500000),
      discount_percent integer not null default 0 check (discount_percent >= 0 and discount_percent <= 90),
      discount_label text not null default '',
      sort_order integer not null default 500,
      updated_at timestamptz not null default now()
    );
    ALTER TABLE public.studio_services_meta
      ADD COLUMN IF NOT EXISTS is_hidden boolean not null default false;
    ALTER TABLE public.studio_services_meta ENABLE ROW LEVEL SECURITY;
  `);
  await client
    .query(`GRANT SELECT ON public.studio_services_meta TO anon, authenticated;`)
    .catch(() => {});
  await client
    .query(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_policies
          WHERE schemaname = 'public'
            AND tablename = 'studio_services_meta'
            AND policyname = 'public_read_studio_services_meta'
        ) THEN
          CREATE POLICY "public_read_studio_services_meta"
            ON public.studio_services_meta
            FOR SELECT USING (true);
        END IF;
      END $$;
    `)
    .catch(() => {});
}

function mapServiceMetaRow(row: Record<string, unknown>) {
  return {
    id: String(row.id || ''),
    isCustom: Boolean(row.is_custom),
    isHidden: Boolean(row.is_hidden),
    name: String(row.name || ''),
    category: String(row.category || 'Makeup') as ValidCategory,
    description: String(row.description || ''),
    basePrice: Math.max(0, Math.round(Number(row.base_price || 0))),
    discountPercent: Math.min(90, Math.max(0, Math.round(Number(row.discount_percent || 0)))),
    discountLabel: String(row.discount_label || ''),
    sortOrder: Number(row.sort_order ?? 500),
  };
}

function isSafeServiceId(id: string): boolean {
  return /^[a-z0-9][a-z0-9_-]{1,90}$/i.test(id);
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  const cfg = getServicesConfig();

  // PUBLIC READ (GET): returns custom services and active discounts/overrides
  if (req.method === 'GET') {
    try {
      if (cfg.dbUrl) {
        const rows = await withPg(cfg.dbUrl, async (client) => {
          await ensureServicesMetaTable(client);
          const q = await client.query(
            `SELECT id, is_custom, is_hidden, name, category, description, base_price, discount_percent, discount_label, sort_order
             FROM public.studio_services_meta
             ORDER BY is_custom ASC, sort_order ASC, updated_at DESC
             LIMIT 500`
          );
          return q.rows.map((r) => mapServiceMetaRow(r as Record<string, unknown>));
        });
        return res.status(200).json({ ok: true, entries: rows });
      }

      if (cfg.serviceRoleKey) {
        const admin = createClient(cfg.supabaseUrl, cfg.serviceRoleKey, {
          auth: { persistSession: false, autoRefreshToken: false },
        });
        let { data, error } = await admin
          .from('studio_services_meta')
          .select('id, is_custom, is_hidden, name, category, description, base_price, discount_percent, discount_label, sort_order')
          .order('is_custom', { ascending: true })
          .order('sort_order', { ascending: true })
          .limit(500);
        if (error && /is_hidden/i.test(error.message)) {
          const fallback = await admin
            .from('studio_services_meta')
            .select('id, is_custom, name, category, description, base_price, discount_percent, discount_label, sort_order')
            .order('is_custom', { ascending: true })
            .order('sort_order', { ascending: true })
            .limit(500);
          data = fallback.data as typeof data;
          error = fallback.error;
        }
        if (!error && data) {
          return res.status(200).json({
            ok: true,
            entries: data.map((r) => mapServiceMetaRow(r as Record<string, unknown>)),
          });
        }
      }

      return res.status(200).json({ ok: true, entries: [] });
    } catch {
      return res.status(200).json({ ok: true, entries: [] });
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

  // UNLOCK using the exact same GALLERY_PASSWORD
  if (action === 'unlock') {
    const submittedPassword = String(body.password || '');
    if (!submittedPassword) {
      return res.status(400).json({ ok: false, error: 'Please enter your Gallery Password.' });
    }
    if (!cfg.galleryPassword) {
      return res.status(500).json({
        ok: false,
        error:
          'Gallery password is not configured yet. Add GALLERY_PASSWORD in Vercel → Settings → Environment Variables and redeploy.',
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
    return res.status(200).json({ ok: true, token: signToken(cfg.hmacKey) });
  }

  // Require valid Bearer token on all mutating actions
  const authHeader = getHeader(req, 'authorization');
  const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!bearerToken || !cfg.galleryPassword || !verifyToken(bearerToken, cfg.hmacKey)) {
    return res.status(401).json({
      ok: false,
      unauthorized: true,
      error: 'Session locked. Please enter your Gallery Password again.',
    });
  }

  if (!cfg.dbUrl && !cfg.serviceRoleKey) {
    return res.status(500).json({
      ok: false,
      error:
        'DATABASE_URL is not configured on the server. Add DATABASE_URL in Vercel Environment Variables to save services.',
    });
  }

  // ADD EXTRA CUSTOM SERVICE
  if (action === 'add_custom') {
    const name = String(body.name || '').trim().slice(0, 100);
    const category = String(body.category || '').trim() as ValidCategory;
    const description = String(body.description || '').trim().slice(0, 260);
    const basePrice = Math.round(Number(body.price || 0));
    const discountPercent = Math.round(Number(body.discountPercent || 0));
    const discountLabel = String(body.discountLabel || '').trim().slice(0, 40);

    if (name.length < 2) {
      return res.status(400).json({ ok: false, error: 'Please enter a valid service name.' });
    }
    if (!VALID_CATEGORIES.includes(category)) {
      return res.status(400).json({ ok: false, error: 'Please select a valid category.' });
    }
    if (!Number.isFinite(basePrice) || basePrice <= 0 || basePrice > 500000) {
      return res
        .status(400)
        .json({ ok: false, error: 'Please enter a valid price between ₹1 and ₹5,00,000.' });
    }
    if (!Number.isFinite(discountPercent) || discountPercent < 0 || discountPercent > 90) {
      return res
        .status(400)
        .json({ ok: false, error: 'Discount percentage must be between 0 and 90%.' });
    }

    const newId = `custom-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
    const safeDesc = description || `Signature ${category.toLowerCase()} service at Panchi Beauty Studio.`;

    try {
      let row: Record<string, unknown>;
      if (cfg.dbUrl) {
        row = await withPg(cfg.dbUrl, async (client) => {
          await ensureServicesMetaTable(client);
          const ins = await client.query(
            `INSERT INTO public.studio_services_meta
               (id, is_custom, is_hidden, name, category, description, base_price, discount_percent, discount_label, sort_order, updated_at)
             VALUES ($1, true, false, $2, $3, $4, $5, $6, $7, 900, now())
             RETURNING id, is_custom, is_hidden, name, category, description, base_price, discount_percent, discount_label, sort_order`,
            [newId, name, category, safeDesc, basePrice, discountPercent, discountLabel]
          );
          return ins.rows[0] as Record<string, unknown>;
        });
      } else {
        const admin = createClient(cfg.supabaseUrl, cfg.serviceRoleKey, {
          auth: { persistSession: false, autoRefreshToken: false },
        });
        const { data, error } = await admin
          .from('studio_services_meta')
          .insert({
            id: newId,
            is_custom: true,
            name,
            category,
            description: safeDesc,
            base_price: basePrice,
            discount_percent: discountPercent,
            discount_label: discountLabel,
            sort_order: 900,
          })
          .select('id, is_custom, name, category, description, base_price, discount_percent, discount_label, sort_order')
          .single();
        if (error || !data) throw new Error(error?.message || 'Unable to add service.');
        row = data as Record<string, unknown>;
      }
      return res.status(200).json({ ok: true, entry: mapServiceMetaRow(row) });
    } catch (err) {
      return res.status(500).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Unable to save new service.',
      });
    }
  }

  // UPDATE PRICE, DISCOUNT & OFFER LABEL ON ANY EXISTING OR CUSTOM SERVICE
  if (action === 'update_discount') {
    const id = String(body.id || '').trim();
    const isCustom = Boolean(body.isCustom);
    const resetBasePrice = Boolean(body.resetBasePrice);
    const discountPercent = Math.round(Number(body.discountPercent || 0));
    const discountLabel = String(body.discountLabel || '').trim().slice(0, 40);
    const rawPrice = resetBasePrice
      ? 0
      : body.basePrice !== undefined && body.basePrice !== null && String(body.basePrice).trim() !== ''
        ? Math.round(Number(body.basePrice))
        : null;

    if (!isSafeServiceId(id)) {
      return res.status(400).json({ ok: false, error: 'Invalid service ID.' });
    }
    if (!Number.isFinite(discountPercent) || discountPercent < 0 || discountPercent > 90) {
      return res
        .status(400)
        .json({ ok: false, error: 'Discount percentage must be between 0 and 90%.' });
    }
    if (
      rawPrice !== null &&
      (!Number.isFinite(rawPrice) ||
        (isCustom ? rawPrice <= 0 : rawPrice < 0) ||
        rawPrice > 500000)
    ) {
      return res.status(400).json({
        ok: false,
        error: isCustom
          ? 'Please enter a valid price between ₹1 and ₹5,00,000.'
          : 'Please enter a valid price between ₹0 and ₹5,00,000.',
      });
    }

    const emptyRow = {
      id,
      is_custom: false,
      is_hidden: false,
      name: '',
      category: 'Makeup',
      description: '',
      base_price: 0,
      discount_percent: 0,
      discount_label: '',
      sort_order: 500,
    };

    try {
      let row: Record<string, unknown>;
      if (cfg.dbUrl) {
        row = await withPg(cfg.dbUrl, async (client) => {
          await ensureServicesMetaTable(client);
          if (isCustom) {
            const upd = await client.query(
              `UPDATE public.studio_services_meta
               SET discount_percent = $2,
                   discount_label = $3,
                   base_price = COALESCE($4, base_price),
                   updated_at = now()
               WHERE id = $1 AND is_custom = true
               RETURNING id, is_custom, is_hidden, name, category, description, base_price, discount_percent, discount_label, sort_order`,
              [id, discountPercent, discountLabel, rawPrice]
            );
            if (!upd.rows[0]) throw new Error('Custom service not found.');
            return upd.rows[0] as Record<string, unknown>;
          }

          // Upsert built-in service override while preserving existing base_price (unless explicitly set/reset) and is_hidden
          const up = await client.query(
            `INSERT INTO public.studio_services_meta
               (id, is_custom, is_hidden, name, category, description, base_price, discount_percent, discount_label, sort_order, updated_at)
             VALUES ($1, false, false, '', 'Makeup', '', COALESCE($4, 0), $2, $3, 500, now())
             ON CONFLICT (id) DO UPDATE SET
               discount_percent = EXCLUDED.discount_percent,
               discount_label = EXCLUDED.discount_label,
               base_price = CASE WHEN $4 IS NOT NULL THEN EXCLUDED.base_price ELSE public.studio_services_meta.base_price END,
               updated_at = now()
             RETURNING id, is_custom, is_hidden, name, category, description, base_price, discount_percent, discount_label, sort_order`,
            [id, discountPercent, discountLabel, rawPrice]
          );
          const saved = up.rows[0] as Record<string, unknown>;
          // Keep table clean if built-in override is completely back to default
          if (
            !saved.is_hidden &&
            Number(saved.base_price || 0) === 0 &&
            Number(saved.discount_percent || 0) === 0 &&
            !String(saved.discount_label || '').trim()
          ) {
            await client.query(
              `DELETE FROM public.studio_services_meta WHERE id = $1 AND is_custom = false`,
              [id]
            );
            return emptyRow;
          }
          return saved;
        });
      } else {
        const admin = createClient(cfg.supabaseUrl, cfg.serviceRoleKey, {
          auth: { persistSession: false, autoRefreshToken: false },
        });
        if (isCustom) {
          const payload: Record<string, unknown> = {
            discount_percent: discountPercent,
            discount_label: discountLabel,
            updated_at: new Date().toISOString(),
          };
          if (rawPrice !== null) payload.base_price = rawPrice;
          const { data, error } = await admin
            .from('studio_services_meta')
            .update(payload)
            .eq('id', id)
            .eq('is_custom', true)
            .select('id, is_custom, is_hidden, name, category, description, base_price, discount_percent, discount_label, sort_order')
            .single();
          if (error || !data) throw new Error(error?.message || 'Custom service not found.');
          row = data as Record<string, unknown>;
        } else {
          const existingResp = await admin
            .from('studio_services_meta')
            .select('base_price, is_hidden')
            .eq('id', id)
            .maybeSingle();
          const nextBasePrice =
            rawPrice !== null ? rawPrice : Number(existingResp.data?.base_price || 0);
          const existingHidden = Boolean(existingResp.data?.is_hidden);

          if (!existingHidden && nextBasePrice === 0 && discountPercent === 0 && !discountLabel) {
            await admin.from('studio_services_meta').delete().eq('id', id).eq('is_custom', false);
            row = emptyRow;
          } else {
            const { data, error } = await admin
              .from('studio_services_meta')
              .upsert(
                {
                  id,
                  is_custom: false,
                  is_hidden: existingHidden,
                  base_price: nextBasePrice,
                  discount_percent: discountPercent,
                  discount_label: discountLabel,
                  updated_at: new Date().toISOString(),
                },
                { onConflict: 'id' }
              )
              .select('id, is_custom, is_hidden, name, category, description, base_price, discount_percent, discount_label, sort_order')
              .single();
            if (error || !data) throw new Error(error?.message || 'Unable to update service.');
            row = data as Record<string, unknown>;
          }
        }
      }
      return res.status(200).json({ ok: true, entry: mapServiceMetaRow(row) });
    } catch (err) {
      return res.status(500).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Unable to save service changes.',
      });
    }
  }

  // DELETE ANY SERVICE (hard-deletes custom services, soft-hides built-in services so they can be restored)
  if (action === 'delete_service' || action === 'delete_custom') {
    const id = String(body.id || '').trim();
    const isCustomHint = action === 'delete_custom' || Boolean(body.isCustom);
    if (!isSafeServiceId(id)) {
      return res.status(400).json({ ok: false, error: 'Invalid service ID.' });
    }
    try {
      let mode: 'deleted' | 'hidden' = isCustomHint ? 'deleted' : 'hidden';
      if (cfg.dbUrl) {
        await withPg(cfg.dbUrl, async (client) => {
          await ensureServicesMetaTable(client);
          const delCustom = await client.query(
            `DELETE FROM public.studio_services_meta WHERE id = $1 AND is_custom = true RETURNING id`,
            [id]
          );
          if (delCustom.rows.length > 0 || action === 'delete_custom') {
            mode = 'deleted';
            return;
          }
          await client.query(
            `INSERT INTO public.studio_services_meta
               (id, is_custom, is_hidden, name, category, description, base_price, discount_percent, discount_label, sort_order, updated_at)
             VALUES ($1, false, true, '', 'Makeup', '', 0, 0, '', 500, now())
             ON CONFLICT (id) DO UPDATE SET
               is_hidden = true,
               updated_at = now()`,
            [id]
          );
          mode = 'hidden';
        });
      } else {
        const admin = createClient(cfg.supabaseUrl, cfg.serviceRoleKey, {
          auth: { persistSession: false, autoRefreshToken: false },
        });
        const delResp = await admin
          .from('studio_services_meta')
          .delete()
          .eq('id', id)
          .eq('is_custom', true)
          .select('id');
        if (delResp.error) throw new Error(delResp.error.message);
        if ((delResp.data && delResp.data.length > 0) || action === 'delete_custom') {
          mode = 'deleted';
        } else {
          const { error } = await admin
            .from('studio_services_meta')
            .upsert(
              {
                id,
                is_custom: false,
                is_hidden: true,
                updated_at: new Date().toISOString(),
              },
              { onConflict: 'id' }
            );
          if (error) throw new Error(error.message);
          mode = 'hidden';
        }
      }
      return res.status(200).json({ ok: true, mode });
    } catch (err) {
      return res.status(500).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Unable to delete service.',
      });
    }
  }

  // RESTORE A PREVIOUSLY DELETED/HIDDEN BUILT-IN SERVICE
  if (action === 'restore_service') {
    const id = String(body.id || '').trim();
    if (!isSafeServiceId(id)) {
      return res.status(400).json({ ok: false, error: 'Invalid service ID.' });
    }
    try {
      if (cfg.dbUrl) {
        await withPg(cfg.dbUrl, async (client) => {
          await ensureServicesMetaTable(client);
          const upd = await client.query(
            `UPDATE public.studio_services_meta
             SET is_hidden = false, updated_at = now()
             WHERE id = $1 AND is_custom = false
             RETURNING base_price, discount_percent, discount_label`,
            [id]
          );
          const saved = upd.rows[0] as Record<string, unknown> | undefined;
          if (
            saved &&
            Number(saved.base_price || 0) === 0 &&
            Number(saved.discount_percent || 0) === 0 &&
            !String(saved.discount_label || '').trim()
          ) {
            await client.query(
              `DELETE FROM public.studio_services_meta WHERE id = $1 AND is_custom = false`,
              [id]
            );
          }
        });
      } else {
        const admin = createClient(cfg.supabaseUrl, cfg.serviceRoleKey, {
          auth: { persistSession: false, autoRefreshToken: false },
        });
        const { data, error } = await admin
          .from('studio_services_meta')
          .update({ is_hidden: false, updated_at: new Date().toISOString() })
          .eq('id', id)
          .eq('is_custom', false)
          .select('base_price, discount_percent, discount_label')
          .maybeSingle();
        if (error) throw new Error(error.message);
        if (
          data &&
          Number(data.base_price || 0) === 0 &&
          Number(data.discount_percent || 0) === 0 &&
          !String(data.discount_label || '').trim()
        ) {
          await admin.from('studio_services_meta').delete().eq('id', id).eq('is_custom', false);
        }
      }
      return res.status(200).json({ ok: true });
    } catch (err) {
      return res.status(500).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Unable to restore service.',
      });
    }
  }

  return res.status(400).json({ ok: false, error: 'Unknown services manager action.' });
}
