import { ChangeEvent, FormEvent, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  X,
  Lock,
  Unlock,
  Plus,
  Trash2,
  Upload,
  Eye,
  EyeOff,
  ImagePlus,
  Link2,
} from 'lucide-react';
import { StudioImage } from '../components/StudioImage';
import { STUDIO } from '../lib/constants';
import { useToast } from '../contexts/ToastContext';
import {
  DEFAULT_GALLERY_ITEMS,
  GALLERY_CATEGORIES,
  GALLERY_FILTERS,
  GalleryCategory,
  GalleryFilter,
  GalleryItem,
  addGalleryPhoto,
  cleanTitleFromFile,
  fetchGalleryPhotos,
  optimizePhotoForUpload,
  removeGalleryPhoto,
  unlockGalleryManager,
} from '../lib/gallery';

interface QueuedPhoto {
  localId: string;
  file: File;
  previewUrl: string;
  title: string;
}

export function GalleryPage() {
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [items, setItems] = useState<GalleryItem[]>(DEFAULT_GALLERY_ITEMS);
  const [filter, setFilter] = useState<GalleryFilter>('All');
  const [activeItem, setActiveItem] = useState<GalleryItem | null>(null);

  // Password-locked Gallery Manager state (token kept in React memory only)
  const [managerToken, setManagerToken] = useState<string | null>(null);
  const [showLockModal, setShowLockModal] = useState(false);
  const [galleryPassword, setGalleryPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [unlocking, setUnlocking] = useState(false);
  const [unlockError, setUnlockError] = useState('');

  // Add photos form state
  const [uploadMode, setUploadMode] = useState<'files' | 'url'>('files');
  const [queuedFiles, setQueuedFiles] = useState<QueuedPhoto[]>([]);
  const [category, setCategory] = useState<GalleryCategory>('Signature Makeup');
  const [caption, setCaption] = useState('');
  const [urlInput, setUrlInput] = useState('');
  const [urlTitle, setUrlTitle] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{ done: number; total: number } | null>(
    null
  );

  // Delete confirmation state
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    fetchGalleryPhotos()
      .then((loaded) => {
        if (mounted && loaded.length > 0) {
          setItems(loaded);
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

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

  const visibleItems = useMemo(
    () => (filter === 'All' ? items : items.filter((item) => item.category === filter)),
    [filter, items]
  );

  const handleOpenManager = () => {
    if (managerToken) {
      setManagerToken(null);
      setConfirmDeleteId(null);
      setQueuedFiles((prev) => {
        prev.forEach((q) => URL.revokeObjectURL(q.previewUrl));
        return [];
      });
      showToast('Gallery manager locked.', 'info');
      return;
    }
    setUnlockError('');
    setGalleryPassword('');
    setShowLockModal(true);
  };

  const handleUnlockSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setUnlockError('');
    if (!galleryPassword) {
      setUnlockError('Please enter your Gallery Password.');
      return;
    }
    setUnlocking(true);
    try {
      const token = await unlockGalleryManager(galleryPassword);
      setManagerToken(token);
      setGalleryPassword('');
      setShowLockModal(false);
      showToast('Gallery unlocked! You can now add or remove photos.', 'success');
    } catch (error) {
      setUnlockError(
        error instanceof Error ? error.message : 'Incorrect Gallery Password.'
      );
    } finally {
      setUnlocking(false);
    }
  };

  const handleFilesSelected = (e: ChangeEvent<HTMLInputElement>) => {
    const fileList = Array.from(e.target.files || []);
    if (fileList.length === 0) return;

    const imageFiles = fileList.filter((f) => f.type.startsWith('image/'));
    if (imageFiles.length === 0) {
      showToast('Please select valid image files (JPG, PNG, WebP).', 'error');
      return;
    }

    const nextQueued: QueuedPhoto[] = imageFiles.map((file, i) => ({
      localId: `${Date.now()}-${i}-${Math.random().toString(36).slice(2, 7)}`,
      file,
      previewUrl: URL.createObjectURL(file),
      title: cleanTitleFromFile(file.name),
    }));

    setQueuedFiles((prev) => [...prev, ...nextQueued]);
    e.target.value = '';
  };

  const handleRemoveQueued = (localId: string) => {
    setQueuedFiles((prev) => {
      const target = prev.find((q) => q.localId === localId);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((q) => q.localId !== localId);
    });
  };

  const handleUpdateQueuedTitle = (localId: string, nextTitle: string) => {
    setQueuedFiles((prev) =>
      prev.map((q) => (q.localId === localId ? { ...q, title: nextTitle } : q))
    );
  };

  const handleUploadPhotos = async (e: FormEvent) => {
    e.preventDefault();
    if (!managerToken) return;

    if (uploadMode === 'files') {
      if (queuedFiles.length === 0) {
        showToast('Please select at least 1 photo to add.', 'error');
        return;
      }

      setUploading(true);
      setUploadProgress({ done: 0, total: queuedFiles.length });
      let addedCount = 0;

      try {
        for (let i = 0; i < queuedFiles.length; i++) {
          const entry = queuedFiles[i];
          const optimizedDataUrl = await optimizePhotoForUpload(entry.file);
          const created = await addGalleryPhoto({
            token: managerToken,
            title: entry.title.trim() || cleanTitleFromFile(entry.file.name),
            category,
            caption: caption.trim() || `Captured at ${STUDIO.name}, Godhra.`,
            imageDataUrl: optimizedDataUrl,
          });
          setItems((prev) => [created, ...prev]);
          addedCount++;
          setUploadProgress({ done: i + 1, total: queuedFiles.length });
          URL.revokeObjectURL(entry.previewUrl);
        }

        setQueuedFiles([]);
        setCaption('');
        showToast(
          `${addedCount} ${addedCount === 1 ? 'photo' : 'photos'} added to gallery!`,
          'success'
        );
      } catch (error) {
        if (error instanceof Error && error.message === 'SESSION_LOCKED') {
          setManagerToken(null);
          setShowLockModal(true);
          showToast('Gallery lock expired. Enter your password again.', 'error');
        } else {
          showToast(
            error instanceof Error ? error.message : 'Unable to upload selected photos.',
            'error'
          );
        }
      } finally {
        setUploading(false);
        setUploadProgress(null);
      }
      return;
    }

    // URL upload mode
    if (!urlInput.trim()) {
      showToast('Please paste an image URL.', 'error');
      return;
    }

    setUploading(true);
    try {
      const created = await addGalleryPhoto({
        token: managerToken,
        title: urlTitle.trim() || 'Studio Portfolio Look',
        category,
        caption: caption.trim() || `Captured at ${STUDIO.name}, Godhra.`,
        imageUrl: urlInput.trim(),
      });
      setItems((prev) => [created, ...prev]);
      setUrlInput('');
      setUrlTitle('');
      setCaption('');
      showToast('Photo added to gallery!', 'success');
    } catch (error) {
      if (error instanceof Error && error.message === 'SESSION_LOCKED') {
        setManagerToken(null);
        setShowLockModal(true);
        showToast('Gallery lock expired. Enter your password again.', 'error');
      } else {
        showToast(
          error instanceof Error ? error.message : 'Unable to add photo URL.',
          'error'
        );
      }
    } finally {
      setUploading(false);
    }
  };

  const handleDeletePhoto = async (photoId: string) => {
    if (!managerToken) return;
    setDeletingId(photoId);
    try {
      await removeGalleryPhoto(managerToken, photoId);
      setItems((prev) => prev.filter((item) => item.id !== photoId));
      setConfirmDeleteId(null);
      if (activeItem?.id === photoId) {
        setActiveItem(null);
      }
      showToast('Photo removed from gallery.', 'info');
    } catch (error) {
      if (error instanceof Error && error.message === 'SESSION_LOCKED') {
        setManagerToken(null);
        setShowLockModal(true);
        showToast('Gallery lock expired. Enter your password again.', 'error');
      } else {
        showToast(
          error instanceof Error ? error.message : 'Could not remove photo.',
          'error'
        );
      }
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="bg-[#FAF7F2] min-h-[80vh]">
      <section className="bg-gradient-to-b from-[#F9F1F2] via-[#FAF7F2] to-[#FAF7F2] border-b border-[#E5D5C5]">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="max-w-7xl mx-auto px-5 sm:px-8 py-14 sm:py-16 flex flex-col sm:flex-row sm:items-end justify-between gap-6"
        >
          <div>
            <div className="flex items-center gap-2.5 mb-3">
              <span className="w-6 h-px bg-[#B08D57]" />
              <p className="text-xs font-medium tracking-[0.16em] uppercase text-[#A68246]">
                Real Studio Portfolio
              </p>
            </div>
            <h1 className="font-serif text-4xl sm:text-5xl font-semibold text-[#241C1B] mb-3">
              Photo Gallery
            </h1>
            <p className="text-sm sm:text-base text-[#5F4F4D] max-w-2xl leading-relaxed">
              Wedding makeovers, floral hairstyles, Gujarati Panetar &amp; Patola draping,
              festive glam, and behind-the-scenes moments at {STUDIO.name}, Godhra.
            </p>
          </div>
        </motion.div>
      </section>

      <section className="max-w-7xl mx-auto px-5 sm:px-8 py-12 pb-20 space-y-10">
        {/* Password-Unlocked Studio Photo Uploader Panel */}
        <AnimatePresence>
          {managerToken && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
              className="bg-white border border-[#C7A76C] rounded-xl p-6 sm:p-8 shadow-sm space-y-5"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#EFE6E3] pb-4">
                <div>
                  <p className="text-[11px] font-medium tracking-[0.14em] uppercase text-[#A68246]">
                    Studio Gallery Manager Unlocked
                  </p>
                  <h2 className="font-serif text-2xl font-semibold text-[#241C1B]">
                    Add Unlimited Photos
                  </h2>
                  <p className="text-xs text-[#5F4F4D] mt-0.5">
                    Every uploaded photo automatically matches the studio&apos;s framed 4:5 card
                    design. You can also remove any photo below.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 self-start">
                  <div className="inline-flex p-1 bg-[#FAF7F2] border border-[#E7DCD6] rounded-md">
                  <button
                    type="button"
                    onClick={() => setUploadMode('files')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer ${
                      uploadMode === 'files'
                        ? 'bg-[#8C3949] text-white'
                        : 'text-[#5F4F4D] hover:text-[#241C1B]'
                    }`}
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload Photos</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setUploadMode('url')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer ${
                      uploadMode === 'url'
                        ? 'bg-[#8C3949] text-white'
                        : 'text-[#5F4F4D] hover:text-[#241C1B]'
                    }`}
                  >
                    <Link2 className="w-3.5 h-3.5" />
                    <span>Paste Photo URL</span>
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

              <form onSubmit={handleUploadPhotos} className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="gallery-category"
                      className="block text-xs font-medium text-[#241C1B] mb-1.5"
                    >
                      Gallery Category *
                    </label>
                    <select
                      id="gallery-category"
                      value={category}
                      onChange={(e) => setCategory(e.target.value as GalleryCategory)}
                      className="w-full px-3.5 py-2.5 text-sm rounded-md border border-[#E7DCD6] bg-[#FAF7F2] text-[#241C1B] focus:outline-none focus:border-[#8C3949]"
                    >
                      {GALLERY_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="gallery-caption"
                      className="block text-xs font-medium text-[#241C1B] mb-1.5"
                    >
                      Caption (optional)
                    </label>
                    <input
                      id="gallery-caption"
                      type="text"
                      maxLength={200}
                      value={caption}
                      onChange={(e) => setCaption(e.target.value)}
                      placeholder="e.g. Soft HD glam finished with fresh gajra"
                      className="w-full px-3.5 py-2.5 text-sm rounded-md border border-[#E7DCD6] bg-[#FAF7F2] text-[#241C1B] focus:outline-none focus:border-[#8C3949]"
                    />
                  </div>
                </div>

                {uploadMode === 'files' ? (
                  <div className="space-y-4">
                    <label className="flex flex-col items-center justify-center border-2 border-dashed border-[#D9C49C] hover:border-[#8C3949] bg-[#FAF7F2] hover:bg-[#F9F1F2] rounded-xl py-8 px-4 text-center cursor-pointer transition-colors">
                      <ImagePlus className="w-7 h-7 text-[#8C3949] mb-2" />
                      <span className="text-sm font-medium text-[#241C1B]">
                        Click to Choose 1 or Multiple Photos from Phone / PC
                      </span>
                      <span className="text-xs text-[#5F4F4D] mt-1">
                        Supports JPG, PNG, WebP — select as many photos as you want
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        onChange={handleFilesSelected}
                        className="hidden"
                      />
                    </label>

                    {queuedFiles.length > 0 && (
                      <div className="space-y-3">
                        <p className="text-xs font-medium text-[#5F4F4D]">
                          Selected Photos ({queuedFiles.length}) — edit look titles if needed:
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                          {queuedFiles.map((q) => (
                            <div
                              key={q.localId}
                              className="rounded-xl p-1.5 border border-[#E7DCD6] bg-white space-y-2 relative"
                            >
                              <button
                                type="button"
                                onClick={() => handleRemoveQueued(q.localId)}
                                aria-label="Remove queued photo"
                                className="absolute top-3 right-3 z-10 w-7 h-7 rounded-full bg-white/95 text-[#8C3949] border border-[#E6C5CB] flex items-center justify-center hover:bg-[#FDF4F5] shadow-xs cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                              <div className="aspect-[4/5] rounded-lg overflow-hidden bg-[#F9F1F2]">
                                <img
                                  src={q.previewUrl}
                                  alt={q.title}
                                  className="w-full h-full object-cover object-top"
                                />
                              </div>
                              <div className="px-2 pb-1">
                                <input
                                  type="text"
                                  value={q.title}
                                  onChange={(e) =>
                                    handleUpdateQueuedTitle(q.localId, e.target.value)
                                  }
                                  placeholder="Photo title"
                                  className="w-full px-2.5 py-1.5 text-xs rounded border border-[#E7DCD6] bg-[#FAF7F2] text-[#241C1B] focus:outline-none focus:border-[#8C3949]"
                                />
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="gallery-url-input"
                        className="block text-xs font-medium text-[#241C1B] mb-1.5"
                      >
                        Photo Image URL *
                      </label>
                      <input
                        id="gallery-url-input"
                        type="url"
                        required
                        value={urlInput}
                        onChange={(e) => setUrlInput(e.target.value)}
                        placeholder="https://..."
                        className="w-full px-3.5 py-2.5 text-sm rounded-md border border-[#E7DCD6] bg-[#FAF7F2] text-[#241C1B] focus:outline-none focus:border-[#8C3949]"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="gallery-url-title"
                        className="block text-xs font-medium text-[#241C1B] mb-1.5"
                      >
                        Look Title *
                      </label>
                      <input
                        id="gallery-url-title"
                        type="text"
                        required
                        maxLength={80}
                        value={urlTitle}
                        onChange={(e) => setUrlTitle(e.target.value)}
                        placeholder="e.g. Royal Kundan Reception Look"
                        className="w-full px-3.5 py-2.5 text-sm rounded-md border border-[#E7DCD6] bg-[#FAF7F2] text-[#241C1B] focus:outline-none focus:border-[#8C3949]"
                      />
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <span className="text-xs text-[#5F4F4D]">
                    {uploadProgress
                      ? `Uploading photo ${uploadProgress.done} of ${uploadProgress.total}...`
                      : `Total photos currently in gallery: ${items.length}`}
                  </span>
                  <button
                    type="submit"
                    disabled={
                      uploading || (uploadMode === 'files' && queuedFiles.length === 0)
                    }
                    className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-medium text-white bg-[#8C3949] rounded-md hover:bg-[#6E2937] transition-colors disabled:opacity-55 cursor-pointer shadow-xs"
                  >
                    <Plus className="w-4 h-4" />
                    <span>
                      {uploading
                        ? 'Saving to Gallery...'
                        : uploadMode === 'files'
                          ? `Add ${queuedFiles.length || ''} Photo${queuedFiles.length === 1 ? '' : 's'} to Gallery`
                          : 'Add Photo URL to Gallery'}
                    </span>
                  </button>
                </div>
              </form>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Filter Bar */}
        <div
          role="tablist"
          aria-label="Filter gallery images"
          className="flex flex-wrap gap-2"
        >
          {GALLERY_FILTERS.map((item) => {
            const active = filter === item;
            return (
              <button
                key={item}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(item)}
                className={`px-4 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#8C3949] text-white shadow-xs'
                    : 'bg-white border border-[#E7DCD6] text-[#5F4F4D] hover:text-[#241C1B] hover:border-[#C7A76C] hover:bg-[#F9F1F2]'
                }`}
              >
                {item}
              </button>
            );
          })}
        </div>

        {/* Exact Same Studio Framed 4:5 Card Grid */}
        <motion.div
          layout
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7"
        >
          <AnimatePresence mode="popLayout">
            {visibleItems.map((item, idx) => (
              <motion.div
                layout
                key={item.id}
                initial={{ opacity: 0, y: 14, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, scale: 0.96 }}
                transition={{
                  duration: 0.35,
                  delay: Math.min(idx * 0.03, 0.2),
                  ease: [0.16, 1, 0.3, 1],
                }}
                whileHover={{ y: -3 }}
                className="relative group rounded-xl p-1.5 border border-[#E7DCD6] bg-white overflow-hidden hover:border-[#C7A76C] hover:shadow-md transition-all duration-200"
              >
                {/* Remove Photo Overlay Controls (Visible Only After Password Unlock) */}
                {managerToken && (
                  <div className="absolute top-3.5 right-3.5 z-20 flex items-center gap-1.5">
                    {confirmDeleteId === item.id ? (
                      <>
                        <button
                          type="button"
                          disabled={deletingId === item.id}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeletePhoto(item.id);
                          }}
                          className="px-2.5 py-1 text-[11px] font-semibold text-white bg-[#8C3949] rounded shadow-md hover:bg-[#6E2937] cursor-pointer disabled:opacity-60"
                        >
                          {deletingId === item.id ? 'Removing...' : 'Confirm Remove'}
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setConfirmDeleteId(null);
                          }}
                          className="px-2 py-1 text-[11px] font-medium text-[#241C1B] bg-white border border-[#D9C49C] rounded shadow-md cursor-pointer"
                        >
                          Cancel
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setConfirmDeleteId(item.id);
                        }}
                        aria-label={`Remove ${item.title}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium text-[#8C3949] bg-white/95 border border-[#E6C5CB] rounded-md shadow-sm hover:bg-[#FDF4F5] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Remove</span>
                      </button>
                    )}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setActiveItem(item)}
                  className="w-full text-left cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8C3949] rounded-lg"
                >
                  <div className="aspect-[4/5] rounded-lg overflow-hidden bg-[#F9F1F2]">
                    <StudioImage
                      src={item.src}
                      alt={item.alt}
                      className="w-full h-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.03]"
                      fallbackLabel={item.title}
                    />
                  </div>
                  <div className="px-3.5 py-3.5">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <h2 className="font-serif text-base font-semibold text-[#241C1B]">
                        {item.title}
                      </h2>
                      <span className="text-[11px] font-medium text-[#B08D57] shrink-0">
                        {item.category}
                      </span>
                    </div>
                    <p className="text-xs text-[#5F4F4D] leading-relaxed">{item.caption}</p>
                  </div>
                </button>
              </motion.div>
            ))}
          </AnimatePresence>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
          className="mt-16 text-center"
        >
          <p className="text-sm text-[#5F4F4D] mb-4">
            Planning your wedding look or festive makeover in Godhra?
          </p>
          <Link
            to="/booking"
            className="inline-flex items-center px-6 py-3 text-sm font-medium text-white bg-[#8C3949] rounded-md hover:bg-[#6E2937] transition-colors shadow-xs"
          >
            Book a Consultation
          </Link>
        </motion.div>
      </section>

      {/* Password Unlock Modal for Gallery Manager (Password-Only, No Email/Forgot Link) */}
      <AnimatePresence>
        {showLockModal && (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Unlock Gallery Manager"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowLockModal(false)}
            className="fixed inset-0 z-50 bg-[#181312]/80 backdrop-blur-sm flex items-center justify-center p-4"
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
                  Manage Gallery Photos
                </h2>
                <p className="text-xs text-[#CEC2BE] leading-relaxed">
                  Enter your custom Gallery Password to add or remove photos.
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
                    htmlFor="gallery-lock-password"
                    className="block text-xs font-medium text-[#E5D5C5] mb-1.5"
                  >
                    Gallery Password
                  </label>
                  <div className="relative">
                    <input
                      id="gallery-lock-password"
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
                  {unlocking ? 'Verifying...' : 'Unlock Photo Manager'}
                </button>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Lightbox Modal */}
      <AnimatePresence>
        {activeItem && (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={activeItem.title}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setActiveItem(null)}
            className="fixed inset-0 z-50 bg-[#181312]/88 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="relative max-w-4xl w-full bg-[#FAF7F2] rounded-xl overflow-hidden border border-[#C7A76C]"
            >
              <button
                type="button"
                onClick={() => setActiveItem(null)}
                aria-label="Close image preview"
                className="absolute top-3 right-3 z-10 w-9 h-9 rounded-full bg-white/95 text-[#241C1B] border border-[#D9C49C] flex items-center justify-center hover:bg-white shadow cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
              <div className="bg-[#181312] max-h-[76vh] overflow-hidden flex items-center justify-center">
                <img
                  src={activeItem.src}
                  alt={activeItem.alt}
                  className="w-full max-h-[76vh] object-contain"
                />
              </div>
              <div className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-white border-t border-[#E7DCD6]">
                <div>
                  <h3 className="font-serif text-lg font-semibold text-[#241C1B]">
                    {activeItem.title}
                  </h3>
                  <p className="text-xs text-[#5F4F4D]">{activeItem.caption}</p>
                </div>
                <span className="text-xs font-medium text-[#B08D57] shrink-0">
                  {activeItem.category}
                </span>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
