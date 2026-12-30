import { useMemo } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Download, Printer, X, MapPin, Calendar, Clock, Phone, Mail } from 'lucide-react';
import { InvoiceData, downloadInvoiceFile, resolveInvoicePricing } from '../lib/invoice';
import { STUDIO, formatINR } from '../lib/constants';
import { StatusLabel } from './StatusLabel';

interface InvoiceModalProps {
  invoice: InvoiceData | null;
  onClose: () => void;
}

export function InvoiceModal({ invoice, onClose }: InvoiceModalProps) {
  const pricing = useMemo(
    () => (invoice ? resolveInvoicePricing(invoice) : null),
    [invoice]
  );

  const handlePrint = () => {
    window.print();
  };

  const handleDownload = () => {
    if (!invoice) return;
    downloadInvoiceFile(invoice);
  };

  return (
    <AnimatePresence>
      {invoice && pricing && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-start justify-center p-2 sm:p-6 overflow-y-auto"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 14 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-3xl my-2 sm:my-6 rounded-xl overflow-hidden bg-white border border-[#DFCEBD] shadow-2xl"
          >
            {/* Sticky Action Toolbar (hidden when printing) */}
            <div className="invoice-no-print sticky top-0 z-10 bg-[#FAF7F2]/95 backdrop-blur-xs border-b border-[#DFCEBD] px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#A68246]">
                  {invoice.isOutstation ? 'Outstation Summary' : 'Studio Invoice'}
                </span>
                <span className="font-mono text-xs font-bold text-[#6E2937] bg-[#F5EAEB] border border-[#E5D5C5] rounded px-2 py-0.5">
                  {invoice.invoiceNumber}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handlePrint}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-[#6E2937] rounded-md hover:bg-[#5B1F2D] transition-colors cursor-pointer"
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

            {/* Printable Luxury Invoice Sheet */}
            <div className="invoice-print-area bg-white">
              {/* Luxury Burgundy & Gold Masthead */}
              <div className="bg-gradient-to-br from-[#5B1F2D] to-[#7A2E3F] text-white px-5 sm:px-8 py-6 border-b-4 border-[#C7A76C] flex flex-col sm:flex-row sm:items-center justify-between gap-5">
                <div className="flex items-center gap-3.5 sm:gap-4">
                  <img
                    src={STUDIO.logo}
                    alt={`${STUDIO.name} crest`}
                    className="w-14 h-14 sm:w-16 sm:h-16 rounded-full object-cover border-2 border-[#E2C688] bg-[#141414] shrink-0 shadow-sm"
                  />
                  <div>
                    <p className="text-[9.5px] font-semibold uppercase tracking-[0.22em] text-[#F3E5C8]">
                      {invoice.isOutstation
                        ? 'Outstation Booking Summary'
                        : 'Official Studio Invoice'}
                    </p>
                    <h2 className="font-serif text-2xl sm:text-[28px] font-bold text-white mt-0.5 leading-tight">
                      {STUDIO.name}
                    </h2>
                    <p className="text-[11px] text-[#F4DCE0] tracking-wide mt-1">
                      Hair · Make-Up · Nail Art · Skin Studio · Godhra
                    </p>
                  </div>
                </div>

                <div className="sm:text-right space-y-2 shrink-0">
                  <div>
                    <p className="text-[9.5px] uppercase tracking-[0.18em] text-[#F3E5C8] font-semibold">
                      Invoice Number
                    </p>
                    <p className="inline-block mt-1 font-mono text-sm sm:text-base font-bold text-white tracking-wider bg-white/10 border border-[#E2C688]/45 rounded px-2.5 py-1">
                      {invoice.invoiceNumber}
                    </p>
                  </div>
                  <div className="flex sm:justify-end">
                    <StatusLabel status={invoice.status} />
                  </div>
                </div>
              </div>
              <div className="h-0.5 bg-[#F3E5C8]" />

              {/* Key Meta Strip */}
              <div className="bg-[#FDFBF8] border-b border-[#EFE5DF] px-5 sm:px-8 py-3.5 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="sm:pr-3 sm:border-r sm:border-[#EFE5DF]">
                  <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-[#A68246]">
                    Booking ID
                  </p>
                  <p className="font-mono text-sm font-bold text-[#6E2937] mt-0.5">
                    {invoice.bookingCode}
                  </p>
                </div>
                <div className="sm:px-3 sm:border-r sm:border-[#EFE5DF]">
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
                <div className="sm:px-3 sm:border-r sm:border-[#EFE5DF]">
                  <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-[#A68246]">
                    Appointment
                  </p>
                  <p className="inline-flex items-center gap-1 font-semibold text-[#241C1B] tabular-nums mt-0.5">
                    <Calendar className="w-3 h-3 text-[#B08D57] shrink-0" />
                    <span>{invoice.bookingDate}</span>
                  </p>
                </div>
                <div className="sm:pl-3 sm:text-right">
                  <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-[#A68246]">
                    Time Slot
                  </p>
                  <p className="inline-flex sm:justify-end items-center gap-1 font-semibold text-[#241C1B] tabular-nums mt-0.5">
                    <Clock className="w-3 h-3 text-[#B08D57] shrink-0" />
                    <span>{invoice.timeSlot}</span>
                  </p>
                </div>
              </div>

              {/* Invoice Body */}
              <div className="px-5 sm:px-8 py-6 space-y-5">
                {/* Billed To & Service Provider Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
                  <div className="rounded-lg border border-[#EFE5DF] border-t-[3px] border-t-[#C7A76C] bg-white p-4 space-y-1">
                    <p className="text-[9px] uppercase tracking-[0.16em] text-[#A68246] font-semibold">
                      Billed To
                    </p>
                    <p className="font-serif text-xl font-bold text-[#241C1B] leading-snug">
                      {invoice.customerName}
                    </p>
                    {invoice.phone && (
                      <p className="text-[#5F4F4D] tabular-nums inline-flex items-center gap-1.5 pt-0.5">
                        <Phone className="w-3 h-3 text-[#A68246] shrink-0" />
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

                  <div className="rounded-lg border border-[#EFE5DF] border-t-[3px] border-t-[#6E2937] bg-[#FAF7F2] p-4 space-y-1">
                    <p className="text-[9px] uppercase tracking-[0.16em] text-[#6E2937] font-semibold">
                      Service Provider
                    </p>
                    <p className="font-semibold text-[#241C1B] text-[13px]">{STUDIO.name}</p>
                    <p className="text-[11px] text-[#5F4F4D] leading-relaxed">{STUDIO.address}</p>
                    <p className="text-[11px] text-[#5F4F4D] tabular-nums">
                      +91 {STUDIO.phones[0]} · {STUDIO.email}
                    </p>
                    <p className="text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[#8C3949] pt-1">
                      {invoice.isOutstation
                        ? 'Long-Distance Marriage Booking'
                        : 'Studio Visit · Godhra'}
                    </p>
                  </div>
                </div>

                {/* Services Table */}
                <div className="border border-[#DFCEBD] rounded-lg overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left">
                      <thead>
                        <tr className="bg-[#F8EFEF] border-b-[1.5px] border-[#C7A76C] text-[9.5px] font-semibold uppercase tracking-[0.14em] text-[#5B1F2D]">
                          <th className="py-3 px-3 sm:px-4 w-10">#</th>
                          <th className="py-3 px-3">
                            Selected Service{pricing.items.length > 1 ? `s (${pricing.items.length})` : ''}
                          </th>
                          {pricing.showPrices ? (
                            <>
                              <th className="py-3 px-2 text-center w-12">Qty</th>
                              <th className="py-3 px-3 text-right whitespace-nowrap">Rate (₹)</th>
                              <th className="py-3 px-3 sm:px-4 text-right whitespace-nowrap">Amount (₹)</th>
                            </>
                          ) : (
                            <th className="py-3 px-4 text-right">Category</th>
                          )}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EFE5DF] text-xs">
                        {pricing.items.map((item, idx) => (
                          <tr
                            key={`${item.name}-${idx}`}
                            className={idx % 2 === 1 ? 'bg-[#FDFBF8]' : 'bg-white'}
                          >
                            <td className="py-3 px-3 sm:px-4 text-[#A68246] font-bold tabular-nums align-top">
                              {String(idx + 1).padStart(2, '0')}
                            </td>
                            <td className="py-3 px-3 align-top">
                              <p className="font-semibold text-[#241C1B] text-[13px]">{item.name}</p>
                              {pricing.showPrices && (
                                <p className="text-[10.5px] text-[#8C7A77] mt-0.5">{item.category}</p>
                              )}
                            </td>
                            {pricing.showPrices ? (
                              <>
                                <td className="py-3 px-2 text-center text-[#5F4F4D] tabular-nums align-top">
                                  1
                                </td>
                                <td className="py-3 px-3 text-right text-[#5F4F4D] tabular-nums align-top whitespace-nowrap">
                                  {formatINR(item.price)}
                                </td>
                                <td className="py-3 px-3 sm:px-4 text-right font-bold text-[#241C1B] tabular-nums align-top whitespace-nowrap">
                                  {formatINR(item.price)}
                                </td>
                              </>
                            ) : (
                              <td className="py-3 px-4 text-right text-[11px] text-[#6E5C59] align-top whitespace-nowrap">
                                {item.category}
                              </td>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Totals / Outstation Pricing Note */}
                {!pricing.showPrices ? (
                  <div className="rounded-lg border border-[#E5D5C5] border-l-4 border-l-[#C7A76C] bg-[#FAF7F2] px-4 py-3 text-xs text-[#5F4F4D] leading-relaxed">
                    Outstation travel, stay, and customized package charges are finalized directly
                    with the Studio Owner over call.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-start">
                    <div className="sm:col-span-7 space-y-2.5">
                      {pricing.amountInWords && (
                        <div className="rounded-lg border border-[#EFE5DF] border-l-[3px] border-l-[#C7A76C] bg-[#FDFBF8] px-3.5 py-2.5">
                          <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-[#A68246]">
                            Amount in Words
                          </p>
                          <p className="text-xs font-semibold text-[#241C1B] mt-0.5 leading-snug">
                            {pricing.amountInWords}
                          </p>
                        </div>
                      )}
                      <div className="text-[11px] text-[#7A6A67] leading-relaxed">
                        <p>
                          <strong className="text-[#5B1F2D]">Payment Modes:</strong> Cash · UPI ·
                          Card at Studio
                        </p>
                        <p className="text-[10.5px]">
                          Final bill confirmed in-studio based on hair length &amp; product choice.
                        </p>
                      </div>
                    </div>

                    <div className="sm:col-span-5 rounded-lg border border-[#DFCEBD] overflow-hidden bg-white">
                      <div className="px-4 py-3 bg-[#FDFBF8] space-y-1.5 text-xs">
                        <div className="flex items-center justify-between text-[#5F4F4D]">
                          <span>Services Subtotal ({pricing.items.length})</span>
                          <span className="font-semibold text-[#241C1B] tabular-nums">
                            {formatINR(pricing.subtotal)}
                          </span>
                        </div>
                        {pricing.adjustment !== 0 && (
                          <div className="flex items-center justify-between text-[#5F4F4D]">
                            <span>
                              {pricing.adjustment < 0 ? 'Discount / Adjustment' : 'Additional Charge'}
                            </span>
                            <span
                              className={`font-semibold tabular-nums ${
                                pricing.adjustment < 0 ? 'text-[#15803D]' : 'text-[#241C1B]'
                              }`}
                            >
                              {pricing.adjustment < 0 ? '-' : '+'}
                              {formatINR(Math.abs(pricing.adjustment))}
                            </span>
                          </div>
                        )}
                        <div className="flex items-center justify-between text-[#5F4F4D]">
                          <span>Booking Fee</span>
                          <span className="font-semibold text-[#15803D]">Free</span>
                        </div>
                      </div>
                      <div className="px-4 py-3 bg-gradient-to-br from-[#5B1F2D] to-[#7A2E3F] border-t-2 border-[#C7A76C] flex items-center justify-between gap-3">
                        <div>
                          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#F3E5C8]">
                            Total Amount
                          </p>
                          <p className="text-[9.5px] text-[#F4DCE0]">Payable at Studio</p>
                        </div>
                        <div className="text-right">
                          <p className="font-serif text-[22px] font-bold text-white tabular-nums leading-none">
                            {formatINR(pricing.total)}
                          </p>
                          <p className="text-[9.5px] text-[#F3E5C8] mt-0.5">onwards</p>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Outstation Venue Block */}
                {invoice.isOutstation && invoice.outstation && (
                  <div className="rounded-lg border border-dashed border-[#C7A76C] bg-[#FBF5F6] p-4 text-xs text-[#241C1B] space-y-1.5">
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

                {/* Footer & Authorized Signatory */}
                <div className="pt-4 border-t-[1.5px] border-[#EFE5DF] flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                  <div className="text-[11px] text-[#7A6A67] space-y-1">
                    <p className="font-serif font-bold text-[#241C1B] text-sm">
                      Thank you for choosing {STUDIO.name}
                    </p>
                    <p>
                      Please present Booking ID{' '}
                      <strong className="font-mono text-[#6E2937]">{invoice.bookingCode}</strong> at
                      studio reception.
                    </p>
                    <p className="text-[10.5px]">
                      {STUDIO.timings} · Instagram:{' '}
                      <span className="text-[#8C3949] font-medium">{STUDIO.instagramHandle}</span>
                    </p>
                  </div>
                  <div className="sm:text-right shrink-0">
                    <div
                      className={`inline-block rounded-md border-2 px-3.5 py-1 text-[11px] font-bold uppercase tracking-[0.18em] ${
                        invoice.status === 'cancelled'
                          ? 'border-[#C53030] bg-[#FDF2F2] text-[#9B2C2C]'
                          : 'border-[#C7A76C] bg-[#FDFBF6] text-[#5B1F2D]'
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
                    <div className="border-t border-[#D8C7B8] mt-3.5 mb-1 w-36 sm:ml-auto" />
                    <p className="text-[9.5px] uppercase tracking-[0.12em] text-[#8C7A77]">
                      Authorized Signatory
                    </p>
                  </div>
                </div>
              </div>

              {/* Bottom Gold-Burgundy Brand Band */}
              <div className="bg-[#5B1F2D] text-[#F3E5C8] px-5 sm:px-8 py-2.5 text-[10px] text-center tracking-wide">
                {STUDIO.name} · Godhra, Gujarat · +91 {STUDIO.phones[0]} · Computer-generated studio invoice
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
