import { AnimatePresence, motion } from 'framer-motion';
import { Download, Printer, X, MapPin, Calendar, Clock, Phone, Mail } from 'lucide-react';
import { InvoiceData, downloadInvoiceFile } from '../lib/invoice';
import { STUDIO, formatINR } from '../lib/constants';
import { StatusLabel } from './StatusLabel';

interface InvoiceModalProps {
  invoice: InvoiceData | null;
  onClose: () => void;
}

export function InvoiceModal({ invoice, onClose }: InvoiceModalProps) {
  const handlePrint = () => {
    window.print();
  };

  const handleDownload = () => {
    if (!invoice) return;
    downloadInvoiceFile(invoice);
  };

  return (
    <AnimatePresence>
      {invoice && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-start sm:items-center justify-center p-3 sm:p-6 overflow-y-auto"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 14 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl my-auto rounded-2xl overflow-hidden bg-white border border-[#E5D5C5] shadow-2xl"
          >
            {/* Action Toolbar (hidden when printing) */}
            <div className="invoice-no-print bg-[#FAF7F2] border-b border-[#E5D5C5] px-5 py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold uppercase tracking-[0.12em] text-[#A68246]">
                  {invoice.isOutstation ? 'Booking Invoice & Summary' : 'Booking Invoice'}
                </span>
                <span className="font-mono text-xs font-bold text-[#8C3949]">
                  {invoice.invoiceNumber}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handlePrint}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#8C3949] rounded-md hover:bg-[#6E2937] transition-colors cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print / Save PDF</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownload}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#241C1B] bg-white border border-[#C7A76C] rounded-md hover:bg-[#F9F1F2] transition-colors cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-[#A68246]" />
                  <span>Download</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close invoice"
                  className="p-1.5 rounded-md border border-[#E7DCD6] bg-white text-[#5F4F4D] hover:text-[#241C1B] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Printable Invoice Sheet */}
            <div className="invoice-print-area bg-white">
              {/* Luxury Burgundy & Gold Masthead */}
              <div className="bg-[#6E2937] text-white px-6 sm:px-8 py-6 border-b-4 border-[#C7A76C] flex flex-col sm:flex-row sm:items-start justify-between gap-5">
                <div className="flex items-start gap-3.5">
                  <img
                    src={STUDIO.logo}
                    alt={`${STUDIO.name} crest`}
                    className="w-14 h-14 rounded-full object-cover border-2 border-[#C7A76C] bg-[#141414] shrink-0 shadow-sm"
                  />
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#F3E5C8]">
                      {invoice.isOutstation
                        ? 'Outstation Booking Summary'
                        : 'Official Studio Invoice'}
                    </p>
                    <h2 className="font-serif text-2xl sm:text-[26px] font-semibold text-white mt-0.5 leading-tight">
                      {STUDIO.name}
                    </h2>
                    <p className="text-[11px] text-[#F4DCE0] tracking-wide mt-1">
                      Hair · Make-Up · Nail Art · Skin Studio
                    </p>
                  </div>
                </div>

                <div className="sm:text-right space-y-1.5 shrink-0">
                  <p className="text-[10px] uppercase tracking-[0.18em] text-[#F3E5C8]">
                    Invoice No.
                  </p>
                  <p className="font-mono text-base sm:text-lg font-bold text-white tracking-wider">
                    {invoice.invoiceNumber}
                  </p>
                  <div className="pt-0.5 flex sm:justify-end">
                    <StatusLabel status={invoice.status} />
                  </div>
                </div>
              </div>

              {/* Key Meta Strip */}
              <div className="bg-[#FDFBF8] border-b border-[#EFE6E3] px-6 sm:px-8 py-3.5 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div>
                  <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-[#A68246]">
                    Booking ID
                  </p>
                  <p className="font-mono text-sm font-bold text-[#6E2937] mt-0.5">
                    {invoice.bookingCode}
                  </p>
                </div>
                <div>
                  <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-[#A68246]">
                    Issue Date
                  </p>
                  <p className="font-semibold text-[#241C1B] tabular-nums mt-0.5">
                    {new Date(invoice.createdAt || Date.now()).toLocaleDateString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </p>
                </div>
                <div>
                  <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-[#A68246]">
                    Appointment
                  </p>
                  <p className="inline-flex items-center gap-1 font-semibold text-[#241C1B] tabular-nums mt-0.5">
                    <Calendar className="w-3 h-3 text-[#B08D57]" />
                    <span>{invoice.bookingDate}</span>
                  </p>
                </div>
                <div className="sm:text-right">
                  <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-[#A68246]">
                    Time Slot
                  </p>
                  <p className="inline-flex sm:justify-end items-center gap-1 font-semibold text-[#241C1B] tabular-nums mt-0.5">
                    <Clock className="w-3 h-3 text-[#B08D57]" />
                    <span>{invoice.timeSlot}</span>
                  </p>
                </div>
              </div>

              {/* Invoice Body */}
              <div className="px-6 sm:px-8 py-6 space-y-5">
                {/* Billed To & Service Provider Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
                  <div className="rounded-xl border border-[#EFE6E3] bg-white p-4 space-y-1">
                    <p className="text-[9px] uppercase tracking-[0.16em] text-[#A68246] font-semibold">
                      Billed To
                    </p>
                    <p className="font-serif text-xl font-semibold text-[#241C1B]">
                      {invoice.customerName}
                    </p>
                    {invoice.phone && (
                      <p className="text-[#5F4F4D] tabular-nums inline-flex items-center gap-1.5">
                        <Phone className="w-3 h-3 text-[#A68246]" />
                        <span>+91 {invoice.phone}</span>
                      </p>
                    )}
                    {invoice.customerEmail && (
                      <p className="text-[#5F4F4D] break-all flex items-center gap-1.5">
                        <Mail className="w-3 h-3 text-[#A68246] shrink-0" />
                        <span>{invoice.customerEmail}</span>
                      </p>
                    )}
                  </div>

                  <div className="rounded-xl border border-[#EFE6E3] bg-[#FAF7F2] p-4 space-y-1">
                    <p className="text-[9px] uppercase tracking-[0.16em] text-[#A68246] font-semibold">
                      Service Provider
                    </p>
                    <p className="font-semibold text-[#241C1B] text-[13px]">{STUDIO.name}</p>
                    <p className="text-[11px] text-[#5F4F4D] leading-relaxed">{STUDIO.address}</p>
                    <p className="text-[11px] text-[#5F4F4D] tabular-nums">
                      +91 {STUDIO.phones[0]} · {STUDIO.email}
                    </p>
                    <p className="text-[11px] font-semibold text-[#8C3949] pt-0.5">
                      {invoice.isOutstation
                        ? 'Long-Distance Marriage Booking'
                        : 'Studio Visit (Godhra)'}
                    </p>
                  </div>
                </div>

                {/* Services Table */}
                <div className="border border-[#E5D5C5] rounded-xl overflow-hidden">
                  <table className="w-full border-collapse text-left">
                    <thead>
                      <tr className="bg-[#F9F1F2] border-b border-[#DFCEBD] text-[10px] font-semibold uppercase tracking-[0.14em] text-[#6E2937]">
                        <th className="py-3 px-4 w-12">#</th>
                        <th className="py-3 px-4">
                          Selected Service{invoice.items.length > 1 ? `s (${invoice.items.length})` : ''}
                        </th>
                        {!invoice.isOutstation && (
                          <th className="py-3 px-4 text-right">Amount</th>
                        )}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F0E6E2] text-xs">
                      {invoice.items.map((item, idx) => (
                        <tr
                          key={`${item.name}-${idx}`}
                          className={idx % 2 === 1 ? 'bg-[#FDFBF8]' : 'bg-white'}
                        >
                          <td className="py-3 px-4 text-[#A68246] font-semibold tabular-nums align-top">
                            {String(idx + 1).padStart(2, '0')}
                          </td>
                          <td className="py-3 px-4">
                            <p className="font-semibold text-[#241C1B] text-[13px]">{item.name}</p>
                            <p className="text-[11px] text-[#8C7A77] mt-0.5">{item.category}</p>
                          </td>
                          {!invoice.isOutstation && (
                            <td className="py-3 px-4 text-right font-bold text-[#241C1B] tabular-nums align-top whitespace-nowrap">
                              {formatINR(item.price)}
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Total / Outstation Pricing Note */}
                {invoice.isOutstation ? (
                  <div className="rounded-lg border border-[#E5D5C5] border-l-4 border-l-[#C7A76C] bg-[#FAF7F2] px-4 py-3 text-xs text-[#5F4F4D] leading-relaxed">
                    Outstation travel, accommodation, and package charges are finalized directly
                    with the Studio Owner over call.
                  </div>
                ) : (
                  <div className="flex justify-end">
                    <div className="w-full sm:w-80 rounded-xl border border-[#E5D5C5] bg-[#FAF7F2] px-5 py-3.5 space-y-2">
                      {invoice.items.length > 1 && (
                        <div className="flex items-center justify-between text-xs text-[#5F4F4D] pb-2 border-b border-dashed border-[#DFCEBD]">
                          <span>Services Subtotal ({invoice.items.length})</span>
                          <span className="font-semibold text-[#241C1B] tabular-nums">
                            {formatINR(
                              invoice.items.reduce((sum, i) => sum + Number(i.price || 0), 0) ||
                                invoice.servicePriceTotal
                            )}
                          </span>
                        </div>
                      )}
                      <div className="flex items-baseline justify-between gap-3">
                        <span className="text-sm font-semibold text-[#241C1B]">
                          Estimated Total
                        </span>
                        <span className="font-serif text-xl font-bold text-[#6E2937] tabular-nums">
                          {formatINR(invoice.servicePriceTotal)}{' '}
                          <span className="font-sans text-[11px] font-medium text-[#7A6A67]">
                            onwards
                          </span>
                        </span>
                      </div>
                      <p className="text-[11px] text-[#8C7A77] text-right">
                        Payable at studio · Final bill confirmed in-studio
                      </p>
                    </div>
                  </div>
                )}

                {/* Outstation Venue Block */}
                {invoice.isOutstation && invoice.outstation && (
                  <div className="rounded-xl border border-dashed border-[#C7A76C] bg-[#F9F1F2] p-4 text-xs text-[#241C1B] space-y-1.5">
                    <p className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#8C3949]">
                      <MapPin className="w-3.5 h-3.5 text-[#8C3949]" />
                      <span>Outstation Marriage Venue Details</span>
                    </p>
                    {invoice.outstation.city && (
                      <p>
                        <strong>Destination City:</strong> {invoice.outstation.city}
                        {invoice.outstation.distanceLabel
                          ? ` (${invoice.outstation.distanceLabel})`
                          : ''}
                      </p>
                    )}
                    {invoice.outstation.venueAddress && (
                      <p>
                        <strong>Venue:</strong> {invoice.outstation.venueAddress}
                      </p>
                    )}
                    {invoice.outstation.ceremonies.length > 0 && (
                      <p>
                        <strong>Ceremonies &amp; Looks:</strong>{' '}
                        {invoice.outstation.ceremonies.join(', ')} ·{' '}
                        {invoice.outstation.looksCount} look
                        {invoice.outstation.looksCount > 1 ? 's' : ''}
                      </p>
                    )}
                    {invoice.outstation.travelArrangement && (
                      <p>
                        <strong>Travel &amp; Stay:</strong> {invoice.outstation.travelArrangement}
                      </p>
                    )}
                  </div>
                )}

                {/* Notes */}
                {invoice.notes && (
                  <div className="rounded-lg border border-[#E7DCD6] bg-[#FAF7F2] px-4 py-3 text-xs text-[#4A3E3C]">
                    <strong>Client Notes:</strong> {invoice.notes}
                  </div>
                )}

                {/* Footer & Authorized Stamp */}
                <div className="pt-4 border-t border-[#EFE6E3] flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                  <div className="text-[11px] text-[#7A6A67] space-y-1">
                    <p className="font-semibold text-[#241C1B] text-xs">
                      Thank you for choosing {STUDIO.name}!
                    </p>
                    <p>
                      Show Booking ID{' '}
                      <strong className="font-mono text-[#6E2937]">{invoice.bookingCode}</strong> at
                      studio reception.
                    </p>
                    <p>
                      {STUDIO.timings} · Instagram:{' '}
                      <span className="text-[#8C3949]">{STUDIO.instagramHandle}</span>
                    </p>
                  </div>
                  <div className="sm:text-right shrink-0">
                    <div
                      className={`inline-block rounded-lg border-2 px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.16em] ${
                        invoice.status === 'cancelled'
                          ? 'border-[#C53030] text-[#9B2C2C]'
                          : 'border-[#C7A76C] text-[#6E2937]'
                      }`}
                    >
                      {invoice.status === 'completed'
                        ? 'Completed'
                        : invoice.status === 'confirmed'
                          ? 'Confirmed'
                          : invoice.status === 'cancelled'
                            ? 'Cancelled'
                            : 'Pending'}
                    </div>
                    <p className="text-[10px] text-[#8C7A77] mt-1">Authorized Studio Copy</p>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
