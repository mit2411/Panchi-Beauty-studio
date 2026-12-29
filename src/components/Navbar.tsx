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
    { to: '/', label: 'Home' },
    { to: '/services', label: 'Services' },
    { to: '/gallery', label: 'Gallery' },
    { to: '/reviews', label: 'Reviews' },
    { to: '/about', label: 'About' },
    { to: '/my-bookings', label: 'My Bookings' },
  ];

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `text-[13px] tracking-wide font-medium whitespace-nowrap shrink-0 transition-colors border-b-[1.5px] pb-1 ${
      isActive
        ? 'text-[#8C3949] border-[#B08D57]'
        : 'text-[#5D4E4C] border-transparent hover:text-[#241C1B] hover:border-[#D9C49C]'
    }`;

  return (
    <header className="sticky top-0 z-40 w-full bg-[#FAF7F2]/95 backdrop-blur-md border-b border-[#E7DCD6]">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 h-18 flex items-center justify-between gap-6 lg:gap-8">
        {/* Zone 1: Brand crest logo + single-line wordmark */}
        <Link
          to="/"
          onClick={() => setMobileOpen(false)}
          className="inline-flex items-center gap-2.5 font-serif text-xl sm:text-[22px] font-semibold tracking-tight text-[#241C1B] whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8C3949] rounded"
        >
          <img
            src={STUDIO.logo}
            alt="Panchi Beauty Studio logo"
            className="w-9 h-9 rounded-full object-cover border border-[#C7A76C] bg-[#141414] shrink-0 shadow-2xs"
          />
          <span>{STUDIO.name}</span>
        </Link>

        {/* Zone 2: Clean single-line text links including Home */}
        <nav className="hidden md:flex items-center gap-5 lg:gap-7" aria-label="Main navigation">
          {navLinks.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.to === '/'} className={linkClass}>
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
              className="px-5 py-2 text-xs font-medium tracking-wider uppercase text-[#241C1B] border border-[#D9C49C] bg-white rounded-md hover:bg-[#F9F1F2] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign Out
            </button>
          ) : (
            <Link
              to="/login"
              className="px-5 py-2 text-xs font-medium tracking-wider uppercase text-white bg-[#8C3949] rounded-md hover:bg-[#6E2937] transition-colors whitespace-nowrap shrink-0 shadow-xs"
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
          className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-md text-[#241C1B] hover:bg-[#F9F1F2] transition-colors cursor-pointer"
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
            className="md:hidden border-t border-[#E7DCD6] bg-[#FAF7F2]"
          >
            <nav className="px-5 py-4 flex flex-col gap-1" aria-label="Mobile navigation">
              {navLinks.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `py-2.5 text-sm font-medium border-b border-[#EFE6E3] ${
                      isActive ? 'text-[#8C3949]' : 'text-[#241C1B]'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
              <NavLink
                to="/admin"
                onClick={() => setMobileOpen(false)}
                className="py-2.5 text-sm font-medium text-[#5F4F4D] border-b border-[#EFE6E3]"
              >
                Admin Portal
              </NavLink>
              <NavLink
                to="/database"
                onClick={() => setMobileOpen(false)}
                className="py-2.5 text-sm font-medium text-[#5F4F4D] border-b border-[#EFE6E3]"
              >
                Database Portal
              </NavLink>
              <div className="pt-3 flex flex-col gap-2">
                <Link
                  to="/booking"
                  onClick={() => setMobileOpen(false)}
                  className="w-full text-center px-5 py-2.5 text-sm font-medium text-white bg-[#8C3949] rounded-md hover:bg-[#6E2937] transition-colors"
                >
                  Book Appointment
                </Link>
                {user ? (
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full text-center px-5 py-2.5 text-sm font-medium text-[#241C1B] border border-[#D9C49C] bg-white rounded-md hover:bg-[#F9F1F2] transition-colors cursor-pointer"
                  >
                    Sign Out
                  </button>
                ) : (
                  <Link
                    to="/login"
                    onClick={() => setMobileOpen(false)}
                    className="w-full text-center px-5 py-2.5 text-sm font-medium text-[#241C1B] border border-[#D9C49C] bg-white rounded-md hover:bg-[#F9F1F2] transition-colors"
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
