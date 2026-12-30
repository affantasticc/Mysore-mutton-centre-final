import { useState } from 'react';
import { Check, Minus, Plus, ShoppingBag } from 'lucide-react';
import { formatGrams, formatPaise } from '../lib/shop-data.ts';
import type { ShopProduct } from '../types/shop.ts';
import { CutPlaceholder } from './GoatChart.tsx';

interface ProductCardProps {
  product: ShopProduct;
  categoryName?: string;
  onAdd: (item: { productId: number; grams: number | null; qty: number }) => void;
  onBuyNow: (item: { productId: number; grams: number | null; qty: number }) => void;
}

const PRESET_WEIGHTS = [250, 500, 1000] as const;

export function ProductCard({
  product,
  categoryName,
  onAdd,
  onBuyNow,
}: ProductCardProps) {
  const isKg = product.unit === 'kg';
  const [selectedGrams, setSelectedGrams] = useState<number>(500);
  const [customInput, setCustomInput] = useState<string | null>(null);
  const [qty, setQty] = useState<number>(1);
  const [added, setAdded] = useState(false);

  const activeGrams = customInput !== null ? Number(customInput) : selectedGrams;
  const validWeight =
    !isKg || (activeGrams >= 100 && activeGrams <= 20000 && activeGrams % 50 === 0);

  const unitTotalPaise = isKg
    ? Math.floor((product.priceNow * (validWeight ? activeGrams : 500) + 500) / 1000)
    : product.priceNow;
  const displayTotalPaise = unitTotalPaise * qty;

  const handleAdd = () => {
    if (!product.inStock || !validWeight) return;
    onAdd({ productId: product.id, grams: isKg ? activeGrams : null, qty });
    setAdded(true);
    setTimeout(() => setAdded(false), 1400);
  };

  const handleBuy = () => {
    if (!product.inStock || !validWeight) return;
    onBuyNow({ productId: product.id, grams: isKg ? activeGrams : null, qty });
  };

  const unitLabel = isKg
    ? 'kg'
    : /set|4 legs/i.test(product.name)
      ? 'set'
      : 'piece';

  return (
    <article
      className={`group flex h-full flex-col overflow-hidden rounded-xl border border-mmc-line bg-white transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${
        product.inStock ? '' : 'opacity-70'
      }`}
    >
      <div className="relative aspect-[4/3] w-full overflow-hidden border-b border-mmc-line bg-[#f6ecda]">
        {product.imageUrl ? (
          <img
            src={product.imageUrl}
            alt={product.name}
            loading="lazy"
            className="h-full w-full object-cover"
          />
        ) : (
          <CutPlaceholder name={product.name} cutKey={product.cutKey} />
        )}
        {product.offerPercent > 0 && (
          <span className="absolute left-3 top-3 bg-mmc-red px-2.5 py-1 text-xs font-semibold text-white rounded">
            {product.offerPercent}% OFF
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            {categoryName && (
              <p className="text-[11px] font-semibold uppercase tracking-wider text-mmc-mute">
                {categoryName}
              </p>
            )}
            <h3 className="mt-0.5 text-base font-semibold leading-snug text-mmc-ink">
              {product.name}
            </h3>
          </div>
          <span
            className={`shrink-0 text-xs font-medium ${
              product.inStock ? 'text-mmc-green' : 'text-mmc-red'
            }`}
          >
            {product.inStock ? 'In stock' : 'Out of stock'}
          </span>
        </div>

        <p className="mt-1.5 text-sm text-mmc-mute line-clamp-2">{product.description}</p>

        <div className="mt-3 flex items-baseline gap-2 tabular-nums">
          <span className="text-lg font-bold text-mmc-red">
            {formatPaise(product.priceNow)}
          </span>
          <span className="text-xs font-medium text-mmc-mute">per {unitLabel}</span>
          {product.offerPercent > 0 && (
            <s className="text-xs text-mmc-mute">{formatPaise(product.pricePaise)}</s>
          )}
        </div>

        <div className="mt-auto pt-4 space-y-3">
          {isKg && (
            <div>
              <div
                className="grid grid-cols-4 gap-1.5"
                role="group"
                aria-label={`Select weight for ${product.name}`}
              >
                {PRESET_WEIGHTS.map((w) => {
                  const pressed = customInput === null && selectedGrams === w;
                  return (
                    <button
                      key={w}
                      type="button"
                      aria-pressed={pressed}
                      onClick={() => {
                        setSelectedGrams(w);
                        setCustomInput(null);
                      }}
                      className={`rounded-md border px-2 py-1.5 text-xs font-medium tabular-nums transition-colors cursor-pointer ${
                        pressed
                          ? 'border-mmc-red bg-mmc-red text-white'
                          : 'border-mmc-line bg-mmc-paper text-mmc-ink hover:border-mmc-red'
                      }`}
                    >
                      {formatGrams(w)}
                    </button>
                  );
                })}
                <button
                  type="button"
                  aria-pressed={customInput !== null}
                  onClick={() => setCustomInput(customInput ?? '750')}
                  className={`rounded-md border px-2 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    customInput !== null
                      ? 'border-mmc-red bg-mmc-red text-white'
                      : 'border-mmc-line bg-mmc-paper text-mmc-ink hover:border-mmc-red'
                  }`}
                >
                  Custom
                </button>
              </div>
              {customInput !== null && (
                <div className="mt-2 flex items-center gap-2">
                  <label
                    htmlFor={`custom-g-${product.id}`}
                    className="text-xs font-medium text-mmc-mute"
                  >
                    Grams:
                  </label>
                  <input
                    id={`custom-g-${product.id}`}
                    type="number"
                    min={100}
                    max={20000}
                    step={50}
                    value={customInput}
                    onChange={(e) => setCustomInput(e.target.value)}
                    className="w-24 rounded-md border border-mmc-line bg-white px-2.5 py-1 text-sm tabular-nums"
                  />
                  <span className="text-xs text-mmc-mute">(step 50 g)</span>
                </div>
              )}
              {!validWeight && (
                <p className="mt-1 text-xs font-medium text-mmc-red">
                  Enter 100 g to 20 kg in steps of 50 g.
                </p>
              )}
            </div>
          )}

          <div className="flex items-center justify-between border-t border-mmc-line pt-3">
            <div className="inline-flex items-center rounded-md border border-mmc-line bg-mmc-paper">
              <button
                type="button"
                aria-label={`Decrease quantity of ${product.name}`}
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                className="flex h-8 w-8 items-center justify-center text-mmc-ink hover:bg-mmc-cream cursor-pointer"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <span className="min-w-[2rem] text-center text-sm font-semibold tabular-nums">
                {qty}
              </span>
              <button
                type="button"
                aria-label={`Increase quantity of ${product.name}`}
                onClick={() => setQty((q) => Math.min(50, q + 1))}
                className="flex h-8 w-8 items-center justify-center text-mmc-ink hover:bg-mmc-cream cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
            <strong className="text-base font-bold text-mmc-ink tabular-nums">
              {validWeight ? formatPaise(displayTotalPaise) : '—'}
            </strong>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={!product.inStock || !validWeight}
              onClick={handleAdd}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-mmc-red bg-white px-3 py-2 text-xs font-semibold text-mmc-red transition-colors hover:bg-mmc-cream disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
            >
              {added ? (
                <>
                  <Check className="h-3.5 w-3.5" /> Added
                </>
              ) : (
                <>
                  <ShoppingBag className="h-3.5 w-3.5" /> Add
                </>
              )}
            </button>
            <button
              type="button"
              disabled={!product.inStock || !validWeight}
              onClick={handleBuy}
              className="inline-flex items-center justify-center rounded-lg bg-mmc-red px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-mmc-deep disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
            >
              Buy now
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
