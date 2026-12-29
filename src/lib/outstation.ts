export type DistanceTierId =
  | 'local_50'
  | 'regional_150'
  | 'state_300'
  | 'long_300_plus';

export interface DistanceTier {
  id: DistanceTierId;
  label: string;
  examples: string;
  travelAllowance: number;
  note: string;
}

export const DISTANCE_TIERS: DistanceTier[] = [
  {
    id: 'local_50',
    label: 'Within 50 km',
    examples: 'Halol, Lunawada, Kalol, Dahod, Santrampur',
    travelAllowance: 1000,
    note: 'Same-day local dispatch from Godhra',
  },
  {
    id: 'regional_150',
    label: '50 – 150 km',
    examples: 'Vadodara, Anand, Nadiad, Bharuch, Modasa',
    travelAllowance: 2500,
    note: 'Regional highway travel for makeup artist & kit',
  },
  {
    id: 'state_300',
    label: '150 – 300 km',
    examples: 'Ahmedabad, Gandhinagar, Surat, Mehsana, Ankleshwar',
    travelAllowance: 4500,
    note: 'Full-day intercity team dispatch',
  },
  {
    id: 'long_300_plus',
    label: '300+ km (Long Distance / Other State)',
    examples: 'Rajkot, Udaipur, Jaipur, Indore, Mumbai, Mount Abu',
    travelAllowance: 7000,
    note: 'Multi-day destination coverage (stay/train/flight confirmed on call)',
  },
];

export const MARRIAGE_CEREMONIES: string[] = [
  'Wedding Ceremony',
  'Reception',
  'Sangeet / Mehendi',
  'Haldi',
  'Engagement / Roka',
  'Family & Siders Makeup',
];

export type TravelArrangementId =
  | 'host_arranges'
  | 'studio_arranges'
  | 'discuss_on_call';

export const TRAVEL_ARRANGEMENTS: Array<{
  id: TravelArrangementId;
  label: string;
}> = [
  { id: 'host_arranges', label: 'Family / Host arranges travel & hotel stay' },
  { id: 'studio_arranges', label: 'Studio team arranges travel (added to final bill)' },
  { id: 'discuss_on_call', label: 'Discuss travel & stay directly with studio owner' },
];

export const EXTRA_LOOK_UNIT_PRICE = 1600;

export function calculateOutstationEstimate(
  baseMakeupPrice: number,
  looksCount: number,
  tierId: DistanceTierId
) {
  const tier = DISTANCE_TIERS.find((t) => t.id === tierId) || DISTANCE_TIERS[1];
  const clampedLooks = Math.max(1, Math.min(20, Math.round(looksCount || 1)));
  const extraLooks = Math.max(0, clampedLooks - 1);
  const extraLooksTotal = extraLooks * EXTRA_LOOK_UNIT_PRICE;
  const travelAllowance = tier.travelAllowance;
  const totalEstimate = Math.max(0, baseMakeupPrice) + extraLooksTotal + travelAllowance;

  return {
    tier,
    looksCount: clampedLooks,
    extraLooks,
    extraLooksTotal,
    travelAllowance,
    totalEstimate,
  };
}

export interface OutstationNotesInput {
  city: string;
  approxKm?: string;
  tierId: DistanceTierId;
  venueAddress: string;
  ceremonies: string[];
  looksCount: number;
  travelArrangement: TravelArrangementId;
  estimatedTotal: number;
  travelAllowance: number;
  customerNote?: string;
}

export interface ParsedOutstationDetails {
  isOutstation: boolean;
  city: string;
  approxKm: string;
  distanceLabel: string;
  venueAddress: string;
  ceremonies: string[];
  looksCount: number;
  travelArrangement: string;
  travelAllowanceText: string;
  customerNote: string;
}

const OUTSTATION_HEADER = '[OUTSTATION MARRIAGE BOOKING]';

function sanitizeLine(value: string, maxLen: number): string {
  return value.replace(/[\r\n]+/g, ' ').trim().slice(0, maxLen);
}

