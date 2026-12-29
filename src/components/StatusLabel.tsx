import { CheckCircle2, Clock3, CalendarCheck2, XCircle } from 'lucide-react';
import { BookingStatus } from '../lib/constants';

const STATUS_META: Record<
  BookingStatus,
  { label: string; colorClass: string; badgeClass: string; Icon: typeof Clock3 }
> = {
  pending: {
    label: 'Pending',
    colorClass: 'text-[#8C6825]',
    badgeClass: 'bg-[#FBF6EA] border-[#E8D9B5]',
    Icon: Clock3,
  },
  confirmed: {
    label: 'Confirmed',
    colorClass: 'text-[#2C5570]',
    badgeClass: 'bg-[#EEF4F8] border-[#C9DCE8]',
    Icon: CalendarCheck2,
  },
  completed: {
    label: 'Completed ✓',
    colorClass: 'text-[#15803D]',
    badgeClass: 'bg-[#ECFDF3] border-[#ABEFC6]',
    Icon: CheckCircle2,
  },
  cancelled: {
    label: 'Cancelled',
    colorClass: 'text-[#8C3949]',
    badgeClass: 'bg-[#FDF4F5] border-[#E6C5CB]',
    Icon: XCircle,
  },
};

export function StatusLabel({ status }: { status: BookingStatus }) {
  const meta = STATUS_META[status] ?? STATUS_META.pending;
  const Icon = meta.Icon;
  return (
    <span
      className={`inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap px-2.5 py-0.5 rounded border ${meta.colorClass} ${meta.badgeClass}`}
    >
      <Icon
        className={`w-3.5 h-3.5 shrink-0 ${
          status === 'completed' ? 'text-[#16A34A]' : ''
        }`}
      />
      <span>{meta.label}</span>
    </span>
  );
}
