import { FormEvent, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { CheckCircle2, Calendar, Clock, Phone, Copy, Check, Mail } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import {
  createBooking,
  formatBookingCode,
  sendBookingConfirmationEmail,
} from '../lib/bookings';
import { STUDIO, TIME_SLOTS, formatINR, getTodayISO } from '../lib/constants';
import { SERVICES, getServicesByCategory } from '../lib/services';

export function BookingPage() {
  const { user, session } = useAuth();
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
    emailSent: boolean;
    emailNote?: string;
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
        customerEmail: user.email,
        fullName,
        phone,
        service: selectedService,
        bookingDate,
        timeSlot,
        notes,
      });

      const emailResult = await sendBookingConfirmationEmail({
        accessToken: session?.access_token,
        booking: saved,
        recipientEmail: user.email,
      });

      setConfirmedRef({
        id: saved.id,
        serviceName: saved.serviceName,
        servicePrice: saved.servicePrice,
        bookingDate: saved.bookingDate,
        timeSlot: saved.timeSlot,
        emailSent: emailResult.sent,
        emailNote: emailResult.sent
          ? `Confirmation email sent to ${user.email}`
          : undefined,
      });
      setNotes('');
      showToast(
        emailResult.sent
          ? 'Booking confirmed! Confirmation email sent to your inbox.'
          : 'Booking confirmed! Show your Booking ID at studio reception.',
        'success'
      );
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
    <div className="bg-[#FAF7F2] min-h-[80vh]">
      <section className="bg-gradient-to-b from-[#F9F1F2] via-[#FAF7F2] to-[#FAF7F2] border-b border-[#E5D5C5]">
        <div className="max-w-5xl mx-auto px-5 sm:px-8 py-12 sm:py-14">
          <div className="flex items-center gap-2.5 mb-2">
            <span className="w-6 h-px bg-[#B08D57]" />
            <p className="text-xs font-medium tracking-[0.16em] uppercase text-[#A68246]">
              Appointment Request
            </p>
          </div>
          <h1 className="font-serif text-4xl font-semibold text-[#241C1B] mb-2">
            Book an Appointment
          </h1>
          <p className="text-sm text-[#5F4F4D] max-w-xl">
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
            className="bg-white border border-[#E5D5C5] rounded-xl p-8 sm:p-10 max-w-2xl mx-auto text-center space-y-5 shadow-xs"
          >
            <div className="w-12 h-12 rounded-full bg-[#EDF4EF] text-[#356347] mx-auto flex items-center justify-center">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <h2 className="font-serif text-3xl font-semibold text-[#241C1B]">
              Booking Confirmed
            </h2>
            <p className="text-sm text-[#5F4F4D] leading-relaxed">
              Your appointment is saved in our system. Show this Booking ID at our studio
              reception desk when you arrive.
            </p>
            {confirmedRef.emailSent && confirmedRef.emailNote && (
              <div className="inline-flex items-center gap-2 rounded-md border border-[#ABEFC6] bg-[#ECFDF3] px-3.5 py-2 text-xs font-medium text-[#15803D]">
                <Mail className="w-3.5 h-3.5 shrink-0" />
                <span>{confirmedRef.emailNote}</span>
              </div>
            )}
            <div className="bg-[#F9F1F2] border border-[#E5D5C5] rounded-lg p-5 text-left text-sm space-y-2.5">
              <div className="flex items-center justify-between gap-4 pb-2.5 border-b border-[#E7DCD6]">
                <span className="text-xs uppercase tracking-wider text-[#A68246] font-medium">
                  Reception Pass ID
                </span>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-base font-bold text-[#8C3949] tabular-nums tracking-wider">
                    {bookingCode}
                  </span>
                  <button
                    type="button"
                    onClick={copyBookingCode}
                    aria-label="Copy Booking ID"
                    className="p-1.5 rounded bg-white border border-[#E7DCD6] text-[#5F4F4D] hover:text-[#241C1B] cursor-pointer"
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
                <span className="text-[#5F4F4D]">Service</span>
                <span className="font-medium text-[#241C1B] text-right">
                  {confirmedRef.serviceName}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[#5F4F4D]">Starting Price</span>
                <span className="font-medium text-[#241C1B] tabular-nums">
                  {formatINR(confirmedRef.servicePrice)} onwards
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[#5F4F4D]">Date &amp; Time</span>
                <span className="font-medium text-[#241C1B] tabular-nums">
                  {confirmedRef.bookingDate} · {confirmedRef.timeSlot}
                </span>
              </div>
              {user?.email && (
                <div className="flex justify-between gap-4">
                  <span className="text-[#5F4F4D]">Account ID</span>
                  <span className="text-xs text-[#241C1B]">{user.email}</span>
                </div>
              )}
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <Link
                to="/my-bookings"
                className="px-6 py-2.5 text-sm font-medium text-white bg-[#8C3949] rounded-md hover:bg-[#6E2937] transition-colors"
              >
                View My Bookings
              </Link>
              <button
                type="button"
                onClick={() => setConfirmedRef(null)}
                className="px-6 py-2.5 text-sm font-medium text-[#241C1B] bg-white border border-[#D9C49C] rounded-md hover:bg-[#F9F1F2] transition-colors cursor-pointer"
              >
                Book Another Service
              </button>
            </div>
          </motion.div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <form
              onSubmit={handleSubmit}
              className="lg:col-span-8 bg-white border border-[#E7DCD6] rounded-xl p-6 sm:p-8 space-y-5 shadow-2xs"
            >
              {errorMsg && (
                <div
                  role="alert"
                  className="rounded-md border border-[#E6C5CB] bg-[#FDF4F5] px-4 py-3 text-xs text-[#6E2937]"
                >
                  {errorMsg}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label
                    htmlFor="booking-name"
                    className="block text-xs font-medium text-[#241C1B] mb-1.5"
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
                    className="w-full px-3.5 py-2.5 text-sm rounded-md border border-[#E7DCD6] bg-[#FAF7F2] text-[#241C1B] focus:outline-none focus:border-[#8C3949]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="booking-phone"
                    className="block text-xs font-medium text-[#241C1B] mb-1.5"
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
                    className="w-full px-3.5 py-2.5 text-sm rounded-md border border-[#E7DCD6] bg-[#FAF7F2] text-[#241C1B] tabular-nums focus:outline-none focus:border-[#8C3949]"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="booking-service"
                  className="block text-xs font-medium text-[#241C1B] mb-1.5"
                >
                  Select Service *
                </label>
                <select
                  id="booking-service"
                  required
                  value={serviceId}
                  onChange={(e) => setServiceId(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-md border border-[#E7DCD6] bg-[#FAF7F2] text-[#241C1B] focus:outline-none focus:border-[#8C3949]"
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
                    className="block text-xs font-medium text-[#241C1B] mb-1.5"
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
                    className="w-full px-3.5 py-2.5 text-sm rounded-md border border-[#E7DCD6] bg-[#FAF7F2] text-[#241C1B] tabular-nums focus:outline-none focus:border-[#8C3949]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="booking-time"
                    className="block text-xs font-medium text-[#241C1B] mb-1.5"
                  >
                    Time Slot *
                  </label>
                  <select
                    id="booking-time"
                    required
                    value={timeSlot}
                    onChange={(e) => setTimeSlot(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm rounded-md border border-[#E7DCD6] bg-[#FAF7F2] text-[#241C1B] tabular-nums focus:outline-none focus:border-[#8C3949]"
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
                  className="block text-xs font-medium text-[#241C1B] mb-1.5"
                >
                  Notes (optional)
                </label>
                <textarea
                  id="booking-notes"
                  rows={3}
                  maxLength={600}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Share any special requests, event timing, or preferred stylist notes..."
                  className="w-full px-3.5 py-2.5 text-sm rounded-md border border-[#E7DCD6] bg-[#FAF7F2] text-[#241C1B] focus:outline-none focus:border-[#8C3949] resize-y"
                />
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full sm:w-auto px-8 py-3 text-sm font-medium text-white bg-[#8C3949] rounded-md hover:bg-[#6E2937] transition-colors disabled:opacity-60 cursor-pointer shadow-xs"
                >
                  {submitting ? 'Submitting Request...' : 'Confirm Booking Request'}
                </button>
              </div>
            </form>

            <aside className="lg:col-span-4 bg-[#F9F1F2] border border-[#E5D5C5] rounded-xl p-6 space-y-5 shadow-2xs">
              <div>
                <p className="text-xs font-medium tracking-[0.14em] uppercase text-[#A68246] mb-1">
                  Booking Summary
                </p>
                <h2 className="font-serif text-xl font-semibold text-[#241C1B]">
                  {selectedService.name}
                </h2>
                <p className="text-xs text-[#5F4F4D] mt-1">{selectedService.category}</p>
              </div>

              <p className="text-xs text-[#5F4F4D] leading-relaxed">
                {selectedService.description}
              </p>

              <div className="pt-4 border-t border-[#E5D5C5] space-y-2.5 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-[#5F4F4D]">Estimated Price</span>
                  <span className="font-semibold text-[#241C1B] tabular-nums">
                    {formatINR(selectedService.price)} onwards
                  </span>
                </div>
                <div className="flex items-center gap-2 text-xs text-[#5F4F4D] tabular-nums">
                  <Calendar className="w-3.5 h-3.5 text-[#B08D57]" />
                  <span>{bookingDate}</span>
                </div>
                <div className="flex items-center gap-2 text-xs text-[#5F4F4D] tabular-nums">
                  <Clock className="w-3.5 h-3.5 text-[#B08D57]" />
                  <span>{timeSlot}</span>
                </div>
              </div>

              <div className="pt-4 border-t border-[#E5D5C5] text-xs text-[#5F4F4D] space-y-1.5">
                <p className="inline-flex items-center gap-1.5 font-medium text-[#241C1B]">
                  <Phone className="w-3.5 h-3.5 text-[#B08D57]" />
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
