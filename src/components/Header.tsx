import { Mail, MapPin, Search, ShieldCheck, ShoppingBag, User as UserIcon } from 'lucide-react';
import type { DeliveryLocation, User } from '../types.ts';

interface HeaderProps {
  user: User | null;
  cartCount: number;
  emailCount: number;
  activeView: 'store' | 'admin';
  location: DeliveryLocation;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onNavigateView: (view: 'store' | 'admin') => void;
  onScrollToCatalog: () => void;
  onOpenLocation: () => void;
  onOpenAuth: () => void;
  onLogout: () => void;
  onOpenOrders: () => void;
  onOpenMailbox: () => void;
  onToggleCart: () => void;
}

export function Header({
  user,
  cartCount,
  emailCount,
  activeView,
  location,
  searchQuery,
  onSearchChange,
  onNavigateView,
  onScrollToCatalog,
  onOpenLocation,
  onOpenAuth,
  onLogout,
  onOpenOrders,
  onOpenMailbox,
  onToggleCart,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-40 bg-slate-900 text-white border-b border-slate-800">
      {/* Main 3-Zone Top Bar */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => onNavigateView('store')}
          className="font-display text-xl font-bold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer hover:text-amber-400 transition-colors"
        >
          VeroMart
        </button>

        {/* Zone 2: Concise Single-Line Navigation Links */}
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-300">
          <button
            type="button"
            onClick={() => {
              onNavigateView('store');
              onScrollToCatalog();
            }}
            className="hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Catalog
          </button>
          <button
            type="button"
            onClick={onOpenOrders}
            className="hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Track Orders
          </button>
          <button
            type="button"
            onClick={onOpenLocation}
            className="inline-flex items-center gap-1.5 hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <MapPin className="w-3.5 h-3.5 text-amber-400" />
            <span>
              {location.city} {location.pincode}
            </span>
          </button>
          <button
            type="button"
            onClick={onOpenMailbox}
            className="inline-flex items-center gap-1.5 hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Mail className="w-3.5 h-3.5 text-slate-400" />
            <span>Mailbox ({emailCount})</span>
          </button>
          {user?.role === 'admin' && (
            <button
              type="button"
              onClick={() => onNavigateView(activeView === 'admin' ? 'store' : 'admin')}
              className={`inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeView === 'admin'
                  ? 'text-amber-400 font-semibold'
                  : 'text-amber-300 hover:text-amber-200'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>{activeView === 'admin' ? 'Storefront' : 'Admin Panel'}</span>
            </button>
          )}
        </nav>

        {/* Zone 3: Account & Cart Primary Actions */}
        <div className="flex items-center gap-3 shrink-0">
          {user ? (
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onOpenAuth}
                className="hidden sm:inline-flex items-center gap-1.5 text-xs font-medium text-slate-300 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
              >
                <UserIcon className="w-3.5 h-3.5 text-amber-400" />
                <span className="max-w-[110px] truncate">{user.name}</span>
              </button>
              <button
                type="button"
                onClick={onLogout}
                className="text-xs font-medium text-slate-400 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
              >
                Sign out
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="px-3.5 py-2 text-xs font-semibold text-slate-100 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign In
            </button>
          )}

          <button
            type="button"
            onClick={onToggleCart}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4" />
            <span>Cart</span>
            <span className="font-mono-num font-bold">({cartCount})</span>
          </button>
        </div>
      </div>

      {/* Storefront Search & Quick Utility Strip (Desktop/Mobile compact) */}
      {activeView === 'store' && (
        <div className="bg-slate-800/80 border-t border-slate-800">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2 flex items-center gap-3">
            <div className="relative flex-1 max-w-2xl">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search headphones, titanium smartwatches, running shoes, skincare..."
                className="w-full pl-9 pr-4 py-1.5 text-sm bg-slate-900/90 text-white placeholder-slate-400 border border-slate-700 rounded-lg focus:outline-none focus:border-amber-400 transition-colors"
              />
            </div>

            <div className="flex md:hidden items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onOpenOrders}
                className="px-2.5 py-1.5 text-xs font-medium text-slate-200 bg-slate-900 border border-slate-700 rounded-lg whitespace-nowrap"
              >
                Orders
              </button>
              <button
                type="button"
                onClick={onOpenMailbox}
                className="px-2.5 py-1.5 text-xs font-medium text-slate-200 bg-slate-900 border border-slate-700 rounded-lg whitespace-nowrap"
              >
                Mail ({emailCount})
              </button>
            </div>

            <p className="hidden lg:block text-xs text-slate-300 ml-auto whitespace-nowrap">
              Free Express Delivery over <span className="font-mono-num font-semibold text-amber-300">₹999</span> · {location.eta}
            </p>
          </div>
        </div>
      )}
    </header>
  );
}
