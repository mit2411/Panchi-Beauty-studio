import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown, LogOut, Mail, Menu, Calendar, X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { STUDIO } from '../lib/constants';

export function Navbar() {
  const { user, signOut } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const accountMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      if (accountMenuRef.current && !accountMenuRef.current.contains(e.target as Node)) {
        setAccountMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAccountMenuOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const userEmail = user?.email?.trim() || '';
  const userInitial = (userEmail.charAt(0) || 'U').toUpperCase();

  const handleLogout = async () => {
    try {
      await signOut();
      setMobileOpen(false);
      setAccountMenuOpen(false);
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

  const isRouteActive = (to: string) =>
    to === '/' ? location.pathname === '/' : location.pathname.startsWith(to);

  return (
    <header className="sticky top-0 z-40 w-full bg-[#FFFCFA]/95 backdrop-blur-md border-b border-[#EAE0D7]">
      <div className="max-w-[1600px] mx-auto px-5 sm:px-8 lg:px-12 xl:px-16 h-20 flex items-center justify-between gap-4 lg:gap-8">
        {/* Brand */}
        <Link
          to="/"
          onClick={() => setMobileOpen(false)}
          className="group inline-flex items-center gap-3 whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#681E31] rounded-lg"
        >
          <img
            src={STUDIO.logo}
            alt="Panchi Beauty Studio logo"
            className="w-10 h-10 rounded-full object-cover border border-[#C7A15E] bg-[#181110] shrink-0 transition-transform duration-300 group-hover:scale-105"
          />
          <span className="font-serif text-[20px] sm:text-[24px] font-semibold tracking-tight text-[#181110] leading-none">
            {STUDIO.name}
          </span>
        </Link>

        {/* Clean Customer Navigation with sliding antique-gold underline */}
        <nav className="hidden md:flex items-center gap-5 lg:gap-7" aria-label="Main navigation">
          {navLinks.map((item) => {
            const active = isRouteActive(item.to);
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={`relative py-2 text-[14px] lg:text-[15px] font-medium whitespace-nowrap shrink-0 transition-colors ${
                  active ? 'text-[#5E1B2C] font-semibold' : 'text-[#4B3A36] hover:text-[#1D1313]'
                }`}
              >
                {item.label}
                {active && (
                  <motion.span
                    layoutId="nav-active-underline"
                    transition={{ type: 'spring', stiffness: 360, damping: 32 }}
                    className="absolute left-0 right-0 bottom-0 h-[2px] rounded-full bg-gradient-to-r from-[#5E1B2C] via-[#C79C4E] to-[#5E1B2C]"
                  />
                )}
              </NavLink>
            );
          })}
        </nav>

        {/* Primary Action / Signed-in Email Account Menu */}
        <div className="hidden md:flex items-center shrink-0">
          {user ? (
            <div ref={accountMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setAccountMenuOpen((prev) => !prev)}
                aria-expanded={accountMenuOpen}
                aria-label={`Account menu for ${userEmail}`}
                title={userEmail}
                className="inline-flex items-center gap-2 pl-1.5 pr-3 py-1.5 text-[13px] font-medium text-[#2A1B19] border border-[#D4BA93] bg-[#FAF2E9] rounded-full hover:bg-[#F1E5D8] active:scale-[0.99] transition-all cursor-pointer max-w-[230px] lg:max-w-[270px]"
              >
                <span className="w-7 h-7 rounded-full bg-gradient-to-br from-[#5E1B2C] to-[#461220] text-[#F5E4C3] text-[12px] font-semibold flex items-center justify-center shrink-0">
                  {userInitial}
                </span>
                <span className="truncate hidden lg:inline text-[#3B2624] font-medium">
                  {userEmail}
                </span>
                <span className="lg:hidden truncate max-w-[90px] text-[#3B2624] font-medium">
                  {userEmail.split('@')[0]}
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-[#6E4F32] shrink-0 transition-transform ${
                    accountMenuOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              <AnimatePresence>
                {accountMenuOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 6, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 4, scale: 0.97 }}
                    transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                    className="absolute right-0 mt-2.5 w-72 rounded-2xl bg-[#FFFCFA] border border-[#DFCFC0] shadow-[0_18px_45px_-16px_rgba(36,20,18,0.28)] overflow-hidden z-50"
                  >
                    <div className="px-4 py-3.5 bg-[#F8F1EA] border-b border-[#EAE0D7]">
                      <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#875F1E] flex items-center gap-1.5">
                        <Mail className="w-3 h-3" />
                        <span>Signed in email</span>
                      </p>
                      <p className="mt-1 text-[13px] font-semibold text-[#181110] break-all">
                        {userEmail}
                      </p>
                    </div>
                    <div className="p-2 space-y-0.5">
                      <Link
                        to="/my-bookings"
                        onClick={() => setAccountMenuOpen(false)}
                        className="flex items-center gap-2.5 px-3 py-2 text-[13.5px] font-medium text-[#2A1B19] rounded-xl hover:bg-[#F6EDE4] transition-colors"
                      >
                        <Calendar className="w-4 h-4 text-[#875F1E]" />
                        <span>My Bookings &amp; Invoices</span>
                      </Link>
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="w-full flex items-center gap-2.5 px-3 py-2 text-[13.5px] font-medium text-[#7A1E32] rounded-xl hover:bg-[#FBECEF] transition-colors cursor-pointer"
                      >
                        <LogOut className="w-4 h-4" />
                        <span>Sign Out</span>
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          ) : (
            <Link
              to="/login"
              className="px-7 py-2.5 text-[14px] font-semibold text-[#FFFDF9] bg-gradient-to-r from-[#5E1B2C] to-[#461220] rounded-full hover:brightness-110 active:scale-[0.98] transition-all whitespace-nowrap shrink-0 shadow-[0_8px_18px_-8px_rgba(94,27,44,0.55)]"
            >
              Sign In
            </Link>
          )}
        </div>

        {/* Mobile menu button */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-expanded={mobileOpen}
          aria-label="Toggle navigation menu"
          className="md:hidden inline-flex items-center justify-center w-11 h-11 rounded-full text-[#1D1313] hover:bg-[#FAF2E9] active:scale-95 transition-all cursor-pointer"
        >
          {mobileOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </div>

      {/* Mobile Drawer (Customer Links Only) */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.nav
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            aria-label="Mobile navigation"
            className="md:hidden overflow-hidden border-t border-[#ECE2DA] bg-[#FFFDF9] shadow-xl"
          >
            <div className="px-6 py-5 space-y-1">
              {user && (
                <div className="mb-3 p-3.5 rounded-xl bg-[#F8F1EA] border border-[#E5D5C5] flex items-center gap-3">
                  <span className="w-9 h-9 rounded-full bg-gradient-to-br from-[#5E1B2C] to-[#461220] text-[#F5E4C3] text-sm font-semibold flex items-center justify-center shrink-0">
                    {userInitial}
                  </span>
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#875F1E]">
                      Signed in as
                    </p>
                    <p className="text-[13.5px] font-semibold text-[#181110] break-all">
                      {userEmail}
                    </p>
                  </div>
                </div>
              )}

              {navLinks.map((item, idx) => (
                <motion.div
                  key={item.to}
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: idx * 0.035, duration: 0.22 }}
                >
                  <NavLink
                    to={item.to}
                    end={item.to === '/'}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      `block py-3.5 text-[16px] font-medium border-b border-[#F2EAE3] transition-colors ${
                        isActive ? 'text-[#5E1B2C] font-semibold' : 'text-[#3E2F2C] hover:text-[#1D1313]'
                      }`
                    }
                  >
                    {item.label}
                  </NavLink>
                </motion.div>
              ))}
              <div className="pt-4 flex flex-col gap-3">
                <Link
                  to="/booking"
                  onClick={() => setMobileOpen(false)}
                  className="w-full py-3.5 text-center text-[15px] font-semibold text-white bg-[#5E1B2C] rounded-full hover:bg-[#461220] transition-colors"
                >
                  Book Appointment
                </Link>
                {user ? (
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full py-3.5 text-[15px] font-semibold text-[#5E1B2C] border border-[#C9A875] rounded-full cursor-pointer"
                  >
                    Sign Out
                  </button>
                ) : (
                  <Link
                    to="/login"
                    onClick={() => setMobileOpen(false)}
                    className="w-full py-3.5 text-center text-[15px] font-semibold text-[#1D1313] border border-[#C9A875] rounded-full hover:bg-[#FAF2E9] transition-colors"
                  >
                    Sign In
                  </Link>
                )}
              </div>
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}
