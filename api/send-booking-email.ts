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

interface BookingEmailPayload {
  bookingId?: string;
  bookingCode?: string;
  customerName?: string;
  serviceName?: string;
  servicePrice?: number;
  bookingDate?: string;
  timeSlot?: string;
  phone?: string;
  notes?: string;
  recipientEmail?: string;
  stage?: 'received' | 'owner_confirmed';
}

const DEFAULT_SUPABASE_URL = 'https://bxqfftpjnbbqggqhvkku.supabase.co';

function getHeader(req: ApiRequest, name: string): string {
  const val = req.headers[name.toLowerCase()] ?? req.headers[name];
  if (Array.isArray(val)) return val[0] || '';
  return val || '';
}

async function verifySupabaseUser(
  accessToken: string
): Promise<{ id: string; email: string } | null> {
  const supabaseUrl = (
    process.env.SUPABASE_URL ||
    process.env.VITE_SUPABASE_URL ||
    DEFAULT_SUPABASE_URL
  )
    .trim()
    .replace(/\/+$/, '');
  const anonKey = (
    process.env.SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    ''
  ).trim();

  if (!supabaseUrl || !anonKey || !accessToken) {
    return null;
  }

  try {
    const resp = await fetch(`${supabaseUrl}/auth/v1/user`, {
      method: 'GET',
      headers: {
        apikey: anonKey,
        Authorization: `Bearer ${accessToken}`,
      },
    });
    if (!resp.ok) return null;
    const data = (await resp.json()) as { id?: string; email?: string };
    if (!data?.id || !data?.email) return null;
    return { id: data.id, email: data.email };
  } catch {
    return null;
  }
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ sent: false, error: 'Method not allowed' });
  }

  const authHeader = getHeader(req, 'authorization');
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) {
    return res.status(401).json({ sent: false, error: 'Authentication required' });
  }

  const verifiedUser = await verifySupabaseUser(token);
  if (!verifiedUser) {
    return res.status(401).json({ sent: false, error: 'Invalid or expired session token' });
  }

  let body: BookingEmailPayload = {};
  if (typeof req.body === 'string') {
    try {
      body = JSON.parse(req.body) as BookingEmailPayload;
    } catch {
      return res.status(400).json({ sent: false, error: 'Invalid JSON body' });
    }
  } else if (req.body && typeof req.body === 'object') {
    body = req.body as BookingEmailPayload;
  }

  const bookingCode = String(body.bookingCode || '').trim().slice(0, 32);
  const bookingId = String(body.bookingId || '').trim().slice(0, 80);
  const customerName = String(body.customerName || 'Guest').trim().slice(0, 120);
  const serviceName = String(body.serviceName || 'Salon Service').trim().slice(0, 1200);
  const servicePrice = Number(body.servicePrice || 0);
  const bookingDate = String(body.bookingDate || '').trim().slice(0, 40);
  const timeSlot = String(body.timeSlot || '').trim().slice(0, 40);
  const phone = String(body.phone || '').trim().slice(0, 25);
  const notes = String(body.notes || '').trim().slice(0, 1500);

  const ownerEmail = (
    process.env.ADMIN_EMAIL ||
    process.env.VITE_ADMIN_EMAIL ||
    STUDIO_EMAIL
  )
    .trim()
    .toLowerCase();

  // Only allow the owner to specify a custom customer recipientEmail; customers only receive at their verified email
  const isOwnerCaller = verifiedUser.email.toLowerCase() === ownerEmail;
  const targetEmail =
    isOwnerCaller &&
    body.recipientEmail &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.recipientEmail.trim())
      ? body.recipientEmail.trim()
      : verifiedUser.email;

  if (!bookingCode || !serviceName || !bookingDate || !timeSlot) {
    return res.status(400).json({ sent: false, error: 'Missing required booking details' });
  }

  // Only send email when the studio owner confirms a booking (no owner alert mail on booking request)
  const requestedStage = body.stage === 'owner_confirmed' ? 'owner_confirmed' : 'received';
  if (requestedStage !== 'owner_confirmed') {
    return res.status(200).json({
      sent: false,
      message: 'Confirmation email will be sent to the customer only when the Studio Owner clicks Confirm.',
    });
  }

  if (!isOwnerCaller) {
    return res.status(403).json({
      sent: false,
      error: 'Only the studio owner can send booking confirmation emails.',
    });
  }

  const result = await dispatchBookingEmail({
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

  return res.status(200).json(result);
}
