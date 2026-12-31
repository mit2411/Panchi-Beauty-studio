import { FormEvent, useCallback, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Database,
  Lock,
  RefreshCw,
  Search,
  X,
  CheckCircle2,
  Calendar,
  Clock,
  Phone,
  Mail,
  MapPin,
  Download,
  Eye,
  EyeOff,
  Users,
  Scissors,
  Star,
  Trash2,
  Send,
  FileSearch,
  Copy,
  Check,
  ShieldCheck,
  FileText,
  Printer,
  AlertTriangle,
} from 'lucide-react';
import { useToast } from '../contexts/ToastContext';
import {
  BookingRecord,
  BookingSourceTable,
  ProfileRecord,
  formatBookingCode,
  normalizeBookingQueryCode,
} from '../lib/bookings';
import { extractOutstationDetails } from '../lib/outstation';
import { ReviewRecord } from '../lib/reviews';
import { SERVICES, StudioService } from '../lib/services';
import {
  BookingStatus,
  STUDIO,
  formatINR,
  getTodayISO,
} from '../lib/constants';
import { InvoiceData, getInvoiceNumber, parseServiceItems } from '../lib/invoice';
import { InvoiceModal } from '../components/InvoiceModal';
import { StatusLabel } from '../components/StatusLabel';

type DbTab = 'active' | 'completed' | 'all' | 'profiles' | 'services' | 'reviews';

const STATUS_OPTIONS: BookingStatus[] = ['pending', 'confirmed', 'completed', 'cancelled'];

interface VaultDataPayload {
  bookings: BookingRecord[];
  profiles: ProfileRecord[];
  services: StudioService[];
  reviews: ReviewRecord[];
}

