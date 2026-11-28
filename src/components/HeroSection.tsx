import { ArrowRight, Tag } from 'lucide-react';
import { PROMO_COUPONS } from '../lib/api.ts';

interface HeroSectionProps {
  selectedCoupon: string;
  onSelectCoupon: (code: string) => void;
  onFilterCategory: (categoryId: string) => void;
  onFilterBudget: (maxPrice: number, category?: string) => void;
  onShopNow: () => void;
  onOpenOrders: () => void;
}

export function HeroSection({
  selectedCoupon,
  onSelectCoupon,
  onFilterCategory,
  onFilterBudget,
  onShopNow,
  onOpenOrders,
}: HeroSectionProps) {
  return (
    <section className="space-y-6">
      {/* Main Split Editorial Hero */}
      <div className="grid grid-cols-1 lg:grid-cols-12 bg-white border border-slate-200 rounded-2xl overflow-hidden items-stretch">
        <div className="lg:col-span-5 p-6 sm:p-10 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <p className="text-xs font-medium uppercase tracking-wider text-amber-700">
              VeroMart Curated Collection · Free Express Delivery ₹999+
            </p>
            <h1 className="font-display text-3xl sm:text-4xl lg:text-[2.6rem] font-bold tracking-tight text-slate-900 leading-[1.12] text-balance">
              Precision tech, athletic footwear &amp; home craft.
            </h1>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-md">
              Verified inventory with instant promo savings, flexible UPI, Card, or Cash on Delivery checkout, and live milestone shipment tracking.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onShopNow}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Shop Featured</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onOpenOrders}
              className="px-4 py-2.5 text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Track Shipment
            </button>
          </div>
        </div>

        <div className="lg:col-span-7 relative min-h-[240px] sm:min-h-[320px] lg:min-h-[380px] bg-stone-100">
          <img
            src="/src/assets/images/hero_veromart_showcase_1795858518415.jpg"
            alt="Curated VeroMart electronics collection including wireless ANC headphones, titanium smartwatch, and mechanical keyboard"
            referrerPolicy="no-referrer"
            className="w-full h-full lg:h-full object-cover"
          />
          <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-slate-950/75 via-slate-950/30 to-transparent flex items-end p-5">
            <div className="flex items-center gap-3 text-xs text-white/95">
              <span>AuraPulse ANC</span>
              <span aria-hidden="true">·</span>
              <span>Horizon Pro Watch</span>
              <span aria-hidden="true">·</span>
              <span>ZenMechanical 75%</span>
            </div>
          </div>
        </div>
      </div>

      {/* 4 Curated Category & Budget Spotlights */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onFilterCategory('cat_audio')}
          className="group text-left bg-white border border-slate-200 hover:border-slate-300 rounded-xl p-4 flex items-center gap-4 transition-all hover:-translate-y-0.5 cursor-pointer"
        >
          <img
            src="/src/assets/images/prod_audio_headphones_1795858519488.jpg"
            alt="Audio & ANC Headphones"
            referrerPolicy="no-referrer"
            className="w-16 h-16 rounded-lg object-cover shrink-0 bg-stone-100"
          />
          <div className="min-w-0">
            <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">Audio &amp; Sound</p>
            <p className="font-display text-sm font-semibold text-slate-900 truncate group-hover:text-amber-700">
              ANC &amp; Studio Gear
            </p>
            <p className="text-xs text-slate-500 mt-0.5 font-mono-num">From ₹899</p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onFilterCategory('cat_wearables')}
          className="group text-left bg-white border border-slate-200 hover:border-slate-300 rounded-xl p-4 flex items-center gap-4 transition-all hover:-translate-y-0.5 cursor-pointer"
        >
          <img
            src="/src/assets/images/prod_wearable_watch_1795858519322.jpg"
            alt="Wearables & Titanium Smartwatches"
            referrerPolicy="no-referrer"
            className="w-16 h-16 rounded-lg object-cover shrink-0 bg-stone-100"
          />
          <div className="min-w-0">
            <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">Wearables</p>
            <p className="font-display text-sm font-semibold text-slate-900 truncate group-hover:text-amber-700">
              Titanium Watches
            </p>
            <p className="text-xs text-slate-500 mt-0.5 font-mono-num">From ₹1,899</p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onFilterBudget(999)}
          className="group text-left bg-white border border-slate-200 hover:border-slate-300 rounded-xl p-4 flex items-center gap-4 transition-all hover:-translate-y-0.5 cursor-pointer"
        >
          <img
            src="/src/assets/images/prod_beauty_serum_1795858521926.jpg"
            alt="Value Picks Under ₹999"
            referrerPolicy="no-referrer"
            className="w-16 h-16 rounded-lg object-cover shrink-0 bg-stone-100"
          />
          <div className="min-w-0">
            <p className="text-[11px] font-medium uppercase tracking-wider text-amber-700">Budget Picks</p>
            <p className="font-display text-sm font-semibold text-slate-900 truncate group-hover:text-amber-700">
              Everything Under ₹999
            </p>
            <p className="text-xs text-slate-500 mt-0.5">Skincare, tees &amp; gear</p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onFilterCategory('cat_home')}
          className="group text-left bg-white border border-slate-200 hover:border-slate-300 rounded-xl p-4 flex items-center gap-4 transition-all hover:-translate-y-0.5 cursor-pointer"
        >
          <img
            src="/src/assets/images/prod_home_ceramic_1795858522817.jpg"
            alt="Home & Kitchen Craft"
            referrerPolicy="no-referrer"
            className="w-16 h-16 rounded-lg object-cover shrink-0 bg-stone-100"
          />
          <div className="min-w-0">
            <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">Home &amp; Living</p>
            <p className="font-display text-sm font-semibold text-slate-900 truncate group-hover:text-amber-700">
              Ceramics &amp; Lighting
            </p>
            <p className="text-xs text-slate-500 mt-0.5 font-mono-num">From ₹1,199</p>
          </div>
        </button>
      </div>

      {/* Interactive Promotional Coupon Toolbar */}
      <div className="bg-slate-900 text-white rounded-xl px-4 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs">
          <Tag className="w-4 h-4 text-amber-400 shrink-0" />
          <span className="font-semibold text-amber-300">Active Promo Codes</span>
          <span className="text-slate-400 hidden sm:inline">· Click any code to apply automatically at checkout</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {PROMO_COUPONS.map((c) => {
            const isSelected = selectedCoupon === c.code;
            return (
              <button
                key={c.code}
                type="button"
                onClick={() => onSelectCoupon(c.code)}
                className={`px-3 py-1.5 rounded-lg text-xs font-mono-num font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
                  isSelected
                    ? 'bg-amber-400 text-slate-950 border-amber-400'
                    : 'bg-slate-800 text-amber-200 border-slate-700 hover:border-amber-400/70'
                }`}
              >
                {c.code} · {c.label}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
