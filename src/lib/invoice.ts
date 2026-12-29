import { BookingStatus, STUDIO, formatINR } from './constants';
import { formatBookingCode } from './bookings';
import { SERVICES, StudioService } from './services';

export const MULTI_SERVICE_DELIMITER = ' • ';

export interface InvoiceLineItem {
  name: string;
  category: string;
  price: number;
}

export interface InvoiceData {
  bookingId: string;
  bookingCode: string;
  invoiceNumber: string;
  status: BookingStatus;
  customerName: string;
  customerEmail?: string;
  phone?: string;
  bookingDate: string;
  timeSlot: string;
  createdAt: string;
  confirmedAt?: string | null;
  completedAt?: string | null;
  isOutstation: boolean;
  serviceNameRaw: string;
  servicePriceTotal: number;
  items: InvoiceLineItem[];
  notes?: string;
  outstation?: {
    city: string;
    distanceLabel: string;
    venueAddress: string;
    ceremonies: string[];
    looksCount: number;
    travelArrangement: string;
  };
}

export function getInvoiceNumber(bookingId: string): string {
  const code = formatBookingCode(bookingId);
  return `INV-PBS-${code}`;
}

export function joinServiceNames(services: StudioService[]): string {
  return services
    .map((s) => s.name.trim())
    .filter(Boolean)
    .join(MULTI_SERVICE_DELIMITER);
}

export function calculateServicesTotal(services: StudioService[]): number {
  return services.reduce((sum, s) => sum + Math.max(0, Number(s.price || 0)), 0);
}

export function parseServiceItems(
  rawServiceName: string,
  totalPrice: number,
  isOutstation: boolean
): InvoiceLineItem[] {
  const cleaned = (rawServiceName || '').trim();
  if (!cleaned) {
    return [{ name: 'Salon Service', category: 'Studio Service', price: isOutstation ? 0 : totalPrice }];
  }

  // Split by our canonical multi-service delimiter ' • ', fallback to ' | ' or ';'
  const parts = cleaned.includes(MULTI_SERVICE_DELIMITER)
    ? cleaned.split(MULTI_SERVICE_DELIMITER)
    : cleaned.includes(' | ')
      ? cleaned.split(' | ')
      : [cleaned];

  const names = parts.map((p) => p.trim()).filter(Boolean);
  const serviceMap = new Map<string, StudioService>();
  for (const svc of SERVICES) {
    serviceMap.set(svc.name.trim().toLowerCase(), svc);
  }

  const matched: InvoiceLineItem[] = names.map((name) => {
    const found = serviceMap.get(name.toLowerCase());
    return {
      name,
      category: found?.category || (isOutstation ? 'Outstation Marriage' : 'Studio Service'),
      price: isOutstation ? 0 : found ? Number(found.price) : 0,
    };
  });

  if (isOutstation) {
    return matched;
  }

  // Preserve exact stored totalPrice for single-item bookings or catalog mismatches
  if (matched.length === 1) {
    matched[0].price = Math.max(0, Number(totalPrice || matched[0].price || 0));
    return matched;
  }

  // If any multi-item wasn't in catalog with price 0, leave line prices as catalog value (or allocate remainder only if total doesn't match and all zero)
  const sum = matched.reduce((acc, item) => acc + item.price, 0);
  if (sum === 0 && totalPrice > 0) {
    matched[0].price = totalPrice;
  }
  return matched;
}

