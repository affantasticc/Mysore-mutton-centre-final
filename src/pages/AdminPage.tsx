import { useCallback, useEffect, useState } from 'react';
import { Check, Loader2, MessageCircle, RefreshCw, ShieldAlert } from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import {
  formatDateTime,
  formatDeliveryDate,
  formatItemQty,
  formatPaise,
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
} from '../lib/shop-data.ts';
import type {
  CustomerReview,
  OrderRecord,
  ShopProduct,
  UserProfile,
} from '../types/shop.ts';

interface AdminOverview {
  orders: OrderRecord[];
  products: ShopProduct[];
  reviews: CustomerReview[];
  integrations: {
    razorpayConfigured: boolean;
    whatsappConfigured: boolean;
  };
}

export function AdminPage({
  user,
  onCatalogUpdated,
}: {
  user: UserProfile | null;
  onCatalogUpdated: () => void;
}) {
  const [data, setData] = useState<AdminOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<'orders' | 'products' | 'reviews'>('orders');
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await authFetch('/api/admin/overview');
      const json = await res.json();
      if (!res.ok) {
        setError(json?.error || 'Could not load admin dashboard.');
        return;
      }
      setData(json);
    } catch {
      setError('Admin sign-in is required.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user?.isAdmin) {
      loadOverview();
    } else {
      setLoading(false);
    }
  }, [user, loadOverview]);

  if (!user || !user.isAdmin) {
    return (
      <div className="mx-auto max-w-[540px] px-4 py-16 text-center">
        <ShieldAlert className="mx-auto h-10 w-10 text-mmc-red" />
        <h1 className="mt-4 text-2xl font-bold text-mmc-deep">Admin Access Required</h1>
        <p className="mt-2 text-sm text-mmc-mute">
          Sign in with an authorized Mysore Mutton Center shop owner account to manage orders and catalog rates.
        </p>
      </div>
    );
  }

  const updateOrderStatus = async (code: string, status: string, markPaid = false) => {
    setBusyId(code);
    try {
      const res = await authFetch(`/api/admin/orders/${encodeURIComponent(code)}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status, notifyWhatsApp: true, markPaid }),
      });
      if (res.ok) {
        await loadOverview();
      }
    } finally {
      setBusyId(null);
    }
  };

  const updateProduct = async (
    id: number,
    patch: { pricePaise?: number; offerPercent?: number; inStock?: boolean },
  ) => {
    setBusyId(`prod-${id}`);
    try {
      const res = await authFetch(`/api/admin/products/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      if (res.ok) {
        await loadOverview();
        onCatalogUpdated();
      }
    } finally {
      setBusyId(null);
    }
  };

  const toggleReview = async (id: number, approved: boolean) => {
    setBusyId(`rev-${id}`);
    try {
      const res = await authFetch(`/api/admin/reviews/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ approved }),
      });
      if (res.ok) {
        await loadOverview();
        onCatalogUpdated();
      }
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="mx-auto max-w-[1180px] px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-mmc-line pb-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-mmc-red">
            Shop Dashboard
          </p>
          <h1 className="mt-1 text-3xl font-bold text-mmc-deep">
            Mysore Mutton Center Admin
          </h1>
        </div>
        <button
          type="button"
          onClick={loadOverview}
          className="inline-flex items-center gap-1.5 rounded-lg border border-mmc-line bg-white px-4 py-2 text-sm font-medium hover:border-mmc-red cursor-pointer"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>

      {data && (
        <div className="mt-6 grid gap-4 sm:grid-cols-4">
          <div className="rounded-xl border border-mmc-line bg-white p-4">
            <span className="text-xs text-mmc-mute">Total Orders</span>
            <strong className="mt-1 block text-2xl font-bold text-mmc-deep tabular-nums">
              {data.orders.length}
            </strong>
          </div>
          <div className="rounded-xl border border-mmc-line bg-white p-4">
            <span className="text-xs text-mmc-mute">Razorpay Payments</span>
            <strong className={`mt-1 block text-sm font-bold ${data.integrations.razorpayConfigured ? 'text-mmc-green' : 'text-mmc-red'}`}>
              {data.integrations.razorpayConfigured ? 'Active' : 'Needs Secrets'}
            </strong>
          </div>
          <div className="rounded-xl border border-mmc-line bg-white p-4">
            <span className="text-xs text-mmc-mute">WhatsApp Auto-Messages</span>
            <strong className={`mt-1 block text-sm font-bold ${data.integrations.whatsappConfigured ? 'text-mmc-green' : 'text-mmc-red'}`}>
              {data.integrations.whatsappConfigured ? 'Active' : 'Needs Secrets'}
            </strong>
          </div>
          <div className="rounded-xl border border-mmc-line bg-white p-4">
            <span className="text-xs text-mmc-mute">Pending Reviews</span>
            <strong className="mt-1 block text-2xl font-bold text-mmc-deep tabular-nums">
              {data.reviews.filter((r) => !r.approved).length}
            </strong>
          </div>
        </div>
      )}

      <div className="mt-6 flex gap-2 border-b border-mmc-line">
        {(['orders', 'products', 'reviews'] as const).map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`px-4 py-2.5 text-sm font-semibold capitalize border-b-2 transition-colors cursor-pointer ${
              tab === key
                ? 'border-mmc-red text-mmc-red'
                : 'border-transparent text-mmc-mute hover:text-mmc-ink'
            }`}
          >
            {key}
          </button>
        ))}
      </div>

      {error && (
        <p className="mt-4 rounded-lg border border-mmc-red/30 bg-[#fcf1f1] p-4 text-sm text-mmc-deep">
          {error}
        </p>
      )}

      {loading && !data ? (
        <div className="py-16 text-center text-mmc-mute">
          <Loader2 className="mx-auto h-6 w-6 animate-spin text-mmc-red" />
        </div>
      ) : null}

      {/* ORDERS TAB */}
      {data && tab === 'orders' && (
        <div className="mt-6 space-y-4">
          {data.orders.length === 0 ? (
            <p className="py-10 text-center text-sm text-mmc-mute">
              No orders placed yet.
            </p>
          ) : (
            data.orders.map((order) => (
              <div
                key={order.id}
                className="rounded-xl border border-mmc-line bg-white p-5 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <strong className="text-base font-bold text-mmc-deep tabular-nums">
                      {order.code}
                    </strong>
                    <p className="text-sm font-medium text-mmc-ink">
                      {order.customerName} • +91 {order.customerPhone}
                    </p>
                    <p className="text-xs text-mmc-mute">
                      {order.fulfilment === 'pickup' ? 'Store Pickup' : `${order.address}, ${order.pincode}`} •{' '}
                      {formatDeliveryDate(order.deliveryDate)} • {formatDateTime(order.createdAt)}
                    </p>
                  </div>
                  <div className="text-right">
                    <strong className="text-lg font-bold text-mmc-deep tabular-nums">
                      {formatPaise(order.totalPaise)}
                    </strong>
                    <p className="text-xs text-mmc-mute">
                      {PAYMENT_METHOD_LABELS[order.paymentMethod]} —{' '}
                      {PAYMENT_STATUS_LABELS[order.paymentStatus]}
                    </p>
                  </div>
                </div>

                <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-mmc-mute border-t border-mmc-line pt-2.5">
                  {order.items.map((item) => (
                    <li key={item.id}>
                      <strong className="text-mmc-ink">{item.productName}</strong> ({formatItemQty(item)})
                    </li>
                  ))}
                </ul>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-mmc-line pt-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label={`Status for ${order.code}`}
                      value={order.status}
                      disabled={busyId === order.code}
                      onChange={(e) => updateOrderStatus(order.code, e.target.value)}
                      className="rounded-lg border border-mmc-line bg-mmc-paper px-3 py-1.5 text-xs font-semibold"
                    >
                      {Object.entries(ORDER_STATUS_LABELS).map(([k, label]) => (
                        <option key={k} value={k}>
                          {label}
                        </option>
                      ))}
                    </select>

                    {order.paymentStatus !== 'paid' && (
                      <button
                        type="button"
                        disabled={busyId === order.code}
                        onClick={() => updateOrderStatus(order.code, 'confirmed', true)}
                        className="inline-flex items-center gap-1 rounded-lg border border-mmc-green/40 bg-[#eef7f1] px-3 py-1.5 text-xs font-semibold text-[#14582f] cursor-pointer"
                      >
                        <Check className="h-3.5 w-3.5" /> Mark Paid
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-3 text-xs">
                    <span className="text-mmc-mute">
                      WA Customer: <strong>{order.whatsappCustomerStatus}</strong>
                    </span>
                    <a
                      href={order.whatsappCustomerUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg bg-mmc-green px-3 py-1.5 font-semibold text-white"
                    >
                      <MessageCircle className="h-3.5 w-3.5" /> Message Customer
                    </a>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* PRODUCTS TAB */}
      {data && tab === 'products' && (
        <div className="mt-6 overflow-x-auto rounded-xl border border-mmc-line bg-white">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="border-b border-mmc-line bg-mmc-cream/55 text-xs uppercase text-mmc-mute">
              <tr>
                <th className="px-4 py-3">Cut</th>
                <th className="px-4 py-3">Price (₹)</th>
                <th className="px-4 py-3">Offer %</th>
                <th className="px-4 py-3">Stock</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-mmc-line">
              {data.products.map((prod) => (
                <tr key={prod.id}>
                  <td className="px-4 py-3">
                    <strong className="block font-medium text-mmc-ink">{prod.name}</strong>
                    <span className="text-xs text-mmc-mute">per {prod.unit}</span>
                  </td>
                  <td className="px-4 py-3">
                    <input
                      type="number"
                      min={10}
                      max={50000}
                      defaultValue={Math.round(prod.pricePaise / 100)}
                      onBlur={(e) => {
                        const rs = Number(e.target.value);
                        if (rs > 0 && rs * 100 !== prod.pricePaise) {
                          updateProduct(prod.id, { pricePaise: Math.round(rs * 100) });
                        }
                      }}
                      className="w-24 rounded border border-mmc-line bg-mmc-paper px-2 py-1 text-sm tabular-nums"
                    />
                  </td>
                  <td className="px-4 py-3">
                    <input
                      type="number"
                      min={0}
                      max={90}
                      defaultValue={prod.offerPercent}
                      onBlur={(e) => {
                        const pct = Math.max(0, Math.min(90, Number(e.target.value)));
                        if (pct !== prod.offerPercent) {
                          updateProduct(prod.id, { offerPercent: pct });
                        }
                      }}
                      className="w-16 rounded border border-mmc-line bg-mmc-paper px-2 py-1 text-sm tabular-nums"
                    />
                  </td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      disabled={busyId === `prod-${prod.id}`}
                      onClick={() => updateProduct(prod.id, { inStock: !prod.inStock })}
                      className={`rounded-md px-3 py-1 text-xs font-semibold cursor-pointer ${
                        prod.inStock
                          ? 'bg-[#eef7f1] text-mmc-green border border-mmc-green/30'
                          : 'bg-[#fcf1f1] text-mmc-red border border-mmc-red/30'
                      }`}
                    >
                      {prod.inStock ? 'In Stock' : 'Out of Stock'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* REVIEWS TAB */}
      {data && tab === 'reviews' && (
        <div className="mt-6 space-y-3">
          {data.reviews.length === 0 ? (
            <p className="py-10 text-center text-sm text-mmc-mute">No customer reviews yet.</p>
          ) : (
            data.reviews.map((rev) => (
              <div
                key={rev.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-mmc-line bg-white p-4"
              >
                <div>
                  <strong className="text-sm font-semibold">{rev.customerName}</strong>{' '}
                  <span className="text-xs text-[#c78016]">{'★'.repeat(rev.rating)}</span>
                  <p className="mt-1 text-sm text-mmc-mute">{rev.comment}</p>
                </div>
                <button
                  type="button"
                  onClick={() => toggleReview(rev.id, !rev.approved)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                    rev.approved
                      ? 'border-mmc-line text-mmc-mute'
                      : 'border-mmc-green bg-mmc-green text-white'
                  }`}
                >
                  {rev.approved ? 'Hide' : 'Approve & Publish'}
                </button>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
