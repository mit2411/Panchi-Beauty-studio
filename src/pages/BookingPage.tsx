import { FormEvent, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  CheckCircle2,
  Calendar,
  Clock,
  Phone,
  Copy,
  Check,
  Mail,
  MapPin,
  Sparkles,
  Users,
  Navigation,
  Minus,
  Plus,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import {
  createBooking,
  createOutstationBooking,
  formatBookingCode,
  sendBookingConfirmationEmail,
} from '../lib/bookings';
import { STUDIO, TIME_SLOTS, formatINR, getTodayISO } from '../lib/constants';
import { SERVICES, getServicesByCategory } from '../lib/services';
import {
  DISTANCE_TIERS,
  DistanceTierId,
  EXTRA_LOOK_UNIT_PRICE,
  MARRIAGE_CEREMONIES,
  TRAVEL_ARRANGEMENTS,
  TravelArrangementId,
  calculateOutstationEstimate,
  extractOutstationDetails,
  serializeOutstationNotes,
} from '../lib/outstation';
import { StatusLabel } from '../components/StatusLabel';

type BookingMode = 'studio' | 'outstation';

export function BookingPage({ defaultMode }: { defaultMode?: BookingMode } = {}) {
  const { user, session } = useAuth();
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialMode: BookingMode =
    searchParams.get('mode') === 'outstation' || defaultMode === 'outstation'
      ? 'outstation'
      : 'studio';

  const initialServiceId = useMemo(() => {
    const requested = searchParams.get('service');
    if (requested && SERVICES.some((s) => s.id === requested)) {
      return requested;
    }
    return 'luxe-glam-up-makeup-women';
  }, [searchParams]);

  const groupedServices = useMemo(() => getServicesByCategory(), []);
  const makeupServices = useMemo(
    () => SERVICES.filter((s) => s.category === 'Makeup'),
    []
  );
  const minDate = getTodayISO();

  const defaultName =
    (user?.user_metadata?.full_name as string | undefined) ||
    user?.email?.split('@')[0] ||
    '';

  const [mode, setMode] = useState<BookingMode>(initialMode);
  const [fullName, setFullName] = useState(defaultName);
  const [phone, setPhone] = useState('');
  const [serviceId, setServiceId] = useState(initialServiceId);
  const [bookingDate, setBookingDate] = useState(minDate);
  const [timeSlot, setTimeSlot] = useState(TIME_SLOTS[2]);
  const [notes, setNotes] = useState('');

  // Long-distance / outstation marriage fields
  const [destCity, setDestCity] = useState('');
  const [distanceTierId, setDistanceTierId] = useState<DistanceTierId>('regional_150');
  const [approxKm, setApproxKm] = useState('');
  const [venueAddress, setVenueAddress] = useState('');
  const [ceremonies, setCeremonies] = useState<string[]>(['Wedding Ceremony']);
  const [looksCount, setLooksCount] = useState<number>(1);
  const [travelArrangement, setTravelArrangement] =
    useState<TravelArrangementId>('host_arranges');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [copiedPass, setCopiedPass] = useState(false);
  const [confirmedRef, setConfirmedRef] = useState<{
    id: string;
    serviceName: string;
    servicePrice: number;
    bookingDate: string;
    timeSlot: string;
    notes: string;
    outstationMeta?: {
      destinationCity: string;
      approxKm: string;
      distanceBand: string;
      venueAddress: string;
      ceremonies: string[];
      looksCount: number;
      travelArrangement: string;
      travelAllowance: number;
    };
    emailSent: boolean;
    emailNote?: string;
  } | null>(null);

  useEffect(() => {
    const paramMode = searchParams.get('mode');
    if (paramMode === 'outstation') {
      setMode('outstation');
    } else if (paramMode === 'studio') {
      setMode('studio');
    }
  }, [searchParams]);

  const handleModeSwitch = (nextMode: BookingMode) => {
    setMode(nextMode);
    setErrorMsg('');
    const nextParams = new URLSearchParams(searchParams);
    if (nextMode === 'outstation') {
      nextParams.set('mode', 'outstation');
      if (!makeupServices.some((s) => s.id === serviceId)) {
        setServiceId('luxe-glam-up-makeup-women');
      }
    } else {
      nextParams.delete('mode');
    }
    setSearchParams(nextParams, { replace: true });
  };

  const selectedService = useMemo(
    () => SERVICES.find((s) => s.id === serviceId) || SERVICES[0],
    [serviceId]
  );

  const outstationEstimate = useMemo(
    () => calculateOutstationEstimate(selectedService.price, looksCount, distanceTierId),
    [selectedService.price, looksCount, distanceTierId]
  );

  const toggleCeremony = (ceremony: string) => {
    setCeremonies((prev) =>
      prev.includes(ceremony)
        ? prev.length > 1
          ? prev.filter((item) => item !== ceremony)
          : prev
        : [...prev, ceremony]
    );
  };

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
      let saved;
      if (mode === 'outstation') {
        if (destCity.trim().length < 2) {
          setErrorMsg('Please enter the destination city or town for the marriage venue.');
          setSubmitting(false);
          return;
        }
        if (venueAddress.trim().length < 5) {
          setErrorMsg('Please enter the wedding venue / hotel / banquet address.');
          setSubmitting(false);
          return;
        }
        if (ceremonies.length === 0) {
          setErrorMsg('Please select at least one wedding ceremony.');
          setSubmitting(false);
          return;
        }

        const fallbackNotes = serializeOutstationNotes({
          city: destCity,
          approxKm,
          tierId: distanceTierId,
          venueAddress,
          ceremonies,
          looksCount,
          travelArrangement,
          estimatedTotal: outstationEstimate.totalEstimate,
          travelAllowance: outstationEstimate.travelAllowance,
          customerNote: notes,
        });

        const travelLabel =
          TRAVEL_ARRANGEMENTS.find((t) => t.id === travelArrangement)?.label ||
          TRAVEL_ARRANGEMENTS[0].label;

        saved = await createOutstationBooking({
          userId: user.id,
          customerEmail: user.email,
          fullName,
          phone,
          service: selectedService,
          basePrice: selectedService.price,
          looksCount,
          travelAllowance: outstationEstimate.travelAllowance,
          estimatedTotal: outstationEstimate.totalEstimate,
          destinationCity: destCity,
          approxKm,
          distanceBand: outstationEstimate.tier.label,
          venueAddress,
          ceremonies,
          travelArrangement: travelLabel,
          bookingDate,
          timeSlot,
          clientNotes: notes,
          fallbackSerializedNotes: fallbackNotes,
        });
      } else {
        saved = await createBooking({
          userId: user.id,
          customerEmail: user.email,
          fullName,
          phone,
          service: selectedService,
          bookingDate,
          timeSlot,
          notes,
        });
      }

      const emailResult = await sendBookingConfirmationEmail({
        accessToken: session?.access_token,
        booking: saved,
        recipientEmail: user.email,
        stage: 'received',
      });

      setConfirmedRef({
        id: saved.id,
        serviceName: saved.serviceName,
        servicePrice: saved.servicePrice,
        bookingDate: saved.bookingDate,
        timeSlot: saved.timeSlot,
        notes: saved.notes,
        outstationMeta: saved.outstationMeta,
        emailSent: emailResult.sent,
        emailNote: emailResult.sent
          ? `Booking details emailed to ${user.email}`
          : undefined,
      });
      setNotes('');
      showToast(
        emailResult.sent
          ? 'Booking submitted! Details sent to your email — waiting for Owner confirm tick.'
          : 'Booking submitted! Waiting for Owner confirm tick.',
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
  const confirmedOutstation = confirmedRef
    ? extractOutstationDetails(confirmedRef)
    : null;

  const copyBookingCode = () => {
    if (!bookingCode || !navigator.clipboard) return;
    navigator.clipboard
      .writeText(bookingCode)
      .then(() => {
        setCopiedPass(true);
        showToast(`Booking ID ${bookingCode} copied!`, 'success');
        setTimeout(() => setCopiedPass(false), 2000);
      })
      .catch(() => {});
  };

  return (
    <div className="bg-[#FAF7F2] min-h-[80vh]">
      <section className="bg-gradient-to-b from-[#F9F1F2] via-[#FAF7F2] to-[#FAF7F2] border-b border-[#E5D5C5]">
        <div className="max-w-5xl mx-auto px-5 sm:px-8 py-12 sm:py-14 space-y-6">
          <div>
            <div className="flex items-center gap-2.5 mb-2">
              <span className="w-6 h-px bg-[#B08D57]" />
              <p className="text-xs font-medium tracking-[0.16em] uppercase text-[#A68246]">
                {mode === 'outstation'
                  ? 'Destination & Outstation Marriage Team'
                  : 'Appointment Request'}
              </p>
            </div>
            <h1 className="font-serif text-4xl font-semibold text-[#241C1B] mb-2">
              {mode === 'outstation'
                ? 'Book Long-Distance Marriage Makeup'
                : 'Book an Appointment'}
            </h1>
            <p className="text-sm text-[#5F4F4D] max-w-2xl">
              {mode === 'outstation'
                ? 'Our makeup artists travel from Godhra to your marriage city or destination venue. Share your venue city, wedding ceremonies, and schedule for an instant confirmed request.'
                : "Reserve your preferred service and 30-minute time slot between 10:00 AM and 8:00 PM. You'll receive a Booking ID pass to show at studio reception."}
            </p>
          </div>

          {/* Mode Selector Tabs */}
          <div
            role="tablist"
            aria-label="Booking type"
            className="inline-flex flex-wrap gap-1.5 p-1 bg-white border border-[#E5D5C5] rounded-lg shadow-2xs"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'studio'}
              onClick={() => handleModeSwitch('studio')}
              className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                mode === 'studio'
                  ? 'bg-[#8C3949] text-white shadow-2xs'
                  : 'text-[#5F4F4D] hover:text-[#241C1B] hover:bg-[#FAF7F2]'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Studio Visit (Godhra)</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'outstation'}
              onClick={() => handleModeSwitch('outstation')}
              className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                mode === 'outstation'
                  ? 'bg-[#8C3949] text-white shadow-2xs'
                  : 'text-[#5F4F4D] hover:text-[#241C1B] hover:bg-[#FAF7F2]'
              }`}
            >
              <Navigation className="w-3.5 h-3.5" />
              <span>Long-Distance Marriage Makeup</span>
            </button>
          </div>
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
            <div className="w-12 h-12 rounded-full bg-[#FBF6EA] border border-[#E8D9B5] text-[#8C6825] mx-auto flex items-center justify-center">
              <Clock className="w-6 h-6" />
            </div>
            <div className="flex justify-center">
              <StatusLabel status="pending" />
            </div>
            <h2 className="font-serif text-3xl font-semibold text-[#241C1B]">
              {confirmedOutstation?.isOutstation
                ? 'Outstation Marriage Request Submitted'
                : 'Booking Request Submitted'}
            </h2>
            <p className="text-sm text-[#5F4F4D] leading-relaxed">
              {confirmedOutstation?.isOutstation
                ? 'Your destination marriage makeup request is saved. As soon as the Studio Owner ticks Confirm, your status will update to Confirmed ✓ in My Bookings.'
                : 'Your appointment request is saved in our system. As soon as the Studio Owner ticks Confirm, your Booking ID switches to Confirmed ✓.'}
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
                  Booking Pass ID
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
              {confirmedOutstation?.isOutstation && (
                <>
                  <div className="flex justify-between gap-4">
                    <span className="text-[#5F4F4D]">Destination City</span>
                    <span className="font-medium text-[#241C1B] text-right">
                      {confirmedOutstation.city}
                      {confirmedOutstation.distanceLabel
                        ? ` (${confirmedOutstation.distanceLabel})`
                        : ''}
                    </span>
                  </div>
                  <div className="flex justify-between gap-4">
                    <span className="text-[#5F4F4D]">Ceremonies &amp; Looks</span>
                    <span className="font-medium text-[#241C1B] text-right">
                      {confirmedOutstation.ceremonies.join(', ')} ·{' '}
                      {confirmedOutstation.looksCount} look
                      {confirmedOutstation.looksCount > 1 ? 's' : ''}
                    </span>
                  </div>
                </>
              )}
              <div className="flex justify-between gap-4">
                <span className="text-[#5F4F4D]">Estimated Total</span>
                <span className="font-medium text-[#241C1B] tabular-nums">
                  {formatINR(confirmedRef.servicePrice)} onwards
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[#5F4F4D]">Date &amp; Ready Time</span>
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
                    Phone / WhatsApp Number *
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
                  {mode === 'outstation' ? 'Select Marriage Makeup Package *' : 'Select Service *'}
                </label>
                <select
                  id="booking-service"
                  required
                  value={serviceId}
                  onChange={(e) => setServiceId(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-md border border-[#E7DCD6] bg-[#FAF7F2] text-[#241C1B] focus:outline-none focus:border-[#8C3949]"
                >
                  {mode === 'outstation' ? (
                    <>
                      <optgroup label="Marriage & Event Makeup">
                        {makeupServices.map((service) => (
                          <option key={service.id} value={service.id}>
                            {service.name} — {formatINR(service.price)} base look
                          </option>
                        ))}
                      </optgroup>
                      <optgroup label="Pre-Wedding Skin & Hair Add-Ons">
                        {groupedServices
                          .filter((g) => g.category !== 'Makeup')
                          .map((group) =>
                            group.services.map((service) => (
                              <option key={service.id} value={service.id}>
                                {service.name} ({group.category}) — {formatINR(service.price)}
                              </option>
                            ))
                          )}
                      </optgroup>
                    </>
                  ) : (
                    groupedServices.map((group) => (
                      <optgroup key={group.category} label={group.category}>
                        {group.services.map((service) => (
                          <option key={service.id} value={service.id}>
                            {service.name} — {formatINR(service.price)} onwards
                          </option>
                        ))}
                      </optgroup>
                    ))
                  )}
                </select>
              </div>

              {mode === 'outstation' && (
                <div className="rounded-xl border border-[#E5D5C5] bg-[#FAF7F2] p-5 space-y-5">
                  <div className="flex items-center justify-between gap-3 border-b border-[#E7DCD6] pb-3">
                    <div>
                      <p className="text-[11px] font-medium tracking-[0.14em] uppercase text-[#A68246]">
                        Destination &amp; Venue Details
                      </p>
                      <h2 className="font-serif text-lg font-semibold text-[#241C1B]">
                        Outstation Marriage Travel Plan
                      </h2>
                    </div>
                    <MapPin className="w-5 h-5 text-[#8C3949] shrink-0" />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="outstation-city"
                        className="block text-xs font-medium text-[#241C1B] mb-1.5"
                      >
                        Destination City / Town *
                      </label>
                      <input
                        id="outstation-city"
                        type="text"
                        required
                        value={destCity}
                        onChange={(e) => setDestCity(e.target.value)}
                        placeholder="e.g. Vadodara, Ahmedabad, Surat, Udaipur"
                        className="w-full px-3.5 py-2.5 text-sm rounded-md border border-[#E7DCD6] bg-white text-[#241C1B] focus:outline-none focus:border-[#8C3949]"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="outstation-km"
                        className="block text-xs font-medium text-[#241C1B] mb-1.5"
                      >
                        Approx Distance from Godhra (km)
                      </label>
                      <input
                        id="outstation-km"
                        type="number"
                        min={1}
                        max={3000}
                        value={approxKm}
                        onChange={(e) => setApproxKm(e.target.value)}
                        placeholder="e.g. 120"
                        className="w-full px-3.5 py-2.5 text-sm rounded-md border border-[#E7DCD6] bg-white text-[#241C1B] tabular-nums focus:outline-none focus:border-[#8C3949]"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="distance-tier"
                      className="block text-xs font-medium text-[#241C1B] mb-1.5"
                    >
                      Distance Zone *
                    </label>
                    <select
                      id="distance-tier"
                      value={distanceTierId}
                      onChange={(e) => setDistanceTierId(e.target.value as DistanceTierId)}
                      className="w-full px-3.5 py-2.5 text-sm rounded-md border border-[#E7DCD6] bg-white text-[#241C1B] focus:outline-none focus:border-[#8C3949]"
                    >
                      {DISTANCE_TIERS.map((tier) => (
                        <option key={tier.id} value={tier.id}>
                          {tier.label} ({tier.examples}) — Est. {formatINR(tier.travelAllowance)} travel
                        </option>
                      ))}
                    </select>
                    <p className="text-[11px] text-[#5F4F4D] mt-1">
                      {outstationEstimate.tier.note}
                    </p>
                  </div>

                  <div>
                    <label
                      htmlFor="venue-address"
                      className="block text-xs font-medium text-[#241C1B] mb-1.5"
                    >
                      Marriage Venue / Hotel / Banquet Full Address *
                    </label>
                    <input
                      id="venue-address"
                      type="text"
                      required
                      value={venueAddress}
                      onChange={(e) => setVenueAddress(e.target.value)}
                      placeholder="Venue / resort / hotel name, area, landmark & pincode"
                      className="w-full px-3.5 py-2.5 text-sm rounded-md border border-[#E7DCD6] bg-white text-[#241C1B] focus:outline-none focus:border-[#8C3949]"
                    />
                  </div>

                  <div>
                    <span className="block text-xs font-medium text-[#241C1B] mb-2">
                      Select Ceremonies *
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {MARRIAGE_CEREMONIES.map((ceremony) => {
                        const active = ceremonies.includes(ceremony);
                        return (
                          <button
                            key={ceremony}
                            type="button"
                            onClick={() => toggleCeremony(ceremony)}
                            aria-pressed={active}
                            className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                              active
                                ? 'bg-[#8C3949] text-white border-[#8C3949]'
                                : 'bg-white text-[#5F4F4D] border-[#E7DCD6] hover:border-[#C7A76C] hover:text-[#241C1B]'
                            }`}
                          >
                            {ceremony}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <span className="block text-xs font-medium text-[#241C1B] mb-1.5">
                        Total People / Looks Getting Ready *
                      </span>
                      <div className="inline-flex items-center gap-3 bg-white border border-[#E7DCD6] rounded-md px-3 py-1.5">
                        <button
                          type="button"
                          onClick={() => setLooksCount((c) => Math.max(1, c - 1))}
                          aria-label="Decrease number of looks"
                          className="w-7 h-7 rounded border border-[#E7DCD6] flex items-center justify-center text-[#241C1B] hover:bg-[#FAF7F2] cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="font-mono text-sm font-semibold text-[#241C1B] tabular-nums min-w-[2.5rem] text-center">
                          {looksCount} {looksCount === 1 ? 'look' : 'looks'}
                        </span>
                        <button
                          type="button"
                          onClick={() => setLooksCount((c) => Math.min(20, c + 1))}
                          aria-label="Increase number of looks"
                          className="w-7 h-7 rounded border border-[#E7DCD6] flex items-center justify-center text-[#241C1B] hover:bg-[#FAF7F2] cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <p className="text-[11px] text-[#5F4F4D] mt-1">
                        Extra family/sider looks estimated at {formatINR(EXTRA_LOOK_UNIT_PRICE)} each
                      </p>
                    </div>

                    <div>
                      <label
                        htmlFor="travel-arrangement"
                        className="block text-xs font-medium text-[#241C1B] mb-1.5"
                      >
                        Travel &amp; Stay Arrangement *
                      </label>
                      <select
                        id="travel-arrangement"
                        value={travelArrangement}
                        onChange={(e) =>
                          setTravelArrangement(e.target.value as TravelArrangementId)
                        }
                        className="w-full px-3.5 py-2.5 text-sm rounded-md border border-[#E7DCD6] bg-white text-[#241C1B] focus:outline-none focus:border-[#8C3949]"
                      >
                        {TRAVEL_ARRANGEMENTS.map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label
                    htmlFor="booking-date"
                    className="block text-xs font-medium text-[#241C1B] mb-1.5"
                  >
                    {mode === 'outstation' ? 'Marriage / Event Date *' : 'Preferred Date *'}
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
                    {mode === 'outstation' ? 'Artist Reporting / Ready-By Time *' : 'Time Slot *'}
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
                  {mode === 'outstation'
                    ? 'Outfit Colours, Draping / Hair Requests (optional)'
                    : 'Notes (optional)'}
                </label>
                <textarea
                  id="booking-notes"
                  rows={3}
                  maxLength={450}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={
                    mode === 'outstation'
                      ? 'Mention outfit shades, saree/lehenga draping, floral hair preference, or multi-day dates...'
                      : 'Share any special requests, event timing, or preferred stylist notes...'
                  }
                  className="w-full px-3.5 py-2.5 text-sm rounded-md border border-[#E7DCD6] bg-[#FAF7F2] text-[#241C1B] focus:outline-none focus:border-[#8C3949] resize-y"
                />
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full sm:w-auto px-8 py-3 text-sm font-medium text-white bg-[#8C3949] rounded-md hover:bg-[#6E2937] transition-colors disabled:opacity-60 cursor-pointer shadow-xs"
                >
                  {submitting
                    ? 'Submitting Request...'
                    : mode === 'outstation'
                      ? 'Submit Outstation Marriage Request'
                      : 'Submit Booking Request'}
                </button>
              </div>
            </form>

            <aside className="lg:col-span-4 bg-[#F9F1F2] border border-[#E5D5C5] rounded-xl p-6 space-y-5 shadow-2xs">
              <div>
                <p className="text-xs font-medium tracking-[0.14em] uppercase text-[#A68246] mb-1">
                  {mode === 'outstation' ? 'Outstation Package Summary' : 'Booking Summary'}
                </p>
                <h2 className="font-serif text-xl font-semibold text-[#241C1B]">
                  {selectedService.name}
                </h2>
                <p className="text-xs text-[#5F4F4D] mt-1">{selectedService.category}</p>
              </div>

              <p className="text-xs text-[#5F4F4D] leading-relaxed">
                {selectedService.description}
              </p>

              {mode === 'outstation' ? (
                <div className="pt-4 border-t border-[#E5D5C5] space-y-2.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[#5F4F4D]">Base Makeup Look</span>
                    <span className="font-medium text-[#241C1B] tabular-nums">
                      {formatINR(selectedService.price)}
                    </span>
                  </div>
                  {outstationEstimate.extraLooks > 0 && (
                    <div className="flex items-center justify-between">
                      <span className="text-[#5F4F4D]">
                        +{outstationEstimate.extraLooks} Extra Look
                        {outstationEstimate.extraLooks > 1 ? 's' : ''}
                      </span>
                      <span className="font-medium text-[#241C1B] tabular-nums">
                        {formatINR(outstationEstimate.extraLooksTotal)}
                      </span>
                    </div>
                  )}
                  <div className="flex items-center justify-between">
                    <span className="text-[#5F4F4D]">
                      Travel ({outstationEstimate.tier.label})
                    </span>
                    <span className="font-medium text-[#241C1B] tabular-nums">
                      {formatINR(outstationEstimate.travelAllowance)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-[#E5D5C5] text-sm">
                    <span className="font-medium text-[#241C1B]">Est. Package Total</span>
                    <span className="font-semibold text-[#8C3949] tabular-nums">
                      {formatINR(outstationEstimate.totalEstimate)} onwards
                    </span>
                  </div>

                  <div className="pt-2 space-y-1.5 text-[#5F4F4D]">
                    {destCity.trim() && (
                      <div className="flex items-center gap-2">
                        <MapPin className="w-3.5 h-3.5 text-[#B08D57] shrink-0" />
                        <span className="truncate">{destCity.trim()}</span>
                      </div>
                    )}
                    <div className="flex items-center gap-2 tabular-nums">
                      <Users className="w-3.5 h-3.5 text-[#B08D57] shrink-0" />
                      <span>
                        {looksCount} {looksCount === 1 ? 'person' : 'people'} ·{' '}
                        {ceremonies.length}{' '}
                        {ceremonies.length === 1 ? 'ceremony' : 'ceremonies'}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 tabular-nums">
                      <Calendar className="w-3.5 h-3.5 text-[#B08D57] shrink-0" />
                      <span>
                        {bookingDate} · {timeSlot}
                      </span>
                    </div>
                  </div>

                  <p className="text-[11px] text-[#655553] leading-relaxed pt-1">
                    Final outstation travel, lodging, and advance schedule are confirmed with the
                    studio owner over call after submission.
                  </p>
                </div>
              ) : (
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
              )}

              <div className="pt-4 border-t border-[#E5D5C5] text-xs text-[#5F4F4D] space-y-1.5">
                <p className="inline-flex items-center gap-1.5 font-medium text-[#241C1B]">
                  <Phone className="w-3.5 h-3.5 text-[#B08D57]" />
                  <span>Need help planning travel or looks?</span>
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
