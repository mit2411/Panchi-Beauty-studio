import { useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Menu, X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { STUDIO } from '../lib/constants';

export function Navbar() {
  const { user, signOut } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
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

  const isRouteActive = (to: string) =>
    to === '/' ? location.pathname === '/' : location.pathname.startsWith(to);

  return (
    <header className="sticky top-0 z-40 w-full bg-[#FFFCFA]/95 backdrop-blur-md border-b border-[#EAE0D7]">
      <div className="max-w-[1600px] mx-auto px-5 sm:px-8 lg:px-12 xl:px-16 h-20 flex items-center justify-between gap-6 lg:gap-8">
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
          <span className="font-serif text-[22px] sm:text-[25px] font-semibold tracking-tight text-[#181110] leading-none">
            {STUDIO.name}
          </span>
        </Link>

        {/* Clean Customer Navigation with sliding antique-gold underline */}
        <nav className="hidden md:flex items-center gap-6 lg:gap-8" aria-label="Main navigation">
          {navLinks.map((item) => {
            const active = isRouteActive(item.to);
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={`relative py-2 text-[15px] font-medium whitespace-nowrap shrink-0 transition-colors ${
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

        {/* Primary Action */}
        <div className="hidden md:flex items-center shrink-0">
          {user ? (
            <button
              type="button"
              onClick={handleLogout}
              className="px-6 py-2.5 text-[14px] font-semibold text-[#5E1B2C] border border-[#C9A875] bg-[#FAF2E9] rounded-full hover:bg-[#EFE2D4] active:scale-[0.98] transition-all whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign Out
            </button>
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
