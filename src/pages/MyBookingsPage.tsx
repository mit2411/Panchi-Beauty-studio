import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Calendar, Clock, ArrowRight, Copy, Check, CheckCircle2, MapPin, FileText } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import {
  BookingRecord,
  BookingSourceTable,
  cancelOwnBooking,
  fetchUserBookings,
  formatBookingCode,
} from '../lib/bookings';
import { formatINR } from '../lib/constants';
import { extractOutstationDetails } from '../lib/outstation';
import { InvoiceData, getInvoiceNumber, parseServiceItems } from '../lib/invoice';
import { InvoiceModal } from '../components/InvoiceModal';
import { StatusLabel } from '../components/StatusLabel';

export function MyBookingsPage() {
  const { user, authReady } = useAuth();
  const { showToast } = useToast();
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [invoiceModalData, setInvoiceModalData] = useState<InvoiceData | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  const loadBookings = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setErrorMsg('');
    try {
      const data = await fetchUserBookings(user.id);
      setBookings(data);
    } catch (error) {
      setErrorMsg(
        error instanceof Error
          ? error.message
          : 'Unable to load your bookings right now.'
      );
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (authReady && user) {
      loadBookings();
    }
  }, [authReady, user, loadBookings]);

  const activeBookings = useMemo(
    () => bookings.filter((b) => b.status === 'pending' || b.status === 'confirmed'),
    [bookings]
  );

  const completedBookings = useMemo(
    () => bookings.filter((b) => b.status === 'completed'),
    [bookings]
  );

  const cancelledBookings = useMemo(
    () => bookings.filter((b) => b.status === 'cancelled'),
    [bookings]
  );

  const handleCancel = async (bookingId: string, sourceTable: BookingSourceTable) => {
    setCancellingId(bookingId);
    try {
      await cancelOwnBooking(bookingId, sourceTable);
      setBookings((prev) =>
        prev.map((item) => (item.id === bookingId ? { ...item, status: 'cancelled' } : item))
      );
      showToast('Appointment cancelled.', 'info');
    } catch {
      showToast('Could not cancel appointment. Please try again.', 'error');
    } finally {
      setCancellingId(null);
    }
  };

  const handleCopyCode = (bookingId: string) => {
    const code = formatBookingCode(bookingId);
    if (!navigator.clipboard) return;
    navigator.clipboard
      .writeText(code)
      .then(() => {
        setCopiedId(bookingId);
        showToast(`Booking ID ${code} copied for shop reception!`, 'success');
        setTimeout(() => setCopiedId(null), 2000);
      })
      .catch(() => {});
  };

  const renderCard = (booking: BookingRecord, index: number) => {
    const code = formatBookingCode(booking.id);
    const isCompleted = booking.status === 'completed';
    const outstation = extractOutstationDetails(booking);
    return (
      <motion.article
        key={booking.id}
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{
          duration: 0.32,
          delay: Math.min(index * 0.05, 0.3),
          ease: [0.16, 1, 0.3, 1],
        }}
        className={`bg-white border rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-5 transition-colors shadow-2xs ${
          isCompleted
            ? 'border-[#ABEFC6] hover:border-[#16A34A]'
            : 'border-[#E7DCD6] hover:border-[#C7A76C]'
        }`}
      >
        <div className="space-y-1.5 flex-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#5F4F4D]">
            <StatusLabel status={booking.status} />
            {outstation.isOutstation && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-medium text-[#A68246]">Outstation Marriage</span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => handleCopyCode(booking.id)}
              className="inline-flex items-center gap-1.5 font-mono font-semibold text-[#8C3949] hover:text-[#6E2937] cursor-pointer tabular-nums"
              title="Copy Booking ID for shop reception"
            >
              <span>ID: {code}</span>
              {copiedId === booking.id ? (
                <Check className="w-3 h-3 text-[#16A34A]" />
              ) : (
                <Copy className="w-3 h-3" />
              )}
            </button>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              Booked{' '}
              {new Date(booking.createdAt).toLocaleDateString('en-IN', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
              })}
            </span>
          </div>
          {(() => {
            const items = booking.serviceName
              .split(' • ')
              .map((s) => s.trim())
              .filter(Boolean);
            return items.length > 1 ? (
              <div className="space-y-1">
                <h3 className="font-serif text-lg font-semibold text-[#241C1B]">
                  {items.length} Services Selected
                </h3>
                <ul className="text-xs text-[#4A3E3C] space-y-0.5 list-disc list-inside">
                  {items.map((svc, i) => (
                    <li key={`${svc}-${i}`}>{svc}</li>
                  ))}
                </ul>
              </div>
            ) : (
              <h3 className="font-serif text-xl font-semibold text-[#241C1B]">
                {booking.serviceName}
              </h3>
            );
          })()}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#5F4F4D] tabular-nums pt-0.5">
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-[#B08D57]" />
              {booking.bookingDate}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-[#B08D57]" />
              {booking.timeSlot}
            </span>
            <span>{booking.phone}</span>
          </div>
          {booking.status === 'pending' && (
            <p className="text-[11px] font-medium text-[#8C6825] pt-0.5">
              Waiting for Studio Owner confirm tick.
            </p>
          )}
          {booking.status === 'confirmed' && (
            <p className="text-[11px] font-medium text-[#1D4ED8] pt-0.5">
              Studio Owner ticked Confirmed ✓ — Ready for your scheduled visit.
            </p>
          )}
          {outstation.isOutstation ? (
            <div className="mt-2 rounded-lg border border-[#E5D5C5] bg-[#FAF7F2] px-3.5 py-2.5 text-xs text-[#4A3E3C] space-y-1">
              <p className="font-medium text-[#241C1B] inline-flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[#8C3949] shrink-0" />
                <span>
                  {outstation.city}
                  {outstation.distanceLabel ? ` · ${outstation.distanceLabel}` : ''}
                </span>
              </p>
              {outstation.venueAddress && (
                <p className="text-[#5F4F4D]">Venue: {outstation.venueAddress}</p>
              )}
              <p className="text-[#5F4F4D]">
                Ceremonies: {outstation.ceremonies.join(', ')} · {outstation.looksCount}{' '}
                {outstation.looksCount === 1 ? 'look' : 'looks'}
              </p>
              {outstation.customerNote && (
                <p className="text-[#5F4F4D] italic">Note: {outstation.customerNote}</p>
              )}
            </div>
          ) : (
            booking.notes && <p className="text-xs text-[#5F4F4D] pt-1">Note: {booking.notes}</p>
          )}
        </div>

        <div className="flex md:flex-col items-center md:items-end justify-between gap-2.5 shrink-0 pt-3 md:pt-0 border-t md:border-t-0 border-[#F2E9E6]">
          {!outstation.isOutstation && (
            <span className="text-base font-semibold text-[#241C1B] tabular-nums">
              {formatINR(booking.servicePrice)} onwards
            </span>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                setInvoiceModalData({
                  bookingId: booking.id,
                  bookingCode: code,
                  invoiceNumber: getInvoiceNumber(booking.id),
                  status: booking.status,
                  customerName: booking.fullName,
                  customerEmail: booking.customerEmail || user?.email,
                  phone: booking.phone,
                  bookingDate: booking.bookingDate,
                  timeSlot: booking.timeSlot,
                  createdAt: booking.createdAt,
                  confirmedAt: booking.confirmedAt,
                  completedAt: booking.completedAt,
                  isOutstation: outstation.isOutstation,
                  serviceNameRaw: booking.serviceName,
                  servicePriceTotal: booking.servicePrice,
                  items: parseServiceItems(
                    booking.serviceName,
                    booking.servicePrice,
                    outstation.isOutstation
                  ),
                  notes: outstation.isOutstation ? outstation.customerNote : booking.notes,
                  outstation: outstation.isOutstation
                    ? {
                        city: outstation.city,
                        distanceLabel: outstation.distanceLabel,
                        venueAddress: outstation.venueAddress,
                        ceremonies: outstation.ceremonies,
                        looksCount: outstation.looksCount,
                        travelArrangement: outstation.travelArrangement,
                      }
                    : undefined,
                })
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#241C1B] bg-[#F9F1F2] border border-[#C7A76C] rounded-md hover:bg-[#EFE2E4] transition-colors cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5 text-[#8C3949]" />
              <span>Invoice</span>
            </button>
            {(booking.status === 'pending' || booking.status === 'confirmed') && (
              <button
                type="button"
                disabled={cancellingId === booking.id}
                onClick={() => handleCancel(booking.id, booking.sourceTable)}
                className="px-3.5 py-1.5 text-xs font-medium text-[#8C3949] border border-[#E6C5CB] rounded-md hover:bg-[#FDF4F5] transition-colors disabled:opacity-60 cursor-pointer"
              >
                {cancellingId === booking.id ? 'Cancelling...' : 'Cancel Booking'}
              </button>
            )}
          </div>
        </div>
      </motion.article>
    );
  };

  return (
    <div className="bg-[#FAF7F2] min-h-[80vh]">
      <section className="bg-gradient-to-b from-[#F9F1F2] via-[#FAF7F2] to-[#FAF7F2] border-b border-[#E5D5C5]">
        <div className="max-w-5xl mx-auto px-5 sm:px-8 py-12 sm:py-14 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5 mb-2">
              <span className="w-6 h-px bg-[#B08D57]" />
              <p className="text-xs font-medium tracking-[0.16em] uppercase text-[#A68246]">
                Shop Reception Pass
              </p>
            </div>
            <h1 className="font-serif text-4xl font-semibold text-[#241C1B]">
              My Bookings
            </h1>
            {user?.email && (
              <p className="text-xs text-[#5F4F4D] mt-1">
                {user.email} · Show your Booking ID at studio reception when you visit
              </p>
            )}
          </div>
          <Link
            to="/booking"
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#8C3949] rounded-md hover:bg-[#6E2937] transition-colors whitespace-nowrap shadow-xs"
          >
            <span>New Appointment</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>

      <section className="max-w-5xl mx-auto px-5 sm:px-8 py-12 pb-20 space-y-10">
        {errorMsg && (
          <div
            role="alert"
            className="rounded-md border border-[#E6C5CB] bg-[#FDF4F5] px-4 py-3 text-sm text-[#6E2937]"
          >
            {errorMsg}
          </div>
        )}

        {loading ? (
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-28 rounded-xl bg-white border border-[#E7DCD6] animate-pulse"
              />
            ))}
          </div>
        ) : bookings.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            className="bg-white border border-[#E7DCD6] rounded-xl py-16 px-6 text-center shadow-2xs"
          >
            <h2 className="font-serif text-2xl font-semibold text-[#241C1B] mb-2">
              No appointments yet
            </h2>
            <p className="text-sm text-[#5F4F4D] mb-6 max-w-md mx-auto">
              You haven&apos;t booked a studio visit yet. Explore our services and reserve
              your preferred slot in seconds.
            </p>
            <Link
              to="/booking"
              className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-medium text-white bg-[#8C3949] rounded-md hover:bg-[#6E2937] transition-colors"
            >
              <span>Book Your First Appointment</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </motion.div>
        ) : (
          <>
            {activeBookings.length > 0 && (
              <div className="space-y-4">
                <h2 className="font-serif text-2xl font-semibold text-[#241C1B] border-b border-[#E7DCD6] pb-2">
                  Upcoming &amp; Active Appointments ({activeBookings.length})
                </h2>
                <div className="space-y-4">
                  {activeBookings.map((b, i) => renderCard(b, i))}
                </div>
              </div>
            )}

            {completedBookings.length > 0 && (
              <div className="space-y-4">
                <h2 className="inline-flex items-center gap-2 font-serif text-2xl font-semibold text-[#15803D] border-b border-[#ABEFC6] pb-2 w-full">
                  <CheckCircle2 className="w-5 h-5 text-[#16A34A]" />
                  <span>Completed Visits ({completedBookings.length})</span>
                </h2>
                <div className="space-y-4">
                  {completedBookings.map((b, i) => renderCard(b, i))}
                </div>
              </div>
            )}

            {cancelledBookings.length > 0 && (
              <div className="space-y-4">
                <h2 className="font-serif text-xl font-semibold text-[#5F4F4D] border-b border-[#E7DCD6] pb-2">
                  Cancelled ({cancelledBookings.length})
                </h2>
                <div className="space-y-4">
                  {cancelledBookings.map((b, i) => renderCard(b, i))}
                </div>
              </div>
            )}
          </>
        )}
      </section>

      <InvoiceModal invoice={invoiceModalData} onClose={() => setInvoiceModalData(null)} />
    </div>
  );
}
