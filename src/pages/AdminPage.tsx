import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Check,
  ExternalLink,
  Loader2,
  MapPin,
  MessageCircle,
  Phone,
  Plus,
  Printer,
  RefreshCw,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import {
  adminDeleteCouponInFirestore,
  adminLoadOverviewFromFirestore,
  adminModerateReviewInFirestore,
  adminSaveAreaInFirestore,
  adminSaveCouponInFirestore,
  adminSaveProductInFirestore,
  adminSaveSettingsInFirestore,
  adminUpdateOrderStatusInFirestore,
} from '../lib/firestore-service.ts';
import {
  buildMapsPinUrl,
  formatDateTime,
  formatDeliveryDate,
  formatItemQty,
  formatPaise,
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
} from '../lib/shop-data.ts';
import type {
  AdminCoupon,
  CustomerReview,
  OrderRecord,
  ServiceArea,
  ShopCategory,
  ShopPayload,
  ShopProduct,
  ShopSettings,
  UserProfile,
} from '../types/shop.ts';

interface AdminOverview {
  orders: OrderRecord[];
  products: ShopProduct[];
  categories: ShopCategory[];
  reviews: CustomerReview[];
  areas: ServiceArea[];
  coupons: AdminCoupon[];
  settings: Record<string, string>;
  integrations: {
    razorpayConfigured: boolean;
    whatsappConfigured: boolean;
  };
}

type AdminTab = 'orders' | 'delivery' | 'products' | 'areas' | 'coupons' | 'reviews' | 'settings';

