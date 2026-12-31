import { useEffect, useState } from 'react';
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { lookupCouponFromFirestore } from '../lib/firestore-service.ts';
import {
  computeLocalQuote,
  formatGrams,
  formatItemQty,
  formatPaise,
  WEIGHT_OPTIONS,
} from '../lib/shop-data.ts';
import type { CartItem, QuoteResponse, ShopPayload } from '../types/shop.ts';

interface CartPageProps {
  shop: ShopPayload;
  cart: CartItem[];
  couponCode: string;
  onSetCoupon: (code: string) => void;
  onUpdateQty: (index: number, qty: number) => void;
  onUpdateGrams: (index: number, grams: number) => void;
  onRemoveItem: (index: number) => void;
  onNavigate: (path: string) => void;
}

export function CartPage({
  shop,
  cart,
  couponCode,
  onSetCoupon,
  onUpdateQty,
  onUpdateGrams,
  onRemoveItem,
  onNavigate,
}: CartPageProps) {
  const [couponInput, setCouponInput] = useState(couponCode);
  const [quote, setQuote] = useState<QuoteResponse | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (cart.length === 0) {
      setQuote(null);
      return;
    }
    let active = true;
    const localQuote = computeLocalQuote(shop, {
      items: cart,
      fulfilment: 'delivery',
      couponCode,
    });
    setQuote(localQuote);
    const normalizedCode = couponCode.trim().toUpperCase();
    if (!normalizedCode) {
      setLoading(false);
      return;
    }
    setLoading(true);
    void lookupCouponFromFirestore(normalizedCode)
      .then((dbCoupon) => {
        if (!active) return;
        if (!dbCoupon) return;
        if (!dbCoupon.active) {
          setQuote({
            ...localQuote,
            couponCode: '',
            couponMessage: 'This coupon is currently inactive.',
            discountPaise: 0,
            totalPaise: localQuote.subtotalPaise + localQuote.deliveryChargePaise,
          });
          return;
        }
        if (localQuote.subtotalPaise < dbCoupon.minOrderPaise) {
          setQuote({
            ...localQuote,
            couponCode: '',
            couponMessage: `Minimum order ${formatPaise(dbCoupon.minOrderPaise)} required for ${dbCoupon.code}.`,
            discountPaise: 0,
            totalPaise: localQuote.subtotalPaise + localQuote.deliveryChargePaise,
          });
          return;
        }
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
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [shop, cart, couponCode]);

  if (cart.length === 0) {
    return (
      <div className="mx-auto max-w-[720px] px-4 py-16 text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-mmc-cream text-mmc-red">
          <ShoppingBag className="h-8 w-8" />
        </div>
        <h1 className="mt-5 text-3xl font-bold text-mmc-deep">Your bag is empty</h1>
        <p className="mt-2 text-sm text-mmc-mute">
          Browse our fresh mutton cuts and add your preferred weights to begin.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('/shop')}
          className="mt-6 inline-flex items-center gap-2 rounded-lg bg-mmc-red px-6 py-3 text-sm font-semibold text-white hover:bg-mmc-deep cursor-pointer"
        >
          Browse Fresh Mutton <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    );
  }

  const productMap = new Map(shop.products.map((p) => [p.id, p]));
  const totalGrams = quote?.totalGrams ?? 0;
  const minGrams = shop.settings.min_weight_grams;
  const belowMinDelivery = totalGrams > 0 && totalGrams < minGrams;

  return (
    <div className="mx-auto max-w-[1180px] px-4 py-10 sm:px-6">
      <h1 className="text-3xl font-bold text-mmc-deep">Your Bag</h1>

      <div className="mt-8 grid gap-8 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-8">
          {cart.map((item, idx) => {
            const product = productMap.get(item.productId);
            if (!product) return null;
            const quoteItem = quote?.items[idx];
            const isKg = product.unit === 'kg';
            const currentGrams = item.grams ?? 500;
            const hasCustomWeight = isKg && !WEIGHT_OPTIONS.some((o) => o.grams === currentGrams);

            return (
              <div
                key={`${item.productId}-${item.grams ?? 'pc'}-${idx}`}
                className="flex flex-col gap-4 rounded-xl border border-mmc-line bg-white p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <h3 className="text-base font-semibold text-mmc-ink">
                    {product.name}
                  </h3>
                  <p className="mt-0.5 text-sm text-mmc-mute">
                    {formatItemQty({ ...item, unit: product.unit })} •{' '}
                    {formatPaise(product.priceNow)} / {isKg ? 'kg' : 'pc'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end">
                  {isKg && (
                    <select
                      aria-label={`Weight for ${product.name}`}
                      value={currentGrams}
                      onChange={(e) => onUpdateGrams(idx, Number(e.target.value))}
                      className="rounded-md border border-mmc-line bg-mmc-paper px-2.5 py-1.5 text-xs font-medium text-mmc-ink"
                    >
                      {hasCustomWeight && (
                        <option value={currentGrams}>{formatGrams(currentGrams)}</option>
                      )}
                      {WEIGHT_OPTIONS.map((opt) => (
                        <option key={opt.grams} value={opt.grams}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  )}

                  <div className="inline-flex items-center rounded-md border border-mmc-line bg-mmc-paper">
                    <button
                      type="button"
                      aria-label="Decrease quantity"
                      onClick={() =>
                        item.qty > 1
                          ? onUpdateQty(idx, item.qty - 1)
                          : onRemoveItem(idx)
                      }
                      className="flex h-8 w-8 items-center justify-center hover:bg-mmc-cream cursor-pointer"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="min-w-[2rem] text-center text-sm font-semibold tabular-nums">
                      {item.qty}
                    </span>
                    <button
                      type="button"
                      aria-label="Increase quantity"
                      onClick={() => onUpdateQty(idx, Math.min(50, item.qty + 1))}
                      className="flex h-8 w-8 items-center justify-center hover:bg-mmc-cream cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <strong className="min-w-[76px] text-right text-base font-bold tabular-nums">
                    {quoteItem ? formatPaise(quoteItem.lineTotalPaise) : '—'}
                  </strong>

                  <button
                    type="button"
                    aria-label={`Remove ${product.name}`}
                    onClick={() => onRemoveItem(idx)}
                    className="rounded-md p-2 text-mmc-mute hover:bg-mmc-cream hover:text-mmc-red cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}

          {belowMinDelivery && (
            <div className="rounded-xl border border-[#e3c796] bg-[#fdf6e7] p-4 text-sm text-[#704a0b]">
              Your cart has <strong>{formatGrams(totalGrams)}</strong> of mutton. Home delivery requires at least{' '}
              <strong>{formatGrams(minGrams)}</strong> — add <strong>{formatGrams(minGrams - totalGrams)}</strong> more or choose <strong>Store Pickup</strong> at checkout.
            </div>
          )}

          {quote && shop.settings.free_above_paise > 0 && quote.subtotalPaise < shop.settings.free_above_paise && (
            <div className="rounded-xl border border-mmc-line bg-mmc-cream/60 p-3.5 text-sm text-mmc-deep">
              Add <strong>{formatPaise(shop.settings.free_above_paise - quote.subtotalPaise)}</strong> more to unlock free home delivery within {shop.settings.delivery_radius_km} km.
            </div>
          )}
        </div>

        <aside className="lg:col-span-4">
          <div className="sticky top-24 rounded-xl border border-mmc-line bg-white p-5 shadow-sm">
            <h2 className="text-lg font-bold text-mmc-deep">Order Summary</h2>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                onSetCoupon(couponInput.trim().toUpperCase());
              }}
              className="mt-4 flex gap-2"
            >
              <input
                type="text"
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value)}
                placeholder="Coupon (e.g. MMC50)"
                className="flex-1 rounded-lg border border-mmc-line bg-mmc-paper px-3 py-2 text-sm uppercase"
              />
              <button
                type="submit"
                className="rounded-lg border border-mmc-red px-3.5 py-2 text-xs font-semibold text-mmc-red hover:bg-mmc-cream cursor-pointer"
              >
                Apply
              </button>
            </form>
            {quote?.couponMessage && (
              <p
                className={`mt-1.5 text-xs ${
                  quote.couponCode ? 'text-mmc-green' : 'text-mmc-red'
                }`}
              >
                {quote.couponMessage}
              </p>
            )}

            <dl className="mt-5 space-y-2.5 border-t border-mmc-line pt-4 text-sm">
              <div className="flex justify-between">
                <dt className="text-mmc-mute">Subtotal</dt>
                <dd className="font-medium tabular-nums">
                  {quote ? formatPaise(quote.subtotalPaise) : loading ? '...' : '—'}
                </dd>
              </div>
              {quote && quote.discountPaise > 0 && (
                <div className="flex justify-between text-mmc-green">
                  <dt>Discount ({quote.couponCode})</dt>
                  <dd className="font-medium tabular-nums">
                    −{formatPaise(quote.discountPaise)}
                  </dd>
                </div>
              )}
              <div className="flex justify-between">
                <dt className="text-mmc-mute">Estimated delivery</dt>
                <dd className="font-medium tabular-nums">
                  {quote ? formatPaise(quote.deliveryChargePaise) : '—'}
                </dd>
              </div>
              <div className="flex justify-between border-t border-mmc-line pt-3 text-base font-bold text-mmc-deep">
                <dt>Total</dt>
                <dd className="tabular-nums">
                  {quote ? formatPaise(quote.totalPaise) : '—'}
                </dd>
              </div>
            </dl>

            <button
              type="button"
              onClick={() => onNavigate('/checkout')}
              className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-mmc-red px-5 py-3 text-sm font-semibold text-white hover:bg-mmc-deep transition-colors cursor-pointer"
            >
              Proceed to Checkout <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/shop')}
              className="mt-2.5 w-full rounded-lg border border-mmc-line py-2.5 text-sm font-medium text-mmc-ink hover:bg-mmc-cream cursor-pointer"
            >
              Continue shopping
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
