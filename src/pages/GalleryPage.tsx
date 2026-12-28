import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { StudioImage } from '../components/StudioImage';
import { STUDIO } from '../lib/constants';

type GalleryFilter = 'All' | 'Signature Makeup' | 'Hairstyles' | 'Haldi & Festive' | 'Studio & Team';

interface GalleryItem {
  id: string;
  src: string;
  alt: string;
  title: string;
  category: Exclude<GalleryFilter, 'All'>;
  caption: string;
}

const GALLERY_ITEMS: GalleryItem[] = [
  {
    id: 'emerald-kundan',
    src: STUDIO.images.emeraldKundan,
    alt: 'Royal close-up portrait with emerald kundan jewelry and white mogra gajra',
    title: 'Royal Emerald Kundan Look',
    category: 'Signature Makeup',
    caption: 'Bold berry lips, sculpted eyes, and traditional kundan styling.',
  },
  {
    id: 'ivory-outdoor',
    src: STUDIO.images.ivoryOutdoor,
    alt: 'Bride in ivory embroidered lehenga with green emerald jewelry in daylight',
    title: 'Daylight Ivory Wedding Look',
    category: 'Signature Makeup',
    caption: 'Soft natural daylight HD finish with full festive mehendi.',
  },
  {
    id: 'maroon-velvet',
    src: STUDIO.images.maroonVelvet,
    alt: 'Seated wedding portrait in deep maroon velvet lehenga with kaleere and bangles',
    title: 'Maroon Velvet Wedding Look',
    category: 'Signature Makeup',
    caption: 'Classic maroon velvet wedding look with gold kaleere and choker.',
  },
  {
    id: 'bun-red',
    src: STUDIO.images.bunRed,
    alt: 'Traditional bun hairstyle decorated with red flowers and kundan brooch',
    title: 'Celosia & Kundan Floral Bun',
    category: 'Hairstyles',
    caption: 'Structured low bun accented with deep crimson blooms and chandbali pin.',
  },
  {
    id: 'bun-white',
    src: STUDIO.images.bunWhite,
    alt: 'Traditional updo hair bun with white baby breath and red roses',
    title: 'Rose & Baby’s Breath Updo',
    category: 'Hairstyles',
    caption: 'Fresh red roses framed by delicate white gypsophila.',
  },
  {
    id: 'floral-waves',
    src: STUDIO.images.floralWaves,
    alt: 'Long flowing wavy hairstyle with tiered pink, yellow and purple floral accessories',
    title: 'Cascading Floral Waves',
    category: 'Hairstyles',
    caption: 'Soft curled length finished with layered haldi & mehendi florals.',
  },
  {
    id: 'haldi-bride',
    src: STUDIO.images.haldiBride,
    alt: 'Guest seated during haldi and mehendi in yellow outfit with floral jewelry',
    title: 'Haldi & Mehendi Glow',
    category: 'Haldi & Festive',
    caption: 'Fresh dewy makeup matched with handcrafted pink and lavender floral jewelry.',
  },
  {
    id: 'yellow-jacket',
    src: STUDIO.images.yellowJacket,
    alt: 'Guest wearing embroidered yellow jacket lehenga seated on sofa',
    title: 'Festive Mustard Jacket Look',
    category: 'Haldi & Festive',
    caption: 'Soft glam party makeup paired with voluminous half-tied curls.',
  },
  {
    id: 'green-patola',
    src: STUDIO.images.greenPatola,
    alt: 'Traditional Gujarati Patola and green silk saree look with gold jewelry',
    title: 'Gujarati Patola Draping',
    category: 'Signature Makeup',
    caption: 'Authentic Gharchola/Patola saree draping with traditional gold jewellery.',
  },
  {
    id: 'red-twirl',
    src: STUDIO.images.redTwirl,
    alt: 'Client twirling in red bandhani lehenga in front of Panchi Beauty Studio backdrop',
    title: 'Bandhani Reception Twirl',
    category: 'Haldi & Festive',
    caption: 'Joyful festive glam captured at Panchi Beauty Studio.',
  },
  {
    id: 'panetar-collage',
    src: STUDIO.images.panetarCollage,
    alt: 'White, green and maroon Panetar saree draping collage at Panchi Beauty Studio',
    title: 'Panetar Draping & Close-Up',
    category: 'Signature Makeup',
    caption: 'Detailed eye shimmer, nath placement, and crisp Gujarati Panetar pleats.',
  },
  {
    id: 'maroon-floral',
    src: STUDIO.images.maroonFloral,
    alt: 'Off-shoulder maroon velvet portrait against floral wall',
    title: 'Evening Reception Glam',
    category: 'Signature Makeup',
    caption: 'Luminous contour and deep wine lips against our floral studio backdrop.',
  },
  {
    id: 'artist-work',
    src: STUDIO.images.artistWork,
    alt: 'Panchi Beauty Studio makeup artist applying eye makeup',
    title: 'Live Studio Prep',
    category: 'Studio & Team',
    caption: 'Precision eye makeup artistry during a live studio makeup session.',
  },
  {
    id: 'studio-storefront',
    src: STUDIO.images.storefront,
    alt: 'Panchi Beauty Studio exterior storefront sign in Godhra',
    title: 'Our Godhra Studio',
    category: 'Studio & Team',
    caption: 'Find us at Shala Pol, Kachhiyawad, Godhra — Hair, Make-Up, Nail Art & Skin.',
  },
];

const FILTERS: GalleryFilter[] = [
  'All',
  'Signature Makeup',
  'Hairstyles',
  'Studio & Team',
];

export function GalleryPage() {
  const [filter, setFilter] = useState<GalleryFilter>('All');
  const [activeItem, setActiveItem] = useState<GalleryItem | null>(null);

  const visibleItems =
    filter === 'All'
      ? GALLERY_ITEMS
      : GALLERY_ITEMS.filter((item) => item.category === filter);

  return (
    <div className="bg-[#FAF7F2] min-h-[80vh]">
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
              Real Studio Portfolio
            </p>
          </div>
          <h1 className="font-serif text-4xl sm:text-5xl font-semibold text-[#241C1B] mb-3">
            Photo Gallery
          </h1>
          <p className="text-sm sm:text-base text-[#5F4F4D] max-w-2xl leading-relaxed">
            Real brides, floral hairstyles, Gujarati Panetar &amp; Patola draping, festive
            makeovers, and behind-the-scenes moments at {STUDIO.name}, Godhra.
          </p>
        </motion.div>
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
                    ? 'bg-[#8C3949] text-white shadow-xs'
                    : 'bg-white border border-[#E7DCD6] text-[#5F4F4D] hover:text-[#241C1B] hover:border-[#C7A76C] hover:bg-[#F9F1F2]'
                }`}
              >
                {item}
              </button>
            );
          })}
        </div>

        <motion.div
          layout
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7"
        >
          <AnimatePresence mode="popLayout">
            {visibleItems.map((item, idx) => (
              <motion.button
                layout
                key={item.id}
                type="button"
                initial={{ opacity: 0, y: 14, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, scale: 0.96 }}
                transition={{
                  duration: 0.35,
                  delay: Math.min(idx * 0.03, 0.2),
                  ease: [0.16, 1, 0.3, 1],
                }}
                whileHover={{ y: -3 }}
                onClick={() => setActiveItem(item)}
                className="group text-left rounded-xl p-1.5 border border-[#E7DCD6] bg-white overflow-hidden hover:border-[#C7A76C] hover:shadow-md transition-all duration-200 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8C3949]"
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
              </motion.button>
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
