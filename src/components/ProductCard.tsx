import { Heart, ShoppingCart, Star } from 'lucide-react';
import { formatINR } from '../lib/api.ts';
import type { Product } from '../types.ts';
import { ProductVisual } from './ProductVisual.tsx';

interface ProductCardProps {
  product: Product;
  isWishlisted: boolean;
  onToggleWishlist: (productId: string) => void;
  onOpenDetail: (product: Product) => void;
  onAddToCart: (product: Product) => void;
}

export function ProductCard({
  product,
  isWishlisted,
  onToggleWishlist,
  onOpenDetail,
  onAddToCart,
}: ProductCardProps) {
  const outOfStock = product.stock <= 0;
  const discountPct =
    product.mrp && product.mrp > product.price
      ? Math.round(((product.mrp - product.price) / product.mrp) * 100)
      : 0;

  return (
    <article className="group bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col justify-between transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
      <div>
        {/* 4:3 Uniform Studio Visual */}
        <div
          onClick={() => onOpenDetail(product)}
          className="relative aspect-[4/3] w-full overflow-hidden cursor-pointer bg-stone-100"
        >
          <ProductVisual
            image={product.image}
            visualKey={product.visualKey}
            name={product.name}
            categoryName={product.categoryName}
            className="w-full h-full"
          />
          <button
            type="button"
            aria-label={isWishlisted ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
            onClick={(e) => {
              e.stopPropagation();
              onToggleWishlist(product.id);
            }}
            className={`absolute top-2.5 right-2.5 w-8 h-8 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
              isWishlisted
                ? 'bg-rose-600 text-white'
                : 'bg-white/90 text-slate-600 hover:text-rose-600 border border-slate-200/80'
            }`}
          >
            <Heart className="w-4 h-4" fill={isWishlisted ? 'currentColor' : 'none'} />
          </button>
        </div>

        {/* Clean Unboxed Metadata + Title */}
        <div className="p-4 space-y-2">
          <div className="flex items-center justify-between gap-2 text-[12px] text-slate-500">
            <span className="uppercase tracking-wider truncate">{product.categoryName}</span>
            <span className="inline-flex items-center gap-1 shrink-0 font-mono-num text-slate-700 font-medium">
              <Star className="w-3.5 h-3.5 text-amber-500" fill="currentColor" />
              {product.rating.toFixed(1)}
              <span className="text-slate-400">({product.reviewCount})</span>
            </span>
          </div>

          <h3
            onClick={() => onOpenDetail(product)}
            className="font-display text-base font-semibold text-slate-900 leading-snug line-clamp-2 cursor-pointer group-hover:text-amber-700 transition-colors"
          >
            {product.name}
          </h3>
        </div>
      </div>

      {/* Aligned Price & Action Footer */}
      <div className="px-4 pb-4 pt-1 space-y-3">
        <div className="flex items-baseline justify-between gap-2">
          <div className="flex items-baseline gap-2">
            <span className="font-mono-num text-[17px] font-bold text-slate-900">
              {formatINR(product.price)}
            </span>
            {product.mrp && product.mrp > product.price && (
              <span className="font-mono-num text-xs text-slate-400 line-through">
                {formatINR(product.mrp)}
              </span>
            )}
          </div>
          {discountPct > 0 && (
            <span className="text-xs font-semibold text-emerald-700 font-mono-num">
              {discountPct}% off
            </span>
          )}
        </div>

        <div className="flex items-center justify-between gap-2">
          <span
            className={`text-xs font-medium ${
              outOfStock
                ? 'text-rose-600'
                : product.stock <= 5
                ? 'text-amber-700'
                : 'text-slate-500'
            }`}
          >
            {outOfStock ? 'Out of stock' : product.stock <= 5 ? `Only ${product.stock} left` : 'In stock'}
          </span>

          <button
            type="button"
            disabled={outOfStock}
            onClick={() => onAddToCart(product)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-amber-600 disabled:bg-slate-300 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ShoppingCart className="w-3.5 h-3.5" />
            <span>{outOfStock ? 'Sold Out' : 'Add to Cart'}</span>
          </button>
        </div>
      </div>
    </article>
  );
}
