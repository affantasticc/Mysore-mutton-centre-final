import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  LogOut,
  RotateCcw,
  Search,
  User,
} from 'lucide-react';
import { ContactDetails } from '../components/ContactDetails.tsx';
import { auth, logOut, signInWithGoogle } from '../lib/firebase.ts';
import {
  fetchOrderFromFirestore,
  saveUserProfile,
} from '../lib/firestore-service.ts';
import {
  buildInbuiltShopPayload,
  formatDateTime,
  formatDeliveryDate,
  formatPaise,
  ORDER_STATUS_LABELS,
} from '../lib/shop-data.ts';
import type {
  AccountOrderSummary,
  OrderItem,
  OrderRecord,
  ShopPayload,
  UserProfile,
} from '../types/shop.ts';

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
      await auth.authStateReady();
      if (!auth.currentUser) {
        setError('Please sign in with Google on the Account page to view your saved orders.');
        return;
      }
      const found = await fetchOrderFromFirestore(
        code.trim().toUpperCase(),
        buildInbuiltShopPayload().settings,
      );
      if (!found) {
        setError('Order not found for your account.');
        return;
      }
      const cleanInput = phone.replace(/\D/g, '').slice(-10);
      const cleanStored = found.customerPhone.replace(/\D/g, '').slice(-10);
      if (cleanInput && cleanStored && cleanInput !== cleanStored) {
        setError('Mobile number does not match this order.');
        return;
      }
      onFoundOrder(found);
    } catch {
      setError('Order not found or you do not have access to this order.');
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
  orders: AccountOrderSummary[];
  authLoading: boolean;
  onProfileUpdated: (user: UserProfile) => void;
  onOpenOrder: (code: string, orderToken: string) => void;
  onReorder: (items: OrderItem[]) => void;
  onNavigate: (path: string) => void;
}

