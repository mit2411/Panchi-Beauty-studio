import crypto from 'crypto';
import { Client as PgClient } from 'pg';
import { createClient } from '@supabase/supabase-js';
import { dispatchBookingEmail, STUDIO_EMAIL } from './_email.js';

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
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const VALID_STATUSES = ['pending', 'confirmed', 'completed', 'cancelled'] as const;
type ValidStatus = (typeof VALID_STATUSES)[number];
const VALID_TABLES = ['bookings', 'outstation_bookings'] as const;
type ValidTable = (typeof VALID_TABLES)[number];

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

interface ParsedPgConfig {
  host: string;
  port: number;
  user: string;
  rawPassword: string;
  decodedPassword: string;
  database: string;
}

function parsePostgresUrl(rawUrl: string): ParsedPgConfig | null {
  const cleaned = stripEnvQuotes(rawUrl);
  if (!cleaned) return null;

  // Match scheme://user:password@host[:port][/database][?query] splitting on the LAST '@'
  // so unencoded '@', '#', '?', or '!' characters inside passwords still parse cleanly.
  const match = cleaned.match(/^[a-z0-9+.-]+:\/\/([^:@/]+):([\s\S]*)@([^@/?#]+)(?:\/([^?#]*))?(?:[?#].*)?$/i);
  if (match) {
    const [, rawUser, rawPass, hostPort, rawDb] = match;
    let user = rawUser;
    let decodedPassword = rawPass;
    let database = rawDb || 'postgres';
    try {
      user = decodeURIComponent(rawUser);
    } catch {
      // keep raw
    }
    try {
      decodedPassword = decodeURIComponent(rawPass);
    } catch {
      // keep raw
    }
    try {
      database = decodeURIComponent(database) || 'postgres';
    } catch {
      database = rawDb || 'postgres';
    }

    let host = hostPort;
    let port = 5432;
    const ipv6Match = hostPort.match(/^\[([^\]]+)\](?::(\d+))?$/);
    if (ipv6Match) {
      host = ipv6Match[1];
      if (ipv6Match[2]) port = Number(ipv6Match[2]);
    } else {
      const lastColon = hostPort.lastIndexOf(':');
      if (lastColon > 0) {
        const portPart = hostPort.slice(lastColon + 1);
        if (/^\d+$/.test(portPart)) {
          host = hostPort.slice(0, lastColon);
          port = Number(portPart);
        }
      }
    }

    return {
      host,
      port: Number.isFinite(port) && port > 0 ? port : 5432,
      user,
      rawPassword: rawPass,
      decodedPassword,
      database,
    };
  }

  try {
    const parsed = new URL(cleaned);
    const rawPass = parsed.password || '';
    let decodedPassword = rawPass;
    try {
      decodedPassword = decodeURIComponent(rawPass);
    } catch {
      // keep raw
    }
    return {
      host: parsed.hostname,
      port: parsed.port ? Number(parsed.port) : 5432,
      user: decodeURIComponent(parsed.username || 'postgres'),
      rawPassword: rawPass,
      decodedPassword,
      database: parsed.pathname.replace(/^\/+/, '') || 'postgres',
    };
  } catch {
    return null;
  }
}

function getSupabaseProjectRef(supabaseUrl: string): string {
  try {
    const parsed = new URL(supabaseUrl);
    return parsed.hostname.split('.')[0] || '';
  } catch {
    return '';
  }
}

function timingSafeCompare(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function getServerVaultConfig() {
  const dbUrl = stripEnvQuotes(
    process.env.DATABASE_URL ||
      process.env.POSTGRES_URL ||
      process.env.POSTGRES_URL_NON_POOLING ||
      process.env.POSTGRES_PRISMA_URL ||
      process.env.SUPABASE_DB_URL
  );

  const explicitDbPass = stripEnvQuotes(
    process.env.SUPABASE_DB_PASSWORD || process.env.DATABASE_PASSWORD
  );

  const parsedPg = parsePostgresUrl(dbUrl);
  const passwordCandidates = Array.from(
    new Set(
      [explicitDbPass, parsedPg?.decodedPassword || '', parsedPg?.rawPassword || ''].filter(
        (v) => v.length > 0
      )
    )
  );
  const expectedPassword = passwordCandidates[0] || '';
  const hasPlaceholderPassword = passwordCandidates.some(
    (p) => /^\[?YOUR[-_ ]?PASSWORD\]?$/i.test(p)
  );

  const supabaseUrl = stripEnvQuotes(
    process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || DEFAULT_SUPABASE_URL
  ).replace(/\/+$/, '');

  const serviceRoleKey = stripEnvQuotes(process.env.SUPABASE_SERVICE_ROLE_KEY);
  const projectRef = getSupabaseProjectRef(supabaseUrl);

  const signingSecretSource =
    expectedPassword || serviceRoleKey || dbUrl || supabaseUrl;
  const hmacKey = crypto
    .createHash('sha256')
    .update(`panchi-db-vault::${signingSecretSource}`)
    .digest();

  return {
    dbUrl,
    parsedPg,
    explicitDbPass,
    passwordCandidates,
    expectedPassword,
    hasPlaceholderPassword,
    supabaseUrl,
    serviceRoleKey,
    projectRef,
    hmacKey,
  };
}

function formatPgConnectionError(err: unknown, host?: string): string {
  const pgErr = err as { code?: string; message?: string } | null;
  const code = String(pgErr?.code || '');
  const msg = String(pgErr?.message || '');
  const isDirectSupabaseHost = Boolean(host && /^db\.[^.]+\.supabase\.co$/i.test(host));

  if (code === '28P01' || /password authentication failed/i.test(msg)) {
    return 'Database password did not match Supabase PostgreSQL. Verify DATABASE_URL (or reset DB password in Supabase → Project Settings → Database) and update it in Vercel Environment Variables, then redeploy.';
  }

  if (
    /ENOTFOUND|ENETUNREACH|EAI_AGAIN|ECONNREFUSED|ETIMEDOUT|timeout/i.test(code) ||
    /ENOTFOUND|ENETUNREACH|EAI_AGAIN|ECONNREFUSED|ETIMEDOUT|timeout expired/i.test(msg)
  ) {
    if (isDirectSupabaseHost) {
      return 'Could not reach Supabase direct host (db.*.supabase.co is IPv6-only on Vercel). In Supabase → Connect, copy the Session pooler or Transaction pooler URL (pooler.supabase.com) into Vercel DATABASE_URL and redeploy.';
    }
    return `Could not reach PostgreSQL host (${code || 'network error'}). Double-check your Supabase Session/Transaction pooler DATABASE_URL in Vercel and redeploy.`;
  }

  if (/SELF_SIGNED_CERT_IN_CHAIN|UNABLE_TO_VERIFY_LEAF_SIGNATURE|certificate/i.test(msg)) {
    return 'SSL handshake error while connecting to Supabase PostgreSQL. Please verify your pooler DATABASE_URL.';
  }

  return msg || 'Unable to connect to Supabase PostgreSQL database.';
}

function signVaultToken(hmacKey: Buffer): string {
  const payload = {
    iat: Date.now(),
    exp: Date.now() + 2 * 60 * 60 * 1000, // 2 hours
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', hmacKey).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyVaultToken(token: string, hmacKey: Buffer): boolean {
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

async function withPgClient<T>(
  parsedPg: ParsedPgConfig | null,
  rawUrl: string,
  overridePassword: string | undefined,
  fn: (client: PgClient) => Promise<T>
): Promise<T> {
  const client = parsedPg
    ? new PgClient({
        host: parsedPg.host,
        port: parsedPg.port,
        user: parsedPg.user,
        password: overridePassword || parsedPg.decodedPassword || parsedPg.rawPassword,
        database: parsedPg.database,
        ssl: { rejectUnauthorized: false },
        connectionTimeoutMillis: 8000,
      })
    : new PgClient({
        connectionString: rawUrl.replace(/([?&])sslmode=[^&]*&?/gi, '$1').replace(/[?&]$/, ''),
        ssl: { rejectUnauthorized: false },
        connectionTimeoutMillis: 8000,
      });
  await client.connect();
  try {
    return await fn(client);
  } finally {
    await client.end().catch(() => {});
  }
}

function normalizeDateStr(val: unknown): string {
  if (!val) return '';
  if (val instanceof Date) return val.toISOString().slice(0, 10);
  const s = String(val);
  return s.length >= 10 ? s.slice(0, 10) : s;
}

function normalizeIsoStr(val: unknown): string | null {
  if (!val) return null;
  if (val instanceof Date) return val.toISOString();
  return String(val);
}

function mapStudioPgRow(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    sourceTable: 'bookings' as const,
    customerEmail: String(row.customer_email ?? ''),
    fullName: String(row.full_name ?? ''),
    phone: String(row.phone ?? ''),
    serviceName: String(row.service_name ?? ''),
    servicePrice: Number(row.service_price ?? 0),
    bookingDate: normalizeDateStr(row.booking_date),
    timeSlot: String(row.time_slot ?? ''),
    notes: String(row.notes ?? ''),
    status: String(row.status ?? 'pending') as ValidStatus,
    confirmedAt: normalizeIsoStr(row.confirmed_at),
    completedAt: normalizeIsoStr(row.completed_at),
    createdAt: normalizeIsoStr(row.created_at) ?? new Date().toISOString(),
  };
}

function mapOutstationPgRow(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    sourceTable: 'outstation_bookings' as const,
    customerEmail: String(row.customer_email ?? ''),
    fullName: String(row.full_name ?? ''),
    phone: String(row.phone ?? ''),
    serviceName: String(row.service_name ?? ''),
    servicePrice: Number(row.service_price ?? 0),
    bookingDate: normalizeDateStr(row.booking_date),
    timeSlot: String(row.time_slot ?? ''),
    notes: String(row.notes ?? ''),
    status: String(row.status ?? 'pending') as ValidStatus,
    confirmedAt: normalizeIsoStr(row.confirmed_at),
    completedAt: normalizeIsoStr(row.completed_at),
    createdAt: normalizeIsoStr(row.created_at) ?? new Date().toISOString(),
    outstationMeta: {
      basePrice: Number(row.base_price ?? 0),
      looksCount: Number(row.looks_count ?? 1),
      travelAllowance: Number(row.travel_allowance ?? 0),
      destinationCity: String(row.destination_city ?? ''),
      approxKm: String(row.approx_km ?? ''),
      distanceBand: String(row.distance_band ?? ''),
      venueAddress: String(row.venue_address ?? ''),
      ceremonies: Array.isArray(row.ceremonies) ? (row.ceremonies as string[]) : [],
      travelArrangement: String(row.travel_arrangement ?? ''),
    },
  };
}

async function fetchAllViaPg(client: PgClient) {
  const [studioRes, servicesRes, reviewsRes] = await Promise.all([
    client.query('SELECT * FROM public.bookings ORDER BY created_at DESC LIMIT 500'),
    client
      .query(
        'SELECT id, sort_order, category, name, price, description FROM public.services ORDER BY sort_order ASC LIMIT 200'
      )
      .catch(() => ({ rows: [] })),
    client
      .query(
        'SELECT id, reviewer_name, rating, service_name, comment, created_at FROM public.reviews ORDER BY created_at DESC LIMIT 300'
      )
      .catch(() => ({ rows: [] })),
  ]);

  let outstationRows: Array<ReturnType<typeof mapOutstationPgRow>> = [];
  try {
    const outRes = await client.query(
      'SELECT * FROM public.outstation_bookings ORDER BY created_at DESC LIMIT 500'
    );
    outstationRows = outRes.rows.map((r) => mapOutstationPgRow(r));
  } catch {
    outstationRows = [];
  }

  // Merge public.profiles + auth.users so newly verified/registered users ALWAYS show up even if profiles trigger/row is missing
  const profileMap = new Map<
    string,
    {
      id: string;
      email: string;
      fullName: string;
      role: string;
      createdAt: string;
      emailVerified?: boolean;
      lastSignInAt?: string | null;
    }
  >();

  try {
    const profilesRes = await client.query(
      'SELECT * FROM public.profiles ORDER BY created_at DESC LIMIT 1000'
    );
    for (const row of profilesRes.rows as Array<Record<string, unknown>>) {
      const id = String(row.id ?? '');
      if (!id) continue;
      profileMap.set(id, {
        id,
        email: String(row.email ?? ''),
        fullName: String(row.full_name ?? ''),
        role: String(row.role ?? 'customer'),
        createdAt: normalizeIsoStr(row.created_at) ?? '',
      });
    }
  } catch {
    // profiles table may be missing or have different columns — auth.users below still populates Users tab
  }

  try {
    const delCheck = await client.query<{ column_name: string }>(`
      SELECT column_name
      FROM information_schema.columns
      WHERE table_schema = 'auth' AND table_name = 'users' AND column_name = 'deleted_at';
    `);
    const deletedClause = delCheck.rows.length > 0 ? 'WHERE deleted_at IS NULL' : '';
    const authUsersRes = await client.query(
      `
        SELECT
          id,
          email,
          raw_user_meta_data->>'full_name' AS meta_name,
          email_confirmed_at,
          last_sign_in_at,
          created_at
        FROM auth.users
        ${deletedClause}
        ORDER BY created_at DESC
        LIMIT 1000;
      `
    );
    for (const row of authUsersRes.rows as Array<Record<string, unknown>>) {
      const id = String(row.id ?? '');
      if (!id) continue;
      const existing = profileMap.get(id);
      const authEmail = String(row.email ?? '');
      const authName = String(row.meta_name ?? '').trim();
      const authCreated = normalizeIsoStr(row.created_at) ?? '';
      const confirmed = Boolean(row.email_confirmed_at);
      const lastSignIn = normalizeIsoStr(row.last_sign_in_at);

      if (existing) {
        profileMap.set(id, {
          ...existing,
          email: existing.email || authEmail,
          fullName: existing.fullName || authName,
          createdAt: existing.createdAt || authCreated,
          emailVerified: confirmed,
          lastSignInAt: lastSignIn,
        });
      } else {
        const isOwnerEmail =
          authEmail.toLowerCase() === STUDIO_EMAIL.toLowerCase();
        profileMap.set(id, {
          id,
          email: authEmail,
          fullName: authName,
          role: isOwnerEmail ? 'admin' : 'customer',
          createdAt: authCreated,
          emailVerified: confirmed,
          lastSignInAt: lastSignIn,
        });
      }
    }
  } catch {
    // if auth schema access is restricted, keep public.profiles rows
  }

  const profiles = Array.from(profileMap.values()).sort(
    (a, b) =>
      new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
  );

  const studioRows = studioRes.rows.map((r) => mapStudioPgRow(r));
  const bookings = [...studioRows, ...outstationRows].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );

  const services = servicesRes.rows.map((row: Record<string, unknown>) => ({
    id: String(row.id),
    number: Number(row.sort_order ?? 0),
    category: String(row.category ?? ''),
    name: String(row.name ?? ''),
    price: Number(row.price ?? 0),
    description: String(row.description ?? ''),
  }));

  const reviews = reviewsRes.rows.map((row: Record<string, unknown>) => ({
    id: String(row.id),
    reviewerName: String(row.reviewer_name ?? ''),
    rating: Number(row.rating ?? 5),
    serviceName: String(row.service_name ?? ''),
    comment: String(row.comment ?? ''),
    createdAt: normalizeIsoStr(row.created_at) ?? '',
  }));

  return { bookings, profiles, services, reviews };
}

async function fetchAllViaServiceRole(supabaseUrl: string, serviceRoleKey: string) {
  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const [studioRes, outRes, profilesRes, servicesRes, reviewsRes, authListRes] =
    await Promise.all([
      admin.from('bookings').select('*').order('created_at', { ascending: false }).limit(500),
      admin
        .from('outstation_bookings')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(500),
      admin
        .from('profiles')
        .select('id, email, full_name, role, created_at')
        .order('created_at', { ascending: false })
        .limit(1000),
      admin
        .from('services')
        .select('id, sort_order, category, name, price, description')
        .order('sort_order', { ascending: true })
        .limit(200),
      admin
        .from('reviews')
        .select('id, reviewer_name, rating, service_name, comment, created_at')
        .order('created_at', { ascending: false })
        .limit(300),
      admin.auth.admin.listUsers({ perPage: 1000 }).catch(() => ({ data: { users: [] }, error: null })),
    ]);

  if (studioRes.error) {
    throw new Error(studioRes.error.message || 'Unable to query bookings');
  }

  const studioRows = (studioRes.data ?? []).map((r) =>
    mapStudioPgRow(r as Record<string, unknown>)
  );
  const outstationRows =
    !outRes.error && outRes.data
      ? outRes.data.map((r) => mapOutstationPgRow(r as Record<string, unknown>))
      : [];

  const bookings = [...studioRows, ...outstationRows].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );

  const profileMap = new Map<
    string,
    {
      id: string;
      email: string;
      fullName: string;
      role: string;
      createdAt: string;
      emailVerified?: boolean;
      lastSignInAt?: string | null;
    }
  >();

  for (const row of profilesRes.data ?? []) {
    const id = String(row.id);
    profileMap.set(id, {
      id,
      email: String(row.email ?? ''),
      fullName: String(row.full_name ?? ''),
      role: String(row.role ?? 'customer'),
      createdAt: String(row.created_at ?? ''),
    });
  }

  const authUsers =
    authListRes && authListRes.data && Array.isArray(authListRes.data.users)
      ? authListRes.data.users
      : [];
  for (const u of authUsers) {
    const id = String(u.id ?? '');
    if (!id) continue;
    const existing = profileMap.get(id);
    const metaName =
      u.user_metadata && typeof u.user_metadata.full_name === 'string'
        ? u.user_metadata.full_name.trim()
        : '';
    const email = String(u.email ?? '');
    const confirmed = Boolean(u.email_confirmed_at);
    const lastSignIn = u.last_sign_in_at ? String(u.last_sign_in_at) : null;
    if (existing) {
      profileMap.set(id, {
        ...existing,
        email: existing.email || email,
        fullName: existing.fullName || metaName,
        createdAt: existing.createdAt || String(u.created_at ?? ''),
        emailVerified: confirmed,
        lastSignInAt: lastSignIn,
      });
    } else {
      profileMap.set(id, {
        id,
        email,
        fullName: metaName,
        role: email.toLowerCase() === STUDIO_EMAIL.toLowerCase() ? 'admin' : 'customer',
        createdAt: String(u.created_at ?? ''),
        emailVerified: confirmed,
        lastSignInAt: lastSignIn,
      });
    }
  }

  const profiles = Array.from(profileMap.values()).sort(
    (a, b) =>
      new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
  );

  const services = (servicesRes.data ?? []).map((row) => ({
    id: String(row.id),
    number: Number(row.sort_order ?? 0),
    category: String(row.category ?? ''),
    name: String(row.name ?? ''),
    price: Number(row.price ?? 0),
    description: String(row.description ?? ''),
  }));

  const reviews = (reviewsRes.data ?? []).map((row) => ({
    id: String(row.id),
    reviewerName: String(row.reviewer_name ?? ''),
    rating: Number(row.rating ?? 5),
    serviceName: String(row.service_name ?? ''),
    comment: String(row.comment ?? ''),
    createdAt: String(row.created_at ?? ''),
  }));

  return { bookings, profiles, services, reviews };
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const body = parseJsonBody(req);
  if (!body) {
    return res.status(400).json({ error: 'Invalid JSON payload' });
  }

  const action = String(body.action || '').trim();
  const cfg = getServerVaultConfig();

  // 1. UNLOCK WITH ONLY DATABASE URL PASSWORD
  if (action === 'unlock') {
    const submittedPassword = String(body.password || '');
    if (!submittedPassword) {
      return res.status(400).json({ error: 'Please enter your Supabase Database password.' });
    }

    if (cfg.hasPlaceholderPassword) {
      return res.status(500).json({
        error:
          'DATABASE_URL in Vercel still has the [YOUR-PASSWORD] placeholder. Replace it with your real Supabase Database password (use the Session pooler URL) and redeploy.',
      });
    }

    if (cfg.passwordCandidates.length === 0) {
      return res.status(500).json({
        error:
          'Server database password is not configured yet. Add DATABASE_URL (from Supabase → Connect → Session pooler) in Vercel Environment Variables and redeploy.',
      });
    }

    const passwordMatches = cfg.passwordCandidates.some((candidate) =>
      timingSafeCompare(submittedPassword, candidate)
    );
    if (!passwordMatches) {
      return res.status(401).json({
        error:
          'Incorrect Supabase Database password. Please enter the exact password set in your Supabase DATABASE_URL.',
      });
    }

    try {
      const data = cfg.dbUrl
        ? await withPgClient(
            cfg.parsedPg,
            cfg.dbUrl,
            cfg.explicitDbPass || cfg.parsedPg?.decodedPassword,
            (client) => fetchAllViaPg(client)
          )
        : cfg.serviceRoleKey
          ? await fetchAllViaServiceRole(cfg.supabaseUrl, cfg.serviceRoleKey)
          : await (async () => {
              throw new Error(
                'DATABASE_URL is missing in Vercel Environment Variables (needed to load all tables).'
              );
            })();

      const token = signVaultToken(cfg.hmacKey);
      return res.status(200).json({ ok: true, token, data });
    } catch (err) {
      return res.status(500).json({
        error: formatPgConnectionError(err, cfg.parsedPg?.host),
      });
    }
  }

  // All subsequent operations require valid Bearer vault token
  const authHeader = getHeader(req, 'authorization');
  const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!bearerToken || !cfg.expectedPassword || !verifyVaultToken(bearerToken, cfg.hmacKey)) {
    return res.status(401).json({
      error: 'Vault session expired or locked. Re-enter your Database password.',
    });
  }

  const ownerEmail = (
    process.env.ADMIN_EMAIL ||
    process.env.VITE_ADMIN_EMAIL ||
    STUDIO_EMAIL
  )
    .trim()
    .toLowerCase();

  if (action === 'list') {
    try {
      const data = cfg.dbUrl
        ? await withPgClient(
            cfg.parsedPg,
            cfg.dbUrl,
            cfg.explicitDbPass || cfg.parsedPg?.decodedPassword,
            (client) => fetchAllViaPg(client)
          )
        : await fetchAllViaServiceRole(cfg.supabaseUrl, cfg.serviceRoleKey);
      return res.status(200).json({ ok: true, data });
    } catch (err) {
      return res.status(500).json({
        error: formatPgConnectionError(err, cfg.parsedPg?.host),
      });
    }
  }

  if (action === 'update_status') {
    const bookingId = String(body.bookingId || '').trim();
    const nextStatus = String(body.status || '').trim() as ValidStatus;
    const sourceTable = String(body.sourceTable || 'bookings').trim() as ValidTable;

    if (!UUID_REGEX.test(bookingId)) {
      return res.status(400).json({ error: 'Invalid booking UUID' });
    }
    if (!VALID_STATUSES.includes(nextStatus)) {
      return res.status(400).json({ error: 'Invalid booking status' });
    }
    if (!VALID_TABLES.includes(sourceTable)) {
      return res.status(400).json({ error: 'Invalid table name' });
    }

    const nowIso = new Date().toISOString();
    const nextConfirmedAt = nextStatus === 'pending' ? null : nextStatus === 'confirmed' ? nowIso : undefined;
    const nextCompletedAt = nextStatus === 'completed' ? nowIso : null;

    try {
      let updatedRow: Record<string, unknown> | null = null;
      let previousStatus = '';

      if (cfg.dbUrl) {
        await withPgClient(
          cfg.parsedPg,
          cfg.dbUrl,
          cfg.explicitDbPass || cfg.parsedPg?.decodedPassword,
          async (client) => {
          const prevRes = await client.query(
            `SELECT * FROM public.${sourceTable} WHERE id = $1 LIMIT 1`,
            [bookingId]
          );
          if (prevRes.rows.length === 0) {
            throw new Error('Booking record not found.');
          }
          const prev = prevRes.rows[0] as Record<string, unknown>;
          previousStatus = String(prev.status || '');

          const colsRes = await client.query(
            `SELECT column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = $1`,
            [sourceTable]
          );
          const colSet = new Set(
            colsRes.rows.map((r: Record<string, unknown>) => String(r.column_name))
          );

          const sets: string[] = ['status = $1'];
          const params: unknown[] = [nextStatus];

          if (colSet.has('completed_at')) {
            params.push(nextCompletedAt);
            sets.push(`completed_at = $${params.length}`);
          }
          if (colSet.has('confirmed_at')) {
            if (nextStatus === 'pending') {
              sets.push('confirmed_at = NULL');
            } else if (nextStatus === 'confirmed') {
              params.push(nowIso);
              sets.push(`confirmed_at = $${params.length}`);
            }
          }

          params.push(bookingId);
          const updRes = await client.query(
            `UPDATE public.${sourceTable} SET ${sets.join(', ')} WHERE id = $${params.length} RETURNING *`,
            params
          );
          updatedRow = updRes.rows[0] as Record<string, unknown>;

          if (!updatedRow.customer_email && updatedRow.user_id) {
            const profRes = await client
              .query('SELECT email FROM public.profiles WHERE id = $1 LIMIT 1', [
                updatedRow.user_id,
              ])
              .catch(() => ({ rows: [] }));
            if (profRes.rows[0]?.email) {
              updatedRow.customer_email = profRes.rows[0].email;
            }
          }
        });
      } else {
        const admin = createClient(cfg.supabaseUrl, cfg.serviceRoleKey, {
          auth: { persistSession: false, autoRefreshToken: false },
        });
        const prevRes = await admin
          .from(sourceTable)
          .select('*')
          .eq('id', bookingId)
          .maybeSingle();
        if (prevRes.data) {
          previousStatus = String((prevRes.data as Record<string, unknown>).status || '');
        }
        const payload: Record<string, unknown> = {
          status: nextStatus,
          completed_at: nextCompletedAt,
        };
        if (nextStatus === 'pending') {
          payload.confirmed_at = null;
        } else if (nextConfirmedAt !== undefined) {
          payload.confirmed_at = nextConfirmedAt;
        }

        let { data, error } = await admin
          .from(sourceTable)
          .update(payload)
          .eq('id', bookingId)
          .select('*')
          .single();

        if (error && /confirmed_at|completed_at/i.test(error.message || '')) {
          const retry = await admin
            .from(sourceTable)
            .update({ status: nextStatus })
            .eq('id', bookingId)
            .select('*')
            .single();
          data = retry.data;
          error = retry.error;
        }
        if (error || !data) {
          throw new Error(error?.message || 'Unable to update booking status');
        }
        updatedRow = data as Record<string, unknown>;
      }

      let emailSent = false;
      let targetEmail = '';
      if (
        nextStatus === 'confirmed' &&
        previousStatus === 'pending' &&
        updatedRow &&
        updatedRow.customer_email
      ) {
        targetEmail = String(updatedRow.customer_email).trim();
        if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(targetEmail)) {
          const outMeta =
            sourceTable === 'outstation_bookings'
              ? mapOutstationPgRow(updatedRow).outstationMeta
              : undefined;
          const bookingObj =
            sourceTable === 'outstation_bookings'
              ? mapOutstationPgRow(updatedRow)
              : mapStudioPgRow(updatedRow);
          const emailNotes = outMeta
            ? [
                '[OUTSTATION MARRIAGE BOOKING]',
                `Destination City: ${outMeta.destinationCity}${outMeta.approxKm ? ` (~${outMeta.approxKm} km)` : ''}`,
                `Distance Band: ${outMeta.distanceBand}`,
                `Venue Address: ${outMeta.venueAddress}`,
                `Ceremonies: ${outMeta.ceremonies.join(', ')}`,
                `Total Makeup Looks: ${outMeta.looksCount}`,
                `Travel & Stay: ${outMeta.travelArrangement}`,
                bookingObj.notes ? `Client Note: ${bookingObj.notes}` : '',
              ]
                .filter(Boolean)
                .join('\n')
            : bookingObj.notes;

          const emailRes = await dispatchBookingEmail({
            targetEmail,
            ownerEmail,
            bookingId: bookingObj.id,
            bookingCode: bookingObj.id.replace(/-/g, '').slice(0, 8).toUpperCase(),
            customerName: bookingObj.fullName,
            serviceName: bookingObj.serviceName,
            servicePrice: bookingObj.servicePrice,
            bookingDate: bookingObj.bookingDate,
            timeSlot: bookingObj.timeSlot,
            phone: bookingObj.phone,
            notes: emailNotes,
            stage: 'owner_confirmed',
          });
          emailSent = emailRes.sent;
        }
      }

      return res.status(200).json({
        ok: true,
        confirmedAt:
          nextStatus === 'pending'
            ? null
            : normalizeIsoStr(updatedRow?.confirmed_at) ?? nextConfirmedAt ?? null,
        completedAt:
          nextStatus === 'completed'
            ? normalizeIsoStr(updatedRow?.completed_at) ?? nextCompletedAt
            : null,
        emailSent,
        emailedTo: emailSent ? targetEmail : undefined,
      });
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Unable to update booking status.',
      });
    }
  }

  if (action === 'delete_booking') {
    const bookingId = String(body.bookingId || '').trim();
    const sourceTable = String(body.sourceTable || 'bookings').trim() as ValidTable;

    if (!UUID_REGEX.test(bookingId)) {
      return res.status(400).json({ error: 'Invalid booking UUID' });
    }
    if (!VALID_TABLES.includes(sourceTable)) {
      return res.status(400).json({ error: 'Invalid table name' });
    }

    try {
      let deletedCount = 0;
      if (cfg.dbUrl) {
        await withPgClient(
          cfg.parsedPg,
          cfg.dbUrl,
          cfg.explicitDbPass || cfg.parsedPg?.decodedPassword,
          async (client) => {
            const delRes = await client.query(
              `DELETE FROM public.${sourceTable} WHERE id = $1 RETURNING id`,
              [bookingId]
            );
            deletedCount = delRes.rowCount ?? delRes.rows.length;
          }
        );
      } else {
        const admin = createClient(cfg.supabaseUrl, cfg.serviceRoleKey, {
          auth: { persistSession: false, autoRefreshToken: false },
        });
        const { data, error } = await admin
          .from(sourceTable)
          .delete()
          .eq('id', bookingId)
          .select('id');
        if (error) throw new Error(error.message);
        deletedCount = Array.isArray(data) ? data.length : 0;
      }

      if (deletedCount === 0) {
        return res.status(404).json({ error: 'Booking record not found.' });
      }
      return res.status(200).json({ ok: true, deletedId: bookingId });
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Unable to delete booking.',
      });
    }
  }

  if (action === 'delete_review') {
    const reviewId = String(body.reviewId || '').trim();
    if (!UUID_REGEX.test(reviewId)) {
      return res.status(400).json({ error: 'Invalid review UUID' });
    }
    try {
      if (cfg.dbUrl) {
        await withPgClient(
          cfg.parsedPg,
          cfg.dbUrl,
          cfg.explicitDbPass || cfg.parsedPg?.decodedPassword,
          (client) => client.query('DELETE FROM public.reviews WHERE id = $1', [reviewId])
        );
      } else {
        const admin = createClient(cfg.supabaseUrl, cfg.serviceRoleKey, {
          auth: { persistSession: false, autoRefreshToken: false },
        });
        const { error } = await admin.from('reviews').delete().eq('id', reviewId);
        if (error) throw new Error(error.message);
      }
      return res.status(200).json({ ok: true });
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Unable to delete review.',
      });
    }
  }

  if (action === 'resend_email') {
    const targetEmail = String(body.targetEmail || '').trim();
    const bookingId = String(body.bookingId || '').trim();
    const bookingCode = String(body.bookingCode || '').trim();
    const customerName = String(body.customerName || 'Guest').trim();
    const serviceName = String(body.serviceName || 'Salon Service').trim();
    const servicePrice = Number(body.servicePrice || 0);
    const bookingDate = String(body.bookingDate || '').trim();
    const timeSlot = String(body.timeSlot || '').trim();
    const phone = String(body.phone || '').trim();
    const notes = String(body.notes || '').trim().slice(0, 1500);
    const stage = body.stage === 'owner_confirmed' ? 'owner_confirmed' : 'received';

    if (stage !== 'owner_confirmed') {
      return res.status(400).json({
        sent: false,
        error:
          'Owner alert emails are disabled. Only confirmed bookings can send a confirmation email to the customer.',
      });
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(targetEmail)) {
      return res.status(400).json({ sent: false, error: 'Invalid customer email' });
    }

    const emailRes = await dispatchBookingEmail({
      targetEmail,
      ownerEmail,
      bookingId,
      bookingCode,
      customerName,
      serviceName,
      servicePrice,
      bookingDate,
      timeSlot,
      phone,
      notes,
      stage: 'owner_confirmed',
    });
    return res.status(200).json(emailRes);
  }

  return res.status(400).json({ error: 'Unknown action' });
}
