import {
  Timestamp,
  addDoc,
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { BookingStatus } from './constants';
import { StudioService } from './services';

export interface BookingRecord {
  id: string;
  userId: string;
  userEmail: string;
  fullName: string;
  phone: string;
  serviceId: string;
  serviceName: string;
  serviceCategory: string;
  servicePrice: number;
  bookingDate: string;
  timeSlot: string;
  notes: string;
  status: BookingStatus;
  createdAt: Date | null;
  updatedAt: Date | null;
}

function toDate(value: unknown): Date | null {
  if (!value) return null;
  if (value instanceof Timestamp) return value.toDate();
  if (typeof value === 'object' && 'seconds' in (value as Record<string, unknown>)) {
    const sec = Number((value as Record<string, unknown>).seconds);
    if (!Number.isNaN(sec)) return new Date(sec * 1000);
  }
  return null;
}

function mapBookingDoc(id: string, data: Record<string, unknown>): BookingRecord {
  return {
    id,
    userId: String(data.userId ?? ''),
    userEmail: String(data.userEmail ?? ''),
    fullName: String(data.fullName ?? ''),
    phone: String(data.phone ?? ''),
    serviceId: String(data.serviceId ?? ''),
    serviceName: String(data.serviceName ?? ''),
    serviceCategory: String(data.serviceCategory ?? ''),
    servicePrice: Number(data.servicePrice ?? 0),
    bookingDate: String(data.bookingDate ?? ''),
    timeSlot: String(data.timeSlot ?? ''),
    notes: String(data.notes ?? ''),
    status: (data.status as BookingStatus) || 'pending',
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
  };
}

export interface CreateBookingInput {
  userId: string;
  userEmail: string;
  fullName: string;
  phone: string;
  service: StudioService;
  bookingDate: string;
  timeSlot: string;
  notes: string;
}

export async function createBooking(input: CreateBookingInput): Promise<string> {
  const path = 'bookings';
  try {
    const docRef = await addDoc(collection(db, path), {
      userId: input.userId,
      userEmail: input.userEmail.trim().slice(0, 200),
      fullName: input.fullName.trim().slice(0, 120),
      phone: input.phone.trim().slice(0, 20),
      serviceId: input.service.id,
      serviceName: input.service.name.slice(0, 200),
      serviceCategory: input.service.category.slice(0, 100),
      servicePrice: Number(input.service.price),
      bookingDate: input.bookingDate,
      timeSlot: input.timeSlot,
      notes: input.notes.trim().slice(0, 600),
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchUserBookings(userId: string): Promise<BookingRecord[]> {
  const path = 'bookings';
  try {
    const q = query(
      collection(db, path),
      where('userId', '==', userId),
      limit(100)
    );
    const snapshot = await getDocs(q);
    const list = snapshot.docs.map((item) =>
      mapBookingDoc(item.id, item.data() as Record<string, unknown>)
    );
    list.sort((a, b) => {
      const aTime = a.createdAt ? a.createdAt.getTime() : 0;
      const bTime = b.createdAt ? b.createdAt.getTime() : 0;
      return bTime - aTime;
    });
    return list;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAllBookings(): Promise<BookingRecord[]> {
  const path = 'bookings';
  try {
    const q = query(
      collection(db, path),
      orderBy('createdAt', 'desc'),
      limit(250)
    );
    const snapshot = await getDocs(q);
    return snapshot.docs.map((item) =>
      mapBookingDoc(item.id, item.data() as Record<string, unknown>)
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateBookingStatus(
  bookingId: string,
  status: BookingStatus
): Promise<void> {
  const path = `bookings/${bookingId}`;
  try {
    await updateDoc(doc(db, 'bookings', bookingId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function cancelOwnBooking(bookingId: string): Promise<void> {
  const path = `bookings/${bookingId}`;
  try {
    await updateDoc(doc(db, 'bookings', bookingId), {
      status: 'cancelled',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