export function DatabasePortalPage() {
  const { showToast } = useToast();

  // Strictly locked every time /database is opened until Database URL password is entered (NO email field)
  const [vaultToken, setVaultToken] = useState<string | null>(null);
  const [dbPassword, setDbPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [unlocking, setUnlocking] = useState(false);
  const [unlockError, setUnlockError] = useState('');

  // Database Explorer State
  const [activeTab, setActiveTab] = useState<DbTab>('active');
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [profiles, setProfiles] = useState<ProfileRecord[]>([]);
  const [services, setServices] = useState<StudioService[]>(SERVICES);
  const [servicesFromDb, setServicesFromDb] = useState(false);
  const [reviews, setReviews] = useState<ReviewRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Filters
  const [search, setSearch] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [exportFromDate, setExportFromDate] = useState('');
  const [exportToDate, setExportToDate] = useState('');
  const [exportDateBasis, setExportDateBasis] = useState<'bookingDate' | 'createdAt'>('bookingDate');
  const [statusFilter, setStatusFilter] = useState<BookingStatus | 'all'>('all');
  const [activeSubFilter, setActiveSubFilter] = useState<'all' | 'pending' | 'confirmed'>('all');
  const [onlyOutstation, setOnlyOutstation] = useState(false);
  const [serviceCategoryFilter, setServiceCategoryFilter] = useState<string>('All');
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [deletingReviewId, setDeletingReviewId] = useState<string | null>(null);
  const [deleteTargetBooking, setDeleteTargetBooking] = useState<BookingRecord | null>(null);
  const [deletingBookingId, setDeletingBookingId] = useState<string | null>(null);
  const [resendingEmailId, setResendingEmailId] = useState<string | null>(null);
  const [inspectedBooking, setInspectedBooking] = useState<BookingRecord | null>(null);
  const [invoiceModalData, setInvoiceModalData] = useState<InvoiceData | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const applyVaultData = useCallback((data: VaultDataPayload) => {
    setBookings(data.bookings || []);
    setProfiles(data.profiles || []);
    setReviews(data.reviews || []);
    if (data.services && data.services.length > 0) {
      setServices(data.services);
      setServicesFromDb(true);
    } else {
      setServices(SERVICES);
      setServicesFromDb(false);
    }
  }, []);

  const loadDatabase = useCallback(async () => {
    if (!vaultToken) return;
    setLoading(true);
    setErrorMsg('');
    try {
      const resp = await fetch('/api/database-portal', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${vaultToken}`,
        },
        body: JSON.stringify({ action: 'list' }),
      });
      const contentType = resp.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        if (resp.status === 401) {
          setVaultToken(null);
          setUnlockError('Vault session expired. Re-enter your Database password.');
          return;
        }
        throw new Error(
          `Database API returned HTTP ${resp.status} (non-JSON response). Please open the deployed Vercel site and redeploy after configuring DATABASE_URL.`
        );
      }
      const json = (await resp.json().catch(() => ({}))) as {
        ok?: boolean;
        data?: VaultDataPayload;
        error?: string;
      };
      if (resp.status === 401) {
        setVaultToken(null);
        setUnlockError('Vault session expired. Re-enter your Database password.');
        return;
      }
      if (!resp.ok || !json.data) {
        throw new Error(json.error || 'Unable to fetch Supabase database tables.');
      }
      applyVaultData(json.data);
    } catch (error) {
      setErrorMsg(
        error instanceof Error ? error.message : 'Unable to fetch Supabase database tables.'
      );
    } finally {
      setLoading(false);
    }
  }, [applyVaultData, vaultToken]);

  const handleUnlockDatabase = async (e: FormEvent) => {
    e.preventDefault();
    setUnlockError('');

    if (!dbPassword) {
      setUnlockError('Please enter your Supabase Database password.');
      return;
    }

    setUnlocking(true);
    try {
      const resp = await fetch('/api/database-portal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'unlock',
          password: dbPassword,
        }),
      });
      const contentType = resp.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        const previewHint =
          resp.status === 404
            ? 'Database API route (/api/database-portal) was not found on this host. Please test on your deployed Vercel URL.'
            : `Server error (HTTP ${resp.status}) while running /api/database-portal. Please redeploy on Vercel and check Function Logs.`;
        throw new Error(previewHint);
      }
      const json = (await resp.json().catch(() => ({}))) as {
        ok?: boolean;
        token?: string;
        data?: VaultDataPayload;
        error?: string;
      };

      if (!resp.ok || !json.ok || !json.token || !json.data) {
        throw new Error(
          json.error || `Unable to unlock Database Portal (HTTP ${resp.status}).`
        );
      }

      setDbPassword('');
      applyVaultData(json.data);
      setVaultToken(json.token);
      showToast('Database Portal unlocked!', 'success');
    } catch (error) {
      setUnlockError(
        error instanceof Error ? error.message : 'Unable to verify Database password.'
      );
    } finally {
      setUnlocking(false);
    }
  };

  const handleLockVault = () => {
    setVaultToken(null);
    setDbPassword('');
    setBookings([]);
    setProfiles([]);
    setReviews([]);
    setInspectedBooking(null);
    showToast('Database Portal locked.', 'info');
  };

  const todayISO = getTodayISO();

  const profileEmails = useMemo(() => {
    const map: Record<string, string> = {};
    for (const p of profiles) {
      if (p.id && p.email) map[p.id] = p.email;
    }
    return map;
  }, [profiles]);

  const openInvoiceForBooking = useCallback(
    (b: BookingRecord) => {
      const outstation = extractOutstationDetails(b);
      const email = b.customerEmail || profileEmails[b.userId] || '';
      setInvoiceModalData({
        bookingId: b.id,
        bookingCode: formatBookingCode(b.id),
        invoiceNumber: getInvoiceNumber(b.id),
        status: b.status,
        customerName: b.fullName,
        customerEmail: email || undefined,
        phone: b.phone,
        bookingDate: b.bookingDate,
        timeSlot: b.timeSlot,
        createdAt: b.createdAt,
        confirmedAt: b.confirmedAt,
        completedAt: b.completedAt,
        isOutstation: outstation.isOutstation,
        serviceNameRaw: b.serviceName,
        servicePriceTotal: b.servicePrice,
        items: parseServiceItems(b.serviceName, b.servicePrice, outstation.isOutstation),
        notes: outstation.isOutstation ? outstation.customerNote : b.notes,
        outstation: outstation.isOutstation
          ? {
              city: outstation.city,
              distanceLabel: outstation.distanceLabel,
              venueAddress: outstation.venueAddress,
              ceremonies: outstation.ceremonies,
              looksCount: outstation.looksCount,
              travelArrangement: outstation.travelArrangement,
            }
          : undefined,
      });
    },
    [profileEmails]
  );

  const stats = useMemo(() => {
    const pendingTickCount = bookings.filter((b) => b.status === 'pending').length;
    const confirmedTickCount = bookings.filter((b) => b.status === 'confirmed').length;
    const activeCount = pendingTickCount + confirmedTickCount;
    const todayCount = bookings.filter(
      (b) => b.bookingDate === todayISO && b.status !== 'cancelled'
    ).length;
    const completedCount = bookings.filter((b) => b.status === 'completed').length;
    const completedRevenue = bookings
      .filter((b) => b.status === 'completed' && !extractOutstationDetails(b).isOutstation)
      .reduce((sum, b) => sum + b.servicePrice, 0);
    const outstationCount = bookings.filter(
      (b) => extractOutstationDetails(b).isOutstation
    ).length;
    return {
      totalBookings: bookings.length,
      pendingTickCount,
      confirmedTickCount,
      activeCount,
      todayCount,
      completedCount,
      completedRevenue,
      outstationCount,
    };
  }, [bookings, todayISO]);

  const filterBookingList = useCallback(
    (list: BookingRecord[]) => {
      const q = search.trim().toLowerCase();
      const normQ = normalizeBookingQueryCode(search);
      return list.filter((b) => {
        const outDetails = extractOutstationDetails(b);
        if (onlyOutstation && !outDetails.isOutstation) return false;
        if (dateFilter && b.bookingDate !== dateFilter) return false;
        if (q) {
          const code = formatBookingCode(b.id).toLowerCase();
          const email = (b.customerEmail || profileEmails[b.userId] || '').toLowerCase();
          const hit =
            code.includes(normQ) ||
            b.id.toLowerCase().includes(normQ) ||
            b.fullName.toLowerCase().includes(q) ||
            b.phone.toLowerCase().includes(q) ||
            email.includes(q) ||
            b.serviceName.toLowerCase().includes(q) ||
            outDetails.city.toLowerCase().includes(q) ||
            b.notes.toLowerCase().includes(q);
          if (!hit) return false;
        }
        return true;
      });
    },
    [dateFilter, onlyOutstation, profileEmails, search]
  );

  const activeBookings = useMemo(
    () =>
      filterBookingList(
        bookings.filter((b) => {
          if (activeSubFilter === 'pending') return b.status === 'pending';
          if (activeSubFilter === 'confirmed') return b.status === 'confirmed';
          return b.status === 'pending' || b.status === 'confirmed';
        })
      ),
    [activeSubFilter, bookings, filterBookingList]
  );

  const completedBookings = useMemo(
    () =>
      filterBookingList(bookings.filter((b) => b.status === 'completed')).sort((a, b) => {
        const ta = new Date(a.completedAt || a.createdAt).getTime();
        const tb = new Date(b.completedAt || b.createdAt).getTime();
        return tb - ta;
      }),
    [bookings, filterBookingList]
  );

  const allFilteredBookings = useMemo(
    () =>
      filterBookingList(
        statusFilter === 'all' ? bookings : bookings.filter((b) => b.status === statusFilter)
      ),
    [bookings, filterBookingList, statusFilter]
  );

  const filteredProfiles = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return profiles;
    return profiles.filter(
      (p) =>
        p.email.toLowerCase().includes(q) ||
        p.fullName.toLowerCase().includes(q) ||
        p.role.toLowerCase().includes(q)
    );
  }, [profiles, search]);

  const serviceCategories = useMemo(
    () => Array.from(new Set(services.map((s) => s.category))),
    [services]
  );

  const filteredServices = useMemo(() => {
    const q = search.trim().toLowerCase();
    return services.filter((s) => {
      if (serviceCategoryFilter !== 'All' && s.category !== serviceCategoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q)
      );
    });
  }, [services, serviceCategoryFilter, search]);

  const handleStatusChange = async (
    bookingId: string,
    nextStatus: BookingStatus,
    sourceTable: BookingSourceTable = 'bookings'
  ) => {
    if (!vaultToken) return;
    setUpdatingId(bookingId);
    try {
      const resp = await fetch('/api/database-portal', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${vaultToken}`,
        },
        body: JSON.stringify({
          action: 'update_status',
          bookingId,
          status: nextStatus,
          sourceTable,
        }),
      });
      const json = (await resp.json().catch(() => ({}))) as {
        ok?: boolean;
        confirmedAt?: string | null;
        completedAt?: string | null;
        emailSent?: boolean;
        emailedTo?: string;
        error?: string;
      };

      if (resp.status === 401) {
        setVaultToken(null);
        showToast('Vault locked. Please re-enter Database password.', 'error');
        return;
      }
      if (!resp.ok || !json.ok) {
        throw new Error(json.error || 'Unable to update status.');
      }

      setBookings((prev) =>
        prev.map((item) =>
          item.id === bookingId
            ? {
                ...item,
                status: nextStatus,
                confirmedAt:
                  nextStatus === 'pending'
                    ? null
                    : json.confirmedAt ?? item.confirmedAt,
                completedAt:
                  nextStatus === 'completed' ? (json.completedAt ?? null) : null,
              }
            : item
        )
      );
      setInspectedBooking((prev) =>
        prev && prev.id === bookingId
          ? {
              ...prev,
              status: nextStatus,
              confirmedAt:
                nextStatus === 'pending'
                  ? null
                  : json.confirmedAt ?? prev.confirmedAt,
              completedAt:
                nextStatus === 'completed' ? (json.completedAt ?? null) : null,
            }
          : prev
      );

      if (nextStatus === 'confirmed' && json.emailSent && json.emailedTo) {
        showToast(
          `Confirmed ✓ — Confirmation email sent to customer (${json.emailedTo})`,
          'success'
        );
        return;
      }

      showToast(
        nextStatus === 'completed'
          ? 'Marked Completed ✓!'
          : nextStatus === 'confirmed'
            ? 'Booking ticked Confirmed ✓!'
            : nextStatus === 'pending'
              ? 'Moved back to Pending Owner Tick.'
              : `Status updated to ${nextStatus}.`,
        'success'
      );
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : 'Unable to update status.',
        'error'
      );
    } finally {
      setUpdatingId(null);
    }
  };

  const handleSendBookingMail = async (booking: BookingRecord, targetEmail: string) => {
    if (!vaultToken) return;
    const isConfirmedMail = booking.status === 'confirmed';
    if (isConfirmedMail && !targetEmail) {
      showToast('No customer email address recorded for this booking.', 'error');
      return;
    }
    setResendingEmailId(booking.id);
    try {
      const outMeta = booking.outstationMeta;
      const emailNotes = outMeta
        ? [
            '[OUTSTATION MARRIAGE BOOKING]',
            `Destination City: ${outMeta.destinationCity}${outMeta.approxKm ? ` (~${outMeta.approxKm} km)` : ''}`,
            `Distance Band: ${outMeta.distanceBand}`,
            `Venue Address: ${outMeta.venueAddress}`,
            `Ceremonies: ${outMeta.ceremonies.join(', ')}`,
            `Total Makeup Looks: ${outMeta.looksCount}`,
            `Travel & Stay: ${outMeta.travelArrangement}`,
            booking.notes ? `Client Note: ${booking.notes}` : '',
          ]
            .filter(Boolean)
            .join('\n')
        : booking.notes;

      const resp = await fetch('/api/database-portal', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${vaultToken}`,
        },
        body: JSON.stringify({
          action: 'resend_email',
          targetEmail,
          bookingId: booking.id,
          bookingCode: formatBookingCode(booking.id),
          customerName: booking.fullName,
          serviceName: booking.serviceName,
          servicePrice: booking.servicePrice,
          bookingDate: booking.bookingDate,
          timeSlot: booking.timeSlot,
          phone: booking.phone,
          notes: emailNotes,
          stage: isConfirmedMail ? 'owner_confirmed' : 'received',
        }),
      });
      const res = (await resp.json().catch(() => ({}))) as {
        sent?: boolean;
        to?: string;
        message?: string;
        error?: string;
      };
      if (res.sent) {
        const sentTo = res.to || (isConfirmedMail ? targetEmail : STUDIO.email);
        showToast(
          isConfirmedMail
            ? `Customer confirmation mail sent to ${sentTo}`
            : `Owner alert mail sent to ${sentTo}`,
          'success'
        );
      } else {
        showToast(
          res.message || res.error || 'Email service not configured yet.',
          'info'
        );
      }
    } finally {
      setResendingEmailId(null);
    }
  };

  const handleDeleteBooking = async (booking: BookingRecord) => {
    if (!vaultToken) return;
    setDeletingBookingId(booking.id);
    try {
      const resp = await fetch('/api/database-portal', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${vaultToken}`,
        },
        body: JSON.stringify({
          action: 'delete_booking',
          bookingId: booking.id,
          sourceTable: booking.sourceTable || 'bookings',
        }),
      });
      const json = (await resp.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
      };
      if (resp.status === 401) {
        setVaultToken(null);
        setDeleteTargetBooking(null);
        showToast('Vault locked. Please re-enter Database password.', 'error');
        return;
      }
      if (!resp.ok || !json.ok) {
        throw new Error(json.error || 'Unable to delete booking.');
      }
      setBookings((prev) => prev.filter((item) => item.id !== booking.id));
      setInspectedBooking((prev) => (prev && prev.id === booking.id ? null : prev));
      setDeleteTargetBooking(null);
      showToast(`Booking ${formatBookingCode(booking.id)} deleted permanently.`, 'success');
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : 'Unable to delete booking.',
        'error'
      );
    } finally {
      setDeletingBookingId(null);
    }
  };

  const handleDeleteReview = async (reviewId: string) => {
    if (!vaultToken) return;
    setDeletingReviewId(reviewId);
    try {
      const resp = await fetch('/api/database-portal', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${vaultToken}`,
        },
        body: JSON.stringify({ action: 'delete_review', reviewId }),
      });
      if (!resp.ok) throw new Error('Unable to delete review');
      setReviews((prev) => prev.filter((r) => r.id !== reviewId));
      showToast('Review deleted.', 'info');
    } catch {
      showToast('Could not delete review.', 'error');
    } finally {
      setDeletingReviewId(null);
    }
  };

  // Export records filtered by From Date -> To Date (plus active status / outstation / search filters)
  const getExportRangeBookings = useCallback(() => {
    const start = exportFromDate.trim();
    const end = exportToDate.trim();
    const baseList =
      activeTab === 'all' && statusFilter !== 'all'
        ? bookings.filter((b) => b.status === statusFilter)
        : bookings;

    const q = search.trim().toLowerCase();
    const normQ = normalizeBookingQueryCode(search);

    return baseList
      .filter((b) => {
        const outDetails = extractOutstationDetails(b);
        if (onlyOutstation && !outDetails.isOutstation) return false;

        const targetDate =
          exportDateBasis === 'createdAt'
            ? (b.createdAt || '').slice(0, 10)
            : (b.bookingDate || '').slice(0, 10);

        if (start && (!targetDate || targetDate < start)) return false;
        if (end && (!targetDate || targetDate > end)) return false;

        if (q) {
          const code = formatBookingCode(b.id).toLowerCase();
          const email = (b.customerEmail || profileEmails[b.userId] || '').toLowerCase();
          const hit =
            code.includes(normQ) ||
            b.id.toLowerCase().includes(normQ) ||
            b.fullName.toLowerCase().includes(q) ||
            b.phone.toLowerCase().includes(q) ||
            email.includes(q) ||
            b.serviceName.toLowerCase().includes(q) ||
            outDetails.city.toLowerCase().includes(q) ||
            b.notes.toLowerCase().includes(q);
          if (!hit) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const da = exportDateBasis === 'createdAt' ? a.createdAt : a.bookingDate;
        const db = exportDateBasis === 'createdAt' ? b.createdAt : b.bookingDate;
        return String(da || '').localeCompare(String(db || ''));
      });
  }, [
    activeTab,
    bookings,
    exportDateBasis,
    exportFromDate,
    exportToDate,
    onlyOutstation,
    profileEmails,
    search,
    statusFilter,
  ]);

  const exportRangeBookings = useMemo(() => getExportRangeBookings(), [getExportRangeBookings]);

  const applyExportPreset = (preset: 'all' | 'today' | 'month' | 'last30') => {
    const today = getTodayISO();
    if (preset === 'all') {
      setExportFromDate('');
      setExportToDate('');
      return;
    }
    if (preset === 'today') {
      setExportFromDate(today);
      setExportToDate(today);
      return;
    }
    if (preset === 'month') {
      setExportFromDate(`${today.slice(0, 7)}-01`);
      setExportToDate(today);
      return;
    }
    const d = new Date(`${today}T00:00:00`);
    d.setDate(d.getDate() - 29);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    setExportFromDate(`${yyyy}-${mm}-${dd}`);
    setExportToDate(today);
  };

  const getExportRangeSlug = () => {
    if (exportFromDate && exportToDate) return `${exportFromDate}-to-${exportToDate}`;
    if (exportFromDate) return `from-${exportFromDate}`;
    if (exportToDate) return `until-${exportToDate}`;
    return `all-${getTodayISO()}`;
  };

  const getExportRangeLabel = () => {
    if (exportFromDate && exportToDate) return `${exportFromDate} to ${exportToDate}`;
    if (exportFromDate) return `From ${exportFromDate} onwards`;
    if (exportToDate) return `Up to ${exportToDate}`;
    return 'All Dates';
  };

  const handleExportCsv = () => {
    if (exportRangeBookings.length === 0) {
      showToast('No bookings found in the selected date range.', 'info');
      return;
    }
    if (exportFromDate && exportToDate && exportFromDate > exportToDate) {
      showToast('From Date cannot be after To Date.', 'error');
      return;
    }

    const headers = [
      'Booking Code',
      'Invoice No',
      'UUID',
      'Customer Name',
      'Phone',
      'Customer Email',
      'Booking Type',
      'Service',
      'Price INR',
      'Appointment Date',
      'Time Slot',
      'Status',
      'Destination City',
      'Notes',
      'Booked At',
      'Completed At',
    ];

    // Neutralize CSV formula injection (=, +, -, @, tab, CR) and escape quotes/newlines safely
    const escapeCsv = (val: unknown) => {
      let str = String(val ?? '').replace(/\r?\n/g, ' | ');
      if (/^[=+\-@\t\r]/.test(str)) {
        str = `'${str}`;
      }
      return `"${str.replace(/"/g, '""')}"`;
    };

    const rows = exportRangeBookings.map((b) => {
      const outstation = extractOutstationDetails(b);
      return [
        formatBookingCode(b.id),
        getInvoiceNumber(b.id),
        b.id,
        b.fullName,
        b.phone,
        b.customerEmail || profileEmails[b.userId] || '',
        outstation.isOutstation ? 'Outstation Marriage' : 'Studio Visit',
        b.serviceName,
        outstation.isOutstation ? 'Custom Quote' : b.servicePrice,
        b.bookingDate,
        b.timeSlot,
        b.status,
        outstation.isOutstation ? outstation.city : '',
        outstation.isOutstation ? outstation.customerNote : b.notes,
        b.createdAt,
        b.completedAt || '',
      ];
    });

    const csv = `\uFEFF${[
      headers.map(escapeCsv).join(','),
      ...rows.map((r) => r.map(escapeCsv).join(',')),
    ].join('\n')}`;
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `panchi-studio-bookings-${getExportRangeSlug()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Exported ${exportRangeBookings.length} booking(s) to CSV.`, 'success');
  };

  const handleExportPdf = () => {
    if (exportRangeBookings.length === 0) {
      showToast('No bookings found in the selected date range.', 'info');
      return;
    }
    if (exportFromDate && exportToDate && exportFromDate > exportToDate) {
      showToast('From Date cannot be after To Date.', 'error');
      return;
    }

    const escapeHtml = (val: unknown) =>
      String(val ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');

    const totalCount = exportRangeBookings.length;
    const confirmedCount = exportRangeBookings.filter((b) => b.status === 'confirmed').length;
    const completedCount = exportRangeBookings.filter((b) => b.status === 'completed').length;
    const outstationCount = exportRangeBookings.filter(
      (b) => extractOutstationDetails(b).isOutstation
    ).length;
    const studioRevenueTotal = exportRangeBookings
      .filter((b) => b.status !== 'cancelled' && !extractOutstationDetails(b).isOutstation)
      .reduce((sum, b) => sum + Number(b.servicePrice || 0), 0);

    const basisLabel =
      exportDateBasis === 'createdAt' ? 'Booked On Date' : 'Appointment Date';
    const generatedAt = new Date().toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

    const rowsHtml = exportRangeBookings
      .map((b, idx) => {
        const outstation = extractOutstationDetails(b);
        const email = b.customerEmail || profileEmails[b.userId] || '';
        const statusLabel = b.status.charAt(0).toUpperCase() + b.status.slice(1);
        const statusColor =
          b.status === 'completed'
            ? '#15803D'
            : b.status === 'confirmed'
              ? '#1D4ED8'
              : b.status === 'cancelled'
                ? '#991B1B'
                : '#875F1E';
        const priceCell = outstation.isOutstation
          ? 'Custom Quote'
          : `&#8377;${Math.max(0, Number(b.servicePrice || 0)).toLocaleString('en-IN')}`;
        return `
          <tr>
            <td style="text-align:center;color:#7A6A67;">${idx + 1}</td>
            <td style="font-family:'Courier New',monospace;font-weight:700;color:#4D1524;">${escapeHtml(formatBookingCode(b.id))}</td>
            <td>
              <strong>${escapeHtml(b.fullName)}</strong><br/>
              <span style="color:#6B5B57;font-size:10px;">${escapeHtml(b.phone)}${email ? ` &bull; ${escapeHtml(email)}` : ''}</span>
            </td>
            <td>
              ${escapeHtml(b.serviceName)}
              ${outstation.isOutstation ? `<br/><span style="font-size:10px;color:#875F1E;font-weight:600;">Outstation &middot; ${escapeHtml(outstation.city)}</span>` : ''}
            </td>
            <td style="white-space:nowrap;">${escapeHtml(b.bookingDate)}<br/><span style="font-size:10px;color:#6B5B57;">${escapeHtml(b.timeSlot)}</span></td>
            <td style="font-weight:700;color:${statusColor};white-space:nowrap;">${escapeHtml(statusLabel)}</td>
            <td style="text-align:right;font-weight:600;white-space:nowrap;">${priceCell}</td>
          </tr>
        `;
      })
      .join('');

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(STUDIO.name)} — Bookings Report (${escapeHtml(getExportRangeLabel())})</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Playfair+Display:wght@600;700&display=swap" rel="stylesheet" />
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 28px;
      background: #FFFCFA;
      color: #241C1B;
      font-family: 'DM Sans', Arial, sans-serif;
      font-size: 11px;
    }
    .header {
      border-bottom: 2px solid #A67C37;
      padding-bottom: 14px;
      margin-bottom: 18px;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      gap: 16px;
    }
    .brand {
      font-family: 'Playfair Display', Georgia, serif;
      font-size: 26px;
      font-weight: 700;
      color: #4D1524;
      margin: 0 0 4px;
    }
    .sub { font-size: 11px; color: #6B5B57; margin: 0; }
    .meta { text-align: right; font-size: 11px; color: #5F4F4D; line-height: 1.5; }
    .kpis {
      display: grid;
      grid-template-columns: repeat(5, 1fr);
      gap: 10px;
      margin-bottom: 18px;
    }
    .kpi {
      background: #F8F3EE;
      border: 1px solid #E5D5C5;
      border-radius: 6px;
      padding: 10px 12px;
    }
    .kpi-label { font-size: 9px; text-transform: uppercase; letter-spacing: 0.08em; color: #7A6A67; margin-bottom: 4px; }
    .kpi-val { font-family: 'Playfair Display', Georgia, serif; font-size: 18px; font-weight: 700; color: #241C1B; }
    table { width: 100%; border-collapse: collapse; border: 1px solid #E5D5C5; }
    th {
      background: #4D1524;
      color: #FFFFFF;
      font-size: 9.5px;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      padding: 9px 8px;
      text-align: left;
    }
    td {
      padding: 8px;
      border-bottom: 1px solid #EFE3DC;
      vertical-align: top;
      line-height: 1.4;
    }
    tr:nth-child(even) td { background: #FAF5F0; }
    .footer {
      margin-top: 18px;
      padding-top: 10px;
      border-top: 1px solid #E5D5C5;
      display: flex;
      justify-content: space-between;
      font-size: 10px;
      color: #7A6A67;
    }
    @media print {
      body { padding: 0; background: #FFFFFF; }
      @page { margin: 14mm; size: A4 landscape; }
      thead { display: table-header-group; }
      tr { page-break-inside: avoid; }
    }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <h1 class="brand">${escapeHtml(STUDIO.name)}</h1>
      <p class="sub">Shala Pol, Kachhiyawad, Godhra - 389001, Gujarat &bull; +91 ${escapeHtml(STUDIO.phones[0])}</p>
    </div>
    <div class="meta">
      <div><strong>Bookings Report (PDF)</strong></div>
      <div>Date Range: <strong>${escapeHtml(getExportRangeLabel())}</strong> (${escapeHtml(basisLabel)})</div>
      <div>Generated: ${escapeHtml(generatedAt)}</div>
    </div>
  </div>

  <div class="kpis">
    <div class="kpi">
      <div class="kpi-label">Total Bookings</div>
      <div class="kpi-val">${totalCount}</div>
    </div>
    <div class="kpi">
      <div class="kpi-label">Confirmed</div>
      <div class="kpi-val">${confirmedCount}</div>
    </div>
    <div class="kpi">
      <div class="kpi-label">Completed</div>
      <div class="kpi-val">${completedCount}</div>
    </div>
    <div class="kpi">
      <div class="kpi-label">Outstation</div>
      <div class="kpi-val">${outstationCount}</div>
    </div>
    <div class="kpi">
      <div class="kpi-label">Studio Total (Excl. Cancelled)</div>
      <div class="kpi-val">&#8377;${studioRevenueTotal.toLocaleString('en-IN')}</div>
    </div>
  </div>

  <table>
    <thead>
      <tr>
        <th style="text-align:center;width:32px;">#</th>
        <th style="width:90px;">Booking ID</th>
        <th style="width:175px;">Customer</th>
        <th>Service(s)</th>
        <th style="width:105px;">Date &amp; Slot</th>
        <th style="width:82px;">Status</th>
        <th style="text-align:right;width:96px;">Amount</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHtml}
    </tbody>
  </table>

  <div class="footer">
    <span>Outstation marriage bookings are listed as Custom Quote (excluded from Studio Total).</span>
    <span>${escapeHtml(STUDIO.name)} &bull; Owner Report</span>
  </div>
</body>
</html>`;

    const existingFrame = document.getElementById('panchi-pdf-print-frame');
    if (existingFrame && existingFrame.parentNode) {
      existingFrame.parentNode.removeChild(existingFrame);
    }

    const iframe = document.createElement('iframe');
    iframe.id = 'panchi-pdf-print-frame';
    iframe.setAttribute('aria-hidden', 'true');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);

    const frameDoc = iframe.contentDocument || iframe.contentWindow?.document;
    if (!frameDoc || !iframe.contentWindow) {
      showToast('Unable to open print preview for PDF export.', 'error');
      return;
    }

    frameDoc.open();
    frameDoc.write(html);
    frameDoc.close();

    const triggerPrint = () => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } catch {
        showToast('Print dialog could not open automatically.', 'error');
      } finally {
        setTimeout(() => {
          if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
        }, 60000);
      }
    };

    iframe.onload = () => setTimeout(triggerPrint, 250);
    setTimeout(triggerPrint, 650);
    showToast(`Opened PDF print view for ${exportRangeBookings.length} booking(s).`, 'success');
  };

  const handleCopyText = (key: string, text: string, label: string) => {
    if (!navigator.clipboard) return;
    navigator.clipboard
      .writeText(text)
      .then(() => {
        setCopiedKey(key);
        showToast(`${label} copied!`, 'success');
        setTimeout(() => setCopiedKey(null), 1800);
      })
      .catch(() => {});
  };

  // Strictly Password-Only Vault Lock Gate (NO email field, NO Forgot Password link)
  if (!vaultToken) {
    return (
      <div className="bg-[#181312] min-h-[85vh] flex items-center justify-center px-5 sm:px-8 py-14 text-[#FAF7F2]">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
          className="max-w-md w-full bg-[#221B1A] border border-[#C7A76C]/45 rounded-xl p-8 shadow-xl space-y-6"
        >
          <div className="text-center space-y-2.5">
            <div className="w-14 h-14 rounded-xl bg-[#181312] border border-[#C7A76C] mx-auto flex items-center justify-center text-[#D9B97D] shadow-xs">
              <Database className="w-7 h-7" />
            </div>
            <p className="inline-flex items-center gap-1.5 text-[11px] font-medium tracking-[0.16em] uppercase text-[#D9B97D]">
              <Lock className="w-3.5 h-3.5" />
              <span>Supabase Database Vault</span>
            </p>
            <h1 className="font-serif text-3xl font-semibold text-[#FAF7F2]">
              Database Portal
            </h1>
            <p className="text-xs text-[#CEC2BE] leading-relaxed">
              Enter your project&apos;s Supabase Database URL password to view all bookings,
              tick Confirm ✓, manage users, services, and reviews.
            </p>
          </div>

          {unlockError && (
            <div
              role="alert"
              className="rounded-md border border-[#E6C5CB]/40 bg-[#4A1C24] px-4 py-3 text-xs text-[#FADBD8]"
            >
              {unlockError}
            </div>
          )}

          <form onSubmit={handleUnlockDatabase} className="space-y-4">
            <div>
              <label
                htmlFor="db-database-password"
                className="block text-xs font-medium text-[#E5D5C5] mb-1.5"
              >
                Database Password
              </label>
              <div className="relative">
                <input
                  id="db-database-password"
                  type={showPass ? 'text' : 'password'}
                  required
                  autoFocus
                  autoComplete="current-password"
                  value={dbPassword}
                  onChange={(e) => setDbPassword(e.target.value)}
                  placeholder="Enter your Supabase Database URL password"
                  className="w-full pl-3.5 pr-10 py-3 text-sm rounded-md border border-[#C7A76C]/35 bg-[#181312] text-[#FAF7F2] focus:outline-none focus:border-[#D9B97D]"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((p) => !p)}
                  aria-label={showPass ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#CEC2BE] hover:text-white cursor-pointer"
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={unlocking}
              className="w-full py-2.5 px-5 text-sm font-semibold text-[#181312] bg-[#D9B97D] rounded-md hover:bg-[#C7A76C] transition-colors disabled:opacity-60 cursor-pointer shadow-xs"
            >
              {unlocking ? 'Verifying Database Password...' : 'Open Database Portal'}
            </button>
          </form>

          <div className="pt-2 border-t border-white/10 flex items-center justify-between text-xs text-[#ACA09C]">
            <Link to="/admin" className="hover:text-[#D9B97D] transition-colors">
              Booking ID Portal →
            </Link>
            <Link to="/" className="hover:text-[#D9B97D] transition-colors">
              Back to Home
            </Link>
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="bg-[#FAF7F2] min-h-[85vh]">
      {/* Header */}
      <section className="bg-[#181312] text-[#FAF7F2] border-b border-[#C7A76C]/40">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-9 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-xl bg-[#221B1A] border border-[#C7A76C] flex items-center justify-center text-[#D9B97D] shrink-0">
              <Database className="w-6 h-6" />
            </div>
            <div>
              <p className="inline-flex items-center gap-1.5 text-xs font-medium tracking-[0.14em] uppercase text-[#D9B97D] mb-1">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Supabase Full Database Explorer</span>
              </p>
              <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#FAF7F2]">
                {STUDIO.name} Database
              </h1>
              <p className="text-xs text-[#CEC2BE] mt-1">
                Unlocked via Database Password
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Link
              to="/admin"
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#FAF7F2] bg-[#221B1A] border border-[#C7A76C]/45 rounded-md hover:border-[#D9B97D] transition-colors"
            >
              <FileSearch className="w-3.5 h-3.5 text-[#D9B97D]" />
              <span>Booking ID Portal</span>
            </Link>
            <button
              type="button"
              onClick={loadDatabase}
              disabled={loading}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#FAF7F2] bg-[#221B1A] border border-[#C7A76C]/45 rounded-md hover:border-[#D9B97D] transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={handleLockVault}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#181312] bg-[#D9B97D] rounded-md hover:bg-[#C7A76C] transition-colors cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Lock Vault</span>
            </button>
          </div>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-5 sm:px-8 py-9 pb-20 space-y-8">
        {/* KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {[
            {
              label: 'Active Queue',
              value: stats.activeCount,
              tone: 'text-[#8C3949]',
              onClick: () => setActiveTab('active'),
            },
            {
              label: 'Completed Visits ✓',
              value: stats.completedCount,
              tone: 'text-[#15803D]',
              onClick: () => setActiveTab('completed'),
            },
            {
              label: 'Completed Revenue',
              value: formatINR(stats.completedRevenue),
              tone: 'text-[#241C1B]',
              onClick: () => setActiveTab('completed'),
            },
            {
              label: 'Outstation Marriage',
              value: stats.outstationCount,
              tone: 'text-[#A68246]',
              onClick: () => {
                setOnlyOutstation(true);
                setActiveTab('all');
              },
            },
            {
              label: 'All Bookings',
              value: stats.totalBookings,
              tone: 'text-[#241C1B]',
              onClick: () => setActiveTab('all'),
            },
            {
              label: "Today's Visits",
              value: stats.todayCount,
              tone: 'text-[#8C6825]',
              onClick: () => {
                setDateFilter(todayISO);
                setActiveTab('active');
              },
            },
            {
              label: 'Registered Users',
              value: profiles.length,
              tone: 'text-[#241C1B]',
              onClick: () => setActiveTab('profiles'),
            },
            {
              label: 'Reviews Live',
              value: reviews.length,
              tone: 'text-[#241C1B]',
              onClick: () => setActiveTab('reviews'),
            },
          ].map((kpi) => (
            <button
              key={kpi.label}
              type="button"
              onClick={kpi.onClick}
              className="text-left bg-white border border-[#E7DCD6] hover:border-[#C7A76C] rounded-xl p-4 shadow-2xs transition-colors cursor-pointer"
            >
              <p className="text-xs text-[#5F4F4D] mb-1">{kpi.label}</p>
              <p className={`font-serif text-2xl sm:text-3xl font-semibold tabular-nums ${kpi.tone}`}>
                {kpi.value}
              </p>
            </button>
          ))}
        </div>

        {/* Navigation Tabs */}
        <div
          role="tablist"
          aria-label="Database tables"
          className="flex flex-wrap items-center gap-2 border-b border-[#E7DCD6] pb-3"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'active'}
            onClick={() => setActiveTab('active')}
            className={`px-4 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer tabular-nums ${
              activeTab === 'active'
                ? 'bg-[#8C3949] text-white'
                : 'bg-white border border-[#E7DCD6] text-[#5F4F4D] hover:text-[#241C1B]'
            }`}
          >
            Active Queue ({stats.activeCount})
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'completed'}
            onClick={() => setActiveTab('completed')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer tabular-nums ${
              activeTab === 'completed'
                ? 'bg-[#15803D] text-white'
                : 'bg-[#ECFDF3] border border-[#ABEFC6] text-[#15803D] hover:bg-[#DCFCE7]'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Completed ({stats.completedCount})</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'all'}
            onClick={() => setActiveTab('all')}
            className={`px-4 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer tabular-nums ${
              activeTab === 'all'
                ? 'bg-[#8C3949] text-white'
                : 'bg-white border border-[#E7DCD6] text-[#5F4F4D] hover:text-[#241C1B]'
            }`}
          >
            All Bookings ({bookings.length})
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'profiles'}
            onClick={() => setActiveTab('profiles')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer tabular-nums ${
              activeTab === 'profiles'
                ? 'bg-[#8C3949] text-white'
                : 'bg-white border border-[#E7DCD6] text-[#5F4F4D] hover:text-[#241C1B]'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Users ({profiles.length})</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'services'}
            onClick={() => setActiveTab('services')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer tabular-nums ${
              activeTab === 'services'
                ? 'bg-[#8C3949] text-white'
                : 'bg-white border border-[#E7DCD6] text-[#5F4F4D] hover:text-[#241C1B]'
            }`}
          >
            <Scissors className="w-3.5 h-3.5" />
            <span>Services ({services.length})</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'reviews'}
            onClick={() => setActiveTab('reviews')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer tabular-nums ${
              activeTab === 'reviews'
                ? 'bg-[#8C3949] text-white'
                : 'bg-white border border-[#E7DCD6] text-[#5F4F4D] hover:text-[#241C1B]'
            }`}
          >
            <Star className="w-3.5 h-3.5" />
            <span>Reviews ({reviews.length})</span>
          </button>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="rounded-md border border-[#E6C5CB] bg-[#FDF4F5] px-4 py-3 text-sm text-[#6E2937]"
          >
            {errorMsg}
          </div>
        )}

        {/* Shared Filter Bar for Booking/Profile/Service tabs */}
        {activeTab !== 'reviews' && (
          <div className="bg-white border border-[#E7DCD6] rounded-xl p-4 flex flex-col lg:flex-row lg:items-center gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-[#8C7A77] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={
                  activeTab === 'profiles'
                    ? 'Search user name, email, or role...'
                    : activeTab === 'services'
                      ? 'Search service name or category...'
                      : 'Search Booking ID, name, phone, email, city, or service...'
                }
                className="w-full pl-9 pr-8 py-2 text-sm border border-[#E7DCD6] rounded-md bg-[#FAF7F2] text-[#241C1B] focus:outline-none focus:border-[#8C3949]"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#5F4F4D] hover:text-[#241C1B] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {(activeTab === 'active' || activeTab === 'completed' || activeTab === 'all') && (
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setOnlyOutstation((p) => !p)}
                  className={`px-3 py-2 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                    onlyOutstation
                      ? 'bg-[#A68246] text-white border-[#A68246]'
                      : 'bg-[#FAF7F2] text-[#241C1B] border-[#E7DCD6] hover:bg-[#F9F1F2]'
                  }`}
                >
                  Outstation Marriage
                </button>
                <button
                  type="button"
                  onClick={() => setDateFilter((p) => (p === todayISO ? '' : todayISO))}
                  className={`px-3 py-2 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                    dateFilter === todayISO
                      ? 'bg-[#8C3949] text-white border-[#8C3949]'
                      : 'bg-[#FAF7F2] text-[#241C1B] border-[#E7DCD6] hover:bg-[#F9F1F2]'
                  }`}
                >
                  Today Only
                </button>
                {activeTab === 'all' && (
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value as BookingStatus | 'all')}
                    className="px-3 py-2 text-xs font-medium border border-[#E7DCD6] rounded-md bg-[#FAF7F2] text-[#241C1B]"
                  >
                    <option value="all">All Statuses</option>
                    {STATUS_OPTIONS.map((s) => (
                      <option key={s} value={s}>
                        {s.charAt(0).toUpperCase() + s.slice(1)}
                      </option>
                    ))}
                  </select>
                )}
                <input
                  type="date"
                  value={dateFilter}
                  onChange={(e) => setDateFilter(e.target.value)}
                  aria-label="Filter single appointment date"
                  className="px-3 py-2 text-xs font-medium border border-[#E7DCD6] rounded-md bg-[#FAF7F2] text-[#241C1B] tabular-nums"
                />
                {(dateFilter || search || onlyOutstation || statusFilter !== 'all') && (
                  <button
                    type="button"
                    onClick={() => {
                      setDateFilter('');
                      setSearch('');
                      setOnlyOutstation(false);
                      setStatusFilter('all');
                    }}
                    className="text-xs font-medium text-[#8C3949] underline underline-offset-2 cursor-pointer"
                  >
                    Reset
                  </button>
                )}
              </div>
            )}

            {activeTab === 'services' && (
              <select
                value={serviceCategoryFilter}
                onChange={(e) => setServiceCategoryFilter(e.target.value)}
                className="px-3 py-2 text-xs font-medium border border-[#E7DCD6] rounded-md bg-[#FAF7F2] text-[#241C1B]"
              >
                <option value="All">All Categories ({services.length})</option>
                {serviceCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            )}
          </div>
        )}

        {/* Custom Date-Range Export Bar (CSV & PDF) */}
        {(activeTab === 'active' || activeTab === 'completed' || activeTab === 'all') && (
          <div className="bg-[#F8F3EE] border border-[#E5D5C5] rounded-xl p-4 sm:p-5 space-y-3.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#4D1524]">
                  Export Report (Any Date Range)
                </p>
                <p className="text-xs text-[#5F4F4D] mt-0.5 tabular-nums">
                  {exportRangeBookings.length} booking{exportRangeBookings.length === 1 ? '' : 's'} matching{' '}
                  <strong className="text-[#241C1B]">{getExportRangeLabel()}</strong>
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { id: 'all' as const, label: 'All Dates' },
                  { id: 'today' as const, label: 'Today' },
                  { id: 'month' as const, label: 'This Month' },
                  { id: 'last30' as const, label: 'Last 30 Days' },
                ].map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => applyExportPreset(preset.id)}
                    className="px-2.5 py-1 text-[11px] font-medium rounded-md border border-[#DECDBE] bg-white text-[#4A3E3C] hover:border-[#A67C37] hover:text-[#4D1524] transition-colors cursor-pointer"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col lg:flex-row lg:items-end gap-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 flex-1">
                <div>
                  <label
                    htmlFor="export-from-date"
                    className="block text-[11px] font-medium text-[#5F4F4D] mb-1"
                  >
                    From Date
                  </label>
                  <input
                    id="export-from-date"
                    type="date"
                    value={exportFromDate}
                    onChange={(e) => setExportFromDate(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-medium border border-[#DECDBE] rounded-md bg-white text-[#241C1B] tabular-nums focus:outline-none focus:border-[#4D1524]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="export-to-date"
                    className="block text-[11px] font-medium text-[#5F4F4D] mb-1"
                  >
                    To Date
                  </label>
                  <input
                    id="export-to-date"
                    type="date"
                    value={exportToDate}
                    onChange={(e) => setExportToDate(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-medium border border-[#DECDBE] rounded-md bg-white text-[#241C1B] tabular-nums focus:outline-none focus:border-[#4D1524]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="export-date-basis"
                    className="block text-[11px] font-medium text-[#5F4F4D] mb-1"
                  >
                    Filter By
                  </label>
                  <select
                    id="export-date-basis"
                    value={exportDateBasis}
                    onChange={(e) =>
                      setExportDateBasis(e.target.value as 'bookingDate' | 'createdAt')
                    }
                    className="w-full px-3 py-2 text-xs font-medium border border-[#DECDBE] rounded-md bg-white text-[#241C1B] focus:outline-none focus:border-[#4D1524]"
                  >
                    <option value="bookingDate">Appointment Date</option>
                    <option value="createdAt">Booked On Date</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#241C1B] bg-white border border-[#C7A76C] rounded-md hover:bg-[#F3EAE3] transition-colors cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-[#875F1E]" />
                  <span>Export CSV</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportPdf}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#4D1524] border border-[#4D1524] rounded-md hover:bg-[#681E31] transition-colors cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5 text-[#E8C98F]" />
                  <span>Export PDF</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Inspector Modal inside Database Portal */}
        <AnimatePresence>
          {inspectedBooking && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
              onClick={() => setInspectedBooking(null)}
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.97, y: 10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.97, y: 10 }}
                onClick={(e) => e.stopPropagation()}
                className="max-w-2xl w-full bg-white border border-[#E5D5C5] rounded-2xl p-6 sm:p-7 shadow-2xl space-y-5 max-h-[88vh] overflow-y-auto"
              >
                {(() => {
                  const b = inspectedBooking;
                  const outstation = extractOutstationDetails(b);
                  const email = b.customerEmail || profileEmails[b.userId] || '';
                  return (
                    <>
                      <div className="flex items-start justify-between gap-4 border-b border-[#EFE6E3] pb-4">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-lg font-bold text-[#8C3949]">
                              ID: {formatBookingCode(b.id)}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                handleCopyText('modal-code', formatBookingCode(b.id), 'Booking ID')
                              }
                              className="p-1 rounded border border-[#E7DCD6] text-[#5F4F4D] cursor-pointer"
                            >
                              {copiedKey === 'modal-code' ? (
                                <Check className="w-3.5 h-3.5 text-[#16A34A]" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>
                            <StatusLabel status={b.status} />
                          </div>
                          <p className="text-[11px] font-mono text-[#8C7A77] mt-1 break-all">
                            UUID: {b.id}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setInspectedBooking(null)}
                          aria-label="Close inspector"
                          className="p-1.5 rounded-md border border-[#E7DCD6] text-[#5F4F4D] hover:text-[#241C1B] cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                        <div>
                          <p className="text-[#8C7A77] uppercase tracking-wider">Customer</p>
                          <p className="font-serif text-lg font-semibold text-[#241C1B]">
                            {b.fullName}
                          </p>
                        </div>
                        <div>
                          <p className="text-[#8C7A77] uppercase tracking-wider">Phone</p>
                          <a
                            href={`tel:+91${b.phone}`}
                            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#8C3949] hover:underline tabular-nums"
                          >
                            <Phone className="w-3.5 h-3.5" />
                            {b.phone}
                          </a>
                        </div>
                        <div>
                          <p className="text-[#8C7A77] uppercase tracking-wider">Email</p>
                          <p className="text-sm text-[#241C1B] break-all">
                            {email || 'Not recorded'}
                          </p>
                        </div>
                        <div>
                          <p className="text-[#8C7A77] uppercase tracking-wider">
                            {outstation.isOutstation ? 'Service' : 'Service & Price'}
                          </p>
                          <p className="font-medium text-sm text-[#241C1B]">
                            {outstation.isOutstation
                              ? b.serviceName
                              : `${b.serviceName} · ${formatINR(b.servicePrice)}`}
                          </p>
                        </div>
                        <div>
                          <p className="text-[#8C7A77] uppercase tracking-wider">Schedule</p>
                          <p className="text-sm font-medium text-[#241C1B] tabular-nums">
                            {b.bookingDate} · {b.timeSlot}
                          </p>
                        </div>
                        <div>
                          <p className="text-[#8C7A77] uppercase tracking-wider">Timestamps</p>
                          <p className="text-[#5F4F4D] tabular-nums">
                            Booked: {new Date(b.createdAt).toLocaleString('en-IN')}
                          </p>
                          {b.status === 'completed' && (
                            <p className="text-[#15803D] font-medium tabular-nums">
                              Done: {new Date(b.completedAt || b.createdAt).toLocaleString('en-IN')}
                            </p>
                          )}
                        </div>
                      </div>

                      {outstation.isOutstation ? (
                        <div className="bg-[#F9F1F2] border border-[#D9C49C] rounded-lg p-4 space-y-2 text-xs text-[#241C1B]">
                          <p className="inline-flex items-center gap-1.5 font-semibold text-[#A68246] uppercase tracking-wider">
                            <MapPin className="w-3.5 h-3.5 text-[#8C3949]" />
                            Outstation Marriage Dispatch
                          </p>
                          <p>
                            <strong>City:</strong> {outstation.city} ({outstation.distanceLabel})
                          </p>
                          <p>
                            <strong>Venue:</strong> {outstation.venueAddress}
                          </p>
                          <p>
                            <strong>Ceremonies &amp; Looks:</strong> {outstation.ceremonies.join(', ')}{' '}
                            · {outstation.looksCount} look(s)
                          </p>
                          <p>
                            <strong>Travel &amp; Stay:</strong> {outstation.travelArrangement}
                          </p>
                          {outstation.customerNote && (
                            <p>
                              <strong>Note:</strong> {outstation.customerNote}
                            </p>
                          )}
                        </div>
                      ) : (
                        b.notes && (
                          <div className="bg-[#FAF7F2] border border-[#E7DCD6] rounded-lg p-4 text-xs text-[#241C1B]">
                            <p className="uppercase tracking-wider text-[#8C7A77] mb-1">Notes</p>
                            <p className="whitespace-pre-wrap">{b.notes}</p>
                          </div>
                        )
                      )}

                      <div className="pt-3 border-t border-[#EFE6E3] flex flex-wrap items-center gap-2">
                        {(b.status === 'pending' || b.status === 'confirmed') && (
                          <button
                            type="button"
                            role="checkbox"
                            aria-checked={b.status === 'confirmed'}
                            disabled={updatingId === b.id}
                            onClick={() =>
                              handleStatusChange(
                                b.id,
                                b.status === 'confirmed' ? 'pending' : 'confirmed',
                                b.sourceTable
                              )
                            }
                            className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-md border transition-colors cursor-pointer disabled:opacity-60 ${
                              b.status === 'confirmed'
                                ? 'bg-[#EFF6FF] border-[#2563EB] text-[#1D4ED8]'
                                : 'bg-white border-[#8C3949] text-[#8C3949] hover:bg-[#FDF4F5]'
                            }`}
                          >
                            <span
                              className={`w-4 h-4 rounded-xs border flex items-center justify-center ${
                                b.status === 'confirmed'
                                  ? 'bg-[#2563EB] border-[#2563EB] text-white'
                                  : 'border-[#8C3949] bg-white'
                              }`}
                            >
                              {b.status === 'confirmed' && <Check className="w-3 h-3 stroke-[3]" />}
                            </span>
                            <span>
                              {b.status === 'confirmed' ? 'Confirmed ✓' : 'Tick to Confirm'}
                            </span>
                          </button>
                        )}
                        {b.status !== 'completed' && (
                          <button
                            type="button"
                            disabled={updatingId === b.id}
                            onClick={() => handleStatusChange(b.id, 'completed', b.sourceTable)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#15803D] rounded-md cursor-pointer disabled:opacity-60"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Mark Completed ✓</span>
                          </button>
                        )}
                        {b.status !== 'cancelled' && b.status !== 'completed' && (
                          <button
                            type="button"
                            disabled={updatingId === b.id}
                            onClick={() => handleStatusChange(b.id, 'cancelled', b.sourceTable)}
                            className="px-3.5 py-2 text-xs font-medium text-[#8C3949] border border-[#E6C5CB] rounded-md cursor-pointer"
                          >
                            Cancel
                          </button>
                        )}
                        {(b.status !== 'confirmed' || email) && (
                          <button
                            type="button"
                            disabled={resendingEmailId === b.id}
                            onClick={() => handleSendBookingMail(b, email)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#241C1B] border border-[#D9C49C] rounded-md cursor-pointer disabled:opacity-60"
                          >
                            <Send className="w-3.5 h-3.5 text-[#A68246]" />
                            <span>
                              {resendingEmailId === b.id
                                ? 'Sending...'
                                : b.status === 'confirmed'
                                  ? 'Resend Mail (Customer)'
                                  : 'Resend Alert (Owner)'}
                            </span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openInvoiceForBooking(b)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#241C1B] bg-[#F9F1F2] border border-[#C7A76C] rounded-md hover:bg-[#EFE2E4] cursor-pointer"
                        >
                          <FileText className="w-3.5 h-3.5 text-[#8C3949]" />
                          <span>View Invoice</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTargetBooking(b)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-md hover:bg-[#FEE2E2] cursor-pointer ml-auto"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Delete Booking</span>
                        </button>
                      </div>
                    </>
                  );
                })()}
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Delete Booking Confirmation Modal (in-page, no browser confirm) */}
        <AnimatePresence>
          {deleteTargetBooking && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[60] bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
              onClick={() => {
                if (!deletingBookingId) setDeleteTargetBooking(null);
              }}
            >
              <motion.div
                role="dialog"
                aria-modal="true"
                aria-labelledby="delete-booking-title"
                initial={{ opacity: 0, scale: 0.96, y: 10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: 10 }}
                onClick={(e) => e.stopPropagation()}
                className="max-w-md w-full bg-white border border-[#FECACA] rounded-2xl p-6 shadow-2xl space-y-5"
              >
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-full bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] flex items-center justify-center shrink-0">
                    <AlertTriangle className="w-5 h-5" />
                  </div>
                  <div className="space-y-1">
                    <h2
                      id="delete-booking-title"
                      className="font-serif text-xl font-semibold text-[#241C1B]"
                    >
                      Delete Booking Permanently?
                    </h2>
                    <p className="text-xs text-[#5F4F4D] leading-relaxed">
                      This action removes the record from Supabase and cannot be undone.
                    </p>
                  </div>
                </div>

                <div className="bg-[#FAF7F2] border border-[#E7DCD6] rounded-lg p-3.5 text-xs space-y-1 text-[#241C1B]">
                  <p>
                    <strong className="font-mono text-[#4D1524]">
                      ID: {formatBookingCode(deleteTargetBooking.id)}
                    </strong>{' '}
                    &bull; {deleteTargetBooking.fullName}
                  </p>
                  <p className="text-[#5F4F4D]">{deleteTargetBooking.serviceName}</p>
                  <p className="text-[#5F4F4D] tabular-nums">
                    {deleteTargetBooking.bookingDate} &middot; {deleteTargetBooking.timeSlot}
                  </p>
                </div>

                <div className="flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    disabled={deletingBookingId === deleteTargetBooking.id}
                    onClick={() => setDeleteTargetBooking(null)}
                    className="px-4 py-2 text-xs font-medium text-[#241C1B] bg-white border border-[#E7DCD6] rounded-md hover:bg-[#FAF7F2] cursor-pointer disabled:opacity-60"
                  >
                    Keep Booking
                  </button>
                  <button
                    type="button"
                    disabled={deletingBookingId === deleteTargetBooking.id}
                    onClick={() => handleDeleteBooking(deleteTargetBooking)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#991B1B] rounded-md hover:bg-[#7F1D1D] cursor-pointer disabled:opacity-60"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>
                      {deletingBookingId === deleteTargetBooking.id
                        ? 'Deleting...'
                        : 'Yes, Delete'}
                    </span>
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* TAB 1 & 2: ACTIVE QUEUE OR COMPLETED */}
        {(activeTab === 'active' || activeTab === 'completed') && (
          <div className="space-y-3">
            {activeTab === 'active' && (
              <div className="flex flex-wrap items-center gap-2 pb-1">
                <button
                  type="button"
                  onClick={() => setActiveSubFilter('all')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer tabular-nums ${
                    activeSubFilter === 'all'
                      ? 'bg-[#241C1B] text-white border-[#241C1B]'
                      : 'bg-white text-[#5F4F4D] border-[#E7DCD6] hover:text-[#241C1B]'
                  }`}
                >
                  All Active ({stats.activeCount})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveSubFilter('pending')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer tabular-nums ${
                    activeSubFilter === 'pending'
                      ? 'bg-[#8C6825] text-white border-[#8C6825]'
                      : 'bg-[#FBF6EA] text-[#8C6825] border-[#E8D9B5] hover:bg-[#F5EBD0]'
                  }`}
                >
                  Needs Owner Tick ({stats.pendingTickCount})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveSubFilter('confirmed')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer tabular-nums ${
                    activeSubFilter === 'confirmed'
                      ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                      : 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE] hover:bg-[#DBEAFE]'
                  }`}
                >
                  Confirmed ✓ ({stats.confirmedTickCount})
                </button>
              </div>
            )}
            {loading ? (
              <div className="space-y-3 animate-pulse">
                {[1, 2, 3].map((r) => (
                  <div key={r} className="h-24 bg-white border border-[#E7DCD6] rounded-xl" />
                ))}
              </div>
            ) : (activeTab === 'active' ? activeBookings : completedBookings).length === 0 ? (
              <div className="bg-white border border-[#E7DCD6] rounded-xl py-16 px-6 text-center space-y-2">
                <p className="font-serif text-xl font-semibold text-[#241C1B]">
                  {activeTab === 'completed'
                    ? 'No completed visits matching filter'
                    : 'No active appointments matching filter'}
                </p>
              </div>
            ) : (
              (activeTab === 'active' ? activeBookings : completedBookings).map((b) => {
                const isCompleted = b.status === 'completed';
                const outstation = extractOutstationDetails(b);
                const email = b.customerEmail || profileEmails[b.userId] || '';
                return (
                  <div
                    key={b.id}
                    className={`bg-white border rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-2xs ${
                      isCompleted ? 'border-[#ABEFC6]' : 'border-[#E7DCD6]'
                    }`}
                  >
                    <div className="space-y-1.5 flex-1">
                      <div className="flex flex-wrap items-center gap-2.5 text-xs">
                        <button
                          type="button"
                          onClick={() => setInspectedBooking(b)}
                          className="font-mono font-bold text-[#8C3949] hover:underline cursor-pointer"
                        >
                          ID: {formatBookingCode(b.id)}
                        </button>
                        <StatusLabel status={b.status} />
                        {outstation.isOutstation && (
                          <span className="inline-flex items-center gap-1 font-medium text-[#A68246]">
                            <MapPin className="w-3 h-3" />
                            Outstation · {outstation.city}
                          </span>
                        )}
                        {email && (
                          <span className="inline-flex items-center gap-1 text-[#5F4F4D]">
                            <Mail className="w-3 h-3 text-[#B08D57]" />
                            {email}
                          </span>
                        )}
                      </div>
                      <h3 className="font-serif text-lg font-semibold text-[#241C1B]">
                        {b.fullName} <span className="font-sans text-xs font-normal text-[#5F4F4D]">— {b.serviceName}</span>
                      </h3>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#5F4F4D] tabular-nums">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5 text-[#B08D57]" />
                          {b.bookingDate}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5 text-[#B08D57]" />
                          {b.timeSlot}
                        </span>
                        <a href={`tel:+91${b.phone}`} className="hover:text-[#8C3949]">
                          {b.phone}
                        </a>
                        {!outstation.isOutstation && (
                          <span className="font-semibold text-[#241C1B]">
                            {formatINR(b.servicePrice)}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0 pt-3 lg:pt-0 border-t lg:border-t-0 border-[#EFE6E3]">
                      <button
                        type="button"
                        onClick={() => openInvoiceForBooking(b)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-[#241C1B] bg-[#F9F1F2] border border-[#C7A76C] rounded hover:bg-[#EFE2E4] cursor-pointer"
                      >
                        <FileText className="w-3 h-3 text-[#8C3949]" />
                        <span>Invoice</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setInspectedBooking(b)}
                        className="px-3 py-1.5 text-xs font-medium text-[#241C1B] bg-[#FAF7F2] border border-[#E7DCD6] rounded hover:border-[#C7A76C] cursor-pointer"
                      >
                        Full Details
                      </button>
                      {(b.status === 'pending' || b.status === 'confirmed') && (
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={b.status === 'confirmed'}
                          disabled={updatingId === b.id}
                          onClick={() =>
                            handleStatusChange(
                              b.id,
                              b.status === 'confirmed' ? 'pending' : 'confirmed',
                              b.sourceTable
                            )
                          }
                          className={`inline-flex items-center gap-2 px-3 py-1.5 text-xs font-semibold rounded border transition-colors cursor-pointer disabled:opacity-60 ${
                            b.status === 'confirmed'
                              ? 'bg-[#EFF6FF] border-[#2563EB] text-[#1D4ED8]'
                              : 'bg-white border-[#8C3949] text-[#8C3949] hover:bg-[#FDF4F5]'
                          }`}
                        >
                          <span
                            className={`w-3.5 h-3.5 rounded-xs border flex items-center justify-center ${
                              b.status === 'confirmed'
                                ? 'bg-[#2563EB] border-[#2563EB] text-white'
                                : 'border-[#8C3949] bg-white'
                            }`}
                          >
                            {b.status === 'confirmed' && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                          </span>
                          <span>{b.status === 'confirmed' ? 'Confirmed ✓' : 'Tick Confirm'}</span>
                        </button>
                      )}
                      {!isCompleted ? (
                        <button
                          type="button"
                          disabled={updatingId === b.id}
                          onClick={() => handleStatusChange(b.id, 'completed', b.sourceTable)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-[#15803D] rounded hover:bg-[#166534] cursor-pointer disabled:opacity-60"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Complete ✓</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={updatingId === b.id}
                          onClick={() => handleStatusChange(b.id, 'confirmed', b.sourceTable)}
                          className="px-3 py-1.5 text-xs font-medium text-[#5F4F4D] border border-[#E7DCD6] rounded cursor-pointer"
                        >
                          Reopen
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setDeleteTargetBooking(b)}
                        title="Delete booking"
                        aria-label={`Delete booking ${formatBookingCode(b.id)}`}
                        className="inline-flex items-center justify-center p-1.5 text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded hover:bg-[#FEE2E2] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* TAB 3: ALL BOOKINGS FULL TABLE */}
        {activeTab === 'all' && (
          <div className="bg-white border border-[#E7DCD6] rounded-xl overflow-hidden shadow-2xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[1040px]">
                <thead>
                  <tr className="bg-[#F9F1F2] border-b border-[#E7DCD6] text-[11px] font-medium text-[#5F4F4D] uppercase tracking-wider">
                    <th className="py-3.5 px-4">Booking ID</th>
                    <th className="py-3.5 px-4">Customer &amp; Email</th>
                    <th className="py-3.5 px-4">Phone</th>
                    <th className="py-3.5 px-4">Service</th>
                    <th className="py-3.5 px-4">Price</th>
                    <th className="py-3.5 px-4">Date &amp; Time</th>
                    <th className="py-3.5 px-4">Owner Confirm Tick</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-4">Update</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F2E9E6] text-xs text-[#241C1B]">
                  {allFilteredBookings.map((b) => {
                    const email = b.customerEmail || profileEmails[b.userId] || '';
                    const outstation = extractOutstationDetails(b);
                    const isTicked = b.status === 'confirmed' || b.status === 'completed';
                    return (
                      <tr key={b.id} className="hover:bg-[#FAF7F2] transition-colors">
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setInspectedBooking(b)}
                              className="font-mono font-bold text-[#8C3949] hover:underline cursor-pointer"
                            >
                              {formatBookingCode(b.id)}
                            </button>
                            <button
                              type="button"
                              onClick={() => openInvoiceForBooking(b)}
                              title="View / Download Invoice"
                              className="p-1 rounded border border-[#D9C49C] bg-[#F9F1F2] text-[#8C3949] hover:bg-[#EFE2E4] cursor-pointer"
                            >
                              <FileText className="w-3 h-3" />
                            </button>
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          <p className="font-medium text-[#241C1B]">{b.fullName}</p>
                          {email && <p className="text-[11px] text-[#5F4F4D]">{email}</p>}
                          {outstation.isOutstation && (
                            <p className="text-[11px] font-medium text-[#A68246]">
                              Outstation · {outstation.city}
                            </p>
                          )}
                        </td>
                        <td className="py-3.5 px-4 tabular-nums whitespace-nowrap">
                          <a href={`tel:+91${b.phone}`} className="hover:text-[#8C3949]">
                            {b.phone}
                          </a>
                        </td>
                        <td className="py-3.5 px-4 font-medium">{b.serviceName}</td>
                        <td className="py-3.5 px-4 font-medium tabular-nums whitespace-nowrap">
                          {outstation.isOutstation ? '—' : formatINR(b.servicePrice)}
                        </td>
                        <td className="py-3.5 px-4 tabular-nums whitespace-nowrap">
                          <p>{b.bookingDate}</p>
                          <p className="text-[11px] text-[#5F4F4D]">{b.timeSlot}</p>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          {b.status === 'cancelled' ? (
                            <span className="text-[11px] text-[#8C7A77]">—</span>
                          ) : (
                            <button
                              type="button"
                              role="checkbox"
                              aria-checked={isTicked}
                              disabled={updatingId === b.id || b.status === 'completed'}
                              onClick={() =>
                                handleStatusChange(
                                  b.id,
                                  b.status === 'confirmed' ? 'pending' : 'confirmed',
                                  b.sourceTable
                                )
                              }
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold rounded border transition-colors cursor-pointer disabled:opacity-65 ${
                                isTicked
                                  ? 'bg-[#EFF6FF] border-[#2563EB] text-[#1D4ED8]'
                                  : 'bg-white border-[#8C3949] text-[#8C3949] hover:bg-[#FDF4F5]'
                              }`}
                            >
                              <span
                                className={`w-3.5 h-3.5 rounded-xs border flex items-center justify-center ${
                                  isTicked
                                    ? 'bg-[#2563EB] border-[#2563EB] text-white'
                                    : 'border-[#8C3949] bg-white'
                                }`}
                              >
                                {isTicked && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                              </span>
                              <span>{isTicked ? 'Ticked ✓' : 'Tick Confirm'}</span>
                            </button>
                          )}
                        </td>
                        <td className="py-3.5 px-4">
                          <StatusLabel status={b.status} />
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-2">
                            <select
                              aria-label={`Change status for ${b.fullName}`}
                              value={b.status}
                              disabled={updatingId === b.id}
                              onChange={(e) =>
                                handleStatusChange(
                                  b.id,
                                  e.target.value as BookingStatus,
                                  b.sourceTable
                                )
                              }
                              className="px-2.5 py-1.5 text-xs border border-[#E7DCD6] rounded bg-white text-[#241C1B] cursor-pointer"
                            >
                              {STATUS_OPTIONS.map((status) => (
                                <option key={status} value={status}>
                                  {status.charAt(0).toUpperCase() + status.slice(1)}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              onClick={() => setDeleteTargetBooking(b)}
                              title="Delete booking"
                              aria-label={`Delete booking ${formatBookingCode(b.id)}`}
                              className="p-1.5 rounded border border-[#FECACA] bg-[#FEF2F2] text-[#991B1B] hover:bg-[#FEE2E2] cursor-pointer shrink-0"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 4: PROFILES / USERS TABLE */}
        {activeTab === 'profiles' && (
          <div className="bg-white border border-[#E7DCD6] rounded-xl overflow-hidden shadow-2xs">
            {filteredProfiles.length === 0 ? (
              <div className="py-16 px-6 text-center text-sm text-[#5F4F4D]">
                No registered users found yet. Click Refresh after a user signs up or verifies their email.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[780px]">
                  <thead>
                    <tr className="bg-[#F9F1F2] border-b border-[#E7DCD6] text-[11px] font-medium text-[#5F4F4D] uppercase tracking-wider">
                      <th className="py-3.5 px-4">Full Name</th>
                      <th className="py-3.5 px-4">Email</th>
                      <th className="py-3.5 px-4">Status</th>
                      <th className="py-3.5 px-4">Role</th>
                      <th className="py-3.5 px-4">Total Bookings</th>
                      <th className="py-3.5 px-4">Completed Spend</th>
                      <th className="py-3.5 px-4">Joined</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F2E9E6] text-xs text-[#241C1B]">
                    {filteredProfiles.map((p) => {
                      const lowerEmail = p.email.trim().toLowerCase();
                      const userBookings = bookings.filter(
                        (b) =>
                          b.userId === p.id ||
                          (lowerEmail && (b.customerEmail || '').trim().toLowerCase() === lowerEmail)
                      );
                      const spend = userBookings
                        .filter((b) => b.status === 'completed' && !extractOutstationDetails(b).isOutstation)
                        .reduce((s, b) => s + b.servicePrice, 0);
                      return (
                        <tr key={p.id} className="hover:bg-[#FAF7F2]">
                          <td className="py-3.5 px-4 font-medium">
                            {p.fullName || p.email.split('@')[0] || 'Guest'}
                          </td>
                          <td className="py-3.5 px-4">{p.email}</td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            {p.emailVerified === true ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-[#EBF5EE] text-[#245E39] border border-[#B7DEC4] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider">
                                <CheckCircle2 className="w-3 h-3" />
                                Verified
                              </span>
                            ) : p.emailVerified === false ? (
                              <span className="inline-flex items-center rounded-full bg-[#FEF8EC] text-[#8E6116] border border-[#EBD49E] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider">
                                Unverified
                              </span>
                            ) : (
                              <span className="text-[#8C7A77]">Active</span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 uppercase tracking-wider text-[11px] font-semibold text-[#A68246]">
                            {p.role}
                          </td>
                          <td className="py-3.5 px-4 tabular-nums">{userBookings.length}</td>
                          <td className="py-3.5 px-4 tabular-nums font-medium">
                            {formatINR(spend)}
                          </td>
                          <td className="py-3.5 px-4 tabular-nums text-[#5F4F4D]">
                            {p.createdAt
                              ? new Date(p.createdAt).toLocaleDateString('en-IN', {
                                  day: '2-digit',
                                  month: 'short',
                                  year: 'numeric',
                                })
                              : '—'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* TAB 5: LIVE SERVICES CATALOG */}
        {activeTab === 'services' && (
          <div className="bg-white border border-[#E7DCD6] rounded-xl overflow-hidden shadow-2xs">
            <div className="px-5 py-3 bg-[#FAF7F2] border-b border-[#E7DCD6] flex items-center justify-between text-xs text-[#5F4F4D]">
              <span>
                Source: {servicesFromDb ? 'Live Supabase services table' : 'Studio catalog'}
              </span>
              <span className="tabular-nums">{filteredServices.length} services shown</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[720px]">
                <thead>
                  <tr className="bg-[#F9F1F2] border-b border-[#E7DCD6] text-[11px] font-medium text-[#5F4F4D] uppercase tracking-wider">
                    <th className="py-3 px-4">#</th>
                    <th className="py-3 px-4">Category</th>
                    <th className="py-3 px-4">Service Name</th>
                    <th className="py-3 px-4">Price</th>
                    <th className="py-3 px-4">Description</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F2E9E6] text-xs text-[#241C1B]">
                  {filteredServices.map((s) => (
                    <tr key={s.id} className="hover:bg-[#FAF7F2]">
                      <td className="py-3 px-4 tabular-nums text-[#A68246] font-medium">
                        {String(s.number).padStart(2, '0')}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap text-[#5F4F4D]">{s.category}</td>
                      <td className="py-3 px-4 font-medium">{s.name}</td>
                      <td className="py-3 px-4 font-semibold tabular-nums whitespace-nowrap">
                        {formatINR(s.price)}
                      </td>
                      <td className="py-3 px-4 text-[#5F4F4D] max-w-md">{s.description}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 6: REVIEWS */}
        {activeTab === 'reviews' && (
          <div className="bg-white border border-[#E7DCD6] rounded-xl divide-y divide-[#F2E9E6] shadow-2xs">
            {reviews.length === 0 ? (
              <div className="py-14 px-6 text-center text-sm text-[#5F4F4D]">
                No customer reviews posted yet.
              </div>
            ) : (
              reviews.map((review) => (
                <div
                  key={review.id}
                  className="p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-semibold text-[#241C1B]">{review.reviewerName}</span>
                      <span className="inline-flex items-center gap-0.5 text-[#A68246] tabular-nums">
                        <Star className="w-3.5 h-3.5 fill-[#B08D57]" />
                        {review.rating}
                      </span>
                      {review.serviceName && (
                        <span className="text-[#5F4F4D]">· {review.serviceName}</span>
                      )}
                      <span className="text-[#8C7A77] tabular-nums">
                        ·{' '}
                        {new Date(review.createdAt).toLocaleDateString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </span>
                    </div>
                    <p className="text-sm text-[#4A3E3C] leading-relaxed">{review.comment}</p>
                  </div>
                  <button
                    type="button"
                    disabled={deletingReviewId === review.id}
                    onClick={() => handleDeleteReview(review.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#8C3949] border border-[#E6C5CB] rounded-md hover:bg-[#FDF4F5] shrink-0 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{deletingReviewId === review.id ? 'Removing...' : 'Delete'}</span>
                  </button>
                </div>
              ))
            )}
          </div>
        )}
      </section>

      <InvoiceModal invoice={invoiceModalData} onClose={() => setInvoiceModalData(null)} />
    </div>
  );
}
