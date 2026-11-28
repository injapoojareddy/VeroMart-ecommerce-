import { useEffect, useState } from 'react';
import { Check, Package, RotateCcw, Search, Truck, X } from 'lucide-react';
import { apiFetch, formatINR } from '../lib/api.ts';
import type { Order, User } from '../types.ts';

interface OrdersModalProps {
  open: boolean;
  user: User | null;
  onClose: () => void;
  onNotify: (msg: string, type?: 'success' | 'error') => void;
  onOrdersUpdated: () => void;
}

const MILESTONES = [
  { key: 'placed', label: 'Placed' },
  { key: 'confirmed', label: 'Confirmed' },
  { key: 'processing', label: 'Packing' },
  { key: 'shipped', label: 'In Transit' },
  { key: 'out_for_delivery', label: 'Out for Delivery' },
  { key: 'delivered', label: 'Delivered' },
];

export function OrdersModal({ open, user, onClose, onNotify, onOrdersUpdated }: OrdersModalProps) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(false);
  const [lookupId, setLookupId] = useState('ORD-9821');
  const [trackedOrder, setTrackedOrder] = useState<Order | null>(null);
  const [returnTarget, setReturnTarget] = useState<Order | null>(null);
  const [returnReason, setReturnReason] = useState('Size or fit not as expected');
  const [returnResolution, setReturnResolution] = useState<'refund' | 'replace'>('refund');
  const [returnSlot, setReturnSlot] = useState('Tomorrow, 10:00 AM - 2:00 PM');

  useEffect(() => {
    if (!open) return;
    loadOrders();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, user]);

  async function loadOrders() {
    setLoading(true);
    try {
      if (user) {
        const res = await apiFetch<{ orders: Order[] }>('/api/orders');
        setOrders(res.orders || []);
      } else {
        const res = await apiFetch<{ order: Order }>('/api/orders/track/ORD-9821');
        setTrackedOrder(res.order);
      }
    } catch {
      setOrders([]);
    } finally {
      setLoading(false);
    }
  }

  async function handleLookup() {
    if (!lookupId.trim()) return;
    try {
      const res = await apiFetch<{ order: Order }>(
        `/api/orders/track/${encodeURIComponent(lookupId.trim().toUpperCase())}`
      );
      setTrackedOrder(res.order);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Order not found', 'error');
    }
  }

  async function handleCancelOrder(orderId: string) {
    try {
      await apiFetch(`/api/orders/${orderId}/cancel`, { method: 'POST' });
      onNotify(`Order ${orderId} cancelled and inventory restored.`, 'success');
      await loadOrders();
      onOrdersUpdated();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to cancel order', 'error');
    }
  }

  async function handleSubmitReturn() {
    if (!returnTarget) return;
    try {
      await apiFetch(`/api/orders/${returnTarget.id}/return`, {
        method: 'POST',
        body: JSON.stringify({
          reason: returnReason,
          resolution: returnResolution,
          pickupSlot: returnSlot,
        }),
      });
      onNotify(`Return request submitted for ${returnTarget.id}.`, 'success');
      setReturnTarget(null);
      await loadOrders();
      onOrdersUpdated();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Return request failed', 'error');
    }
  }

  if (!open) return null;

  const displayList = user ? orders : trackedOrder ? [trackedOrder] : [];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
      <div className="bg-white rounded-2xl border border-slate-200 max-w-3xl w-full max-h-[90vh] overflow-y-auto shadow-2xl">
        <div className="sticky top-0 z-10 bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Truck className="w-5 h-5 text-slate-900" />
            <h2 className="font-display text-lg font-bold text-slate-900">
              {user ? 'Your Orders & Live Tracking' : 'Live Shipment Tracker'}
            </h2>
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
          {/* Quick Order Lookup */}
          <div className="flex gap-2 bg-slate-50 p-3 rounded-xl border border-slate-200">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={lookupId}
                onChange={(e) => setLookupId(e.target.value.toUpperCase())}
                placeholder="Track by Order ID (e.g. ORD-9821)"
                className="w-full pl-9 pr-3 py-2 text-sm font-mono-num bg-white border border-slate-300 rounded-lg"
              />
            </div>
            <button
              type="button"
              onClick={handleLookup}
              className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer whitespace-nowrap"
            >
              Track Order
            </button>
          </div>

          {/* Return Modal Overlay Inside */}
          {returnTarget && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">
                  Request Return / Replacement · {returnTarget.id}
                </h3>
                <button
                  type="button"
                  onClick={() => setReturnTarget(null)}
                  className="text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Reason</label>
                  <select
                    value={returnReason}
                    onChange={(e) => setReturnReason(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg"
                  >
                    <option>Size or fit not as expected</option>
                    <option>Item arrived damaged or defective</option>
                    <option>Wrong item delivered</option>
                    <option>Performance not as described</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Preferred Resolution</label>
                  <select
                    value={returnResolution}
                    onChange={(e) => setReturnResolution(e.target.value as 'refund' | 'replace')}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg"
                  >
                    <option value="refund">Full Refund ({formatINR(returnTarget.totalAmount)})</option>
                    <option value="replace">Instant Replacement</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-medium text-slate-700 mb-1">Courier Pickup Window</label>
                  <input
                    type="text"
                    value={returnSlot}
                    onChange={(e) => setReturnSlot(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
              <button
                type="button"
                onClick={handleSubmitReturn}
                className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer"
              >
                Confirm Pickup Request
              </button>
            </div>
          )}

          {loading ? (
            <p className="text-sm text-slate-500">Loading order records...</p>
          ) : displayList.length === 0 ? (
            <div className="text-center py-10 space-y-2 bg-slate-50 rounded-xl border border-slate-200">
              <Package className="w-8 h-8 text-slate-400 mx-auto" />
              <p className="text-sm font-semibold text-slate-900">No orders found</p>
              <p className="text-xs text-slate-500">Place an order or enter a tracking ID like ORD-9821 above.</p>
            </div>
          ) : (
            <div className="space-y-5">
              {displayList.map((order) => {
                const currentIdx = MILESTONES.findIndex((m) => m.key === order.orderStatus);
                const isCancelled = order.orderStatus === 'cancelled';
                const isReturn = order.orderStatus === 'return_in_progress';

                return (
                  <div key={order.id} className="border border-slate-200 rounded-xl p-5 space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-slate-100">
                      <div>
                        <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                          <span className="font-mono-num">{order.id}</span>
                          <span aria-hidden="true">·</span>
                          <span className="uppercase text-xs tracking-wider text-amber-700">
                            {order.orderStatus.replace(/_/g, ' ')}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5 font-mono-num">
                          Tracking {order.trackingNumber} · {order.deliveryPartner} · Placed{' '}
                          {new Date(order.createdAt).toLocaleDateString('en-IN')}
                        </p>
                      </div>
                      <div className="text-right">
                        <div className="font-mono-num text-base font-bold text-slate-900">
                          {formatINR(order.totalAmount)}
                        </div>
                        {order.coupon && (
                          <div className="text-[11px] text-emerald-700 font-mono-num">
                            Coupon {order.coupon} applied
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Items */}
                    <div className="space-y-1.5 text-xs text-slate-700">
                      {order.items.map((item, idx) => (
                        <div key={idx} className="flex justify-between">
                          <span>
                            {item.name} × <span className="font-mono-num">{item.quantity}</span>
                          </span>
                          <span className="font-mono-num font-semibold">
                            {formatINR(item.price * item.quantity)}
                          </span>
                        </div>
                      ))}
                    </div>

                    {/* Milestone Progress Bar */}
                    {!isCancelled && !isReturn && (
                      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 pt-2">
                        {MILESTONES.map((m, idx) => {
                          const done = currentIdx >= idx;
                          return (
                            <div key={m.key} className="flex flex-col items-center text-center gap-1">
                              <div
                                className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold ${
                                  done
                                    ? 'bg-emerald-600 text-white'
                                    : 'bg-slate-100 text-slate-400 border border-slate-200'
                                }`}
                              >
                                {done ? <Check className="w-3.5 h-3.5" /> : idx + 1}
                              </div>
                              <span
                                className={`text-[10px] leading-tight ${
                                  done ? 'font-semibold text-slate-900' : 'text-slate-400'
                                }`}
                              >
                                {m.label}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Latest Timeline Note */}
                    {order.trackingHistory?.length > 0 && (
                      <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs text-slate-600">
                        <span className="font-semibold text-slate-900">Latest Scan: </span>
                        {order.trackingHistory[order.trackingHistory.length - 1].note} (
                        {order.trackingHistory[order.trackingHistory.length - 1].location})
                      </div>
                    )}

                    {/* Customer Actions */}
                    {user && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        {order.orderStatus !== 'delivered' &&
                          order.orderStatus !== 'cancelled' &&
                          order.orderStatus !== 'return_in_progress' && (
                            <button
                              type="button"
                              onClick={() => handleCancelOrder(order.id)}
                              className="px-3 py-1.5 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg cursor-pointer"
                            >
                              Cancel Order &amp; Refund
                            </button>
                          )}
                        {order.orderStatus === 'delivered' && (
                          <button
                            type="button"
                            onClick={() => setReturnTarget(order)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Return / Replace Item</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
