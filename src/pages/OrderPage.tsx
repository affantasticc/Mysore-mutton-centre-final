import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  Loader2,
  MapPin,
  MessageCircle,
  Printer,
  RefreshCw,
  RotateCcw,
  Star,
} from 'lucide-react';
import { auth } from '../lib/firebase.ts';
import {
  fetchOrderFromFirestore,
  submitReviewInFirestore,
  submitUpiReferenceInFirestore,
} from '../lib/firestore-service.ts';
import {
  buildMapsPinUrl,
  formatDateTime,
  formatDeliveryDate,
  formatItemQty,
  formatPaise,
  ORDER_STATUS_LABELS,
  ORDER_TIMELINE_STEPS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
} from '../lib/shop-data.ts';
import type { OrderItem, OrderRecord, ShopPayload } from '../types/shop.ts';

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
      on: (event: string, cb: (res: unknown) => void) => void;
    };
  }
}

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

interface OrderPageProps {
  code: string;
  orderToken?: string;
  autoPay?: boolean;
  shop: ShopPayload;
  onNavigate: (path: string) => void;
  onReorder: (items: OrderItem[]) => void;
}

export function OrderPage({
  code,
  orderToken,
  autoPay = false,
  shop,
  onNavigate,
  onReorder,
}: OrderPageProps) {
  const [order, setOrder] = useState<OrderRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [paying, setPaying] = useState(false);
  const [payMessage, setPayMessage] = useState('');
  const [resendingWa, setResendingWa] = useState(false);
  const [upiRef, setUpiRef] = useState('');
  const [rating, setRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewSubmitted, setReviewSubmitted] = useState(false);
  const [didAutoPay, setDidAutoPay] = useState(false);

  const buildHeaders = useCallback(async () => {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (orderToken) headers['X-Order-Token'] = orderToken;
    await auth.authStateReady();
    if (auth.currentUser) {
      headers['Authorization'] = `Bearer ${await auth.currentUser.getIdToken()}`;
    }
    return headers;
  }, [orderToken]);

  const fetchOrder = useCallback(async () => {
    try {
      await auth.authStateReady();
      if (auth.currentUser) {
        const fsOrder = await fetchOrderFromFirestore(code, shop.settings);
        if (fsOrder) {
          setOrder(fsOrder);
          setError('');
          return;
        }
      }
      const headers = await buildHeaders();
      const res = await fetch(`/api/orders/${encodeURIComponent(code)}`, { headers });
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        setError('Please sign in with Google to view this order.');
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || 'Could not load order.');
        return;
      }
      setOrder(data.order);
      setError('');
    } catch {
      setError('Could not load order details. Please sign in with the Google account that placed this order.');
    } finally {
      setLoading(false);
    }
  }, [code, shop.settings, buildHeaders]);

  useEffect(() => {
    fetchOrder();
  }, [fetchOrder]);

  const handlePayWithRazorpay = useCallback(async () => {
    if (!order) return;
    setPaying(true);
    setPayMessage('');
    try {
      const sdkOk = await loadRazorpayScript();
      if (!sdkOk || !window.Razorpay) {
        setPayMessage('Could not load Razorpay checkout. Please check your internet connection.');
        setPaying(false);
        return;
      }
      const headers = await buildHeaders();
      const initRes = await fetch(`/api/orders/${encodeURIComponent(order.code)}/pay`, {
        method: 'POST',
        headers,
      });
      const initData = await initRes.json();
      if (!initRes.ok) {
        setPayMessage(initData?.error || 'Could not initialize Razorpay payment.');
        setPaying(false);
        return;
      }

      const rzp = new window.Razorpay({
        key: initData.key,
        amount: initData.amount,
        currency: initData.currency,
        name: initData.name,
        description: initData.description,
        order_id: initData.razorpayOrderId,
        prefill: initData.prefill,
        theme: { color: '#8c1c22' },
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          setPayMessage('Verifying payment & sending WhatsApp confirmation...');
          const verifyRes = await fetch(`/api/orders/${encodeURIComponent(order.code)}/verify`, {
            method: 'POST',
            headers: await buildHeaders(),
            body: JSON.stringify(response),
          });
          const verifyData = await verifyRes.json();
          if (verifyRes.ok && verifyData.order) {
            setOrder(verifyData.order);
            setPayMessage('Payment verified! Order confirmed and WhatsApp notification triggered.');
          } else {
            setPayMessage(verifyData?.error || 'Payment verification failed. Contact shop with your payment ID.');
          }
          setPaying(false);
        },
        modal: {
          ondismiss: () => {
            setPaying(false);
          },
        },
      });
      rzp.on('payment.failed', () => {
        setPayMessage('Payment was cancelled or failed. You can retry below.');
        setPaying(false);
      });
      rzp.open();
    } catch {
      setPayMessage('Could not start payment. Please try again.');
      setPaying(false);
    }
  }, [order, buildHeaders]);

  useEffect(() => {
    if (
      autoPay &&
      !didAutoPay &&
      order &&
      order.paymentMethod === 'online' &&
      order.paymentStatus === 'pending' &&
      shop.payments.online
    ) {
      setDidAutoPay(true);
      handlePayWithRazorpay();
    }
  }, [autoPay, didAutoPay, order, shop.payments.online, handlePayWithRazorpay]);

  const handleResendWhatsApp = async () => {
    if (!order) return;
    setResendingWa(true);
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(order.code)}/resend-whatsapp`, {
        method: 'POST',
        headers: await buildHeaders(),
      });
      const data = await res.json();
      if (res.ok && data.order) {
        setOrder(data.order);
      }
    } finally {
      setResendingWa(false);
    }
  };

  const handleUpiSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!order || !upiRef.trim()) return;
    try {
      await submitUpiReferenceInFirestore(order.code, upiRef.trim());
      setUpiRef('');
      await fetchOrder();
    } catch {
      setPayMessage('Could not save UPI reference. Please sign in with the account that placed this order.');
    }
  };

  const handleReviewSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!order || !reviewComment.trim()) return;
    try {
      await submitReviewInFirestore(
        order.code,
        order.customerName,
        rating,
        reviewComment.trim(),
      );
      setReviewSubmitted(true);
      setReviewComment('');
    } catch {
      setPayMessage('Could not submit review right now. Please sign in and try again.');
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-[780px] px-4 py-16 text-center text-mmc-mute">
        <Loader2 className="mx-auto h-7 w-7 animate-spin text-mmc-red" />
        <p className="mt-3 text-sm">Loading order {code}...</p>
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="mx-auto max-w-[600px] px-4 py-16 text-center">
        <AlertCircle className="mx-auto h-10 w-10 text-mmc-red" />
        <h1 className="mt-4 text-2xl font-bold text-mmc-deep">Order unavailable</h1>
        <p className="mt-2 text-sm text-mmc-mute">{error}</p>
        <button
          type="button"
          onClick={() => onNavigate('/track')}
          className="mt-5 rounded-lg bg-mmc-red px-5 py-2.5 text-sm font-semibold text-white cursor-pointer"
        >
          Track an Order
        </button>
      </div>
    );
  }

  const currentStepIdx = ORDER_TIMELINE_STEPS.indexOf(
    order.status as (typeof ORDER_TIMELINE_STEPS)[number],
  );
  const waSent = order.whatsappCustomerStatus === 'sent';

  return (
    <div className="mx-auto max-w-[920px] px-4 py-10 sm:px-6 space-y-6">
      {/* Print-only receipt header with full authentic MMC details & FSSAI */}
      <div className="hidden print:block border-b-2 border-mmc-deep pb-4 mb-4">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="font-display text-2xl font-bold text-mmc-deep">
              {shop.settings.shop_name}
            </h1>
            <p className="text-xs text-stone-600">{shop.settings.tagline} · Serving Since 2001</p>
            <p className="mt-1 max-w-md text-xs text-stone-700">{shop.settings.address}</p>
          </div>
          <div className="text-right text-xs text-stone-700">
            <p className="font-semibold">FSSAI Reg. No. {shop.settings.fssai || '21226199000799'}</p>
            <p>Phone: +91 {shop.settings.phone}</p>
            <p>WhatsApp: +91 {shop.settings.whatsapp}</p>
            <p>{shop.settings.email}</p>
          </div>
        </div>
      </div>

      {/* Header banner */}
      <div className="rounded-2xl border border-mmc-line bg-mmc-cream p-6 print:border-stone-300 print:bg-white">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-mmc-red">
              Order Code: <span className="tabular-nums">{order.code}</span>
            </p>
            <h1 className="mt-1 text-3xl font-bold text-mmc-deep">
              {order.fulfilment === 'pickup' && order.status === 'delivered'
                ? 'Collected'
                : ORDER_STATUS_LABELS[order.status] || order.status}
            </h1>
            <p className="mt-1 text-sm text-mmc-mute">
              Placed {formatDateTime(order.createdAt)} • For{' '}
              <strong>{formatDeliveryDate(order.deliveryDate)}</strong> (
              {order.fulfilment === 'pickup' ? 'Store Pickup' : 'Home Delivery'})
            </p>
            {order.expectedEta && (
              <p className="mt-0.5 text-xs font-medium text-mmc-deep">
                Expected: {order.expectedEta}
              </p>
            )}
          </div>
          <div className="text-right">
            <span className="block text-xs text-mmc-mute">Total Amount</span>
            <strong className="text-2xl font-bold text-mmc-deep tabular-nums">
              {formatPaise(order.totalPaise)}
            </strong>
            <span className="mt-0.5 block text-xs font-semibold text-mmc-red">
              {PAYMENT_STATUS_LABELS[order.paymentStatus] || order.paymentStatus}
            </span>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2 print:hidden">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-mmc-line bg-white px-3.5 py-2 text-xs font-semibold text-mmc-ink hover:border-mmc-red cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5" /> Print Receipt
          </button>
          <button
            type="button"
            onClick={() => onReorder(order.items)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-mmc-red/30 bg-white px-3.5 py-2 text-xs font-semibold text-mmc-red hover:bg-mmc-red hover:text-white transition-colors cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Order Again
          </button>
        </div>

        {/* Razorpay Action if unpaid online order */}
        {order.paymentMethod === 'online' && order.paymentStatus !== 'paid' && (
          <div className="mt-5 rounded-xl border border-mmc-red/30 bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-mmc-deep">
                  Complete Razorpay payment to confirm your order
                </p>
                <p className="text-xs text-mmc-mute">
                  Once paid, your order is instantly confirmed and WhatsApp notifications are triggered.
                </p>
              </div>
              <button
                type="button"
                disabled={paying}
                onClick={handlePayWithRazorpay}
                className="inline-flex items-center gap-2 rounded-lg bg-mmc-red px-5 py-2.5 text-sm font-semibold text-white hover:bg-mmc-deep disabled:opacity-60 cursor-pointer"
              >
                {paying ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <CreditCard className="h-4 w-4" />
                )}
                Pay {formatPaise(order.totalPaise)} via Razorpay
              </button>
            </div>
            {payMessage && (
              <p className="mt-2.5 text-xs font-medium text-mmc-deep">{payMessage}</p>
            )}
          </div>
        )}

        {order.paymentStatus === 'paid' && order.razorpayPaymentId && (
          <div className="mt-4 flex items-center gap-2 rounded-lg border border-mmc-green/30 bg-[#eef7f1] px-4 py-2.5 text-sm text-[#14582f]">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>
              Paid securely via Razorpay • Payment ID:{' '}
              <strong className="tabular-nums">{order.razorpayPaymentId}</strong>
            </span>
          </div>
        )}
      </div>

      {/* WhatsApp Confirmation Status Card */}
      <div className="rounded-2xl border border-mmc-green/35 bg-[#f2fbf5] p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <MessageCircle className="mt-0.5 h-6 w-6 shrink-0 text-mmc-green" />
            <div>
              <h2 className="text-lg font-bold text-[#14582f]">
                WhatsApp Order Confirmation
              </h2>
              <p className="mt-1 text-sm text-[#245938]">
                {waSent
                  ? `Confirmation message sent automatically to your WhatsApp (+91 ${order.customerPhone}).`
                  : order.whatsappCustomerStatus === 'not_configured'
                    ? 'Automatic WhatsApp Cloud API delivery is waiting for Meta API credentials in Settings → Secrets. Use the instant button below to send your confirmed order straight to the shop on WhatsApp.'
                    : order.whatsappCustomerStatus === 'failed'
                      ? `Automatic send failed (${order.whatsappCustomerDetail}). You can retry or send manually on WhatsApp below.`
                      : 'WhatsApp confirmation will send automatically as soon as your order is confirmed.'}
              </p>
              {order.whatsappShopStatus === 'sent' && (
                <p className="mt-1 text-xs font-medium text-[#1d7a43]">
                  Shop owner alert also delivered via WhatsApp.
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <a
              href={order.whatsappShopUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg bg-mmc-green px-4 py-2.5 text-xs font-semibold text-white hover:opacity-90"
            >
              <MessageCircle className="h-4 w-4" /> Send Order on WhatsApp
            </a>
            {shop.whatsappConfigured && (
              <button
                type="button"
                disabled={resendingWa}
                onClick={handleResendWhatsApp}
                className="inline-flex items-center gap-1.5 rounded-lg border border-mmc-green/40 bg-white px-3.5 py-2.5 text-xs font-semibold text-[#14582f] hover:bg-[#e4f5ea] cursor-pointer"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${resendingWa ? 'animate-spin' : ''}`} />
                Resend Auto-Msg
              </button>
            )}
          </div>
        </div>
      </div>

      {/* UPI reference form + direct UPI deep link */}
      {order.paymentMethod === 'upi' && !order.upiReference && order.paymentStatus !== 'paid' && (
        <form
          onSubmit={handleUpiSubmit}
          className="rounded-xl border border-mmc-line bg-white p-5 space-y-3 print:hidden"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-mmc-deep">Submit UPI Transaction Reference (UTR)</h2>
            {order.upiLink && (
              <a
                href={order.upiLink}
                className="inline-flex items-center gap-1.5 rounded-lg bg-mmc-deep px-3.5 py-2 text-xs font-semibold text-white hover:opacity-90"
              >
                Open UPI App <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>
          <p className="text-xs text-mmc-mute">
            Pay {formatPaise(order.totalPaise)} to UPI ID <strong>{shop.settings.upi_id}</strong> and enter the 12-digit reference number below.
          </p>
          <div className="flex gap-2">
            <input
              required
              type="text"
              value={upiRef}
              onChange={(e) => setUpiRef(e.target.value)}
              placeholder="Enter UTR / UPI Reference"
              className="flex-1 rounded-lg border border-mmc-line bg-mmc-paper px-3 py-2 text-sm tabular-nums"
            />
            <button
              type="submit"
              className="rounded-lg bg-mmc-red px-4 py-2 text-sm font-semibold text-white cursor-pointer"
            >
              Submit UTR
            </button>
          </div>
        </form>
      )}

      {/* Timeline + Receipt */}
      <div className="grid gap-6 md:grid-cols-12">
        <section className="rounded-xl border border-mmc-line bg-white p-5 md:col-span-5">
          <h2 className="text-lg font-bold text-mmc-deep">Order Progress</h2>
          {currentStepIdx >= 0 ? (
            <ol className="mt-4 space-y-3">
              {ORDER_TIMELINE_STEPS.map((step, i) => {
                const done = i <= currentStepIdx;
                return (
                  <li key={step} className="flex items-center gap-3 text-sm">
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                        done
                          ? 'bg-mmc-green text-white'
                          : 'border border-mmc-line bg-mmc-paper text-mmc-mute'
                      }`}
                    >
                      {done ? '✓' : i + 1}
                    </span>
                    <span className={done ? 'font-semibold text-mmc-ink' : 'text-mmc-mute'}>
                      {step === 'delivered' && order.fulfilment === 'pickup'
                        ? 'Collected'
                        : ORDER_STATUS_LABELS[step]}
                    </span>
                  </li>
                );
              })}
            </ol>
          ) : (
            <p className="mt-3 text-sm font-semibold text-mmc-red">
              {ORDER_STATUS_LABELS[order.status] || order.status}
            </p>
          )}

          {order.history.length > 0 && (
            <div className="mt-5 border-t border-mmc-line pt-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-mmc-mute">
                Activity Log
              </h3>
              <ul className="mt-2 space-y-2 text-xs text-mmc-mute">
                {order.history.map((entry) => (
                  <li key={entry.id}>
                    <strong className="text-mmc-ink">
                      {ORDER_STATUS_LABELS[entry.status] || entry.status}
                    </strong>{' '}
                    — {entry.note} ({formatDateTime(entry.createdAt)})
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        <section className="rounded-xl border border-mmc-line bg-white p-5 md:col-span-7">
          <h2 className="text-lg font-bold text-mmc-deep">Receipt &amp; Delivery Info</h2>
          <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs text-mmc-mute">Customer</dt>
              <dd className="font-medium">{order.customerName}</dd>
            </div>
            <div>
              <dt className="text-xs text-mmc-mute">Phone</dt>
              <dd className="font-medium tabular-nums">
                +91 {order.customerPhone}
                {order.customerWhatsapp && order.customerWhatsapp !== order.customerPhone
                  ? ` (WA: +91 ${order.customerWhatsapp})`
                  : ''}
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-xs text-mmc-mute">
                {order.fulfilment === 'pickup' ? 'Pickup Address' : 'Delivery Address'}
              </dt>
              <dd className="font-medium">
                {order.address}
                {order.area ? `, ${order.area}` : ''}
                {order.landmark ? `, Near ${order.landmark}` : ''}
                {order.pincode ? ` — ${order.pincode}` : ''}
              </dd>
              {order.fulfilment === 'delivery' &&
                order.latitude !== null &&
                order.longitude !== null && (
                  <a
                    href={buildMapsPinUrl(order.latitude, order.longitude)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-mmc-red hover:underline print:hidden"
                  >
                    <MapPin className="h-3.5 w-3.5" /> Open delivery pin in Google Maps{' '}
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
            </div>
            <div>
              <dt className="text-xs text-mmc-mute">Payment Method</dt>
              <dd className="font-medium">{PAYMENT_METHOD_LABELS[order.paymentMethod]}</dd>
            </div>
            {order.instructions && (
              <div>
                <dt className="text-xs text-mmc-mute">Instructions</dt>
                <dd className="font-medium">{order.instructions}</dd>
              </div>
            )}
          </dl>

          <ul className="mt-5 divide-y divide-mmc-line border-t border-mmc-line text-sm">
            {order.items.map((item) => (
              <li key={item.id} className="flex justify-between py-2.5">
                <span>
                  <strong className="font-medium">{item.productName}</strong>{' '}
                  <span className="text-mmc-mute">({formatItemQty(item)})</span>
                </span>
                <span className="font-semibold tabular-nums">
                  {formatPaise(item.lineTotalPaise)}
                </span>
              </li>
            ))}
          </ul>

          <dl className="mt-3 space-y-1.5 border-t border-mmc-line pt-3 text-sm">
            <div className="flex justify-between">
              <dt className="text-mmc-mute">Subtotal</dt>
              <dd className="tabular-nums">{formatPaise(order.subtotalPaise)}</dd>
            </div>
            {order.discountPaise > 0 && (
              <div className="flex justify-between text-mmc-green">
                <dt>Discount</dt>
                <dd className="tabular-nums">−{formatPaise(order.discountPaise)}</dd>
              </div>
            )}
            <div className="flex justify-between">
              <dt className="text-mmc-mute">Delivery</dt>
              <dd className="tabular-nums">{formatPaise(order.deliveryChargePaise)}</dd>
            </div>
            <div className="flex justify-between border-t border-mmc-line pt-2 text-base font-bold text-mmc-deep">
              <dt>Total</dt>
              <dd className="tabular-nums">{formatPaise(order.totalPaise)}</dd>
            </div>
          </dl>
        </section>
      </div>

      {/* Review form after delivery */}
      {order.status === 'delivered' && (
        <section className="rounded-xl border border-mmc-line bg-white p-5 print:hidden">
          <h2 className="text-lg font-bold text-mmc-deep">Rate Your Order</h2>
          {reviewSubmitted || order.hasReview ? (
            <p className="mt-2 text-sm font-medium text-mmc-green">
              Thank you! Your review has been received for this order.
            </p>
          ) : (
            <form onSubmit={handleReviewSubmit} className="mt-3 space-y-3">
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    aria-label={`Rate ${star} stars`}
                    onClick={() => setRating(star)}
                    className="p-1 text-[#c78016] cursor-pointer"
                  >
                    <Star className={`h-6 w-6 ${star <= rating ? 'fill-current' : 'opacity-30'}`} />
                  </button>
                ))}
              </div>
              <textarea
                required
                rows={2}
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder="How was the freshness and cut quality?"
                className="w-full rounded-lg border border-mmc-line bg-mmc-paper px-3 py-2 text-sm"
              />
              <button
                type="submit"
                className="rounded-lg bg-mmc-red px-4 py-2 text-sm font-semibold text-white cursor-pointer"
              >
                Submit Review
              </button>
            </form>
          )}
        </section>
      )}
    </div>
  );
}
