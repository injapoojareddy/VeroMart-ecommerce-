import { useEffect, useState, type FormEvent } from 'react';
import {
  BarChart3,
  Check,
  CreditCard,
  Download,
  FolderTree,
  Mail,
  Package,
  Plus,
  RefreshCw,
  Trash2,
  Truck,
  Users,
  X,
} from 'lucide-react';
import { apiFetch, formatINR } from '../lib/api.ts';
import type { AdminReport, Category, Order, Payment, Product, User } from '../types.ts';

interface AdminDashboardProps {
  categories: Category[];
  products: Product[];
  onRefreshCatalog: () => void;
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}

type AdminTab = 'customers' | 'orders' | 'products' | 'categories' | 'payments' | 'reports';

export function AdminDashboard({
  categories,
  products,
  onRefreshCatalog,
  onNotify,
}: AdminDashboardProps) {
  const [tab, setTab] = useState<AdminTab>('customers');
  const [customers, setCustomers] = useState<User[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [report, setReport] = useState<AdminReport | null>(null);
  const [loading, setLoading] = useState(false);

  // Add Product modal state
  const [showAddProduct, setShowAddProduct] = useState(false);
  const [prodName, setProdName] = useState('');
  const [prodCategoryId, setProdCategoryId] = useState(categories[0]?.id || 'cat_electronics');
  const [prodPrice, setProdPrice] = useState('');
  const [prodStock, setProdStock] = useState('25');
  const [prodDesc, setProdDesc] = useState('');
  const [prodSpecs, setProdSpecs] = useState('');

  // Add Category inline state
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');

  useEffect(() => {
    loadAllAdminData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function loadAllAdminData() {
    setLoading(true);
    try {
      const [custRes, ordRes, payRes, repRes] = await Promise.all([
        apiFetch<{ customers: User[] }>('/api/admin/customers'),
        apiFetch<{ orders: Order[] }>('/api/orders'),
        apiFetch<{ payments: Payment[] }>('/api/admin/payments'),
        apiFetch<AdminReport>('/api/admin/reports'),
      ]);
      setCustomers(custRes.customers || []);
      setOrders(ordRes.orders || []);
      setPayments(payRes.payments || []);
      setReport(repRes);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to load admin data', 'error');
    } finally {
      setLoading(false);
    }
  }

  async function handleApproveCustomer(id: string) {
    try {
      await apiFetch(`/api/admin/customers/${id}/approve`, { method: 'POST' });
      onNotify('Customer approved and activation email dispatched!', 'success');
      await loadAllAdminData();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Approval failed', 'error');
    }
  }

  async function handleRejectCustomer(id: string) {
    try {
      await apiFetch(`/api/admin/customers/${id}/reject`, {
        method: 'POST',
        body: JSON.stringify({ reason: 'Verification information incomplete.' }),
      });
      onNotify('Customer marked rejected.', 'success');
      await loadAllAdminData();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Action failed', 'error');
    }
  }

  async function handleSendVerification(id: string) {
    try {
      await apiFetch(`/api/admin/customers/${id}/send-verification-email`, { method: 'POST' });
      onNotify('Verification token email sent to Mailbox!', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to send verification email', 'error');
    }
  }

  async function handleDeleteCustomer(id: string) {
    try {
      await apiFetch(`/api/admin/customers/${id}`, { method: 'DELETE' });
      onNotify('Customer deleted.', 'success');
      await loadAllAdminData();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Delete failed', 'error');
    }
  }

  async function handleUpdateOrderStatus(orderId: string, status: string) {
    try {
      await apiFetch(`/api/admin/orders/${orderId}/status`, {
        method: 'POST',
        body: JSON.stringify({
          status,
          note: `Updated by Store Admin to ${status.replace(/_/g, ' ')}.`,
        }),
      });
      onNotify(`Order ${orderId} updated to ${status.replace(/_/g, ' ')}.`, 'success');
      await loadAllAdminData();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Status update failed', 'error');
    }
  }

  async function handleAddProduct(e: FormEvent) {
    e.preventDefault();
    try {
      await apiFetch('/api/admin/products', {
        method: 'POST',
        body: JSON.stringify({
          name: prodName,
          categoryId: prodCategoryId,
          price: parseFloat(prodPrice),
          stock: parseInt(prodStock, 10) || 10,
          description: prodDesc,
          specs: prodSpecs
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          featured: true,
        }),
      });
      onNotify(`Added product "${prodName}" to catalog.`, 'success');
      setProdName('');
      setProdPrice('');
      setProdDesc('');
      setProdSpecs('');
      setShowAddProduct(false);
      onRefreshCatalog();
      await loadAllAdminData();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to create product', 'error');
    }
  }

  async function handleDeleteProduct(id: string) {
    try {
      await apiFetch(`/api/admin/products/${id}`, { method: 'DELETE' });
      onNotify('Product removed from catalog.', 'success');
      onRefreshCatalog();
      await loadAllAdminData();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Delete failed', 'error');
    }
  }

  async function handleAddCategory(e: FormEvent) {
    e.preventDefault();
    if (!catName.trim()) return;
    try {
      await apiFetch('/api/admin/categories', {
        method: 'POST',
        body: JSON.stringify({ name: catName, description: catDesc }),
      });
      onNotify(`Category "${catName}" added.`, 'success');
      setCatName('');
      setCatDesc('');
      onRefreshCatalog();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to create category', 'error');
    }
  }

  async function handleDeleteCategory(id: string) {
    try {
      await apiFetch(`/api/admin/categories/${id}`, { method: 'DELETE' });
      onNotify('Category deleted.', 'success');
      onRefreshCatalog();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Delete failed', 'error');
    }
  }

  async function handleRefundPayment(paymentId: string) {
    try {
      await apiFetch(`/api/admin/payments/${paymentId}/refund`, { method: 'POST' });
      onNotify(`Refund processed for ${paymentId}.`, 'success');
      await loadAllAdminData();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Refund failed', 'error');
    }
  }

  function handleExportCsv() {
    if (!report) return;
    const rows = [
      ['Metric', 'Value'],
      ['Total Revenue (INR)', String(report.totalRevenue)],
      ['Total Orders', String(report.totalOrders)],
      ['Average Order Value (INR)', String(report.averageOrderValue)],
      ['Total Customers', String(report.totalCustomers)],
      ['Pending Approvals', String(report.pendingCustomers)],
      ...Object.entries(report.categorySales).map(([cat, rev]) => [`Category: ${cat}`, String(rev)]),
    ];
    const csv = rows.map((r) => r.map((v) => `"${v.replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `veromart-report-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  const tabs: { id: AdminTab; label: string; Icon: typeof Users }[] = [
    { id: 'customers', label: 'Customers', Icon: Users },
    { id: 'orders', label: 'Orders', Icon: Truck },
    { id: 'products', label: 'Products', Icon: Package },
    { id: 'categories', label: 'Categories', Icon: FolderTree },
    { id: 'payments', label: 'Payments', Icon: CreditCard },
    { id: 'reports', label: 'Reports', Icon: BarChart3 },
  ];

  return (
    <section className="space-y-6">
      {/* Header */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">Admin Command Center</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Verify customers, advance shipment milestones, manage catalog inventory, and export financial summaries.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadAllAdminData}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh Data</span>
          </button>
          <button
            type="button"
            onClick={() => setShowAddProduct(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-lg cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Product</span>
          </button>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
        {tabs.map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
              tab === id
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-600 border-slate-200 hover:text-slate-900'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* 1. CUSTOMERS */}
      {tab === 'customers' && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-slate-900">
              Customer Verification Queue ({customers.length})
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500 uppercase">
                <tr>
                  <th className="px-6 py-3 font-semibold">Customer</th>
                  <th className="px-6 py-3 font-semibold">Location</th>
                  <th className="px-6 py-3 font-semibold">Status</th>
                  <th className="px-6 py-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {customers.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/60">
                    <td className="px-6 py-4">
                      <div className="font-semibold text-slate-900">{c.name}</div>
                      <div className="text-xs text-slate-500">{c.email}</div>
                    </td>
                    <td className="px-6 py-4 text-xs text-slate-600">
                      {c.address?.city || 'India'} {c.address?.zip || ''}
                    </td>
                    <td className="px-6 py-4 text-xs font-semibold">
                      <span
                        className={
                          c.status === 'approved'
                            ? 'text-emerald-700'
                            : c.status === 'rejected'
                            ? 'text-rose-700'
                            : 'text-amber-700'
                        }
                      >
                        {c.status.replace(/_/g, ' ').toUpperCase()}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right space-x-2 whitespace-nowrap">
                      {c.status !== 'approved' && (
                        <button
                          type="button"
                          onClick={() => handleApproveCustomer(c.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-md cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Approve</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleSendVerification(c.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md cursor-pointer"
                      >
                        <Mail className="w-3.5 h-3.5" />
                        <span>Verify Link</span>
                      </button>
                      {c.status !== 'rejected' && (
                        <button
                          type="button"
                          onClick={() => handleRejectCustomer(c.id)}
                          className="px-2.5 py-1.5 text-xs font-semibold text-amber-800 bg-amber-50 hover:bg-amber-100 rounded-md cursor-pointer"
                        >
                          Reject
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDeleteCustomer(c.id)}
                        className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                        aria-label="Delete customer"
                      >
                        <Trash2 className="w-4 h-4 inline" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 2. ORDERS */}
      {tab === 'orders' && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h2 className="font-display text-base font-bold text-slate-900">
              Orders &amp; Shipment Milestones ({orders.length})
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500 uppercase">
                <tr>
                  <th className="px-6 py-3 font-semibold">Order</th>
                  <th className="px-6 py-3 font-semibold">Customer</th>
                  <th className="px-6 py-3 font-semibold">Amount</th>
                  <th className="px-6 py-3 font-semibold">Status</th>
                  <th className="px-6 py-3 font-semibold text-right">Update Milestone</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {orders.map((o) => (
                  <tr key={o.id} className="hover:bg-slate-50/60">
                    <td className="px-6 py-4">
                      <div className="font-mono-num font-bold text-slate-900">{o.id}</div>
                      <div className="text-xs font-mono-num text-slate-500">{o.trackingNumber}</div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="font-medium text-slate-900">{o.customerName}</div>
                      <div className="text-xs text-slate-500">{o.customerEmail}</div>
                    </td>
                    <td className="px-6 py-4 font-mono-num font-bold text-slate-900">
                      {formatINR(o.totalAmount)}
                    </td>
                    <td className="px-6 py-4 text-xs font-semibold uppercase text-amber-700">
                      {o.orderStatus.replace(/_/g, ' ')}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <select
                        value={o.orderStatus}
                        onChange={(e) => handleUpdateOrderStatus(o.id, e.target.value)}
                        className="px-3 py-1.5 text-xs font-semibold bg-white border border-slate-300 rounded-lg cursor-pointer"
                      >
                        <option value="confirmed">Confirmed</option>
                        <option value="processing">Packing / Processing</option>
                        <option value="shipped">In Transit / Shipped</option>
                        <option value="out_for_delivery">Out for Delivery</option>
                        <option value="delivered">Delivered</option>
                        <option value="cancelled">Cancelled</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 3. PRODUCTS */}
      {tab === 'products' && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-slate-900">
              Catalog Inventory ({products.length})
            </h2>
            <button
              type="button"
              onClick={() => setShowAddProduct(true)}
              className="px-3 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer"
            >
              + Add Product
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500 uppercase">
                <tr>
                  <th className="px-6 py-3 font-semibold">Product</th>
                  <th className="px-6 py-3 font-semibold">Category</th>
                  <th className="px-6 py-3 font-semibold">Price</th>
                  <th className="px-6 py-3 font-semibold">Stock</th>
                  <th className="px-6 py-3 font-semibold text-right">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {products.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/60">
                    <td className="px-6 py-3.5 font-semibold text-slate-900">{p.name}</td>
                    <td className="px-6 py-3.5 text-xs text-slate-600">{p.categoryName}</td>
                    <td className="px-6 py-3.5 font-mono-num font-bold text-slate-900">
                      {formatINR(p.price)}
                    </td>
                    <td className="px-6 py-3.5 font-mono-num text-xs font-semibold text-slate-700">
                      {p.stock}
                    </td>
                    <td className="px-6 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => handleDeleteProduct(p.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-50 rounded-md cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 4. CATEGORIES */}
      {tab === 'categories' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleAddCategory}
            className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl p-6 space-y-4 h-fit"
          >
            <h2 className="font-display text-base font-bold text-slate-900">Add Category</h2>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Category Name</label>
              <input
                type="text"
                required
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                placeholder="e.g. Smart Lighting"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Description</label>
              <textarea
                rows={2}
                value={catDesc}
                onChange={(e) => setCatDesc(e.target.value)}
                placeholder="Brief category summary"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer"
            >
              Create Category
            </button>
          </form>

          <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {categories.map((c) => (
              <div
                key={c.id}
                className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-sm font-bold text-slate-900">{c.name}</h3>
                    <span className="font-mono-num text-xs text-slate-500">
                      {c.itemCount ?? 0} items
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">{c.description}</p>
                </div>
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => handleDeleteCategory(c.id)}
                    className="text-xs font-semibold text-rose-600 hover:underline cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 5. PAYMENTS */}
      {tab === 'payments' && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h2 className="font-display text-base font-bold text-slate-900">
              Payment Gateway Ledger ({payments.length})
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500 uppercase">
                <tr>
                  <th className="px-6 py-3 font-semibold">Payment ID</th>
                  <th className="px-6 py-3 font-semibold">Order / Customer</th>
                  <th className="px-6 py-3 font-semibold">Method</th>
                  <th className="px-6 py-3 font-semibold">Amount</th>
                  <th className="px-6 py-3 font-semibold">Status</th>
                  <th className="px-6 py-3 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {payments.map((pay) => (
                  <tr key={pay.id} className="hover:bg-slate-50/60">
                    <td className="px-6 py-4 font-mono-num text-xs font-bold text-slate-900">
                      {pay.id}
                      <div className="text-[11px] font-normal text-slate-400">{pay.gatewayRef}</div>
                    </td>
                    <td className="px-6 py-4 text-xs">
                      <span className="font-mono-num font-semibold text-slate-900">{pay.orderId}</span>
                      <span className="text-slate-400"> · </span>
                      <span className="text-slate-700">{pay.customerName}</span>
                    </td>
                    <td className="px-6 py-4 text-xs text-slate-600">{pay.paymentMethod}</td>
                    <td className="px-6 py-4 font-mono-num font-bold text-slate-900">
                      {formatINR(pay.amount)}
                    </td>
                    <td className="px-6 py-4 text-xs font-semibold uppercase">
                      <span className={pay.status === 'success' ? 'text-emerald-700' : 'text-amber-700'}>
                        {pay.status}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      {pay.status === 'success' && (
                        <button
                          type="button"
                          onClick={() => handleRefundPayment(pay.id)}
                          className="px-3 py-1.5 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 rounded-md cursor-pointer"
                        >
                          Issue Refund
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 6. REPORTS */}
      {tab === 'reports' && report && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">Total Revenue</p>
              <p className="font-mono-num text-2xl font-bold text-slate-900 mt-1">
                {formatINR(report.totalRevenue)}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">Orders Processed</p>
              <p className="font-mono-num text-2xl font-bold text-slate-900 mt-1">
                {report.totalOrders}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">Average Order Value</p>
              <p className="font-mono-num text-2xl font-bold text-slate-900 mt-1">
                {formatINR(report.averageOrderValue)}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">Pending Approvals</p>
              <p className="font-mono-num text-2xl font-bold text-amber-700 mt-1">
                {report.pendingCustomers} / {report.totalCustomers}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-bold text-slate-900">Category Revenue</h3>
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export CSV</span>
                </button>
              </div>
              <div className="space-y-3">
                {Object.entries(report.categorySales).map(([cat, amount]) => {
                  const maxVal = Math.max(1, ...Object.values(report.categorySales));
                  const pct = Math.round((amount / maxVal) * 100);
                  return (
                    <div key={cat} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="font-medium text-slate-700">{cat}</span>
                        <span className="font-mono-num font-semibold text-slate-900">
                          {formatINR(amount)}
                        </span>
                      </div>
                      <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div className="h-full bg-slate-900 rounded-full" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
              <h3 className="font-display text-base font-bold text-slate-900">Top Catalog Performers</h3>
              <div className="divide-y divide-slate-100">
                {report.topProducts.map((tp) => (
                  <div key={tp.id} className="py-3 flex items-center justify-between gap-4 text-xs">
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900 truncate">{tp.name}</p>
                      <p className="text-slate-500">{tp.categoryName}</p>
                    </div>
                    <div className="text-right shrink-0 font-mono-num">
                      <p className="font-bold text-slate-900">{formatINR(tp.revenue)}</p>
                      <p className="text-slate-500">{tp.unitsSold} units</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ADD PRODUCT MODAL */}
      {showAddProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-lg w-full overflow-hidden shadow-2xl">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-slate-900">Add Catalog Product</h3>
              <button
                type="button"
                onClick={() => setShowAddProduct(false)}
                className="p-2 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleAddProduct} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Product Name</label>
                <input
                  type="text"
                  required
                  value={prodName}
                  onChange={(e) => setProdName(e.target.value)}
                  placeholder="e.g. VeroSound Studio DAC Amplifier"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-1">
                  <label className="block text-xs font-medium text-slate-700 mb-1">Price (₹)</label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={prodPrice}
                    onChange={(e) => setProdPrice(e.target.value)}
                    placeholder="2499"
                    className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 rounded-lg"
                  />
                </div>
                <div className="sm:col-span-1">
                  <label className="block text-xs font-medium text-slate-700 mb-1">Stock</label>
                  <input
                    type="number"
                    required
                    min="0"
                    value={prodStock}
                    onChange={(e) => setProdStock(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 rounded-lg"
                  />
                </div>
                <div className="sm:col-span-1">
                  <label className="block text-xs font-medium text-slate-700 mb-1">Category</label>
                  <select
                    value={prodCategoryId}
                    onChange={(e) => setProdCategoryId(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Description</label>
                <textarea
                  rows={2}
                  required
                  value={prodDesc}
                  onChange={(e) => setProdDesc(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Key Specs (comma separated)
                </label>
                <input
                  type="text"
                  value={prodSpecs}
                  onChange={(e) => setProdSpecs(e.target.value)}
                  placeholder="Bluetooth 5.3, 40hr Battery, USB-C"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddProduct(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-semibold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-lg cursor-pointer"
                >
                  Publish Product
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
