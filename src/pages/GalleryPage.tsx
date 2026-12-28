import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ImagePlus, X } from 'lucide-react';
import { StudioImage } from '../components/StudioImage';
import { STUDIO } from '../lib/constants';

type GalleryFilter = 'All' | 'Bridal' | 'Makeup' | 'Skin' | 'Hair' | 'Nails' | 'Studio';

interface GalleryItem {
  id: string;
  src?: string;
  alt: string;
  title: string;
  category: Exclude<GalleryFilter, 'All'>;
  caption: string;
  isPlaceholder?: boolean;
}

const GALLERY_ITEMS: GalleryItem[] = [
  {
    id: 'bridal-portrait',
    src: STUDIO.images.hero,
    alt: 'Radiant Indian bride in blush and antique gold lehenga at Panchi Bridal Studio',
    title: 'Signature Bridal Portrait',
    category: 'Bridal',
    caption: 'Soft blush and antique gold bridal styling in natural morning light.',
  },
  {
    id: 'makeup-vanity',
    src: STUDIO.images.makeup,
    alt: 'Bridal makeup vanity with rose-gold brushes and blush palette',
    title: 'Bridal Vanity & Brushes',
    category: 'Makeup',
    caption: 'Curated HD and glam cosmetics arranged for wedding-day prep.',
  },
  {
    id: 'skin-ritual',
    src: STUDIO.images.facial,
    alt: 'Botanical serum dropper, rose quartz roller, and cream facial mask',
    title: 'Glass-Skin Facial Ritual',
    category: 'Skin',
    caption: 'Soothing botanical serums and rose quartz massage for radiant bridal skin.',
  },
  {
    id: 'hair-waves',
    src: STUDIO.images.hair,
    alt: 'Soft glossy bridal waves pinned with antique gold and pearl floral accessories',
    title: 'Pearl & Gold Bridal Waves',
    category: 'Hair',
    caption: 'Romantic textured waves finished with delicate floral pins.',
  },
  {
    id: 'nail-art',
    src: STUDIO.images.nails,
    alt: 'Sheer blush pink gel manicure with fine gold foil accents',
    title: 'Blush & Gold Gel Nails',
    category: 'Nails',
    caption: 'Minimalist bridal nail extensions and overlays tailored to match your outfit.',
  },
  {
    id: 'studio-interior',
    src: STUDIO.images.interior,
    alt: 'Arched brass mirrors and blush velvet chairs inside Panchi Bridal Studio',
    title: 'Studio Interior',
    category: 'Studio',
    caption: 'Arched brass mirrors and warm blush seating in Kachhiyawad, Godhra.',
  },
  {
    id: 'slot-bridal-client',
    alt: 'Reserved gallery frame for real bridal client transformation',
    title: 'Upcoming Bridal Look',
    category: 'Bridal',
    caption: 'Reserved slot for future real-bride studio photography.',
    isPlaceholder: true,
  },
  {
    id: 'slot-sangeet',
    alt: 'Reserved gallery frame for sangeet and party makeup look',
    title: 'Sangeet & Party Glam',
    category: 'Makeup',
    caption: 'Reserved slot for future festive and reception portfolio photos.',
    isPlaceholder: true,
  },
  {
    id: 'slot-mens',
    alt: 'Reserved gallery frame for hair colouring and keratin showcase',
    title: 'Hair Colour & Keratin',
    category: 'Hair',
    caption: 'Reserved slot for before-and-after hair colour studio showcases.',
    isPlaceholder: true,
  },
];

const FILTERS: GalleryFilter[] = ['All', 'Bridal', 'Makeup', 'Skin', 'Hair', 'Nails', 'Studio'];

