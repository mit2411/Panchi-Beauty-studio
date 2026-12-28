import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Search, ArrowRight, X } from 'lucide-react';
import { formatINR } from '../lib/constants';
import {
  SERVICES,
  SERVICE_CATEGORIES,
  ServiceCategory,
  getServicesByCategory,
} from '../lib/services';

export function ServicesPage() {
  const [selectedCategory, setSelectedCategory] = useState<ServiceCategory | 'All'>('All');
  const [query, setQuery] = useState('');

  const grouped = useMemo(() => {
    const q = query.trim().toLowerCase();
    return getServicesByCategory()
      .filter((group) =>
        selectedCategory === 'All' ? true : group.category === selectedCategory
      )
      .map((group) => ({
        ...group,
        services: group.services.filter((service) => {
          if (!q) return true;
          return (
            service.name.toLowerCase().includes(q) ||
            service.description.toLowerCase().includes(q) ||
            service.category.toLowerCase().includes(q)
          );
        }),
      }))
      .filter((group) => group.services.length > 0);
  }, [selectedCategory, query]);

  const totalShown = useMemo(
    () => grouped.reduce((sum, group) => sum + group.services.length, 0),
    [grouped]
  );

  return (
    <div className="bg-[#FDFBF8] min-h-[80vh]">
      {/* Page header */}
      <section className="bg-[#FBF4F3] border-b border-[#E8DCD9]">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="max-w-7xl mx-auto px-5 sm:px-8 py-14 sm:py-16"
        >
          <p className="text-xs font-medium tracking-[0.14em] uppercase text-[#A68246] mb-3">
            Full Studio Menu
          </p>
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div>
              <h1 className="font-serif text-4xl sm:text-5xl font-semibold text-[#261F1E] mb-3">
                Services &amp; Pricing
              </h1>
              <p className="text-sm sm:text-base text-[#655553] max-w-2xl leading-relaxed">
                Explore all {SERVICES.length} services across 8 categories with transparent
                starting rates. Final pricing may vary slightly by hair length, product choice, or
                bridal customisation.
              </p>
            </div>
            <Link
              to="/booking"
              className="inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-medium text-white bg-[#9E4B5A] rounded-md hover:bg-[#7F3845] transition-colors whitespace-nowrap shrink-0"
            >
              <span>Book Appointment</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </motion.div>
      </section>

      {/* Filter & search controls */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 pt-8 pb-20">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-6 border-b border-[#E8DCD9]">
          <div className="relative w-full lg:w-80">
            <Search className="w-4 h-4 text-[#8C7A77] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search facial, keratin, nail, beard..."
              aria-label="Search studio services"
              className="w-full pl-10 pr-9 py-2.5 text-sm bg-white border border-[#E8DCD9] rounded-md text-[#261F1E] placeholder:text-[#968683] focus:outline-none focus:border-[#9E4B5A]"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#655553] hover:text-[#261F1E]"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <p className="text-xs text-[#655553] tabular-nums whitespace-nowrap">
            Showing {totalShown} of {SERVICES.length} services
          </p>
        </div>

        {/* Category filter tabs */}
        <div
          role="tablist"
          aria-label="Filter services by category"
          className="flex flex-wrap gap-2 py-5 border-b border-[#EFE6E3]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={selectedCategory === 'All'}
            onClick={() => setSelectedCategory('All')}
            className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              selectedCategory === 'All'
                ? 'bg-[#9E4B5A] text-white'
                : 'bg-white border border-[#E8DCD9] text-[#655553] hover:text-[#261F1E] hover:bg-[#FBF4F3]'
            }`}
          >
            All ({SERVICES.length})
          </button>
          {SERVICE_CATEGORIES.map((category) => {
            const count = SERVICES.filter((s) => s.category === category).length;
            const active = selectedCategory === category;
            return (
              <button
                key={category}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedCategory(category)}
                className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer tabular-nums ${
                  active
                    ? 'bg-[#9E4B5A] text-white'
                    : 'bg-white border border-[#E8DCD9] text-[#655553] hover:text-[#261F1E] hover:bg-[#FBF4F3]'
                }`}
              >
                {category} ({count})
              </button>
            );
          })}
        </div>

        {/* Grouped service sections */}
        {grouped.length === 0 ? (
          <div className="py-20 text-center">
            <h2 className="font-serif text-2xl font-semibold text-[#261F1E] mb-2">
              No matching services found
            </h2>
            <p className="text-sm text-[#655553] mb-6">
              Try a different search term or reset your category filter.
            </p>
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setSelectedCategory('All');
              }}
              className="px-5 py-2.5 text-sm font-medium text-white bg-[#9E4B5A] rounded-md hover:bg-[#7F3845] transition-colors cursor-pointer"
            >
              Show All {SERVICES.length} Services
            </button>
          </div>
        ) : (
          <div className="divide-y divide-[#EFE6E3]">
            {grouped.map((group) => (
              <motion.div
                key={group.category}
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.08 }}
                transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
                className="py-12 first:pt-10"
              >
                <div className="flex items-baseline justify-between gap-4 mb-6">
                  <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#261F1E]">
                    {group.category}
                  </h2>
                  <span className="text-xs text-[#655553] tabular-nums whitespace-nowrap">
                    {group.services.length}{' '}
                    {group.services.length === 1 ? 'service' : 'services'}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4">
                  {group.services.map((service) => (
                    <motion.div
                      key={service.id}
                      whileHover={{ y: -2 }}
                      transition={{ duration: 0.18 }}
                      className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 bg-white border border-[#E8DCD9] rounded-lg px-5 py-4 hover:border-[#D5C3BE] hover:shadow-xs transition-all duration-200"
                    >
                      <div className="flex-1 min-w-0">
                        <div className="flex items-baseline gap-2 mb-1">
                          <span className="text-xs text-[#A68246] tabular-nums shrink-0">
                            {String(service.number).padStart(2, '0')}.
                          </span>
                          <h3 className="font-serif text-base font-semibold text-[#261F1E] leading-snug">
                            {service.name}
                          </h3>
                        </div>
                        <p className="text-xs sm:text-sm text-[#655553] leading-relaxed pl-6">
                          {service.description}
                        </p>
                      </div>

                      <div className="pl-6 sm:pl-0 sm:text-right flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
                        <span className="text-sm font-semibold text-[#261F1E] tabular-nums whitespace-nowrap">
                          {formatINR(service.price)} onwards
                        </span>
                        <Link
                          to={`/booking?service=${encodeURIComponent(service.id)}`}
                          className="text-xs font-medium text-[#9E4B5A] hover:text-[#7F3845] underline underline-offset-2 whitespace-nowrap"
                        >
                          Book
                        </Link>
                      </div>
                    </motion.div>
                  ))}
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
