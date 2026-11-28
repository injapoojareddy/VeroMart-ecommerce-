import { useEffect, useState, type FormEvent } from 'react';
import { Check, Heart, ShoppingBag, Star, X } from 'lucide-react';
import { apiFetch, formatINR } from '../lib/api.ts';
import type { Product, Review, User } from '../types.ts';
import { ProductVisual } from './ProductVisual.tsx';

interface ProductModalProps {
  product: Product | null;
  user: User | null;
  isWishlisted: boolean;
  onClose: () => void;
  onAddToCart: (product: Product, quantity: number) => void;
  onToggleWishlist: (productId: string) => void;
  onOpenAuth: () => void;
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}

export function ProductModal({
  product,
  user,
  isWishlisted,
  onClose,
  onAddToCart,
  onToggleWishlist,
  onOpenAuth,
  onNotify,
}: ProductModalProps) {
  const [quantity, setQuantity] = useState(1);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loadingReviews, setLoadingReviews] = useState(false);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!product) return;
    setQuantity(1);
    setLoadingReviews(true);
    apiFetch<{ reviews: Review[] }>(`/api/reviews?productId=${encodeURIComponent(product.id)}`)
      .then((res) => setReviews(res.reviews || []))
      .catch(() => setReviews([]))
      .finally(() => setLoadingReviews(false));
  }, [product]);

  if (!product) return null;

  async function handleSubmitReview(e: FormEvent) {
    e.preventDefault();
    if (!product) return;
    if (!user) {
      onOpenAuth();
      return;
    }
    if (!comment.trim()) return;
    setSubmitting(true);
    try {
      const res = await apiFetch<{ review: Review }>('/api/reviews', {
        method: 'POST',
        body: JSON.stringify({ productId: product.id, rating, comment: comment.trim() }),
      });
      setReviews((prev) => [res.review, ...prev]);
      setComment('');
      onNotify('Review published!', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to post review', 'error');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
      <div className="bg-white rounded-2xl border border-slate-200 max-w-4xl w-full max-h-[90vh] overflow-y-auto shadow-xl">
        <div className="sticky top-0 z-10 bg-white/95 backdrop-blur-xs border-b border-slate-200 px-6 py-4 flex items-center justify-between">
          <div className="text-xs text-slate-500 uppercase tracking-wider">
            {product.categoryName} · {product.id}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 cursor-pointer"
            aria-label="Close product modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-8">
          {/* Contiguous Purchase Module */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
            <div className="md:col-span-6 aspect-[4/3] rounded-xl overflow-hidden border border-slate-200 bg-stone-100">
              <ProductVisual
                image={product.image}
                visualKey={product.visualKey}
                name={product.name}
                categoryName={product.categoryName}
                className="w-full h-full"
              />
            </div>

            <div className="md:col-span-6 space-y-5">
              <div>
                <h2 className="font-display text-2xl font-bold text-slate-900 leading-tight">
                  {product.name}
                </h2>
                <div className="flex items-center gap-2 mt-2 text-xs text-slate-600">
                  <span className="inline-flex items-center gap-1 font-mono-num font-semibold text-slate-900">
                    <Star className="w-3.5 h-3.5 text-amber-500" fill="currentColor" />
                    {product.rating.toFixed(1)}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{product.reviewCount} verified reviews</span>
                  <span aria-hidden="true">·</span>
                  <span className={product.stock > 0 ? 'text-emerald-700 font-medium' : 'text-rose-600 font-medium'}>
                    {product.stock > 0 ? `${product.stock} in stock` : 'Out of stock'}
                  </span>
                </div>
              </div>

              <div className="flex items-baseline gap-3">
                <span className="font-mono-num text-3xl font-bold text-slate-900">
                  {formatINR(product.price)}
                </span>
                {product.mrp && product.mrp > product.price && (
                  <span className="font-mono-num text-sm text-slate-400 line-through">
                    {formatINR(product.mrp)}
                  </span>
                )}
                <span className="text-xs text-slate-500">Inclusive of all taxes</span>
              </div>

              <p className="text-sm text-slate-600 leading-relaxed">{product.description}</p>

              {product.specs.length > 0 && (
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-700 pt-1">
                  {product.specs.map((spec) => (
                    <li key={spec} className="flex items-center gap-2">
                      <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span>{spec}</span>
                    </li>
                  ))}
                </ul>
              )}

              <div className="pt-2 flex flex-wrap items-center gap-3">
                <div className="inline-flex items-center border border-slate-300 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    className="px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                  >
                    −
                  </button>
                  <span className="px-3 py-2 text-sm font-mono-num font-semibold text-slate-900">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.min(Math.max(1, product.stock), q + 1))}
                    className="px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                  >
                    +
                  </button>
                </div>

                <button
                  type="button"
                  disabled={product.stock <= 0}
                  onClick={() => {
                    onAddToCart(product, quantity);
                    onClose();
                  }}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-slate-900 hover:bg-amber-600 disabled:bg-slate-300 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                >
                  <ShoppingBag className="w-4 h-4" />
                  <span>Add to Cart</span>
                </button>

                <button
                  type="button"
                  onClick={() => onToggleWishlist(product.id)}
                  className={`p-2.5 rounded-lg border transition-colors cursor-pointer ${
                    isWishlisted
                      ? 'bg-rose-50 border-rose-200 text-rose-600'
                      : 'border-slate-300 text-slate-600 hover:text-rose-600'
                  }`}
                  aria-label="Toggle wishlist"
                >
                  <Heart className="w-4 h-4" fill={isWishlisted ? 'currentColor' : 'none'} />
                </button>
              </div>
            </div>
          </div>

          {/* Customer Reviews */}
          <div className="border-t border-slate-200 pt-6 grid grid-cols-1 md:grid-cols-12 gap-6">
            <div className="md:col-span-5 space-y-3">
              <h3 className="font-display text-base font-semibold text-slate-900">Write a Review</h3>
              <form onSubmit={handleSubmitReview} className="space-y-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Rating</label>
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((num) => (
                      <button
                        key={num}
                        type="button"
                        onClick={() => setRating(num)}
                        className="p-1 cursor-pointer"
                      >
                        <Star
                          className={`w-5 h-5 ${num <= rating ? 'text-amber-500' : 'text-slate-300'}`}
                          fill="currentColor"
                        />
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Review Comment</label>
                  <textarea
                    rows={3}
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder={user ? 'Share build quality, sizing, or performance notes...' : 'Sign in to post a verified review'}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-slate-900"
                  />
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
                >
                  {user ? (submitting ? 'Submitting...' : 'Submit Review') : 'Sign In to Review'}
                </button>
              </form>
            </div>

            <div className="md:col-span-7 space-y-3">
              <h3 className="font-display text-base font-semibold text-slate-900">
                Verified Customer Feedback ({reviews.length})
              </h3>
              {loadingReviews ? (
                <p className="text-sm text-slate-500">Loading reviews...</p>
              ) : reviews.length === 0 ? (
                <p className="text-sm text-slate-500 bg-slate-50 border border-slate-200 rounded-xl p-4">
                  No reviews yet. Be the first verified buyer to review this item.
                </p>
              ) : (
                <div className="space-y-3">
                  {reviews.map((rev) => (
                    <div key={rev.id} className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-900">{rev.customerName}</span>
                        <span className="text-slate-500 font-mono-num">
                          {new Date(rev.createdAt).toLocaleDateString('en-IN')}
                        </span>
                      </div>
                      <div className="flex items-center gap-1 text-amber-500">
                        {Array.from({ length: rev.rating }).map((_, idx) => (
                          <Star key={idx} className="w-3.5 h-3.5" fill="currentColor" />
                        ))}
                        <span className="ml-2 text-[11px] text-emerald-700 font-medium">Verified Purchase</span>
                      </div>
                      <p className="text-sm text-slate-700 leading-relaxed">{rev.comment}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