export function serializeOutstationNotes(input: OutstationNotesInput): string {
  const tier = DISTANCE_TIERS.find((t) => t.id === input.tierId) || DISTANCE_TIERS[1];
  const travelLabel =
    TRAVEL_ARRANGEMENTS.find((item) => item.id === input.travelArrangement)?.label ||
    TRAVEL_ARRANGEMENTS[0].label;

  const cleanCity = sanitizeLine(input.city, 100);
  const cleanKm = sanitizeLine(input.approxKm || '', 30);
  const cleanVenue = sanitizeLine(input.venueAddress, 260);
  const cleanCeremonies = input.ceremonies.length > 0 ? input.ceremonies.join(', ') : 'Wedding Ceremony';
  const cleanNote = sanitizeLine(input.customerNote || '', 450);

  const lines = [
    OUTSTATION_HEADER,
    `Destination City: ${cleanCity}`,
    `Distance Band: ${tier.label}${cleanKm ? ` (~${cleanKm} km)` : ''}`,
    `Venue Address: ${cleanVenue}`,
    `Ceremonies: ${cleanCeremonies}`,
    `Total Makeup Looks: ${Math.max(1, input.looksCount)}`,
    `Travel & Stay: ${travelLabel}`,
    `Est. Travel Allowance: ₹${input.travelAllowance.toLocaleString('en-IN')}`,
  ];

  if (cleanNote) {
    lines.push(`Client Note: ${cleanNote}`);
  }

  return lines.join('\n').slice(0, 1500);
}

export function parseOutstationNotes(rawNotes: string | null | undefined): ParsedOutstationDetails {
  const text = (rawNotes || '').trim();
  if (!text.startsWith(OUTSTATION_HEADER)) {
    return {
      isOutstation: false,
      city: '',
      approxKm: '',
      distanceLabel: '',
      venueAddress: '',
      ceremonies: [],
      looksCount: 1,
      travelArrangement: '',
      travelAllowanceText: '',
      customerNote: text,
    };
  }

  const lines = text.split(/\r?\n/);
  const fields: Record<string, string> = {};
  for (const line of lines.slice(1)) {
    const idx = line.indexOf(':');
    if (idx > 0) {
      const key = line.slice(0, idx).trim().toLowerCase();
      const val = line.slice(idx + 1).trim();
      fields[key] = val;
    }
  }

  const distRaw = fields['distance band'] || '';
  const kmMatch = distRaw.match(/\((?:~)?([^)]+)\)/);
  const distanceLabel = distRaw.replace(/\s*\([^)]+\)\s*$/, '').trim();

  const looksParsed = Number(fields['total makeup looks'] || '1');

  return {
    isOutstation: true,
    city: fields['destination city'] || '',
    approxKm: kmMatch ? kmMatch[1].trim() : '',
    distanceLabel,
    venueAddress: fields['venue address'] || '',
    ceremonies: (fields['ceremonies'] || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
    looksCount: Number.isFinite(looksParsed) && looksParsed > 0 ? looksParsed : 1,
    travelArrangement: fields['travel & stay'] || '',
    travelAllowanceText: fields['est. travel allowance'] || '',
    customerNote: fields['client note'] || '',
  };
}

export function extractOutstationDetails(booking: {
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
}): ParsedOutstationDetails {
  if (booking.outstationMeta) {
    const m = booking.outstationMeta;
    return {
      isOutstation: true,
      city: m.destinationCity,
      approxKm: m.approxKm ? `${m.approxKm} km` : '',
      distanceLabel: m.distanceBand,
      venueAddress: m.venueAddress,
      ceremonies: m.ceremonies,
      looksCount: m.looksCount,
      travelArrangement: m.travelArrangement,
      travelAllowanceText: `₹${Number(m.travelAllowance || 0).toLocaleString('en-IN')}`,
      customerNote: booking.notes || '',
    };
  }
  return parseOutstationNotes(booking.notes);
}
