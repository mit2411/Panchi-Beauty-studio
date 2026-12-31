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
  Search,
  X,
  FileText,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import {
  createBooking,
  createOutstationBooking,
  formatBookingCode,
  sendBookingConfirmationEmail,
} from '../lib/bookings';
import {
  STUDIO,
  TIME_SLOTS,
  format12HourTo24Hour,
  format24HourTo12Hour,
  formatINR,
  getTodayISO,
} from '../lib/constants';
import { StudioService } from '../lib/services';
import { useServices } from '../contexts/ServicesContext';
import {
  DISTANCE_TIERS,
  DistanceTierId,
  MARRIAGE_CEREMONIES,
  TRAVEL_ARRANGEMENTS,
  TravelArrangementId,
  calculateOutstationEstimate,
  extractOutstationDetails,
  serializeOutstationNotes,
} from '../lib/outstation';
import {
  InvoiceData,
  calculateServicesTotal,
  getInvoiceNumber,
  joinServiceNames,
  parseServiceItems,
} from '../lib/invoice';
import { InvoiceModal } from '../components/InvoiceModal';
import { StatusLabel } from '../components/StatusLabel';

type BookingMode = 'studio' | 'outstation';

export function BookingPage({ defaultMode }: { defaultMode?: BookingMode } = {}) {
  const { user, session } = useAuth();
  const { showToast } = useToast();
  const { services: liveServices, groupedServices } = useServices();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialMode: BookingMode =
    searchParams.get('mode') === 'outstation' || defaultMode === 'outstation'
      ? 'outstation'
      : 'studio';

  const initialServiceId = useMemo(() => {
    const requested = searchParams.get('service');
    if (requested && liveServices.some((s) => s.id === requested)) {
      return requested;
    }
    return 'luxe-glam-up-makeup-women';
  }, [searchParams, liveServices]);

  const makeupServices = useMemo(
    () => liveServices.filter((s) => s.category === 'Makeup'),
    [liveServices]
  );
  const minDate = getTodayISO();

  const defaultName =
    (user?.user_metadata?.full_name as string | undefined) ||
    user?.email?.split('@')[0] ||
    '';

  const [mode, setMode] = useState<BookingMode>(initialMode);
  const [fullName, setFullName] = useState(defaultName);
  const [phone, setPhone] = useState('');
  const [selectedServiceIds, setSelectedServiceIds] = useState<string[]>([initialServiceId]);
  const [serviceSearch, setServiceSearch] = useState('');
  const [serviceCategory, setServiceCategory] = useState<string>(
    initialMode === 'outstation' ? 'Makeup' : 'All'
  );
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
  const [invoiceModalData, setInvoiceModalData] = useState<InvoiceData | null>(null);
  const [confirmedRef, setConfirmedRef] = useState<{
    id: string;
    fullName: string;
    phone: string;
    createdAt: string;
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
    const requested = searchParams.get('service');
    if (requested && liveServices.some((s) => s.id === requested)) {
      setSelectedServiceIds((prev) =>
        prev.length === 1 && prev[0] === 'luxe-glam-up-makeup-women' && requested !== prev[0]
          ? [requested]
          : prev
      );
    }
  }, [searchParams, liveServices]);

  const handleModeSwitch = (nextMode: BookingMode) => {
    setMode(nextMode);
    setErrorMsg('');
    const nextParams = new URLSearchParams(searchParams);
    if (nextMode === 'outstation') {
      nextParams.set('mode', 'outstation');
      setServiceCategory('Makeup');
      if (!selectedServiceIds.some((id) => makeupServices.some((s) => s.id === id))) {
        setSelectedServiceIds(['luxe-glam-up-makeup-women']);
      }
    } else {
      nextParams.delete('mode');
      setServiceCategory('All');
      if (!TIME_SLOTS.includes(timeSlot)) {
        setTimeSlot(TIME_SLOTS[2]);
      }
    }
    setSearchParams(nextParams, { replace: true });
  };

  const selectedServices: StudioService[] = useMemo(() => {
    const mapped = selectedServiceIds
      .map((id) => liveServices.find((s) => s.id === id))
      .filter((s): s is StudioService => Boolean(s));
    return mapped;
  }, [selectedServiceIds, liveServices]);

  const primaryService = selectedServices[0] || liveServices[0];

  const totalStudioPrice = useMemo(
    () => calculateServicesTotal(selectedServices),
    [selectedServices]
  );

  const visibleServices = useMemo(() => {
    const q = serviceSearch.trim().toLowerCase();
    return liveServices.filter((svc) => {
      if (serviceCategory !== 'All' && svc.category !== serviceCategory) {
        return false;
      }
      if (!q) return true;
      return (
        svc.name.toLowerCase().includes(q) ||
        svc.category.toLowerCase().includes(q) ||
        svc.description.toLowerCase().includes(q)
      );
    });
  }, [serviceCategory, serviceSearch, liveServices]);

  const toggleService = (id: string) => {
    setSelectedServiceIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const outstationEstimate = useMemo(
    () => calculateOutstationEstimate(primaryService.price, looksCount, distanceTierId),
    [primaryService.price, looksCount, distanceTierId]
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

    if (selectedServices.length === 0) {
      setErrorMsg('Please select at least 1 service for your booking.');
      return;
    }

    const combinedService: StudioService = {
      ...primaryService,
      name: joinServiceNames(selectedServices),
      price: mode === 'outstation' ? 0 : totalStudioPrice,
    };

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
          estimatedTotal: 0,
          travelAllowance: 0,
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
          service: combinedService,
          basePrice: 0,
          looksCount,
          travelAllowance: 0,
          estimatedTotal: 0,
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
          service: combinedService,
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
        fullName: saved.fullName,
        phone: saved.phone,
        createdAt: saved.createdAt,
        serviceName: saved.serviceName,
        servicePrice: saved.servicePrice,
        bookingDate: saved.bookingDate,
        timeSlot: saved.timeSlot,
        notes: saved.notes,
        outstationMeta: saved.outstationMeta,
        emailSent: emailResult.sent,
        emailNote: emailResult.sent
          ? `Studio Owner notified. You'll receive a confirmation email at ${user.email} once approved.`
          : `You'll receive a confirmation email at ${user.email} once the Studio Owner confirms.`,
      });
      setNotes('');
      showToast(
        emailResult.sent
          ? 'Booking submitted! Owner notified — you will get a confirmation email after approval.'
          : 'Booking submitted! Waiting for Owner confirmation.',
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
            {confirmedRef.emailNote && (
              <div className="inline-flex items-center gap-2 rounded-md border border-[#E5D0A3] bg-[#FBF6EA] px-3.5 py-2 text-xs font-medium text-[#875F1E]">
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
                <span className="text-[#5F4F4D]">Invoice No.</span>
                <span className="font-mono text-xs font-bold text-[#241C1B] tabular-nums">
                  {getInvoiceNumber(confirmedRef.id)}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[#5F4F4D] shrink-0">Services</span>
                <div className="font-medium text-[#241C1B] text-right space-y-0.5">
                  {confirmedRef.serviceName.split(' • ').map((name, idx) => (
                    <div key={`${name}-${idx}`}>{name}</div>
                  ))}
                </div>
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
              {!confirmedOutstation?.isOutstation && (
                <div className="flex justify-between gap-4">
                  <span className="text-[#5F4F4D]">Estimated Total</span>
                  <span className="font-medium text-[#241C1B] tabular-nums">
                    {formatINR(confirmedRef.servicePrice)} onwards
                  </span>
                </div>
              )}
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
              <button
                type="button"
                onClick={() => {
                  const isOut = Boolean(confirmedOutstation?.isOutstation);
                  setInvoiceModalData({
                    bookingId: confirmedRef.id,
                    bookingCode,
                    invoiceNumber: getInvoiceNumber(confirmedRef.id),
                    status: 'pending',
                    customerName: confirmedRef.fullName,
                    customerEmail: user?.email,
                    phone: confirmedRef.phone,
                    bookingDate: confirmedRef.bookingDate,
                    timeSlot: confirmedRef.timeSlot,
                    createdAt: confirmedRef.createdAt,
                    isOutstation: isOut,
                    serviceNameRaw: confirmedRef.serviceName,
                    servicePriceTotal: confirmedRef.servicePrice,
                    items: parseServiceItems(
                      confirmedRef.serviceName,
                      confirmedRef.servicePrice,
                      isOut
                    ),
                    notes: isOut ? confirmedOutstation?.customerNote : confirmedRef.notes,
                    outstation: isOut && confirmedOutstation
                      ? {
                          city: confirmedOutstation.city,
                          distanceLabel: confirmedOutstation.distanceLabel,
                          venueAddress: confirmedOutstation.venueAddress,
                          ceremonies: confirmedOutstation.ceremonies,
                          looksCount: confirmedOutstation.looksCount,
                          travelArrangement: confirmedOutstation.travelArrangement,
                        }
                      : undefined,
                  });
                }}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-[#241C1B] bg-[#F9F1F2] border border-[#C7A76C] rounded-md hover:bg-[#EFE2E4] transition-colors cursor-pointer"
              >
                <FileText className="w-4 h-4 text-[#8C3949]" />
                <span>View / Download Invoice</span>
              </button>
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

              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[#241C1B]">
                    {mode === 'outstation'
                      ? 'Select Marriage Makeup & Services (1 or more) *'
                      : 'Select Services (1 or more) *'}
                  </span>
                  <span className="text-xs font-medium text-[#8C3949] tabular-nums">
                    {selectedServices.length} selected
                  </span>
                </div>

                {/* Selected service chips */}
                {selectedServices.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {selectedServices.map((svc) => (
                      <span
                        key={svc.id}
                        className="inline-flex items-center gap-1.5 rounded-md border border-[#C7A76C] bg-[#F9F1F2] px-2.5 py-1 text-xs text-[#241C1B]"
                      >
                        <span className="font-medium truncate max-w-[220px]">{svc.name}</span>
                        {mode !== 'outstation' && (
                          <span className="text-[11px] text-[#8C3949] tabular-nums">
                            {formatINR(svc.price)}
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => toggleService(svc.id)}
                          aria-label={`Remove ${svc.name}`}
                          className="text-[#5F4F4D] hover:text-[#8C3949] cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </span>
                    ))}
                    {selectedServices.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setSelectedServiceIds([])}
                        className="px-2 py-1 text-[11px] font-medium text-[#5F4F4D] hover:text-[#8C3949] underline cursor-pointer"
                      >
                        Clear all
                      </button>
                    )}
                  </div>
                )}

                {/* Search + Category filter + Scrollable checkbox list */}
                <div className="rounded-lg border border-[#E7DCD6] bg-[#FAF7F2] p-3 space-y-2.5">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-[#8C7A77] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={serviceSearch}
                      onChange={(e) => setServiceSearch(e.target.value)}
                      placeholder="Search services (e.g. facial, hair, makeup, manicure)..."
                      aria-label="Search services"
                      className="w-full pl-9 pr-8 py-2 text-xs rounded-md border border-[#E7DCD6] bg-white text-[#241C1B] focus:outline-none focus:border-[#8C3949]"
                    />
                    {serviceSearch && (
                      <button
                        type="button"
                        onClick={() => setServiceSearch('')}
                        aria-label="Clear service search"
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8C7A77] hover:text-[#241C1B] cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {['All', ...groupedServices.map((g) => g.category)].map((cat) => {
                      const active = serviceCategory === cat;
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setServiceCategory(cat)}
                          className={`px-2.5 py-1 text-[11px] font-medium rounded-md border transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#241C1B] text-white border-[#241C1B]'
                              : 'bg-white text-[#5F4F4D] border-[#E7DCD6] hover:border-[#C7A76C] hover:text-[#241C1B]'
                          }`}
                        >
                          {cat}
                        </button>
                      );
                    })}
                  </div>

                  <div className="max-h-64 overflow-y-auto divide-y divide-[#EFE6E3] bg-white border border-[#E7DCD6] rounded-md">
                    {visibleServices.length === 0 ? (
                      <p className="py-6 text-center text-xs text-[#8C7A77]">
                        No services match &ldquo;{serviceSearch}&rdquo;.
                      </p>
                    ) : (
                      visibleServices.map((service) => {
                        const checked = selectedServiceIds.includes(service.id);
                        return (
                          <button
                            key={service.id}
                            type="button"
                            role="checkbox"
                            aria-checked={checked}
                            onClick={() => toggleService(service.id)}
                            className={`w-full px-3.5 py-2.5 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                              checked ? 'bg-[#FDF4F5]' : 'hover:bg-[#FAF7F2]'
                            }`}
                          >
                            <div className="flex items-start gap-2.5 min-w-0">
                              <span
                                className={`mt-0.5 w-4 h-4 rounded-xs border flex items-center justify-center shrink-0 ${
                                  checked
                                    ? 'bg-[#8C3949] border-[#8C3949] text-white'
                                    : 'border-[#C9B6B0] bg-white'
                                }`}
                              >
                                {checked && <Check className="w-3 h-3 stroke-[3]" />}
                              </span>
                              <div className="min-w-0">
                                <p className="text-xs font-medium text-[#241C1B]">
                                  {service.name}
                                </p>
                                <p className="text-[11px] text-[#8C7A77]">{service.category}</p>
                              </div>
                            </div>
                            {mode !== 'outstation' && (
                              <span className="text-xs font-semibold text-[#241C1B] tabular-nums shrink-0">
                                {formatINR(service.price)}
                              </span>
                            )}
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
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
                          {tier.label} ({tier.examples})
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
                        Include main look plus any family/sider looks needed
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
                    {mode === 'outstation'
                      ? 'Artist Reporting / Ready-By Time (24/7) *'
                      : 'Time Slot *'}
                  </label>
                  {mode === 'outstation' ? (
                    <div className="space-y-1.5">
                      <input
                        id="booking-time"
                        type="time"
                        required
                        value={format12HourTo24Hour(timeSlot)}
                        onChange={(e) => {
                          if (e.target.value) {
                            setTimeSlot(format24HourTo12Hour(e.target.value));
                          }
                        }}
                        className="w-full px-3.5 py-2.5 text-sm rounded-md border border-[#E7DCD6] bg-[#FAF7F2] text-[#241C1B] tabular-nums focus:outline-none focus:border-[#8C3949]"
                      />
                      <p className="text-[11px] text-[#5F4F4D] tabular-nums">
                        24/7 available — choose any hour day or night (Selected:{' '}
                        <strong className="text-[#8C3949]">{timeSlot}</strong>)
                      </p>
                    </div>
                  ) : (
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
                  )}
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

            <aside className="lg:col-span-4 bg-[#F9F1F2] border border-[#E5D5C5] rounded-xl p-6 space-y-5 shadow-2xs lg:sticky lg:top-24">
              <div>
                <p className="text-xs font-medium tracking-[0.14em] uppercase text-[#A68246] mb-1">
                  {mode === 'outstation' ? 'Outstation Package Summary' : 'Booking Summary'}
                </p>
                <h2 className="font-serif text-xl font-semibold text-[#241C1B]">
                  {selectedServices.length === 0
                    ? 'Select Services'
                    : `${selectedServices.length} ${selectedServices.length === 1 ? 'Service' : 'Services'} Selected`}
                </h2>
              </div>

              {selectedServices.length > 0 ? (
                <ul className="space-y-2 text-xs">
                  {selectedServices.map((svc) => (
                    <li
                      key={svc.id}
                      className="flex items-start justify-between gap-3 border-b border-[#E7DCD6]/70 pb-2 last:border-b-0 last:pb-0"
                    >
                      <span className="text-[#241C1B] font-medium leading-snug">{svc.name}</span>
                      {mode !== 'outstation' && (
                        <span className="font-semibold text-[#241C1B] tabular-nums shrink-0">
                          {formatINR(svc.price)}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-[#5F4F4D] leading-relaxed">
                  Tick one or more services from the list to build your appointment and invoice.
                </p>
              )}

              {mode === 'outstation' ? (
                <div className="pt-4 border-t border-[#E5D5C5] space-y-2.5 text-xs">
                  <div className="space-y-1.5 text-[#5F4F4D]">
                    {destCity.trim() && (
                      <div className="flex items-center gap-2">
                        <MapPin className="w-3.5 h-3.5 text-[#B08D57] shrink-0" />
                        <span className="truncate">{destCity.trim()}</span>
                      </div>
                    )}
                    <div className="flex items-center gap-2">
                      <Navigation className="w-3.5 h-3.5 text-[#B08D57] shrink-0" />
                      <span>{outstationEstimate.tier.label}</span>
                    </div>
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

                  <p className="text-[11px] text-[#655553] leading-relaxed pt-2 border-t border-[#E5D5C5]">
                    Outstation travel, stay, and package details are discussed and confirmed directly
                    with the studio owner over call after submission.
                  </p>
                </div>
              ) : (
                <div className="pt-4 border-t border-[#E5D5C5] space-y-2.5 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-[#5F4F4D]">Estimated Total</span>
                    <span className="font-semibold text-[#8C3949] tabular-nums">
                      {formatINR(totalStudioPrice)} onwards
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
                  <p className="text-[11px] text-[#655553] leading-relaxed pt-1">
                    An itemized invoice is generated automatically after submitting your booking.
                  </p>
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

      <InvoiceModal invoice={invoiceModalData} onClose={() => setInvoiceModalData(null)} />
    </div>
  );
}
