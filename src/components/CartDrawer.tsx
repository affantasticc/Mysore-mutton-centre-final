import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import {
  formatGrams,
  formatPaise,
  linePricePaise,
  WEIGHT_OPTIONS,
} from '../lib/shop-data.ts';
import type { CartItem, ShopProduct, ShopSettings } from '../types/shop.ts';

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
  cart: CartItem[];
  products: ShopProduct[];
  settings: ShopSettings;
  onUpdateQty: (idx: number, delta: number) => void;
  onUpdateGrams: (idx: number, grams: number) => void;
  onRemove: (idx: number) => void;
  onNavigate: (path: string) => void;
}

export function CartDrawer({
  open,
  onClose,
  cart,
  products,
  settings,
  onUpdateQty,
  onUpdateGrams,
  onRemove,
  onNavigate,
}: CartDrawerProps) {
  if (!open) return null;

  const productMap = new Map(products.map((p) => [p.id, p]));
  let subtotalPaise = 0;
  let totalGrams = 0;

  const rows = cart
    .map((item, idx) => {
      const product = productMap.get(item.productId);
      if (!product) return null;
      const lineTotal = linePricePaise(product.unit, product.priceNow, item.grams, item.qty);
      subtotalPaise += lineTotal;
      if (product.unit === 'kg' && item.grams) {
        totalGrams += item.grams * item.qty;
      }
      return { item, idx, product, lineTotal };
    })
    .filter(Boolean) as Array<{
    item: CartItem;
    idx: number;
    product: ShopProduct;
    lineTotal: number;
  }>;

  const minWeight = settings.min_weight_grams || 1000;
  const needsMoreGrams = totalGrams > 0 && totalGrams < minWeight ? minWeight - totalGrams : 0;

  const go = (path: string) => {
    onClose();
    onNavigate(path);
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end print:hidden" role="dialog" aria-modal="true" aria-label="Your shopping bag">
      <div
        className="absolute inset-0 bg-[#1B1011]/55 backdrop-blur-[2px] transition-opacity"
        onClick={onClose}
      />
      <aside className="relative z-10 flex h-full w-full max-w-md flex-col bg-[#FBF7F2] shadow-2xl">
        <div className="flex items-center justify-between border-b border-stone-200 bg-white px-5 py-4">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="h-5 w-5 text-[#8B1A1F]" />
            <h2 className="font-serif text-xl text-[#2B1D1B]">Your Bag</h2>
            <span className="text-xs font-medium text-stone-500">
              ({rows.length} {rows.length === 1 ? 'cut' : 'cuts'})
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-stone-500 transition hover:bg-stone-100 hover:text-[#2B1D1B]"
            aria-label="Close bag"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {rows.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center py-12 text-center">
              <ShoppingBag className="mb-3 h-10 w-10 text-stone-300" />
              <p className="font-serif text-lg text-[#2B1D1B]">Your bag is empty</p>
              <p className="mt-1 max-w-[240px] text-sm text-stone-500">
                Choose your favourite fresh mutton cuts and weight to begin.
              </p>
              <button
                type="button"
                onClick={() => go('/shop')}
                className="mt-5 rounded-md bg-[#8B1A1F] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#5C1014]"
              >
                Browse Mutton Cuts
              </button>
            </div>
          ) : (
            <ul className="space-y-3">
              {rows.map(({ item, idx, product, lineTotal }) => {
                const isKg = product.unit === 'kg';
                const currentGrams = item.grams ?? 500;
                const hasCustomOption =
                  isKg && !WEIGHT_OPTIONS.some((o) => o.grams === currentGrams);

                return (
                  <li
                    key={`${item.productId}-${item.grams ?? 'pc'}-${idx}`}
                    className="rounded-xl border border-stone-200 bg-white p-3.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-medium text-[#2B1D1B]">{product.name}</p>
                        <p className="text-xs text-stone-500">
                          {formatPaise(product.priceNow)} / {isKg ? 'kg' : 'set'}
                        </p>
                      </div>
                      <p className="font-semibold tabular-nums text-[#2B1D1B]">
                        {formatPaise(lineTotal)}
                      </p>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        {isKg && (
                          <select
                            aria-label={`Weight for ${product.name}`}
                            value={currentGrams}
                            onChange={(e) => onUpdateGrams(idx, Number(e.target.value))}
                            className="rounded-md border border-stone-300 bg-[#FBF7F2] px-2 py-1 text-xs font-medium text-[#2B1D1B] focus:border-[#8B1A1F] focus:outline-none"
                          >
                            {hasCustomOption && (
                              <option value={currentGrams}>{formatGrams(currentGrams)}</option>
                            )}
                            {WEIGHT_OPTIONS.map((opt) => (
                              <option key={opt.grams} value={opt.grams}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        )}

                        <div className="inline-flex items-center rounded-md border border-stone-300 bg-white">
                          <button
                            type="button"
                            onClick={() => onUpdateQty(idx, -1)}
                            className="px-2 py-1 text-stone-600 hover:bg-stone-100"
                            aria-label="Decrease quantity"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="min-w-[26px] text-center text-xs font-semibold tabular-nums text-[#2B1D1B]">
                            {item.qty}
                          </span>
                          <button
                            type="button"
                            onClick={() => onUpdateQty(idx, 1)}
                            className="px-2 py-1 text-stone-600 hover:bg-stone-100"
                            aria-label="Increase quantity"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => onRemove(idx)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-stone-500 transition hover:text-[#B1242B]"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Remove
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {rows.length > 0 && (
          <div className="border-t border-stone-200 bg-white p-5">
            {totalGrams > 0 && (
              <div className="mb-3 rounded-lg bg-[#F8F3EC] px-3 py-2 text-xs text-[#5C1014]">
                {needsMoreGrams > 0 ? (
                  <span>
                    Add <strong>{formatGrams(needsMoreGrams)}</strong> more for home delivery (min{' '}
                    {formatGrams(minWeight)}), or pick up from the shop.
                  </span>
                ) : (
                  <span>
                    Total weight: <strong>{formatGrams(totalGrams)}</strong> — eligible for home
                    delivery within {settings.delivery_radius_km} km.
                  </span>
                )}
              </div>
            )}

            <div className="mb-4 flex items-baseline justify-between">
              <span className="text-sm font-medium text-stone-600">Estimated subtotal</span>
              <span className="font-serif text-2xl tabular-nums text-[#2B1D1B]">
                {formatPaise(subtotalPaise)}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => go('/cart')}
                className="rounded-md border border-stone-300 px-4 py-2.5 text-sm font-semibold text-[#2B1D1B] transition hover:bg-stone-50"
              >
                View Cart
              </button>
              <button
                type="button"
                onClick={() => go('/checkout')}
                className="rounded-md bg-[#8B1A1F] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#5C1014]"
              >
                Checkout
              </button>
            </div>
            <p className="mt-2.5 text-center text-[11px] text-stone-500">
              Delivery charges &amp; coupons are applied at checkout.
            </p>
          </div>
        )}
      </aside>
    </div>
  );
}
