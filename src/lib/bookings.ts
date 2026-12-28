import { BookingStatus } from './constants';
import { requireSupabase } from './supabase';
import { StudioService } from './services';

export interface BookingRecord {
  id: string;
  userId: string;
  fullName: string;
  phone: string;
  serviceName: string;
  servicePrice: number;
  bookingDate: string;
  timeSlot: string;
  notes: string;
  status: BookingStatus;
  createdAt: string;
}

interface BookingRow {
  id: string;
  user_id: string;
  full_name: string;
  phone: string;
  service_name: string;
  service_price: number | string;
  booking_date: string;
  time_slot: string;
  notes: string | null;
  status: BookingStatus;
  created_at: string;
}

function mapRow(row: BookingRow): BookingRecord {
  return {
    id: row.id,
    userId: row.user_id,
    fullName: row.full_name,
    phone: row.phone,
    serviceName: row.service_name,
    servicePrice: Number(row.service_price ?? 0),
    bookingDate: row.booking_date,
    timeSlot: row.time_slot,
    notes: row.notes ?? '',
    status: row.status,
    createdAt: row.created_at,
  };
}

export interface CreateBookingInput {
  userId: string;
  fullName: string;
  phone: string;
  service: StudioService;
  bookingDate: string;
  timeSlot: string;
  notes: string;
}

export async function createBooking(input: CreateBookingInput): Promise<BookingRecord> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('bookings')
    .insert({
      user_id: input.userId,
      full_name: input.fullName.trim().slice(0, 120),
      phone: input.phone.trim().slice(0, 20),
      service_name: input.service.name.slice(0, 200),
      service_price: Number(input.service.price),
      booking_date: input.bookingDate,
      time_slot: input.timeSlot,
      notes: input.notes.trim().slice(0, 600),
      status: 'pending',
    })
    .select('*')
    .single();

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

export async function updateBookingStatus(
  bookingId: string,
  status: BookingStatus
): Promise<void> {
  const client = requireSupabase();
  const { error } = await client
    .from('bookings')
    .update({ status })
    .eq('id', bookingId);

  if (error) {
    throw new Error(error.message || 'Unable to update booking status.');
  }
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
