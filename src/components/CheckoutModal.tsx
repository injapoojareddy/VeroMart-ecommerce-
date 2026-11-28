import { useEffect, useState } from 'react';
import { CheckCircle2, CreditCard, Lock, QrCode, Truck, X } from 'lucide-react';
import { apiFetch, formatINR, PROMO_COUPONS } from '../lib/api.ts';
import type { CartItem, DeliveryLocation, Order, User } from '../types.ts';

interface CheckoutModalProps {
  open: boolean;
  user: User | null;
  items: CartItem[];
  location: DeliveryLocation;
  initialCoupon: string;
  onClose: () => void;
  onOpenAuth: () => void;
  onOrderComplete: (order: Order) => void;
  onOpenOrders: () => void;
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}

export function CheckoutModal({
  open,
  user,
  items,
  location,
  initialCoupon,
  onClose,
  onOpenAuth,
  onOrderComplete,
  onOpenOrders,
  onNotify,
}: CheckoutModalProps) {
  const [step, setStep] = useState<'details' | 'payment' | 'confirmed'>('details');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [street, setStreet] = useState('');
  const [city, setCity] = useState(location.city);
  const [stateCode, setStateCode] = useState(location.state);
  const [zip, setZip] = useState(location.pincode);

  const [couponInput, setCouponInput] = useState(initialCoupon);
  const [appliedCoupon, setAppliedCoupon] = useState<string>('');
  const [discount, setDiscount] = useState(0);
  const [freeShippingCoupon, setFreeShippingCoupon] = useState(false);

  const [paymentMethod, setPaymentMethod] = useState<'card' | 'upi' | 'cod'>('card');
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvv, setCardCvv] = useState('');
  const [upiId, setUpiId] = useState('');

  const [placing, setPlacing] = useState(false);
  const [placedOrder, setPlacedOrder] = useState<Order | null>(null);

  const subtotal = items.reduce((sum, i) => sum + i.price * i.quantity, 0);
  const baseShipping = subtotal >= 999 ? 0 : 99;
  const effectiveShipping = freeShippingCoupon ? 0 : baseShipping;
  const itemDiscount = freeShippingCoupon ? 0 : discount;
  const discountedSubtotal = Math.max(0, subtotal - itemDiscount);
  const tax = parseFloat((discountedSubtotal * 0.18).toFixed(2));
  const totalAmount = parseFloat((discountedSubtotal + effectiveShipping + tax).toFixed(2));

  useEffect(() => {
    if (!open) return;
    setStep('details');
    setPlacedOrder(null);
    setName(user?.name || '');
    setPhone(user?.phone || '');
    setStreet(user?.address?.street || '');
    setCity(user?.address?.city || location.city);
    setStateCode(user?.address?.state || location.state);
    setZip(user?.address?.zip || location.pincode);
    if (initialCoupon) {
      setCouponInput(initialCoupon);
      validateCoupon(initialCoupon);
    } else {
      setAppliedCoupon('');
      setDiscount(0);
      setFreeShippingCoupon(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  async function validateCoupon(codeToTest: string) {
    const clean = codeToTest.trim().toUpperCase();
    if (!clean) {
      setAppliedCoupon('');
      setDiscount(0);
      setFreeShippingCoupon(false);
      return;
    }
    try {
      const res = await apiFetch<{ valid: boolean; discount: number; freeShipping: boolean }>(
        '/api/coupons/validate',
        {
          method: 'POST',
          body: JSON.stringify({ code: clean, subtotal }),
        }
      );
      setAppliedCoupon(clean);
      setDiscount(res.discount);
      setFreeShippingCoupon(res.freeShipping);
      onNotify(`Coupon ${clean} applied!`, 'success');
    } catch (err) {
      setAppliedCoupon('');
      setDiscount(0);
      setFreeShippingCoupon(false);
      onNotify(err instanceof Error ? err.message : 'Invalid coupon', 'error');
    }
  }

  function autofillTestCard() {
    setCardNumber('4242 4242 4242 4242');
    setCardExpiry('08/29');
    setCardCvv('842');
  }

  async function handlePlaceOrder() {
    if (!user) {
      onOpenAuth();
      return;
    }
    if (user.status !== 'approved') {
      onNotify('Your account is pending administrator approval. Sign in as Verified Customer (John Doe) or approve in Admin Panel.', 'error');
      return;
    }

    setPlacing(true);
    try {
      const cleanDigits = cardNumber.replace(/\D/g, '');
      const methodLabel =
        paymentMethod === 'card'
          ? 'Credit Card'
          : paymentMethod === 'upi'
          ? `UPI (${upiId || 'veromart@upi'})`
          : 'Cash on Delivery';

      const res = await apiFetch<{ success: boolean; order: Order }>('/api/orders/place', {
        method: 'POST',
        body: JSON.stringify({
          items: items.map((i) => ({ productId: i.productId, quantity: i.quantity })),
          couponCode: appliedCoupon || undefined,
          shippingAddress: { name, phone, street, city, state: stateCode, zip },
          paymentDetails: {
            method: methodLabel,
            cardLast4: paymentMethod === 'card' ? cleanDigits.slice(-4) || '4242' : undefined,
          },
        }),
      });
      setPlacedOrder(res.order);
      setStep('confirmed');
      onOrderComplete(res.order);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to place order', 'error');
    } finally {
      setPlacing(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
      <div className="bg-white rounded-2xl border border-slate-200 max-w-2xl w-full max-h-[92vh] overflow-y-auto shadow-2xl">
        <div className="sticky top-0 z-10 bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">
              {step === 'confirmed' ? 'Order Confirmed' : 'VeroPay Secure Checkout'}
            </h2>
            <p className="text-xs text-slate-500">
              {step === 'details' && 'Step 1 of 2 · Delivery Address & Promo Savings'}
              {step === 'payment' && 'Step 2 of 2 · Payment Authorization'}
              {step === 'confirmed' && 'Confirmation receipt dispatched to Mailbox'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {!user && step !== 'confirmed' && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-xs text-amber-900">
                <p className="font-semibold">Sign in required to authorize checkout</p>
                <p className="text-amber-800 mt-0.5">Use your account or 1-click Demo Customer sign-in.</p>
              </div>
              <button
                type="button"
                onClick={onOpenAuth}
                className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg shrink-0 cursor-pointer"
              >
                Sign In Now
              </button>
            </div>
          )}

          {step === 'details' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="John Doe"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Mobile Number</label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98450 11223"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-slate-900"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">Street / Apartment</label>
                  <input
                    type="text"
                    value={street}
                    onChange={(e) => setStreet(e.target.value)}
                    placeholder="42 Indiranagar 100ft Rd"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">City</label>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-slate-900"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">State</label>
                    <input
                      type="text"
                      value={stateCode}
                      onChange={(e) => setStateCode(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">PIN Code</label>
                    <input
                      type="text"
                      value={zip}
                      onChange={(e) => setZip(e.target.value)}
                      className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 rounded-lg focus:outline-none focus:border-slate-900"
                    />
                  </div>
                </div>
              </div>

              {/* Coupon Application */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
                <label className="block text-xs font-semibold text-slate-900">Apply Promo Coupon</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                    placeholder="Enter code (e.g. WELCOME10)"
                    className="flex-1 px-3 py-2 text-sm font-mono-num uppercase bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-slate-900"
                  />
                  <button
                    type="button"
                    onClick={() => validateCoupon(couponInput)}
                    className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer"
                  >
                    Apply
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {PROMO_COUPONS.map((c) => (
                    <button
                      key={c.code}
                      type="button"
                      onClick={() => {
                        setCouponInput(c.code);
                        validateCoupon(c.code);
                      }}
                      className={`px-2.5 py-1 text-[11px] font-mono-num font-semibold rounded-md border cursor-pointer ${
                        appliedCoupon === c.code
                          ? 'bg-emerald-700 text-white border-emerald-700'
                          : 'bg-white text-slate-700 border-slate-300 hover:border-slate-900'
                      }`}
                    >
                      {c.code} ({c.label})
                    </button>
                  ))}
                </div>
              </div>

              {/* Order Summary */}
              <div className="border-t border-slate-200 pt-4 space-y-2 text-sm">
                <div className="flex justify-between text-slate-600">
                  <span>Items Subtotal ({items.reduce((s, i) => s + i.quantity, 0)})</span>
                  <span className="font-mono-num">{formatINR(subtotal)}</span>
                </div>
                {appliedCoupon && (
                  <div className="flex justify-between text-emerald-700 font-medium">
                    <span>Promo Savings ({appliedCoupon})</span>
                    <span className="font-mono-num">
                      −{formatINR(freeShippingCoupon ? baseShipping : discount)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between text-slate-600">
                  <span>Shipping</span>
                  <span className="font-mono-num">
                    {effectiveShipping === 0 ? 'FREE' : formatINR(effectiveShipping)}
                  </span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>GST (18%)</span>
                  <span className="font-mono-num">{formatINR(tax)}</span>
                </div>
                <div className="flex justify-between text-base font-bold text-slate-900 pt-2 border-t border-slate-200">
                  <span>Total Payable</span>
                  <span className="font-mono-num">{formatINR(totalAmount)}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  if (!name.trim() || !street.trim() || !zip.trim()) {
                    onNotify('Please complete delivery name, street address, and PIN code.', 'error');
                    return;
                  }
                  setStep('payment');
                }}
                className="w-full py-3 text-sm font-semibold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-lg transition-colors cursor-pointer"
              >
                Continue to Payment
              </button>
            </div>
          )}

          {step === 'payment' && (
            <div className="space-y-5">
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setPaymentMethod('card')}
                  className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                    paymentMethod === 'card'
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-400'
                  }`}
                >
                  <CreditCard className="w-4 h-4 mb-1.5" />
                  <div className="text-xs font-semibold">Card</div>
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMethod('upi')}
                  className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                    paymentMethod === 'upi'
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-400'
                  }`}
                >
                  <QrCode className="w-4 h-4 mb-1.5" />
                  <div className="text-xs font-semibold">UPI / QR</div>
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMethod('cod')}
                  className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                    paymentMethod === 'cod'
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-400'
                  }`}
                >
                  <Truck className="w-4 h-4 mb-1.5" />
                  <div className="text-xs font-semibold">Cash on Delivery</div>
                </button>
              </div>

              {paymentMethod === 'card' && (
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-800">Card Details (Simulated Gateway)</span>
                    <button
                      type="button"
                      onClick={autofillTestCard}
                      className="text-xs font-semibold text-amber-700 hover:underline cursor-pointer"
                    >
                      Autofill Test Card
                    </button>
                  </div>
                  <input
                    type="text"
                    value={cardNumber}
                    onChange={(e) => setCardNumber(e.target.value)}
                    placeholder="4242 4242 4242 4242"
                    className="w-full px-3 py-2 text-sm font-mono-num bg-white border border-slate-300 rounded-lg"
                  />
                  <div className="grid grid-cols-2 gap-3">
                    <input
                      type="text"
                      value={cardExpiry}
                      onChange={(e) => setCardExpiry(e.target.value)}
                      placeholder="MM/YY"
                      className="w-full px-3 py-2 text-sm font-mono-num bg-white border border-slate-300 rounded-lg"
                    />
                    <input
                      type="password"
                      value={cardCvv}
                      onChange={(e) => setCardCvv(e.target.value)}
                      placeholder="CVV"
                      className="w-full px-3 py-2 text-sm font-mono-num bg-white border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>
              )}

              {paymentMethod === 'upi' && (
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
                  <p className="text-xs font-semibold text-slate-800">Instant UPI ID</p>
                  <input
                    type="text"
                    value={upiId}
                    onChange={(e) => setUpiId(e.target.value)}
                    placeholder="yourname@okaxis"
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                  />
                  <p className="text-[11px] text-slate-500">Zero convenience fee · Instant gateway verification.</p>
                </div>
              )}

              {paymentMethod === 'cod' && (
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-xs text-slate-700 space-y-1">
                  <p className="font-semibold text-slate-900">Cash / UPI on Delivery Terms</p>
                  <p>
                    Pay <span className="font-mono-num font-bold">{formatINR(totalAmount)}</span> at your doorstep to the BlueDart courier via cash or UPI QR.
                  </p>
                </div>
              )}

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setStep('details')}
                  className="px-4 py-2.5 text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                >
                  Back
                </button>
                <button
                  type="button"
                  disabled={placing}
                  onClick={handlePlaceOrder}
                  className="flex-1 inline-flex items-center justify-center gap-2 py-3 text-sm font-semibold text-slate-950 bg-amber-400 hover:bg-amber-300 disabled:opacity-60 rounded-lg cursor-pointer"
                >
                  <Lock className="w-4 h-4" />
                  <span>
                    {placing
                      ? 'Authorizing Order...'
                      : paymentMethod === 'cod'
                      ? `Confirm COD Order (${formatINR(totalAmount)})`
                      : `Pay ${formatINR(totalAmount)}`}
                  </span>
                </button>
              </div>
            </div>
          )}

          {step === 'confirmed' && placedOrder && (
            <div className="text-center space-y-5 py-4">
              <div className="w-14 h-14 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <div className="space-y-1">
                <h3 className="font-display text-2xl font-bold text-slate-900">
                  Order {placedOrder.id} Confirmed
                </h3>
                <p className="text-sm text-slate-600">
                  Tracking ID <span className="font-mono-num font-semibold text-slate-900">{placedOrder.trackingNumber}</span> · {placedOrder.deliveryPartner}
                </p>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-left text-xs space-y-2">
                <div className="flex justify-between">
                  <span className="text-slate-500">Payment Method</span>
                  <span className="font-semibold text-slate-900">{placedOrder.paymentMethod}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Total Amount</span>
                  <span className="font-mono-num font-bold text-slate-900">{formatINR(placedOrder.totalAmount)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Deliver To</span>
                  <span className="text-slate-800 text-right">
                    {placedOrder.shippingAddress.street}, {placedOrder.shippingAddress.city} {placedOrder.shippingAddress.zip}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap gap-3 justify-center">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenOrders();
                  }}
                  className="px-5 py-2.5 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer"
                >
                  Track Shipment Live
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-5 py-2.5 text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                >
                  Continue Shopping
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
