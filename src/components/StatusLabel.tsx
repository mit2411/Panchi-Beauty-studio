import { CheckCircle2, Clock3, CalendarCheck2, XCircle } from 'lucide-react';
import { BookingStatus } from '../lib/constants';

const STATUS_META: Record<
  BookingStatus,
  { label: string; colorClass: string; Icon: typeof Clock3 }
> = {
  pending: {
    label: 'Pending',
    colorClass: 'text-[#8C6825]',
    Icon: Clock3,
  },
  confirmed: {
    label: 'Confirmed',
    colorClass: 'text-[#356347]',
    Icon: CalendarCheck2,
  },
  completed: {
    label: 'Completed',
    colorClass: 'text-[#2C5570]',
    Icon: CheckCircle2,
  },
  cancelled: {
    label: 'Cancelled',
    colorClass: 'text-[#9E4B5A]',
    Icon: XCircle,
  },
};

export function StatusLabel({ status }: { status: BookingStatus }) {
  const meta = STATUS_META[status] ?? STATUS_META.pending;
  const Icon = meta.Icon;
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${meta.colorClass}`}>
      <Icon className="w-3.5 h-3.5 shrink-0" />
      <span>{meta.label}</span>
    </span>
  );
}
