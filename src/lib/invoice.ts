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

export interface ResolvedInvoicePricing {
  items: InvoiceLineItem[];
  subtotal: number;
  adjustment: number;
  total: number;
  showPrices: boolean;
  amountInWords: string;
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

function normalizeServiceKey(raw: string): string {
  return (raw || '')
    .toLowerCase()
    .replace(/[’‘`]/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeAlphaNumeric(raw: string): string {
  return normalizeServiceKey(raw)
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const SERVICE_EXACT_MAP = new Map<string, StudioService>();
const SERVICE_ALPHA_MAP = new Map<string, StudioService>();
const SERVICES_WITH_COMMA: StudioService[] = [];

for (const svc of SERVICES) {
  SERVICE_EXACT_MAP.set(normalizeServiceKey(svc.name), svc);
  SERVICE_ALPHA_MAP.set(normalizeAlphaNumeric(svc.name), svc);
  if (svc.name.includes(',')) {
    SERVICES_WITH_COMMA.push(svc);
  }
}

function findMatchingService(name: string): StudioService | undefined {
  const exactKey = normalizeServiceKey(name);
  if (!exactKey) return undefined;

  const exactHit = SERVICE_EXACT_MAP.get(exactKey);
  if (exactHit) return exactHit;

  const alphaKey = normalizeAlphaNumeric(name);
  const alphaHit = SERVICE_ALPHA_MAP.get(alphaKey);
  if (alphaHit) return alphaHit;

  // Safe fuzzy match: strip trailing gender suffix if omitted, or match clean substring
  const stripped = alphaKey.replace(/\bfor (women|men|girls)\b$/g, '').trim();
  if (stripped.length >= 6) {
    for (const svc of SERVICES) {
      const svcAlpha = normalizeAlphaNumeric(svc.name);
      const svcStripped = svcAlpha.replace(/\bfor (women|men|girls)\b$/g, '').trim();
      if (svcStripped === stripped) return svc;
    }
    const partialMatches = SERVICES.filter((svc) => {
      const svcAlpha = normalizeAlphaNumeric(svc.name);
      return svcAlpha.includes(stripped) || (svcAlpha.length >= 6 && alphaKey.includes(svcAlpha));
    });
    if (partialMatches.length === 1) {
      return partialMatches[0];
    }
  }

  return undefined;
}

function splitRawServiceNames(raw: string): string[] {
  const cleaned = (raw || '').trim();
  if (!cleaned) return [];

  // Check if entire string matches a single catalog service first
  if (findMatchingService(cleaned)) {
    return [cleaned];
  }

  if (cleaned.includes(MULTI_SERVICE_DELIMITER)) {
    return cleaned.split(MULTI_SERVICE_DELIMITER).map((p) => p.trim()).filter(Boolean);
  }
  if (cleaned.includes('•')) {
    return cleaned.split('•').map((p) => p.trim()).filter(Boolean);
  }
  if (cleaned.includes(' | ')) {
    return cleaned.split(' | ').map((p) => p.trim()).filter(Boolean);
  }
  if (cleaned.includes('|')) {
    return cleaned.split('|').map((p) => p.trim()).filter(Boolean);
  }
  if (cleaned.includes(';')) {
    return cleaned.split(';').map((p) => p.trim()).filter(Boolean);
  }
  if (cleaned.includes('\n')) {
    return cleaned.split(/\r?\n/).map((p) => p.trim()).filter(Boolean);
  }

  // Fallback comma splitting while preserving service names that legitimately contain commas
  if (cleaned.includes(',')) {
    let masked = cleaned;
    const placeholders: { token: string; value: string }[] = [];
    SERVICES_WITH_COMMA.forEach((svc, idx) => {
      const re = new RegExp(svc.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
      if (re.test(masked)) {
        const token = `__SVC_COMMA_${idx}__`;
        placeholders.push({ token, value: svc.name });
        masked = masked.replace(re, token);
      }
    });
    return masked
      .split(',')
      .map((part) => {
        let restored = part.trim();
        for (const p of placeholders) {
          restored = restored.replace(p.token, p.value);
        }
        return restored.trim();
      })
      .filter(Boolean);
  }

  return [cleaned];
}

function distributeAmount(targetIndices: number[], items: InvoiceLineItem[], amount: number): void {
  const safeAmount = Math.max(0, Math.round(amount));
  if (targetIndices.length === 0 || safeAmount <= 0) return;
  const base = Math.floor(safeAmount / targetIndices.length);
  let remainder = safeAmount - base * targetIndices.length;
  targetIndices.forEach((idx, pos) => {
    const extra = pos === targetIndices.length - 1 ? remainder : 0;
    items[idx].price = base + extra;
    remainder -= extra;
  });
}

export function parseServiceItems(
  rawServiceName: string,
  totalPrice: number,
  isOutstation: boolean
): InvoiceLineItem[] {
  const safeTotal = Number.isFinite(Number(totalPrice)) ? Math.max(0, Number(totalPrice)) : 0;
  const names = splitRawServiceNames(rawServiceName);

  if (names.length === 0) {
    return [
      {
        name: 'Salon Service',
        category: isOutstation ? 'Outstation Marriage' : 'Studio Service',
        price: isOutstation ? 0 : safeTotal,
      },
    ];
  }

  const matched: InvoiceLineItem[] = names.map((name) => {
    const found = findMatchingService(name);
    return {
      name: found ? found.name : name,
      category: found?.category || (isOutstation ? 'Outstation Marriage' : 'Studio Service'),
      price: isOutstation ? 0 : found ? Math.max(0, Number(found.price || 0)) : 0,
    };
  });

  if (isOutstation) {
    return matched;
  }

  // Single item: prefer stored total if > 0, else matched catalog price
  if (matched.length === 1) {
    matched[0].price = safeTotal > 0 ? safeTotal : matched[0].price;
    return matched;
  }

  // Multi-item allocation so itemized prices stay complete and consistent
  const knownSum = matched.reduce((acc, item) => acc + item.price, 0);
  const zeroIndices = matched
    .map((item, idx) => (item.price <= 0 ? idx : -1))
    .filter((idx) => idx >= 0);

  if (safeTotal > 0) {
    if (knownSum === 0) {
      distributeAmount(
        matched.map((_, idx) => idx),
        matched,
        safeTotal
      );
    } else if (zeroIndices.length > 0 && safeTotal > knownSum) {
      distributeAmount(zeroIndices, matched, safeTotal - knownSum);
    }
  }

  return matched;
}

export function resolveInvoicePricing(inv: InvoiceData): ResolvedInvoicePricing {
  if (inv.isOutstation) {
    const items =
      inv.items && inv.items.length > 0
        ? inv.items.map((item) => ({ ...item, price: 0 }))
        : parseServiceItems(inv.serviceNameRaw, 0, true);
    return {
      items,
      subtotal: 0,
      adjustment: 0,
      total: 0,
      showPrices: false,
      amountInWords: '',
    };
  }

  const storedTotal = Number.isFinite(Number(inv.servicePriceTotal))
    ? Math.max(0, Number(inv.servicePriceTotal))
    : 0;

  // Always re-resolve if passed items are missing or suspiciously all-zero
  const existingPositive = (inv.items || []).some((item) => Number(item.price || 0) > 0);
  const resolvedItems =
    inv.items && inv.items.length > 0 && existingPositive
      ? inv.items.map((item) => ({
          ...item,
          price: Math.max(0, Number(item.price || 0)),
        }))
      : parseServiceItems(inv.serviceNameRaw, storedTotal, false);

  const subtotal = resolvedItems.reduce((sum, item) => sum + Math.max(0, Number(item.price || 0)), 0);
  const total = storedTotal > 0 ? storedTotal : subtotal;
  const adjustment = storedTotal > 0 && subtotal > 0 ? total - subtotal : 0;

  return {
    items: resolvedItems,
    subtotal: subtotal > 0 ? subtotal : total,
    adjustment,
    total,
    showPrices: true,
    amountInWords: total > 0 ? numberToIndianWords(total) : '',
  };
}

const ONES_WORDS = [
  '',
  'One',
  'Two',
  'Three',
  'Four',
  'Five',
  'Six',
  'Seven',
  'Eight',
  'Nine',
  'Ten',
  'Eleven',
  'Twelve',
  'Thirteen',
  'Fourteen',
  'Fifteen',
  'Sixteen',
  'Seventeen',
  'Eighteen',
  'Nineteen',
];

const TENS_WORDS = [
  '',
  '',
  'Twenty',
  'Thirty',
  'Forty',
  'Fifty',
  'Sixty',
  'Seventy',
  'Eighty',
  'Ninety',
];

function twoDigitsToWords(num: number): string {
  if (num < 20) return ONES_WORDS[num];
  const tens = Math.floor(num / 10);
  const ones = num % 10;
  return `${TENS_WORDS[tens]}${ones ? ` ${ONES_WORDS[ones]}` : ''}`;
}

function threeDigitsToWords(num: number): string {
  const hundreds = Math.floor(num / 100);
  const rest = num % 100;
  const parts: string[] = [];
  if (hundreds > 0) parts.push(`${ONES_WORDS[hundreds]} Hundred`);
  if (rest > 0) parts.push(twoDigitsToWords(rest));
  return parts.join(' ');
}

export function numberToIndianWords(amount: number): string {
  const value = Math.round(Math.max(0, Number(amount) || 0));
  if (value === 0) return 'Rupees Zero Only';

  const parts: string[] = [];
  let rem = value;

  const crore = Math.floor(rem / 10000000);
  if (crore > 0) {
    parts.push(`${threeDigitsToWords(crore)} Crore`);
    rem %= 10000000;
  }

  const lakh = Math.floor(rem / 100000);
  if (lakh > 0) {
    parts.push(`${twoDigitsToWords(lakh)} Lakh`);
    rem %= 100000;
  }

  const thousand = Math.floor(rem / 1000);
  if (thousand > 0) {
    parts.push(`${twoDigitsToWords(thousand)} Thousand`);
    rem %= 1000;
  }

  if (rem > 0) {
    parts.push(threeDigitsToWords(rem));
  }

  return `Rupees ${parts.join(' ')} Only`;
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
  const pricing = resolveInvoicePricing(inv);
  const issuedStr = new Date(inv.createdAt || Date.now()).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const statusText = getStatusLabelText(inv.status);
  const logoAbsUrl = `${STUDIO.siteUrl.replace(/\/+$/, '')}${STUDIO.logo}`;

  const statusStyle =
    inv.status === 'completed'
      ? 'background:#ECFDF3;color:#15803D;border:1px solid #ABEFC6;'
      : inv.status === 'confirmed'
        ? 'background:#EFF6FF;color:#1D4ED8;border:1px solid #BFDBFE;'
        : inv.status === 'cancelled'
          ? 'background:#FDF4F5;color:#8C3949;border:1px solid #E6C5CB;'
          : 'background:#FBF6EA;color:#8C6825;border:1px solid #E8D9B5;';

  const rowsHtml = pricing.items
    .map((item, idx) => {
      const zebraBg = idx % 2 === 1 ? 'background:#FDFBF8;' : 'background:#FFFFFF;';
      if (!pricing.showPrices) {
        return `<tr style="${zebraBg}">
          <td style="padding:13px 14px;border-bottom:1px solid #EFE5DF;color:#A68246;font-weight:700;width:44px;vertical-align:top;">${String(idx + 1).padStart(2, '0')}</td>
          <td style="padding:13px 14px;border-bottom:1px solid #EFE5DF;">
            <div style="font-weight:600;color:#241C1B;font-size:13px;">${escapeHtmlText(item.name)}</div>
          </td>
          <td style="padding:13px 14px;border-bottom:1px solid #EFE5DF;color:#6E5C59;font-size:11px;text-align:right;white-space:nowrap;">${escapeHtmlText(item.category)}</td>
        </tr>`;
      }
      return `<tr style="${zebraBg}">
        <td style="padding:13px 12px;border-bottom:1px solid #EFE5DF;color:#A68246;font-weight:700;width:42px;vertical-align:top;">${String(idx + 1).padStart(2, '0')}</td>
        <td style="padding:13px 12px;border-bottom:1px solid #EFE5DF;vertical-align:top;">
          <div style="font-weight:600;color:#241C1B;font-size:13px;">${escapeHtmlText(item.name)}</div>
          <div style="font-size:10.5px;color:#8C7A77;margin-top:2px;letter-spacing:0.2px;">${escapeHtmlText(item.category)}</div>
        </td>
        <td style="padding:13px 10px;border-bottom:1px solid #EFE5DF;text-align:center;color:#5F4F4D;font-size:12px;font-variant-numeric:tabular-nums;width:48px;vertical-align:top;">1</td>
        <td style="padding:13px 12px;border-bottom:1px solid #EFE5DF;text-align:right;color:#5F4F4D;font-size:12.5px;font-variant-numeric:tabular-nums;white-space:nowrap;vertical-align:top;">${escapeHtmlText(formatINR(item.price))}</td>
        <td style="padding:13px 14px;border-bottom:1px solid #EFE5DF;text-align:right;font-variant-numeric:tabular-nums;font-weight:700;color:#241C1B;font-size:13px;white-space:nowrap;vertical-align:top;">${escapeHtmlText(formatINR(item.price))}</td>
      </tr>`;
    })
    .join('');

  const outstationBlock =
    inv.isOutstation && inv.outstation
      ? `<div style="margin-top:20px;background:#FBF5F6;border:1.5px dashed #C7A76C;border-radius:10px;padding:16px 18px;font-size:12px;line-height:1.7;color:#241C1B;">
          <div style="text-transform:uppercase;letter-spacing:1.4px;font-size:10px;font-weight:700;color:#8C3949;margin-bottom:8px;">Outstation Marriage Venue Details</div>
          ${inv.outstation.city ? `<div><strong>Destination City:</strong> ${escapeHtmlText(inv.outstation.city)}${inv.outstation.distanceLabel ? ` (${escapeHtmlText(inv.outstation.distanceLabel)})` : ''}</div>` : ''}
          ${inv.outstation.venueAddress ? `<div><strong>Venue Address:</strong> ${escapeHtmlText(inv.outstation.venueAddress)}</div>` : ''}
          ${inv.outstation.ceremonies.length > 0 ? `<div><strong>Ceremonies &amp; Looks:</strong> ${escapeHtmlText(inv.outstation.ceremonies.join(', '))} &middot; ${inv.outstation.looksCount} look${inv.outstation.looksCount > 1 ? 's' : ''}</div>` : ''}
          ${inv.outstation.travelArrangement ? `<div><strong>Travel &amp; Stay:</strong> ${escapeHtmlText(inv.outstation.travelArrangement)}</div>` : ''}
        </div>`
      : '';

  const totalSection = !pricing.showPrices
    ? `<div style="margin-top:18px;padding:14px 18px;background:#FAF7F2;border:1px solid #E5D5C5;border-left:4px solid #C7A76C;border-radius:8px;font-size:12px;color:#5F4F4D;line-height:1.6;">
        Outstation travel, stay, and customized package charges are finalized directly with the Studio Owner over call.
      </div>`
    : `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:20px;">
        <tr>
          <td style="vertical-align:top;padding-right:18px;">
            ${
              pricing.amountInWords
                ? `<div style="background:#FDFBF8;border:1px solid #EFE5DF;border-left:3px solid #C7A76C;border-radius:8px;padding:11px 14px;">
                    <div style="font-size:9px;text-transform:uppercase;letter-spacing:1.3px;color:#A68246;font-weight:700;margin-bottom:3px;">Amount in Words</div>
                    <div style="font-size:12px;font-weight:600;color:#241C1B;line-height:1.45;">${escapeHtmlText(pricing.amountInWords)}</div>
                  </div>`
                : ''
            }
            <div style="margin-top:10px;font-size:11px;color:#7A6A67;line-height:1.55;">
              <strong style="color:#5B1F2D;">Payment Modes:</strong> Cash &middot; UPI &middot; Card at Studio<br />
              <span style="font-size:10.5px;">Final bill confirmed in-studio based on hair length &amp; product preference.</span>
            </div>
          </td>
          <td style="vertical-align:top;width:295px;">
            <div style="background:#FFFFFF;border:1px solid #DFCEBD;border-radius:10px;overflow:hidden;">
              <div style="padding:12px 16px;background:#FDFBF8;font-size:12px;">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                  <tr>
                    <td style="padding:3px 0;color:#5F4F4D;">Services Subtotal (${pricing.items.length})</td>
                    <td style="padding:3px 0;text-align:right;font-weight:600;color:#241C1B;font-variant-numeric:tabular-nums;">${escapeHtmlText(formatINR(pricing.subtotal))}</td>
                  </tr>
                  ${
                    pricing.adjustment !== 0
                      ? `<tr>
                          <td style="padding:3px 0;color:#5F4F4D;">${pricing.adjustment < 0 ? 'Discount / Adjustment' : 'Additional Charge'}</td>
                          <td style="padding:3px 0;text-align:right;font-weight:600;color:${pricing.adjustment < 0 ? '#15803D' : '#241C1B'};font-variant-numeric:tabular-nums;">${pricing.adjustment < 0 ? '-' : '+'}${escapeHtmlText(formatINR(Math.abs(pricing.adjustment)))}</td>
                        </tr>`
                      : ''
                  }
                  <tr>
                    <td style="padding:3px 0;color:#5F4F4D;">Booking Fee</td>
                    <td style="padding:3px 0;text-align:right;font-weight:600;color:#15803D;">Free</td>
                  </tr>
                </table>
              </div>
              <div style="padding:13px 16px;background:linear-gradient(135deg,#5B1F2D 0%,#7A2E3F 100%);border-top:2px solid #C7A76C;">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                  <tr>
                    <td style="color:#F3E5C8;font-size:10px;text-transform:uppercase;letter-spacing:1.4px;font-weight:700;vertical-align:middle;">
                      Total Amount
                      <div style="font-size:9px;letter-spacing:0.4px;text-transform:none;color:#F4DCE0;font-weight:400;margin-top:2px;">Payable at Studio</div>
                    </td>
                    <td style="text-align:right;vertical-align:middle;">
                      <div style="font-family:'Playfair Display',Georgia,serif;font-size:24px;font-weight:700;color:#FFFFFF;font-variant-numeric:tabular-nums;line-height:1.1;">${escapeHtmlText(formatINR(pricing.total))}</div>
                      <div style="font-size:9.5px;color:#F3E5C8;margin-top:2px;">onwards</div>
                    </td>
                  </tr>
                </table>
              </div>
            </div>
          </td>
        </tr>
      </table>`;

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
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Playfair+Display:wght@600;700&display=swap" rel="stylesheet" />
  <style>
    @page { size: A4; margin: 10mm; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    body { margin: 0; padding: 26px 14px; background: #F4ECE4; font-family: 'DM Sans', Arial, Helvetica, sans-serif; color: #181110; }
    @media print {
      body { padding: 0; background: #FFFFFF; }
      .sheet { box-shadow: none !important; border-radius: 0 !important; border: 1px solid #DFCEBD !important; max-width: none !important; }
    }
  </style>
</head>
<body>
  <div class="sheet" style="max-width:760px;margin:0 auto;background:#FFFFFF;border:1px solid #DFCEBD;border-radius:14px;overflow:hidden;box-shadow:0 18px 46px rgba(36,28,27,0.10);">
    <!-- Luxury Burgundy & Gold Masthead -->
    <div style="background:linear-gradient(135deg,#5B1F2D 0%,#7A2E3F 100%);color:#FFFFFF;padding:28px 34px 24px;border-bottom:4px solid #C7A76C;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
        <tr>
          <td style="vertical-align:middle;padding-right:16px;">
            <table role="presentation" cellpadding="0" cellspacing="0" border="0">
              <tr>
                <td style="vertical-align:middle;padding-right:15px;">
                  <img src="${escapeHtmlText(logoAbsUrl)}" alt="${escapeHtmlText(STUDIO.name)}" width="62" height="62" style="display:block;width:62px;height:62px;border-radius:50%;object-fit:cover;border:2px solid #E2C688;background:#141414;" />
                </td>
                <td style="vertical-align:middle;">
                  <div style="font-size:9.5px;letter-spacing:2.2px;text-transform:uppercase;color:#F3E5C8;font-weight:600;">${inv.isOutstation ? 'Outstation Booking Summary' : 'Official Studio Invoice'}</div>
                  <div style="font-family:'Playfair Display',Georgia,'Times New Roman',serif;font-size:31px;font-weight:700;letter-spacing:0.2px;line-height:1.12;margin-top:2px;">${escapeHtmlText(STUDIO.name)}</div>
                  <div style="font-size:11px;color:#F4DCE0;margin-top:4px;letter-spacing:0.4px;">Hair &bull; Make-Up &bull; Nail Art &bull; Skin Studio &bull; Godhra</div>
                </td>
              </tr>
            </table>
          </td>
          <td style="vertical-align:middle;text-align:right;white-space:nowrap;">
            <div style="font-size:9.5px;text-transform:uppercase;letter-spacing:1.8px;color:#F3E5C8;font-weight:600;">Invoice Number</div>
            <div style="font-family:'Courier New',Courier,monospace;font-size:16px;font-weight:700;margin-top:3px;letter-spacing:0.8px;color:#FFFFFF;background:rgba(255,255,255,0.10);border:1px solid rgba(226,198,136,0.45);border-radius:5px;padding:4px 10px;display:inline-block;">${escapeHtmlText(inv.invoiceNumber)}</div>
            <div style="margin-top:9px;">
              <span style="display:inline-block;padding:3px 10px;border-radius:4px;font-size:10px;font-weight:700;letter-spacing:0.7px;text-transform:uppercase;${statusStyle}">${escapeHtmlText(statusText)}</span>
            </div>
          </td>
        </tr>
      </table>
    </div>
    <div style="height:2px;background:#F3E5C8;"></div>

    <!-- Key Meta Strip -->
    <div style="background:#FDFBF8;border-bottom:1px solid #EFE5DF;padding:13px 34px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="font-size:12px;">
        <tr>
          <td style="width:25%;padding-right:12px;border-right:1px solid #EFE5DF;">
            <div style="font-size:9px;text-transform:uppercase;letter-spacing:1.3px;color:#A68246;font-weight:700;">Booking ID</div>
            <div style="font-family:'Courier New',Courier,monospace;font-weight:700;color:#6E2937;font-size:14px;margin-top:2px;">${escapeHtmlText(inv.bookingCode)}</div>
          </td>
          <td style="width:25%;padding:0 12px;border-right:1px solid #EFE5DF;">
            <div style="font-size:9px;text-transform:uppercase;letter-spacing:1.3px;color:#A68246;font-weight:700;">Issue Date</div>
            <div style="font-weight:600;color:#241C1B;margin-top:2px;">${escapeHtmlText(issuedStr)}</div>
          </td>
          <td style="width:25%;padding:0 12px;border-right:1px solid #EFE5DF;">
            <div style="font-size:9px;text-transform:uppercase;letter-spacing:1.3px;color:#A68246;font-weight:700;">Appointment</div>
            <div style="font-weight:600;color:#241C1B;margin-top:2px;">${escapeHtmlText(inv.bookingDate)}</div>
          </td>
          <td style="width:25%;padding-left:12px;text-align:right;">
            <div style="font-size:9px;text-transform:uppercase;letter-spacing:1.3px;color:#A68246;font-weight:700;">Time Slot</div>
            <div style="font-weight:600;color:#241C1B;margin-top:2px;">${escapeHtmlText(inv.timeSlot)}</div>
          </td>
        </tr>
      </table>
    </div>

    <div style="padding:26px 34px 28px;">
      <!-- Billed To & Service Provider Cards -->
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-bottom:22px;">
        <tr>
          <td style="width:50%;vertical-align:top;padding-right:9px;">
            <div style="border:1px solid #EFE5DF;border-top:2.5px solid #C7A76C;border-radius:9px;padding:14px 16px;background:#FFFFFF;height:100%;">
              <div style="font-size:9px;text-transform:uppercase;letter-spacing:1.5px;color:#A68246;font-weight:700;margin-bottom:5px;">Billed To</div>
              <div style="font-family:'Playfair Display',Georgia,serif;font-size:21px;font-weight:700;color:#181312;line-height:1.25;">${escapeHtmlText(inv.customerName)}</div>
              ${inv.phone ? `<div style="color:#5F4F4D;font-size:12px;margin-top:5px;">+91 ${escapeHtmlText(inv.phone)}</div>` : ''}
              ${inv.customerEmail ? `<div style="color:#5F4F4D;font-size:11.5px;margin-top:2px;word-break:break-all;">${escapeHtmlText(inv.customerEmail)}</div>` : ''}
            </div>
          </td>
          <td style="width:50%;vertical-align:top;padding-left:9px;">
            <div style="border:1px solid #EFE5DF;border-top:2.5px solid #6E2937;border-radius:9px;padding:14px 16px;background:#FAF7F2;height:100%;">
              <div style="font-size:9px;text-transform:uppercase;letter-spacing:1.5px;color:#6E2937;font-weight:700;margin-bottom:5px;">Service Provider</div>
              <div style="font-weight:700;color:#241C1B;font-size:13px;">${escapeHtmlText(STUDIO.name)}</div>
              <div style="color:#5F4F4D;font-size:11px;line-height:1.5;margin-top:3px;">${escapeHtmlText(STUDIO.address)}</div>
              <div style="color:#5F4F4D;font-size:11px;margin-top:4px;">+91 ${escapeHtmlText(STUDIO.phones[0])} &middot; ${escapeHtmlText(STUDIO.email)}</div>
              <div style="color:#8C3949;font-size:10.5px;font-weight:600;margin-top:5px;text-transform:uppercase;letter-spacing:0.6px;">${inv.isOutstation ? 'Long-Distance Marriage Booking' : 'Studio Visit · Godhra'}</div>
            </div>
          </td>
        </tr>
      </table>

      <!-- Itemized Services Table -->
      <div style="border:1px solid #DFCEBD;border-radius:10px;overflow:hidden;">
        <table style="width:100%;border-collapse:collapse;font-size:13px;">
          <thead>
            <tr style="background:#F8EFEF;border-bottom:1.5px solid #C7A76C;text-align:left;font-size:9.5px;text-transform:uppercase;letter-spacing:1.3px;color:#5B1F2D;">
              <th style="padding:11px 12px;width:42px;">#</th>
              <th style="padding:11px 12px;">Selected Service${pricing.items.length > 1 ? `s (${pricing.items.length})` : ''}</th>
              ${
                pricing.showPrices
                  ? `<th style="padding:11px 10px;text-align:center;width:48px;">Qty</th>
                     <th style="padding:11px 12px;text-align:right;white-space:nowrap;">Rate (&#8377;)</th>
                     <th style="padding:11px 14px;text-align:right;white-space:nowrap;">Amount (&#8377;)</th>`
                  : `<th style="padding:11px 14px;text-align:right;">Category</th>`
              }
            </tr>
          </thead>
          <tbody>
            ${rowsHtml}
          </tbody>
        </table>
      </div>

      ${totalSection}
      ${outstationBlock}

      ${inv.notes ? `<div style="margin-top:16px;padding:12px 15px;background:#FAF7F2;border:1px solid #E7DCD6;border-radius:8px;font-size:11.5px;color:#4A3E3C;line-height:1.55;"><strong>Client Notes:</strong> ${escapeHtmlText(inv.notes)}</div>` : ''}

      <!-- Signature / Seal & Footer -->
      <div style="margin-top:26px;padding-top:18px;border-top:1.5px solid #EFE5DF;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
          <tr>
            <td style="vertical-align:bottom;font-size:11px;color:#7A6A67;line-height:1.65;">
              <div style="font-family:'Playfair Display',Georgia,serif;font-weight:700;color:#181312;font-size:16px;margin-bottom:2px;">Thank you for choosing ${escapeHtmlText(STUDIO.name)}</div>
              <div>Please present Booking ID <strong style="color:#6E2937;font-family:'Courier New',Courier,monospace;">${escapeHtmlText(inv.bookingCode)}</strong> at reception.</div>
              <div style="margin-top:3px;font-size:10.5px;">${escapeHtmlText(STUDIO.timings)} &middot; Instagram: <span style="color:#8C3949;font-weight:500;">${escapeHtmlText(STUDIO.instagramHandle)}</span></div>
            </td>
            <td style="vertical-align:bottom;text-align:right;width:180px;">
              <div style="display:inline-block;border:2px solid ${inv.status === 'cancelled' ? '#C53030' : '#C7A76C'};color:${inv.status === 'cancelled' ? '#9B2C2C' : '#5B1F2D'};border-radius:6px;padding:5px 14px;font-size:11px;font-weight:700;letter-spacing:1.8px;text-transform:uppercase;background:${inv.status === 'cancelled' ? '#FDF2F2' : '#FDFBF6'};">
                ${escapeHtmlText(stampText)}
              </div>
              <div style="border-top:1px solid #D8C7B8;margin:14px 0 4px auto;width:140px;"></div>
              <div style="font-size:9.5px;color:#8C7A77;text-transform:uppercase;letter-spacing:0.9px;">Authorized Signatory</div>
            </td>
          </tr>
        </table>
      </div>
    </div>

    <!-- Bottom Gold Accent Band -->
    <div style="background:#5B1F2D;color:#F3E5C8;padding:9px 34px;font-size:10px;text-align:center;letter-spacing:0.6px;">
      ${escapeHtmlText(STUDIO.name)} &middot; Godhra, Gujarat &middot; +91 ${escapeHtmlText(STUDIO.phones[0])} &middot; This is a computer-generated studio invoice.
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
