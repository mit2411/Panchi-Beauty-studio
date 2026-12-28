import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, Clock, ArrowRight } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { BookingRecord, cancelOwnBooking, fetchUserBookings } from '../lib/bookings';
import { formatINR } from '../lib/constants';
import { StatusLabel } from '../components/StatusLabel';

export function MyBookingsPage() {
  const { user, authReady } = useAuth();
  const { showToast } = useToast();
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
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

  const handleCancel = async (bookingId: string) => {
    setCancellingId(bookingId);
    try {
      await cancelOwnBooking(bookingId);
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

  return (
    <div className="bg-[#FDFBF8] min-h-[80vh]">
      <section className="bg-[#FBF4F3] border-b border-[#E8DCD9]">
        <div className="max-w-5xl mx-auto px-5 sm:px-8 py-12 sm:py-14 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium tracking-[0.14em] uppercase text-[#A68246] mb-2">
              Your Schedule
            </p>
            <h1 className="font-serif text-4xl font-semibold text-[#261F1E]">
              My Bookings
            </h1>
            {user?.email && (
              <p className="text-xs text-[#655553] mt-1">{user.email}</p>
            )}
          </div>
          <Link
            to="/booking"
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#9E4B5A] rounded-md hover:bg-[#7F3845] transition-colors whitespace-nowrap"
          >
            <span>New Appointment</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>

      <section className="max-w-5xl mx-auto px-5 sm:px-8 py-12 pb-20">
        {errorMsg && (
          <div
            role="alert"
            className="mb-6 rounded-md border border-[#E6C5CB] bg-[#FDF4F5] px-4 py-3 text-sm text-[#7F3845]"
          >
            {errorMsg}
          </div>
        )}

        {loading ? (
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-28 rounded-xl bg-white border border-[#E8DCD9] animate-pulse"
              />
            ))}
          </div>
        ) : bookings.length === 0 ? (
          <div className="bg-white border border-[#E8DCD9] rounded-xl py-16 px-6 text-center">
            <h2 className="font-serif text-2xl font-semibold text-[#261F1E] mb-2">
              No appointments yet
            </h2>
            <p className="text-sm text-[#655553] mb-6 max-w-md mx-auto">
              You haven&apos;t booked a studio visit yet. Explore our services and reserve
              your preferred slot in seconds.
            </p>
            <Link
              to="/booking"
              className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-medium text-white bg-[#9E4B5A] rounded-md hover:bg-[#7F3845] transition-colors"
            >
              <span>Book Your First Appointment</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {bookings.map((booking) => (
              <article
                key={booking.id}
                className="bg-white border border-[#E8DCD9] rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-5"
              >
                <div className="space-y-1.5 flex-1">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#655553]">
                    <StatusLabel status={booking.status} />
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
                  <h2 className="font-serif text-xl font-semibold text-[#261F1E]">
                    {booking.serviceName}
                  </h2>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#655553] tabular-nums pt-0.5">
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-[#A68246]" />
                      {booking.bookingDate}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-[#A68246]" />
                      {booking.timeSlot}
                    </span>
                    <span>{booking.phone}</span>
                  </div>
                  {booking.notes && (
                    <p className="text-xs text-[#655553] pt-1">
                      Note: {booking.notes}
                    </p>
                  )}
                </div>

                <div className="flex md:flex-col items-center md:items-end justify-between gap-3 shrink-0 pt-3 md:pt-0 border-t md:border-t-0 border-[#F2E9E6]">
                  <span className="text-base font-semibold text-[#261F1E] tabular-nums">
                    {formatINR(booking.servicePrice)} onwards
                  </span>
                  {(booking.status === 'pending' || booking.status === 'confirmed') && (
                    <button
                      type="button"
                      disabled={cancellingId === booking.id}
                      onClick={() => handleCancel(booking.id)}
                      className="px-3.5 py-1.5 text-xs font-medium text-[#9E4B5A] border border-[#E6C5CB] rounded-md hover:bg-[#FDF4F5] transition-colors disabled:opacity-60 cursor-pointer"
                    >
                      {cancellingId === booking.id ? 'Cancelling...' : 'Cancel Booking'}
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
