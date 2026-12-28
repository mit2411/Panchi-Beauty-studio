import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, LogOut, RefreshCw, X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import {
  BookingRecord,
  fetchAllBookings,
  updateBookingStatus,
} from '../lib/bookings';
import { BookingStatus, formatINR, getTodayISO } from '../lib/constants';
import { StatusLabel } from '../components/StatusLabel';

const STATUS_OPTIONS: BookingStatus[] = [
  'pending',
  'confirmed',
  'completed',
  'cancelled',
];

export function AdminPage() {
  const { user, signOut } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [statusFilter, setStatusFilter] = useState<BookingStatus | 'all'>('all');
  const [dateFilter, setDateFilter] = useState('');
  const [search, setSearch] = useState('');
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const data = await fetchAllBookings();
      setBookings(data);
    } catch (error) {
      console.error(error);
      setErrorMsg(
        'Could not load bookings. Confirm your signed-in account has admin permissions.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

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
        const hit =
          b.fullName.toLowerCase().includes(q) ||
          b.phone.toLowerCase().includes(q) ||
          b.serviceName.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [bookings, statusFilter, dateFilter, search]);

  const handleStatusChange = async (bookingId: string, nextStatus: BookingStatus) => {
    setUpdatingId(bookingId);
    try {
      await updateBookingStatus(bookingId, nextStatus);
      setBookings((prev) =>
        prev.map((item) =>
          item.id === bookingId ? { ...item, status: nextStatus } : item
        )
      );
      showToast(`Booking status updated to ${nextStatus}.`, 'success');
    } catch (error) {
      console.error(error);
      showToast('Failed to update booking status.', 'error');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleLogout = async () => {
    await signOut();
    showToast('Signed out of admin dashboard.', 'info');
    navigate('/');
  };

  return (
    <div className="bg-[#FDFBF8] min-h-[82vh]">
      {/* Header */}
      <section className="bg-[#FBF4F3] border-b border-[#E8DCD9]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium tracking-[0.14em] uppercase text-[#A68246] mb-1">
              Studio Operations
            </p>
            <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#261F1E]">
              Admin Dashboard
            </h1>
            <p className="text-xs text-[#655553] mt-1">
              Signed in as {user?.email}
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={loadAll}
              disabled={loading}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#261F1E] bg-white border border-[#E8DCD9] rounded-md hover:bg-[#FDFBF8] transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#9E4B5A] rounded-md hover:bg-[#7F3845] transition-colors cursor-pointer"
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
          <div className="bg-white border border-[#E8DCD9] rounded-xl p-5">
            <p className="text-xs text-[#655553] mb-1">Total Bookings</p>
            <p className="font-serif text-3xl font-semibold text-[#261F1E] tabular-nums">
              {summary.total}
            </p>
          </div>
          <div className="bg-white border border-[#E8DCD9] rounded-xl p-5">
            <p className="text-xs text-[#655553] mb-1">Today&apos;s Bookings</p>
            <p className="font-serif text-3xl font-semibold text-[#261F1E] tabular-nums">
              {summary.todayCount}
            </p>
          </div>
          <div className="bg-white border border-[#E8DCD9] rounded-xl p-5">
            <p className="text-xs text-[#655553] mb-1">Pending Review</p>
            <p className="font-serif text-3xl font-semibold text-[#8C6825] tabular-nums">
              {summary.pendingCount}
            </p>
          </div>
          <div className="bg-white border border-[#E8DCD9] rounded-xl p-5">
            <p className="text-xs text-[#655553] mb-1">Revenue (Completed)</p>
            <p className="font-serif text-3xl font-semibold text-[#356347] tabular-nums">
              {formatINR(summary.completedRevenue)}
            </p>
          </div>
        </div>

        {/* Filters */}
        <div className="bg-white border border-[#E8DCD9] rounded-xl p-5 flex flex-col lg:flex-row lg:items-center gap-4">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-[#8C7A77] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by customer name, phone, or service..."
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

        {errorMsg && (
          <div
            role="alert"
            className="rounded-md border border-[#E6C5CB] bg-[#FDF4F5] px-4 py-3 text-sm text-[#7F3845]"
          >
            {errorMsg}
          </div>
        )}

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
                No bookings match these filters
              </h2>
              <p className="text-xs text-[#655553]">
                New customer appointments submitted on /booking will appear here automatically.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[880px]">
                <thead>
                  <tr className="bg-[#FBF4F3] border-b border-[#E8DCD9] text-[11px] font-medium text-[#655553] uppercase tracking-wider">
                    <th className="py-3.5 px-4">Customer</th>
                    <th className="py-3.5 px-4">Phone</th>
                    <th className="py-3.5 px-4">Service</th>
                    <th className="py-3.5 px-4">Price</th>
                    <th className="py-3.5 px-4">Date &amp; Time</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-4">Created</th>
                    <th className="py-3.5 px-4">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F2E9E6] text-xs text-[#261F1E]">
                  {filtered.map((booking) => (
                    <tr key={booking.id} className="hover:bg-[#FDFBF8] transition-colors">
                      <td className="py-3.5 px-4">
                        <p className="font-medium text-[#261F1E]">{booking.fullName}</p>
                        {booking.notes && (
                          <p className="text-[11px] text-[#655553] max-w-[200px] truncate" title={booking.notes}>
                            {booking.notes}
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 px-4 tabular-nums whitespace-nowrap">
                        <a
                          href={`tel:+91${booking.phone}`}
                          className="hover:text-[#9E4B5A]"
                        >
                          {booking.phone}
                        </a>
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-medium text-[#261F1E]">{booking.serviceName}</p>
                        <p className="text-[11px] text-[#655553]">{booking.serviceCategory}</p>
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
                      <td className="py-3.5 px-4 text-[#655553] tabular-nums whitespace-nowrap">
                        {booking.createdAt
                          ? booking.createdAt.toLocaleDateString('en-IN', {
                              day: '2-digit',
                              month: 'short',
                              year: 'numeric',
                            })
                          : '—'}
                      </td>
                      <td className="py-3.5 px-4">
                        <select
                          aria-label={`Change status for ${booking.fullName}`}
                          value={booking.status}
                          disabled={updatingId === booking.id}
                          onChange={(e) =>
                            handleStatusChange(booking.id, e.target.value as BookingStatus)
                          }
                          className="px-2.5 py-1.5 text-xs border border-[#E8DCD9] rounded bg-white text-[#261F1E] focus:outline-none focus:border-[#9E4B5A] disabled:opacity-60 cursor-pointer"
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
      </section>
    </div>
  );
}