export function AdminPage({
  user,
  shop,
  onCatalogUpdated,
}: {
  user: UserProfile | null;
  shop: ShopPayload;
  onCatalogUpdated: () => void;
}) {
  const [data, setData] = useState<AdminOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [tab, setTab] = useState<AdminTab>('orders');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [slipOrder, setSlipOrder] = useState<OrderRecord | null>(null);

  // Add Product form state
  const [newProdName, setNewProdName] = useState('');
  const [newProdDesc, setNewProdDesc] = useState('');
  const [newProdCat, setNewProdCat] = useState<number>(0);
  const [newProdUnit, setNewProdUnit] = useState<'kg' | 'piece'>('kg');
  const [newProdPrice, setNewProdPrice] = useState('820');
  const [newProdCutKey, setNewProdCutKey] = useState('');

  // Add Area form state
  const [newPin, setNewPin] = useState('');
  const [newAreaName, setNewAreaName] = useState('');
  const [newAreaEta, setNewAreaEta] = useState('60');
  const [newAreaCharge, setNewAreaCharge] = useState('');

  // Add Coupon form state
  const [newCouponCode, setNewCouponCode] = useState('');
  const [newCouponPct, setNewCouponPct] = useState('0');
  const [newCouponFlat, setNewCouponFlat] = useState('50');
  const [newCouponMin, setNewCouponMin] = useState('1000');

  // Settings form state
  const [settingsForm, setSettingsForm] = useState<Record<string, string>>({});

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const overview = await adminLoadOverviewFromFirestore(shop);
      const settingsMap: Record<string, string> = {
        shop_name: overview.settings.shop_name,
        tagline: overview.settings.tagline,
        address: overview.settings.address,
        phone: overview.settings.phone,
        whatsapp: overview.settings.whatsapp,
        email: overview.settings.email,
        fssai: overview.settings.fssai,
        hours: overview.settings.hours,
        delivery_charge_paise: String(overview.settings.delivery_charge_paise),
        delivery_radius_km: String(overview.settings.delivery_radius_km),
        free_above_paise: String(overview.settings.free_above_paise),
        min_order_paise: String(overview.settings.min_order_paise),
        min_weight_grams: String(overview.settings.min_weight_grams),
        eta_text: overview.settings.eta_text,
        upi_id: overview.settings.upi_id,
      };
      setData({
        orders: overview.orders,
        products: overview.products,
        categories: shop.categories,
        reviews: overview.reviews,
        areas: overview.areas,
        coupons: overview.coupons,
        settings: settingsMap,
        integrations: {
          razorpayConfigured: shop.payments.razorpayConfigured,
          whatsappConfigured: shop.whatsappConfigured,
        },
      });
      setSettingsForm(settingsMap);
      if (shop.categories.length && !newProdCat) {
        setNewProdCat(shop.categories[0].id);
      }
    } catch {
      setError('Could not load admin dashboard from Firebase. Confirm you are signed in with a verified admin Google account.');
    } finally {
      setLoading(false);
    }
  }, [shop, newProdCat]);

  useEffect(() => {
    if (user?.isAdmin) {
      loadOverview();
    } else {
      setLoading(false);
    }
  }, [user, loadOverview]);

  const flashNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(''), 2600);
  };

  if (!user || !user.isAdmin) {
    return (
      <div className="mx-auto max-w-[540px] px-4 py-16 text-center">
        <ShieldAlert className="mx-auto h-10 w-10 text-mmc-red" />
        <h1 className="mt-4 text-2xl font-bold text-mmc-deep">Admin Access Required</h1>
        <p className="mt-2 text-sm text-mmc-mute">
          Sign in with an authorized Mysore Mutton Center shop owner account to manage orders, delivery, and catalog details.
        </p>
      </div>
    );
  }

  const updateOrderStatus = async (code: string, status: string, markPaid = false) => {
    setBusyId(code);
    try {
      await adminUpdateOrderStatusInFirestore(code, {
        status,
        paymentStatus: markPaid ? 'paid' : undefined,
        note: markPaid ? 'Marked paid & updated by shop admin' : `Updated to ${status} by shop admin`,
      });
      await loadOverview();
      flashNotice(`Updated ${code}`);
    } catch {
      setError(`Could not update order ${code}.`);
    } finally {
      setBusyId(null);
    }
  };

  const handlePrintSlip = (order: OrderRecord) => {
    setSlipOrder(order);
    setTimeout(() => {
      window.print();
    }, 100);
  };

  const updateProduct = async (
    id: number,
    patch: Partial<{
      name: string;
      pricePaise: number;
      offerPercent: number;
      inStock: boolean;
      featured: boolean;
      available: boolean;
    }>,
  ) => {
    const existing = data?.products.find((p) => p.id === id);
    if (!existing) return;
    setBusyId(`prod-${id}`);
    try {
      await adminSaveProductInFirestore({
        id: existing.id,
        categoryId: existing.categoryId,
        name: patch.name ?? existing.name,
        slug: existing.slug,
        description: existing.description,
        unit: existing.unit === 'piece' ? 'piece' : 'kg',
        pricePaise: patch.pricePaise ?? existing.pricePaise,
        offerPercent: patch.offerPercent ?? existing.offerPercent,
        featured: patch.featured ?? existing.featured,
        inStock: patch.inStock ?? existing.inStock,
        available: patch.available ?? existing.available,
        cutKey: existing.cutKey,
        imageUrl: existing.imageUrl,
        sortOrder: existing.id,
      });
      await loadOverview();
      onCatalogUpdated();
      flashNotice('Product updated');
    } catch {
      setError('Could not update product.');
    } finally {
      setBusyId(null);
    }
  };

  const handleAddProduct = async (e: FormEvent) => {
    e.preventDefault();
    if (!newProdName.trim() || !newProdCat) return;
    setBusyId('new-prod');
    try {
      const nextId = Math.max(13, ...(data?.products.map((p) => p.id) || [13])) + 1;
      await adminSaveProductInFirestore({
        id: nextId,
        categoryId: newProdCat,
        name: newProdName.trim(),
        slug: newProdName.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || `cut-${nextId}`,
        description: newProdDesc.trim(),
        unit: newProdUnit,
        pricePaise: Math.round(Number(newProdPrice) * 100),
        offerPercent: 0,
        featured: false,
        inStock: true,
        available: true,
        cutKey: newProdCutKey || 'chops',
        sortOrder: nextId,
      });
      setNewProdName('');
      setNewProdDesc('');
      await loadOverview();
      onCatalogUpdated();
      flashNotice('New cut added');
    } catch {
      setError('Could not add product.');
    } finally {
      setBusyId(null);
    }
  };

  const handleAddArea = async (e: FormEvent) => {
    e.preventDefault();
    setBusyId('new-area');
    try {
      const nextId = Math.max(6, ...(data?.areas.map((a) => a.id) || [6])) + 1;
      await adminSaveAreaInFirestore({
        id: nextId,
        pincode: newPin.trim(),
        name: newAreaName.trim(),
        etaMinutes: Number(newAreaEta) || 60,
        chargePaise: newAreaCharge.trim() ? Math.round(Number(newAreaCharge) * 100) : null,
        active: true,
      });
      setNewPin('');
      setNewAreaName('');
      setNewAreaCharge('');
      await loadOverview();
      onCatalogUpdated();
      flashNotice('Service area saved');
    } catch {
      setError('Could not save area.');
    } finally {
      setBusyId(null);
    }
  };

  const toggleArea = async (area: ServiceArea) => {
    setBusyId(`area-${area.id}`);
    try {
      await adminSaveAreaInFirestore({
        id: area.id,
        pincode: area.pincode,
        name: area.name,
        chargePaise: area.chargePaise,
        etaMinutes: area.etaMinutes,
        active: !area.active,
      });
      await loadOverview();
      onCatalogUpdated();
    } finally {
      setBusyId(null);
    }
  };

  const handleAddCoupon = async (e: FormEvent) => {
    e.preventDefault();
    setBusyId('new-coupon');
    try {
      await adminSaveCouponInFirestore({
        code: newCouponCode.trim().toUpperCase(),
        percentOff: Number(newCouponPct) || 0,
        flatPaise: Math.round((Number(newCouponFlat) || 0) * 100),
        minOrderPaise: Math.round((Number(newCouponMin) || 0) * 100),
        active: true,
      });
      setNewCouponCode('');
      await loadOverview();
      flashNotice('Coupon saved');
    } catch {
      setError('Could not save coupon.');
    } finally {
      setBusyId(null);
    }
  };

  const toggleCoupon = async (coupon: AdminCoupon) => {
    try {
      await adminSaveCouponInFirestore({
        code: coupon.code,
        percentOff: coupon.percentOff,
        flatPaise: coupon.flatPaise,
        minOrderPaise: coupon.minOrderPaise,
        active: !coupon.active,
      });
      await loadOverview();
    } catch {
      setError('Could not update coupon.');
    }
  };

  const deleteCoupon = async (code: string) => {
    try {
      await adminDeleteCouponInFirestore(code);
      await loadOverview();
      flashNotice('Coupon deleted');
    } catch {
      setError('Could not delete coupon.');
    }
  };

  const toggleReview = async (firestoreId: string | undefined, approved: boolean) => {
    if (!firestoreId) return;
    setBusyId(`rev-${firestoreId}`);
    try {
      await adminModerateReviewInFirestore(firestoreId, approved);
      await loadOverview();
      onCatalogUpdated();
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    setBusyId('settings');
    setError('');
    try {
      const updated: ShopSettings = {
        shop_name: settingsForm['shop_name'] || shop.settings.shop_name,
        tagline: settingsForm['tagline'] || shop.settings.tagline,
        address: settingsForm['address'] || shop.settings.address,
        phone: settingsForm['phone'] || shop.settings.phone,
        whatsapp: settingsForm['whatsapp'] || shop.settings.whatsapp,
        email: settingsForm['email'] || shop.settings.email,
        fssai: settingsForm['fssai'] || shop.settings.fssai,
        hours: settingsForm['hours'] || shop.settings.hours,
        delivery_charge_paise: Number(settingsForm['delivery_charge_paise'] ?? shop.settings.delivery_charge_paise),
        delivery_radius_km: Number(settingsForm['delivery_radius_km'] ?? shop.settings.delivery_radius_km),
        free_above_paise: Number(settingsForm['free_above_paise'] ?? shop.settings.free_above_paise),
        min_order_paise: Number(settingsForm['min_order_paise'] ?? shop.settings.min_order_paise),
        min_weight_grams: Number(settingsForm['min_weight_grams'] ?? shop.settings.min_weight_grams),
        eta_text: settingsForm['eta_text'] || shop.settings.eta_text,
        upi_id: settingsForm['upi_id'] ?? shop.settings.upi_id,
      };
      await adminSaveSettingsInFirestore(updated);
      await loadOverview();
      onCatalogUpdated();
      flashNotice('Shop settings & FSSAI details saved');
    } catch {
      setError('Could not save shop settings.');
    } finally {
      setBusyId(null);
    }
  };

  const deliveryOrders = (data?.orders || []).filter(
    (o) => o.fulfilment === 'delivery' && (o.status === 'ready' || o.status === 'out_for_delivery'),
  );

  return (
    <div className="mx-auto max-w-[1180px] px-4 py-10 sm:px-6">
      {/* Printable packing slip view */}
      {slipOrder && (
        <div className="hidden print:block mb-8 rounded border border-stone-400 p-6 text-sm text-black">
          <div className="flex justify-between border-b border-stone-400 pb-3">
            <div>
              <h1 className="text-xl font-bold">{data?.settings['shop_name'] || 'Mysore Mutton Center'}</h1>
              <p className="text-xs">FSSAI Reg. No. {data?.settings['fssai'] || '21226199000799'}</p>
              <p className="text-xs">{data?.settings['address']}</p>
            </div>
            <div className="text-right">
              <p className="text-lg font-bold">Packing Slip: {slipOrder.code}</p>
              <p className="text-xs">{formatDeliveryDate(slipOrder.deliveryDate)}</p>
              <p className="text-xs uppercase">{slipOrder.fulfilment}</p>
            </div>
          </div>
          <div className="mt-4">
            <p><strong>Customer:</strong> {slipOrder.customerName} (+91 {slipOrder.customerPhone})</p>
            <p>
              <strong>Address:</strong> {slipOrder.address}
              {slipOrder.area ? `, ${slipOrder.area}` : ''}
              {slipOrder.landmark ? `, Near ${slipOrder.landmark}` : ''}
              {slipOrder.pincode ? ` — ${slipOrder.pincode}` : ''}
            </p>
            {slipOrder.instructions && (
              <p><strong>Instructions:</strong> {slipOrder.instructions}</p>
            )}
          </div>
          <table className="mt-4 w-full border-collapse border border-stone-400 text-xs">
            <thead>
              <tr className="bg-stone-100">
                <th className="border border-stone-400 px-2 py-1 text-left">Cut</th>
                <th className="border border-stone-400 px-2 py-1 text-left">Qty / Weight</th>
                <th className="border border-stone-400 px-2 py-1 text-right">Amount</th>
              </tr>
            </thead>
            <tbody>
              {slipOrder.items.map((item) => (
                <tr key={item.id}>
                  <td className="border border-stone-400 px-2 py-1">{item.productName}</td>
                  <td className="border border-stone-400 px-2 py-1">{formatItemQty(item)}</td>
                  <td className="border border-stone-400 px-2 py-1 text-right">{formatPaise(item.lineTotalPaise)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="mt-3 text-right">
            <p className="text-base font-bold">Total: {formatPaise(slipOrder.totalPaise)}</p>
            <p className="text-xs">{PAYMENT_METHOD_LABELS[slipOrder.paymentMethod]} — {PAYMENT_STATUS_LABELS[slipOrder.paymentStatus]}</p>
          </div>
        </div>
      )}

      <div className="print:hidden">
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

        {notice && (
          <div className="mt-4 rounded-lg border border-mmc-green/30 bg-[#eef7f1] px-4 py-2.5 text-sm font-medium text-[#14582f]">
            {notice}
          </div>
        )}

        {data && (
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-mmc-line bg-white p-4">
              <span className="text-xs text-mmc-mute">Total Orders</span>
              <strong className="mt-1 block text-2xl font-bold text-mmc-deep tabular-nums">
                {data.orders.length}
              </strong>
            </div>
            <div className="rounded-xl border border-mmc-line bg-white p-4">
              <span className="text-xs text-mmc-mute">Ready / Out for Delivery</span>
              <strong className="mt-1 block text-2xl font-bold text-mmc-deep tabular-nums">
                {deliveryOrders.length}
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
          </div>
        )}

        <div className="mt-6 flex flex-wrap gap-1 border-b border-mmc-line overflow-x-auto">
          {(
            [
              ['orders', 'Orders'],
              ['delivery', `Delivery (${deliveryOrders.length})`],
              ['products', 'Products'],
              ['areas', 'Areas'],
              ['coupons', 'Coupons'],
              ['reviews', 'Reviews'],
              ['settings', 'Shop Settings'],
            ] as Array<[AdminTab, string]>
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`whitespace-nowrap px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
                tab === key
                  ? 'border-mmc-red text-mmc-red'
                  : 'border-transparent text-mmc-mute hover:text-mmc-ink'
              }`}
            >
              {label}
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
                        {order.fulfilment === 'pickup'
                          ? 'Store Pickup'
                          : `${order.address}${order.area ? `, ${order.area}` : ''}, ${order.pincode}`}{' '}
                        • {formatDeliveryDate(order.deliveryDate)} • {formatDateTime(order.createdAt)}
                      </p>
                      {order.latitude !== null && order.longitude !== null && (
                        <a
                          href={buildMapsPinUrl(order.latitude, order.longitude)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-mmc-red hover:underline"
                        >
                          <MapPin className="h-3.5 w-3.5" /> Open Google Maps pin <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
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

                  <ul className="flex flex-wrap gap-x-4 gap-y-1 border-t border-mmc-line pt-2.5 text-xs text-mmc-mute">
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

                      <button
                        type="button"
                        onClick={() => handlePrintSlip(order)}
                        className="inline-flex items-center gap-1 rounded-lg border border-mmc-line px-3 py-1.5 text-xs font-semibold text-mmc-ink hover:border-mmc-red cursor-pointer"
                      >
                        <Printer className="h-3.5 w-3.5" /> Packing Slip
                      </button>
                    </div>

                    <div className="flex items-center gap-3 text-xs">
                      <span className="text-mmc-mute">
                        WA: <strong>{order.whatsappCustomerStatus}</strong>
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

        {/* DELIVERY DISPATCH VIEW */}
        {data && tab === 'delivery' && (
          <div className="mt-6 space-y-4">
            {deliveryOrders.length === 0 ? (
              <p className="rounded-xl border border-mmc-line bg-white py-10 text-center text-sm text-mmc-mute">
                No delivery orders are currently ready or out for delivery.
              </p>
            ) : (
              deliveryOrders.map((order) => (
                <div
                  key={order.id}
                  className="rounded-xl border border-mmc-line bg-white p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <span className="text-xs font-semibold uppercase tracking-wider text-mmc-red">
                        {ORDER_STATUS_LABELS[order.status]}
                      </span>
                      <h3 className="text-lg font-bold text-mmc-deep">
                        {order.code} — {order.customerName}
                      </h3>
                      <p className="text-sm text-mmc-ink">
                        {order.address}
                        {order.area ? `, ${order.area}` : ''}
                        {order.landmark ? `, Near ${order.landmark}` : ''} — {order.pincode}
                      </p>
                      <p className="mt-1 text-xs text-mmc-mute">
                        Collect: <strong>{formatPaise(order.totalPaise)}</strong> ({PAYMENT_STATUS_LABELS[order.paymentStatus]})
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <a
                        href={`tel:+91${order.customerPhone}`}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-mmc-line px-3 py-2 text-xs font-semibold text-mmc-ink"
                      >
                        <Phone className="h-3.5 w-3.5" /> Call
                      </a>
                      <a
                        href={order.whatsappCustomerUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg bg-mmc-green px-3 py-2 text-xs font-semibold text-white"
                      >
                        <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
                      </a>
                      <a
                        href={
                          order.latitude !== null && order.longitude !== null
                            ? buildMapsPinUrl(order.latitude, order.longitude)
                            : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${order.address}, Mysore ${order.pincode}`)}`
                        }
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg bg-mmc-deep px-3 py-2 text-xs font-semibold text-white"
                      >
                        <MapPin className="h-3.5 w-3.5" /> Directions
                      </a>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2 border-t border-mmc-line pt-3">
                    {order.status === 'ready' && (
                      <button
                        type="button"
                        disabled={busyId === order.code}
                        onClick={() => updateOrderStatus(order.code, 'out_for_delivery')}
                        className="rounded-lg bg-mmc-red px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                      >
                        Mark Out for Delivery
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={busyId === order.code}
                      onClick={() =>
                        updateOrderStatus(order.code, 'delivered', order.paymentMethod === 'cod')
                      }
                      className="rounded-lg border border-mmc-green bg-[#eef7f1] px-4 py-2 text-xs font-semibold text-[#14582f] cursor-pointer"
                    >
                      Mark Delivered
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* PRODUCTS TAB */}
        {data && tab === 'products' && (
          <div className="mt-6 space-y-6">
            <form
              onSubmit={handleAddProduct}
              className="rounded-xl border border-mmc-line bg-white p-5 space-y-4"
            >
              <h2 className="flex items-center gap-2 text-base font-bold text-mmc-deep">
                <Plus className="h-4 w-4 text-mmc-red" /> Add New Cut
              </h2>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                <input
                  required
                  type="text"
                  value={newProdName}
                  onChange={(e) => setNewProdName(e.target.value)}
                  placeholder="Cut name"
                  className="rounded-lg border border-mmc-line bg-mmc-paper px-3 py-2 text-sm"
                />
                <select
                  value={newProdCat}
                  onChange={(e) => setNewProdCat(Number(e.target.value))}
                  className="rounded-lg border border-mmc-line bg-mmc-paper px-3 py-2 text-sm"
                >
                  {data.categories.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
                <input
                  required
                  type="number"
                  min={10}
                  value={newProdPrice}
                  onChange={(e) => setNewProdPrice(e.target.value)}
                  placeholder="Price (₹)"
                  className="rounded-lg border border-mmc-line bg-mmc-paper px-3 py-2 text-sm tabular-nums"
                />
                <select
                  value={newProdUnit}
                  onChange={(e) => setNewProdUnit(e.target.value as 'kg' | 'piece')}
                  className="rounded-lg border border-mmc-line bg-mmc-paper px-3 py-2 text-sm"
                >
                  <option value="kg">Per kg</option>
                  <option value="piece">Per set / piece</option>
                </select>
                <select
                  value={newProdCutKey}
                  onChange={(e) => setNewProdCutKey(e.target.value)}
                  className="rounded-lg border border-mmc-line bg-mmc-paper px-3 py-2 text-sm"
                >
                  <option value="">Chart region (optional)</option>
                  <option value="head">Head</option>
                  <option value="shoulder">Shoulder</option>
                  <option value="chops">Chops</option>
                  <option value="ribs">Ribs</option>
                  <option value="leg">Leg</option>
                  <option value="trotters">Trotters / Bones</option>
                </select>
              </div>
              <div className="flex flex-wrap gap-3">
                <input
                  type="text"
                  value={newProdDesc}
                  onChange={(e) => setNewProdDesc(e.target.value)}
                  placeholder="Short description (optional)"
                  className="flex-1 min-w-[200px] rounded-lg border border-mmc-line bg-mmc-paper px-3 py-2 text-sm"
                />
                <button
                  type="submit"
                  disabled={busyId === 'new-prod'}
                  className="rounded-lg bg-mmc-red px-5 py-2 text-sm font-semibold text-white cursor-pointer"
                >
                  Add Product
                </button>
              </div>
            </form>

            <div className="overflow-x-auto rounded-xl border border-mmc-line bg-white">
              <table className="w-full min-w-[700px] text-left text-sm">
                <thead className="border-b border-mmc-line bg-mmc-cream/55 text-xs uppercase text-mmc-mute">
                  <tr>
                    <th className="px-4 py-3">Cut</th>
                    <th className="px-4 py-3">Price (₹)</th>
                    <th className="px-4 py-3">Offer %</th>
                    <th className="px-4 py-3">Popular</th>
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
                        <input
                          type="checkbox"
                          checked={prod.featured}
                          onChange={() => updateProduct(prod.id, { featured: !prod.featured })}
                          className="h-4 w-4 accent-mmc-red cursor-pointer"
                        />
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          disabled={busyId === `prod-${prod.id}`}
                          onClick={() => updateProduct(prod.id, { inStock: !prod.inStock })}
                          className={`rounded-md px-3 py-1 text-xs font-semibold cursor-pointer ${
                            prod.inStock
                              ? 'border border-mmc-green/30 bg-[#eef7f1] text-mmc-green'
                              : 'border border-mmc-red/30 bg-[#fcf1f1] text-mmc-red'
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
          </div>
        )}

        {/* AREAS TAB */}
        {data && tab === 'areas' && (
          <div className="mt-6 space-y-6">
            <form
              onSubmit={handleAddArea}
              className="grid gap-3 rounded-xl border border-mmc-line bg-white p-5 sm:grid-cols-5"
            >
              <input
                required
                type="text"
                maxLength={6}
                value={newPin}
                onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="PIN code"
                className="rounded-lg border border-mmc-line bg-mmc-paper px-3 py-2 text-sm tabular-nums"
              />
              <input
                required
                type="text"
                value={newAreaName}
                onChange={(e) => setNewAreaName(e.target.value)}
                placeholder="Area name"
                className="rounded-lg border border-mmc-line bg-mmc-paper px-3 py-2 text-sm sm:col-span-2"
              />
              <input
                type="number"
                value={newAreaEta}
                onChange={(e) => setNewAreaEta(e.target.value)}
                placeholder="ETA (min)"
                className="rounded-lg border border-mmc-line bg-mmc-paper px-3 py-2 text-sm tabular-nums"
              />
              <button
                type="submit"
                disabled={busyId === 'new-area'}
                className="rounded-lg bg-mmc-red px-4 py-2 text-sm font-semibold text-white cursor-pointer"
              >
                Save PIN
              </button>
              <input
                type="number"
                value={newAreaCharge}
                onChange={(e) => setNewAreaCharge(e.target.value)}
                placeholder="Custom fee ₹ (optional)"
                className="rounded-lg border border-mmc-line bg-mmc-paper px-3 py-2 text-sm tabular-nums sm:col-span-2"
              />
            </form>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {data.areas.map((area) => (
                <div
                  key={area.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-mmc-line bg-white p-4"
                >
                  <div>
                    <strong className="text-sm font-bold text-mmc-deep tabular-nums">{area.pincode}</strong>
                    <p className="text-xs text-mmc-ink">{area.name}</p>
                    <p className="text-[11px] text-mmc-mute">
                      ETA: {area.etaMinutes} min ·{' '}
                      {area.chargePaise !== null && area.chargePaise !== undefined
                        ? formatPaise(area.chargePaise)
                        : 'Default fee'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleArea(area)}
                    className={`rounded-md px-3 py-1 text-xs font-semibold cursor-pointer ${
                      area.active
                        ? 'border border-mmc-green/30 bg-[#eef7f1] text-mmc-green'
                        : 'border border-mmc-line bg-mmc-paper text-mmc-mute'
                    }`}
                  >
                    {area.active ? 'Active' : 'Paused'}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* COUPONS TAB */}
        {data && tab === 'coupons' && (
          <div className="mt-6 space-y-6">
            <form
              onSubmit={handleAddCoupon}
              className="grid gap-3 rounded-xl border border-mmc-line bg-white p-5 sm:grid-cols-5"
            >
              <input
                required
                type="text"
                value={newCouponCode}
                onChange={(e) => setNewCouponCode(e.target.value.toUpperCase())}
                placeholder="CODE"
                className="rounded-lg border border-mmc-line bg-mmc-paper px-3 py-2 text-sm uppercase"
              />
              <input
                type="number"
                min={0}
                max={90}
                value={newCouponPct}
                onChange={(e) => setNewCouponPct(e.target.value)}
                placeholder="% off"
                className="rounded-lg border border-mmc-line bg-mmc-paper px-3 py-2 text-sm tabular-nums"
              />
              <input
                type="number"
                min={0}
                value={newCouponFlat}
                onChange={(e) => setNewCouponFlat(e.target.value)}
                placeholder="Flat ₹ off"
                className="rounded-lg border border-mmc-line bg-mmc-paper px-3 py-2 text-sm tabular-nums"
              />
              <input
                type="number"
                min={0}
                value={newCouponMin}
                onChange={(e) => setNewCouponMin(e.target.value)}
                placeholder="Min order ₹"
                className="rounded-lg border border-mmc-line bg-mmc-paper px-3 py-2 text-sm tabular-nums"
              />
              <button
                type="submit"
                disabled={busyId === 'new-coupon'}
                className="rounded-lg bg-mmc-red px-4 py-2 text-sm font-semibold text-white cursor-pointer"
              >
                Save Coupon
              </button>
            </form>

            <div className="space-y-3">
              {data.coupons.map((c) => (
                <div
                  key={c.id}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-mmc-line bg-white p-4"
                >
                  <div>
                    <strong className="text-base font-bold text-mmc-deep">{c.code}</strong>
                    <p className="text-xs text-mmc-mute">
                      {c.percentOff > 0 ? `${c.percentOff}% off` : ''}
                      {c.percentOff > 0 && c.flatPaise > 0 ? ' + ' : ''}
                      {c.flatPaise > 0 ? `${formatPaise(c.flatPaise)} off` : ''} · Min order{' '}
                      {formatPaise(c.minOrderPaise)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => toggleCoupon(c)}
                      className={`rounded-md px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                        c.active
                          ? 'border border-mmc-green/30 bg-[#eef7f1] text-mmc-green'
                          : 'border border-mmc-line bg-mmc-paper text-mmc-mute'
                      }`}
                    >
                      {c.active ? 'Active' : 'Paused'}
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteCoupon(c.code)}
                      className="rounded-md border border-mmc-line p-1.5 text-mmc-mute hover:text-mmc-red cursor-pointer"
                      aria-label={`Delete ${c.code}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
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
                  key={rev.firestoreId || rev.id}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-mmc-line bg-white p-4"
                >
                  <div>
                    <strong className="text-sm font-semibold">{rev.customerName}</strong>{' '}
                    <span className="text-xs text-[#c78016]">{'★'.repeat(rev.rating)}</span>
                    <p className="mt-1 text-sm text-mmc-mute">{rev.comment}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleReview(rev.firestoreId, !rev.approved)}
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

        {/* SHOP SETTINGS TAB */}
        {data && tab === 'settings' && (
          <form
            onSubmit={handleSaveSettings}
            className="mt-6 rounded-xl border border-mmc-line bg-white p-6 space-y-5"
          >
            <div>
              <h2 className="text-lg font-bold text-mmc-deep">Shop Details, FSSAI &amp; Delivery Terms</h2>
              <p className="text-xs text-mmc-mute">
                Updates appear immediately across the storefront, footer, contact page, and printable receipts.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              {[
                ['shop_name', 'Shop Name'],
                ['tagline', 'Tagline'],
                ['fssai', 'FSSAI Reg. No.'],
                ['email', 'Email'],
                ['phone', 'Phone Number'],
                ['whatsapp', 'WhatsApp Number'],
                ['upi_id', 'UPI ID (optional, enables UPI payment)'],
                ['eta_text', 'Default ETA Text'],
              ].map(([key, label]) => (
                <div key={key}>
                  <label className="block text-xs font-semibold text-mmc-mute">{label}</label>
                  <input
                    type="text"
                    value={settingsForm[key] ?? ''}
                    onChange={(e) => setSettingsForm((prev) => ({ ...prev, [key]: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-mmc-line bg-mmc-paper px-3 py-2 text-sm"
                  />
                </div>
              ))}
            </div>

            <div>
              <label className="block text-xs font-semibold text-mmc-mute">Full Shop Address</label>
              <textarea
                rows={2}
                value={settingsForm['address'] ?? ''}
                onChange={(e) => setSettingsForm((prev) => ({ ...prev, address: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-mmc-line bg-mmc-paper px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-mmc-mute">Opening Hours (one per line)</label>
              <textarea
                rows={3}
                value={settingsForm['hours'] ?? ''}
                onChange={(e) => setSettingsForm((prev) => ({ ...prev, hours: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-mmc-line bg-mmc-paper px-3 py-2 text-sm"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-4">
              {[
                ['delivery_charge_paise', 'Delivery Charge (paise)'],
                ['delivery_radius_km', 'Delivery Radius (km)'],
                ['min_weight_grams', 'Min Delivery Weight (g)'],
                ['free_above_paise', 'Free Delivery Above (paise, 0 = off)'],
              ].map(([key, label]) => (
                <div key={key}>
                  <label className="block text-xs font-semibold text-mmc-mute">{label}</label>
                  <input
                    type="number"
                    min={0}
                    value={settingsForm[key] ?? '0'}
                    onChange={(e) => setSettingsForm((prev) => ({ ...prev, [key]: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-mmc-line bg-mmc-paper px-3 py-2 text-sm tabular-nums"
                  />
                </div>
              ))}
            </div>

            <button
              type="submit"
              disabled={busyId === 'settings'}
              className="rounded-lg bg-mmc-red px-6 py-2.5 text-sm font-semibold text-white hover:bg-mmc-deep cursor-pointer"
            >
              {busyId === 'settings' ? 'Saving...' : 'Save Shop Settings'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
