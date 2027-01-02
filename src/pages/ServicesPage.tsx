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
  Pencil,
  RotateCcw,
} from 'lucide-react';
import { formatINR } from '../lib/constants';
import { SERVICE_CATEGORIES, ServiceCategory, StudioService } from '../lib/services';
import { useServices } from '../contexts/ServicesContext';
import { useToast } from '../contexts/ToastContext';
import {
  addCustomServiceApi,
  computeDiscountedPrice,
  deleteAnyServiceApi,
  restoreServiceApi,
  unlockServicesManager,
  updateServiceDiscountApi,
} from '../lib/servicesManager';

type ManagerTab = 'add' | 'manage';
type ManageFilter = 'all' | 'offers' | 'edited' | 'custom' | 'hidden';

export function ServicesPage() {
  const { services, hiddenServices, groupedServices: allGrouped, refreshServices } = useServices();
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
  const [managerTab, setManagerTab] = useState<ManagerTab>('manage');
  const [manageFilter, setManageFilter] = useState<ManageFilter>('all');

  // Add Extra Service form
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState<ServiceCategory>('Makeup');
  const [newPrice, setNewPrice] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newDiscountPct, setNewDiscountPct] = useState('');
  const [newDiscountLabel, setNewDiscountLabel] = useState('');
  const [savingNew, setSavingNew] = useState(false);

  // Price, Discount & Delete editing (supports ANY service)
  const [discountSearch, setDiscountSearch] = useState('');
  const [editingService, setEditingService] = useState<StudioService | null>(null);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editBasePrice, setEditBasePrice] = useState('');
  const [editDiscountPct, setEditDiscountPct] = useState('');
  const [editDiscountLabel, setEditDiscountLabel] = useState('');
  const [savingDiscount, setSavingDiscount] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<StudioService | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [restoringId, setRestoringId] = useState<string | null>(null);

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

  const editedPriceCount = useMemo(
    () => services.filter((s) => Boolean(s.hasPriceOverride)).length,
    [services]
  );

  const customCount = useMemo(
    () => services.filter((s) => Boolean(s.isCustom)).length,
    [services]
  );

  const discountMatches = useMemo(() => {
    const q = discountSearch.trim().toLowerCase();
    const baseList = manageFilter === 'hidden' ? hiddenServices : services;
    const filtered = baseList.filter((s) => {
      if (manageFilter === 'offers' && (s.discountPercent || 0) <= 0) return false;
      if (manageFilter === 'edited' && !s.hasPriceOverride) return false;
      if (manageFilter === 'custom' && !s.isCustom) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q) ||
        (s.discountLabel || '').toLowerCase().includes(q)
      );
    });
    const sorted = [...filtered].sort((a, b) => {
      const aScore =
        (a.isCustom ? 3 : 0) +
        (a.hasPriceOverride ? 2 : 0) +
        ((a.discountPercent || 0) > 0 ? 1 : 0);
      const bScore =
        (b.isCustom ? 3 : 0) +
        (b.hasPriceOverride ? 2 : 0) +
        ((b.discountPercent || 0) > 0 ? 1 : 0);
      return bScore - aScore || a.number - b.number;
    });
    return q || manageFilter !== 'all' ? sorted : sorted.slice(0, 40);
  }, [services, hiddenServices, discountSearch, manageFilter]);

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
      setShowEditModal(false);
      setDeleteTarget(null);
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
    setShowEditModal(false);
    setDeleteTarget(null);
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

  const startEditService = (service: StudioService, openInModal = false) => {
    const currentBase = service.originalPrice || service.price;
    setEditingService(service);
    setEditBasePrice(String(currentBase));
    setEditDiscountPct(service.discountPercent ? String(service.discountPercent) : '');
    setEditDiscountLabel(service.discountLabel || '');
    setShowEditModal(openInModal);
  };

  const closeEditor = () => {
    setEditingService(null);
    setShowEditModal(false);
  };

  const handleSaveServiceChanges = async (
    service: StudioService,
    options?: { clearOffer?: boolean; resetPrice?: boolean }
  ) => {
    if (!managerToken) return;
    const clearOffer = Boolean(options?.clearOffer);
    const resetPrice = Boolean(options?.resetPrice);

    const baseNum = resetPrice ? 0 : Math.round(Number(editBasePrice));
    const pct = clearOffer ? 0 : Math.round(Number(editDiscountPct || 0));

    if (!resetPrice && (!Number.isFinite(baseNum) || baseNum <= 0 || baseNum > 500000)) {
      showToast('Please enter a valid price between ₹1 and ₹5,00,000.', 'error');
      return;
    }
    if (!clearOffer && (!Number.isFinite(pct) || pct < 0 || pct > 90)) {
      showToast('Discount must be between 0% and 90%.', 'error');
      return;
    }

    setSavingDiscount(true);
    try {
      await updateServiceDiscountApi({
        token: managerToken,
        id: service.id,
        isCustom: service.isCustom,
        basePrice: resetPrice ? undefined : baseNum,
        resetBasePrice: resetPrice,
        discountPercent: pct,
        discountLabel: clearOffer ? '' : editDiscountLabel.trim(),
      });
      await refreshServices();
      closeEditor();
      if (resetPrice) {
        showToast(`Price reset to default for ${service.name}.`, 'success');
      } else if (clearOffer) {
        showToast(`Discount removed from ${service.name}.`, 'success');
      } else {
        showToast(`Updated ${service.name} successfully!`, 'success');
      }
    } catch (err) {
      const e2 = err as Error & { unauthorized?: boolean };
      if (e2.unauthorized) {
        setShowEditModal(false);
        handleAuthExpiry();
      } else {
        showToast(e2.message || 'Unable to update service.', 'error');
      }
    } finally {
      setSavingDiscount(false);
    }
  };

  const handleConfirmDeleteService = async () => {
    if (!managerToken || !deleteTarget) return;
    const target = deleteTarget;
    setDeletingId(target.id);
    try {
      const mode = await deleteAnyServiceApi(managerToken, target.id, target.isCustom);
      await refreshServices();
      if (editingService?.id === target.id) closeEditor();
      setDeleteTarget(null);
      showToast(
        mode === 'deleted'
          ? `Deleted "${target.name}".`
          : `Removed "${target.name}" from menu (can be restored in Hidden tab).`,
        'info'
      );
    } catch (err) {
      const e2 = err as Error & { unauthorized?: boolean };
      if (e2.unauthorized) {
        setDeleteTarget(null);
        handleAuthExpiry();
      } else {
        showToast(e2.message || 'Unable to delete service.', 'error');
      }
    } finally {
      setDeletingId(null);
    }
  };

  const handleRestoreService = async (service: StudioService) => {
    if (!managerToken) return;
    setRestoringId(service.id);
    try {
      await restoreServiceApi(managerToken, service.id);
      await refreshServices();
      showToast(`Restored "${service.name}" back to the menu!`, 'success');
    } catch (err) {
      const e2 = err as Error & { unauthorized?: boolean };
      if (e2.unauthorized) {
        handleAuthExpiry();
      } else {
        showToast(e2.message || 'Unable to restore service.', 'error');
      }
    } finally {
      setRestoringId(null);
    }
  };

  return (
    <div className="salon-bg-silk min-h-[80vh] text-[#231A1A]">
      {/* Clean Architectural Header */}
      <section className="salon-hero-glow border-b border-[#EAE0D7]">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="max-w-[1600px] mx-auto px-5 sm:px-8 lg:px-12 xl:px-16 py-14 sm:py-20"
        >
          <p className="text-sm font-semibold text-[#875F1E] mb-3">
            Full Studio Menu · {services.length} Curated Services
          </p>
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div>
              <h1 className="font-serif text-4xl sm:text-6xl font-semibold tracking-tight text-[#181110] mb-3 leading-tight">
                Services &amp; <em className="italic font-medium text-[#681E31]">Pricing</em>
              </h1>
              <p className="text-base sm:text-[17px] text-[#463835] max-w-2xl leading-relaxed">
                Explore {services.length} treatments across {SERVICE_CATEGORIES.length} categories
                with transparent starting rates. Final pricing may vary slightly by hair length,
                product choice, or custom styling.
              </p>
              {discountedCount > 0 && (
                <p className="inline-flex items-center gap-2 mt-3 text-sm font-semibold text-[#681E31]">
                  <Tag className="w-4 h-4 text-[#A67C37]" />
                  <span>
                    {discountedCount} {discountedCount === 1 ? 'service has' : 'services have'}{' '}
                    an active studio discount right now
                  </span>
                </p>
              )}
            </div>
            <Link
              to="/booking"
              className="inline-flex items-center justify-center gap-2 px-7 py-3.5 text-[15px] font-semibold text-white bg-[#681E31] rounded-full hover:bg-[#4B1423] active:scale-[0.98] transition-all whitespace-nowrap shrink-0"
            >
              <span>Book Appointment</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </motion.div>
      </section>

      {/* Outstation Marriage Callout (Price-Free) */}
      <section className="max-w-[1600px] mx-auto px-5 sm:px-8 lg:px-12 xl:px-16 pt-10">
        <div className="salon-bg-plum rounded-2xl text-white p-7 sm:p-10 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="space-y-1.5">
            <p className="inline-flex items-center gap-2 text-sm font-medium text-[#F1D59D]">
              <Navigation className="w-4 h-4" />
              <span>Outstation &amp; Destination Weddings</span>
            </p>
            <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-white">
              Need our makeup team at a wedding venue outside Godhra?
            </h2>
          </div>
          <Link
            to="/booking?mode=outstation"
            className="inline-flex items-center justify-center gap-2 px-7 py-3 text-[15px] font-semibold text-[#181110] bg-[#F4DFB6] rounded-full hover:bg-white active:scale-[0.98] transition-all whitespace-nowrap shrink-0"
          >
            <span>Outstation Booking</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {/* Owner Mode Quick Bar (visible only when unlocked) */}
        {managerToken && (
          <div className="mt-6 rounded-xl border border-[#C7A76C] bg-[#221B1A] text-[#FAF7F2] px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 shadow-sm">
            <div className="flex items-center gap-2.5 text-sm">
              <Unlock className="w-4 h-4 text-[#D9B97D] shrink-0" />
              <span>
                <strong className="text-[#F1D59D]">Owner Edit Mode On:</strong> Tap{' '}
                <strong>Edit</strong> or <strong>Delete</strong> on any service card below, or open
                the Manager panel.
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  managerPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                }
                className="px-3.5 py-1.5 text-xs font-semibold rounded-full bg-[#D9B97D] text-[#181312] hover:bg-[#E7CC98] cursor-pointer"
              >
                Open Manager
              </button>
              <button
                type="button"
                onClick={handleOpenManager}
                className="px-3.5 py-1.5 text-xs font-semibold rounded-full border border-[#C7A76C]/50 text-[#F1D59D] hover:bg-white/10 cursor-pointer"
              >
                Lock
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Filter & search controls */}
      <section className="max-w-[1600px] mx-auto px-5 sm:px-8 lg:px-12 xl:px-16 pt-10 pb-16">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5 pb-6 border-b border-[#E5D9CE]">
          <div className="relative w-full lg:w-96">
            <Search className="w-4 h-4 text-[#875F1E] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search facial, keratin, nail, beard..."
              aria-label="Search studio services"
              className="w-full pl-10 pr-9 py-3 text-[15px] bg-white border border-[#DED2C6] rounded-full text-[#181110] placeholder:text-[#827069] focus:outline-none focus:border-[#681E31]"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[#5A4843] hover:text-[#181110] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <p className="text-sm text-[#5A4843] tabular-nums whitespace-nowrap">
            Showing {totalShown} of {services.length} services
          </p>
        </div>

        {/* Category Filter Tabs */}
        <div
          role="tablist"
          aria-label="Filter services by category"
          className="flex flex-wrap gap-2 py-6 border-b border-[#E7DDD4]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={selectedCategory === 'All'}
            onClick={() => setSelectedCategory('All')}
            className={`px-4 py-2 rounded-full text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
              selectedCategory === 'All'
                ? 'bg-[#681E31] text-white font-semibold'
                : 'bg-white border border-[#E0D5C9] text-[#463835] hover:border-[#681E31] hover:text-[#181110]'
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
                className={`px-4 py-2 rounded-full text-sm font-medium transition-colors whitespace-nowrap cursor-pointer tabular-nums ${
                  active
                    ? 'bg-[#681E31] text-white font-semibold'
                    : 'bg-white border border-[#E0D5C9] text-[#463835] hover:border-[#681E31] hover:text-[#181110]'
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
              className="px-6 py-3 text-xs font-semibold tracking-[0.14em] uppercase text-[#FBF9F6] bg-[#171211] hover:bg-[#4D1724] transition-colors cursor-pointer"
            >
              Show All {services.length} Services
            </button>
          </div>
        ) : (
          <div className="divide-y divide-[#DDD2C5]">
            {grouped.map((group) => (
              <motion.div
                key={group.category}
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.06 }}
                transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
                className="py-14 first:pt-12"
              >
                <div className="flex items-baseline justify-between gap-4 mb-8">
                  <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#181110]">
                    {group.category}
                  </h2>
                  <span className="text-sm font-medium text-[#875F1E] tabular-nums whitespace-nowrap">
                    {group.services.length}{' '}
                    {group.services.length === 1 ? 'service' : 'services'}
                  </span>
                </div>

                {/* Spacious 3-Column Luxury Salon Cards */}
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                  {group.services.map((service) => {
                    const hasDiscount =
                      (service.discountPercent || 0) > 0 &&
                      Boolean(service.originalPrice && service.originalPrice > service.price);
                    return (
                      <article
                        key={service.id}
                        className="group salon-atelier-card border border-[#E7DDD4] rounded-2xl p-6 flex flex-col justify-between hover:border-[#C2A06B] hover:-translate-y-0.5"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-3 mb-2">
                            <span className="font-serif italic text-sm font-semibold text-[#A67C37] tabular-nums">
                              No. {String(service.number).padStart(2, '0')}
                              {service.isCustom ? ' · New' : ''}
                            </span>
                            {hasDiscount && (
                              <span className="text-xs font-bold text-[#681E31] shrink-0">
                                {service.discountLabel
                                  ? `${service.discountLabel} (${service.discountPercent}% Off)`
                                  : `${service.discountPercent}% Off`}
                              </span>
                            )}
                          </div>
                          <h3 className="font-serif text-[23px] font-semibold text-[#181110] leading-snug group-hover:text-[#681E31] transition-colors">
                            {service.name}
                          </h3>
                          <p className="text-[14.5px] text-[#4F403C] leading-relaxed mt-2 mb-6">
                            {service.description}
                          </p>
                        </div>

                        <div className="pt-4 border-t border-[#EEE6DE] flex flex-wrap items-center justify-between gap-3">
                          <div className="tabular-nums flex items-baseline gap-2">
                            <span
                              className={`text-xl font-bold whitespace-nowrap ${
                                hasDiscount ? 'text-[#681E31]' : 'text-[#181110]'
                              }`}
                            >
                              {formatINR(service.price)}
                            </span>
                            {hasDiscount && service.originalPrice && (
                              <span className="text-sm text-[#85726C] line-through">
                                {formatINR(service.originalPrice)}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5">
                            {managerToken && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => startEditService(service, true)}
                                  title={`Edit price or offer for ${service.name}`}
                                  aria-label={`Edit price for ${service.name}`}
                                  className="inline-flex items-center gap-1 px-2.5 py-2 rounded-full text-xs font-semibold border border-[#C7A76C] bg-[#FAF6EE] text-[#4B1423] hover:bg-[#F0E3CC] transition-colors cursor-pointer"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                  <span>Edit</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDeleteTarget(service)}
                                  title={`Delete ${service.name}`}
                                  aria-label={`Delete ${service.name}`}
                                  className="inline-flex items-center justify-center w-8 h-8 rounded-full border border-[#E6C5CB] bg-[#FFF7F8] text-[#8C3949] hover:bg-[#8C3949] hover:text-white transition-colors cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </>
                            )}
                            <Link
                              to={`/booking?service=${encodeURIComponent(service.id)}`}
                              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full text-sm font-semibold text-[#681E31] bg-[#F7ECEA] hover:bg-[#681E31] hover:text-white active:scale-[0.97] transition-all whitespace-nowrap"
                            >
                              <span>Book</span>
                              <ArrowRight className="w-3.5 h-3.5" />
                            </Link>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </section>

      {/* Owner Services Manager Panel (appears after unlocking with Gallery Password) */}
      <div ref={managerPanelRef} className="max-w-[1600px] mx-auto px-5 sm:px-8 lg:px-12 xl:px-16">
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
                    Add, Edit Prices, Offers &amp; Delete Services
                  </h2>
                  <p className="text-xs text-[#5F4F4D] mt-0.5">
                    Any price change, discount, new service, or deletion updates live on Services,
                    Booking, Invoices, and AI Help.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 self-start">
                  <div className="inline-flex p-1 bg-[#FAF7F2] border border-[#E7DCD6] rounded-md">
                    <button
                      type="button"
                      onClick={() => setManagerTab('manage')}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer ${
                        managerTab === 'manage'
                          ? 'bg-[#8C3949] text-white'
                          : 'text-[#5F4F4D] hover:text-[#241C1B]'
                      }`}
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>Prices &amp; Delete</span>
                    </button>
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
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    <div className="relative flex-1 max-w-md">
                      <Search className="w-4 h-4 text-[#8C7A77] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="search"
                        value={discountSearch}
                        onChange={(e) => setDiscountSearch(e.target.value)}
                        placeholder="Search any service to edit price, offer, or delete..."
                        className="w-full pl-10 pr-4 py-2.5 text-sm bg-[#FAF7F2] border border-[#E7DCD6] rounded-md text-[#241C1B] focus:outline-none focus:border-[#8C3949]"
                      />
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {(
                        [
                          { id: 'all', label: `All (${services.length})` },
                          { id: 'edited', label: `Edited Price (${editedPriceCount})` },
                          { id: 'offers', label: `Offers (${discountedCount})` },
                          { id: 'custom', label: `Custom (${customCount})` },
                          { id: 'hidden', label: `Hidden (${hiddenServices.length})` },
                        ] as const
                      ).map((chip) => (
                        <button
                          key={chip.id}
                          type="button"
                          onClick={() => {
                            setManageFilter(chip.id);
                            closeEditor();
                          }}
                          className={`px-3 py-1.5 text-xs font-medium rounded-full border transition-colors cursor-pointer ${
                            manageFilter === chip.id
                              ? 'bg-[#681E31] border-[#681E31] text-white'
                              : 'bg-[#FAF7F2] border-[#E7DCD6] text-[#5F4F4D] hover:border-[#C7A76C] hover:text-[#241C1B]'
                          }`}
                        >
                          {chip.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {discountMatches.length === 0 ? (
                    <div className="py-10 text-center text-sm text-[#6E5C59] border border-dashed border-[#DFD2C8] rounded-lg bg-[#FAF7F2]">
                      {manageFilter === 'hidden'
                        ? 'No hidden services right now. Built-in services you delete appear here and can be restored anytime.'
                        : 'No services match this filter or search.'}
                    </div>
                  ) : (
                    <div className="max-h-[480px] overflow-y-auto divide-y divide-[#EFE6E3] border border-[#E7DCD6] rounded-lg">
                      {discountMatches.map((svc) => {
                        const isHiddenView = manageFilter === 'hidden';
                        const isEditing = !showEditModal && editingService?.id === svc.id;
                        const previewBase = Math.max(0, Math.round(Number(editBasePrice || 0)));
                        const previewPct = Math.min(
                          90,
                          Math.max(0, Math.round(Number(editDiscountPct || 0)))
                        );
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
                                  {svc.hasPriceOverride && !isHiddenView && (
                                    <span className="text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded bg-[#F4EAD7] text-[#7D5618]">
                                      Price Edited
                                    </span>
                                  )}
                                  {(svc.discountPercent || 0) > 0 && !isHiddenView && (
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
                                  {svc.hasPriceOverride && svc.defaultPrice && (
                                    <span className="ml-2 text-[#8C7A77]">
                                      (Default {formatINR(svc.defaultPrice)})
                                    </span>
                                  )}
                                </p>
                              </div>

                              <div className="flex items-center gap-2 shrink-0">
                                {isHiddenView ? (
                                  <button
                                    type="button"
                                    disabled={restoringId === svc.id}
                                    onClick={() => handleRestoreService(svc)}
                                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded border border-emerald-600/40 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 disabled:opacity-50 cursor-pointer"
                                  >
                                    <RotateCcw className="w-3.5 h-3.5" />
                                    <span>{restoringId === svc.id ? 'Restoring...' : 'Restore'}</span>
                                  </button>
                                ) : (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        isEditing ? closeEditor() : startEditService(svc, false)
                                      }
                                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded border border-[#C7A76C] text-[#241C1B] hover:bg-[#FAF7F2] cursor-pointer"
                                    >
                                      <Pencil className="w-3 h-3 text-[#A68246]" />
                                      <span>{isEditing ? 'Close' : 'Edit Price / Offer'}</span>
                                    </button>
                                    <button
                                      type="button"
                                      disabled={deletingId === svc.id}
                                      onClick={() => setDeleteTarget(svc)}
                                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded border border-[#E6C5CB] text-[#8C3949] hover:bg-[#FDF4F5] disabled:opacity-50 cursor-pointer"
                                      aria-label={`Delete ${svc.name}`}
                                      title={`Delete ${svc.name}`}
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </>
                                )}
                              </div>
                            </div>

                            {isEditing && (
                              <div className="flex flex-wrap items-end gap-3 pt-3 border-t border-[#F4ECE7]">
                                <div className="w-32">
                                  <label className="block text-[11px] font-medium text-[#5F4F4D] mb-1">
                                    Base Price (₹)
                                  </label>
                                  <input
                                    type="number"
                                    min={1}
                                    max={500000}
                                    value={editBasePrice}
                                    onChange={(e) => setEditBasePrice(e.target.value)}
                                    className="w-full px-3 py-1.5 text-sm bg-[#FAF7F2] border border-[#E7DCD6] rounded-md text-[#241C1B]"
                                  />
                                </div>
                                <div className="w-24">
                                  <label className="block text-[11px] font-medium text-[#5F4F4D] mb-1">
                                    Discount %
                                  </label>
                                  <input
                                    type="number"
                                    min={0}
                                    max={90}
                                    value={editDiscountPct}
                                    onChange={(e) => setEditDiscountPct(e.target.value)}
                                    placeholder="0"
                                    className="w-full px-3 py-1.5 text-sm bg-[#FAF7F2] border border-[#E7DCD6] rounded-md text-[#241C1B]"
                                  />
                                </div>
                                <div className="flex-1 min-w-[150px]">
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
                                <div className="text-xs text-[#6E2937] font-semibold pb-2 tabular-nums">
                                  Final: {formatINR(computeDiscountedPrice(previewBase, previewPct))}
                                </div>
                                <button
                                  type="button"
                                  disabled={savingDiscount}
                                  onClick={() => handleSaveServiceChanges(svc)}
                                  className="inline-flex items-center gap-1 px-4 py-2 text-xs font-medium text-white bg-[#8C3949] rounded-md hover:bg-[#6E2937] disabled:opacity-60 cursor-pointer"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                  <span>{savingDiscount ? 'Saving...' : 'Save'}</span>
                                </button>
                                {(svc.discountPercent || 0) > 0 && (
                                  <button
                                    type="button"
                                    disabled={savingDiscount}
                                    onClick={() =>
                                      handleSaveServiceChanges(svc, { clearOffer: true })
                                    }
                                    className="px-3 py-2 text-xs font-medium text-[#5F4F4D] border border-[#E7DCD6] rounded-md hover:bg-[#FAF7F2] disabled:opacity-60 cursor-pointer"
                                  >
                                    Remove Offer
                                  </button>
                                )}
                                {!svc.isCustom && svc.hasPriceOverride && (
                                  <button
                                    type="button"
                                    disabled={savingDiscount}
                                    onClick={() =>
                                      handleSaveServiceChanges(svc, { resetPrice: true })
                                    }
                                    className="px-3 py-2 text-xs font-medium text-[#7D5618] border border-[#E5D3B3] bg-[#FAF6EE] rounded-md hover:bg-[#F1E5CF] disabled:opacity-60 cursor-pointer"
                                  >
                                    Reset Price ({formatINR(svc.defaultPrice || svc.price)})
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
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
                  Enter your same Gallery Password to add services, edit prices, apply discounts, or
                  delete any service.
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

      {/* Edit Price & Offer Modal (for editing any card directly) */}
      <AnimatePresence>
        {showEditModal && editingService && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={closeEditor}
            className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              onClick={(e) => e.stopPropagation()}
              className="relative max-w-md w-full bg-white border border-[#C7A76C] rounded-2xl p-6 sm:p-7 text-[#241C1B] shadow-2xl space-y-5"
            >
              <button
                type="button"
                onClick={closeEditor}
                aria-label="Close edit modal"
                className="absolute top-3.5 right-3.5 p-1.5 rounded text-[#6E5C59] hover:text-[#181110] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>

              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#A68246]">
                  Edit Price &amp; Offer
                </p>
                <h3 className="font-serif text-2xl font-semibold text-[#181110] mt-0.5 pr-6">
                  {editingService.name}
                </h3>
                <p className="text-xs text-[#6E5C59] mt-0.5">
                  {editingService.category}
                  {editingService.hasPriceOverride && editingService.defaultPrice
                    ? ` · Default ${formatINR(editingService.defaultPrice)}`
                    : ''}
                </p>
              </div>

              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#241C1B] mb-1.5">
                      Base Price (₹) *
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={500000}
                      autoFocus
                      value={editBasePrice}
                      onChange={(e) => setEditBasePrice(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm bg-[#FAF7F2] border border-[#DFD2C8] rounded-md text-[#241C1B] focus:outline-none focus:border-[#681E31]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#241C1B] mb-1.5">
                      Discount % (0–90)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={90}
                      value={editDiscountPct}
                      onChange={(e) => setEditDiscountPct(e.target.value)}
                      placeholder="0"
                      className="w-full px-3.5 py-2.5 text-sm bg-[#FAF7F2] border border-[#DFD2C8] rounded-md text-[#241C1B] focus:outline-none focus:border-[#681E31]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#241C1B] mb-1.5">
                    Offer Label (optional)
                  </label>
                  <input
                    type="text"
                    maxLength={40}
                    value={editDiscountLabel}
                    onChange={(e) => setEditDiscountLabel(e.target.value)}
                    placeholder="e.g. Festive Offer"
                    className="w-full px-3.5 py-2.5 text-sm bg-[#FAF7F2] border border-[#DFD2C8] rounded-md text-[#241C1B] focus:outline-none focus:border-[#681E31]"
                  />
                </div>

                <div className="p-3 rounded-lg bg-[#FAF6EE] border border-[#E6D6BC] flex items-center justify-between text-sm tabular-nums">
                  <span className="text-[#5F4F4D]">Live Booking Price:</span>
                  <strong className="text-lg text-[#681E31]">
                    {formatINR(
                      computeDiscountedPrice(
                        Math.max(0, Math.round(Number(editBasePrice || 0))),
                        Math.min(90, Math.max(0, Math.round(Number(editDiscountPct || 0))))
                      )
                    )}
                  </strong>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-[#EFE6E3]">
                {!editingService.isCustom && editingService.hasPriceOverride && (
                  <button
                    type="button"
                    disabled={savingDiscount}
                    onClick={() => handleSaveServiceChanges(editingService, { resetPrice: true })}
                    className="mr-auto px-3 py-2 text-xs font-medium text-[#7D5618] border border-[#E5D3B3] bg-[#FAF6EE] rounded-md hover:bg-[#F1E5CF] disabled:opacity-60 cursor-pointer"
                  >
                    Reset Default
                  </button>
                )}
                {(editingService.discountPercent || 0) > 0 && (
                  <button
                    type="button"
                    disabled={savingDiscount}
                    onClick={() => handleSaveServiceChanges(editingService, { clearOffer: true })}
                    className="px-3 py-2 text-xs font-medium text-[#5F4F4D] border border-[#E7DCD6] rounded-md hover:bg-[#FAF7F2] disabled:opacity-60 cursor-pointer"
                  >
                    Remove Offer
                  </button>
                )}
                <button
                  type="button"
                  onClick={closeEditor}
                  className="px-4 py-2 text-xs font-medium text-[#5F4F4D] hover:text-[#181110] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={savingDiscount}
                  onClick={() => handleSaveServiceChanges(editingService)}
                  className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-semibold text-white bg-[#681E31] rounded-md hover:bg-[#4B1423] disabled:opacity-60 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>{savingDiscount ? 'Saving...' : 'Save Changes'}</span>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Delete Service Confirmation Modal (in-page, no window.confirm) */}
      <AnimatePresence>
        {deleteTarget && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => !deletingId && setDeleteTarget(null)}
            className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              onClick={(e) => e.stopPropagation()}
              className="relative max-w-md w-full bg-white border border-[#E6C5CB] rounded-2xl p-6 sm:p-7 text-[#241C1B] shadow-2xl space-y-5"
            >
              <div className="flex items-start gap-3.5">
                <div className="w-10 h-10 rounded-full bg-[#FDF1F3] border border-[#E6C5CB] flex items-center justify-center text-[#8C3949] shrink-0">
                  <Trash2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-serif text-xl font-semibold text-[#181110]">
                    Delete this service?
                  </h3>
                  <p className="text-sm font-medium text-[#681E31] mt-1">{deleteTarget.name}</p>
                  <p className="text-xs text-[#5F4F4D] mt-2 leading-relaxed">
                    {deleteTarget.isCustom
                      ? 'This custom service will be permanently deleted from your studio menu and booking page.'
                      : 'This service will be removed from Services, Booking, and AI Help immediately. You can restore it anytime from the Hidden tab in Services Manager.'}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#F0E6E3]">
                <button
                  type="button"
                  disabled={Boolean(deletingId)}
                  onClick={() => setDeleteTarget(null)}
                  className="px-4 py-2 text-xs font-medium text-[#5F4F4D] border border-[#E7DCD6] rounded-md hover:bg-[#FAF7F2] disabled:opacity-60 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={Boolean(deletingId)}
                  onClick={handleConfirmDeleteService}
                  className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-semibold text-white bg-[#8C3949] rounded-md hover:bg-[#681E31] disabled:opacity-60 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{deletingId ? 'Deleting...' : 'Delete Service'}</span>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
