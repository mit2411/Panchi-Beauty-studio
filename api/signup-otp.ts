import crypto from 'crypto';
import { Client as PgClient } from 'pg';
import { createClient } from '@supabase/supabase-js';
import { sendPasswordResetOtpEmail, sendSignupOtpEmail } from './_email.js';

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
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const OTP_TTL_MINUTES = 10;
const RESEND_COOLDOWN_SECONDS = 45;
const MAX_VERIFY_ATTEMPTS = 5;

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

async function openPgClient(): Promise<PgClient> {
  const dbUrl = stripEnvQuotes(
    process.env.DATABASE_URL ||
      process.env.POSTGRES_URL ||
      process.env.POSTGRES_URL_NON_POOLING ||
      process.env.POSTGRES_PRISMA_URL ||
      process.env.SUPABASE_DB_URL
  );
  if (!dbUrl) {
    throw new Error(
      'Server database connection (DATABASE_URL) is not configured in Vercel Environment Variables.'
    );
  }
  const parsed = parsePostgresUrl(dbUrl);
  if (!parsed) {
    throw new Error('Server DATABASE_URL format is invalid.');
  }

  const passwordsToTry = Array.from(
    new Set([parsed.decodedPassword, parsed.rawPassword].filter(Boolean))
  );

  let lastErr: unknown;
  for (const pwd of passwordsToTry) {
    const client = new PgClient({
      host: parsed.host,
      port: parsed.port,
      user: parsed.user,
      password: pwd,
      database: parsed.database,
      ssl: { rejectUnauthorized: false },
      connectionTimeoutMillis: 10000,
    });
    try {
      await client.connect();
      return client;
    } catch (err) {
      lastErr = err;
      await client.end().catch(() => {});
      const pgCode =
        err && typeof err === 'object' && 'code' in err
          ? String((err as { code?: unknown }).code || '')
          : '';
      if (pgCode !== '28P01') {
        break;
      }
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error('Unable to connect to database.');
}

async function ensureOtpTable(client: PgClient): Promise<void> {
  await client.query(`
    CREATE TABLE IF NOT EXISTS public.signup_verifications (
      email TEXT PRIMARY KEY,
      full_name TEXT NOT NULL,
      code_hash TEXT NOT NULL,
      purpose TEXT NOT NULL DEFAULT 'signup',
      attempts INTEGER NOT NULL DEFAULT 0,
      expires_at TIMESTAMPTZ NOT NULL,
      last_sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
  await client.query(
    `ALTER TABLE public.signup_verifications ADD COLUMN IF NOT EXISTS purpose TEXT NOT NULL DEFAULT 'signup';`
  );
  // Enable RLS with no public policies so browser anon keys cannot read or modify OTP rows.
  await client.query(`ALTER TABLE public.signup_verifications ENABLE ROW LEVEL SECURITY;`);
}

function hashOtp(code: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.createHash('sha256').update(`${salt}:${code}`).digest('hex');
  return `${salt}:${hash}`;
}

function verifyOtpHash(code: string, stored: string): boolean {
  const sep = stored.indexOf(':');
  if (sep <= 0) return false;
  const salt = stored.slice(0, sep);
  const expectedHex = stored.slice(sep + 1);
  if (!salt || !/^[0-9a-f]{64}$/i.test(expectedHex)) return false;
  const actualBuf = crypto.createHash('sha256').update(`${salt}:${code}`).digest();
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  if (actualBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

async function resolveCryptFunction(client: PgClient): Promise<{ cryptFn: string; saltFn: string }> {
  const res = await client.query<{ nspname: string }>(`
    SELECT n.nspname
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE p.proname = 'crypt'
    ORDER BY CASE WHEN n.nspname = 'extensions' THEN 0 WHEN n.nspname = 'public' THEN 1 ELSE 2 END
    LIMIT 1;
  `);
  const schema = res.rows[0]?.nspname || 'extensions';
  const safeSchema = /^[a-z_][a-z0-9_]*$/i.test(schema) ? schema : 'extensions';
  return {
    cryptFn: `${safeSchema}.crypt`,
    saltFn: `${safeSchema}.gen_salt`,
  };
}

async function activateSupabaseUserViaAdminApi(
  email: string,
  password: string,
  fullName: string,
  existingUserId: string | null
): Promise<boolean> {
  const serviceRoleKey = stripEnvQuotes(process.env.SUPABASE_SERVICE_ROLE_KEY);
  let supabaseUrl =
    stripEnvQuotes(process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL) ||
    DEFAULT_SUPABASE_URL;
  supabaseUrl = supabaseUrl
    .replace(/\/+$/, '')
    .replace('bxqfftpjnbbqghvkku.supabase.co', 'bxqfftpjnbbqggqhvkku.supabase.co');
  if (!serviceRoleKey || !/^https?:\/\//i.test(supabaseUrl)) return false;

  try {
    const adminClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    if (existingUserId) {
      const { error } = await adminClient.auth.admin.updateUserById(existingUserId, {
        password,
        email_confirm: true,
        user_metadata: fullName ? { full_name: fullName } : undefined,
      });
      if (error) {
        console.warn('[signup-otp] Admin API updateUserById failed, falling back to PG:', error.message);
        return false;
      }
    } else {
      const { error } = await adminClient.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { full_name: fullName },
      });
      if (error) {
        console.warn('[signup-otp] Admin API createUser failed, falling back to PG:', error.message);
        return false;
      }
    }
    return true;
  } catch (err) {
    console.warn(
      '[signup-otp] Admin API request failed, falling back to PG:',
      err instanceof Error ? err.message : String(err)
    );
    return false;
  }
}

async function activateSupabaseUserViaPg(
  client: PgClient,
  email: string,
  password: string,
  fullName: string,
  existingUserId: string | null
): Promise<string> {
  const { cryptFn, saltFn } = await resolveCryptFunction(client);
  const userColsRes = await client.query<{ column_name: string }>(`
    SELECT column_name
    FROM information_schema.columns
    WHERE table_schema = 'auth' AND table_name = 'users';
  `);
  const userCols = new Set(userColsRes.rows.map((r) => r.column_name));

  let userId = existingUserId;
  if (userId) {
    await client.query(
      `
        UPDATE auth.users
        SET
          encrypted_password = ${cryptFn}($1, ${saltFn}('bf', 10)),
          email_confirmed_at = COALESCE(email_confirmed_at, NOW()),
          raw_user_meta_data = COALESCE(raw_user_meta_data, '{}'::jsonb) || CASE WHEN $2::text <> '' THEN jsonb_build_object('full_name', $2::text) ELSE '{}'::jsonb END,
          raw_app_meta_data = COALESCE(raw_app_meta_data, '{}'::jsonb) || '{"provider":"email","providers":["email"]}'::jsonb,
          updated_at = NOW()
        WHERE id = $3::uuid;
      `,
      [password, fullName, userId]
    );
  } else {
    userId = crypto.randomUUID();
    const cols: string[] = [
      'instance_id',
      'id',
      'aud',
      'role',
      'email',
      'encrypted_password',
      'email_confirmed_at',
      'raw_app_meta_data',
      'raw_user_meta_data',
      'created_at',
      'updated_at',
      'confirmation_token',
      'email_change',
      'email_change_token_new',
      'recovery_token',
    ];
    const values: string[] = [
      `'00000000-0000-0000-0000-000000000000'::uuid`,
      `$1::uuid`,
      `'authenticated'`,
      `'authenticated'`,
      `$2::text`,
      `${cryptFn}($3, ${saltFn}('bf', 10))`,
      `NOW()`,
      `'{"provider":"email","providers":["email"]}'::jsonb`,
      `jsonb_build_object('full_name', $4::text)`,
      `NOW()`,
      `NOW()`,
      `''`,
      `''`,
      `''`,
      `''`,
    ];
    if (userCols.has('email_change_token_current')) {
      cols.push('email_change_token_current');
      values.push(`''`);
    }
    if (userCols.has('email_change_confirm_status')) {
      cols.push('email_change_confirm_status');
      values.push('0');
    }
    if (userCols.has('phone_change')) {
      cols.push('phone_change');
      values.push(`''`);
    }
    if (userCols.has('phone_change_token')) {
      cols.push('phone_change_token');
      values.push(`''`);
    }
    if (userCols.has('reauthentication_token')) {
      cols.push('reauthentication_token');
      values.push(`''`);
    }
    if (userCols.has('is_sso_user')) {
      cols.push('is_sso_user');
      values.push('false');
    }
    if (userCols.has('is_anonymous')) {
      cols.push('is_anonymous');
      values.push('false');
    }
    await client.query(
      `INSERT INTO auth.users (${cols.join(', ')}) VALUES (${values.join(', ')});`,
      [userId, email, password, fullName]
    );
  }

  // Ensure matching auth.identities row exists so Supabase password sign-in & management stay consistent.
  const idColsRes = await client.query<{ column_name: string }>(`
    SELECT column_name
    FROM information_schema.columns
    WHERE table_schema = 'auth' AND table_name = 'identities';
  `);
  const idCols = new Set(idColsRes.rows.map((r) => r.column_name));

  const existingIdRes = await client.query(
    `SELECT 1 FROM auth.identities WHERE user_id = $1::uuid AND provider = 'email' LIMIT 1;`,
    [userId]
  );
  if (existingIdRes.rowCount === 0) {
    if (idCols.has('provider_id')) {
      await client.query(
        `
          INSERT INTO auth.identities (id, user_id, identity_data, provider, provider_id, last_sign_in_at, created_at, updated_at)
          VALUES (
            $1::uuid,
            $2::uuid,
            jsonb_build_object('sub', $2::text, 'email', $3::text, 'email_verified', true, 'phone_verified', false),
            'email',
            $2::text,
            NOW(),
            NOW(),
            NOW()
          );
        `,
        [crypto.randomUUID(), userId, email]
      );
    } else {
      await client.query(
        `
          INSERT INTO auth.identities (id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
          VALUES (
            $1::text,
            $2::uuid,
            jsonb_build_object('sub', $2::text, 'email', $3::text),
            'email',
            NOW(),
            NOW(),
            NOW()
          );
        `,
        [userId, userId, email]
      );
    }
  }

  // Upsert public.profiles if table exists (keep additive, never break signup if schema differs).
  await client.query(`SAVEPOINT profile_upsert;`);
  try {
    await client.query(
      `
        INSERT INTO public.profiles (id, email, full_name, role)
        VALUES ($1::uuid, $2::text, $3::text, 'customer')
        ON CONFLICT (id) DO UPDATE
        SET
          email = EXCLUDED.email,
          full_name = CASE WHEN EXCLUDED.full_name <> '' THEN EXCLUDED.full_name ELSE public.profiles.full_name END;
      `,
      [userId, email, fullName]
    );
    await client.query(`RELEASE SAVEPOINT profile_upsert;`);
  } catch {
    await client.query(`ROLLBACK TO SAVEPOINT profile_upsert;`);
  }

  return userId;
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (req.method === 'GET') {
    const gmailUser = stripEnvQuotes(process.env.GMAIL_USER || process.env.SMTP_USER);
    const gmailPass = stripEnvQuotes(process.env.GMAIL_APP_PASSWORD || process.env.SMTP_PASS);
    const resendKey = stripEnvQuotes(process.env.RESEND_API_KEY);
    const dbUrl = stripEnvQuotes(
      process.env.DATABASE_URL ||
        process.env.POSTGRES_URL ||
        process.env.POSTGRES_URL_NON_POOLING ||
        process.env.POSTGRES_PRISMA_URL ||
        process.env.SUPABASE_DB_URL
    );
    const hasGmail = Boolean(gmailUser && gmailPass);
    const hasResend = Boolean(
      resendKey && !resendKey.toUpperCase().includes('YOUR_') && resendKey.length >= 16
    );
    res.status(200).json({
      ok: true,
      dbConfigured: Boolean(dbUrl),
      mailConfigured: hasGmail || hasResend,
      mailProvider: hasGmail ? 'gmail' : hasResend ? 'resend' : 'none',
    });
    return;
  }

  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const body = parseJsonBody(req);
  if (!body) {
    res.status(400).json({ error: 'Invalid JSON body.' });
    return;
  }

  const action = String(body.action || '').trim();
  const rawEmail = String(body.email || '').trim();
  const email = rawEmail.toLowerCase();

  if (!email || !EMAIL_REGEX.test(email) || email.length > 254) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }

  let pg: PgClient | null = null;
  try {
    pg = await openPgClient();
    await ensureOtpTable(pg);

    if (action === 'send' || action === 'reset_send') {
      const isReset = action === 'reset_send';
      const purpose = isReset ? 'reset' : 'signup';
      const fullName = String(body.name || '').trim().slice(0, 120);
      const password = String(body.password || '');

      const authColsRes = await pg.query<{ column_name: string }>(`
        SELECT column_name
        FROM information_schema.columns
        WHERE table_schema = 'auth' AND table_name = 'users' AND column_name = 'deleted_at';
      `);
      const deletedFilter = authColsRes.rows.length > 0 ? 'AND deleted_at IS NULL' : '';

      const existingUserRes = await pg.query<{
        id: string;
        email_confirmed_at: string | null;
        meta_name: string | null;
      }>(
        `
          SELECT id, email_confirmed_at, raw_user_meta_data->>'full_name' AS meta_name
          FROM auth.users
          WHERE lower(email) = $1 ${deletedFilter}
          LIMIT 1;
        `,
        [email]
      );
      const existingUser = existingUserRes.rows[0];

      if (isReset) {
        if (!existingUser) {
          res.status(404).json({
            code: 'ACCOUNT_NOT_FOUND',
            error: 'No account found with this email. Please create a new account.',
          });
          return;
        }
      } else {
        if (existingUser && existingUser.email_confirmed_at) {
          res.status(409).json({
            code: 'ACCOUNT_EXISTS',
            error:
              'This email already exists in our system. Tap "Reset Password via Code" below to verify your email and set a new password.',
          });
          return;
        }
        if (!existingUser && fullName.length < 2) {
          res.status(400).json({ error: 'Please enter your full name.' });
          return;
        }
        if (password && password.length < 6) {
          res.status(400).json({ error: 'Password must be at least 6 characters.' });
          return;
        }
      }

      const prevRes = await pg.query<{ seconds_ago: number; full_name: string }>(
        `
          SELECT
            EXTRACT(EPOCH FROM (NOW() - last_sent_at))::int AS seconds_ago,
            full_name
          FROM public.signup_verifications
          WHERE email = $1
          LIMIT 1;
        `,
        [email]
      );
      const prev = prevRes.rows[0];
      if (prev && prev.seconds_ago < RESEND_COOLDOWN_SECONDS) {
        const wait = Math.max(1, RESEND_COOLDOWN_SECONDS - prev.seconds_ago);
        res.status(429).json({
          error: `Please wait ${wait} seconds before requesting a new verification code.`,
          retryAfter: wait,
        });
        return;
      }

      const resolvedName = fullName || existingUser?.meta_name || prev?.full_name || 'Guest';
      const code = String(crypto.randomInt(100000, 1000000));
      const codeHash = hashOtp(code);

      const emailResult = isReset
        ? await sendPasswordResetOtpEmail({
            targetEmail: rawEmail,
            fullName: resolvedName,
            code,
          })
        : await sendSignupOtpEmail({
            targetEmail: rawEmail,
            fullName: resolvedName,
            code,
          });

      if (!emailResult.sent) {
        res.status(emailResult.configured ? 502 : 500).json({
          error:
            emailResult.error ||
            emailResult.message ||
            'Unable to send verification code email. Please check GMAIL_USER / GMAIL_APP_PASSWORD in Vercel.',
        });
        return;
      }

      await pg.query(
        `
          INSERT INTO public.signup_verifications (email, full_name, code_hash, purpose, attempts, expires_at, last_sent_at)
          VALUES ($1, $2, $3, $4, 0, NOW() + ($5 || ' minutes')::interval, NOW())
          ON CONFLICT (email) DO UPDATE
          SET
            full_name = EXCLUDED.full_name,
            code_hash = EXCLUDED.code_hash,
            purpose = EXCLUDED.purpose,
            attempts = 0,
            expires_at = EXCLUDED.expires_at,
            last_sent_at = NOW();
        `,
        [email, resolvedName, codeHash, purpose, String(OTP_TTL_MINUTES)]
      );

      res.status(200).json({
        ok: true,
        email: rawEmail,
        purpose,
        expiresInMinutes: OTP_TTL_MINUTES,
        cooldownSeconds: RESEND_COOLDOWN_SECONDS,
      });
      return;
    }

    if (action === 'verify' || action === 'reset_verify') {
      const isReset = action === 'reset_verify';
      const expectedPurpose = isReset ? 'reset' : 'signup';
      const code = String(body.code || '').replace(/\s+/g, '');
      const password = String(body.password || '');
      const inputName = String(body.name || '').trim().slice(0, 120);

      if (!/^\d{6}$/.test(code)) {
        res.status(400).json({ error: 'Please enter the 6-digit verification code sent to your email.' });
        return;
      }
      if (password.length < 6 || password.length > 128) {
        res.status(400).json({ error: 'Please enter your password (at least 6 characters).' });
        return;
      }

      const otpRes = await pg.query<{
        full_name: string;
        code_hash: string;
        purpose: string;
        attempts: number;
        is_expired: boolean;
      }>(
        `
          SELECT full_name, code_hash, purpose, attempts, (expires_at < NOW()) AS is_expired
          FROM public.signup_verifications
          WHERE email = $1
          LIMIT 1;
        `,
        [email]
      );
      const otpRow = otpRes.rows[0];
      if (!otpRow || otpRow.purpose !== expectedPurpose) {
        res.status(400).json({
          error: 'No active verification code found for this email. Please tap "Resend Verification Code".',
        });
        return;
      }
      if (otpRow.is_expired) {
        await pg.query(`DELETE FROM public.signup_verifications WHERE email = $1;`, [email]);
        res.status(400).json({
          error: 'This verification code has expired. Please tap "Resend Verification Code" for a new code.',
        });
        return;
      }
      if (otpRow.attempts >= MAX_VERIFY_ATTEMPTS) {
        await pg.query(`DELETE FROM public.signup_verifications WHERE email = $1;`, [email]);
        res.status(429).json({
          error: 'Too many wrong attempts. Please tap "Resend Verification Code" to get a new code.',
        });
        return;
      }

      const isMatch = verifyOtpHash(code, otpRow.code_hash);
      if (!isMatch) {
        const nextAttempts = otpRow.attempts + 1;
        const remaining = Math.max(0, MAX_VERIFY_ATTEMPTS - nextAttempts);
        await pg.query(
          `UPDATE public.signup_verifications SET attempts = $2 WHERE email = $1;`,
          [email, nextAttempts]
        );
        res.status(400).json({
          error:
            remaining > 0
              ? `Incorrect verification code. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`
              : 'Too many wrong attempts. Please tap "Resend Verification Code" to get a new code.',
        });
        return;
      }

      const authColsRes = await pg.query<{ column_name: string }>(`
        SELECT column_name
        FROM information_schema.columns
        WHERE table_schema = 'auth' AND table_name = 'users' AND column_name = 'deleted_at';
      `);
      const deletedFilter = authColsRes.rows.length > 0 ? 'AND deleted_at IS NULL' : '';

      const existingUserRes = await pg.query<{ id: string; email_confirmed_at: string | null }>(
        `SELECT id, email_confirmed_at FROM auth.users WHERE lower(email) = $1 ${deletedFilter} LIMIT 1;`,
        [email]
      );
      const existingUser = existingUserRes.rows[0];

      if (isReset) {
        if (!existingUser) {
          await pg.query(`DELETE FROM public.signup_verifications WHERE email = $1;`, [email]);
          res.status(404).json({
            error: 'No account found with this email. Please create a new account.',
          });
          return;
        }
      } else if (existingUser && existingUser.email_confirmed_at) {
        await pg.query(`DELETE FROM public.signup_verifications WHERE email = $1;`, [email]);
        res.status(409).json({
          code: 'ACCOUNT_EXISTS',
          error:
            'This email already exists in our system. Please use "Forgot Password?" to verify your email and set a new password.',
        });
        return;
      }

      const finalName = inputName || otpRow.full_name || '';

      // Prefer official Supabase Admin API when SUPABASE_SERVICE_ROLE_KEY is configured.
      const usedAdminApi = await activateSupabaseUserViaAdminApi(
        email,
        password,
        finalName,
        existingUser?.id || null
      );

      if (usedAdminApi) {
        await pg.query(`DELETE FROM public.signup_verifications WHERE email = $1;`, [email]);
      } else {
        await pg.query('BEGIN');
        try {
          await activateSupabaseUserViaPg(
            pg,
            email,
            password,
            finalName,
            existingUser?.id || null
          );
          await pg.query(`DELETE FROM public.signup_verifications WHERE email = $1;`, [email]);
          await pg.query('COMMIT');
        } catch (txErr) {
          await pg.query('ROLLBACK').catch(() => {});
          throw txErr;
        }
      }

      res.status(200).json({
        ok: true,
        verified: true,
        purpose: expectedPurpose,
        email: rawEmail,
      });
      return;
    }

    res.status(400).json({ error: 'Invalid action.' });
  } catch (err) {
    console.error('[signup-otp] Error:', err);
    const msg = err instanceof Error ? err.message : 'Unable to process verification request.';
    res.status(500).json({ error: msg });
  } finally {
    if (pg) {
      await pg.end().catch(() => {});
    }
  }
}
