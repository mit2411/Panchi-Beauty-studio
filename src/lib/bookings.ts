import { BookingStatus } from './constants';
import { requireSupabase } from './supabase';
import { StudioService } from './services';

export type BookingSourceTable = 'bookings' | 'outstation_bookings';

export interface OutstationBookingMeta {
  basePrice: number;
  looksCount: number;
  travelAllowance: number;
  destinationCity: string;
  approxKm: string;
  distanceBand: string;
  venueAddress: string;
  ceremonies: string[];
  travelArrangement: string;
}

export interface BookingRecord {
  id: string;
  userId: string;
  sourceTable: BookingSourceTable;
  customerEmail: string;
  fullName: string;
  phone: string;
  serviceName: string;
  servicePrice: number;
  bookingDate: string;
  timeSlot: string;
  notes: string;
  status: BookingStatus;
  confirmedAt: string | null;
  completedAt: string | null;
  createdAt: string;
  outstationMeta?: OutstationBookingMeta;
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
  confirmed_at?: string | null;
  completed_at?: string | null;
  created_at: string;
}

interface OutstationBookingRow extends BookingRow {
  base_price?: number | string | null;
  looks_count?: number | null;
  travel_allowance?: number | string | null;
  destination_city: string;
  approx_km?: string | null;
  distance_band: string;
  venue_address: string;
  ceremonies?: string[] | null;
  travel_arrangement: string;
}

function mapStudioRow(row: BookingRow): BookingRecord {
  return {
    id: row.id,
    userId: row.user_id,
    sourceTable: 'bookings',
    customerEmail: row.customer_email ?? '',
    fullName: row.full_name,
    phone: row.phone,
    serviceName: row.service_name,
    servicePrice: Number(row.service_price ?? 0),
    bookingDate: row.booking_date,
    timeSlot: row.time_slot,
    notes: row.notes ?? '',
    status: row.status,
    confirmedAt: row.confirmed_at ?? null,
    completedAt: row.completed_at ?? null,
    createdAt: row.created_at,
  };
}

function mapOutstationRow(row: OutstationBookingRow): BookingRecord {
  return {
    id: row.id,
    userId: row.user_id,
    sourceTable: 'outstation_bookings',
    customerEmail: row.customer_email ?? '',
    fullName: row.full_name,
    phone: row.phone,
    serviceName: row.service_name,
    servicePrice: Number(row.service_price ?? 0),
    bookingDate: row.booking_date,
    timeSlot: row.time_slot,
    notes: row.notes ?? '',
    status: row.status,
    confirmedAt: row.confirmed_at ?? null,
    completedAt: row.completed_at ?? null,
    createdAt: row.created_at,
    outstationMeta: {
      basePrice: Number(row.base_price ?? 0),
      looksCount: Number(row.looks_count ?? 1),
      travelAllowance: Number(row.travel_allowance ?? 0),
      destinationCity: row.destination_city,
      approxKm: row.approx_km ?? '',
      distanceBand: row.distance_band,
      venueAddress: row.venue_address,
      ceremonies: Array.isArray(row.ceremonies) ? row.ceremonies : [],
      travelArrangement: row.travel_arrangement,
    },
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
    const rawMsg = error?.message || '';
    if (/permission denied for table/i.test(rawMsg)) {
      throw new Error(
        'permission denied for table bookings — Please run the Supabase GRANT SQL script in Supabase SQL Editor so customers can save bookings.'
      );
    }
    throw new Error(rawMsg || 'Unable to save booking in Supabase.');
  }

  return mapStudioRow(data as BookingRow);
}

export interface CreateOutstationBookingInput {
  userId: string;
  customerEmail?: string;
  fullName: string;
  phone: string;
  service: StudioService;
  basePrice: number;
  looksCount: number;
  travelAllowance: number;
  estimatedTotal: number;
  destinationCity: string;
  approxKm: string;
  distanceBand: string;
  venueAddress: string;
  ceremonies: string[];
  travelArrangement: string;
  bookingDate: string;
  timeSlot: string;
  clientNotes: string;
  fallbackSerializedNotes: string;
}