export function AccountPage({
  user,
  orders,
  authLoading,
  onProfileUpdated,
  onOpenOrder,
  onReorder,
  onNavigate,
}: AccountPageProps) {
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [whatsapp, setWhatsapp] = useState(user?.whatsapp || '');
  const [address, setAddress] = useState(user?.address || '');
  const [area, setArea] = useState(user?.area || '');
  const [pincode, setPincode] = useState(user?.pincode || '');
  const [landmark, setLandmark] = useState(user?.landmark || '');
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');
  const [authError, setAuthError] = useState('');

  useEffect(() => {
    if (user) {
      setName(user.name || '');
      setPhone(user.phone || '');
      setWhatsapp(user.whatsapp || '');
      setAddress(user.address || '');
      setArea(user.area || '');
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
    if (!user) return;
    setSaving(true);
    setSavedMsg('');
    try {
      const updated = await saveUserProfile(user.uid, {
        name,
        phone,
        whatsapp,
        address,
        area,
        pincode,
        landmark,
        email: user.email,
      });
      onProfileUpdated(updated);
      setSavedMsg('Saved delivery details.');
    } catch {
      setAuthError('Could not save profile right now. Please try again.');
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
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-mmc-mute">Mobile Phone</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="mt-1 w-full rounded-lg border border-mmc-line bg-mmc-paper px-3 py-2 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-mmc-mute">WhatsApp Number</label>
              <input
                type="tel"
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                placeholder="If different"
                className="mt-1 w-full rounded-lg border border-mmc-line bg-mmc-paper px-3 py-2 text-sm tabular-nums"
              />
            </div>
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
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-mmc-mute">Area</label>
              <input
                type="text"
                value={area}
                onChange={(e) => setArea(e.target.value)}
                placeholder="Vontikoppal"
                className="mt-1 w-full rounded-lg border border-mmc-line bg-mmc-paper px-3 py-2 text-sm"
              />
            </div>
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
                  <div className="flex flex-wrap items-center gap-2">
                    <strong className="mr-2 text-sm font-bold tabular-nums">
                      {formatPaise(order.totalPaise)}
                    </strong>
                    {order.items?.length > 0 && (
                      <button
                        type="button"
                        onClick={() => onReorder(order.items)}
                        className="inline-flex items-center gap-1 rounded-lg border border-mmc-line px-3 py-1.5 text-xs font-semibold text-mmc-ink hover:border-mmc-red cursor-pointer"
                      >
                        <RotateCcw className="h-3 w-3" /> Reorder
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onOpenOrder(order.code, order.orderToken || '')}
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

  if (page === 'about') {
    const steps = [
      {
        num: '01',
        title: 'Choose your cut & weight',
        desc: 'Select from 13 fresh mutton cuts down to 50 grams, with optional cooking instructions.',
      },
      {
        num: '02',
        title: 'Confirm & pay securely',
        desc: 'Pay online with Razorpay, UPI, or Cash on Delivery and receive your order code.',
      },
      {
        num: '03',
        title: 'Cut fresh & quality checked',
        desc: 'We cut every order fresh on your selected date and check weight and quality before packing.',
      },
      {
        num: '04',
        title: 'Track to your doorstep',
        desc: 'Follow each stage live on Track Order and receive updates on WhatsApp.',
      },
    ];

    return (
      <div className="mx-auto max-w-[920px] px-4 py-12 space-y-10">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-mmc-red">
            Serving Mysore Since 2001
          </p>
          <h1 className="mt-1 text-3xl font-bold text-mmc-deep">About Mysore Mutton Center</h1>
          <p className="mt-3 text-base leading-relaxed text-mmc-ink">
            Founded by <strong>Taj Qureshi</strong> in 2001, Mysore Mutton Center has served Vontikoppal and families across Mysore with fresh, hygienically cut local goat meat for over two decades.
          </p>
        </div>

        <figure className="grid gap-6 rounded-2xl border border-mmc-line bg-white p-6 shadow-sm sm:grid-cols-12 sm:items-center">
          <img
            src="/assets/brand/founder-taj-qureshi.jpg"
            alt="Taj Qureshi, CEO and Founder of Mysore Mutton Center"
            className="aspect-[3/4] w-full rounded-xl object-cover object-top sm:col-span-4"
          />
          <figcaption className="sm:col-span-8">
            <h2 className="text-2xl font-bold text-mmc-deep">Taj Qureshi</h2>
            <p className="mt-0.5 text-sm font-medium text-mmc-mute">
              CEO &amp; Founder, Mysore Mutton Center — Serving People Since 2001.
            </p>
            <blockquote className="mt-4 border-l-4 border-mmc-red pl-4 text-sm italic leading-relaxed text-mmc-ink">
              &ldquo;Serving with trust, quality and dedication since 2001. Every cut tells a story of freshness, every customer a story of trust. Our journey is built on the love and support of our people.&rdquo;
            </blockquote>
            <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-mmc-deep">
              FSSAI Reg. No. {s.fssai || '21226199000799'}
            </p>
          </figcaption>
        </figure>

        <div>
          <h2 className="text-2xl font-bold text-mmc-deep">How an order works</h2>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            {steps.map((st) => (
              <div key={st.num} className="rounded-xl border border-mmc-line bg-white p-5">
                <span className="font-display text-2xl font-bold text-mmc-red">{st.num}</span>
                <h3 className="mt-1 text-base font-semibold text-mmc-deep">{st.title}</h3>
                <p className="mt-1 text-sm text-mmc-mute">{st.desc}</p>
              </div>
            ))}
          </div>
        </div>

        <div>
          <h2 className="mb-4 text-2xl font-bold text-mmc-deep">Visit Our Shop</h2>
          <ContactDetails settings={s} />
        </div>
      </div>
    );
  }

  if (page === 'contact') {
    return (
      <div className="mx-auto max-w-[820px] px-4 py-12 space-y-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-mmc-red">
            Vontikoppal, Mysore
          </p>
          <h1 className="mt-1 text-3xl font-bold text-mmc-deep">Contact &amp; Shop Details</h1>
          <p className="mt-2 text-sm text-mmc-mute">
            Call, WhatsApp, or visit Mysore Mutton Center during opening hours. Closed on Mondays.
          </p>
        </div>
        <ContactDetails settings={s} />
      </div>
    );
  }

  const headings = {
    privacy: 'Privacy Policy',
    terms: 'Terms of Use',
    refunds: 'Cancellation & Refund Policy',
  };

  return (
    <div className="mx-auto max-w-[820px] px-4 py-12 space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-mmc-red">
          Mysore Mutton Center · FSSAI Reg. No. {s.fssai || '21226199000799'}
        </p>
        <h1 className="mt-1 text-3xl font-bold text-mmc-deep">{headings[page]}</h1>
      </div>

      <div className="rounded-xl border border-mmc-line bg-white p-6 space-y-4 text-sm leading-relaxed text-mmc-ink">
        {page === 'privacy' && (
          <>
            <p>
              Mysore Mutton Center collects your name, phone number, optional WhatsApp number, email address, delivery address, and optional map coordinates solely to process your order, arrange delivery in Mysore, and send order confirmation updates.
            </p>
            <p>
              Online payments are handled directly by Razorpay over encrypted connections. We never store your card numbers, CVV, or banking passwords on our servers.
            </p>
          </>
        )}
        {page === 'terms' && (
          <>
            <p>
              All mutton cuts are prepared fresh to order and weighed before dispatch. Prices shown are per kg (or per set/piece where indicated).
            </p>
            <p>
              Home delivery requires a minimum total weight of{' '}
              <strong>{(s.min_weight_grams / 1000).toFixed(0)} kg</strong> within our{' '}
              <strong>{s.delivery_radius_km} km</strong> delivery radius of Vontikoppal, Mysore. Store pickup has no minimum weight requirement.
            </p>
            <p>
              Shop hours: Tuesday–Saturday 7:30 AM to 9:00 PM, Sunday 6:30 AM to 8:30 PM. Closed on Mondays (holiday).
            </p>
          </>
        )}
        {page === 'refunds' && (
          <>
            <p>
              Because fresh meat is perishable and cut specifically to each customer&apos;s order, cancellations must be requested before preparation begins by calling{' '}
              <strong>+91 {s.phone}</strong> or messaging WhatsApp <strong>+91 {s.whatsapp}</strong>.
            </p>
            <p>
              Approved refunds for online Razorpay payments are returned to the original payment method within 5–7 business days.
            </p>
          </>
        )}
        <p className="border-t border-mmc-line pt-3 text-xs text-mmc-mute">
          Draft policy wording — contact the shop for any clarifications before ordering.
        </p>
      </div>

      <ContactDetails settings={s} compact />
    </div>
  );
}
