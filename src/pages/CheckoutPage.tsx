import { useEffect, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Loader2,
  MapPin,
  ShieldCheck,
  Store,
  Truck,
  X,
} from 'lucide-react';
import { auth, signInWithGoogle } from '../lib/firebase.ts';
import {
  createOrderInFirestore,
  lookupCouponFromFirestore,
} from '../lib/firestore-service.ts';
import {
  buildMapsPinUrl,
  computeLocalQuote,
  formatDeliveryDate,
  formatItemQty,
  formatPaise,
} from '../lib/shop-data.ts';
import type {
  CartItem,
  OrderRecord,
  QuoteResponse,
  ShopPayload,
  UserProfile,
} from '../types/shop.ts';

interface CheckoutPageProps {
  shop: ShopPayload;
  cart: CartItem[];
  couponCode: string;
  user: UserProfile | null;
  onOrderCreated: (order: OrderRecord, autoPayOnline: boolean) => void;
  onNavigate: (path: string) => void;
}

export function CheckoutPage({
  shop,
  cart,
  couponCode,
  user,
  onOrderCreated,
  onNavigate,
}: CheckoutPageProps) {
  const [fulfilment, setFulfilment] = useState<'delivery' | 'pickup'>('delivery');
  const [customerName, setCustomerName] = useState(user?.name || '');
  const [customerPhone, setCustomerPhone] = useState(user?.phone || '');
  const [customerWhatsapp, setCustomerWhatsapp] = useState(user?.whatsapp || '');
  const [customerEmail, setCustomerEmail] = useState(user?.email || '');
  const [address, setAddress] = useState(user?.address || '');
  const [area, setArea] = useState(user?.area || '');
  const [pincode, setPincode] = useState(user?.pincode || '');
  const [landmark, setLandmark] = useState(user?.landmark || '');
  const [instructions, setInstructions] = useState('');
  const [deliveryDate, setDeliveryDate] = useState(shop.dates[0] || '');
  const [paymentMethod, setPaymentMethod] = useState<'online' | 'cod' | 'upi'>(
    shop.payments.online ? 'online' : 'cod',
  );
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [pinStatus, setPinStatus] = useState('');
  const [quote, setQuote] = useState<QuoteResponse | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [idempotencyKey] = useState(() =>
    `mmc-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
  );

  useEffect(() => {
    if (user) {
      setCustomerName((prev) => prev || user.name);
      setCustomerPhone((prev) => prev || user.phone);
      setCustomerWhatsapp((prev) => prev || user.whatsapp || '');
      setCustomerEmail((prev) => prev || user.email);
      setAddress((prev) => prev || user.address);
      setArea((prev) => prev || user.area || '');
      setPincode((prev) => prev || user.pincode);
      setLandmark((prev) => prev || user.landmark);
    }
  }, [user]);

  useEffect(() => {
    if (cart.length === 0) return;
    let active = true;
    const localQuote = computeLocalQuote(shop, {
      items: cart,
      fulfilment,
      pincode: fulfilment === 'delivery' ? pincode : '',
      couponCode,
      lat: coords?.lat ?? null,
      lng: coords?.lng ?? null,
    });
    setQuote(localQuote);
    const normalizedCode = couponCode.trim().toUpperCase();
    if (normalizedCode) {
      void lookupCouponFromFirestore(normalizedCode).then((dbCoupon) => {
        if (!active || !dbCoupon || !dbCoupon.active) return;
        if (localQuote.subtotalPaise >= dbCoupon.minOrderPaise) {
          const disc = Math.min(
            localQuote.subtotalPaise,
            dbCoupon.flatPaise ||
              Math.round((localQuote.subtotalPaise * dbCoupon.percentOff) / 100),
          );
          setQuote({
            ...localQuote,
            couponCode: dbCoupon.code,
            couponMessage: `Coupon ${dbCoupon.code} applied.`,
            discountPaise: disc,
            totalPaise: Math.max(0, localQuote.subtotalPaise - disc + localQuote.deliveryChargePaise),
          });
        }
      });
    }
    return () => {
      active = false;
    };
  }, [shop, cart, fulfilment, pincode, couponCode, coords]);

  if (cart.length === 0) {
    return (
      <div className="mx-auto max-w-[600px] px-4 py-16 text-center">
        <h1 className="text-2xl font-bold text-mmc-deep">Nothing to check out</h1>
        <button
          type="button"
          onClick={() => onNavigate('/shop')}
          className="mt-5 rounded-lg bg-mmc-red px-5 py-2.5 text-sm font-semibold text-white cursor-pointer"
        >
          Browse Fresh Mutton
        </button>
      </div>
    );
  }

  const handleUseLocation = () => {
    if (!navigator.geolocation) {
      setPinStatus('Location is not supported by this browser.');
      return;
    }
    setPinStatus('Checking your distance from Vontikoppal shop...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setPinStatus('Location pinned. Distance checked automatically.');
      },
      () => {
        setPinStatus('Could not access location. Please enter your Mysore pincode.');
      },
      { timeout: 8000 },
    );
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await auth.authStateReady();
      if (!auth.currentUser) {
        try {
          await signInWithGoogle();
        } catch {
          setError('Please sign in with Google to save and track your order securely.');
          return;
        }
      }

      if (!auth.currentUser) {
        setError('Please sign in with Google to place your order.');
        return;
      }

      const order = await createOrderInFirestore(shop, {
        items: cart,
        fulfilment,
        customerName,
        customerPhone,
        customerWhatsapp: customerWhatsapp.trim() || customerPhone,
        customerEmail: customerEmail || auth.currentUser.email || '',
        address: fulfilment === 'delivery' ? address : '',
        area: fulfilment === 'delivery' ? area || quote?.areaName || '' : '',
        pincode: fulfilment === 'delivery' ? pincode : '',
        landmark,
        instructions,
        deliveryDate,
        paymentMethod,
        couponCode,
        lat: coords?.lat ?? null,
        lng: coords?.lng ?? null,
      });

      onOrderCreated(order, paymentMethod === 'online');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not place order. Please try again.';
      setError(msg.startsWith('{') ? 'Could not save order to database. Please sign in with Google and try again.' : msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1180px] px-4 py-10 sm:px-6">
      <h1 className="text-3xl font-bold text-mmc-deep">Checkout</h1>

      <form onSubmit={handleSubmit} className="mt-8 grid gap-8 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          {/* Fulfilment mode */}
          <div className="rounded-xl border border-mmc-line bg-white p-5">
            <h2 className="text-lg font-bold text-mmc-deep">How would you like your order?</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setFulfilment('delivery')}
                className={`flex items-start gap-3 rounded-xl border p-4 text-left transition-colors cursor-pointer ${
                  fulfilment === 'delivery'
                    ? 'border-mmc-red bg-mmc-cream/60'
                    : 'border-mmc-line bg-white hover:border-mmc-red/50'
                }`}
              >
                <Truck className="mt-0.5 h-5 w-5 text-mmc-red" />
                <div>
                  <strong className="block text-sm font-semibold text-mmc-ink">
                    Home Delivery
                  </strong>
                  <span className="text-xs text-mmc-mute">
                    Within {shop.settings.delivery_radius_km} km • Min {(shop.settings.min_weight_grams / 1000).toFixed(0)} kg
                  </span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setFulfilment('pickup')}
                className={`flex items-start gap-3 rounded-xl border p-4 text-left transition-colors cursor-pointer ${
                  fulfilment === 'pickup'
                    ? 'border-mmc-red bg-mmc-cream/60'
                    : 'border-mmc-line bg-white hover:border-mmc-red/50'
                }`}
              >
                <Store className="mt-0.5 h-5 w-5 text-mmc-red" />
                <div>
                  <strong className="block text-sm font-semibold text-mmc-ink">
                    Store Pickup
                  </strong>
                  <span className="text-xs text-mmc-mute">
                    Free • No minimum weight
                  </span>
                </div>
              </button>
            </div>
          </div>

          {/* Customer details */}
          <div className="rounded-xl border border-mmc-line bg-white p-5 space-y-4">
            <h2 className="text-lg font-bold text-mmc-deep">Contact Details</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-mmc-mute">
                  Full Name *
                </label>
                <input
                  required
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Your name"
                  className="mt-1 w-full rounded-lg border border-mmc-line bg-mmc-paper px-3 py-2.5 text-sm"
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
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="10-digit calling number"
                  className="mt-1 w-full rounded-lg border border-mmc-line bg-mmc-paper px-3 py-2.5 text-sm tabular-nums"
                />
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-mmc-mute">
                  WhatsApp Number (if different)
                </label>
                <input
                  type="tel"
                  inputMode="tel"
                  value={customerWhatsapp}
                  onChange={(e) => setCustomerWhatsapp(e.target.value)}
                  placeholder="Leave blank to use mobile number"
                  className="mt-1 w-full rounded-lg border border-mmc-line bg-mmc-paper px-3 py-2.5 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-mmc-mute">
                  Email (optional)
                </label>
                <input
                  type="email"
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  placeholder="For payment receipt"
                  className="mt-1 w-full rounded-lg border border-mmc-line bg-mmc-paper px-3 py-2.5 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-mmc-mute">
                Preferred Date *
              </label>
              <select
                required
                value={deliveryDate}
                onChange={(e) => setDeliveryDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-mmc-line bg-mmc-paper px-3 py-2.5 text-sm"
              >
                {shop.dates.map((d) => (
                  <option key={d} value={d}>
                    {formatDeliveryDate(d)}
                  </option>
                ))}
              </select>
            </div>

            {fulfilment === 'delivery' && (
              <div className="space-y-4 border-t border-mmc-line pt-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-mmc-deep">
                    Delivery Address in Mysore
                  </h3>
                  <button
                    type="button"
                    onClick={handleUseLocation}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-mmc-line bg-white px-3 py-1.5 text-xs font-semibold text-mmc-red hover:bg-mmc-cream cursor-pointer"
                  >
                    <MapPin className="h-3.5 w-3.5" /> Check distance
                  </button>
                </div>
                {pinStatus && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-mmc-paper px-3 py-2 text-xs text-mmc-mute">
                    <span>
                      {pinStatus}
                      {quote?.distanceKm !== null && quote?.distanceKm !== undefined
                        ? ` (${quote.distanceKm} km from shop)`
                        : ''}
                    </span>
                    {coords && (
                      <div className="flex items-center gap-3">
                        <a
                          href={buildMapsPinUrl(coords.lat, coords.lng)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-semibold text-mmc-red hover:underline"
                        >
                          View pin <ExternalLink className="h-3 w-3" />
                        </a>
                        <button
                          type="button"
                          onClick={() => {
                            setCoords(null);
                            setPinStatus('');
                          }}
                          className="inline-flex items-center gap-0.5 font-medium text-mmc-mute hover:text-mmc-ink cursor-pointer"
                        >
                          <X className="h-3 w-3" /> Remove
                        </button>
                      </div>
                    )}
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-mmc-mute">
                    House / Flat No., Street *
                  </label>
                  <textarea
                    required
                    rows={2}
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Full street address in Mysore"
                    className="mt-1 w-full rounded-lg border border-mmc-line bg-mmc-paper px-3 py-2.5 text-sm"
                  />
                </div>
                <div className="grid gap-4 sm:grid-cols-3">
                  <div>
                    <label className="block text-xs font-semibold text-mmc-mute">
                      Area / Locality
                    </label>
                    <input
                      type="text"
                      value={area}
                      onChange={(e) => setArea(e.target.value)}
                      placeholder={quote?.areaName || 'e.g. Vontikoppal'}
                      className="mt-1 w-full rounded-lg border border-mmc-line bg-mmc-paper px-3 py-2.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-mmc-mute">
                      Pincode *
                    </label>
                    <input
                      required
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={pincode}
                      onChange={(e) => setPincode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="e.g. 570002"
                      className="mt-1 w-full rounded-lg border border-mmc-line bg-mmc-paper px-3 py-2.5 text-sm tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-mmc-mute">
                      Landmark (optional)
                    </label>
                    <input
                      type="text"
                      value={landmark}
                      onChange={(e) => setLandmark(e.target.value)}
                      placeholder="Near temple / circle"
                      className="mt-1 w-full rounded-lg border border-mmc-line bg-mmc-paper px-3 py-2.5 text-sm"
                    />
                  </div>
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-mmc-mute">
                Cutting / Delivery Instructions (optional)
              </label>
              <input
                type="text"
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                placeholder="e.g. Medium curry pieces, separate liver/fat..."
                className="mt-1 w-full rounded-lg border border-mmc-line bg-mmc-paper px-3 py-2.5 text-sm"
              />
            </div>
          </div>

          {/* Payment Method */}
          <div className="rounded-xl border border-mmc-line bg-white p-5 space-y-3">
            <h2 className="text-lg font-bold text-mmc-deep">Payment Method</h2>

            <label
              className={`flex items-start gap-3 rounded-xl border p-4 cursor-pointer ${
                paymentMethod === 'online'
                  ? 'border-mmc-red bg-mmc-cream/55'
                  : 'border-mmc-line bg-white'
              } ${shop.payments.online ? '' : 'opacity-65'}`}
            >
              <input
                type="radio"
                name="paymentMethod"
                checked={paymentMethod === 'online'}
                disabled={!shop.payments.online}
                onChange={() => setPaymentMethod('online')}
                className="mt-1 accent-mmc-red"
              />
              <div>
                <strong className="block text-sm font-semibold text-mmc-ink">
                  Pay Online with Razorpay (UPI, Card, Netbanking)
                </strong>
                <span className="text-xs text-mmc-mute">
                  {shop.payments.online
                    ? 'Order is confirmed immediately after Razorpay payment and sent to your WhatsApp.'
                    : 'Razorpay keys are not set yet — add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in Settings → Secrets to activate.'}
                </span>
              </div>
            </label>

            <label
              className={`flex items-start gap-3 rounded-xl border p-4 cursor-pointer ${
                paymentMethod === 'cod'
                  ? 'border-mmc-red bg-mmc-cream/55'
                  : 'border-mmc-line bg-white'
              }`}
            >
              <input
                type="radio"
                name="paymentMethod"
                checked={paymentMethod === 'cod'}
                onChange={() => setPaymentMethod('cod')}
                className="mt-1 accent-mmc-red"
              />
              <div>
                <strong className="block text-sm font-semibold text-mmc-ink">
                  Cash on Delivery / Pay at Pickup
                </strong>
                <span className="text-xs text-mmc-mute">
                  Pay cash or UPI when your order arrives. Order is confirmed instantly with WhatsApp alert.
                </span>
              </div>
            </label>

            {shop.payments.upi && (
              <label
                className={`flex items-start gap-3 rounded-xl border p-4 cursor-pointer ${
                  paymentMethod === 'upi'
                    ? 'border-mmc-red bg-mmc-cream/55'
                    : 'border-mmc-line bg-white'
                }`}
              >
                <input
                  type="radio"
                  name="paymentMethod"
                  checked={paymentMethod === 'upi'}
                  onChange={() => setPaymentMethod('upi')}
                  className="mt-1 accent-mmc-red"
                />
                <div>
                  <strong className="block text-sm font-semibold text-mmc-ink">
                    Direct UPI Transfer
                  </strong>
                  <span className="text-xs text-mmc-mute">
                    Transfer to {shop.settings.upi_id} and enter your UTR on the next screen.
                  </span>
                </div>
              </label>
            )}
          </div>
        </div>

        {/* Summary column */}
        <aside className="lg:col-span-5">
          <div className="sticky top-24 rounded-xl border border-mmc-line bg-white p-5 shadow-sm">
            <h2 className="text-lg font-bold text-mmc-deep">Order Summary</h2>
            <ul className="mt-4 divide-y divide-mmc-line text-sm">
              {quote?.items.map((item, i) => (
                <li key={i} className="flex items-start justify-between gap-3 py-2.5">
                  <div>
                    <span className="font-medium text-mmc-ink">{item.productName}</span>
                    <span className="block text-xs text-mmc-mute">
                      {formatItemQty(item)}
                    </span>
                  </div>
                  <span className="font-semibold tabular-nums">
                    {formatPaise(item.lineTotalPaise)}
                  </span>
                </li>
              ))}
            </ul>

            <dl className="mt-4 space-y-2 border-t border-mmc-line pt-4 text-sm">
              <div className="flex justify-between">
                <dt className="text-mmc-mute">Subtotal</dt>
                <dd className="tabular-nums">{quote ? formatPaise(quote.subtotalPaise) : '—'}</dd>
              </div>
              {quote && quote.discountPaise > 0 && (
                <div className="flex justify-between text-mmc-green">
                  <dt>Discount ({quote.couponCode})</dt>
                  <dd className="tabular-nums">−{formatPaise(quote.discountPaise)}</dd>
                </div>
              )}
              <div className="flex justify-between">
                <dt className="text-mmc-mute">
                  {fulfilment === 'delivery' ? 'Delivery charge' : 'Store pickup'}
                </dt>
                <dd className="tabular-nums">
                  {quote ? formatPaise(quote.deliveryChargePaise) : '—'}
                </dd>
              </div>
              <div className="flex justify-between border-t border-mmc-line pt-3 text-lg font-bold text-mmc-deep">
                <dt>Total Payable</dt>
                <dd className="tabular-nums">{quote ? formatPaise(quote.totalPaise) : '—'}</dd>
              </div>
            </dl>

            {quote?.errors && quote.errors.length > 0 && (
              <div className="mt-4 rounded-lg border border-mmc-red/30 bg-[#fcf1f1] p-3 text-xs text-mmc-deep space-y-1">
                {quote.errors.map((err, i) => (
                  <p key={i}>{err}</p>
                ))}
              </div>
            )}

            {error && (
              <div className="mt-4 rounded-lg border border-mmc-red bg-[#fcf1f1] p-3 text-sm text-mmc-deep">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || Boolean(quote?.errors?.length)}
              className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-mmc-red px-5 py-3.5 text-sm font-semibold text-white hover:bg-mmc-deep disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Processing...
                </>
              ) : paymentMethod === 'online' ? (
                <>
                  <ShieldCheck className="h-4 w-4" /> Place Order &amp; Pay via Razorpay
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-4 w-4" /> Confirm Order
                </>
              )}
            </button>
            <p className="mt-3 text-center text-xs text-mmc-mute">
              WhatsApp confirmation is sent upon order confirmation. Need help? Call{' '}
              <a href={`tel:+91${shop.settings.phone}`} className="font-medium text-mmc-red hover:underline">
                {shop.settings.phone}
              </a>
              .
            </p>
            <p className="mt-1 text-center text-[11px] text-mmc-mute">
              {shop.settings.shop_name} · FSSAI Reg. No. {shop.settings.fssai || '21226199000799'}
            </p>
          </div>
        </aside>
      </form>
    </div>
  );
}
