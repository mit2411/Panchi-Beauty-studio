import { FormEvent, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  X,
  CheckCircle2,
  XCircle,
  Calendar,
  Clock,
  Copy,
  Check,
  FileSearch,
  MapPin,
  Database,
  ShieldCheck,
  Clock3,
  FileText,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import {
  ReceptionLookupResult,
  updateBookingStatus,
  verifyBookingAtReception,
} from '../lib/bookings';
import { parseOutstationNotes } from '../lib/outstation';
import { BookingStatus, STUDIO, formatINR } from '../lib/constants';
import { InvoiceData, getInvoiceNumber, parseServiceItems } from '../lib/invoice';
import { InvoiceModal } from '../components/InvoiceModal';
import { StatusLabel } from '../components/StatusLabel';

export function AdminPage() {
  const { isAdmin } = useAuth();
  const { showToast } = useToast();

  const [bookingIdInput, setBookingIdInput] = useState('');
  const [searching, setSearching] = useState(false);
  const [checkedQuery, setCheckedQuery] = useState('');
  const [notFound, setNotFound] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [result, setResult] = useState<ReceptionLookupResult | null>(null);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [copied, setCopied] = useState(false);
  const [invoiceModalData, setInvoiceModalData] = useState<InvoiceData | null>(null);

  const handleCheckBooking = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setNotFound(false);
    setResult(null);

    const raw = bookingIdInput.trim();
    if (!raw) {
      setErrorMsg('Please enter the customer Booking ID (example: 9A5AF405).');
      return;
    }

    setSearching(true);
    setCheckedQuery(raw.toUpperCase());
    try {
      const found = await verifyBookingAtReception(raw);
      if (!found) {
        setNotFound(true);
        return;
      }
      setResult(found);
    } catch (error) {
      setErrorMsg(
        error instanceof Error ? error.message : 'Unable to check that Booking ID right now.'
      );
    } finally {
      setSearching(false);
    }
  };

  const handleClear = () => {
    setBookingIdInput('');
    setCheckedQuery('');
    setNotFound(false);
    setErrorMsg('');
    setResult(null);
  };

  const handleCopyCode = (code: string) => {
    if (!navigator.clipboard) return;
    navigator.clipboard
      .writeText(code)
      .then(() => {
        setCopied(true);
        showToast(`Booking ID ${code} copied!`, 'success');
        setTimeout(() => setCopied(false), 1800);
      })
      .catch(() => {});
  };

  const handleOwnerStatusUpdate = async (nextStatus: BookingStatus) => {
    if (!result || !isAdmin) return;
    setUpdatingStatus(true);
    try {
      const table = result.bookingKind === 'outstation' ? 'outstation_bookings' : 'bookings';
      const { completedAt } = await updateBookingStatus(result.bookingId, nextStatus, table);
      setResult((prev) =>
        prev
          ? {
              ...prev,
              status: nextStatus,
              completedAt: nextStatus === 'completed' ? completedAt : null,
            }
          : null
      );
      showToast(
        nextStatus === 'completed'
          ? 'Marked Completed ✓!'
          : nextStatus === 'confirmed'
            ? 'Confirmed ✓ by Studio Owner!'
            : 'Reverted to Pending Owner Tick.',
        'success'
      );
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : 'Unable to update status.',
        'error'
      );
    } finally {
      setUpdatingStatus(false);
    }
  };

  const parsedNotes = result ? parseOutstationNotes(result.notes) : null;
  const isOutstation =
    result?.bookingKind === 'outstation' || Boolean(parsedNotes?.isOutstation);
  const displayCity = result?.destinationCity || parsedNotes?.city || '';
  const displayVenue = result?.venueAddress || parsedNotes?.venueAddress || '';
  const displayDistance = result?.distanceBand || parsedNotes?.distanceLabel || '';
  const displayCeremonies =
    result && result.ceremonies.length > 0
      ? result.ceremonies
      : parsedNotes?.ceremonies || [];
  const displayLooks = result?.looksCount || parsedNotes?.looksCount || 1;
  const displayTravel = result?.travelArrangement || parsedNotes?.travelArrangement || '';
  const displayClientNote =
    result?.bookingKind === 'outstation' ? result.notes : parsedNotes?.customerNote || '';

  return (
    <div className="bg-[#FAF7F2] min-h-[82vh]">
      {/* Studio Reception Header */}
      <section className="bg-gradient-to-b from-[#F9F1F2] via-[#FAF7F2] to-[#FAF7F2] border-b border-[#E5D5C5]">
        <div className="max-w-4xl mx-auto px-5 sm:px-8 py-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <img
              src={STUDIO.logo}
              alt="Panchi Beauty Studio crest"
              className="w-12 h-12 rounded-xl object-cover border border-[#C7A76C] bg-[#141414] shadow-xs shrink-0 hidden sm:block"
            />
            <div>
              <p className="inline-flex items-center gap-1.5 text-xs font-medium tracking-[0.14em] uppercase text-[#A68246] mb-1">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Shop Reception Desk</span>
              </p>
              <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#241C1B]">
                Booking ID Verification
              </h1>
            </div>
          </div>

          <Link
            to="/database"
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#241C1B] bg-white border border-[#C7A76C] rounded-md hover:bg-[#F9F1F2] transition-colors self-start sm:self-auto"
          >
            <Database className="w-3.5 h-3.5 text-[#A68246]" />
            <span>Owner Database Portal</span>
          </Link>
        </div>
      </section>

      {/* Single Unique Booking ID Verification Box */}
      <section className="max-w-2xl mx-auto px-5 sm:px-8 py-12 pb-24 space-y-6">
        <div className="bg-white border border-[#E5D5C5] rounded-2xl p-6 sm:p-8 space-y-5 shadow-xs">
          <div>
            <p className="text-[11px] font-medium tracking-[0.14em] uppercase text-[#A68246]">
              Instant Reception Check
            </p>
            <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#241C1B] mt-1">
              Enter Customer Booking ID
            </h2>
            <p className="text-xs text-[#5F4F4D] mt-1 leading-relaxed">
              Ask the customer for their unique 8-character Booking ID (e.g.{' '}
              <span className="font-mono font-semibold text-[#8C3949]">9A5AF405</span>) to check if
              their appointment is booked in our system.
            </p>
          </div>

          <form onSubmit={handleCheckBooking} className="space-y-3">
            <div className="relative">
              <FileSearch className="w-4 h-4 text-[#A68246] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={bookingIdInput}
                onChange={(e) => setBookingIdInput(e.target.value)}
                placeholder="Example: 9A5AF405"
                aria-label="Customer Booking ID"
                className="w-full pl-10 pr-10 py-3.5 text-base font-mono uppercase tracking-wider border border-[#E5D5C5] rounded-lg bg-[#FAF7F2] text-[#241C1B] placeholder:normal-case placeholder:tracking-normal placeholder:font-sans focus:outline-none focus:border-[#8C3949]"
              />
              {bookingIdInput && (
                <button
                  type="button"
                  onClick={handleClear}
                  aria-label="Clear Booking ID"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#5F4F4D] hover:text-[#241C1B] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
            <button
              type="submit"
              disabled={searching}
              className="w-full py-3 px-6 text-sm font-medium text-white bg-[#8C3949] rounded-lg hover:bg-[#6E2937] transition-colors disabled:opacity-60 cursor-pointer shadow-xs"
            >
              {searching ? 'Checking Booking ID...' : 'Check Booking'}
            </button>
          </form>

          {errorMsg && (
            <div
              role="alert"
              className="rounded-md border border-[#E6C5CB] bg-[#FDF4F5] px-4 py-3 text-xs text-[#6E2937]"
            >
              {errorMsg}
            </div>
          )}
        </div>

        {/* NOT FOUND STATE */}
        {notFound && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white border border-[#E6C5CB] rounded-2xl p-8 text-center space-y-3 shadow-2xs"
          >
            <div className="w-12 h-12 rounded-full bg-[#FDF4F5] border border-[#E6C5CB] text-[#8C3949] mx-auto flex items-center justify-center">
              <XCircle className="w-6 h-6" />
            </div>
            <h3 className="font-serif text-2xl font-semibold text-[#6E2937]">
              No Booking Found
            </h3>
            <p className="text-sm text-[#5F4F4D]">
              No appointment exists for Booking ID{' '}
              <span className="font-mono font-semibold text-[#241C1B]">{checkedQuery}</span>. Please
              double-check the 8-character ID with the customer.
            </p>
            <button
              type="button"
              onClick={handleClear}
              className="inline-flex items-center px-4 py-2 text-xs font-medium text-[#241C1B] bg-[#FAF7F2] border border-[#D9C49C] rounded-md hover:bg-[#F9F1F2] cursor-pointer"
            >
              Try Another ID
            </button>
          </motion.div>
        )}

        {/* FOUND / VERIFIED STATE */}
        {result && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            className={`bg-white border rounded-2xl p-6 sm:p-8 space-y-5 shadow-xs ${
              result.status === 'completed'
                ? 'border-[#ABEFC6]'
                : result.status === 'confirmed'
                  ? 'border-[#BFDBFE]'
                  : result.status === 'cancelled'
                    ? 'border-[#E6C5CB]'
                    : 'border-[#E8D9B5]'
            }`}
          >
            <div
              className={`rounded-lg px-4 py-3 flex items-center gap-2.5 text-sm font-medium ${
                result.status === 'completed'
                  ? 'bg-[#ECFDF3] border border-[#ABEFC6] text-[#15803D]'
                  : result.status === 'confirmed'
                    ? 'bg-[#EFF6FF] border border-[#BFDBFE] text-[#1D4ED8]'
                    : result.status === 'cancelled'
                      ? 'bg-[#FDF4F5] border border-[#E6C5CB] text-[#6E2937]'
                      : 'bg-[#FBF6EA] border border-[#E8D9B5] text-[#8C6825]'
              }`}
            >
              {result.status === 'cancelled' ? (
                <XCircle className="w-5 h-5 shrink-0" />
              ) : result.status === 'pending' ? (
                <Clock3 className="w-5 h-5 shrink-0" />
              ) : (
                <CheckCircle2 className="w-5 h-5 shrink-0" />
              )}
              <span>
                {result.status === 'completed'
                  ? 'Appointment Already Completed ✓'
                  : result.status === 'confirmed'
                    ? 'Valid Booking Confirmed ✓ by Studio Owner'
                    : result.status === 'cancelled'
                      ? 'This Booking Was Cancelled'
                      : 'Booking Found — Pending Owner Confirm Tick'}
              </span>
            </div>

            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#EFE6E3] pb-4">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="font-mono text-lg font-bold text-[#8C3949] tracking-wider">
                    ID: {result.bookingCode}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopyCode(result.bookingCode)}
                    className="p-1 rounded border border-[#E7DCD6] text-[#5F4F4D] hover:text-[#241C1B] cursor-pointer"
                    title="Copy Booking ID"
                  >
                    {copied ? (
                      <Check className="w-3.5 h-3.5 text-[#16A34A]" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                  <StatusLabel status={result.status} />
                </div>
                <p className="text-xs text-[#A68246] font-medium">
                  {isOutstation ? 'Long-Distance Marriage Appointment' : 'Studio Visit Appointment'}
                </p>
              </div>

              {!isOutstation && (
                <div className="text-left sm:text-right">
                  <p className="text-[11px] uppercase tracking-wider text-[#A68246]">
                    Estimated Price
                  </p>
                  <p className="font-serif text-2xl font-semibold text-[#241C1B] tabular-nums">
                    {formatINR(result.servicePrice)}{' '}
                    <span className="font-sans text-xs font-normal text-[#5F4F4D]">onwards</span>
                  </p>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-xs uppercase tracking-wider text-[#8C7A77]">Customer Name</p>
                <p className="font-serif text-xl font-semibold text-[#241C1B]">
                  {result.fullName}
                </p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-wider text-[#8C7A77]">Booked Services</p>
                {(() => {
                  const items = result.serviceName
                    .split(' • ')
                    .map((s) => s.trim())
                    .filter(Boolean);
                  return items.length > 1 ? (
                    <ul className="font-medium text-[#241C1B] text-xs space-y-0.5 list-disc list-inside mt-0.5">
                      {items.map((svc, idx) => (
                        <li key={`${svc}-${idx}`}>{svc}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="font-medium text-[#241C1B]">{result.serviceName}</p>
                  );
                })()}
              </div>
              <div>
                <p className="text-xs uppercase tracking-wider text-[#8C7A77]">Date &amp; Time</p>
                <p className="font-medium text-[#241C1B] tabular-nums flex items-center gap-2 mt-0.5">
                  <Calendar className="w-3.5 h-3.5 text-[#B08D57]" />
                  <span>{result.bookingDate}</span>
                  <span>·</span>
                  <Clock className="w-3.5 h-3.5 text-[#B08D57]" />
                  <span>{result.timeSlot}</span>
                </p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-wider text-[#8C7A77]">Booked On</p>
                <p className="text-xs text-[#5F4F4D] tabular-nums mt-1">
                  {new Date(result.createdAt).toLocaleString('en-IN', {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  })}
                </p>
              </div>
            </div>

            {isOutstation && (
              <div className="bg-[#F9F1F2] border border-[#D9C49C] rounded-lg p-4 space-y-1.5 text-xs text-[#241C1B]">
                <p className="inline-flex items-center gap-1.5 uppercase tracking-wider font-semibold text-[#A68246]">
                  <MapPin className="w-3.5 h-3.5 text-[#8C3949]" />
                  <span>Outstation Marriage Details</span>
                </p>
                <p>
                  <strong>City:</strong> {displayCity}
                  {displayDistance ? ` (${displayDistance})` : ''}
                </p>
                {displayVenue && (
                  <p>
                    <strong>Venue:</strong> {displayVenue}
                  </p>
                )}
                {displayCeremonies.length > 0 && (
                  <p>
                    <strong>Ceremonies:</strong> {displayCeremonies.join(', ')} · {displayLooks}{' '}
                    look{displayLooks > 1 ? 's' : ''}
                  </p>
                )}
                {displayTravel && (
                  <p>
                    <strong>Travel &amp; Stay:</strong> {displayTravel}
                  </p>
                )}
              </div>
            )}

            {displayClientNote && (
              <div className="bg-[#FAF7F2] border border-[#E7DCD6] rounded-lg p-3.5 text-xs text-[#4A3E3C]">
                <strong>Note:</strong> {displayClientNote}
              </div>
            )}

            <div className="pt-3 border-t border-[#EFE6E3] flex flex-wrap items-center gap-2.5">
              {isAdmin && (result.status === 'pending' || result.status === 'confirmed') && (
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={result.status === 'confirmed'}
                  disabled={updatingStatus}
                  onClick={() =>
                    handleOwnerStatusUpdate(result.status === 'confirmed' ? 'pending' : 'confirmed')
                  }
                  className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-md border transition-colors cursor-pointer disabled:opacity-60 ${
                    result.status === 'confirmed'
                      ? 'bg-[#EFF6FF] border-[#2563EB] text-[#1D4ED8]'
                      : 'bg-white border-[#8C3949] text-[#8C3949] hover:bg-[#FDF4F5]'
                  }`}
                >
                  <span
                    className={`w-4 h-4 rounded-xs border flex items-center justify-center ${
                      result.status === 'confirmed'
                        ? 'bg-[#2563EB] border-[#2563EB] text-white'
                        : 'border-[#8C3949] bg-white'
                    }`}
                  >
                    {result.status === 'confirmed' && <Check className="w-3 h-3 stroke-[3]" />}
                  </span>
                  <span>
                    {result.status === 'confirmed' ? 'Owner Confirmed ✓' : 'Owner Tick to Confirm'}
                  </span>
                </button>
              )}
              {isAdmin && result.status !== 'completed' && (
                <button
                  type="button"
                  disabled={updatingStatus}
                  onClick={() => handleOwnerStatusUpdate('completed')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#15803D] rounded-md cursor-pointer disabled:opacity-60"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Mark Completed ✓</span>
                </button>
              )}
              {!isAdmin && result.status === 'pending' && (
                <Link
                  to="/database"
                  className="text-xs font-medium text-[#8C3949] hover:underline"
                >
                  Owner? Unlock Database Portal to tick Confirm →
                </Link>
              )}
              <button
                type="button"
                onClick={() =>
                  setInvoiceModalData({
                    bookingId: result.bookingId,
                    bookingCode: result.bookingCode,
                    invoiceNumber: getInvoiceNumber(result.bookingId),
                    status: result.status,
                    customerName: result.fullName,
                    bookingDate: result.bookingDate,
                    timeSlot: result.timeSlot,
                    createdAt: result.createdAt,
                    completedAt: result.completedAt,
                    isOutstation,
                    serviceNameRaw: result.serviceName,
                    servicePriceTotal: result.servicePrice,
                    items: parseServiceItems(
                      result.serviceName,
                      result.servicePrice,
                      isOutstation
                    ),
                    notes: displayClientNote,
                    outstation: isOutstation
                      ? {
                          city: displayCity,
                          distanceLabel: displayDistance,
                          venueAddress: displayVenue,
                          ceremonies: displayCeremonies,
                          looksCount: displayLooks,
                          travelArrangement: displayTravel,
                        }
                      : undefined,
                  })
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#241C1B] bg-[#F9F1F2] border border-[#C7A76C] rounded-md hover:bg-[#EFE2E4] cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5 text-[#8C3949]" />
                <span>View Invoice</span>
              </button>
              <button
                type="button"
                onClick={handleClear}
                className="ml-auto px-4 py-2 text-xs font-medium text-[#241C1B] bg-[#FAF7F2] border border-[#D9C49C] rounded-md hover:bg-[#F9F1F2] cursor-pointer"
              >
                Check Another Booking ID
              </button>
            </div>
          </motion.div>
        )}
      </section>

      <InvoiceModal invoice={invoiceModalData} onClose={() => setInvoiceModalData(null)} />
    </div>
  );
}