export function GalleryPage() {
  const [filter, setFilter] = useState<GalleryFilter>('All');
  const [activeItem, setActiveItem] = useState<GalleryItem | null>(null);

  const visibleItems =
    filter === 'All'
      ? GALLERY_ITEMS
      : GALLERY_ITEMS.filter((item) => item.category === filter);

  return (
    <div className="bg-[#FDFBF8] min-h-[80vh]">
      <section className="bg-[#FBF4F3] border-b border-[#E8DCD9]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-14 sm:py-16">
          <p className="text-xs font-medium tracking-[0.14em] uppercase text-[#A68246] mb-3">
            Portfolio &amp; Space
          </p>
          <h1 className="font-serif text-4xl sm:text-5xl font-semibold text-[#261F1E] mb-3">
            Studio Gallery
          </h1>
          <p className="text-sm sm:text-base text-[#655553] max-w-2xl leading-relaxed">
            A glimpse into the calm interiors, bridal beauty details, skincare rituals, and
            hair artistry at Panchi Bridal Studio. Additional real-client frames are ready for
            future studio updates.
          </p>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-5 sm:px-8 py-12 pb-20">
        <div
          role="tablist"
          aria-label="Filter gallery images"
          className="flex flex-wrap gap-2 mb-10"
        >
          {FILTERS.map((item) => {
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
                    ? 'bg-[#9E4B5A] text-white'
                    : 'bg-white border border-[#E8DCD9] text-[#655553] hover:text-[#261F1E] hover:bg-[#FBF4F3]'
                }`}
              >
                {item}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7">
          {visibleItems.map((item) =>
            item.isPlaceholder ? (
              <div
                key={item.id}
                className="rounded-lg border border-dashed border-[#D8C5C0] bg-[#FBF4F3]/60 overflow-hidden flex flex-col"
              >
                <div className="aspect-[4/3] flex flex-col items-center justify-center px-6 text-center">
                  <ImagePlus className="w-7 h-7 text-[#A68246] mb-3 opacity-80" />
                  <p className="font-serif text-base font-medium text-[#261F1E] mb-1">
                    {item.title}
                  </p>
                  <p className="text-xs text-[#655553] leading-relaxed">
                    {item.caption}
                  </p>
                </div>
                <div className="px-4 py-3 border-t border-[#E8DCD9] flex items-center justify-between text-xs text-[#655553]">
                  <span>{item.category}</span>
                  <span>Ready for photo</span>
                </div>
              </div>
            ) : (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveItem(item)}
                className="group text-left rounded-lg border border-[#E8DCD9] bg-white overflow-hidden transition-transform duration-200 hover:-translate-y-0.5 hover:shadow-md cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#9E4B5A]"
              >
                <div className="aspect-[4/3] overflow-hidden bg-[#FBF4F3]">
                  <StudioImage
                    src={item.src || ''}
                    alt={item.alt}
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    fallbackLabel={item.title}
                  />
                </div>
                <div className="px-4 py-3.5">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <h2 className="font-serif text-base font-semibold text-[#261F1E]">
                      {item.title}
                    </h2>
                    <span className="text-[11px] text-[#A68246] shrink-0">
                      {item.category}
                    </span>
                  </div>
                  <p className="text-xs text-[#655553] leading-relaxed">{item.caption}</p>
                </div>
              </button>
            )
          )}
        </div>

        <div className="mt-16 text-center">
          <p className="text-sm text-[#655553] mb-4">
            Planning your wedding look or festive makeover in Godhra?
          </p>
          <Link
            to="/booking"
            className="inline-flex items-center px-6 py-3 text-sm font-medium text-white bg-[#9E4B5A] rounded-md hover:bg-[#7F3845] transition-colors"
          >
            Book a Consultation
          </Link>
        </div>
      </section>

      {/* Lightbox Modal */}
      {activeItem && activeItem.src && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activeItem.title}
          onClick={() => setActiveItem(null)}
          className="fixed inset-0 z-50 bg-[#1B1413]/85 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-4xl w-full bg-white rounded-xl overflow-hidden border border-[#E8DCD9]"
          >
            <button
              type="button"
              onClick={() => setActiveItem(null)}
              aria-label="Close image preview"
              className="absolute top-3 right-3 z-10 w-9 h-9 rounded-full bg-white/90 text-[#261F1E] flex items-center justify-center hover:bg-white shadow cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            <div className="bg-[#1E1716] max-h-[72vh] overflow-hidden flex items-center justify-center">
              <img
                src={activeItem.src}
                alt={activeItem.alt}
                referrerPolicy="no-referrer"
                className="w-full max-h-[72vh] object-contain"
              />
            </div>
            <div className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="font-serif text-lg font-semibold text-[#261F1E]">
                  {activeItem.title}
                </h3>
                <p className="text-xs text-[#655553]">{activeItem.caption}</p>
              </div>
              <span className="text-xs text-[#A68246] shrink-0">
                {activeItem.category}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
