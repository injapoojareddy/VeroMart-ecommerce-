import { useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { AlertTriangle, RotateCcw, ShieldCheck, SlidersHorizontal, Truck } from 'lucide-react';
import { AdminDashboard } from './components/AdminDashboard.tsx';
import { AuthModal } from './components/AuthModal.tsx';
import { CartDrawer } from './components/CartDrawer.tsx';
import { CheckoutModal } from './components/CheckoutModal.tsx';
import { Header } from './components/Header.tsx';
import { HeroSection } from './components/HeroSection.tsx';
import { LocationModal } from './components/LocationModal.tsx';
import { MailboxModal } from './components/MailboxModal.tsx';
import { OrdersModal } from './components/OrdersModal.tsx';
import { ProductCard } from './components/ProductCard.tsx';
import { ProductModal } from './components/ProductModal.tsx';
import { apiFetch, setAuthToken } from './lib/api.ts';
import { auth } from './lib/firebase.ts';
import type { CartItem, Category, DeliveryLocation, EmailRecord, Product, User } from './types.ts';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [activeView, setActiveView] = useState<'store' | 'admin'>('store');

  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loadingCatalog, setLoadingCatalog] = useState(true);

  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [maxPrice, setMaxPrice] = useState<number | null>(null);
  const [sortBy, setSortBy] = useState<'featured' | 'rating' | 'price_asc' | 'price_desc'>('featured');

  const [cart, setCart] = useState<CartItem[]>([]);
  const [wishlist, setWishlist] = useState<string[]>([]);
  const [selectedCoupon, setSelectedCoupon] = useState('');
  const [emailCount, setEmailCount] = useState(1);

  const [location, setLocation] = useState<DeliveryLocation>({
    city: 'Bengaluru',
    state: 'KA',
    pincode: '560038',
    eta: 'Tomorrow by 6 PM',
  });

  // Modals / Drawers
  const [cartOpen, setCartOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [ordersOpen, setOrdersOpen] = useState(false);
  const [mailboxOpen, setMailboxOpen] = useState(false);
  const [locationOpen, setLocationOpen] = useState(false);
  const [activeProduct, setActiveProduct] = useState<Product | null>(null);

  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const catalogRef = useRef<HTMLDivElement>(null);

  function notify(message: string, type: 'success' | 'error' = 'success') {
    setToast({ message, type });
  }

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  async function loadCatalog() {
    setLoadingCatalog(true);
    try {
      const [catRes, prodRes, mailRes] = await Promise.all([
        apiFetch<{ categories: Category[] }>('/api/categories'),
        apiFetch<{ products: Product[] }>('/api/products'),
        apiFetch<{ emails: EmailRecord[] }>('/api/emails'),
      ]);
      setCategories(catRes.categories || []);
      setProducts(prodRes.products || []);
      setEmailCount((mailRes.emails || []).length);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to load store catalog', 'error');
    } finally {
      setLoadingCatalog(false);
    }
  }

  useEffect(() => {
    loadCatalog();
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) return;
      try {
        const token = await fbUser.getIdToken();
        setAuthToken(token);
        const res = await apiFetch<{ user: User }>('/api/auth/firebase-session', { method: 'POST' });
        setUser(res.user);
      } catch {
        // Ignore if session sync fails
      }
    });
    return () => unsub();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filteredProducts = useMemo(() => {
    let list = [...products];
    if (selectedCategory !== 'all') {
      list = list.filter((p) => p.categoryId === selectedCategory);
    }
    if (maxPrice !== null) {
      list = list.filter((p) => p.price <= maxPrice);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      const terms = q.split(/\s+/).filter(Boolean);
      list = list.filter((p) => {
        const text = `${p.name} ${p.description} ${p.categoryName} ${p.specs.join(' ')}`.toLowerCase();
        return terms.every((t) => text.includes(t) || (t.endsWith('s') && text.includes(t.slice(0, -1))));
      });
    }
    if (sortBy === 'price_asc') list.sort((a, b) => a.price - b.price);
    else if (sortBy === 'price_desc') list.sort((a, b) => b.price - a.price);
    else if (sortBy === 'rating') list.sort((a, b) => b.rating - a.rating);
    else list.sort((a, b) => Number(b.featured) - Number(a.featured));
    return list;
  }, [products, selectedCategory, maxPrice, searchQuery, sortBy]);

  function scrollToCatalog() {
    catalogRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function handleAddToCart(product: Product, qty = 1) {
    if (product.stock <= 0) return;
    setCart((prev) => {
      const existing = prev.find((i) => i.productId === product.id);
      if (existing) {
        return prev.map((i) =>
          i.productId === product.id
            ? { ...i, quantity: Math.min(product.stock, i.quantity + qty) }
            : i
        );
      }
      return [
        ...prev,
        {
          productId: product.id,
          name: product.name,
          price: product.price,
          quantity: Math.min(product.stock, qty),
          image: product.image,
          visualKey: product.visualKey,
          stock: product.stock,
        },
      ];
    });
    notify(`Added "${product.name}" to bag`, 'success');
  }

  function handleUpdateCartQty(productId: string, qty: number) {
    if (qty <= 0) {
      setCart((prev) => prev.filter((i) => i.productId !== productId));
      return;
    }
    setCart((prev) => prev.map((i) => (i.productId === productId ? { ...i, quantity: qty } : i)));
  }

  function handleToggleWishlist(productId: string) {
    setWishlist((prev) => {
      const exists = prev.includes(productId);
      notify(exists ? 'Removed from saved items' : 'Saved to wishlist', 'success');
      return exists ? prev.filter((id) => id !== productId) : [...prev, productId];
    });
  }

  async function handleLogout() {
    setAuthToken(null);
    setUser(null);
    setActiveView('store');
    try {
      await signOut(auth);
    } catch {
      // Ignore Firebase signOut error if signed in via password/demo
    }
    notify('Signed out', 'success');
  }

  const cartCount = cart.reduce((sum, i) => sum + i.quantity, 0);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <Header
        user={user}
        cartCount={cartCount}
        emailCount={emailCount}
        activeView={activeView}
        location={location}
        searchQuery={searchQuery}
        onSearchChange={(q) => {
          setSearchQuery(q);
          if (activeView !== 'store') setActiveView('store');
        }}
        onNavigateView={setActiveView}
        onScrollToCatalog={scrollToCatalog}
        onOpenLocation={() => setLocationOpen(true)}
        onOpenAuth={() => setAuthOpen(true)}
        onLogout={handleLogout}
        onOpenOrders={() => setOrdersOpen(true)}
        onOpenMailbox={() => setMailboxOpen(true)}
        onToggleCart={() => setCartOpen(true)}
      />

      {/* Account Approval Pending Alert Banner */}
      {user && user.status === 'pending_approval' && (
        <div className="bg-amber-100 border-b border-amber-200 text-amber-950 px-4 py-2.5 text-xs font-medium">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
              <span>
                Account status: <strong>Pending Administrator Approval</strong>. Checkout is unlocked once an admin approves your account (or switch to Verified Buyer in Sign In).
              </span>
            </div>
            <button
              type="button"
              onClick={() => setMailboxOpen(true)}
              className="font-semibold underline cursor-pointer"
            >
              Inspect Mailbox Notice
            </button>
          </div>
        </div>
      )}

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8 space-y-10">
        {activeView === 'admin' && user?.role === 'admin' ? (
          <AdminDashboard
            categories={categories}
            products={products}
            onRefreshCatalog={loadCatalog}
            onNotify={notify}
          />
        ) : (
          <>
            <HeroSection
              selectedCoupon={selectedCoupon}
              onSelectCoupon={(code) => {
                setSelectedCoupon(code);
                notify(`Promo code ${code} selected for checkout!`, 'success');
              }}
              onFilterCategory={(catId) => {
                setSelectedCategory(catId);
                setMaxPrice(null);
                scrollToCatalog();
              }}
              onFilterBudget={(cap) => {
                setSelectedCategory('all');
                setMaxPrice(cap);
                scrollToCatalog();
              }}
              onShopNow={scrollToCatalog}
              onOpenOrders={() => setOrdersOpen(true)}
            />

            {/* Catalog Section */}
            <section ref={catalogRef} className="space-y-6 scroll-mt-24">
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                <div>
                  <h2 className="font-display text-2xl font-bold text-slate-900">
                    Curated Catalog
                  </h2>
                  <p className="text-sm text-slate-500 mt-0.5">
                    Showing <span className="font-mono-num font-semibold text-slate-800">{filteredProducts.length}</span>{' '}
                    items
                    {maxPrice !== null ? ` under ₹${maxPrice.toLocaleString('en-IN')}` : ''}
                    {searchQuery ? ` matching "${searchQuery}"` : ''}
                  </p>
                </div>

                {/* Price & Sort Controls */}
                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex items-center gap-1.5 text-xs text-slate-500 mr-1">
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                    <span>Filter</span>
                  </div>
                  <select
                    value={maxPrice === null ? '' : String(maxPrice)}
                    onChange={(e) => setMaxPrice(e.target.value ? Number(e.target.value) : null)}
                    className="px-3 py-2 text-xs font-medium bg-white border border-slate-300 rounded-lg cursor-pointer"
                  >
                    <option value="">Any Price</option>
                    <option value="999">Under ₹999</option>
                    <option value="1999">Under ₹1,999</option>
                    <option value="3499">Under ₹3,499</option>
                  </select>

                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                    className="px-3 py-2 text-xs font-medium bg-white border border-slate-300 rounded-lg cursor-pointer"
                  >
                    <option value="featured">Sort: Featured</option>
                    <option value="rating">Sort: Top Rated</option>
                    <option value="price_asc">Price: Low to High</option>
                    <option value="price_desc">Price: High to Low</option>
                  </select>

                  {(selectedCategory !== 'all' || maxPrice !== null || searchQuery) && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCategory('all');
                        setMaxPrice(null);
                        setSearchQuery('');
                      }}
                      className="px-3 py-2 text-xs font-semibold text-amber-700 hover:text-amber-800 cursor-pointer"
                    >
                      Reset
                    </button>
                  )}
                </div>
              </div>

              {/* Interactive Category Filter Bar */}
              <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
                <button
                  type="button"
                  onClick={() => setSelectedCategory('all')}
                  className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
                    selectedCategory === 'all'
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-600 border-slate-200 hover:border-slate-400 hover:text-slate-900'
                  }`}
                >
                  All Products
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedCategory(cat.id)}
                    className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
                      selectedCategory === cat.id
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-600 border-slate-200 hover:border-slate-400 hover:text-slate-900'
                    }`}
                  >
                    {cat.name}
                  </button>
                ))}
              </div>

              {/* Product Grid */}
              {loadingCatalog ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                  {Array.from({ length: 8 }).map((_, idx) => (
                    <div key={idx} className="bg-white border border-slate-200 rounded-xl h-80 animate-pulse" />
                  ))}
                </div>
              ) : filteredProducts.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center space-y-3">
                  <p className="font-display text-lg font-bold text-slate-900">No matching products found</p>
                  <p className="text-sm text-slate-500">Try clearing your search or price ceiling filter.</p>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCategory('all');
                      setMaxPrice(null);
                      setSearchQuery('');
                    }}
                    className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg cursor-pointer"
                  >
                    View All Products
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                  {filteredProducts.map((product) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      isWishlisted={wishlist.includes(product.id)}
                      onToggleWishlist={handleToggleWishlist}
                      onOpenDetail={setActiveProduct}
                      onAddToCart={(p) => handleAddToCart(p, 1)}
                    />
                  ))}
                </div>
              )}
            </section>

            {/* Storefront Craft & Assurance Strip */}
            <section className="grid grid-cols-1 md:grid-cols-3 gap-6 border-t border-slate-200 pt-8">
              <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
                <Truck className="w-5 h-5 text-amber-600" />
                <h3 className="font-display text-sm font-bold text-slate-900">Express Pan-India Dispatch</h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Complimentary express shipping on orders above ₹999 with real-time carrier milestones.
                </p>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
                <ShieldCheck className="w-5 h-5 text-emerald-600" />
                <h3 className="font-display text-sm font-bold text-slate-900">Verified Accounts &amp; Escrow</h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Admin-verified profiles, server-computed GST &amp; coupon pricing, and instant Mailbox receipts.
                </p>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
                <RotateCcw className="w-5 h-5 text-slate-800" />
                <h3 className="font-display text-sm font-bold text-slate-900">7-Day Hassle-Free Returns</h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Schedule doorstep pickup for an instant replacement or full refund directly from Orders.
                </p>
              </div>
            </section>
          </>
        )}
      </main>

      {/* Footer */}
      <footer className="bg-slate-900 text-slate-300 border-t border-slate-800 mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs">
          <div>
            <span className="font-display text-base font-bold text-white">VeroMart</span>
            <p className="text-slate-400 mt-1">
              Curated Marketplace · Free Delivery Over ₹999 · UPI, Card &amp; COD Supported
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-5 text-slate-300">
            <button type="button" onClick={() => setOrdersOpen(true)} className="hover:text-white cursor-pointer">
              Orders &amp; Tracking
            </button>
            <button type="button" onClick={() => setMailboxOpen(true)} className="hover:text-white cursor-pointer">
              Mailbox Inspector
            </button>
            <button type="button" onClick={() => setLocationOpen(true)} className="hover:text-white cursor-pointer">
              Delivery PIN ({location.pincode})
            </button>
            <button type="button" onClick={() => setAuthOpen(true)} className="hover:text-white cursor-pointer">
              Account / Admin
            </button>
          </div>
        </div>
      </footer>

      {/* Drawers & Modals */}
      <CartDrawer
        open={cartOpen}
        items={cart}
        selectedCoupon={selectedCoupon}
        onClose={() => setCartOpen(false)}
        onUpdateQty={handleUpdateCartQty}
        onRemoveItem={(id) => setCart((prev) => prev.filter((i) => i.productId !== id))}
        onProceedToCheckout={() => {
          setCartOpen(false);
          setCheckoutOpen(true);
        }}
      />

      <ProductModal
        product={activeProduct}
        user={user}
        isWishlisted={activeProduct ? wishlist.includes(activeProduct.id) : false}
        onClose={() => setActiveProduct(null)}
        onAddToCart={handleAddToCart}
        onToggleWishlist={handleToggleWishlist}
        onOpenAuth={() => setAuthOpen(true)}
        onNotify={notify}
      />

      <CheckoutModal
        open={checkoutOpen}
        user={user}
        items={cart}
        location={location}
        initialCoupon={selectedCoupon}
        onClose={() => setCheckoutOpen(false)}
        onOpenAuth={() => setAuthOpen(true)}
        onOrderComplete={() => {
          setCart([]);
          setSelectedCoupon('');
          loadCatalog();
        }}
        onOpenOrders={() => setOrdersOpen(true)}
        onNotify={notify}
      />

      <OrdersModal
        open={ordersOpen}
        user={user}
        onClose={() => setOrdersOpen(false)}
        onNotify={notify}
        onOrdersUpdated={loadCatalog}
      />

      <AuthModal
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        onAuthSuccess={(u) => {
          setUser(u);
          if (u.role === 'admin') setActiveView('admin');
        }}
        onNotify={notify}
      />

      <MailboxModal
        open={mailboxOpen}
        onClose={() => setMailboxOpen(false)}
        onEmailCountChange={setEmailCount}
      />

      <LocationModal
        open={locationOpen}
        location={location}
        onClose={() => setLocationOpen(false)}
        onUpdateLocation={setLocation}
        onNotify={notify}
      />

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl text-xs font-semibold shadow-lg border ${
            toast.type === 'error'
              ? 'bg-rose-900 text-white border-rose-700'
              : 'bg-slate-900 text-white border-slate-700'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}
