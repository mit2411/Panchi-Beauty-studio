import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Star, Send } from 'lucide-react';
import { useToast } from '../contexts/ToastContext';
import {
  ReviewRecord,
  fetchReviews,
  submitReview,
  subscribeToReviews,
} from '../lib/reviews';
import { isSupabaseConfigured } from '../lib/supabase';
import { STUDIO } from '../lib/constants';
import { SERVICE_CATEGORIES } from '../lib/services';

export function ReviewsPage() {
  const { showToast } = useToast();
  const [reviews, setReviews] = useState<ReviewRecord[]>([]);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [errorMsg, setErrorMsg] = useState('');

  const [reviewerName, setReviewerName] = useState('');
  const [rating, setRating] = useState(5);
  const [serviceName, setServiceName] = useState('');
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadReviews = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }
    try {
      const data = await fetchReviews(200);
      setReviews(data);
      setErrorMsg('');
    } catch (error) {
      setErrorMsg(
        error instanceof Error ? error.message : 'Unable to load customer reviews.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadReviews();
    const unsubscribe = subscribeToReviews(loadReviews);
    return unsubscribe;
  }, [loadReviews]);

  const liveAverage = useMemo(() => {
    if (reviews.length === 0) return STUDIO.googleRating;
    const sum = reviews.reduce((acc, r) => acc + r.rating, 0);
    return Number((sum / reviews.length).toFixed(1));
  }, [reviews]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (reviewerName.trim().length < 2) {
      setErrorMsg('Please enter your name.');
      return;
    }
    if (comment.trim().length < 6) {
      setErrorMsg('Please share a short review (at least 6 characters).');
      return;
    }

    setSubmitting(true);
    try {
      const created = await submitReview({
        reviewerName,
        rating,
        serviceName,
        comment,
      });
      setReviews((prev) =>
        prev.some((item) => item.id === created.id) ? prev : [created, ...prev]
      );
      setReviewerName('');
      setRating(5);
      setServiceName('');
      setComment('');
      showToast('Thank you! Your review is now live for everyone to see.', 'success');
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Could not post review.';
      setErrorMsg(message);
      showToast(message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-[#FAF7F2] min-h-[82vh]">
      {/* Header */}
      <section className="bg-gradient-to-b from-[#F9F1F2] via-[#FAF7F2] to-[#FAF7F2] border-b border-[#E5D5C5]">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="max-w-7xl mx-auto px-5 sm:px-8 py-14 sm:py-16 flex flex-col md:flex-row md:items-end justify-between gap-6"
        >
          <div>
            <div className="flex items-center gap-2.5 mb-3">
              <span className="w-6 h-px bg-[#B08D57]" />
              <p className="text-xs font-medium tracking-[0.16em] uppercase text-[#A68246]">
                Live Guest Feedback
              </p>
            </div>
            <h1 className="font-serif text-4xl sm:text-5xl font-semibold text-[#241C1B] mb-3">
              Reviews &amp; Ratings
            </h1>
            <p className="text-sm sm:text-base text-[#5F4F4D] max-w-2xl leading-relaxed">
              Every review written below is published directly in real time so visitors at{' '}
              {STUDIO.name} can read authentic experiences from our guests.
            </p>
          </div>

          <div className="bg-white border border-[#E5D5C5] rounded-xl px-6 py-4 flex items-center gap-5 shrink-0 shadow-xs">
            <div>
              <p className="text-[11px] uppercase tracking-wider text-[#5F4F4D]">
                Google Rating
              </p>
              <div className="flex items-center gap-1.5 mt-0.5 tabular-nums">
                <span className="font-serif text-3xl font-semibold text-[#241C1B]">
                  {STUDIO.googleRating}
                </span>
                <Star className="w-5 h-5 fill-[#B08D57] text-[#B08D57]" />
              </div>
            </div>
            <div className="w-px h-10 bg-[#EFE6E3]" />
            <div>
              <p className="text-[11px] uppercase tracking-wider text-[#5F4F4D]">
                Website Reviews
              </p>
              <p className="font-serif text-3xl font-semibold text-[#241C1B] tabular-nums mt-0.5">
                {reviews.length}
                {reviews.length > 0 && (
                  <span className="font-sans text-xs font-normal text-[#5F4F4D] ml-1.5">
                    ({liveAverage} avg)
                  </span>
                )}
              </p>
            </div>
          </div>
        </motion.div>
      </section>

      <section className="max-w-7xl mx-auto px-5 sm:px-8 py-12 pb-20 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Write a Review Form */}
        <div className="lg:col-span-5 bg-white border border-[#E5D5C5] rounded-xl p-6 sm:p-8 lg:sticky lg:top-24 shadow-xs">
          <h2 className="font-serif text-2xl font-semibold text-[#241C1B] mb-1.5">
            Write a Review
          </h2>
          <p className="text-xs text-[#5F4F4D] mb-6 leading-relaxed">
            No login required — your feedback goes live on the website immediately.
          </p>

          {!isSupabaseConfigured && (
            <div className="mb-4 rounded-md border border-[#E6C5CB] bg-[#FDF4F5] px-4 py-3 text-xs text-[#6E2937] leading-relaxed">
              Supabase environment variables (<code className="font-mono">VITE_SUPABASE_URL</code>{' '}
              and <code className="font-mono">VITE_SUPABASE_ANON_KEY</code>) are needed to save
              and display live reviews.
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="mb-4 rounded-md border border-[#E6C5CB] bg-[#FDF4F5] px-4 py-3 text-xs text-[#6E2937]"
            >
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="review-name"
                className="block text-xs font-medium text-[#241C1B] mb-1.5"
              >
                Your Name *
              </label>
              <input
                id="review-name"
                type="text"
                required
                maxLength={80}
                value={reviewerName}
                onChange={(e) => setReviewerName(e.target.value)}
                placeholder="e.g. Priya Patel"
                className="w-full px-3.5 py-2.5 text-sm rounded-md border border-[#E7DCD6] bg-[#FAF7F2] text-[#241C1B] focus:outline-none focus:border-[#8C3949]"
              />
            </div>

            <div>
              <span className="block text-xs font-medium text-[#241C1B] mb-2">
                Your Rating *
              </span>
              <div className="flex items-center gap-1.5" role="radiogroup" aria-label="Star rating">
                {[1, 2, 3, 4, 5].map((value) => (
                  <button
                    key={value}
                    type="button"
                    role="radio"
                    aria-checked={rating === value}
                    aria-label={`${value} star${value > 1 ? 's' : ''}`}
                    onClick={() => setRating(value)}
                    className="p-1 rounded hover:bg-[#F9F1F2] transition-colors cursor-pointer"
                  >
                    <Star
                      className={`w-6 h-6 transition-colors ${
                        value <= rating
                          ? 'fill-[#B08D57] text-[#B08D57]'
                          : 'text-[#D6C8C4]'
                      }`}
                    />
                  </button>
                ))}
                <span className="ml-2 text-xs font-medium text-[#5F4F4D] tabular-nums">
                  {rating} / 5
                </span>
              </div>
            </div>

            <div>
              <label
                htmlFor="review-service"
                className="block text-xs font-medium text-[#241C1B] mb-1.5"
              >
                Service Taken (optional)
              </label>
              <select
                id="review-service"
                value={serviceName}
                onChange={(e) => setServiceName(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm rounded-md border border-[#E7DCD6] bg-[#FAF7F2] text-[#241C1B] focus:outline-none focus:border-[#8C3949]"
              >
                <option value="">Select category (optional)</option>
                <option value="Wedding & Party Makeup">Wedding &amp; Party Makeup</option>
                {SERVICE_CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="review-comment"
                className="block text-xs font-medium text-[#241C1B] mb-1.5"
              >
                Your Review *
              </label>
              <textarea
                id="review-comment"
                required
                rows={4}
                maxLength={800}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Share your experience with our makeup, hairstyling, facial, or studio team..."
                className="w-full px-3.5 py-2.5 text-sm rounded-md border border-[#E7DCD6] bg-[#FAF7F2] text-[#241C1B] focus:outline-none focus:border-[#8C3949] resize-y"
              />
            </div>

            <button
              type="submit"
              disabled={submitting || !isSupabaseConfigured}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-5 text-sm font-medium text-white bg-[#8C3949] rounded-md hover:bg-[#6E2937] transition-colors disabled:opacity-60 cursor-pointer shadow-xs"
            >
              <Send className="w-4 h-4" />
              <span>{submitting ? 'Publishing Review...' : 'Post Review Live'}</span>
            </button>
          </form>
        </div>

        {/* Live Reviews List */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between border-b border-[#E7DCD6] pb-3">
            <h2 className="font-serif text-2xl font-semibold text-[#241C1B]">
              Guest Reviews
            </h2>
            <span className="text-xs text-[#5F4F4D] tabular-nums">
              {reviews.length} {reviews.length === 1 ? 'review' : 'reviews'}
            </span>
          </div>

          {loading ? (
            <div className="space-y-4">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-28 rounded-xl bg-white border border-[#E7DCD6] animate-pulse"
                />
              ))}
            </div>
          ) : reviews.length === 0 ? (
            <div className="bg-white border border-[#E7DCD6] rounded-xl py-16 px-6 text-center">
              <h3 className="font-serif text-2xl font-semibold text-[#241C1B] mb-2">
                No website reviews posted yet
              </h3>
              <p className="text-sm text-[#5F4F4D] max-w-md mx-auto">
                Be the first guest to share your experience at {STUDIO.name}. Your review
                will appear here immediately for everyone.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <AnimatePresence initial={false}>
                {reviews.map((review, index) => (
                  <motion.article
                    key={review.id}
                    initial={{ opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: 0.35,
                      delay: Math.min(index * 0.04, 0.2),
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    className="bg-white border border-[#E7DCD6] rounded-xl p-6 space-y-3 hover:border-[#C7A76C] transition-colors shadow-2xs"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h3 className="font-serif text-lg font-semibold text-[#241C1B]">
                          {review.reviewerName}
                        </h3>
                        <p className="text-xs text-[#5F4F4D] tabular-nums">
                          {review.serviceName ? `${review.serviceName} · ` : ''}
                          {new Date(review.createdAt).toLocaleDateString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </p>
                      </div>
                      <div
                        className="flex items-center gap-0.5 shrink-0"
                        aria-label={`${review.rating} out of 5 stars`}
                      >
                        {Array.from({ length: 5 }).map((_, i) => (
                          <Star
                            key={i}
                            className={`w-4 h-4 ${
                              i < review.rating
                                ? 'fill-[#B08D57] text-[#B08D57]'
                                : 'text-[#DED2CE]'
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                    <p className="text-sm text-[#4A3E3C] leading-relaxed whitespace-pre-wrap">
                      {review.comment}
                    </p>
                  </motion.article>
                ))}
              </AnimatePresence>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
