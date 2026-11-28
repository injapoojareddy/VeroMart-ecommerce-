import { ArrowRight, ShoppingBag, Trash2, Truck, X } from 'lucide-react';
import { formatINR } from '../lib/api.ts';
import type { CartItem } from '../types.ts';
import { ProductVisual } from './ProductVisual.tsx';

interface CartDrawerProps {
  open: boolean;
  items: CartItem[];
  selectedCoupon: string;
  onClose: () => void;
  onUpdateQty: (productId: string, qty: number) => void;
  onRemoveItem: (productId: string) => void;
  onProceedToCheckout: () => void;
}

export function CartDrawer({
  open,
  items,
  selectedCoupon,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onProceedToCheckout,
}: CartDrawerProps) {
  if (!open) return null;

  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const freeShippingTarget = 999;
  const remaining = Math.max(0, freeShippingTarget - subtotal);
  const progress = Math.min(100, Math.round((subtotal / freeShippingTarget) * 100));

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs" onClick={onClose} />
      <aside className="relative z-10 w-full max-w-md bg-white h-full flex flex-col border-l border-slate-200 shadow-2xl">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-5 h-5 text-slate-900" />
            <h2 className="font-display text-lg font-bold text-slate-900">
              Your Bag ({items.reduce((s, i) => s + i.quantity, 0)})
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 cursor-pointer"
            aria-label="Close cart"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Free Delivery Progress */}
        <div className="px-6 py-3 bg-slate-50 border-b border-slate-200 space-y-2">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-700">
            <Truck className="w-4 h-4 text-emerald-600 shrink-0" />
            {remaining === 0 ? (
              <span className="text-emerald-700 font-semibold">
                Unlocked: Free Express Delivery on this order
              </span>
            ) : (
              <span>
                Add <span className="font-mono-num font-bold text-slate-900">{formatINR(remaining)}</span> more for Free Express Delivery
              </span>
            )}
          </div>
          <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
            <div
              className="h-full bg-emerald-600 transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>

        {/* Cart Items */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12 space-y-3">
              <ShoppingBag className="w-10 h-10 text-slate-300" />
              <p className="font-display text-base font-semibold text-slate-900">Your shopping bag is empty</p>
              <p className="text-xs text-slate-500 max-w-xs">
                Browse featured electronics, wearables, footwear, and wellness essentials to get started.
              </p>
            </div>
          ) : (
            items.map((item) => (
              <div
                key={item.productId}
                className="flex gap-4 pb-4 border-b border-slate-100 last:border-b-0"
              >
                <div className="w-20 h-16 rounded-lg overflow-hidden border border-slate-200 shrink-0 bg-stone-100">
                  <ProductVisual
                    image={item.image}
                    visualKey={item.visualKey}
                    name={item.name}
                    className="w-full h-full"
                  />
                </div>
                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="text-sm font-semibold text-slate-900 line-clamp-2 leading-snug">
                      {item.name}
                    </h4>
                    <button
                      type="button"
                      onClick={() => onRemoveItem(item.productId)}
                      className="text-slate-400 hover:text-rose-600 p-1 cursor-pointer shrink-0"
                      aria-label={`Remove ${item.name}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <div className="inline-flex items-center border border-slate-300 rounded-md">
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.productId, item.quantity - 1)}
                        className="px-2 py-0.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                      >
                        −
                      </button>
                      <span className="px-2.5 py-0.5 text-xs font-mono-num font-semibold text-slate-900">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.productId, Math.min(item.stock, item.quantity + 1))}
                        className="px-2 py-0.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                      >
                        +
                      </button>
                    </div>
                    <span className="font-mono-num text-sm font-bold text-slate-900">
                      {formatINR(item.price * item.quantity)}
                    </span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        {items.length > 0 && (
          <div className="p-6 border-t border-slate-200 bg-slate-50 space-y-4">
            <div className="space-y-1.5 text-sm">
              <div className="flex items-center justify-between text-slate-600">
                <span>Subtotal</span>
                <span className="font-mono-num font-semibold text-slate-900">{formatINR(subtotal)}</span>
              </div>
              {selectedCoupon && (
                <div className="flex items-center justify-between text-xs text-emerald-700 font-medium">
                  <span>Selected Promo Code</span>
                  <span className="font-mono-num font-bold">{selectedCoupon}</span>
                </div>
              )}
              <p className="text-[11px] text-slate-500">Taxes (18% GST) &amp; promo discounts calculated at checkout.</p>
            </div>

            <button
              type="button"
              onClick={onProceedToCheckout}
              className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 text-sm font-semibold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-lg transition-colors cursor-pointer"
            >
              <span>Proceed to Checkout</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
