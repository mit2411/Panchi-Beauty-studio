import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Search,
  LogOut,
  RefreshCw,
  X,
  Trash2,
  Star,
  Eye,
  EyeOff,
  CheckCircle2,
  UserCheck,
  KeyRound,
  Calendar,
  Clock,
  ShieldCheck,
  ShieldAlert,
  Phone,
  Mail,
  Copy,
  Check,
  FileSearch,
  Send,
  History,
  MapPin,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import {
  BookingRecord,
  fetchAllBookings,
  fetchCustomerEmailsMap,
  formatBookingCode,
  normalizeBookingQueryCode,
  sendBookingConfirmationEmail,
  updateBookingStatus,
  verifyCustomerBookingsByCredentials,
} from '../lib/bookings';
import { parseOutstationNotes } from '../lib/outstation';
import { ReviewRecord, deleteReview, fetchReviews } from '../lib/reviews';
import { BookingStatus, STUDIO, formatINR, getTodayISO } from '../lib/constants';
import { StatusLabel } from '../components/StatusLabel';

const STATUS_OPTIONS: BookingStatus[] = [
  'pending',
  'confirmed',
  'completed',
  'cancelled',
];

type AdminTab = 'active' | 'completed' | 'lookup' | 'reception' | 'all' | 'reviews';
type ReceptionMode = 'code_or_phone' | 'credentials';