function escapeHtmlText(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getStatusLabelText(status: BookingStatus): string {
  if (status === 'completed') return 'Completed ✓';
  if (status === 'confirmed') return 'Confirmed ✓';
  if (status === 'cancelled') return 'Cancelled';
  return 'Pending Owner Tick';
}

export function buildDownloadableInvoiceHtml(inv: InvoiceData): string {
  const issuedStr = new Date(inv.createdAt || Date.now()).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const statusText = getStatusLabelText(inv.status);

  const rowsHtml = inv.items
    .map((item, idx) => {
      const priceCell = inv.isOutstation
        ? ''
        : `<td style="padding:10px 12px;border-bottom:1px solid #EFE6E3;text-align:right;font-variant-numeric:tabular-nums;font-weight:500;">${escapeHtmlText(formatINR(item.price))}</td>`;
      return `<tr>
        <td style="padding:10px 12px;border-bottom:1px solid #EFE6E3;color:#8C7A77;width:44px;">${idx + 1}</td>
        <td style="padding:10px 12px;border-bottom:1px solid #EFE6E3;">
          <div style="font-weight:600;color:#241C1B;">${escapeHtmlText(item.name)}</div>
          <div style="font-size:11px;color:#8C7A77;margin-top:2px;">${escapeHtmlText(item.category)}</div>
        </td>
        ${priceCell}
      </tr>`;
    })
    .join('');

  const outstationBlock =
    inv.isOutstation && inv.outstation
      ? `<div style="margin-top:20px;background:#F9F1F2;border:1px solid #D9C49C;border-radius:8px;padding:14px 16px;font-size:12px;line-height:1.6;">
          <div style="text-transform:uppercase;letter-spacing:1.2px;font-size:10px;font-weight:700;color:#A68246;margin-bottom:6px;">Outstation Marriage Venue Details</div>
          ${inv.outstation.city ? `<div><strong>Destination City:</strong> ${escapeHtmlText(inv.outstation.city)}${inv.outstation.distanceLabel ? ` (${escapeHtmlText(inv.outstation.distanceLabel)})` : ''}</div>` : ''}
          ${inv.outstation.venueAddress ? `<div><strong>Venue:</strong> ${escapeHtmlText(inv.outstation.venueAddress)}</div>` : ''}
          ${inv.outstation.ceremonies.length > 0 ? `<div><strong>Ceremonies &amp; Looks:</strong> ${escapeHtmlText(inv.outstation.ceremonies.join(', '))} &middot; ${inv.outstation.looksCount} look${inv.outstation.looksCount > 1 ? 's' : ''}</div>` : ''}
          ${inv.outstation.travelArrangement ? `<div><strong>Travel &amp; Stay:</strong> ${escapeHtmlText(inv.outstation.travelArrangement)}</div>` : ''}
        </div>`
      : '';

  const totalSection = inv.isOutstation
    ? `<div style="margin-top:16px;padding:12px 16px;background:#FAF7F2;border:1px solid #E5D5C5;border-radius:8px;font-size:12px;color:#5F4F4D;">
        Outstation travel, stay, and package details are finalized directly with the Studio Owner over call.
      </div>`
    : `<div style="margin-top:16px;display:flex;justify-content:flex-end;">
        <div style="min-width:240px;border-top:2px solid #C7A76C;padding-top:10px;">
          <div style="display:flex;justify-content:space-between;font-size:15px;font-weight:700;color:#241C1B;">
            <span>Estimated Total</span>
            <span style="color:#8C3949;font-variant-numeric:tabular-nums;">${escapeHtmlText(formatINR(inv.servicePriceTotal))} onwards</span>
          </div>
          <div style="font-size:11px;color:#8C7A77;text-align:right;margin-top:4px;">Payable at studio · Final bill confirmed in-studio</div>
        </div>
      </div>`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtmlText(inv.invoiceNumber)} — ${escapeHtmlText(STUDIO.name)}</title>
</head>
<body style="margin:0;padding:32px 16px;background:#FAF7F2;font-family:Arial,Helvetica,sans-serif;color:#241C1B;">
  <div style="max-width:720px;margin:0 auto;background:#FFFFFF;border:1px solid #E5D5C5;border-radius:12px;overflow:hidden;">
    <div style="background:#181312;color:#FFFFFF;padding:28px 32px;border-bottom:3px solid #C7A76C;display:flex;justify-content:space-between;align-items:flex-start;gap:16px;">
      <div>
        <div style="font-size:10px;letter-spacing:2px;text-transform:uppercase;color:#D9B97D;margin-bottom:6px;">${inv.isOutstation ? 'Booking Confirmation &amp; Summary' : 'Studio Service Invoice'}</div>
        <div style="font-family:Georgia,serif;font-size:26px;font-weight:700;">${escapeHtmlText(STUDIO.name)}</div>
        <div style="font-size:11px;color:#E5D5C5;margin-top:6px;max-width:340px;line-height:1.5;">${escapeHtmlText(STUDIO.address)}<br/>Phone: +91 ${escapeHtmlText(STUDIO.phones[0])} &middot; ${escapeHtmlText(STUDIO.email)}</div>
      </div>
      <div style="text-align:right;">
        <div style="font-size:11px;text-transform:uppercase;letter-spacing:1.4px;color:#D9B97D;">Invoice No.</div>
        <div style="font-family:monospace;font-size:16px;font-weight:700;margin-top:2px;">${escapeHtmlText(inv.invoiceNumber)}</div>
        <div style="font-size:11px;color:#E5D5C5;margin-top:8px;">Booking ID: <strong style="font-family:monospace;color:#FFFFFF;">${escapeHtmlText(inv.bookingCode)}</strong></div>
        <div style="font-size:11px;color:#E5D5C5;margin-top:2px;">Issued: ${escapeHtmlText(issuedStr)}</div>
        <div style="display:inline-block;margin-top:8px;padding:3px 10px;border-radius:4px;font-size:11px;font-weight:700;background:#FAF7F2;color:#241C1B;">${escapeHtmlText(statusText)}</div>
      </div>
    </div>

    <div style="padding:28px 32px;">
      <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:16px;margin-bottom:22px;padding-bottom:16px;border-bottom:1px solid #EFE6E3;font-size:13px;">
        <div>
          <div style="font-size:10px;text-transform:uppercase;letter-spacing:1.2px;color:#A68246;font-weight:700;margin-bottom:4px;">Billed To</div>
          <div style="font-family:Georgia,serif;font-size:18px;font-weight:700;">${escapeHtmlText(inv.customerName)}</div>
          ${inv.phone ? `<div style="color:#5F4F4D;margin-top:2px;">+91 ${escapeHtmlText(inv.phone)}</div>` : ''}
          ${inv.customerEmail ? `<div style="color:#5F4F4D;font-size:12px;">${escapeHtmlText(inv.customerEmail)}</div>` : ''}
        </div>
        <div style="text-align:right;">
          <div style="font-size:10px;text-transform:uppercase;letter-spacing:1.2px;color:#A68246;font-weight:700;margin-bottom:4px;">Appointment Schedule</div>
          <div style="font-weight:600;color:#241C1B;">${escapeHtmlText(inv.bookingDate)}</div>
          <div style="color:#5F4F4D;margin-top:2px;">${escapeHtmlText(inv.timeSlot)}</div>
          <div style="font-size:11px;color:#8C7A77;margin-top:4px;">${inv.isOutstation ? 'Long-Distance Marriage Booking' : 'Studio Visit (Godhra)'}</div>
        </div>
      </div>

      <table style="width:100%;border-collapse:collapse;font-size:13px;">
        <thead>
          <tr style="background:#F9F1F2;border-bottom:1px solid #E5D5C5;text-align:left;font-size:11px;text-transform:uppercase;letter-spacing:1px;color:#5F4F4D;">
            <th style="padding:10px 12px;">#</th>
            <th style="padding:10px 12px;">Service</th>
            ${inv.isOutstation ? '' : '<th style="padding:10px 12px;text-align:right;">Amount</th>'}
          </tr>
        </thead>
        <tbody>
          ${rowsHtml}
        </tbody>
      </table>

      ${totalSection}
      ${outstationBlock}

      ${inv.notes ? `<div style="margin-top:16px;padding:12px 14px;background:#FAF7F2;border:1px solid #E7DCD6;border-radius:8px;font-size:12px;color:#4A3E3C;"><strong>Client Notes:</strong> ${escapeHtmlText(inv.notes)}</div>` : ''}

      <div style="margin-top:28px;padding-top:16px;border-top:1px solid #EFE6E3;display:flex;justify-content:space-between;flex-wrap:wrap;gap:12px;font-size:11px;color:#8C7A77;">
        <div>Thank you for choosing ${escapeHtmlText(STUDIO.name)}!</div>
        <div>Show Booking ID <strong style="color:#8C3949;font-family:monospace;">${escapeHtmlText(inv.bookingCode)}</strong> at reception.</div>
      </div>
    </div>
  </div>
</body>
</html>`;
}

export function downloadInvoiceFile(inv: InvoiceData): void {
  const html = buildDownloadableInvoiceHtml(inv);
  const blob = new Blob([html], { type: 'text/html;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${inv.invoiceNumber}.html`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
