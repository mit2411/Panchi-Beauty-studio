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
              {/* Studio Brand Header */}
              <div className="bg-[#181312] text-white px-6 sm:px-8 py-6 border-b-2 border-[#C7A76C] flex flex-col sm:flex-row sm:items-start justify-between gap-5">
                <div className="flex items-start gap-3.5">
                  <img
                    src={STUDIO.logo}
                    alt={`${STUDIO.name} crest`}
                    className="w-12 h-12 rounded-lg object-cover border border-[#C7A76C] shrink-0"
                  />
                  <div>
                    <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-[#D9B97D]">
                      {invoice.isOutstation
                        ? 'Outstation Booking Invoice'
                        : 'Studio Service Invoice'}
                    </p>
                    <h2 className="font-serif text-2xl font-semibold text-white mt-0.5">
                      {STUDIO.name}
                    </h2>
                    <p className="text-[11px] text-[#E5D5C5] leading-relaxed mt-1 max-w-xs">
                      {STUDIO.address}
                    </p>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-[#D9B97D] mt-1.5 tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <Phone className="w-3 h-3" />
                        +91 {STUDIO.phones[0]}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Mail className="w-3 h-3" />
                        {STUDIO.email}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="sm:text-right space-y-1 shrink-0">
                  <p className="text-[10px] uppercase tracking-[0.16em] text-[#D9B97D]">
                    Invoice No.
                  </p>
                  <p className="font-mono text-base font-bold text-white tracking-wider">
                    {invoice.invoiceNumber}
                  </p>
                  <p className="text-xs text-[#E5D5C5] tabular-nums">
                    Booking ID:{' '}
                    <span className="font-mono font-bold text-white">{invoice.bookingCode}</span>
                  </p>
                  <p className="text-[11px] text-[#CFC2BC] tabular-nums">
                    Issued:{' '}
                    {new Date(invoice.createdAt || Date.now()).toLocaleDateString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </p>
                  <div className="pt-1 flex sm:justify-end">
                    <StatusLabel status={invoice.status} />
                  </div>
                </div>
              </div>

              {/* Invoice Body */}
              <div className="px-6 sm:px-8 py-6 space-y-6">
                {/* Customer & Schedule Row */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pb-5 border-b border-[#EFE6E3] text-sm">
                  <div className="space-y-0.5">
                    <p className="text-[10px] uppercase tracking-[0.14em] text-[#A68246] font-semibold">
                      Billed To
                    </p>
                    <p className="font-serif text-xl font-semibold text-[#241C1B]">
                      {invoice.customerName}
                    </p>
                    {invoice.phone && (
                      <p className="text-xs text-[#5F4F4D] tabular-nums">+91 {invoice.phone}</p>
                    )}
                    {invoice.customerEmail && (
                      <p className="text-xs text-[#5F4F4D] break-all">{invoice.customerEmail}</p>
                    )}
                  </div>

                  <div className="sm:text-right space-y-1">
                    <p className="text-[10px] uppercase tracking-[0.14em] text-[#A68246] font-semibold">
                      Appointment Details
                    </p>
                    <p className="inline-flex sm:justify-end items-center gap-1.5 font-medium text-[#241C1B] text-xs tabular-nums">
                      <Calendar className="w-3.5 h-3.5 text-[#B08D57]" />
                      <span>{invoice.bookingDate}</span>
                      <span aria-hidden="true">·</span>
                      <Clock className="w-3.5 h-3.5 text-[#B08D57]" />
                      <span>{invoice.timeSlot}</span>
                    </p>
                    <p className="text-xs text-[#5F4F4D]">
                      {invoice.isOutstation
                        ? 'Long-Distance Marriage Dispatch'
                        : 'Studio Visit (Godhra)'}
                    </p>
                    {invoice.completedAt && invoice.status === 'completed' && (
                      <p className="text-[11px] font-medium text-[#15803D] tabular-nums">
                        Completed:{' '}
                        {new Date(invoice.completedAt).toLocaleDateString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </p>
                    )}
                  </div>
                </div>

                {/* Services Table */}
                <div className="border border-[#E5D5C5] rounded-lg overflow-hidden">
                  <table className="w-full border-collapse text-left">
                    <thead>
                      <tr className="bg-[#F9F1F2] border-b border-[#E5D5C5] text-[10px] font-semibold uppercase tracking-[0.12em] text-[#5F4F4D]">
                        <th className="py-2.5 px-3.5 w-10">#</th>
                        <th className="py-2.5 px-3.5">
                          Service ({invoice.items.length}{' '}
                          {invoice.items.length === 1 ? 'item' : 'items'})
                        </th>
                        {!invoice.isOutstation && (
                          <th className="py-2.5 px-3.5 text-right">Amount</th>
                        )}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EFE6E3] text-xs">
                      {invoice.items.map((item, idx) => (
                        <tr key={`${item.name}-${idx}`}>
                          <td className="py-3 px-3.5 text-[#8C7A77] tabular-nums align-top">
                            {idx + 1}
                          </td>
                          <td className="py-3 px-3.5">
                            <p className="font-medium text-[#241C1B]">{item.name}</p>
                            <p className="text-[11px] text-[#8C7A77] mt-0.5">{item.category}</p>
                          </td>
                          {!invoice.isOutstation && (
                            <td className="py-3 px-3.5 text-right font-semibold text-[#241C1B] tabular-nums align-top whitespace-nowrap">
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
                  <div className="rounded-lg border border-[#E5D5C5] bg-[#FAF7F2] px-4 py-3 text-xs text-[#5F4F4D] leading-relaxed">
                    Outstation travel, accommodation, and package charges are finalized directly
                    with the Studio Owner over call.
                  </div>
                ) : (
                  <div className="flex justify-end">
                    <div className="w-full sm:w-72 border-t-2 border-[#C7A76C] pt-3 space-y-1">
                      <div className="flex items-center justify-between text-base font-semibold text-[#241C1B]">
                        <span>Estimated Total</span>
                        <span className="text-[#8C3949] tabular-nums">
                          {formatINR(invoice.servicePriceTotal)} onwards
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
                  <div className="rounded-lg border border-[#D9C49C] bg-[#F9F1F2] p-4 text-xs text-[#241C1B] space-y-1.5">
                    <p className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#A68246]">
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

                {/* Footer */}
                <div className="pt-4 border-t border-[#EFE6E3] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-[#8C7A77]">
                  <span>Thank you for choosing {STUDIO.name}!</span>
                  <span>
                    Show Booking ID{' '}
                    <strong className="font-mono text-[#8C3949]">{invoice.bookingCode}</strong> at
                    studio reception.
                  </span>
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
