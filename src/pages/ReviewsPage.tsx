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
    <div className="salon-bg-silk min-h-[82vh] text-[#231A1A]">
      {/* Clean Editorial Header */}
      <section className="salon-hero-glow border-b border-[#EAE0D7]">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="max-w-[1600px] mx-auto px-5 sm:px-8 lg:px-12 xl:px-16 py-14 sm:py-20 flex flex-col md:flex-row md:items-end justify-between gap-8"
        >
          <div>
            <p className="text-sm font-semibold text-[#875F1E] mb-3">
              Live Guest Feedback
            </p>
            <h1 className="font-serif text-4xl sm:text-6xl font-semibold tracking-tight text-[#181110] mb-3 leading-tight">
              Reviews &amp; <em className="italic font-medium text-[#681E31]">Ratings</em>
            </h1>
            <p className="text-base sm:text-[17px] text-[#463835] max-w-xl leading-relaxed">
              Every review shared below publishes live so visitors at {STUDIO.name} can read
              authentic experiences from Godhra.
            </p>
          </div>

          <div className="flex items-center gap-8 bg-white border border-[#E5D8CC] rounded-2xl px-7 py-5 shrink-0 shadow-[0_14px_34px_-22px_rgba(24,17,16,0.16)]">
            <div>
              <p className="text-[13px] font-medium text-[#6B5852]">
                Google Rating
              </p>
              <div className="flex items-center gap-1.5 mt-1 tabular-nums">
                <span className="font-serif text-4xl font-semibold text-[#181110] leading-none">
                  {STUDIO.googleRating}
                </span>
                <Star className="w-5 h-5 fill-[#A67C37] text-[#A67C37]" />
              </div>
            </div>
            <div className="w-px h-11 bg-[#E7DDD4]" />
            <div>
              <p className="text-[13px] font-medium text-[#6B5852]">
                Website Reviews
              </p>
              <p className="font-serif text-4xl font-semibold text-[#181110] leading-none tabular-nums mt-1">
                {reviews.length}
                {reviews.length > 0 && (
                  <span className="font-sans text-sm font-normal text-[#6B5852] ml-2">
                    ({liveAverage} avg)
                  </span>
                )}
              </p>
            </div>
          </div>
        </motion.div>
      </section>

      <section className="max-w-[1600px] mx-auto px-5 sm:px-8 lg:px-12 xl:px-16 py-16 pb-24 grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
        {/* Write a Review Form */}
        <div className="lg:col-span-5 bg-white border border-[#E5D8CC] rounded-2xl p-7 sm:p-9 lg:sticky lg:top-24 shadow-[0_16px_40px_-26px_rgba(24,17,16,0.16)]">
          <p className="text-sm font-semibold text-[#875F1E] mb-2">
            Share Your Visit
          </p>
          <h2 className="font-serif text-3xl font-semibold text-[#181110] mb-2">
            Write a Review
          </h2>
          <p className="text-sm text-[#4F403C] mb-6 leading-relaxed">
            No login required — your feedback goes live on the website immediately.
          </p>

          {!isSupabaseConfigured && (
            <div className="mb-4 border border-[#D4B1B7] bg-[#FDF4F5] px-4 py-3 text-xs text-[#4D1724] leading-relaxed">
              Supabase environment variables (<code className="font-mono">VITE_SUPABASE_URL</code>{' '}
              and <code className="font-mono">VITE_SUPABASE_ANON_KEY</code>) are needed to save
              and display live reviews.
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="mb-4 border border-[#D4B1B7] bg-[#FDF4F5] px-4 py-3 text-xs text-[#4D1724]"
            >
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="review-name"
                className="block text-[11px] uppercase tracking-[0.12em] font-semibold text-[#3F3533] mb-1.5"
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
                className="w-full px-3.5 py-2.5 text-sm bg-[#FBF9F6] border border-[#D6C9B8] text-[#171211] focus:outline-none focus:border-[#4D1724]"
              />
            </div>

            <div>
              <span className="block text-[11px] uppercase tracking-[0.12em] font-semibold text-[#3F3533] mb-2">
                Your Rating *
              </span>
              <div className="flex items-center gap-1" role="radiogroup" aria-label="Star rating">
                {[1, 2, 3, 4, 5].map((value) => (
                  <button
                    key={value}
                    type="button"
                    role="radio"
                    aria-checked={rating === value}
                    aria-label={`${value} star${value > 1 ? 's' : ''}`}
                    onClick={() => setRating(value)}
                    className="p-1 hover:opacity-80 transition-opacity cursor-pointer"
                  >
                    <Star
                      className={`w-6 h-6 transition-colors ${
                        value <= rating
                          ? 'fill-[#C29E61] text-[#C29E61]'
                          : 'text-[#CFC3B4]'
                      }`}
                    />
                  </button>
                ))}
                <span className="ml-2 text-xs font-medium text-[#5C514E] tabular-nums">
                  {rating} / 5
                </span>
              </div>
            </div>

            <div>
              <label
                htmlFor="review-service"
                className="block text-[11px] uppercase tracking-[0.12em] font-semibold text-[#3F3533] mb-1.5"
              >
                Service Taken (optional)
              </label>
              <select
                id="review-service"
                value={serviceName}
                onChange={(e) => setServiceName(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-[#FBF9F6] border border-[#D6C9B8] text-[#171211] focus:outline-none focus:border-[#4D1724]"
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
                className="block text-[11px] uppercase tracking-[0.12em] font-semibold text-[#3F3533] mb-1.5"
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
                className="w-full px-3.5 py-2.5 text-sm bg-[#FBF9F6] border border-[#D6C9B8] text-[#171211] focus:outline-none focus:border-[#4D1724] resize-y"
              />
            </div>

            <button
              type="submit"
              disabled={submitting || !isSupabaseConfigured}
              className="w-full inline-flex items-center justify-center gap-2 py-3.5 px-5 text-[11.5px] font-semibold tracking-[0.16em] uppercase text-[#FBF9F6] bg-[#171211] hover:bg-[#4D1724] transition-colors disabled:opacity-60 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{submitting ? 'Publishing Review...' : 'Post Review Live'}</span>
            </button>
          </form>
        </div>

        {/* Unboxed Editorial Pull-Quote Reviews List */}
        <div className="lg:col-span-7">
          <div className="flex items-baseline justify-between border-b border-[#DDD2C5] pb-4 mb-2">
            <h2 className="font-serif text-3xl font-medium text-[#171211]">
              Guest Reflections
            </h2>
            <span className="text-xs text-[#6E605B] tabular-nums">
              {reviews.length} {reviews.length === 1 ? 'review' : 'reviews'}
            </span>
          </div>

          {loading ? (
            <div className="divide-y divide-[#E6DDD1]">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-28 py-8 bg-transparent animate-pulse" />
              ))}
            </div>
          ) : reviews.length === 0 ? (
            <div className="py-16 border-b border-[#E6DDD1]">
              <h3 className="font-serif text-3xl font-medium text-[#171211] mb-2">
                No website reviews posted yet
              </h3>
              <p className="text-sm text-[#5C514E] max-w-md font-light">
                Be the first guest to share your experience at {STUDIO.name}. Your review will
                appear here immediately for everyone.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#E2D8CC] border-b border-[#E2D8CC]">
              <AnimatePresence initial={false}>
                {reviews.map((review, index) => (
                  <motion.article
                    key={review.id}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: 0.35,
                      delay: Math.min(index * 0.04, 0.2),
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    className="py-8 flex flex-col sm:flex-row sm:items-start gap-6"
                  >
                    <div className="sm:w-48 shrink-0">
                      <div
                        className="flex items-center gap-0.5 mb-2"
                        aria-label={`${review.rating} out of 5 stars`}
                      >
                        {Array.from({ length: 5 }).map((_, i) => (
                          <Star
                            key={i}
                            className={`w-3.5 h-3.5 ${
                              i < review.rating
                                ? 'fill-[#C29E61] text-[#C29E61]'
                                : 'text-[#DED5CA]'
                            }`}
                          />
                        ))}
                      </div>
                      <h3 className="text-sm font-semibold text-[#171211]">
                        {review.reviewerName}
                      </h3>
                      <p className="text-xs text-[#7B6D67] mt-0.5 tabular-nums">
                        {review.serviceName ? `${review.serviceName} · ` : ''}
                        {new Date(review.createdAt).toLocaleDateString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </p>
                    </div>
                    <p className="font-serif text-xl sm:text-[23px] italic text-[#2B2321] leading-snug whitespace-pre-wrap flex-1">
                      &ldquo;{review.comment}&rdquo;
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