export async function createOutstationBooking(
  input: CreateOutstationBookingInput
): Promise<BookingRecord> {
  const client = requireSupabase();
  const payload = {
    user_id: input.userId,
    customer_email: (input.customerEmail || '').trim().slice(0, 200),
    full_name: input.fullName.trim().slice(0, 120),
    phone: input.phone.trim().slice(0, 20),
    service_name: input.service.name.slice(0, 200),
    base_price: Math.max(0, Number(input.basePrice)),
    looks_count: Math.max(1, Math.round(input.looksCount)),
    travel_allowance: Math.max(0, Number(input.travelAllowance)),
    service_price: Math.max(0, Number(input.estimatedTotal)),
    destination_city: input.destinationCity.trim().slice(0, 120),
    approx_km: input.approxKm.trim().slice(0, 30),
    distance_band: input.distanceBand.trim().slice(0, 120),
    venue_address: input.venueAddress.trim().slice(0, 320),
    ceremonies: input.ceremonies,
    travel_arrangement: input.travelArrangement.trim().slice(0, 160),
    booking_date: input.bookingDate,
    time_slot: input.timeSlot,
    notes: input.clientNotes.trim().slice(0, 800),
    status: 'pending' as const,
  };

  const { data, error } = await client
    .from('outstation_bookings')
    .insert(payload)
    .select('*')
    .single();

  if (!error && data) {
    return mapOutstationRow(data as OutstationBookingRow);
  }

  // Graceful fallback if dedicated outstation_bookings table SQL / permissions have not been applied yet
  if (
    error &&
    /outstation_bookings|schema cache|does not exist|relation|permission denied/i.test(
      error.message || ''
    )
  ) {
    return createBooking({
      userId: input.userId,
      customerEmail: input.customerEmail,
      fullName: input.fullName,
      phone: input.phone,
      service: input.service,
      servicePriceOverride: input.estimatedTotal,
      bookingDate: input.bookingDate,
      timeSlot: input.timeSlot,
      notes: input.fallbackSerializedNotes,
    });
  }

  throw new Error(error?.message || 'Unable to save outstation appointment in Supabase.');
}

async function safeSelectOutstation(
  userId?: string
): Promise<BookingRecord[]> {
  const client = requireSupabase();
  try {
    const query = client
      .from('outstation_bookings')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(userId ? 100 : 500);
    const { data, error } = userId ? await query.eq('user_id', userId) : await query;
    if (error || !data) return [];
    return (data as OutstationBookingRow[]).map(mapOutstationRow);
  } catch {
    return [];
  }
}