export function AdminPage() {
  const { user, session, authReady, isAdmin, supabaseReady, signInWithEmail, signOut } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  // Owner inline login form state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showAdminPass, setShowAdminPass] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [loginSubmitting, setLoginSubmitting] = useState(false);

  // Dashboard state
  const [activeTab, setActiveTab] = useState<AdminTab>('active');
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [profileEmails, setProfileEmails] = useState<Record<string, string>>({});
  const [reviews, setReviews] = useState<ReviewRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [statusFilter, setStatusFilter] = useState<BookingStatus | 'all'>('all');
  const [dateFilter, setDateFilter] = useState('');
  const [onlyOutstation, setOnlyOutstation] = useState(false);
  const [search, setSearch] = useState('');
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [resendingEmailId, setResendingEmailId] = useState<string | null>(null);
  const [deletingReviewId, setDeletingReviewId] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Advanced Booking ID Lookup state
  const [lookupInput, setLookupInput] = useState('');
  const [selectedBookingId, setSelectedBookingId] = useState<string | null>(null);

  // Reception Desk Check-In state
  const [receptionMode, setReceptionMode] = useState<ReceptionMode>('code_or_phone');
  const [receptionQuery, setReceptionQuery] = useState('');
  const [custEmail, setCustEmail] = useState('');
  const [custPassword, setCustPassword] = useState('');
  const [showCustPass, setShowCustPass] = useState(false);
  const [verifyingCustomer, setVerifyingCustomer] = useState(false);
  const [verifyError, setVerifyError] = useState('');
  const [verifiedResult, setVerifiedResult] = useState<{
    customerEmail: string;
    customerName: string;
    bookings: BookingRecord[];
  } | null>(null);

  const loadAll = useCallback(async () => {
    if (!user || !isAdmin) return;
    setLoading(true);
    setErrorMsg('');
    try {
      const [allBookings, allReviews, emailMap] = await Promise.all([
        fetchAllBookings(),
        fetchReviews(200),
        fetchCustomerEmailsMap(),
      ]);
      setBookings(allBookings);
      setReviews(allReviews);
      setProfileEmails(emailMap);
    } catch (error) {
      setErrorMsg(
        error instanceof Error
          ? error.message
          : 'Could not load appointments. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  }, [user, isAdmin]);

  useEffect(() => {
    if (authReady && user && isAdmin) {
      loadAll();
    }
  }, [authReady, user, isAdmin, loadAll]);

  const handleOwnerSignIn = async (e: FormEvent) => {
    e.preventDefault();
    setLoginError('');
    setLoginSubmitting(true);
    try {
      await signInWithEmail(loginEmail, loginPassword);
      setLoginPassword('');
      showToast('Signed in. Verifying Studio Owner access...', 'info');
    } catch (error) {
      setLoginError(
        error instanceof Error ? error.message : 'Invalid Owner Email or password.'
      );
    } finally {
      setLoginSubmitting(false);
    }
  };

  const todayISO = getTodayISO();

  const summary = useMemo(() => {
    const activeCount = bookings.filter(
      (b) => b.status === 'pending' || b.status === 'confirmed'
    ).length;
    const todayCount = bookings.filter(
      (b) => b.bookingDate === todayISO && b.status !== 'cancelled'
    ).length;
    const completedCount = bookings.filter((b) => b.status === 'completed').length;
    const completedRevenue = bookings
      .filter((b) => b.status === 'completed')
      .reduce((sum, b) => sum + b.servicePrice, 0);
    return { activeCount, todayCount, completedCount, completedRevenue };
  }, [bookings, todayISO]);

  const activeBookings = useMemo(() => {
    const q = search.trim().toLowerCase();
    const normQ = normalizeBookingQueryCode(search);
    return bookings.filter((b) => {
      if (b.status !== 'pending' && b.status !== 'confirmed') return false;
      if (onlyOutstation && !parseOutstationNotes(b.notes).isOutstation) return false;
      if (dateFilter && b.bookingDate !== dateFilter) return false;
      if (q) {
        const code = formatBookingCode(b.id).toLowerCase();
        const hit =
          code.includes(normQ) ||
          b.id.toLowerCase().includes(normQ) ||
          b.fullName.toLowerCase().includes(q) ||
          b.phone.toLowerCase().includes(q) ||
          b.serviceName.toLowerCase().includes(q) ||
          b.notes.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [bookings, dateFilter, onlyOutstation, search]);

  const completedBookings = useMemo(() => {
    const q = search.trim().toLowerCase();
    const normQ = normalizeBookingQueryCode(search);
    return bookings
      .filter((b) => {
        if (b.status !== 'completed') return false;
        if (onlyOutstation && !parseOutstationNotes(b.notes).isOutstation) return false;
        if (dateFilter && b.bookingDate !== dateFilter) return false;
        if (q) {
          const code = formatBookingCode(b.id).toLowerCase();
          const hit =
            code.includes(normQ) ||
            b.id.toLowerCase().includes(normQ) ||
            b.fullName.toLowerCase().includes(q) ||
            b.phone.toLowerCase().includes(q) ||
            b.serviceName.toLowerCase().includes(q) ||
            b.notes.toLowerCase().includes(q);
          if (!hit) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const ta = new Date(a.completedAt || a.createdAt).getTime();
        const tb = new Date(b.completedAt || b.createdAt).getTime();
        return tb - ta;
      });
  }, [bookings, dateFilter, onlyOutstation, search]);

  const filteredAll = useMemo(() => {
    const q = search.trim().toLowerCase();
    const normQ = normalizeBookingQueryCode(search);
    return bookings.filter((b) => {
      if (statusFilter !== 'all' && b.status !== statusFilter) return false;
      if (onlyOutstation && !parseOutstationNotes(b.notes).isOutstation) return false;
      if (dateFilter && b.bookingDate !== dateFilter) return false;
      if (q) {
        const code = formatBookingCode(b.id).toLowerCase();
        const hit =
          code.includes(normQ) ||
          b.id.toLowerCase().includes(normQ) ||
          b.fullName.toLowerCase().includes(q) ||
          b.phone.toLowerCase().includes(q) ||
          b.serviceName.toLowerCase().includes(q) ||
          b.notes.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [bookings, statusFilter, dateFilter, onlyOutstation, search]);

  // Booking ID Lookup matches
  const lookupMatches = useMemo(() => {
    const norm = normalizeBookingQueryCode(lookupInput);
    if (!norm) return [];
    return bookings.filter((b) => {
      const code = formatBookingCode(b.id).toLowerCase();
      return code === norm || code.startsWith(norm) || b.id.toLowerCase().includes(norm);
    });
  }, [bookings, lookupInput]);

  const inspectedBooking = useMemo(() => {
    if (selectedBookingId) {
      const found = bookings.find((b) => b.id === selectedBookingId);
      if (found) return found;
    }
    if (lookupMatches.length === 1) {
      return lookupMatches[0];
    }
    return null;
  }, [bookings, selectedBookingId, lookupMatches]);

  const inspectedCustomerHistory = useMemo(() => {
    if (!inspectedBooking) return [];
    return bookings.filter(
      (b) =>
        b.id !== inspectedBooking.id &&
        (b.userId === inspectedBooking.userId ||
          (inspectedBooking.phone && b.phone === inspectedBooking.phone))
    );
  }, [bookings, inspectedBooking]);

  const inspectedEmail = useMemo(() => {
    if (!inspectedBooking) return '';
    return (
      inspectedBooking.customerEmail ||
      profileEmails[inspectedBooking.userId] ||
      ''
    );
  }, [inspectedBooking, profileEmails]);

  const inspectedOutstation = useMemo(
    () => (inspectedBooking ? parseOutstationNotes(inspectedBooking.notes) : null),
    [inspectedBooking]
  );

  const inspectedLifetimeStats = useMemo(() => {
    if (!inspectedBooking) return { totalVisits: 0, completedVisits: 0, totalSpend: 0 };
    const allForCustomer = [inspectedBooking, ...inspectedCustomerHistory];
    return {
      totalVisits: allForCustomer.length,
      completedVisits: allForCustomer.filter((b) => b.status === 'completed').length,
      totalSpend: allForCustomer
        .filter((b) => b.status === 'completed')
        .reduce((sum, b) => sum + b.servicePrice, 0),
    };
  }, [inspectedBooking, inspectedCustomerHistory]);

  const receptionMatches = useMemo(() => {
    const q = receptionQuery.trim().toLowerCase();
    const normQ = normalizeBookingQueryCode(receptionQuery);
    if (!q) return [];
    return bookings.filter((b) => {
      const code = formatBookingCode(b.id).toLowerCase();
      return (
        code.includes(normQ) ||
        b.id.toLowerCase().includes(normQ) ||
        b.phone.toLowerCase().includes(q) ||
        b.fullName.toLowerCase().includes(q)
      );
    });
  }, [bookings, receptionQuery]);

  const handleStatusChange = async (bookingId: string, nextStatus: BookingStatus) => {
    setUpdatingId(bookingId);
    try {
      const completedTimestamp = await updateBookingStatus(bookingId, nextStatus);
      setBookings((prev) =>
        prev.map((item) =>
          item.id === bookingId
            ? {
                ...item,
                status: nextStatus,
                completedAt: nextStatus === 'completed' ? completedTimestamp : null,
              }
            : item
        )
      );
      setVerifiedResult((prev) =>
        prev
          ? {
              ...prev,
              bookings: prev.bookings.map((item) =>
                item.id === bookingId
                  ? {
                      ...item,
                      status: nextStatus,
                      completedAt: nextStatus === 'completed' ? completedTimestamp : null,
                    }
                  : item
              ),
            }
          : null
      );
      if (nextStatus === 'completed') {
        showToast('Marked Completed ✓ and moved to Completed Visits!', 'success');
      } else {
        showToast(`Appointment status updated to ${nextStatus}.`, 'success');
      }
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : 'Failed to update appointment status.',
        'error'
      );
    } finally {
      setUpdatingId(null);
    }
  };

  const handleSendBookingMail = async (booking: BookingRecord, targetEmail: string) => {
    if (!targetEmail) {
      showToast('No email address stored on this older booking.', 'error');
      return;
    }
    setResendingEmailId(booking.id);
    try {
      const res = await sendBookingConfirmationEmail({
        accessToken: session?.access_token,
        booking,
        recipientEmail: targetEmail,
      });
      if (res.sent) {
        showToast(`Confirmation email sent to ${targetEmail}`, 'success');
      } else {
        showToast(
          res.message || res.error || 'Email service is not configured on Vercel yet.',
          'info'
        );
      }
    } finally {
      setResendingEmailId(null);
    }
  };

  const handleInspectBooking = (booking: BookingRecord) => {
    setLookupInput(formatBookingCode(booking.id));
    setSelectedBookingId(booking.id);
    setActiveTab('lookup');
    window.scrollTo({ top: 0, behavior: 'smooth' });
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

  const handleVerifyCustomerCredentials = async (e: FormEvent) => {
    e.preventDefault();
    setVerifyError('');
    setVerifiedResult(null);
    setVerifyingCustomer(true);
    try {
      const res = await verifyCustomerBookingsByCredentials(custEmail, custPassword);
      setVerifiedResult(res);
      setCustPassword('');
      if (res.bookings.length > 0) {
        showToast(`Verified ${res.customerName}: ${res.bookings.length} booking(s) found.`, 'success');
      } else {
        showToast('Customer verified, but no appointments found.', 'info');
      }
    } catch (error) {
      setVerifyError(
        error instanceof Error
          ? error.message
          : 'Could not verify customer email and password.'
      );
    } finally {
      setVerifyingCustomer(false);
    }
  };

  const handleDeleteReview = async (reviewId: string) => {
    setDeletingReviewId(reviewId);
    try {
      await deleteReview(reviewId);
      setReviews((prev) => prev.filter((item) => item.id !== reviewId));
      showToast('Review removed.', 'info');
    } catch {
      showToast('Could not remove review.', 'error');
    } finally {
      setDeletingReviewId(null);
    }
  };

  const handleLogout = async () => {
    await signOut();
    showToast('Signed out of Owner Portal.', 'info');
    navigate('/admin');
  };

  if (!authReady) {
    return (
      <div className="max-w-4xl mx-auto px-5 sm:px-8 py-24">
        <div className="h-64 rounded-xl bg-[#F9F1F2] border border-[#E5D5C5] animate-pulse" />
      </div>
    );
  }

  // Gate 1: Not signed in -> Owner Sign In
  if (!user) {
    return (
      <div className="bg-gradient-to-b from-[#F9F1F2] via-[#FAF7F2] to-[#FAF7F2] min-h-[82vh] flex items-center justify-center px-5 sm:px-8 py-14">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
          className="max-w-md w-full bg-white border border-[#E5D5C5] rounded-xl p-8 shadow-sm space-y-6"
        >
          <div className="text-center space-y-2">
            <img
              src={STUDIO.logo}
              alt="Panchi Beauty Studio crest"
              className="w-16 h-16 rounded-xl object-cover border border-[#C7A76C] bg-[#141414] mx-auto shadow-xs"
            />
            <p className="inline-flex items-center gap-1.5 text-[11px] font-medium tracking-[0.14em] uppercase text-[#A68246]">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Owner Access Only</span>
            </p>
            <h1 className="font-serif text-3xl font-semibold text-[#241C1B]">
              Owner Admin Portal
            </h1>
            <p className="text-xs text-[#5F4F4D] leading-relaxed">
              Sign in with the Studio Owner account to manage bookings, verify Booking IDs, and
              complete appointments.
            </p>
          </div>

          {!supabaseReady && (
            <div className="rounded-md border border-[#E6C5CB] bg-[#FDF4F5] px-4 py-3 text-xs text-[#6E2937] leading-relaxed">
              Supabase environment variables (<code className="font-mono">VITE_SUPABASE_URL</code>{' '}
              and <code className="font-mono">VITE_SUPABASE_ANON_KEY</code>) are not configured
              yet.
            </div>
          )}

          {loginError && (
            <div
              role="alert"
              className="rounded-md border border-[#E6C5CB] bg-[#FDF4F5] px-4 py-3 text-xs text-[#6E2937]"
            >
              {loginError}
            </div>
          )}

          <form onSubmit={handleOwnerSignIn} className="space-y-4">
            <div>
              <label
                htmlFor="portal-email"
                className="block text-xs font-medium text-[#241C1B] mb-1.5"
              >
                Owner Email ID
              </label>
              <input
                id="portal-email"
                type="email"
                required
                autoComplete="username"
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder={STUDIO.email}
                className="w-full px-3.5 py-2.5 text-sm rounded-md border border-[#E7DCD6] bg-[#FAF7F2] text-[#241C1B] focus:outline-none focus:border-[#8C3949]"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="portal-password"
                  className="block text-xs font-medium text-[#241C1B]"
                >
                  Password
                </label>
                <Link
                  to="/login?mode=forgot"
                  className="text-[11px] font-medium text-[#8C3949] hover:text-[#6E2937] underline underline-offset-2"
                >
                  Forgot Password?
                </Link>
              </div>
              <div className="relative">
                <input
                  id="portal-password"
                  type={showAdminPass ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Enter owner password"
                  className="w-full pl-3.5 pr-10 py-2.5 text-sm rounded-md border border-[#E7DCD6] bg-[#FAF7F2] text-[#241C1B] focus:outline-none focus:border-[#8C3949]"
                />
                <button
                  type="button"
                  onClick={() => setShowAdminPass((prev) => !prev)}
                  aria-label={showAdminPass ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#5F4F4D] hover:text-[#241C1B] cursor-pointer"
                >
                  {showAdminPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loginSubmitting}
              className="w-full py-2.5 px-5 text-sm font-medium text-white bg-[#8C3949] rounded-md hover:bg-[#6E2937] transition-colors disabled:opacity-60 cursor-pointer shadow-xs"
            >
              {loginSubmitting ? 'Verifying Owner...' : 'Unlock Owner Portal'}
            </button>
          </form>
        </motion.div>
      </div>
    );
  }

  // Gate 2: Signed in, but NOT the Studio Owner -> strictly block Admin Portal
  if (!isAdmin) {
    return (
      <div className="bg-gradient-to-b from-[#F9F1F2] via-[#FAF7F2] to-[#FAF7F2] min-h-[82vh] flex items-center justify-center px-5 sm:px-8 py-14">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
          className="max-w-md w-full bg-white border border-[#E5D5C5] rounded-xl p-8 shadow-sm text-center space-y-5"
        >
          <div className="w-14 h-14 rounded-full bg-[#FDF4F5] border border-[#E6C5CB] text-[#8C3949] mx-auto flex items-center justify-center">
            <ShieldAlert className="w-7 h-7" />
          </div>
          <div className="space-y-2">
            <p className="text-[11px] font-medium tracking-[0.14em] uppercase text-[#A68246]">
              Restricted Area
            </p>
            <h1 className="font-serif text-3xl font-semibold text-[#241C1B]">
              Owner Access Required
            </h1>
            <p className="text-xs text-[#5F4F4D] leading-relaxed">
              This Admin Portal can only be opened by the Studio Owner. You are currently signed in
              as <strong className="text-[#241C1B]">{user.email}</strong>.
            </p>
          </div>
          <div className="flex flex-col gap-2.5 pt-2">
            <button
              type="button"
              onClick={handleLogout}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-5 text-sm font-medium text-white bg-[#8C3949] rounded-md hover:bg-[#6E2937] transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out &amp; Sign In as Owner</span>
            </button>
            <Link
              to="/my-bookings"
              className="w-full py-2.5 px-5 text-sm font-medium text-[#241C1B] bg-white border border-[#D9C49C] rounded-md hover:bg-[#F9F1F2] transition-colors"
            >
              View My Customer Bookings
            </Link>
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="bg-[#FAF7F2] min-h-[82vh]">
      {/* Owner Header */}
      <section className="bg-gradient-to-b from-[#F9F1F2] via-[#FAF7F2] to-[#FAF7F2] border-b border-[#E5D5C5]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="flex items-center gap-3.5">
            <img
              src={STUDIO.logo}
              alt="Panchi Beauty Studio crest"
              className="w-12 h-12 rounded-xl object-cover border border-[#C7A76C] bg-[#141414] shadow-xs shrink-0 hidden sm:block"
            />
            <div>
              <p className="inline-flex items-center gap-1.5 text-xs font-medium tracking-[0.14em] uppercase text-[#A68246] mb-1">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Studio Owner Command Desk</span>
              </p>
              <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#241C1B]">
                {STUDIO.name} Admin
              </h1>
              <p className="text-xs text-[#5F4F4D] mt-1">Owner ID: {user.email}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => {
                setActiveTab('lookup');
              }}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#241C1B] bg-white border border-[#C7A76C] rounded-md hover:bg-[#F9F1F2] transition-colors cursor-pointer"
            >
              <FileSearch className="w-3.5 h-3.5 text-[#A68246]" />
              <span>Lookup Booking ID</span>
            </button>
            <button
              type="button"
              onClick={loadAll}
              disabled={loading}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#241C1B] bg-white border border-[#D9C49C] rounded-md hover:bg-[#FAF7F2] transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#8C3949] rounded-md hover:bg-[#6E2937] transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Logout</span>
            </button>
          </div>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-5 sm:px-8 py-10 pb-20 space-y-8">
        {/* Summary KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {[
            {
              label: 'Active Queue (Pending / Confirmed)',
              value: summary.activeCount,
              tone: 'text-[#8C3949]',
              onClick: () => setActiveTab('active'),
            },
            {
              label: "Today's Active Visits",
              value: summary.todayCount,
              tone: 'text-[#8C6825]',
              onClick: () => {
                setDateFilter(todayISO);
                setActiveTab('active');
              },
            },
            {
              label: 'Completed Appointments ✓',
              value: summary.completedCount,
              tone: 'text-[#15803D]',
              onClick: () => setActiveTab('completed'),
            },
            {
              label: 'Completed Revenue',
              value: formatINR(summary.completedRevenue),
              tone: 'text-[#241C1B]',
              onClick: () => setActiveTab('completed'),
            },
          ].map((kpi, idx) => (
            <motion.button
              type="button"
              key={kpi.label}
              onClick={kpi.onClick}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: idx * 0.05, ease: [0.16, 1, 0.3, 1] }}
              className="text-left bg-white border border-[#E7DCD6] hover:border-[#C7A76C] rounded-xl p-5 shadow-2xs transition-colors cursor-pointer"
            >
              <p className="text-xs text-[#5F4F4D] mb-1">{kpi.label}</p>
              <p className={`font-serif text-3xl font-semibold tabular-nums ${kpi.tone}`}>
                {kpi.value}
              </p>
            </motion.button>
          ))}
        </div>

        {/* Section Tabs */}
        <div
          role="tablist"
          aria-label="Owner Admin sections"
          className="flex flex-wrap items-center gap-2 border-b border-[#E7DCD6] pb-3"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'active'}
            onClick={() => setActiveTab('active')}
            className={`px-4 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer tabular-nums whitespace-nowrap ${
              activeTab === 'active'
                ? 'bg-[#8C3949] text-white'
                : 'bg-white border border-[#E7DCD6] text-[#5F4F4D] hover:text-[#241C1B]'
            }`}
          >
            Active Queue ({summary.activeCount})
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'completed'}
            onClick={() => setActiveTab('completed')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer tabular-nums whitespace-nowrap ${
              activeTab === 'completed'
                ? 'bg-[#15803D] text-white'
                : 'bg-[#ECFDF3] border border-[#ABEFC6] text-[#15803D] hover:bg-[#DCFCE7]'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Completed ({summary.completedCount})</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'lookup'}
            onClick={() => setActiveTab('lookup')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'lookup'
                ? 'bg-[#8C3949] text-white'
                : 'bg-white border border-[#E7DCD6] text-[#5F4F4D] hover:text-[#241C1B]'
            }`}
          >
            <FileSearch className="w-3.5 h-3.5" />
            <span>Booking ID Lookup</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'reception'}
            onClick={() => setActiveTab('reception')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'reception'
                ? 'bg-[#8C3949] text-white'
                : 'bg-white border border-[#E7DCD6] text-[#5F4F4D] hover:text-[#241C1B]'
            }`}
          >
            <UserCheck className="w-3.5 h-3.5" />
            <span>Reception Check-In</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'all'}
            onClick={() => setActiveTab('all')}
            className={`px-4 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer tabular-nums whitespace-nowrap ${
              activeTab === 'all'
                ? 'bg-[#8C3949] text-white'
                : 'bg-white border border-[#E7DCD6] text-[#5F4F4D] hover:text-[#241C1B]'
            }`}
          >
            All Records ({bookings.length})
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'reviews'}
            onClick={() => setActiveTab('reviews')}
            className={`px-4 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer tabular-nums whitespace-nowrap ${
              activeTab === 'reviews'
                ? 'bg-[#8C3949] text-white'
                : 'bg-white border border-[#E7DCD6] text-[#5F4F4D] hover:text-[#241C1B]'
            }`}
          >
            Reviews ({reviews.length})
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

        <AnimatePresence mode="wait">
          {/* TAB 1: ADVANCED BOOKING ID LOOKUP */}
          {activeTab === 'lookup' && (
            <motion.div
              key="lookup-tab"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="space-y-6"
            >
              {/* Search Box */}
              <div className="bg-white border border-[#E5D5C5] rounded-xl p-6 space-y-4 shadow-2xs">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-medium tracking-[0.14em] uppercase text-[#A68246]">
                      Advanced Owner Inspector
                    </p>
                    <h2 className="font-serif text-2xl font-semibold text-[#241C1B]">
                      View Complete Details by Booking ID
                    </h2>
                  </div>
                  {inspectedBooking && (
                    <button
                      type="button"
                      onClick={() => {
                        setLookupInput('');
                        setSelectedBookingId(null);
                      }}
                      className="self-start sm:self-auto px-3 py-1.5 text-xs font-medium text-[#5F4F4D] bg-[#FAF7F2] border border-[#E7DCD6] rounded-md hover:text-[#241C1B] cursor-pointer"
                    >
                      Clear Inspector
                    </button>
                  )}
                </div>

                <div className="relative">
                  <FileSearch className="w-4 h-4 text-[#A68246] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={lookupInput}
                    onChange={(e) => {
                      setLookupInput(e.target.value);
                      setSelectedBookingId(null);
                    }}
                    placeholder="Enter 8-character Booking ID (e.g. 4F9A21C0 or PB-4F9A21C0) or full UUID..."
                    aria-label="Lookup booking by ID"
                    className="w-full pl-10 pr-9 py-3 text-sm font-mono border border-[#E5D5C5] rounded-lg bg-[#FAF7F2] text-[#241C1B] focus:outline-none focus:border-[#8C3949]"
                  />
                  {lookupInput && (
                    <button
                      type="button"
                      onClick={() => {
                        setLookupInput('');
                        setSelectedBookingId(null);
                      }}
                      aria-label="Clear ID search"
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#5F4F4D] hover:text-[#241C1B] cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {lookupInput.trim() && lookupMatches.length > 1 && !selectedBookingId && (
                  <div className="space-y-2 pt-2">
                    <p className="text-xs font-medium text-[#5F4F4D]">
                      {lookupMatches.length} matching bookings — select one to inspect:
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {lookupMatches.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setSelectedBookingId(m.id)}
                          className="text-left p-3.5 rounded-lg border border-[#E7DCD6] bg-[#FAF7F2] hover:border-[#8C3949] transition-colors cursor-pointer space-y-1"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-xs font-bold text-[#8C3949]">
                              {formatBookingCode(m.id)}
                            </span>
                            <StatusLabel status={m.status} />
                          </div>
                          <p className="font-medium text-sm text-[#241C1B] truncate">
                            {m.fullName}
                          </p>
                          <p className="text-xs text-[#5F4F4D] truncate">{m.serviceName}</p>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {!lookupInput.trim() && !inspectedBooking && bookings.length > 0 && (
                  <div className="pt-2">
                    <p className="text-xs text-[#5F4F4D] mb-2.5">
                      Recent Booking IDs (click any to view complete details):
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {bookings.slice(0, 10).map((b) => (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => handleInspectBooking(b)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-mono border cursor-pointer transition-colors ${
                            b.status === 'completed'
                              ? 'bg-[#ECFDF3] border-[#ABEFC6] text-[#15803D] hover:bg-[#DCFCE7]'
                              : 'bg-[#FAF7F2] border-[#E7DCD6] text-[#241C1B] hover:border-[#C7A76C]'
                          }`}
                        >
                          {b.status === 'completed' && (
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#16A34A]" />
                          )}
                          <span className="font-semibold">{formatBookingCode(b.id)}</span>
                          <span className="font-sans text-[#5F4F4D]">· {b.fullName}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Dossier Result */}
              {lookupInput.trim() && lookupMatches.length === 0 && !inspectedBooking ? (
                <div className="bg-white border border-[#E7DCD6] rounded-xl p-12 text-center space-y-2">
                  <p className="font-serif text-2xl font-semibold text-[#8C3949]">
                    No Booking Found for &ldquo;{lookupInput}&rdquo;
                  </p>
                  <p className="text-xs text-[#5F4F4D]">
                    Check the 8-character Booking ID (e.g. 4F9A21C0) or search in All Records.
                  </p>
                </div>
              ) : inspectedBooking ? (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  {/* Main Dossier Card */}
                  <div className="lg:col-span-7 bg-white border border-[#E5D5C5] rounded-xl p-6 sm:p-7 space-y-6 shadow-xs">
                    <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#EFE6E3] pb-5">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span className="font-mono text-lg font-bold text-[#8C3949] tracking-wider">
                            ID: {formatBookingCode(inspectedBooking.id)}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              handleCopyText(
                                'dossier-code',
                                formatBookingCode(inspectedBooking.id),
                                'Booking ID'
                              )
                            }
                            className="p-1 rounded border border-[#E7DCD6] text-[#5F4F4D] hover:text-[#241C1B] cursor-pointer"
                            title="Copy short Booking ID"
                          >
                            {copiedKey === 'dossier-code' ? (
                              <Check className="w-3.5 h-3.5 text-[#16A34A]" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <StatusLabel status={inspectedBooking.status} />
                        </div>
                        <p className="text-[11px] font-mono text-[#8C7A77] break-all">
                          Database UUID: {inspectedBooking.id}
                        </p>
                      </div>

                      <div className="text-left sm:text-right">
                        <p className="text-[11px] uppercase tracking-wider text-[#A68246]">
                          Estimated Price
                        </p>
                        <p className="font-serif text-2xl font-semibold text-[#241C1B] tabular-nums">
                          {formatINR(inspectedBooking.servicePrice)}{' '}
                          <span className="font-sans text-xs font-normal text-[#5F4F4D]">
                            onwards
                          </span>
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 text-sm">
                      <div className="space-y-1">
                        <p className="text-xs uppercase tracking-wider text-[#8C7A77]">
                          Customer Name
                        </p>
                        <p className="font-serif text-xl font-semibold text-[#241C1B]">
                          {inspectedBooking.fullName}
                        </p>
                      </div>

                      <div className="space-y-1">
                        <p className="text-xs uppercase tracking-wider text-[#8C7A77]">
                          Phone Number
                        </p>
                        <div className="flex items-center gap-2">
                          <a
                            href={`tel:+91${inspectedBooking.phone}`}
                            className="inline-flex items-center gap-1.5 font-medium text-[#8C3949] hover:underline tabular-nums"
                          >
                            <Phone className="w-3.5 h-3.5" />
                            <span>{inspectedBooking.phone}</span>
                          </a>
                          <button
                            type="button"
                            onClick={() =>
                              handleCopyText('dossier-phone', inspectedBooking.phone, 'Phone')
                            }
                            className="p-1 rounded border border-[#E7DCD6] text-[#5F4F4D] hover:text-[#241C1B] cursor-pointer"
                            title="Copy phone number"
                          >
                            {copiedKey === 'dossier-phone' ? (
                              <Check className="w-3 h-3 text-[#16A34A]" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                          </button>
                        </div>
                      </div>

                      <div className="space-y-1">
                        <p className="text-xs uppercase tracking-wider text-[#8C7A77]">
                          Customer Email ID
                        </p>
                        <p className="text-sm text-[#241C1B] break-all flex items-center gap-1.5">
                          <Mail className="w-3.5 h-3.5 text-[#B08D57] shrink-0" />
                          <span>{inspectedEmail || 'Not recorded (pre-update booking)'}</span>
                        </p>
                      </div>

                      <div className="space-y-1">
                        <p className="text-xs uppercase tracking-wider text-[#8C7A77]">
                          Booked Service
                        </p>
                        <p className="font-medium text-[#241C1B]">
                          {inspectedBooking.serviceName}
                        </p>
                      </div>

                      <div className="space-y-1">
                        <p className="text-xs uppercase tracking-wider text-[#8C7A77]">
                          Appointment Schedule
                        </p>
                        <p className="text-sm font-medium text-[#241C1B] tabular-nums flex items-center gap-2">
                          <Calendar className="w-3.5 h-3.5 text-[#B08D57]" />
                          <span>{inspectedBooking.bookingDate}</span>
                          <span>·</span>
                          <Clock className="w-3.5 h-3.5 text-[#B08D57]" />
                          <span>{inspectedBooking.timeSlot}</span>
                        </p>
                      </div>

                      <div className="space-y-1">
                        <p className="text-xs uppercase tracking-wider text-[#8C7A77]">
                          Timestamps
                        </p>
                        <p className="text-xs text-[#5F4F4D] tabular-nums">
                          Created:{' '}
                          {new Date(inspectedBooking.createdAt).toLocaleString('en-IN', {
                            dateStyle: 'medium',
                            timeStyle: 'short',
                          })}
                        </p>
                        {inspectedBooking.status === 'completed' && (
                          <p className="text-xs font-medium text-[#15803D] tabular-nums">
                            Completed:{' '}
                            {new Date(
                              inspectedBooking.completedAt || inspectedBooking.createdAt
                            ).toLocaleString('en-IN', {
                              dateStyle: 'medium',
                              timeStyle: 'short',
                            })}
                          </p>
                        )}
                      </div>
                    </div>

                    {inspectedOutstation?.isOutstation ? (
                      <div className="bg-[#F9F1F2] border border-[#D9C49C] rounded-lg p-4 space-y-2.5">
                        <p className="inline-flex items-center gap-1.5 text-xs uppercase tracking-wider font-semibold text-[#A68246]">
                          <MapPin className="w-3.5 h-3.5 text-[#8C3949]" />
                          <span>Outstation Marriage Dispatch Details</span>
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-[#241C1B]">
                          <p>
                            <span className="text-[#5F4F4D]">City:</span>{' '}
                            <strong>{inspectedOutstation.city}</strong>
                            {inspectedOutstation.approxKm
                              ? ` (~${inspectedOutstation.approxKm})`
                              : ''}
                          </p>
                          <p>
                            <span className="text-[#5F4F4D]">Distance Zone:</span>{' '}
                            {inspectedOutstation.distanceLabel}
                          </p>
                          <p>
                            <span className="text-[#5F4F4D]">Ceremonies:</span>{' '}
                            {inspectedOutstation.ceremonies.join(', ')}
                          </p>
                          <p>
                            <span className="text-[#5F4F4D]">Looks:</span>{' '}
                            <strong>{inspectedOutstation.looksCount}</strong>
                          </p>
                          <p className="sm:col-span-2">
                            <span className="text-[#5F4F4D]">Venue:</span>{' '}
                            {inspectedOutstation.venueAddress}
                          </p>
                          <p className="sm:col-span-2">
                            <span className="text-[#5F4F4D]">Travel &amp; Stay:</span>{' '}
                            {inspectedOutstation.travelArrangement}
                            {inspectedOutstation.travelAllowanceText
                              ? ` (${inspectedOutstation.travelAllowanceText})`
                              : ''}
                          </p>
                        </div>
                        {inspectedOutstation.customerNote && (
                          <p className="text-xs text-[#4A3E3C] pt-1.5 border-t border-[#E5D5C5]">
                            <strong>Client Note:</strong> {inspectedOutstation.customerNote}
                          </p>
                        )}
                      </div>
                    ) : (
                      inspectedBooking.notes && (
                        <div className="bg-[#FAF7F2] border border-[#E7DCD6] rounded-lg p-4 space-y-1">
                          <p className="text-xs uppercase tracking-wider text-[#8C7A77]">
                            Customer Notes
                          </p>
                          <p className="text-sm text-[#241C1B] whitespace-pre-wrap">
                            {inspectedBooking.notes}
                          </p>
                        </div>
                      )
                    )}

                    {/* Owner Action Controls */}
                    <div className="pt-4 border-t border-[#EFE6E3] flex flex-wrap items-center gap-2.5">
                      {inspectedBooking.status === 'pending' && (
                        <button
                          type="button"
                          disabled={updatingId === inspectedBooking.id}
                          onClick={() => handleStatusChange(inspectedBooking.id, 'confirmed')}
                          className="px-4 py-2 text-xs font-medium text-white bg-[#2C5570] rounded-md hover:opacity-90 cursor-pointer disabled:opacity-60"
                        >
                          Confirm Appointment
                        </button>
                      )}
                      {inspectedBooking.status !== 'completed' && (
                        <button
                          type="button"
                          disabled={updatingId === inspectedBooking.id}
                          onClick={() => handleStatusChange(inspectedBooking.id, 'completed')}
                          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#15803D] rounded-md hover:bg-[#166534] cursor-pointer disabled:opacity-60"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Mark Completed ✓</span>
                        </button>
                      )}
                      {inspectedBooking.status !== 'cancelled' &&
                        inspectedBooking.status !== 'completed' && (
                          <button
                            type="button"
                            disabled={updatingId === inspectedBooking.id}
                            onClick={() => handleStatusChange(inspectedBooking.id, 'cancelled')}
                            className="px-4 py-2 text-xs font-medium text-[#8C3949] border border-[#E6C5CB] bg-white rounded-md hover:bg-[#FDF4F5] cursor-pointer disabled:opacity-60"
                          >
                            Cancel
                          </button>
                        )}
                      {inspectedEmail && (
                        <button
                          type="button"
                          disabled={resendingEmailId === inspectedBooking.id}
                          onClick={() => handleSendBookingMail(inspectedBooking, inspectedEmail)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-[#241C1B] border border-[#D9C49C] bg-white rounded-md hover:bg-[#F9F1F2] cursor-pointer disabled:opacity-60"
                        >
                          <Send className="w-3.5 h-3.5 text-[#A68246]" />
                          <span>
                            {resendingEmailId === inspectedBooking.id
                              ? 'Sending...'
                              : 'Send Confirmation Mail'}
                          </span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Customer Repeat History Sidebar */}
                  <div className="lg:col-span-5 bg-white border border-[#E7DCD6] rounded-xl p-6 space-y-4 shadow-2xs">
                    <div className="flex items-center justify-between border-b border-[#EFE6E3] pb-3">
                      <div className="flex items-center gap-2">
                        <History className="w-4 h-4 text-[#A68246]" />
                        <h3 className="font-serif text-xl font-semibold text-[#241C1B]">
                          Customer Visit History
                        </h3>
                      </div>
                      <span className="text-xs font-medium text-[#5F4F4D] tabular-nums">
                        {inspectedLifetimeStats.totalVisits} total
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-3 text-center">
                      <div className="bg-[#FAF7F2] border border-[#E7DCD6] rounded-lg p-3">
                        <p className="text-[11px] text-[#5F4F4D]">Bookings</p>
                        <p className="font-serif text-xl font-semibold text-[#241C1B] tabular-nums">
                          {inspectedLifetimeStats.totalVisits}
                        </p>
                      </div>
                      <div className="bg-[#ECFDF3] border border-[#ABEFC6] rounded-lg p-3">
                        <p className="text-[11px] text-[#15803D]">Completed ✓</p>
                        <p className="font-serif text-xl font-semibold text-[#15803D] tabular-nums">
                          {inspectedLifetimeStats.completedVisits}
                        </p>
                      </div>
                      <div className="bg-[#FAF7F2] border border-[#E7DCD6] rounded-lg p-3">
                        <p className="text-[11px] text-[#5F4F4D]">Spent</p>
                        <p className="font-serif text-lg font-semibold text-[#241C1B] tabular-nums">
                          {formatINR(inspectedLifetimeStats.totalSpend)}
                        </p>
                      </div>
                    </div>

                    {inspectedCustomerHistory.length === 0 ? (
                      <p className="text-xs text-[#5F4F4D] py-4 text-center">
                        This is the customer&apos;s first recorded booking in the system.
                      </p>
                    ) : (
                      <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1">
                        {inspectedCustomerHistory.map((hist) => (
                          <button
                            key={hist.id}
                            type="button"
                            onClick={() => handleInspectBooking(hist)}
                            className="w-full text-left p-3 rounded-lg border border-[#E7DCD6] bg-[#FAF7F2] hover:border-[#C7A76C] transition-colors cursor-pointer space-y-1"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono text-xs font-semibold text-[#8C3949]">
                                {formatBookingCode(hist.id)}
                              </span>
                              <StatusLabel status={hist.status} />
                            </div>
                            <p className="text-xs font-medium text-[#241C1B]">{hist.serviceName}</p>
                            <p className="text-[11px] text-[#5F4F4D] tabular-nums">
                              {hist.bookingDate} · {hist.timeSlot} · {formatINR(hist.servicePrice)}
                            </p>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ) : null}
            </motion.div>
          )}

          {/* TAB 2: ACTIVE QUEUE OR TAB 3: COMPLETED */}
          {(activeTab === 'active' || activeTab === 'completed') && (
            <motion.div
              key={`${activeTab}-tab`}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="space-y-5"
            >
              {/* Search & Date Filter */}
              <div className="bg-white border border-[#E7DCD6] rounded-xl p-4 flex flex-col md:flex-row md:items-center gap-3">
                <div className="relative flex-1 min-w-[220px]">
                  <Search className="w-4 h-4 text-[#8C7A77] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Filter by Booking ID, customer name, phone, or service..."
                    aria-label="Filter appointments"
                    className="w-full pl-9 pr-8 py-2 text-sm border border-[#E7DCD6] rounded-md bg-[#FAF7F2] text-[#241C1B] focus:outline-none focus:border-[#8C3949]"
                  />
                  {search && (
                    <button
                      type="button"
                      onClick={() => setSearch('')}
                      aria-label="Clear search"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#5F4F4D] hover:text-[#241C1B]"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setOnlyOutstation((prev) => !prev)}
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
                    onClick={() =>
                      setDateFilter((prev) => (prev === todayISO ? '' : todayISO))
                    }
                    className={`px-3 py-2 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                      dateFilter === todayISO
                        ? 'bg-[#8C3949] text-white border-[#8C3949]'
                        : 'bg-[#FAF7F2] text-[#241C1B] border-[#E7DCD6] hover:bg-[#F9F1F2]'
                    }`}
                  >
                    Today Only
                  </button>
                  <input
                    type="date"
                    value={dateFilter}
                    onChange={(e) => setDateFilter(e.target.value)}
                    aria-label="Filter by date"
                    className="px-3 py-2 text-xs font-medium border border-[#E7DCD6] rounded-md bg-[#FAF7F2] text-[#241C1B] tabular-nums focus:outline-none focus:border-[#8C3949]"
                  />
                  {(dateFilter || search || onlyOutstation) && (
                    <button
                      type="button"
                      onClick={() => {
                        setDateFilter('');
                        setSearch('');
                        setOnlyOutstation(false);
                      }}
                      className="text-xs font-medium text-[#8C3949] underline underline-offset-2 cursor-pointer"
                    >
                      Reset
                    </button>
                  )}
                </div>
              </div>

              {loading ? (
                <div className="space-y-3 animate-pulse">
                  {[1, 2, 3].map((row) => (
                    <div key={row} className="h-24 bg-white border border-[#E7DCD6] rounded-xl" />
                  ))}
                </div>
              ) : (activeTab === 'active' ? activeBookings : completedBookings).length === 0 ? (
                <div className="bg-white border border-[#E7DCD6] rounded-xl py-16 px-6 text-center space-y-2">
                  {activeTab === 'completed' ? (
                    <>
                      <CheckCircle2 className="w-8 h-8 text-[#16A34A] mx-auto" />
                      <h2 className="font-serif text-xl font-semibold text-[#241C1B]">
                        No completed appointments yet
                      </h2>
                      <p className="text-xs text-[#5F4F4D]">
                        When you click &ldquo;Complete ✓&rdquo; on an active appointment, it moves
                        here automatically with a green checkmark.
                      </p>
                    </>
                  ) : (
                    <>
                      <h2 className="font-serif text-xl font-semibold text-[#241C1B]">
                        No active appointments right now
                      </h2>
                      <p className="text-xs text-[#5F4F4D]">
                        Pending and confirmed appointments appear here. Completed visits are saved in
                        the Completed ✓ tab.
                      </p>
                    </>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  {(activeTab === 'active' ? activeBookings : completedBookings).map((b) => {
                    const isCompleted = b.status === 'completed';
                    const outstation = parseOutstationNotes(b.notes);
                    return (
                      <div
                        key={b.id}
                        className={`bg-white border rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 transition-colors shadow-2xs ${
                          isCompleted
                            ? 'border-[#ABEFC6] hover:border-[#16A34A]'
                            : 'border-[#E7DCD6] hover:border-[#C7A76C]'
                        }`}
                      >
                        <div className="space-y-1.5 flex-1">
                          <div className="flex flex-wrap items-center gap-2.5 text-xs">
                            <button
                              type="button"
                              onClick={() => handleInspectBooking(b)}
                              className="font-mono font-bold text-[#8C3949] hover:underline cursor-pointer"
                              title="Open full Booking ID details"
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
                            {isCompleted && (
                              <span className="text-[11px] text-[#15803D] tabular-nums">
                                Done{' '}
                                {new Date(b.completedAt || b.createdAt).toLocaleDateString('en-IN', {
                                  day: '2-digit',
                                  month: 'short',
                                  year: 'numeric',
                                })}
                              </span>
                            )}
                          </div>

                          <div className="flex flex-wrap items-baseline gap-x-2">
                            <h3 className="font-serif text-lg font-semibold text-[#241C1B]">
                              {b.fullName}
                            </h3>
                            <span className="text-xs text-[#5F4F4D]">— {b.serviceName}</span>
                          </div>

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
                            <span className="font-semibold text-[#241C1B]">
                              {formatINR(b.servicePrice)}
                            </span>
                          </div>

                          {outstation.isOutstation ? (
                            <p className="text-xs text-[#5F4F4D]">
                              Venue: {outstation.venueAddress} · {outstation.looksCount} look
                              {outstation.looksCount > 1 ? 's' : ''} ({outstation.ceremonies.join(', ')})
                            </p>
                          ) : (
                            b.notes && <p className="text-xs text-[#5F4F4D] italic">Note: {b.notes}</p>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0 pt-3 lg:pt-0 border-t lg:border-t-0 border-[#EFE6E3]">
                          <button
                            type="button"
                            onClick={() => handleInspectBooking(b)}
                            className="px-3 py-1.5 text-xs font-medium text-[#241C1B] bg-[#FAF7F2] border border-[#E7DCD6] rounded hover:border-[#C7A76C] cursor-pointer"
                          >
                            View ID Details
                          </button>
                          {b.status === 'pending' && (
                            <button
                              type="button"
                              disabled={updatingId === b.id}
                              onClick={() => handleStatusChange(b.id, 'confirmed')}
                              className="px-3 py-1.5 text-xs font-medium text-white bg-[#2C5570] rounded hover:opacity-90 cursor-pointer disabled:opacity-60"
                            >
                              Confirm
                            </button>
                          )}
                          {!isCompleted ? (
                            <button
                              type="button"
                              disabled={updatingId === b.id}
                              onClick={() => handleStatusChange(b.id, 'completed')}
                              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-[#15803D] rounded hover:bg-[#166534] cursor-pointer disabled:opacity-60"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Complete ✓</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={updatingId === b.id}
                              onClick={() => handleStatusChange(b.id, 'confirmed')}
                              className="px-3 py-1.5 text-xs font-medium text-[#5F4F4D] border border-[#E7DCD6] rounded hover:bg-[#FAF7F2] cursor-pointer disabled:opacity-60"
                            >
                              Reopen
                            </button>
                          )}
                          {!isCompleted && (
                            <button
                              type="button"
                              disabled={updatingId === b.id}
                              onClick={() => handleStatusChange(b.id, 'cancelled')}
                              className="px-3 py-1.5 text-xs font-medium text-[#8C3949] border border-[#E6C5CB] rounded hover:bg-[#FDF4F5] cursor-pointer disabled:opacity-60"
                            >
                              Cancel
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </motion.div>
          )}

          {/* TAB 4: RECEPTION WALK-IN CHECK-IN */}
          {activeTab === 'reception' && (
            <motion.div
              key="reception-tab"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
            >
              <div className="lg:col-span-5 bg-white border border-[#E7DCD6] rounded-xl p-6 space-y-5">
                <div>
                  <p className="text-[11px] font-medium tracking-[0.14em] uppercase text-[#A68246] mb-1">
                    Shop Walk-In Verification
                  </p>
                  <h2 className="font-serif text-2xl font-semibold text-[#241C1B]">
                    Verify Customer Appointment
                  </h2>
                  <p className="text-xs text-[#5F4F4D] mt-1 leading-relaxed">
                    Verify a walk-in guest by Booking ID / Phone / Name or by their customer login
                    Email &amp; Password.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-1 p-1 bg-[#F9F1F2] rounded-lg border border-[#EFE6E3]">
                  <button
                    type="button"
                    onClick={() => setReceptionMode('code_or_phone')}
                    className={`py-2 px-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                      receptionMode === 'code_or_phone'
                        ? 'bg-white text-[#241C1B] shadow-xs'
                        : 'text-[#5F4F4D] hover:text-[#241C1B]'
                    }`}
                  >
                    Booking ID / Phone
                  </button>
                  <button
                    type="button"
                    onClick={() => setReceptionMode('credentials')}
                    className={`py-2 px-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                      receptionMode === 'credentials'
                        ? 'bg-white text-[#241C1B] shadow-xs'
                        : 'text-[#5F4F4D] hover:text-[#241C1B]'
                    }`}
                  >
                    Customer ID &amp; Pass
                  </button>
                </div>

                {receptionMode === 'code_or_phone' ? (
                  <div className="space-y-3">
                    <label
                      htmlFor="reception-query"
                      className="block text-xs font-medium text-[#241C1B]"
                    >
                      Enter Booking ID, Phone Number, or Name
                    </label>
                    <div className="relative">
                      <Search className="w-4 h-4 text-[#8C7A77] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="reception-query"
                        type="text"
                        value={receptionQuery}
                        onChange={(e) => setReceptionQuery(e.target.value)}
                        placeholder="e.g. 4F9A21C0 or 9876543210"
                        className="w-full pl-9 pr-8 py-2.5 text-sm border border-[#E7DCD6] rounded-md bg-[#FAF7F2] text-[#241C1B] focus:outline-none focus:border-[#8C3949]"
                      />
                      {receptionQuery && (
                        <button
                          type="button"
                          onClick={() => setReceptionQuery('')}
                          aria-label="Clear lookup"
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#5F4F4D] hover:text-[#241C1B] cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleVerifyCustomerCredentials} className="space-y-3.5">
                    {verifyError && (
                      <div
                        role="alert"
                        className="rounded-md border border-[#E6C5CB] bg-[#FDF4F5] px-3.5 py-2.5 text-xs text-[#6E2937]"
                      >
                        {verifyError}
                      </div>
                    )}
                    <div>
                      <label
                        htmlFor="cust-check-email"
                        className="block text-xs font-medium text-[#241C1B] mb-1"
                      >
                        Customer Email / User ID
                      </label>
                      <input
                        id="cust-check-email"
                        type="email"
                        required
                        value={custEmail}
                        onChange={(e) => setCustEmail(e.target.value)}
                        placeholder="customer@example.com"
                        className="w-full px-3.5 py-2.5 text-sm rounded-md border border-[#E7DCD6] bg-[#FAF7F2] text-[#241C1B] focus:outline-none focus:border-[#8C3949]"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="cust-check-pass"
                        className="block text-xs font-medium text-[#241C1B] mb-1"
                      >
                        Customer Password
                      </label>
                      <div className="relative">
                        <input
                          id="cust-check-pass"
                          type={showCustPass ? 'text' : 'password'}
                          required
                          value={custPassword}
                          onChange={(e) => setCustPassword(e.target.value)}
                          placeholder="Enter customer password"
                          className="w-full pl-3.5 pr-10 py-2.5 text-sm rounded-md border border-[#E7DCD6] bg-[#FAF7F2] text-[#241C1B] focus:outline-none focus:border-[#8C3949]"
                        />
                        <button
                          type="button"
                          onClick={() => setShowCustPass((prev) => !prev)}
                          aria-label={showCustPass ? 'Hide password' : 'Show password'}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#5F4F4D] hover:text-[#241C1B] cursor-pointer"
                        >
                          {showCustPass ? (
                            <EyeOff className="w-4 h-4" />
                          ) : (
                            <Eye className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="submit"
                        disabled={verifyingCustomer}
                        className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-medium text-white bg-[#8C3949] rounded-md hover:bg-[#6E2937] transition-colors disabled:opacity-60 cursor-pointer"
                      >
                        <KeyRound className="w-3.5 h-3.5" />
                        <span>{verifyingCustomer ? 'Checking...' : 'Check Appointment'}</span>
                      </button>
                      {verifiedResult && (
                        <button
                          type="button"
                          onClick={() => {
                            setVerifiedResult(null);
                            setCustEmail('');
                            setCustPassword('');
                            setVerifyError('');
                          }}
                          className="px-3 py-2.5 text-xs font-medium text-[#5F4F4D] bg-white border border-[#E7DCD6] rounded-md hover:bg-[#F9F1F2] cursor-pointer"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  </form>
                )}
              </div>

              <div className="lg:col-span-7 bg-white border border-[#E7DCD6] rounded-xl p-6 min-h-[300px]">
                {receptionMode === 'code_or_phone' ? (
                  !receptionQuery.trim() ? (
                    <div className="h-full min-h-[240px] flex flex-col items-center justify-center text-center px-4">
                      <UserCheck className="w-8 h-8 text-[#A68246] mb-3" />
                      <h3 className="font-serif text-xl font-semibold text-[#241C1B] mb-1">
                        Ready for Walk-In Verification
                      </h3>
                      <p className="text-xs text-[#5F4F4D] max-w-sm leading-relaxed">
                        Type the customer&apos;s Booking ID, phone number, or full name on the left
                        to verify and check them in.
                      </p>
                    </div>
                  ) : receptionMatches.length === 0 ? (
                    <div className="h-full min-h-[240px] flex flex-col items-center justify-center text-center px-4">
                      <h3 className="font-serif text-xl font-semibold text-[#6E2937] mb-1">
                        No Appointment Found
                      </h3>
                      <p className="text-xs text-[#5F4F4D] max-w-sm">
                        No booking matched &ldquo;{receptionQuery}&rdquo;.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {receptionMatches.map((b) => (
                        <div
                          key={b.id}
                          className="border border-[#E7DCD6] bg-[#FAF7F2] rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                        >
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                              <button
                                type="button"
                                onClick={() => handleInspectBooking(b)}
                                className="font-mono font-bold text-[#8C3949] hover:underline cursor-pointer"
                              >
                                ID: {formatBookingCode(b.id)}
                              </button>
                              <StatusLabel status={b.status} />
                            </div>
                            <p className="font-serif text-lg font-semibold text-[#241C1B]">
                              {b.fullName} — {b.serviceName}
                            </p>
                            <p className="text-xs text-[#5F4F4D] tabular-nums">
                              {b.bookingDate} · {b.timeSlot} · {b.phone} ·{' '}
                              {formatINR(b.servicePrice)}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            {b.status === 'pending' && (
                              <button
                                type="button"
                                disabled={updatingId === b.id}
                                onClick={() => handleStatusChange(b.id, 'confirmed')}
                                className="px-3 py-1.5 text-xs font-medium text-white bg-[#2C5570] rounded hover:opacity-90 cursor-pointer"
                              >
                                Confirm
                              </button>
                            )}
                            {b.status !== 'completed' && (
                              <button
                                type="button"
                                disabled={updatingId === b.id}
                                onClick={() => handleStatusChange(b.id, 'completed')}
                                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-[#15803D] rounded hover:bg-[#166534] cursor-pointer"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>Complete ✓</span>
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )
                ) : !verifiedResult ? (
                  <div className="h-full min-h-[240px] flex flex-col items-center justify-center text-center px-4">
                    <KeyRound className="w-8 h-8 text-[#A68246] mb-3" />
                    <h3 className="font-serif text-xl font-semibold text-[#241C1B] mb-1">
                      Customer ID &amp; Password Lookup
                    </h3>
                    <p className="text-xs text-[#5F4F4D] max-w-sm leading-relaxed">
                      Enter the customer&apos;s login Email &amp; Password to verify their scheduled
                      appointments.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFE6E3] pb-3">
                      <div>
                        <p className="text-xs font-semibold text-[#15803D] inline-flex items-center gap-1.5">
                          <CheckCircle2 className="w-4 h-4" />
                          Verified Account: {verifiedResult.customerName}
                        </p>
                        <p className="text-xs text-[#5F4F4D]">{verifiedResult.customerEmail}</p>
                      </div>
                      <span className="text-xs font-medium text-[#241C1B] tabular-nums">
                        {verifiedResult.bookings.length} booking(s)
                      </span>
                    </div>

                    {verifiedResult.bookings.length === 0 ? (
                      <div className="py-10 text-center">
                        <p className="font-serif text-lg font-semibold text-[#6E2937] mb-1">
                          No Appointments Booked
                        </p>
                        <p className="text-xs text-[#5F4F4D]">
                          This customer account is valid, but has not submitted any booking yet.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {verifiedResult.bookings.map((b) => (
                          <div
                            key={b.id}
                            className="border border-[#E7DCD6] bg-[#FAF7F2] rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                          >
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-2 text-xs">
                                <button
                                  type="button"
                                  onClick={() => handleInspectBooking(b)}
                                  className="font-mono font-bold text-[#8C3949] hover:underline cursor-pointer"
                                >
                                  ID: {formatBookingCode(b.id)}
                                </button>
                                <StatusLabel status={b.status} />
                              </div>
                              <p className="font-serif text-lg font-semibold text-[#241C1B]">
                                {b.serviceName}
                              </p>
                              <p className="text-xs text-[#5F4F4D] tabular-nums">
                                {b.bookingDate} · {b.timeSlot} · {b.phone} ·{' '}
                                {formatINR(b.servicePrice)}
                              </p>
                            </div>
                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                              {b.status === 'pending' && (
                                <button
                                  type="button"
                                  disabled={updatingId === b.id}
                                  onClick={() => handleStatusChange(b.id, 'confirmed')}
                                  className="px-3 py-1.5 text-xs font-medium text-white bg-[#2C5570] rounded hover:opacity-90 cursor-pointer"
                                >
                                  Confirm
                                </button>
                              )}
                              {b.status !== 'completed' && (
                                <button
                                  type="button"
                                  disabled={updatingId === b.id}
                                  onClick={() => handleStatusChange(b.id, 'completed')}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-[#15803D] rounded hover:bg-[#166534] cursor-pointer"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  <span>Complete ✓</span>
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {/* TAB 5: ALL RECORDS TABLE */}
          {activeTab === 'all' && (
            <motion.div
              key="all-tab"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="space-y-6"
            >
              <div className="bg-white border border-[#E7DCD6] rounded-xl p-5 flex flex-col lg:flex-row lg:items-center gap-4">
                <div className="relative flex-1 min-w-[220px]">
                  <Search className="w-4 h-4 text-[#8C7A77] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search Booking ID, customer name, phone, or service..."
                    aria-label="Search bookings"
                    className="w-full pl-9 pr-8 py-2 text-sm border border-[#E7DCD6] rounded-md bg-[#FAF7F2] text-[#241C1B] focus:outline-none focus:border-[#8C3949]"
                  />
                  {search && (
                    <button
                      type="button"
                      onClick={() => setSearch('')}
                      aria-label="Clear search"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#5F4F4D] hover:text-[#241C1B]"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setOnlyOutstation((prev) => !prev)}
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
                    onClick={() =>
                      setDateFilter((prev) => (prev === todayISO ? '' : todayISO))
                    }
                    className={`px-3 py-2 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                      dateFilter === todayISO
                        ? 'bg-[#8C3949] text-white border-[#8C3949]'
                        : 'bg-[#FAF7F2] text-[#241C1B] border-[#E7DCD6] hover:bg-[#F9F1F2]'
                    }`}
                  >
                    Today Only
                  </button>

                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value as BookingStatus | 'all')}
                    aria-label="Filter by status"
                    className="px-3 py-2 text-xs font-medium border border-[#E7DCD6] rounded-md bg-[#FAF7F2] text-[#241C1B] focus:outline-none focus:border-[#8C3949]"
                  >
                    <option value="all">All Statuses</option>
                    {STATUS_OPTIONS.map((status) => (
                      <option key={status} value={status}>
                        {status.charAt(0).toUpperCase() + status.slice(1)}
                      </option>
                    ))}
                  </select>

                  <input
                    type="date"
                    value={dateFilter}
                    onChange={(e) => setDateFilter(e.target.value)}
                    aria-label="Filter by date"
                    className="px-3 py-2 text-xs font-medium border border-[#E7DCD6] rounded-md bg-[#FAF7F2] text-[#241C1B] tabular-nums focus:outline-none focus:border-[#8C3949]"
                  />

                  {(statusFilter !== 'all' || dateFilter || search || onlyOutstation) && (
                    <button
                      type="button"
                      onClick={() => {
                        setStatusFilter('all');
                        setDateFilter('');
                        setSearch('');
                        setOnlyOutstation(false);
                      }}
                      className="text-xs font-medium text-[#8C3949] hover:text-[#6E2937] underline underline-offset-2 cursor-pointer"
                    >
                      Reset
                    </button>
                  )}
                </div>
              </div>

              <div className="bg-white border border-[#E7DCD6] rounded-xl overflow-hidden">
                {loading ? (
                  <div className="p-8 space-y-3 animate-pulse">
                    {[1, 2, 3, 4].map((row) => (
                      <div key={row} className="h-12 bg-[#F9F1F2] rounded" />
                    ))}
                  </div>
                ) : filteredAll.length === 0 ? (
                  <div className="py-16 px-6 text-center">
                    <h2 className="font-serif text-xl font-semibold text-[#241C1B] mb-1">
                      No bookings found
                    </h2>
                    <p className="text-xs text-[#5F4F4D]">
                      Customer appointments submitted on /booking will appear here automatically.
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse min-w-[960px]">
                      <thead>
                        <tr className="bg-[#F9F1F2] border-b border-[#E7DCD6] text-[11px] font-medium text-[#5F4F4D] uppercase tracking-wider">
                          <th className="py-3.5 px-4">Booking ID</th>
                          <th className="py-3.5 px-4">Customer</th>
                          <th className="py-3.5 px-4">Phone</th>
                          <th className="py-3.5 px-4">Service</th>
                          <th className="py-3.5 px-4">Price</th>
                          <th className="py-3.5 px-4">Date &amp; Time</th>
                          <th className="py-3.5 px-4">Status</th>
                          <th className="py-3.5 px-4">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F2E9E6] text-xs text-[#241C1B]">
                        {filteredAll.map((booking) => (
                          <tr key={booking.id} className="hover:bg-[#FAF7F2] transition-colors">
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => handleInspectBooking(booking)}
                                className="font-mono font-bold text-[#8C3949] hover:underline tabular-nums cursor-pointer"
                                title="Inspect complete details"
                              >
                                {formatBookingCode(booking.id)}
                              </button>
                            </td>
                            <td className="py-3.5 px-4">
                              <p className="font-medium text-[#241C1B]">{booking.fullName}</p>
                              {booking.notes && (
                                <p
                                  className="text-[11px] text-[#5F4F4D] max-w-[200px] truncate"
                                  title={booking.notes}
                                >
                                  {booking.notes}
                                </p>
                              )}
                            </td>
                            <td className="py-3.5 px-4 tabular-nums whitespace-nowrap">
                              <a href={`tel:+91${booking.phone}`} className="hover:text-[#8C3949]">
                                {booking.phone}
                              </a>
                            </td>
                            <td className="py-3.5 px-4 font-medium text-[#241C1B]">
                              {booking.serviceName}
                            </td>
                            <td className="py-3.5 px-4 font-medium tabular-nums whitespace-nowrap">
                              {formatINR(booking.servicePrice)}
                            </td>
                            <td className="py-3.5 px-4 tabular-nums whitespace-nowrap">
                              <p>{booking.bookingDate}</p>
                              <p className="text-[11px] text-[#5F4F4D]">{booking.timeSlot}</p>
                            </td>
                            <td className="py-3.5 px-4">
                              <StatusLabel status={booking.status} />
                            </td>
                            <td className="py-3.5 px-4">
                              <select
                                aria-label={`Change status for ${booking.fullName}`}
                                value={booking.status}
                                disabled={updatingId === booking.id}
                                onChange={(e) =>
                                  handleStatusChange(
                                    booking.id,
                                    e.target.value as BookingStatus
                                  )
                                }
                                className="px-2.5 py-1.5 text-xs border border-[#E7DCD6] rounded bg-white text-[#241C1B] focus:outline-none focus:border-[#8C3949] disabled:opacity-60 cursor-pointer"
                              >
                                {STATUS_OPTIONS.map((status) => (
                                  <option key={status} value={status}>
                                    {status.charAt(0).toUpperCase() + status.slice(1)}
                                  </option>
                                ))}
                              </select>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {/* TAB 6: REVIEWS MODERATION */}
          {activeTab === 'reviews' && (
            <motion.div
              key="reviews-tab"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="bg-white border border-[#E7DCD6] rounded-xl divide-y divide-[#F2E9E6]"
            >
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
                        <span className="font-semibold text-[#241C1B]">
                          {review.reviewerName}
                        </span>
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
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#8C3949] border border-[#E6C5CB] rounded-md hover:bg-[#FDF4F5] transition-colors shrink-0 cursor-pointer disabled:opacity-60"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{deletingReviewId === review.id ? 'Removing...' : 'Delete'}</span>
                    </button>
                  </div>
                ))
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </section>
    </div>
  );
}
