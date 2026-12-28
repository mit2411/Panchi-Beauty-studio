import { FormEvent, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { CheckCircle2, Calendar, Clock, Phone, Copy, Check } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { createBooking, formatBookingCode } from '../lib/bookings';
import { STUDIO, TIME_SLOTS, formatINR, getTodayISO } from '../lib/constants';
import { SERVICES, getServicesByCategory } from '../lib/services';

export function BookingPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [searchParams] = useSearchParams();

  const initialServiceId = useMemo(() => {
    const requested = searchParams.get('service');
    if (requested && SERVICES.some((s) => s.id === requested)) {
      return requested;
    }
    return SERVICES[12].id;
  }, [searchParams]);

  const groupedServices = useMemo(() => getServicesByCategory(), []);
  const minDate = getTodayISO();

  const defaultName =
    (user?.user_metadata?.full_name as string | undefined) ||
    user?.email?.split('@')[0] ||
    '';

  const [fullName, setFullName] = useState(defaultName);
  const [phone, setPhone] = useState('');
  const [serviceId, setServiceId] = useState(initialServiceId);
  const [bookingDate, setBookingDate] = useState(minDate);
  const [timeSlot, setTimeSlot] = useState(TIME_SLOTS[2]);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [copiedPass, setCopiedPass] = useState(false);
  const [confirmedRef, setConfirmedRef] = useState<{
    id: string;
    serviceName: string;
    servicePrice: number;
    bookingDate: string;
    timeSlot: string;
  } | null>(null);

  const selectedService = useMemo(
    () => SERVICES.find((s) => s.id === serviceId) || SERVICES[0],
    [serviceId]
  );

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!user) {
      setErrorMsg('Please sign in to submit a booking.');
      return;
    }
    if (fullName.trim().length < 2) {
      setErrorMsg('Please enter your full name.');
      return;
    }
    if (!/^[0-9+\-\s()]{8,20}$/.test(phone.trim())) {
      setErrorMsg('Please enter a valid phone number (8–20 digits).');
      return;
    }
    if (bookingDate < minDate) {
      setErrorMsg('Please select today or a future date.');
      return;
    }

    setSubmitting(true);
    try {
      const saved = await createBooking({
        userId: user.id,
        fullName,
        phone,
        service: selectedService,
        bookingDate,
        timeSlot,
        notes,
      });

      setConfirmedRef({
        id: saved.id,
        serviceName: saved.serviceName,
        servicePrice: saved.servicePrice,
        bookingDate: saved.bookingDate,
        timeSlot: saved.timeSlot,
      });
      setNotes('');
      showToast('Booking request saved! Status: pending confirmation.', 'success');
    } catch (error) {
      const msg =
        error instanceof Error ? error.message : 'Unable to save booking. Please try again.';
      setErrorMsg(msg);
      showToast('Booking failed. Please try again.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const bookingCode = confirmedRef ? formatBookingCode(confirmedRef.id) : '';

  const copyBookingCode = () => {
    if (!bookingCode || !navigator.clipboard) return;
    navigator.clipboard.writeText(bookingCode).then(() => {
      setCopiedPass(true);
      showToast(`Booking ID ${bookingCode} copied!`, 'success');
      setTimeout(() => setCopiedPass(false), 2000);
    }).catch(() => {});
  };

  return (
    <div className="bg-[#FDFBF8] min-h-[80vh]">
      <section className="bg-[#FBF4F3] border-b border-[#E8DCD9]">
        <div className="max-w-5xl mx-auto px-5 sm:px-8 py-12 sm:py-14">
          <p className="text-xs font-medium tracking-[0.14em] uppercase text-[#A68246] mb-2">
            Appointment Request
          </p>
          <h1 className="font-serif text-4xl font-semibold text-[#261F1E] mb-2">
            Book an Appointment
          </h1>
          <p className="text-sm text-[#655553] max-w-xl">
            Reserve your preferred service and 30-minute time slot between 10:00 AM and 8:00 PM.
            You&apos;ll receive a Booking ID pass to show at studio reception.
          </p>
        </div>
      </section>

      <section className="max-w-5xl mx-auto px-5 sm:px-8 py-12 pb-20">
        {confirmedRef ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.98, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            className="bg-white border border-[#E8DCD9] rounded-xl p-8 sm:p-10 max-w-2xl mx-auto text-center space-y-5"
          >
            <div className="w-12 h-12 rounded-full bg-[#EDF4EF] text-[#356347] mx-auto flex items-center justify-center">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <h2 className="font-serif text-3xl font-semibold text-[#261F1E]">
              Appointment Request Received
            </h2>
            <p className="text-sm text-[#655553] leading-relaxed">
              Your booking is saved as <strong>Pending</strong>. Show this Booking ID or verify your
              User ID &amp; Password at our studio reception desk when you arrive.
            </p>
            <div className="bg-[#FBF4F3] border border-[#EFE6E3] rounded-lg p-5 text-left text-sm space-y-2.5">
              <div className="flex items-center justify-between gap-4 pb-2.5 border-b border-[#E8DCD9]">
                <span className="text-xs uppercase tracking-wider text-[#A68246] font-medium">
                  Reception Pass ID
                </span>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-base font-bold text-[#9E4B5A] tabular-nums tracking-wider">
                    {bookingCode}
                  </span>
                  <button
                    type="button"
                    onClick={copyBookingCode}
                    aria-label="Copy Booking ID"
                    className="p-1.5 rounded bg-white border border-[#E8DCD9] text-[#655553] hover:text-[#261F1E] cursor-pointer"
                  >
                    {copiedPass ? (
                      <Check className="w-3.5 h-3.5 text-[#356347]" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[#655553]">Service</span>
                <span className="font-medium text-[#261F1E] text-right">
                  {confirmedRef.serviceName}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[#655553]">Starting Price</span>
                <span className="font-medium text-[#261F1E] tabular-nums">
                  {formatINR(confirmedRef.servicePrice)} onwards
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[#655553]">Date &amp; Time</span>
                <span className="font-medium text-[#261F1E] tabular-nums">
                  {confirmedRef.bookingDate} · {confirmedRef.timeSlot}
                </span>
              </div>
              {user?.email && (
                <div className="flex justify-between gap-4">
                  <span className="text-[#655553]">Account ID</span>
                  <span className="text-xs text-[#261F1E]">{user.email}</span>
                </div>
              )}
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <Link
                to="/my-bookings"
                className="px-6 py-2.5 text-sm font-medium text-white bg-[#9E4B5A] rounded-md hover:bg-[#7F3845] transition-colors"
              >
                View My Bookings
              </Link>
              <button
                type="button"
                onClick={() => setConfirmedRef(null)}
                className="px-6 py-2.5 text-sm font-medium text-[#261F1E] bg-white border border-[#E8DCD9] rounded-md hover:bg-[#FBF4F3] transition-colors cursor-pointer"
              >
                Book Another Service
              </button>
            </div>
          </motion.div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <form
              onSubmit={handleSubmit}
              className="lg:col-span-8 bg-white border border-[#E8DCD9] rounded-xl p-6 sm:p-8 space-y-5"
            >
              {errorMsg && (
                <div
                  role="alert"
                  className="rounded-md border border-[#E6C5CB] bg-[#FDF4F5] px-4 py-3 text-xs text-[#7F3845]"
                >
                  {errorMsg}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label
                    htmlFor="booking-name"
                    className="block text-xs font-medium text-[#261F1E] mb-1.5"
                  >
                    Full Name *
                  </label>
                  <input
                    id="booking-name"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Your full name"
                    className="w-full px-3.5 py-2.5 text-sm rounded-md border border-[#E8DCD9] bg-[#FDFBF8] text-[#261F1E] focus:outline-none focus:border-[#9E4B5A]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="booking-phone"
                    className="block text-xs font-medium text-[#261F1E] mb-1.5"
                  >
                    Phone Number *
                  </label>
                  <input
                    id="booking-phone"
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="e.g. 9876543210"
                    className="w-full px-3.5 py-2.5 text-sm rounded-md border border-[#E8DCD9] bg-[#FDFBF8] text-[#261F1E] tabular-nums focus:outline-none focus:border-[#9E4B5A]"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="booking-service"
                  className="block text-xs font-medium text-[#261F1E] mb-1.5"
                >
                  Select Service *
                </label>
                <select
                  id="booking-service"
                  required
                  value={serviceId}
                  onChange={(e) => setServiceId(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-md border border-[#E8DCD9] bg-[#FDFBF8] text-[#261F1E] focus:outline-none focus:border-[#9E4B5A]"
                >
                  {groupedServices.map((group) => (
                    <optgroup key={group.category} label={group.category}>
                      {group.services.map((service) => (
                        <option key={service.id} value={service.id}>
                          {service.name} — {formatINR(service.price)} onwards
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label
                    htmlFor="booking-date"
                    className="block text-xs font-medium text-[#261F1E] mb-1.5"
                  >
                    Preferred Date *
                  </label>
                  <input
                    id="booking-date"
                    type="date"
                    required
                    min={minDate}
                    value={bookingDate}
                    onChange={(e) => setBookingDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm rounded-md border border-[#E8DCD9] bg-[#FDFBF8] text-[#261F1E] tabular-nums focus:outline-none focus:border-[#9E4B5A]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="booking-time"
                    className="block text-xs font-medium text-[#261F1E] mb-1.5"
                  >
                    Time Slot *
                  </label>
                  <select
                    id="booking-time"
                    required
                    value={timeSlot}
                    onChange={(e) => setTimeSlot(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm rounded-md border border-[#E8DCD9] bg-[#FDFBF8] text-[#261F1E] tabular-nums focus:outline-none focus:border-[#9E4B5A]"
                  >
                    {TIME_SLOTS.map((slot) => (
                      <option key={slot} value={slot}>
                        {slot}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="booking-notes"
                  className="block text-xs font-medium text-[#261F1E] mb-1.5"
                >
                  Notes (optional)
                </label>
                <textarea
                  id="booking-notes"
                  rows={3}
                  maxLength={600}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Share any special requests, bridal function timing, or preferred stylist notes..."
                  className="w-full px-3.5 py-2.5 text-sm rounded-md border border-[#E8DCD9] bg-[#FDFBF8] text-[#261F1E] focus:outline-none focus:border-[#9E4B5A] resize-y"
                />
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full sm:w-auto px-8 py-3 text-sm font-medium text-white bg-[#9E4B5A] rounded-md hover:bg-[#7F3845] transition-colors disabled:opacity-60 cursor-pointer"
                >
                  {submitting ? 'Submitting Request...' : 'Confirm Booking Request'}
                </button>
              </div>
            </form>

            <aside className="lg:col-span-4 bg-[#FBF4F3] border border-[#E8DCD9] rounded-xl p-6 space-y-5">
              <div>
                <p className="text-xs font-medium tracking-[0.12em] uppercase text-[#A68246] mb-1">
                  Booking Summary
                </p>
                <h2 className="font-serif text-xl font-semibold text-[#261F1E]">
                  {selectedService.name}
                </h2>
                <p className="text-xs text-[#655553] mt-1">{selectedService.category}</p>
              </div>

              <p className="text-xs text-[#655553] leading-relaxed">
                {selectedService.description}
              </p>

              <div className="pt-4 border-t border-[#E8DCD9] space-y-2.5 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-[#655553]">Estimated Price</span>
                  <span className="font-semibold text-[#261F1E] tabular-nums">
                    {formatINR(selectedService.price)} onwards
                  </span>
                </div>
                <div className="flex items-center gap-2 text-xs text-[#655553] tabular-nums">
                  <Calendar className="w-3.5 h-3.5 text-[#A68246]" />
                  <span>{bookingDate}</span>
                </div>
                <div className="flex items-center gap-2 text-xs text-[#655553] tabular-nums">
                  <Clock className="w-3.5 h-3.5 text-[#A68246]" />
                  <span>{timeSlot}</span>
                </div>
              </div>

              <div className="pt-4 border-t border-[#E8DCD9] text-xs text-[#655553] space-y-1.5">
                <p className="inline-flex items-center gap-1.5 font-medium text-[#261F1E]">
                  <Phone className="w-3.5 h-3.5 text-[#A68246]" />
                  <span>Need help choosing?</span>
                </p>
                <p className="tabular-nums">Call {STUDIO.phones.join(' · ')}</p>
              </div>
            </aside>
          </div>
        )}
      </section>
    </div>
  );
}
