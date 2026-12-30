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
  const logoAbsUrl = `${STUDIO.siteUrl.replace(/\/+$/, '')}${STUDIO.logo}`;

  const statusStyle =
    inv.status === 'completed'
      ? 'background:#EBF5EE;color:#245E39;border:1px solid #B7DEC4;'
      : inv.status === 'confirmed'
        ? 'background:#F0F7F2;color:#2F6843;border:1px solid #C2E0CC;'
        : inv.status === 'cancelled'
          ? 'background:#FDF2F2;color:#9B2C2C;border:1px solid #F2C6C6;'
          : 'background:#FEF8EC;color:#8E6116;border:1px solid #EBD49E;';

  const rowsHtml = inv.items
    .map((item, idx) => {
      const zebraBg = idx % 2 === 1 ? 'background:#FDFBF8;' : 'background:#FFFFFF;';
      const priceCell = inv.isOutstation
        ? ''
        : `<td style="padding:12px 14px;border-bottom:1px solid #F0E6E2;text-align:right;font-variant-numeric:tabular-nums;font-weight:700;color:#241C1B;white-space:nowrap;">${escapeHtmlText(formatINR(item.price))}</td>`;
      return `<tr style="${zebraBg}">
        <td style="padding:12px 14px;border-bottom:1px solid #F0E6E2;color:#A68246;font-weight:700;width:48px;vertical-align:top;">${String(idx + 1).padStart(2, '0')}</td>
        <td style="padding:12px 14px;border-bottom:1px solid #F0E6E2;">
          <div style="font-weight:600;color:#241C1B;font-size:13px;">${escapeHtmlText(item.name)}</div>
          <div style="font-size:11px;color:#8C7A77;margin-top:2px;letter-spacing:0.2px;">${escapeHtmlText(item.category)}</div>
        </td>
        ${priceCell}
      </tr>`;
    })
    .join('');

  const itemsSum = inv.items.reduce((sum, item) => sum + Number(item.price || 0), 0);

  const outstationBlock =
    inv.isOutstation && inv.outstation
      ? `<div style="margin-top:20px;background:#F9F1F2;border:1.5px dashed #C7A76C;border-radius:10px;padding:16px 18px;font-size:12px;line-height:1.65;color:#241C1B;">
          <div style="text-transform:uppercase;letter-spacing:1.4px;font-size:10px;font-weight:700;color:#8C3949;margin-bottom:8px;">Outstation Marriage Venue Details</div>
          ${inv.outstation.city ? `<div><strong>Destination City:</strong> ${escapeHtmlText(inv.outstation.city)}${inv.outstation.distanceLabel ? ` (${escapeHtmlText(inv.outstation.distanceLabel)})` : ''}</div>` : ''}
          ${inv.outstation.venueAddress ? `<div><strong>Venue Address:</strong> ${escapeHtmlText(inv.outstation.venueAddress)}</div>` : ''}
          ${inv.outstation.ceremonies.length > 0 ? `<div><strong>Ceremonies &amp; Looks:</strong> ${escapeHtmlText(inv.outstation.ceremonies.join(', '))} &middot; ${inv.outstation.looksCount} look${inv.outstation.looksCount > 1 ? 's' : ''}</div>` : ''}
          ${inv.outstation.travelArrangement ? `<div><strong>Travel &amp; Stay:</strong> ${escapeHtmlText(inv.outstation.travelArrangement)}</div>` : ''}
        </div>`
      : '';

  const totalSection = inv.isOutstation
    ? `<div style="margin-top:18px;padding:14px 18px;background:#FAF7F2;border:1px solid #E5D5C5;border-left:4px solid #C7A76C;border-radius:8px;font-size:12px;color:#5F4F4D;line-height:1.6;">
        Outstation travel, stay, and package details are finalized directly with the Studio Owner over call.
      </div>`
    : `<div style="margin-top:20px;display:flex;justify-content:flex-end;">
        <div style="width:100%;max-width:300px;background:#FAF7F2;border:1px solid #E5D5C5;border-radius:10px;padding:14px 18px;">
          ${
            inv.items.length > 1
              ? `<div style="display:flex;justify-content:space-between;font-size:12px;color:#5F4F4D;margin-bottom:8px;padding-bottom:8px;border-bottom:1px dashed #DFCEBD;">
                  <span>Services Subtotal (${inv.items.length})</span>
                  <span style="font-variant-numeric:tabular-nums;font-weight:600;color:#241C1B;">${escapeHtmlText(formatINR(itemsSum || inv.servicePriceTotal))}</span>
                </div>`
              : ''
          }
          <div style="display:flex;justify-content:space-between;align-items:baseline;font-size:15px;font-weight:700;color:#241C1B;">
            <span>Estimated Total</span>
            <span style="color:#6E2937;font-family:Georgia,serif;font-size:18px;font-variant-numeric:tabular-nums;">${escapeHtmlText(formatINR(inv.servicePriceTotal))} <span style="font-size:11px;font-family:Arial,sans-serif;font-weight:500;color:#7A6A67;">onwards</span></span>
          </div>
          <div style="font-size:11px;color:#8C7A77;text-align:right;margin-top:6px;">Payable at studio &middot; Final bill confirmed in-studio</div>
        </div>
      </div>`;

  const stampText =
    inv.status === 'completed'
      ? 'COMPLETED'
      : inv.status === 'confirmed'
        ? 'CONFIRMED'
        : inv.status === 'cancelled'
          ? 'CANCELLED'
          : 'PENDING';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtmlText(inv.invoiceNumber)} — ${escapeHtmlText(STUDIO.name)}</title>
  <style>
    @page { size: A4; margin: 12mm; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    body { margin: 0; padding: 28px 16px; background: #F6EFE9; font-family: Arial, Helvetica, sans-serif; color: #241C1B; }
    @media print { body { padding: 0; background: #FFFFFF; } .sheet { box-shadow: none !important; border: 1px solid #DFCEBD !important; } }
  </style>
</head>
<body>
  <div class="sheet" style="max-width:740px;margin:0 auto;background:#FFFFFF;border:1px solid #E5D5C5;border-radius:16px;overflow:hidden;box-shadow:0 16px 40px rgba(36,28,27,0.08);">
    <!-- Luxury Burgundy & Gold Masthead -->
    <div style="background:#6E2937;color:#FFFFFF;padding:30px 34px 26px;border-bottom:4px solid #C7A76C;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
        <tr>
          <td style="vertical-align:top;padding-right:16px;">
            <table role="presentation" cellpadding="0" cellspacing="0" border="0">
              <tr>
                <td style="vertical-align:top;padding-right:14px;">
                  <img src="${escapeHtmlText(logoAbsUrl)}" alt="${escapeHtmlText(STUDIO.name)}" width="58" height="58" style="display:block;width:58px;height:58px;border-radius:50%;object-fit:cover;border:2px solid #C7A76C;background:#141414;" />
                </td>
                <td style="vertical-align:top;">
                  <div style="font-size:10px;letter-spacing:2px;text-transform:uppercase;color:#F3E5C8;font-weight:700;">${inv.isOutstation ? 'Outstation Booking Summary' : 'Official Studio Invoice'}</div>
                  <div style="font-family:Georgia,'Times New Roman',serif;font-size:27px;font-weight:700;letter-spacing:0.3px;margin-top:3px;">${escapeHtmlText(STUDIO.name)}</div>
                  <div style="font-size:11px;color:#F4DCE0;margin-top:3px;letter-spacing:0.4px;">Hair &bull; Make-Up &bull; Nail Art &bull; Skin Studio</div>
                </td>
              </tr>
            </table>
          </td>
          <td style="vertical-align:top;text-align:right;white-space:nowrap;">
            <div style="font-size:10px;text-transform:uppercase;letter-spacing:1.6px;color:#F3E5C8;">Invoice No.</div>
            <div style="font-family:'Courier New',Courier,monospace;font-size:17px;font-weight:700;margin-top:3px;letter-spacing:0.8px;color:#FFFFFF;">${escapeHtmlText(inv.invoiceNumber)}</div>
            <div style="display:inline-block;margin-top:10px;padding:4px 12px;border-radius:999px;font-size:10px;font-weight:700;letter-spacing:0.8px;text-transform:uppercase;${statusStyle}">${escapeHtmlText(statusText)}</div>
          </td>
        </tr>
      </table>
    </div>

    <!-- Key Meta Strip -->
    <div style="background:#FDFBF8;border-bottom:1px solid #EFE6E3;padding:14px 34px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="font-size:12px;">
        <tr>
          <td style="width:25%;padding-right:10px;">
            <div style="font-size:9px;text-transform:uppercase;letter-spacing:1.2px;color:#A68246;font-weight:700;">Booking ID</div>
            <div style="font-family:'Courier New',Courier,monospace;font-weight:700;color:#6E2937;font-size:14px;margin-top:2px;">${escapeHtmlText(inv.bookingCode)}</div>
          </td>
          <td style="width:25%;padding-right:10px;">
            <div style="font-size:9px;text-transform:uppercase;letter-spacing:1.2px;color:#A68246;font-weight:700;">Issue Date</div>
            <div style="font-weight:600;color:#241C1B;margin-top:2px;">${escapeHtmlText(issuedStr)}</div>
          </td>
          <td style="width:25%;padding-right:10px;">
            <div style="font-size:9px;text-transform:uppercase;letter-spacing:1.2px;color:#A68246;font-weight:700;">Appointment</div>
            <div style="font-weight:600;color:#241C1B;margin-top:2px;">${escapeHtmlText(inv.bookingDate)}</div>
          </td>
          <td style="width:25%;text-align:right;">
            <div style="font-size:9px;text-transform:uppercase;letter-spacing:1.2px;color:#A68246;font-weight:700;">Time Slot</div>
            <div style="font-weight:600;color:#241C1B;margin-top:2px;">${escapeHtmlText(inv.timeSlot)}</div>
          </td>
        </tr>
      </table>
    </div>

    <div style="padding:26px 34px 30px;">
      <!-- From / Billed To Cards -->
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-bottom:22px;">
        <tr>
          <td style="width:50%;vertical-align:top;padding-right:10px;">
            <div style="border:1px solid #EFE6E3;border-radius:10px;padding:14px 16px;background:#FFFFFF;height:100%;">
              <div style="font-size:9px;text-transform:uppercase;letter-spacing:1.4px;color:#A68246;font-weight:700;margin-bottom:6px;">Billed To</div>
              <div style="font-family:Georgia,serif;font-size:18px;font-weight:700;color:#241C1B;">${escapeHtmlText(inv.customerName)}</div>
              ${inv.phone ? `<div style="color:#5F4F4D;font-size:12px;margin-top:4px;">+91 ${escapeHtmlText(inv.phone)}</div>` : ''}
              ${inv.customerEmail ? `<div style="color:#5F4F4D;font-size:12px;margin-top:2px;word-break:break-all;">${escapeHtmlText(inv.customerEmail)}</div>` : ''}
            </div>
          </td>
          <td style="width:50%;vertical-align:top;padding-left:10px;">
            <div style="border:1px solid #EFE6E3;border-radius:10px;padding:14px 16px;background:#FAF7F2;height:100%;">
              <div style="font-size:9px;text-transform:uppercase;letter-spacing:1.4px;color:#A68246;font-weight:700;margin-bottom:6px;">Service Provider</div>
              <div style="font-weight:700;color:#241C1B;font-size:13px;">${escapeHtmlText(STUDIO.name)}</div>
              <div style="color:#5F4F4D;font-size:11px;line-height:1.5;margin-top:3px;">${escapeHtmlText(STUDIO.address)}</div>
              <div style="color:#5F4F4D;font-size:11px;margin-top:4px;">+91 ${escapeHtmlText(STUDIO.phones[0])} &middot; ${escapeHtmlText(STUDIO.email)}</div>
              <div style="color:#8C3949;font-size:11px;font-weight:600;margin-top:4px;">${inv.isOutstation ? 'Long-Distance Marriage Booking' : 'Studio Visit (Godhra)'}</div>
            </div>
          </td>
        </tr>
      </table>

      <!-- Itemized Services Table -->
      <div style="border:1px solid #E5D5C5;border-radius:10px;overflow:hidden;">
        <table style="width:100%;border-collapse:collapse;font-size:13px;">
          <thead>
            <tr style="background:#F9F1F2;border-bottom:1.5px solid #DFCEBD;text-align:left;font-size:10px;text-transform:uppercase;letter-spacing:1.2px;color:#6E2937;">
              <th style="padding:11px 14px;width:48px;">#</th>
              <th style="padding:11px 14px;">Selected Service${inv.items.length > 1 ? `s (${inv.items.length})` : ''}</th>
              ${inv.isOutstation ? '' : '<th style="padding:11px 14px;text-align:right;">Amount</th>'}
            </tr>
          </thead>
          <tbody>
            ${rowsHtml}
          </tbody>
        </table>
      </div>

      ${totalSection}
      ${outstationBlock}

      ${inv.notes ? `<div style="margin-top:16px;padding:12px 16px;background:#FAF7F2;border:1px solid #E7DCD6;border-radius:8px;font-size:12px;color:#4A3E3C;line-height:1.55;"><strong>Client Notes:</strong> ${escapeHtmlText(inv.notes)}</div>` : ''}

      <!-- Signature / Seal & Footer -->
      <div style="margin-top:26px;padding-top:18px;border-top:1px solid #EFE6E3;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
          <tr>
            <td style="vertical-align:bottom;font-size:11px;color:#7A6A67;line-height:1.6;">
              <div style="font-weight:700;color:#241C1B;font-size:12px;margin-bottom:2px;">Thank you for choosing ${escapeHtmlText(STUDIO.name)}!</div>
              <div>Please show Booking ID <strong style="color:#6E2937;font-family:'Courier New',Courier,monospace;">${escapeHtmlText(inv.bookingCode)}</strong> at reception.</div>
              <div style="margin-top:4px;">${escapeHtmlText(STUDIO.timings)} &middot; Instagram: <span style="color:#8C3949;">${escapeHtmlText(STUDIO.instagramHandle)}</span></div>
            </td>
            <td style="vertical-align:bottom;text-align:right;width:150px;">
              <div style="display:inline-block;border:2px solid ${inv.status === 'cancelled' ? '#C53030' : '#C7A76C'};color:${inv.status === 'cancelled' ? '#9B2C2C' : '#6E2937'};border-radius:8px;padding:6px 14px;font-size:11px;font-weight:700;letter-spacing:1.6px;text-transform:uppercase;">
                ${escapeHtmlText(stampText)}
              </div>
              <div style="font-size:10px;color:#8C7A77;margin-top:5px;">Authorized Studio Copy</div>
            </td>
          </tr>
        </table>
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
