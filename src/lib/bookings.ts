import { BookingStatus } from './constants';
import { requireSupabase } from './supabase';
import { StudioService } from './services';

export interface BookingRecord {
  id: string;
  userId: string;
  customerEmail: string;
  fullName: string;
  phone: string;
  serviceName: string;
  servicePrice: number;
  bookingDate: string;
  timeSlot: string;
  notes: string;
  status: BookingStatus;
  completedAt: string | null;
  createdAt: string;
}

interface BookingRow {
  id: string;
  user_id: string;
  customer_email?: string | null;
  full_name: string;
  phone: string;
  service_name: string;
  service_price: number | string;
  booking_date: string;
  time_slot: string;
  notes: string | null;
  status: BookingStatus;
  completed_at?: string | null;
  created_at: string;
}

function mapRow(row: BookingRow): BookingRecord {
  return {
    id: row.id,
    userId: row.user_id,
    customerEmail: row.customer_email ?? '',
    fullName: row.full_name,
    phone: row.phone,
    serviceName: row.service_name,
    servicePrice: Number(row.service_price ?? 0),
    bookingDate: row.booking_date,
    timeSlot: row.time_slot,
    notes: row.notes ?? '',
    status: row.status,
    completedAt: row.completed_at ?? null,
    createdAt: row.created_at,
  };
}

export interface CreateBookingInput {
  userId: string;
  customerEmail?: string;
  fullName: string;
  phone: string;
  service: StudioService;
  servicePriceOverride?: number;
  bookingDate: string;
  timeSlot: string;
  notes: string;
}

export async function createBooking(input: CreateBookingInput): Promise<BookingRecord> {
  const client = requireSupabase();
  const basePayload = {
    user_id: input.userId,
    full_name: input.fullName.trim().slice(0, 120),
    phone: input.phone.trim().slice(0, 20),
    service_name: input.service.name.slice(0, 200),
    service_price: Math.max(
      0,
      Number(
        input.servicePriceOverride !== undefined
          ? input.servicePriceOverride
          : input.service.price
      )
    ),
    booking_date: input.bookingDate,
    time_slot: input.timeSlot,
    notes: input.notes.trim().slice(0, 1500),
    status: 'pending' as const,
  };

  const extendedPayload = input.customerEmail
    ? { ...basePayload, customer_email: input.customerEmail.trim().slice(0, 200) }
    : basePayload;

  let { data, error } = await client
    .from('bookings')
    .insert(extendedPayload)
    .select('*')
    .single();

  if (error && input.customerEmail && /customer_email/i.test(error.message || '')) {
    const retry = await client
      .from('bookings')
      .insert(basePayload)
      .select('*')
      .single();
    data = retry.data;
    error = retry.error;
  }

  if (error || !data) {
    throw new Error(error?.message || 'Unable to save booking in Supabase.');
  }

  return mapRow(data as BookingRow);
}

export async function fetchUserBookings(userId: string): Promise<BookingRecord[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('bookings')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(100);

  if (error) {
    throw new Error(error.message || 'Unable to load bookings.');
  }

  return ((data ?? []) as BookingRow[]).map(mapRow);
}

export async function fetchAllBookings(): Promise<BookingRecord[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('bookings')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(500);

  if (error) {
    throw new Error(error.message || 'Unable to load all bookings.');
  }

  return ((data ?? []) as BookingRow[]).map(mapRow);
}

export async function fetchCustomerEmailsMap(): Promise<Record<string, string>> {
  const client = requireSupabase();
  try {
    const { data, error } = await client
      .from('profiles')
      .select('id, email')
      .limit(1000);
    if (error || !data) return {};
    const map: Record<string, string> = {};
    for (const row of data as Array<{ id: string; email?: string | null }>) {
      if (row.id && row.email) {
        map[row.id] = row.email;
      }
    }
    return map;
  } catch {
    return {};
  }
}

export async function updateBookingStatus(
  bookingId: string,
  status: BookingStatus
): Promise<string | null> {
  const client = requireSupabase();
  const nextCompletedAt = status === 'completed' ? new Date().toISOString() : null;

  let { error } = await client
    .from('bookings')
    .update({ status, completed_at: nextCompletedAt })
    .eq('id', bookingId);

  if (error && /completed_at/i.test(error.message || '')) {
    const retry = await client
      .from('bookings')
      .update({ status })
      .eq('id', bookingId);
    error = retry.error;
  }

  if (error) {
    throw new Error(error.message || 'Unable to update booking status.');
  }

  return nextCompletedAt;
}

export async function cancelOwnBooking(bookingId: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client
    .from('bookings')
    .update({ status: 'cancelled' })
    .eq('id', bookingId);

  if (error) {
    throw new Error(error.message || 'Unable to cancel booking.');
  }
}

export function formatBookingCode(bookingId: string): string {
  return bookingId.replace(/-/g, '').slice(0, 8).toUpperCase();
}

export function normalizeBookingQueryCode(raw: string): string {
  return raw.trim().replace(/^#/, '').replace(/^PB-/i, '').toLowerCase();
}

export async function sendBookingConfirmationEmail(params: {
  accessToken?: string;
  booking: BookingRecord;
  recipientEmail?: string;
}): Promise<{
  sent: boolean;
  configured?: boolean;
  message?: string;
  error?: string;
}> {
  if (!params.accessToken) {
    return { sent: false, configured: false, message: 'No active auth token.' };
  }

  try {
    const resp = await fetch('/api/send-booking-email', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${params.accessToken}`,
      },
      body: JSON.stringify({
        bookingId: params.booking.id,
        bookingCode: formatBookingCode(params.booking.id),
        customerName: params.booking.fullName,
        serviceName: params.booking.serviceName,
        servicePrice: params.booking.servicePrice,
        bookingDate: params.booking.bookingDate,
        timeSlot: params.booking.timeSlot,
        phone: params.booking.phone,
        notes: params.booking.notes,
        recipientEmail: params.recipientEmail,
      }),
    });

    if (!resp.ok) {
      return { sent: false, error: `HTTP ${resp.status}` };
    }
    const contentType = resp.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return { sent: false, configured: false };
    }
    return (await resp.json()) as {
      sent: boolean;
      configured?: boolean;
      message?: string;
      error?: string;
    };
  } catch (error) {
    return {
      sent: false,
      error: error instanceof Error ? error.message : 'Network error',
    };
  }
}

export async function verifyCustomerBookingsByCredentials(
  email: string,
  password: string
): Promise<{
  customerEmail: string;
  customerName: string;
  bookings: BookingRecord[];
}> {
  const { createEphemeralClient } = await import('./supabase');
  const tempClient = createEphemeralClient();
  const { data: authData, error: authError } = await tempClient.auth.signInWithPassword({
    email: email.trim(),
    password,
  });

  if (authError || !authData.user) {
    throw new Error(authError?.message || 'Customer ID or password did not match.');
  }

  try {
    const { data, error } = await tempClient
      .from('bookings')
      .select('*')
      .eq('user_id', authData.user.id)
      .order('created_at', { ascending: false })
      .limit(50);

    if (error) {
      throw new Error(error.message || 'Unable to check customer bookings.');
    }

    const fullName =
      (authData.user.user_metadata?.full_name as string | undefined) ||
      authData.user.email?.split('@')[0] ||
      'Customer';

    return {
      customerEmail: authData.user.email ?? email.trim(),
      customerName: fullName,
      bookings: ((data ?? []) as BookingRow[]).map(mapRow),
    };
  } finally {
    await tempClient.auth.signOut().catch(() => {});
  }
}