export async function fetchUserBookings(userId: string): Promise<BookingRecord[]> {
  const client = requireSupabase();
  const [studioRes, outstationRows] = await Promise.all([
    client
      .from('bookings')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(100),
    safeSelectOutstation(userId),
  ]);

  if (studioRes.error) {
    throw new Error(studioRes.error.message || 'Unable to load bookings.');
  }

  const studioRows = ((studioRes.data ?? []) as BookingRow[]).map(mapStudioRow);
  return [...studioRows, ...outstationRows].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

export async function fetchAllBookings(): Promise<BookingRecord[]> {
  const client = requireSupabase();
  const [studioRes, outstationRows] = await Promise.all([
    client
      .from('bookings')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(500),
    safeSelectOutstation(),
  ]);

  if (studioRes.error) {
    throw new Error(studioRes.error.message || 'Unable to load all bookings.');
  }

  const studioRows = ((studioRes.data ?? []) as BookingRow[]).map(mapStudioRow);
  return [...studioRows, ...outstationRows].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

export interface ProfileRecord {
  id: string;
  email: string;
  fullName: string;
  role: string;
  createdAt: string;
}

export async function fetchAllProfiles(): Promise<ProfileRecord[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('profiles')
    .select('id, email, full_name, role, created_at')
    .order('created_at', { ascending: false })
    .limit(1000);

  if (error || !data) {
    return [];
  }

  return (
    data as Array<{
      id: string;
      email?: string | null;
      full_name?: string | null;
      role?: string | null;
      created_at?: string | null;
    }>
  ).map((row) => ({
    id: row.id,
    email: row.email ?? '',
    fullName: row.full_name ?? '',
    role: row.role ?? 'customer',
    createdAt: row.created_at ?? '',
  }));
}

export async function fetchCustomerEmailsMap(): Promise<Record<string, string>> {
  const profiles = await fetchAllProfiles();
  const map: Record<string, string> = {};
  for (const p of profiles) {
    if (p.id && p.email) {
      map[p.id] = p.email;
    }
  }
  return map;
}

export async function fetchCustomerEmailByUserId(userId: string): Promise<string> {
  const client = requireSupabase();
  try {
    const { data, error } = await client
      .from('profiles')
      .select('email')
      .eq('id', userId)
      .maybeSingle();
    if (error || !data) return '';
    return (data as { email?: string | null }).email ?? '';
  } catch {
    return '';
  }
}

export interface ReceptionLookupResult {
  bookingId: string;
  bookingCode: string;
  bookingKind: 'studio' | 'outstation';
  fullName: string;
  serviceName: string;
  servicePrice: number;
  bookingDate: string;
  timeSlot: string;
  status: BookingStatus;
  completedAt: string | null;
  createdAt: string;
  destinationCity: string;
  distanceBand: string;
  venueAddress: string;
  ceremonies: string[];
  looksCount: number;
  travelArrangement: string;
  notes: string;
}

export async function verifyBookingAtReception(
  rawCode: string
): Promise<ReceptionLookupResult | null> {
  const client = requireSupabase();
  const cleaned = rawCode.trim().replace(/^#/, '').replace(/^PB-/i, '').toLowerCase();
  if (!cleaned) {
    throw new Error('Please enter the customer Booking ID (e.g. 9A5AF405).');
  }

  const isFullUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(cleaned);
  const hexPrefix = cleaned.replace(/-/g, '').slice(0, 8);
  if (!isFullUuid && !/^[0-9a-f]{8}$/.test(hexPrefix)) {
    throw new Error('Enter the complete 8-character Booking ID (example: 9A5AF405) or full UUID.');
  }

  const { data, error } = await client.rpc('lookup_reception_booking', {
    p_code: cleaned,
  });

  if (!error) {
    const rows = (data ?? []) as Array<{
      booking_id: string;
      booking_code: string;
      booking_kind: 'studio' | 'outstation';
      full_name: string;
      service_name: string;
      service_price: number | string;
      booking_date: string;
      time_slot: string;
      status: BookingStatus;
      completed_at: string | null;
      created_at: string;
      destination_city: string | null;
      distance_band: string | null;
      venue_address: string | null;
      ceremonies: string[] | null;
      looks_count: number | null;
      travel_arrangement: string | null;
      notes: string | null;
    }>;

    if (rows.length === 0) return null;
    const r = rows[0];
    return {
      bookingId: r.booking_id,
      bookingCode: r.booking_code,
      bookingKind: r.booking_kind,
      fullName: r.full_name,
      serviceName: r.service_name,
      servicePrice: Number(r.service_price ?? 0),
      bookingDate: r.booking_date,
      timeSlot: r.time_slot,
      status: r.status,
      completedAt: r.completed_at ?? null,
      createdAt: r.created_at,
      destinationCity: r.destination_city ?? '',
      distanceBand: r.distance_band ?? '',
      venueAddress: r.venue_address ?? '',
      ceremonies: Array.isArray(r.ceremonies) ? r.ceremonies : [],
      looksCount: Number(r.looks_count ?? 1),
      travelArrangement: r.travel_arrangement ?? '',
      notes: r.notes ?? '',
    };
  }

  // Fallback if Owner is already logged in on this browser before SQL RPC is applied
  const direct = await fetchBookingByUniqueId(cleaned);
  if (!direct) return null;
  return {
    bookingId: direct.id,
    bookingCode: formatBookingCode(direct.id),
    bookingKind: direct.sourceTable === 'outstation_bookings' ? 'outstation' : 'studio',
    fullName: direct.fullName,
    serviceName: direct.serviceName,
    servicePrice: direct.servicePrice,
    bookingDate: direct.bookingDate,
    timeSlot: direct.timeSlot,
    status: direct.status,
    completedAt: direct.completedAt,
    createdAt: direct.createdAt,
    destinationCity: direct.outstationMeta?.destinationCity ?? '',
    distanceBand: direct.outstationMeta?.distanceBand ?? '',
    venueAddress: direct.outstationMeta?.venueAddress ?? '',
    ceremonies: direct.outstationMeta?.ceremonies ?? [],
    looksCount: direct.outstationMeta?.looksCount ?? 1,
    travelArrangement: direct.outstationMeta?.travelArrangement ?? '',
    notes: direct.notes,
  };
}

export async function fetchBookingByUniqueId(rawCode: string): Promise<BookingRecord | null> {
  const client = requireSupabase();
  const cleaned = rawCode.trim().replace(/^#/, '').replace(/^PB-/i, '').toLowerCase();
  if (!cleaned) return null;

  const isFullUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(cleaned);
  if (isFullUuid) {
    const { data, error } = await client
      .from('bookings')
      .select('*')
      .eq('id', cleaned)
      .maybeSingle();
    if (!error && data) return mapStudioRow(data as BookingRow);

    const outRes = await client
      .from('outstation_bookings')
      .select('*')
      .eq('id', cleaned)
      .maybeSingle();
    if (!outRes.error && outRes.data) return mapOutstationRow(outRes.data as OutstationBookingRow);
    return null;
  }

  const hexPrefix = cleaned.replace(/-/g, '').slice(0, 8);
  if (!/^[0-9a-f]{8}$/.test(hexPrefix)) {
    throw new Error('Please enter a valid 8-character Booking ID (e.g. 9A5AF405) or full UUID.');
  }

  const minUuid = `${hexPrefix}-0000-0000-0000-000000000000`;
  const maxUuid = `${hexPrefix}-ffff-ffff-ffff-ffffffffffff`;
  const { data, error } = await client
    .from('bookings')
    .select('*')
    .gte('id', minUuid)
    .lte('id', maxUuid)
    .limit(5);

  if (!error && data) {
    const exact = (data as BookingRow[]).find(
      (r) => formatBookingCode(r.id).toLowerCase() === hexPrefix
    );
    if (exact) return mapStudioRow(exact);
  }

  try {
    const outRes = await client
      .from('outstation_bookings')
      .select('*')
      .gte('id', minUuid)
      .lte('id', maxUuid)
      .limit(5);
    if (!outRes.error && outRes.data) {
      const exactOut = (outRes.data as OutstationBookingRow[]).find(
        (r) => formatBookingCode(r.id).toLowerCase() === hexPrefix
      );
      if (exactOut) return mapOutstationRow(exactOut);
    }
  } catch {
    // outstation_bookings table optional fallback
  }

  return null;
}

export async function fetchLiveServices(): Promise<StudioService[] | null> {
  const client = requireSupabase();
  try {
    const { data, error } = await client
      .from('services')
      .select('id, sort_order, category, name, price, description')
      .order('sort_order', { ascending: true })
      .limit(200);
    if (error || !data || data.length === 0) return null;
    return (
      data as Array<{
        id: string;
        sort_order: number;
        category: string;
        name: string;
        price: number | string;
        description: string;
      }>
    ).map((row) => ({
      id: row.id,
      number: Number(row.sort_order),
      category: row.category as StudioService['category'],
      name: row.name,
      price: Number(row.price ?? 0),
      description: row.description,
    }));
  } catch {
    return null;
  }
}

export async function updateBookingStatus(
  bookingId: string,
  status: BookingStatus,
  sourceTable: BookingSourceTable = 'bookings'
): Promise<{ confirmedAt: string | null; completedAt: string | null }> {
  const client = requireSupabase();
  const nowIso = new Date().toISOString();
  const nextConfirmedAt = status === 'confirmed' ? nowIso : undefined;
  const nextCompletedAt = status === 'completed' ? nowIso : null;

  const fullPayload: Record<string, unknown> = {
    status,
    completed_at: nextCompletedAt,
  };
  if (status === 'pending') {
    fullPayload.confirmed_at = null;
  } else if (nextConfirmedAt !== undefined) {
    fullPayload.confirmed_at = nextConfirmedAt;
  }

  let { error } = await client.from(sourceTable).update(fullPayload).eq('id', bookingId);

  if (error && /confirmed_at|completed_at/i.test(error.message || '')) {
    const partialPayload: Record<string, unknown> = { status };
    if (!/completed_at/i.test(error.message || '')) {
      partialPayload.completed_at = nextCompletedAt;
    }
    const retry = await client.from(sourceTable).update(partialPayload).eq('id', bookingId);
    error = retry.error;
  }

  if (error) {
    throw new Error(error.message || 'Unable to update booking status.');
  }

  return {
    confirmedAt: status === 'pending' ? null : nextConfirmedAt ?? null,
    completedAt: nextCompletedAt,
  };
}

export async function cancelOwnBooking(
  bookingId: string,
  sourceTable: BookingSourceTable = 'bookings'
): Promise<void> {
  const client = requireSupabase();
  const { error } = await client
    .from(sourceTable)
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
  stage?: 'received' | 'owner_confirmed';
}): Promise<{
  sent: boolean;
  configured?: boolean;
  message?: string;
  error?: string;
}> {
  if (!params.accessToken) {
    return { sent: false, configured: false, message: 'No active auth token.' };
  }

  const outMeta = params.booking.outstationMeta;
  const emailNotes = outMeta
    ? [
        '[OUTSTATION MARRIAGE BOOKING]',
        `Destination City: ${outMeta.destinationCity}${outMeta.approxKm ? ` (~${outMeta.approxKm} km)` : ''}`,
        `Distance Band: ${outMeta.distanceBand}`,
        `Venue Address: ${outMeta.venueAddress}`,
        `Ceremonies: ${outMeta.ceremonies.join(', ')}`,
        `Total Makeup Looks: ${outMeta.looksCount}`,
        `Travel & Stay: ${outMeta.travelArrangement}`,
        `Est. Travel Allowance: ₹${outMeta.travelAllowance.toLocaleString('en-IN')}`,
        params.booking.notes ? `Client Note: ${params.booking.notes}` : '',
      ]
        .filter(Boolean)
        .join('\n')
    : params.booking.notes;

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
        notes: emailNotes,
        recipientEmail: params.recipientEmail,
        stage: params.stage ?? 'received',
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
