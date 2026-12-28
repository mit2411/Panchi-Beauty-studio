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
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import {
  BookingRecord,
  cancelOwnBooking,
  fetchAllBookings,
  fetchUserBookings,
  formatBookingCode,
  updateBookingStatus,
  verifyCustomerBookingsByCredentials,
} from '../lib/bookings';
import { ReviewRecord, deleteReview, fetchReviews } from '../lib/reviews';
import { BookingStatus, STUDIO, formatINR, getTodayISO } from '../lib/constants';
import { StatusLabel } from '../components/StatusLabel';

const STATUS_OPTIONS: BookingStatus[] = [
  'pending',
  'confirmed',
  'completed',
  'cancelled',
];

type AdminTab = 'reception' | 'bookings' | 'reviews';
type ReceptionMode = 'code_or_phone' | 'credentials';

export function AdminPage() {
  const { user, authReady, isAdmin, supabaseReady, signInWithEmail, signOut } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  // Owner inline login form state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showAdminPass, setShowAdminPass] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [loginSubmitting, setLoginSubmitting] = useState(false);

  // Dashboard state
  const [activeTab, setActiveTab] = useState<AdminTab>('bookings');
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [reviews, setReviews] = useState<ReviewRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [statusFilter, setStatusFilter] = useState<BookingStatus | 'all'>('all');
  const [dateFilter, setDateFilter] = useState('');
  const [search, setSearch] = useState('');
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [deletingReviewId, setDeletingReviewId] = useState<string | null>(null);

  // Reception Desk Check-In state
  const [receptionMode, setReceptionMode] = useState<ReceptionMode>('credentials');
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
    if (!user) return;
    setLoading(true);
    setErrorMsg('');
    try {
      if (isAdmin) {
        const [allBookings, allReviews] = await Promise.all([
          fetchAllBookings(),
          fetchReviews(200),
        ]);
        setBookings(allBookings);
        setReviews(allReviews);
      } else {
        const ownBookings = await fetchUserBookings(user.id);
        setBookings(ownBookings);
        setReviews([]);
      }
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
    if (authReady && user) {
      loadAll();
    }
  }, [authReady, user, loadAll]);

  const handlePortalSignIn = async (e: FormEvent) => {
    e.preventDefault();
    setLoginError('');
    setLoginSubmitting(true);
    try {
      await signInWithEmail(loginEmail, loginPassword);
      setLoginPassword('');
      showToast('Admin Portal unlocked.', 'success');
    } catch (error) {
      setLoginError(
        error instanceof Error ? error.message : 'Invalid User ID or password.'
      );
    } finally {
      setLoginSubmitting(false);
    }
  };

  const todayISO = getTodayISO();

  const summary = useMemo(() => {
    const total = bookings.length;
    const todayCount = bookings.filter((b) => b.bookingDate === todayISO).length;
    const pendingCount = bookings.filter((b) => b.status === 'pending').length;
    const completedRevenue = bookings
      .filter((b) => b.status === 'completed')
      .reduce((sum, b) => sum + b.servicePrice, 0);
    return { total, todayCount, pendingCount, completedRevenue };
  }, [bookings, todayISO]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bookings.filter((b) => {
      if (statusFilter !== 'all' && b.status !== statusFilter) return false;
      if (dateFilter && b.bookingDate !== dateFilter) return false;
      if (q) {
        const code = formatBookingCode(b.id).toLowerCase();
        const hit =
          code.includes(q) ||
          b.id.toLowerCase().includes(q) ||
          b.fullName.toLowerCase().includes(q) ||
          b.phone.toLowerCase().includes(q) ||
          b.serviceName.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [bookings, statusFilter, dateFilter, search]);

  const receptionMatches = useMemo(() => {
    const q = receptionQuery.trim().toLowerCase();
    if (!q) return [];
    return bookings.filter((b) => {
      const code = formatBookingCode(b.id).toLowerCase();
      return (
        code.includes(q) ||
        b.id.toLowerCase().includes(q) ||
        b.phone.toLowerCase().includes(q) ||
        b.fullName.toLowerCase().includes(q)
      );
    });
  }, [bookings, receptionQuery]);

  const handleStatusChange = async (bookingId: string, nextStatus: BookingStatus) => {
    setUpdatingId(bookingId);
    try {
      if (isAdmin) {
        await updateBookingStatus(bookingId, nextStatus);
      } else if (nextStatus === 'cancelled') {
        await cancelOwnBooking(bookingId);
      } else {
        throw new Error('Only studio staff can confirm or complete appointments.');
      }
      setBookings((prev) =>
        prev.map((item) =>
          item.id === bookingId ? { ...item, status: nextStatus } : item
        )
      );
      setVerifiedResult((prev) =>
        prev
          ? {
              ...prev,
              bookings: prev.bookings.map((item) =>
                item.id === bookingId ? { ...item, status: nextStatus } : item
              ),
            }
          : null
      );
      showToast(`Appointment status updated to ${nextStatus}.`, 'success');
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : 'Failed to update appointment status.',
        'error'
      );
    } finally {
      setUpdatingId(null);
    }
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
    showToast('Signed out of Admin Portal.', 'info');
    navigate('/admin');
  };

  if (!authReady) {
    return (
      <div className="max-w-4xl mx-auto px-5 sm:px-8 py-24">
        <div className="h-64 rounded-xl bg-[#FBF4F3] border border-[#E8DCD9] animate-pulse" />
      </div>
    );
  }

  // Open Admin Portal with any valid User ID (Email) & Password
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
            <p className="text-[11px] font-medium tracking-[0.14em] uppercase text-[#A68246]">
              Reception &amp; Appointment Check
            </p>
            <h1 className="font-serif text-3xl font-semibold text-[#241C1B]">
              Admin Portal
            </h1>
            <p className="text-xs text-[#5F4F4D] leading-relaxed">
              Enter your registered User ID (Email) and Password to open the portal and check
              appointments.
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

          <form onSubmit={handlePortalSignIn} className="space-y-4">
            <div>
              <label
                htmlFor="portal-email"
                className="block text-xs font-medium text-[#241C1B] mb-1.5"
              >
                User ID (Email)
              </label>
              <input
                id="portal-email"
                type="email"
                required
                autoComplete="username"
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder="Enter user email"
                className="w-full px-3.5 py-2.5 text-sm rounded-md border border-[#E7DCD6] bg-[#FAF7F2] text-[#241C1B] focus:outline-none focus:border-[#8C3949]"
              />
            </div>

            <div>
              <label
                htmlFor="portal-password"
                className="block text-xs font-medium text-[#241C1B] mb-1.5"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="portal-password"
                  type={showAdminPass ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Enter password"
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
              {loginSubmitting ? 'Checking User ID...' : 'Open Portal'}
            </button>
          </form>

          <p className="text-center text-xs text-[#5F4F4D]">
            Don&apos;t have an account yet?{' '}
            <Link to="/login" className="text-[#8C3949] underline underline-offset-2 font-medium">
              Create account or sign in
            </Link>
          </p>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="bg-[#FAF7F2] min-h-[82vh]">
      {/* Header */}
      <section className="bg-gradient-to-b from-[#F9F1F2] via-[#FAF7F2] to-[#FAF7F2] border-b border-[#E5D5C5]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <img
              src={STUDIO.logo}
              alt="Panchi Beauty Studio crest"
              className="w-12 h-12 rounded-xl object-cover border border-[#C7A76C] bg-[#141414] shadow-xs shrink-0 hidden sm:block"
            />
            <div>
              <p className="text-xs font-medium tracking-[0.14em] uppercase text-[#A68246] mb-1">
                Reception Desk &amp; Appointment Portal
              </p>
              <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#241C1B]">
                {STUDIO.name} Portal
              </h1>
              <p className="text-xs text-[#5F4F4D] mt-1">Signed in User ID: {user.email}</p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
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
              <span>Switch / Logout</span>
            </button>
          </div>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-5 sm:px-8 py-10 pb-20 space-y-8">
        {/* Summary KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {[
            { label: 'Total Bookings', value: summary.total, tone: 'text-[#241C1B]' },
            { label: "Today's Appointments", value: summary.todayCount, tone: 'text-[#8C3949]' },
            { label: 'Pending Confirmation', value: summary.pendingCount, tone: 'text-[#8C6825]' },
            {
              label: 'Revenue (Completed)',
              value: formatINR(summary.completedRevenue),
              tone: 'text-[#356347]',
            },
          ].map((kpi, idx) => (
            <motion.div
              key={kpi.label}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: idx * 0.05, ease: [0.16, 1, 0.3, 1] }}
              className="bg-white border border-[#E7DCD6] rounded-xl p-5 shadow-2xs"
            >
              <p className="text-xs text-[#5F4F4D] mb-1">{kpi.label}</p>
              <p className={`font-serif text-3xl font-semibold tabular-nums ${kpi.tone}`}>
                {kpi.value}
              </p>
            </motion.div>
          ))}
        </div>

        {/* Section Tabs */}
        <div
          role="tablist"
          aria-label="Admin sections"
          className="flex flex-wrap items-center gap-2 border-b border-[#E7DCD6] pb-3"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'bookings'}
            onClick={() => setActiveTab('bookings')}
            className={`px-4 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer tabular-nums whitespace-nowrap ${
              activeTab === 'bookings'
                ? 'bg-[#8C3949] text-white'
                : 'bg-white border border-[#E7DCD6] text-[#5F4F4D] hover:text-[#241C1B]'
            }`}
          >
            {isAdmin ? `All Bookings (${bookings.length})` : `User Appointments (${bookings.length})`}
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
            <span>Reception Check-In (ID &amp; Pass)</span>
          </button>
          {isAdmin && (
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
              Reviews Moderation ({reviews.length})
            </button>
          )}
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="rounded-md border border-[#E6C5CB] bg-[#FDF4F5] px-4 py-3 text-sm text-[#7F3845]"
          >
            {errorMsg}
          </div>
        )}

        <AnimatePresence mode="wait">
          {activeTab === 'reception' && (
            <motion.div
              key="reception-tab"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
            >
              {/* Left: Verification Methods */}
              <div className="lg:col-span-5 bg-white border border-[#E8DCD9] rounded-xl p-6 space-y-5">
                <div>
                  <p className="text-[11px] font-medium tracking-[0.14em] uppercase text-[#A68246] mb-1">
                    Shop Walk-In Verification
                  </p>
                  <h2 className="font-serif text-2xl font-semibold text-[#261F1E]">
                    Verify Customer Appointment
                  </h2>
                  <p className="text-xs text-[#655553] mt-1 leading-relaxed">
                    When a customer arrives at the studio, verify their appointment using their
                    Booking ID / Phone or their registered Customer ID &amp; Password.
                  </p>
                </div>

                {/* Mode switcher */}
                <div className="grid grid-cols-2 gap-1 p-1 bg-[#FBF4F3] rounded-lg border border-[#EFE6E3]">
                  <button
                    type="button"
                    onClick={() => setReceptionMode('code_or_phone')}
                    className={`py-2 px-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                      receptionMode === 'code_or_phone'
                        ? 'bg-white text-[#261F1E] shadow-xs'
                        : 'text-[#655553] hover:text-[#261F1E]'
                    }`}
                  >
                    Booking ID / Phone
                  </button>
                  <button
                    type="button"
                    onClick={() => setReceptionMode('credentials')}
                    className={`py-2 px-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                      receptionMode === 'credentials'
                        ? 'bg-white text-[#261F1E] shadow-xs'
                        : 'text-[#655553] hover:text-[#261F1E]'
                    }`}
                  >
                    Customer ID &amp; Pass
                  </button>
                </div>

                {receptionMode === 'code_or_phone' ? (
                  <div className="space-y-3">
                    <label
                      htmlFor="reception-query"
                      className="block text-xs font-medium text-[#261F1E]"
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
                        className="w-full pl-9 pr-8 py-2.5 text-sm border border-[#E8DCD9] rounded-md bg-[#FDFBF8] text-[#261F1E] focus:outline-none focus:border-[#9E4B5A]"
                      />
                      {receptionQuery && (
                        <button
                          type="button"
                          onClick={() => setReceptionQuery('')}
                          aria-label="Clear lookup"
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#655553] hover:text-[#261F1E] cursor-pointer"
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
                        className="rounded-md border border-[#E6C5CB] bg-[#FDF4F5] px-3.5 py-2.5 text-xs text-[#7F3845]"
                      >
                        {verifyError}
                      </div>
                    )}
                    <div>
                      <label
                        htmlFor="cust-check-email"
                        className="block text-xs font-medium text-[#261F1E] mb-1"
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
                        className="w-full px-3.5 py-2.5 text-sm rounded-md border border-[#E8DCD9] bg-[#FDFBF8] text-[#261F1E] focus:outline-none focus:border-[#9E4B5A]"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="cust-check-pass"
                        className="block text-xs font-medium text-[#261F1E] mb-1"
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
                          className="w-full pl-3.5 pr-10 py-2.5 text-sm rounded-md border border-[#E8DCD9] bg-[#FDFBF8] text-[#261F1E] focus:outline-none focus:border-[#9E4B5A]"
                        />
                        <button
                          type="button"
                          onClick={() => setShowCustPass((prev) => !prev)}
                          aria-label={showCustPass ? 'Hide password' : 'Show password'}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#655553] hover:text-[#261F1E] cursor-pointer"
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
                        className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-medium text-white bg-[#9E4B5A] rounded-md hover:bg-[#7F3845] transition-colors disabled:opacity-60 cursor-pointer"
                      >
                        <KeyRound className="w-3.5 h-3.5" />
                        <span>
                          {verifyingCustomer ? 'Checking...' : 'Check Appointment'}
                        </span>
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
                          className="px-3 py-2.5 text-xs font-medium text-[#655553] bg-white border border-[#E8DCD9] rounded-md hover:bg-[#FBF4F3] cursor-pointer"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  </form>
                )}
              </div>

              {/* Right: Live Verification Result */}
              <div className="lg:col-span-7 bg-white border border-[#E8DCD9] rounded-xl p-6 min-h-[300px]">
                {receptionMode === 'code_or_phone' ? (
                  !receptionQuery.trim() ? (
                    <div className="h-full min-h-[240px] flex flex-col items-center justify-center text-center px-4">
                      <UserCheck className="w-8 h-8 text-[#A68246] mb-3" />
                      <h3 className="font-serif text-xl font-semibold text-[#261F1E] mb-1">
                        Ready for Walk-In Verification
                      </h3>
                      <p className="text-xs text-[#655553] max-w-sm leading-relaxed">
                        Type the customer&apos;s 8-character Booking ID, phone number, or full name
                        on the left to instantly confirm their appointment.
                      </p>
                    </div>
                  ) : receptionMatches.length === 0 ? (
                    <div className="h-full min-h-[240px] flex flex-col items-center justify-center text-center px-4">
                      <h3 className="font-serif text-xl font-semibold text-[#7F3845] mb-1">
                        No Appointment Found
                      </h3>
                      <p className="text-xs text-[#655553] max-w-sm">
                        No booking matched &ldquo;{receptionQuery}&rdquo;. Try checking by phone
                        number or switching to Customer ID &amp; Password verification.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div className="flex items-center justify-between border-b border-[#EFE6E3] pb-3">
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#356347]">
                          <CheckCircle2 className="w-4 h-4" />
                          {receptionMatches.length} Matching Appointment(s)
                        </span>
                      </div>
                      <div className="space-y-3">
                        {receptionMatches.map((b) => (
                          <div
                            key={b.id}
                            className="border border-[#E8DCD9] bg-[#FDFBF8] rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                          >
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-2 text-xs">
                                <span className="font-mono font-semibold text-[#261F1E]">
                                  ID: {formatBookingCode(b.id)}
                                </span>
                                <span aria-hidden="true">·</span>
                                <StatusLabel status={b.status} />
                              </div>
                              <p className="font-serif text-lg font-semibold text-[#261F1E]">
                                {b.fullName} — {b.serviceName}
                              </p>
                              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#655553] tabular-nums">
                                <span className="inline-flex items-center gap-1">
                                  <Calendar className="w-3.5 h-3.5 text-[#A68246]" />
                                  {b.bookingDate}
                                </span>
                                <span className="inline-flex items-center gap-1">
                                  <Clock className="w-3.5 h-3.5 text-[#A68246]" />
                                  {b.timeSlot}
                                </span>
                                <span>{b.phone}</span>
                                <span className="font-medium text-[#261F1E]">
                                  {formatINR(b.servicePrice)}
                                </span>
                              </div>
                            </div>

                            {isAdmin && (
                              <div className="flex flex-wrap items-center gap-2 shrink-0">
                                {b.status === 'pending' && (
                                  <button
                                    type="button"
                                    disabled={updatingId === b.id}
                                    onClick={() => handleStatusChange(b.id, 'confirmed')}
                                    className="px-3 py-1.5 text-xs font-medium text-white bg-[#356347] rounded hover:opacity-90 cursor-pointer"
                                  >
                                    Confirm
                                  </button>
                                )}
                                {(b.status === 'pending' || b.status === 'confirmed') && (
                                  <button
                                    type="button"
                                    disabled={updatingId === b.id}
                                    onClick={() => handleStatusChange(b.id, 'completed')}
                                    className="px-3 py-1.5 text-xs font-medium text-white bg-[#9E4B5A] rounded hover:bg-[#7F3845] cursor-pointer"
                                  >
                                    Mark Completed
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )
                ) : !verifiedResult ? (
                  <div className="h-full min-h-[240px] flex flex-col items-center justify-center text-center px-4">
                    <KeyRound className="w-8 h-8 text-[#A68246] mb-3" />
                    <h3 className="font-serif text-xl font-semibold text-[#261F1E] mb-1">
                      Customer ID &amp; Password Lookup
                    </h3>
                    <p className="text-xs text-[#655553] max-w-sm leading-relaxed">
                      Enter the customer&apos;s login Email &amp; Password to verify whether they
                      have a scheduled appointment.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFE6E3] pb-3">
                      <div>
                        <p className="text-xs font-semibold text-[#356347] inline-flex items-center gap-1.5">
                          <CheckCircle2 className="w-4 h-4" />
                          Verified Account: {verifiedResult.customerName}
                        </p>
                        <p className="text-xs text-[#655553]">{verifiedResult.customerEmail}</p>
                      </div>
                      <span className="text-xs font-medium text-[#261F1E] tabular-nums">
                        {verifiedResult.bookings.length} booking(s)
                      </span>
                    </div>

                    {verifiedResult.bookings.length === 0 ? (
                      <div className="py-10 text-center">
                        <p className="font-serif text-lg font-semibold text-[#7F3845] mb-1">
                          No Appointments Booked
                        </p>
                        <p className="text-xs text-[#655553]">
                          This customer account is valid, but has not submitted any booking yet.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {verifiedResult.bookings.map((b) => (
                          <div
                            key={b.id}
                            className="border border-[#E8DCD9] bg-[#FDFBF8] rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                          >
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-2 text-xs">
                                <span className="font-mono font-semibold text-[#261F1E]">
                                  ID: {formatBookingCode(b.id)}
                                </span>
                                <span aria-hidden="true">·</span>
                                <StatusLabel status={b.status} />
                              </div>
                              <p className="font-serif text-lg font-semibold text-[#261F1E]">
                                {b.serviceName}
                              </p>
                              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#655553] tabular-nums">
                                <span className="inline-flex items-center gap-1">
                                  <Calendar className="w-3.5 h-3.5 text-[#A68246]" />
                                  {b.bookingDate}
                                </span>
                                <span className="inline-flex items-center gap-1">
                                  <Clock className="w-3.5 h-3.5 text-[#A68246]" />
                                  {b.timeSlot}
                                </span>
                                <span>{b.phone}</span>
                                <span className="font-medium text-[#261F1E]">
                                  {formatINR(b.servicePrice)}
                                </span>
                              </div>
                            </div>

                            {isAdmin && (
                              <div className="flex flex-wrap items-center gap-2 shrink-0">
                                {b.status === 'pending' && (
                                  <button
                                    type="button"
                                    disabled={updatingId === b.id}
                                    onClick={() => handleStatusChange(b.id, 'confirmed')}
                                    className="px-3 py-1.5 text-xs font-medium text-white bg-[#356347] rounded hover:opacity-90 cursor-pointer"
                                  >
                                    Confirm
                                  </button>
                                )}
                                {(b.status === 'pending' || b.status === 'confirmed') && (
                                  <button
                                    type="button"
                                    disabled={updatingId === b.id}
                                    onClick={() => handleStatusChange(b.id, 'completed')}
                                    className="px-3 py-1.5 text-xs font-medium text-white bg-[#9E4B5A] rounded hover:bg-[#7F3845] cursor-pointer"
                                  >
                                    Mark Completed
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {activeTab === 'bookings' && (
            <motion.div
              key="bookings-tab"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="space-y-6"
            >
              {/* Filters */}
              <div className="bg-white border border-[#E8DCD9] rounded-xl p-5 flex flex-col lg:flex-row lg:items-center gap-4">
                <div className="relative flex-1 min-w-[220px]">
                  <Search className="w-4 h-4 text-[#8C7A77] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search Booking ID, customer name, phone, or service..."
                    aria-label="Search bookings"
                    className="w-full pl-9 pr-8 py-2 text-sm border border-[#E8DCD9] rounded-md bg-[#FDFBF8] text-[#261F1E] focus:outline-none focus:border-[#9E4B5A]"
                  />
                  {search && (
                    <button
                      type="button"
                      onClick={() => setSearch('')}
                      aria-label="Clear search"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#655553] hover:text-[#261F1E]"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      setDateFilter((prev) => (prev === todayISO ? '' : todayISO))
                    }
                    className={`px-3 py-2 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                      dateFilter === todayISO
                        ? 'bg-[#9E4B5A] text-white border-[#9E4B5A]'
                        : 'bg-[#FDFBF8] text-[#261F1E] border-[#E8DCD9] hover:bg-[#FBF4F3]'
                    }`}
                  >
                    Today Only
                  </button>

                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value as BookingStatus | 'all')}
                    aria-label="Filter by status"
                    className="px-3 py-2 text-xs font-medium border border-[#E8DCD9] rounded-md bg-[#FDFBF8] text-[#261F1E] focus:outline-none focus:border-[#9E4B5A]"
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
                    className="px-3 py-2 text-xs font-medium border border-[#E8DCD9] rounded-md bg-[#FDFBF8] text-[#261F1E] tabular-nums focus:outline-none focus:border-[#9E4B5A]"
                  />

                  {(statusFilter !== 'all' || dateFilter || search) && (
                    <button
                      type="button"
                      onClick={() => {
                        setStatusFilter('all');
                        setDateFilter('');
                        setSearch('');
                      }}
                      className="text-xs font-medium text-[#9E4B5A] hover:text-[#7F3845] underline underline-offset-2 cursor-pointer"
                    >
                      Reset
                    </button>
                  )}
                </div>
              </div>

              {/* Bookings Table */}
              <div className="bg-white border border-[#E8DCD9] rounded-xl overflow-hidden">
                {loading ? (
                  <div className="p-8 space-y-3 animate-pulse">
                    {[1, 2, 3, 4].map((row) => (
                      <div key={row} className="h-12 bg-[#FBF4F3] rounded" />
                    ))}
                  </div>
                ) : filtered.length === 0 ? (
                  <div className="py-16 px-6 text-center">
                    <h2 className="font-serif text-xl font-semibold text-[#261F1E] mb-1">
                      No bookings found
                    </h2>
                    <p className="text-xs text-[#655553]">
                      Customer appointments submitted on /booking will appear here automatically.
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse min-w-[960px]">
                      <thead>
                        <tr className="bg-[#FBF4F3] border-b border-[#E8DCD9] text-[11px] font-medium text-[#655553] uppercase tracking-wider">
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
                      <tbody className="divide-y divide-[#F2E9E6] text-xs text-[#261F1E]">
                        {filtered.map((booking) => (
                          <tr key={booking.id} className="hover:bg-[#FDFBF8] transition-colors">
                            <td className="py-3.5 px-4 font-mono font-semibold text-[#9E4B5A] tabular-nums whitespace-nowrap">
                              {formatBookingCode(booking.id)}
                            </td>
                            <td className="py-3.5 px-4">
                              <p className="font-medium text-[#261F1E]">{booking.fullName}</p>
                              {booking.notes && (
                                <p
                                  className="text-[11px] text-[#655553] max-w-[200px] truncate"
                                  title={booking.notes}
                                >
                                  {booking.notes}
                                </p>
                              )}
                            </td>
                            <td className="py-3.5 px-4 tabular-nums whitespace-nowrap">
                              <a href={`tel:+91${booking.phone}`} className="hover:text-[#9E4B5A]">
                                {booking.phone}
                              </a>
                            </td>
                            <td className="py-3.5 px-4 font-medium text-[#261F1E]">
                              {booking.serviceName}
                            </td>
                            <td className="py-3.5 px-4 font-medium tabular-nums whitespace-nowrap">
                              {formatINR(booking.servicePrice)}
                            </td>
                            <td className="py-3.5 px-4 tabular-nums whitespace-nowrap">
                              <p>{booking.bookingDate}</p>
                              <p className="text-[11px] text-[#655553]">{booking.timeSlot}</p>
                            </td>
                            <td className="py-3.5 px-4">
                              <StatusLabel status={booking.status} />
                            </td>
                            <td className="py-3.5 px-4">
                              {isAdmin ? (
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
                                  className="px-2.5 py-1.5 text-xs border border-[#E8DCD9] rounded bg-white text-[#261F1E] focus:outline-none focus:border-[#9E4B5A] disabled:opacity-60 cursor-pointer"
                                >
                                  {STATUS_OPTIONS.map((status) => (
                                    <option key={status} value={status}>
                                      {status.charAt(0).toUpperCase() + status.slice(1)}
                                    </option>
                                  ))}
                                </select>
                              ) : booking.status === 'pending' || booking.status === 'confirmed' ? (
                                <button
                                  type="button"
                                  disabled={updatingId === booking.id}
                                  onClick={() => handleStatusChange(booking.id, 'cancelled')}
                                  className="px-2.5 py-1 text-xs font-medium text-[#9E4B5A] border border-[#E6C5CB] rounded hover:bg-[#FDF4F5] transition-colors cursor-pointer"
                                >
                                  Cancel
                                </button>
                              ) : (
                                <span className="text-[#8C7A77]">—</span>
                              )}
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

          {activeTab === 'reviews' && (
            <motion.div
              key="reviews-tab"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="bg-white border border-[#E8DCD9] rounded-xl divide-y divide-[#F2E9E6]"
            >
              {reviews.length === 0 ? (
                <div className="py-14 px-6 text-center text-sm text-[#655553]">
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
                        <span className="font-semibold text-[#261F1E]">
                          {review.reviewerName}
                        </span>
                        <span className="inline-flex items-center gap-0.5 text-[#A68246] tabular-nums">
                          <Star className="w-3.5 h-3.5 fill-[#A68246]" />
                          {review.rating}
                        </span>
                        {review.serviceName && (
                          <span className="text-[#655553]">· {review.serviceName}</span>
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
                      <p className="text-sm text-[#4A3E3C] leading-relaxed">
                        {review.comment}
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={deletingReviewId === review.id}
                      onClick={() => handleDeleteReview(review.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#9E4B5A] border border-[#E6C5CB] rounded-md hover:bg-[#FDF4F5] transition-colors shrink-0 cursor-pointer disabled:opacity-60"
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
