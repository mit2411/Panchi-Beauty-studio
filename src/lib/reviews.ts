import { isSupabaseConfigured, requireSupabase, supabase } from './supabase';

export interface ReviewRecord {
  id: string;
  reviewerName: string;
  rating: number;
  serviceName: string;
  comment: string;
  createdAt: string;
}

interface ReviewRow {
  id: string;
  reviewer_name: string;
  rating: number;
  service_name: string | null;
  comment: string;
  created_at: string;
}

function mapReview(row: ReviewRow): ReviewRecord {
  return {
    id: row.id,
    reviewerName: row.reviewer_name,
    rating: Number(row.rating),
    serviceName: row.service_name ?? '',
    comment: row.comment,
    createdAt: row.created_at,
  };
}

export async function fetchReviews(limitCount = 100): Promise<ReviewRecord[]> {
  if (!isSupabaseConfigured || !supabase) return [];
  const { data, error } = await supabase
    .from('reviews')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limitCount);

  if (error) {
    throw new Error(error.message || 'Unable to load reviews.');
  }

  return ((data ?? []) as ReviewRow[]).map(mapReview);
}

export async function submitReview(input: {
  reviewerName: string;
  rating: number;
  serviceName: string;
  comment: string;
}): Promise<ReviewRecord> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('reviews')
    .insert({
      reviewer_name: input.reviewerName.trim().slice(0, 80),
      rating: Math.min(5, Math.max(1, Math.round(input.rating))),
      service_name: input.serviceName.trim().slice(0, 120),
      comment: input.comment.trim().slice(0, 800),
    })
    .select('*')
    .single();

  if (error || !data) {
    throw new Error(error?.message || 'Unable to post your review.');
  }

  return mapReview(data as ReviewRow);
}

export async function deleteReview(reviewId: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.from('reviews').delete().eq('id', reviewId);
  if (error) {
    throw new Error(error.message || 'Unable to delete review.');
  }
}

export function subscribeToReviews(
  onChange: () => void
): () => void {
  if (!isSupabaseConfigured || !supabase) {
    return () => {};
  }

  const client = supabase;
  const channel = client
    .channel('public-reviews-live')
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'reviews' },
      () => {
        onChange();
      }
    )
    .subscribe();

  return () => {
    client.removeChannel(channel);
  };
}
