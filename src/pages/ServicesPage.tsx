import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Search,
  ArrowRight,
  X,
  Navigation,
  Lock,
  Unlock,
  Plus,
  Tag,
  Trash2,
  Eye,
  EyeOff,
  Check,
} from 'lucide-react';
import { formatINR } from '../lib/constants';
import { SERVICE_CATEGORIES, ServiceCategory, StudioService } from '../lib/services';
import { useServices } from '../contexts/ServicesContext';
import { useToast } from '../contexts/ToastContext';
import {
  addCustomServiceApi,
  computeDiscountedPrice,
  deleteCustomServiceApi,
  unlockServicesManager,
  updateServiceDiscountApi,
} from '../lib/servicesManager';

type ManagerTab = 'add' | 'discounts';

export function ServicesPage() {
  const { services, groupedServices: allGrouped, refreshServices } = useServices();
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const managerPanelRef = useRef<HTMLDivElement | null>(null);

  const [selectedCategory, setSelectedCategory] = useState<ServiceCategory | 'All'>('All');
  const [query, setQuery] = useState('');

  // Owner Services Manager (shares the exact same GALLERY_PASSWORD as GalleryPage)
  const [managerToken, setManagerToken] = useState<string | null>(null);
  const [showLockModal, setShowLockModal] = useState(false);
  const [galleryPassword, setGalleryPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [unlocking, setUnlocking] = useState(false);
  const [unlockError, setUnlockError] = useState('');
  const [managerTab, setManagerTab] = useState<ManagerTab>('add');

  // Add Extra Service form
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState<ServiceCategory>('Makeup');
  const [newPrice, setNewPrice] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newDiscountPct, setNewDiscountPct] = useState('');
  const [newDiscountLabel, setNewDiscountLabel] = useState('');
  const [savingNew, setSavingNew] = useState(false);

  // Discount manager search & editing
  const [discountSearch, setDiscountSearch] = useState('');
  const [editingService, setEditingService] = useState<StudioService | null>(null);
  const [editDiscountPct, setEditDiscountPct] = useState('');
  const [editDiscountLabel, setEditDiscountLabel] = useState('');
  const [savingDiscount, setSavingDiscount] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const grouped = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allGrouped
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
            service.category.toLowerCase().includes(q) ||
            (service.discountLabel || '').toLowerCase().includes(q)
          );
        }),
      }))
      .filter((group) => group.services.length > 0);
  }, [allGrouped, selectedCategory, query]);

  const totalShown = useMemo(
    () => grouped.reduce((sum, group) => sum + group.services.length, 0),
    [grouped]
  );

  const discountedCount = useMemo(
    () => services.filter((s) => (s.discountPercent || 0) > 0).length,
    [services]
  );

  const discountMatches = useMemo(() => {
    const q = discountSearch.trim().toLowerCase();
    const list = q
      ? services.filter(
          (s) =>
            s.name.toLowerCase().includes(q) ||
            s.category.toLowerCase().includes(q) ||
            (s.discountLabel || '').toLowerCase().includes(q)
        )
      : [...services].sort((a, b) => {
          const aScore = (a.isCustom ? 2 : 0) + ((a.discountPercent || 0) > 0 ? 1 : 0);
          const bScore = (b.isCustom ? 2 : 0) + ((b.discountPercent || 0) > 0 ? 1 : 0);
          return bScore - aScore || a.number - b.number;
        });
    return list.slice(0, 30);
  }, [services, discountSearch]);

  useEffect(() => {
    if (searchParams.get('manage') === '1') {
      if (!managerToken) {
        setUnlockError('');
        setGalleryPassword('');
        setShowLockModal(true);
      }
      const next = new URLSearchParams(searchParams);
      next.delete('manage');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams, managerToken]);

  const handleOpenManager = () => {
    if (managerToken) {
      setManagerToken(null);
      setEditingService(null);
      showToast('Services Manager locked.', 'info');
      return;
    }
    setUnlockError('');
    setGalleryPassword('');
    setShowLockModal(true);
  };

  const handleUnlockSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!galleryPassword) return;
    setUnlocking(true);
    setUnlockError('');
    try {
      const token = await unlockServicesManager(galleryPassword);
      setManagerToken(token);
      setShowLockModal(false);
      setGalleryPassword('');
      showToast('Services Manager unlocked!', 'success');
      setTimeout(() => {
        managerPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 120);
    } catch (err) {
      setUnlockError(
        err instanceof Error ? err.message : 'Incorrect Gallery Password.'
      );
    } finally {
      setUnlocking(false);
    }
  };

  const handleAuthExpiry = () => {
    setManagerToken(null);
    setEditingService(null);
    showToast('Lock expired. Please enter your Gallery Password again.', 'error');
  };

  const handleAddService = async (e: FormEvent) => {
    e.preventDefault();
    if (!managerToken) return;
    const priceNum = Math.round(Number(newPrice));
    const pctNum = newDiscountPct ? Math.round(Number(newDiscountPct)) : 0;

    if (newName.trim().length < 2) {
      showToast('Please enter a valid service name.', 'error');
      return;
    }
    if (!Number.isFinite(priceNum) || priceNum <= 0) {
      showToast('Please enter a valid price in ₹.', 'error');
      return;
    }
    if (pctNum < 0 || pctNum > 90) {
      showToast('Discount must be between 0% and 90%.', 'error');
      return;
    }

    setSavingNew(true);
    try {
      await addCustomServiceApi({
        token: managerToken,
        name: newName.trim(),
        category: newCategory,
        price: priceNum,
        description: newDescription.trim(),
        discountPercent: pctNum,
        discountLabel: newDiscountLabel.trim(),
      });
      await refreshServices();
      setNewName('');
      setNewPrice('');
      setNewDescription('');
      setNewDiscountPct('');
      setNewDiscountLabel('');
      showToast('New service added & live on booking page!', 'success');
    } catch (err) {
      const e2 = err as Error & { unauthorized?: boolean };
      if (e2.unauthorized) {
        handleAuthExpiry();
      } else {
        showToast(e2.message || 'Unable to add service.', 'error');
      }
    } finally {
      setSavingNew(false);
    }
  };

  const startEditDiscount = (service: StudioService) => {
    setEditingService(service);
    setEditDiscountPct(service.discountPercent ? String(service.discountPercent) : '');
    setEditDiscountLabel(service.discountLabel || '');
  };

  const handleSaveDiscount = async (service: StudioService, clear = false) => {
    if (!managerToken) return;
    const pct = clear ? 0 : Math.round(Number(editDiscountPct || 0));
    if (!clear && (!Number.isFinite(pct) || pct < 0 || pct > 90)) {
      showToast('Discount must be between 0% and 90%.', 'error');
      return;
    }
    setSavingDiscount(true);
    try {
      await updateServiceDiscountApi({
        token: managerToken,
        id: service.id,
        isCustom: service.isCustom,
        discountPercent: pct,
        discountLabel: clear ? '' : editDiscountLabel.trim(),
      });
      await refreshServices();
      setEditingService(null);
      showToast(
        clear ? `Discount removed from ${service.name}.` : `Offer saved on ${service.name}!`,
        'success'
      );
    } catch (err) {
      const e2 = err as Error & { unauthorized?: boolean };
      if (e2.unauthorized) {
        handleAuthExpiry();
      } else {
        showToast(e2.message || 'Unable to update discount.', 'error');
      }
    } finally {
      setSavingDiscount(false);
    }
  };

  const handleDeleteCustom = async (service: StudioService) => {
    if (!managerToken || !service.isCustom) return;
    setDeletingId(service.id);
    try {
      await deleteCustomServiceApi(managerToken, service.id);
      await refreshServices();
      if (editingService?.id === service.id) setEditingService(null);
      showToast('Extra service removed.', 'info');
    } catch (err) {
      const e2 = err as Error & { unauthorized?: boolean };
      if (e2.unauthorized) {
        handleAuthExpiry();
      } else {
        showToast(e2.message || 'Unable to delete service.', 'error');
      }
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="bg-[#FAF7F2] min-h-[80vh]">
      {/* Page header */}
      <section className="bg-gradient-to-b from-[#F9F1F2] via-[#FAF7F2] to-[#FAF7F2] border-b border-[#E5D5C5]">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="max-w-7xl mx-auto px-5 sm:px-8 py-14 sm:py-16"
        >
          <div className="flex items-center gap-2.5 mb-3">
            <span className="w-6 h-px bg-[#B08D57]" />
            <p className="text-xs font-medium tracking-[0.16em] uppercase text-[#A68246]">
              Full Studio Menu
            </p>
          </div>
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div>
              <h1 className="font-serif text-4xl sm:text-5xl font-semibold text-[#241C1B] mb-3">
                Services &amp; Pricing
              </h1>
              <p className="text-sm sm:text-base text-[#5F4F4D] max-w-2xl leading-relaxed">
                Explore all {services.length} services across 8 categories with transparent
                starting rates. Final pricing may vary slightly by hair length, product choice, or
                custom styling.
              </p>
              {discountedCount > 0 && (
                <p className="inline-flex items-center gap-1.5 mt-3 px-3 py-1 rounded border border-[#C7A76C] bg-[#FDFBF6] text-xs font-semibold text-[#6E2937]">
                  <Tag className="w-3.5 h-3.5 text-[#A68246]" />
                  <span>
                    {discountedCount} {discountedCount === 1 ? 'service has' : 'services have'}{' '}
                    active studio discount right now
                  </span>
                </p>
              )}
            </div>
            <Link
              to="/booking"
              className="inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-medium text-white bg-[#8C3949] rounded-md hover:bg-[#6E2937] transition-colors whitespace-nowrap shrink-0 shadow-xs"
            >
              <span>Book Appointment</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </motion.div>
      </section>

      {/* Outstation Marriage Callout */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 pt-8">
        <div className="bg-[#F9F1F2] border border-[#E5D5C5] rounded-xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="inline-flex items-center gap-1.5 text-[11px] font-medium tracking-[0.14em] uppercase text-[#A68246]">
              <Navigation className="w-3.5 h-3.5" />
              <span>Outstation &amp; Destination Marriage Travel</span>
            </p>
            <h2 className="font-serif text-xl sm:text-2xl font-semibold text-[#241C1B]">
              Need Makeup Team at Your Marriage Venue Outside Godhra?
            </h2>
            <p className="text-xs sm:text-sm text-[#5F4F4D]">
              Select your destination city, distance zone, ceremonies, and total family looks in
              our dedicated Long-Distance Marriage booking flow.
            </p>
          </div>
          <Link
            to="/booking?mode=outstation"
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-medium text-white bg-[#8C3949] rounded-md hover:bg-[#6E2937] transition-colors whitespace-nowrap shrink-0"
          >
            <span>Book Outstation Makeup</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>

      {/* Filter & search controls */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 pt-8 pb-12">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-6 border-b border-[#E7DCD6]">
          <div className="relative w-full lg:w-80">
            <Search className="w-4 h-4 text-[#8C7A77] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search facial, keratin, nail, beard..."
              aria-label="Search studio services"
              className="w-full pl-10 pr-9 py-2.5 text-sm bg-white border border-[#E7DCD6] rounded-md text-[#241C1B] placeholder:text-[#968683] focus:outline-none focus:border-[#8C3949]"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#5F4F4D] hover:text-[#241C1B]"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <p className="text-xs text-[#5F4F4D] tabular-nums whitespace-nowrap">
            Showing {totalShown} of {services.length} services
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
                ? 'bg-[#8C3949] text-white shadow-2xs'
                : 'bg-white border border-[#E7DCD6] text-[#5F4F4D] hover:text-[#241C1B] hover:border-[#C7A76C] hover:bg-[#F9F1F2]'
            }`}
          >
            All ({services.length})
          </button>
          {SERVICE_CATEGORIES.map((category) => {
            const count = services.filter((s) => s.category === category).length;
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
                    ? 'bg-[#8C3949] text-white shadow-2xs'
                    : 'bg-white border border-[#E7DCD6] text-[#5F4F4D] hover:text-[#241C1B] hover:border-[#C7A76C] hover:bg-[#F9F1F2]'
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
            <h2 className="font-serif text-2xl font-semibold text-[#241C1B] mb-2">
              No matching services found
            </h2>
            <p className="text-sm text-[#5F4F4D] mb-6">
              Try a different search term or reset your category filter.
            </p>
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setSelectedCategory('All');
              }}
              className="px-5 py-2.5 text-sm font-medium text-white bg-[#8C3949] rounded-md hover:bg-[#6E2937] transition-colors cursor-pointer"
            >
              Show All {services.length} Services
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
                  <div className="flex items-center gap-3">
                    <span className="w-5 h-px bg-[#B08D57]" />
                    <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#241C1B]">
                      {group.category}
                    </h2>
                  </div>
                  <span className="text-xs text-[#5F4F4D] tabular-nums whitespace-nowrap">
                    {group.services.length}{' '}
                    {group.services.length === 1 ? 'service' : 'services'}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4">
                  {group.services.map((service) => {
                    const hasDiscount =
                      (service.discountPercent || 0) > 0 &&
                      Boolean(service.originalPrice && service.originalPrice > service.price);
                    return (
                      <motion.div
                        key={service.id}
                        whileHover={{ y: -2 }}
                        transition={{ duration: 0.18 }}
                        className={`flex flex-col sm:flex-row sm:items-start justify-between gap-3 bg-white border rounded-xl px-5 py-4 hover:shadow-sm transition-all duration-200 ${
                          hasDiscount
                            ? 'border-[#C7A76C] bg-[#FFFDF9]'
                            : 'border-[#E7DCD6] hover:border-[#C7A76C]'
                        }`}
                      >
                        <div className="flex-1 min-w-0">
                          <div className="flex flex-wrap items-baseline gap-2 mb-1">
                            <span className="text-xs font-medium text-[#B08D57] tabular-nums shrink-0">
                              {String(service.number).padStart(2, '0')}.
                            </span>
                            <h3 className="font-serif text-base font-semibold text-[#241C1B] leading-snug">
                              {service.name}
                            </h3>
                            {service.isCustom && (
                              <span className="text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#F5EAEB] border border-[#E5D5C5] text-[#6E2937]">
                                New
                              </span>
                            )}
                            {hasDiscount && (
                              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-[#6E2937] text-[#F3E5C8]">
                                {service.discountLabel
                                  ? `${service.discountLabel} · ${service.discountPercent}% OFF`
                                  : `${service.discountPercent}% OFF`}
                              </span>
                            )}
                          </div>
                          <p className="text-xs sm:text-sm text-[#5F4F4D] leading-relaxed pl-6">
                            {service.description}
                          </p>
                        </div>

                        <div className="pl-6 sm:pl-0 sm:text-right flex sm:flex-col items-center sm:items-end justify-between gap-1.5 shrink-0">
                          <div className="text-right">
                            {hasDiscount && service.originalPrice && (
                              <span className="block text-[11px] text-[#8C7A77] line-through tabular-nums">
                                {formatINR(service.originalPrice)}
                              </span>
                            )}
                            <span
                              className={`text-sm font-semibold tabular-nums whitespace-nowrap ${
                                hasDiscount ? 'text-[#6E2937]' : 'text-[#241C1B]'
                              }`}
                            >
                              {formatINR(service.price)} onwards
                            </span>
                          </div>
                          <Link
                            to={`/booking?service=${encodeURIComponent(service.id)}`}
                            className="text-xs font-medium text-[#8C3949] hover:text-[#6E2937] underline underline-offset-2 whitespace-nowrap"
                          >
                            Book
                          </Link>
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </section>

      {/* Owner Services Manager Panel (appears after unlocking with Gallery Password) */}
      <div ref={managerPanelRef} className="max-w-7xl mx-auto px-5 sm:px-8">
        <AnimatePresence>
          {managerToken && (
            <motion.section
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
              className="mb-10 bg-white border border-[#C7A76C] rounded-xl p-6 sm:p-8 shadow-sm space-y-6"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#EFE6E3] pb-4">
                <div>
                  <p className="text-[11px] font-medium tracking-[0.14em] uppercase text-[#A68246]">
                    Studio Services Manager Unlocked
                  </p>
                  <h2 className="font-serif text-2xl font-semibold text-[#241C1B]">
                    Add Extra Services &amp; Set Discounts
                  </h2>
                  <p className="text-xs text-[#5F4F4D] mt-0.5">
                    Changes go live instantly on both Services &amp; Pricing and the Booking page.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 self-start">
                  <div className="inline-flex p-1 bg-[#FAF7F2] border border-[#E7DCD6] rounded-md">
                    <button
                      type="button"
                      onClick={() => setManagerTab('add')}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer ${
                        managerTab === 'add'
                          ? 'bg-[#8C3949] text-white'
                          : 'text-[#5F4F4D] hover:text-[#241C1B]'
                      }`}
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Service</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setManagerTab('discounts')}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer ${
                        managerTab === 'discounts'
                          ? 'bg-[#8C3949] text-white'
                          : 'text-[#5F4F4D] hover:text-[#241C1B]'
                      }`}
                    >
                      <Tag className="w-3.5 h-3.5" />
                      <span>Discounts ({discountedCount})</span>
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={handleOpenManager}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-[#C7A76C] bg-[#181312] text-[#D9B97D] hover:bg-[#2A201E] transition-colors cursor-pointer"
                  >
                    <Unlock className="w-3.5 h-3.5" />
                    <span>Lock</span>
                  </button>
                </div>
              </div>

              {managerTab === 'add' ? (
                <form onSubmit={handleAddService} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    <div>
                      <label
                        htmlFor="svc-new-name"
                        className="block text-xs font-medium text-[#241C1B] mb-1.5"
                      >
                        Service Name *
                      </label>
                      <input
                        id="svc-new-name"
                        type="text"
                        required
                        maxLength={100}
                        value={newName}
                        onChange={(e) => setNewName(e.target.value)}
                        placeholder="e.g. Hydra Glass Facial Combo"
                        className="w-full px-3.5 py-2.5 text-sm bg-[#FAF7F2] border border-[#E7DCD6] rounded-md text-[#241C1B] focus:outline-none focus:border-[#8C3949]"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="svc-new-category"
                        className="block text-xs font-medium text-[#241C1B] mb-1.5"
                      >
                        Category *
                      </label>
                      <select
                        id="svc-new-category"
                        value={newCategory}
                        onChange={(e) => setNewCategory(e.target.value as ServiceCategory)}
                        className="w-full px-3.5 py-2.5 text-sm bg-[#FAF7F2] border border-[#E7DCD6] rounded-md text-[#241C1B] focus:outline-none focus:border-[#8C3949]"
                      >
                        {SERVICE_CATEGORIES.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label
                        htmlFor="svc-new-price"
                        className="block text-xs font-medium text-[#241C1B] mb-1.5"
                      >
                        Starting Price (₹) *
                      </label>
                      <input
                        id="svc-new-price"
                        type="number"
                        required
                        min={1}
                        max={500000}
                        value={newPrice}
                        onChange={(e) => setNewPrice(e.target.value)}
                        placeholder="e.g. 1500"
                        className="w-full px-3.5 py-2.5 text-sm bg-[#FAF7F2] border border-[#E7DCD6] rounded-md text-[#241C1B] focus:outline-none focus:border-[#8C3949]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    <div className="sm:col-span-2 lg:col-span-1">
                      <label
                        htmlFor="svc-new-desc"
                        className="block text-xs font-medium text-[#241C1B] mb-1.5"
                      >
                        Short Description
                      </label>
                      <input
                        id="svc-new-desc"
                        type="text"
                        maxLength={260}
                        value={newDescription}
                        onChange={(e) => setNewDescription(e.target.value)}
                        placeholder="Optional short detail for clients"
                        className="w-full px-3.5 py-2.5 text-sm bg-[#FAF7F2] border border-[#E7DCD6] rounded-md text-[#241C1B] focus:outline-none focus:border-[#8C3949]"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="svc-new-pct"
                        className="block text-xs font-medium text-[#241C1B] mb-1.5"
                      >
                        Discount % (optional, 0–90)
                      </label>
                      <input
                        id="svc-new-pct"
                        type="number"
                        min={0}
                        max={90}
                        value={newDiscountPct}
                        onChange={(e) => setNewDiscountPct(e.target.value)}
                        placeholder="e.g. 15"
                        className="w-full px-3.5 py-2.5 text-sm bg-[#FAF7F2] border border-[#E7DCD6] rounded-md text-[#241C1B] focus:outline-none focus:border-[#8C3949]"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="svc-new-label"
                        className="block text-xs font-medium text-[#241C1B] mb-1.5"
                      >
                        Offer Label (optional)
                      </label>
                      <input
                        id="svc-new-label"
                        type="text"
                        maxLength={40}
                        value={newDiscountLabel}
                        onChange={(e) => setNewDiscountLabel(e.target.value)}
                        placeholder="e.g. Festive Offer"
                        className="w-full px-3.5 py-2.5 text-sm bg-[#FAF7F2] border border-[#E7DCD6] rounded-md text-[#241C1B] focus:outline-none focus:border-[#8C3949]"
                      />
                    </div>
                  </div>

                  {Number(newPrice) > 0 && Number(newDiscountPct) > 0 && (
                    <p className="text-xs text-[#6E2937] font-medium">
                      Live preview price:{' '}
                      <span className="line-through text-[#8C7A77] mr-1.5">
                        {formatINR(Number(newPrice))}
                      </span>
                      <strong>
                        {formatINR(
                          computeDiscountedPrice(Number(newPrice), Number(newDiscountPct))
                        )}
                      </strong>{' '}
                      ({Math.min(90, Math.round(Number(newDiscountPct)))}% OFF)
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={savingNew}
                    className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-medium text-white bg-[#8C3949] rounded-md hover:bg-[#6E2937] transition-colors disabled:opacity-60 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{savingNew ? 'Saving...' : 'Add Extra Service'}</span>
                  </button>
                </form>
              ) : (
                <div className="space-y-4">
                  <div className="relative max-w-md">
                    <Search className="w-4 h-4 text-[#8C7A77] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="search"
                      value={discountSearch}
                      onChange={(e) => setDiscountSearch(e.target.value)}
                      placeholder="Search any service to set or remove discount..."
                      className="w-full pl-10 pr-4 py-2.5 text-sm bg-[#FAF7F2] border border-[#E7DCD6] rounded-md text-[#241C1B] focus:outline-none focus:border-[#8C3949]"
                    />
                  </div>

                  <div className="max-h-[420px] overflow-y-auto divide-y divide-[#EFE6E3] border border-[#E7DCD6] rounded-lg">
                    {discountMatches.map((svc) => {
                      const isEditing = editingService?.id === svc.id;
                      const basePrice = svc.originalPrice || svc.price;
                      return (
                        <div key={svc.id} className="p-4 bg-white space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <p className="font-medium text-sm text-[#241C1B]">{svc.name}</p>
                                {svc.isCustom && (
                                  <span className="text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded bg-[#F5EAEB] text-[#6E2937]">
                                    Custom
                                  </span>
                                )}
                                {(svc.discountPercent || 0) > 0 && (
                                  <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-[#6E2937] text-[#F3E5C8]">
                                    {svc.discountPercent}% OFF
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-[#6E5C59] mt-0.5 tabular-nums">
                                {svc.category} ·{' '}
                                {svc.originalPrice ? (
                                  <>
                                    <span className="line-through mr-1">
                                      {formatINR(svc.originalPrice)}
                                    </span>
                                    <strong className="text-[#6E2937]">
                                      {formatINR(svc.price)}
                                    </strong>
                                  </>
                                ) : (
                                  <strong>{formatINR(svc.price)}</strong>
                                )}
                              </p>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() =>
                                  isEditing ? setEditingService(null) : startEditDiscount(svc)
                                }
                                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded border border-[#C7A76C] text-[#241C1B] hover:bg-[#FAF7F2] cursor-pointer"
                              >
                                <Tag className="w-3 h-3 text-[#A68246]" />
                                <span>{isEditing ? 'Close' : 'Set Offer'}</span>
                              </button>
                              {svc.isCustom && (
                                <button
                                  type="button"
                                  disabled={deletingId === svc.id}
                                  onClick={() => handleDeleteCustom(svc)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded border border-[#E6C5CB] text-[#8C3949] hover:bg-[#FDF4F5] disabled:opacity-50 cursor-pointer"
                                  aria-label={`Delete ${svc.name}`}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>

                          {isEditing && (
                            <div className="flex flex-wrap items-end gap-3 pt-2 border-t border-[#F4ECE7]">
                              <div className="w-28">
                                <label className="block text-[11px] font-medium text-[#5F4F4D] mb-1">
                                  Discount %
                                </label>
                                <input
                                  type="number"
                                  min={0}
                                  max={90}
                                  value={editDiscountPct}
                                  onChange={(e) => setEditDiscountPct(e.target.value)}
                                  placeholder="20"
                                  className="w-full px-3 py-1.5 text-sm bg-[#FAF7F2] border border-[#E7DCD6] rounded-md text-[#241C1B]"
                                />
                              </div>
                              <div className="flex-1 min-w-[160px]">
                                <label className="block text-[11px] font-medium text-[#5F4F4D] mb-1">
                                  Offer Label (optional)
                                </label>
                                <input
                                  type="text"
                                  maxLength={40}
                                  value={editDiscountLabel}
                                  onChange={(e) => setEditDiscountLabel(e.target.value)}
                                  placeholder="Festive Offer"
                                  className="w-full px-3 py-1.5 text-sm bg-[#FAF7F2] border border-[#E7DCD6] rounded-md text-[#241C1B]"
                                />
                              </div>
                              <div className="text-xs text-[#6E2937] font-medium pb-2 tabular-nums">
                                New Price:{' '}
                                {formatINR(
                                  computeDiscountedPrice(
                                    basePrice,
                                    Math.max(0, Math.round(Number(editDiscountPct || 0)))
                                  )
                                )}
                              </div>
                              <button
                                type="button"
                                disabled={savingDiscount}
                                onClick={() => handleSaveDiscount(svc, false)}
                                className="inline-flex items-center gap-1 px-4 py-2 text-xs font-medium text-white bg-[#8C3949] rounded-md hover:bg-[#6E2937] disabled:opacity-60 cursor-pointer"
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>{savingDiscount ? 'Saving...' : 'Save'}</span>
                              </button>
                              {(svc.discountPercent || 0) > 0 && (
                                <button
                                  type="button"
                                  disabled={savingDiscount}
                                  onClick={() => handleSaveDiscount(svc, true)}
                                  className="px-3 py-2 text-xs font-medium text-[#5F4F4D] border border-[#E7DCD6] rounded-md hover:bg-[#FAF7F2] disabled:opacity-60 cursor-pointer"
                                >
                                  Remove Offer
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </motion.section>
          )}
        </AnimatePresence>
      </div>

      {/* Password Modal (same Gallery Password — opened from Footer owner link) */}
      <AnimatePresence>
        {showLockModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowLockModal(false)}
            className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              onClick={(e) => e.stopPropagation()}
              className="relative max-w-md w-full bg-[#221B1A] border border-[#C7A76C]/50 rounded-xl p-7 text-[#FAF7F2] shadow-2xl space-y-5"
            >
              <button
                type="button"
                onClick={() => setShowLockModal(false)}
                aria-label="Close password modal"
                className="absolute top-3.5 right-3.5 p-1.5 rounded text-[#CEC2BE] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="text-center space-y-2">
                <div className="w-12 h-12 rounded-xl bg-[#181312] border border-[#C7A76C] mx-auto flex items-center justify-center text-[#D9B97D]">
                  <Lock className="w-5 h-5" />
                </div>
                <h2 className="font-serif text-2xl font-semibold text-[#FAF7F2]">
                  Manage Services &amp; Offers
                </h2>
                <p className="text-xs text-[#CEC2BE] leading-relaxed">
                  Enter your same Gallery Password to add extra services or apply discounts.
                </p>
              </div>

              {unlockError && (
                <div
                  role="alert"
                  className="rounded-md border border-[#E6C5CB]/40 bg-[#4A1C24] px-3.5 py-2.5 text-xs text-[#FADBD8]"
                >
                  {unlockError}
                </div>
              )}

              <form onSubmit={handleUnlockSubmit} className="space-y-4">
                <div>
                  <label
                    htmlFor="services-lock-password"
                    className="block text-xs font-medium text-[#E5D5C5] mb-1.5"
                  >
                    Gallery Password
                  </label>
                  <div className="relative">
                    <input
                      id="services-lock-password"
                      type={showPass ? 'text' : 'password'}
                      required
                      autoFocus
                      autoComplete="current-password"
                      value={galleryPassword}
                      onChange={(e) => setGalleryPassword(e.target.value)}
                      placeholder="Enter your gallery password"
                      className="w-full pl-3.5 pr-10 py-2.5 text-sm rounded-md border border-[#C7A76C]/35 bg-[#181312] text-[#FAF7F2] focus:outline-none focus:border-[#D9B97D]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPass((p) => !p)}
                      aria-label={showPass ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#CEC2BE] hover:text-white cursor-pointer"
                    >
                      {showPass ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={unlocking}
                  className="w-full py-2.5 px-5 text-sm font-semibold text-[#181312] bg-[#D9B97D] rounded-md hover:bg-[#C7A76C] transition-colors disabled:opacity-60 cursor-pointer"
                >
                  {unlocking ? 'Verifying...' : 'Unlock Services Manager'}
                </button>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
