import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Menu, X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { STUDIO } from '../lib/constants';

export function Navbar() {
  const { user, signOut } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = async () => {
    try {
      await signOut();
      setMobileOpen(false);
      showToast('Signed out successfully.', 'info');
      navigate('/');
    } catch {
      showToast('Unable to sign out. Please try again.', 'error');
    }
  };

  const navLinks = [
    { to: '/services', label: 'Services' },
    { to: '/gallery', label: 'Gallery' },
    { to: '/reviews', label: 'Reviews' },
    { to: '/about', label: 'About' },
    { to: '/my-bookings', label: 'My Bookings' },
  ];

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `text-sm font-medium whitespace-nowrap shrink-0 transition-colors border-b pb-0.5 ${
      isActive
        ? 'text-[#9E4B5A] border-[#A68246]'
        : 'text-[#655553] border-transparent hover:text-[#261F1E] hover:border-[#D9C49C]'
    }`;

  return (
    <header className="sticky top-0 z-40 w-full bg-[#FDFBF8]/95 backdrop-blur-md border-b border-[#E8DCD9]">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line brand wordmark */}
        <Link
          to="/"
          onClick={() => setMobileOpen(false)}
          className="font-serif text-xl sm:text-2xl font-semibold tracking-tight text-[#261F1E] whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#9E4B5A] rounded"
        >
          {STUDIO.name}
        </Link>

        {/* Zone 2: 5 clean single-line text links */}
        <nav className="hidden md:flex items-center gap-7" aria-label="Main navigation">
          {navLinks.map((item) => (
            <NavLink key={item.to} to={item.to} className={linkClass}>
              {item.label}
            </NavLink>
          ))}
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="hidden md:flex items-center shrink-0">
          {user ? (
            <button
              type="button"
              onClick={handleLogout}
              className="px-5 py-2 text-xs font-medium tracking-wide text-[#261F1E] border border-[#E8DCD9] bg-white rounded-md hover:bg-[#FBF4F3] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign Out
            </button>
          ) : (
            <Link
              to="/login"
              className="px-5 py-2 text-xs font-medium tracking-wide text-white bg-[#9E4B5A] rounded-md hover:bg-[#7F3845] transition-colors whitespace-nowrap shrink-0"
            >
              Sign In
            </Link>
          )}
        </div>

        {/* Mobile menu button */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={mobileOpen}
          className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-md text-[#261F1E] hover:bg-[#FBF4F3] transition-colors cursor-pointer"
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Mobile navigation drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="md:hidden border-t border-[#E8DCD9] bg-[#FDFBF8]"
          >
            <nav className="px-5 py-4 flex flex-col gap-1" aria-label="Mobile navigation">
              <NavLink
                to="/"
                onClick={() => setMobileOpen(false)}
                className="py-2.5 text-sm font-medium text-[#261F1E] border-b border-[#F2E9E6]"
              >
                Home
              </NavLink>
              {navLinks.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileOpen(false)}
                  className="py-2.5 text-sm font-medium text-[#261F1E] border-b border-[#F2E9E6]"
                >
                  {item.label}
                </NavLink>
              ))}
              <NavLink
                to="/admin"
                onClick={() => setMobileOpen(false)}
                className="py-2.5 text-sm font-medium text-[#655553] border-b border-[#F2E9E6]"
              >
                Admin Portal
              </NavLink>
              <div className="pt-3 flex flex-col gap-2">
                <Link
                  to="/booking"
                  onClick={() => setMobileOpen(false)}
                  className="w-full text-center px-5 py-2.5 text-sm font-medium text-white bg-[#9E4B5A] rounded-md hover:bg-[#7F3845] transition-colors"
                >
                  Book Appointment
                </Link>
                {user ? (
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full text-center px-5 py-2.5 text-sm font-medium text-[#261F1E] border border-[#E8DCD9] bg-white rounded-md hover:bg-[#FBF4F3] transition-colors cursor-pointer"
                  >
                    Sign Out
                  </button>
                ) : (
                  <Link
                    to="/login"
                    onClick={() => setMobileOpen(false)}
                    className="w-full text-center px-5 py-2.5 text-sm font-medium text-[#261F1E] border border-[#E8DCD9] bg-white rounded-md hover:bg-[#FBF4F3] transition-colors"
                  >
                    Sign In
                  </Link>
                )}
              </div>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
