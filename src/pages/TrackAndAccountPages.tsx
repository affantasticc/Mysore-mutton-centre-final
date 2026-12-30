import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  LogOut,
  MapPin,
  MessageCircle,
  Phone,
  Search,
  User,
} from 'lucide-react';
import { authFetch, logOut, signInWithGoogle } from '../lib/firebase.ts';
import {
  buildWaMeUrl,
  formatDateTime,
  formatDeliveryDate,
  formatPaise,
  ORDER_STATUS_LABELS,
} from '../lib/shop-data.ts';
import type { OrderRecord, ShopPayload, UserProfile } from '../types/shop.ts';

interface TrackPageProps {
  onFoundOrder: (order: OrderRecord) => void;
}

export function TrackPage({ onFoundOrder }: TrackPageProps) {
  const [code, setCode] = useState('');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleTrack = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: code.trim(), phone: phone.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || 'Order not found.');
        return;
      }
      onFoundOrder(data.order);
    } catch {
      setError('Could not look up your order right now.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-[540px] px-4 py-12">
      <div className="rounded-2xl border border-mmc-line bg-white p-6 shadow-sm sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-wider text-mmc-red">
          Live Status
        </p>
        <h1 className="mt-1 text-3xl font-bold text-mmc-deep">Track Your Order</h1>
        <p className="mt-2 text-sm text-mmc-mute">
          Enter your order code (e.g. MMC-261229-A1B2C) and the mobile number used at checkout.
        </p>

        <form onSubmit={handleTrack} className="mt-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-mmc-mute">
              Order Code *
            </label>
            <input
              required
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="MMC-YYMMDD-XXXXX"
              className="mt-1 w-full rounded-lg border border-mmc-line bg-mmc-paper px-3 py-2.5 text-sm uppercase tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-mmc-mute">
              Mobile Number *
            </label>
            <input
              required
              type="tel"
              inputMode="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="10-digit mobile number"
              className="mt-1 w-full rounded-lg border border-mmc-line bg-mmc-paper px-3 py-2.5 text-sm tabular-nums"
            />
          </div>
          {error && (
            <p className="rounded-lg border border-mmc-red/30 bg-[#fcf1f1] p-3 text-sm text-mmc-deep">
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={loading}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-mmc-red px-5 py-3 text-sm font-semibold text-white hover:bg-mmc-deep disabled:opacity-60 cursor-pointer"
          >
            <Search className="h-4 w-4" />
            {loading ? 'Searching...' : 'Find Order'}
          </button>
        </form>
      </div>
    </div>
  );
}

interface AccountPageProps {
  user: UserProfile | null;
  orders: Array<{
    id: number;
    code: string;
    orderToken: string;
    fulfilment: string;
    deliveryDate: string;
    paymentMethod: string;
    paymentStatus: string;
    status: string;
    totalPaise: number;
    whatsappCustomerStatus: string;
    createdAt: string;
  }>;
  authLoading: boolean;
  onProfileUpdated: (user: UserProfile) => void;
  onOpenOrder: (code: string, orderToken: string) => void;
  onNavigate: (path: string) => void;
}

export function AccountPage({
  user,
  orders,
  authLoading,
  onProfileUpdated,
  onOpenOrder,
  onNavigate,
}: AccountPageProps) {
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [address, setAddress] = useState(user?.address || '');
  const [pincode, setPincode] = useState(user?.pincode || '');
  const [landmark, setLandmark] = useState(user?.landmark || '');
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');
  const [authError, setAuthError] = useState('');

  useEffect(() => {
    if (user) {
      setName(user.name || '');
      setPhone(user.phone || '');
      setAddress(user.address || '');
      setPincode(user.pincode || '');
      setLandmark(user.landmark || '');
    }
  }, [user]);

  const handleSignIn = async () => {
    setAuthError('');
    try {
      await signInWithGoogle();
    } catch {
      setAuthError('Google sign-in was cancelled or blocked. Please allow popups and try again.');
    }
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedMsg('');
    try {
      const res = await authFetch('/api/me', {
        method: 'POST',
        body: JSON.stringify({ name, phone, address, pincode, landmark }),
      });
      const data = await res.json();
      if (res.ok && data.user) {
        onProfileUpdated(data.user);
        setSavedMsg('Saved delivery details.');
      }
    } finally {
      setSaving(false);
    }
  };

  if (authLoading) {
    return (
      <div className="mx-auto max-w-[600px] px-4 py-16 text-center text-sm text-mmc-mute">
        Checking account session...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-[520px] px-4 py-14">
        <div className="rounded-2xl border border-mmc-line bg-white p-8 text-center shadow-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-mmc-cream text-mmc-red">
            <User className="h-7 w-7" />
          </div>
          <h1 className="mt-4 text-2xl font-bold text-mmc-deep">
            Sign in to your account
          </h1>
          <p className="mt-2 text-sm text-mmc-mute">
            Save your Mysore delivery address and view all your past Mysore Mutton Center orders in one place.
          </p>
          {authError && (
            <p className="mt-4 rounded-lg border border-mmc-red/30 bg-[#fcf1f1] p-3 text-xs text-mmc-deep">
              {authError}
            </p>
          )}
          <button
            type="button"
            onClick={handleSignIn}
            className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-mmc-red px-5 py-3 text-sm font-semibold text-white hover:bg-mmc-deep cursor-pointer"
          >
            Continue with Google
          </button>
          <p className="mt-4 text-xs text-mmc-mute">
            Prefer not to sign in? You can still order as a guest and track with your order code.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1100px] px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-mmc-line pb-5">
        <div>
          <h1 className="text-3xl font-bold text-mmc-deep">My Account</h1>
          <p className="text-sm text-mmc-mute">{user.email}</p>
        </div>
        <div className="flex items-center gap-2">
          {user.isAdmin && (
            <button
              type="button"
              onClick={() => onNavigate('/admin')}
              className="rounded-lg bg-mmc-deep px-4 py-2 text-sm font-semibold text-white hover:opacity-90 cursor-pointer"
            >
              Open Admin Dashboard
            </button>
          )}
          <button
            type="button"
            onClick={() => logOut()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-mmc-line bg-white px-4 py-2 text-sm font-medium text-mmc-ink hover:border-mmc-red cursor-pointer"
          >
            <LogOut className="h-4 w-4" /> Sign out
          </button>
        </div>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-12">
        <form
          onSubmit={handleSave}
          className="space-y-4 rounded-xl border border-mmc-line bg-white p-5 lg:col-span-5"
        >
          <h2 className="text-lg font-bold text-mmc-deep">Saved Delivery Details</h2>
          <div>
            <label className="block text-xs font-semibold text-mmc-mute">Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 w-full rounded-lg border border-mmc-line bg-mmc-paper px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-mmc-mute">WhatsApp Phone</label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="mt-1 w-full rounded-lg border border-mmc-line bg-mmc-paper px-3 py-2 text-sm tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-mmc-mute">Address</label>
            <textarea
              rows={2}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="mt-1 w-full rounded-lg border border-mmc-line bg-mmc-paper px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-mmc-mute">Pincode</label>
              <input
                type="text"
                maxLength={6}
                value={pincode}
                onChange={(e) => setPincode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                className="mt-1 w-full rounded-lg border border-mmc-line bg-mmc-paper px-3 py-2 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-mmc-mute">Landmark</label>
              <input
                type="text"
                value={landmark}
                onChange={(e) => setLandmark(e.target.value)}
                className="mt-1 w-full rounded-lg border border-mmc-line bg-mmc-paper px-3 py-2 text-sm"
              />
            </div>
          </div>
          {savedMsg && <p className="text-xs font-medium text-mmc-green">{savedMsg}</p>}
          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-lg bg-mmc-red py-2.5 text-sm font-semibold text-white hover:bg-mmc-deep cursor-pointer"
          >
            {saving ? 'Saving...' : 'Save Details'}
          </button>
        </form>

        <section className="lg:col-span-7">
          <h2 className="text-lg font-bold text-mmc-deep">Order History</h2>
          {orders.length === 0 ? (
            <div className="mt-4 rounded-xl border border-mmc-line bg-mmc-cream/45 p-8 text-center">
              <p className="text-sm text-mmc-mute">You haven&apos;t placed any orders yet.</p>
              <button
                type="button"
                onClick={() => onNavigate('/shop')}
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-mmc-red px-4 py-2 text-sm font-semibold text-white cursor-pointer"
              >
                Order Fresh Mutton <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              {orders.map((order) => (
                <div
                  key={order.id}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-mmc-line bg-white p-4"
                >
                  <div>
                    <strong className="block text-sm font-bold text-mmc-deep tabular-nums">
                      {order.code}
                    </strong>
                    <p className="text-xs text-mmc-mute">
                      {ORDER_STATUS_LABELS[order.status] || order.status} • For{' '}
                      {formatDeliveryDate(order.deliveryDate)} •{' '}
                      {formatDateTime(order.createdAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-4">
                    <strong className="text-sm font-bold tabular-nums">
                      {formatPaise(order.totalPaise)}
                    </strong>
                    <button
                      type="button"
                      onClick={() => onOpenOrder(order.code, order.orderToken)}
                      className="rounded-lg border border-mmc-red px-3 py-1.5 text-xs font-semibold text-mmc-red hover:bg-mmc-cream cursor-pointer"
                    >
                      View Order
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

export function InfoPage({
  page,
  shop,
}: {
  page: 'about' | 'contact' | 'privacy' | 'terms' | 'refunds';
  shop: ShopPayload;
}) {
  const s = shop.settings;
  const waUrl = buildWaMeUrl(s.whatsapp, 'Namaskara Mysore Mutton Center, I have an enquiry.');

  if (page === 'about') {
    return (
      <div className="mx-auto max-w-[820px] px-4 py-12 space-y-6">
        <h1 className="text-3xl font-bold text-mmc-deep">About Mysore Mutton Center</h1>
        <p className="text-base leading-relaxed text-mmc-ink">
          Founded by <strong>Taj Qureshi</strong> in 2001, Mysore Mutton Center has served Vontikoppal and families across Mysore with fresh, hygienically cut local goat meat for over two decades.
        </p>
        <p className="text-base leading-relaxed text-mmc-mute">
          Every order is cut fresh to your chosen weight and style on the morning of delivery or pickup. Our shop is FSSAI licensed ({s.fssai}) and committed to honest weights, clean preparation, and prompt local service.
        </p>
      </div>
    );
  }

  if (page === 'contact') {
    return (
      <div className="mx-auto max-w-[820px] px-4 py-12 space-y-6">
        <h1 className="text-3xl font-bold text-mmc-deep">Contact &amp; Shop Location</h1>
        <div className="rounded-2xl border border-mmc-line bg-white p-6 space-y-4 text-sm">
          <p className="flex items-start gap-2.5">
            <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-mmc-red" />
            <span>{s.address}</span>
          </p>
          <p className="whitespace-pre-line text-mmc-mute">{s.hours}</p>
          <div className="flex flex-wrap gap-3 pt-2">
            <a
              href={`tel:+91${s.phone}`}
              className="inline-flex items-center gap-2 rounded-lg bg-mmc-red px-4 py-2.5 font-semibold text-white"
            >
              <Phone className="h-4 w-4" /> Call {s.phone}
            </a>
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-lg bg-mmc-green px-4 py-2.5 font-semibold text-white"
            >
              <MessageCircle className="h-4 w-4" /> WhatsApp {s.whatsapp}
            </a>
          </div>
        </div>
      </div>
    );
  }

  const headings = {
    privacy: 'Privacy Policy',
    terms: 'Terms of Use',
    refunds: 'Cancellation & Refund Policy',
  };

  return (
    <div className="mx-auto max-w-[780px] px-4 py-12 space-y-4">
      <h1 className="text-3xl font-bold text-mmc-deep">{headings[page]}</h1>
      {page === 'privacy' && (
        <p className="text-sm leading-relaxed text-mmc-mute">
          Mysore Mutton Center collects your name, phone number, and Mysore delivery address solely to process, deliver, and send WhatsApp order confirmations. Online payments are handled securely by Razorpay; we never store card or bank credentials on our servers.
        </p>
      )}
      {page === 'terms' && (
        <p className="text-sm leading-relaxed text-mmc-mute">
          All meat cuts are weighed fresh before dispatch. Prices shown are per kg (or per set/piece where specified). Home delivery requires a minimum total weight of {(s.min_weight_grams / 1000).toFixed(0)} kg within our serviceable Mysore area. The shop is closed on Mondays.
        </p>
      )}
      {page === 'refunds' && (
        <p className="text-sm leading-relaxed text-mmc-mute">
          Because fresh meat is perishable and cut to order, cancellations must be requested before preparation begins by calling {s.phone} or messaging {s.whatsapp}. Approved refunds for online Razorpay payments are returned to the original payment method within 5–7 business days.
        </p>
      )}
    </div>
  );
}
