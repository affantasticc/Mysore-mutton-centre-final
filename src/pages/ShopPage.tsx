import { useMemo, useState } from 'react';
import { MessageCircle, Phone, Search, X } from 'lucide-react';
import { buildWaMeUrl } from '../lib/shop-data.ts';
import type { ShopPayload } from '../types/shop.ts';
import { ProductCard } from '../components/ProductCard.tsx';

interface ShopPageProps {
  shop: ShopPayload;
  categorySlug?: string;
  onlyOffers?: boolean;
  initialQuery?: string;
  onNavigate: (path: string) => void;
  onAdd: (item: { productId: number; grams: number | null; qty: number }) => void;
  onBuyNow: (item: { productId: number; grams: number | null; qty: number }) => void;
}

export function ShopPage({
  shop,
  categorySlug,
  onlyOffers = false,
  initialQuery = '',
  onNavigate,
  onAdd,
  onBuyNow,
}: ShopPageProps) {
  const [query, setQuery] = useState(initialQuery);
  const [sortBy, setSortBy] = useState<'default' | 'price_asc' | 'price_desc'>('default');
  const [inStockOnly, setInStockOnly] = useState(false);

  const activeCategory = shop.categories.find((c) => c.slug === categorySlug);
  const categoryNameById = useMemo(
    () => new Map(shop.categories.map((c) => [c.id, c.name])),
    [shop.categories],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = shop.products.filter((p) => {
      if (activeCategory && p.categoryId !== activeCategory.id) return false;
      if (onlyOffers && p.offerPercent <= 0) return false;
      if (inStockOnly && !p.inStock) return false;
      if (q) {
        const hay = `${p.name} ${p.description} ${p.cutKey}`.toLowerCase();
        return hay.includes(q);
      }
      return true;
    });

    if (sortBy === 'price_asc') {
      list = [...list].sort((a, b) => a.priceNow - b.priceNow);
    } else if (sortBy === 'price_desc') {
      list = [...list].sort((a, b) => b.priceNow - a.priceNow);
    }
    return list;
  }, [shop.products, activeCategory, onlyOffers, inStockOnly, query, sortBy]);

  const title = onlyOffers
    ? "Today's Offers"
    : activeCategory
      ? activeCategory.name
      : 'All Fresh Cuts';

  const showFishBanner = !categorySlug && !onlyOffers && !query.trim();
  const fishWaUrl = buildWaMeUrl(
    shop.settings.whatsapp,
    'Namaskara, please share today’s fresh fish availability and rates.',
  );

  return (
    <div className="mx-auto max-w-[1180px] px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-mmc-line pb-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-mmc-red">
            Mysore Mutton Center · FSSAI {shop.settings.fssai || '21226199000799'}
          </p>
          <h1 className="mt-1 text-3xl font-bold text-mmc-deep">{title}</h1>
          {activeCategory && (
            <p className="mt-1 text-sm text-mmc-mute">{activeCategory.description}</p>
          )}
          {onlyOffers && (
            <p className="mt-1 text-sm text-mmc-mute">
              Use coupon <strong>MMC50</strong> for ₹50 off orders above ₹1,000.
            </p>
          )}
        </div>
        <p className="text-sm text-mmc-mute tabular-nums">
          {filtered.length} {filtered.length === 1 ? 'cut' : 'cuts'} shown
        </p>
      </div>

      {/* Category & Filter bar */}
      <div className="mt-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onNavigate('/shop')}
            className={`rounded-lg border px-3.5 py-2 text-sm font-medium transition-colors cursor-pointer ${
              !categorySlug && !onlyOffers
                ? 'border-mmc-red bg-mmc-red text-white'
                : 'border-mmc-line bg-white text-mmc-ink hover:border-mmc-red'
            }`}
          >
            All Cuts
          </button>
          {shop.categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => onNavigate(`/${cat.slug}`)}
              className={`rounded-lg border px-3.5 py-2 text-sm font-medium transition-colors cursor-pointer ${
                categorySlug === cat.slug
                  ? 'border-mmc-red bg-mmc-red text-white'
                  : 'border-mmc-line bg-white text-mmc-ink hover:border-mmc-red'
              }`}
            >
              {cat.name}
            </button>
          ))}
          <button
            type="button"
            onClick={() => onNavigate('/offers')}
            className={`rounded-lg border px-3.5 py-2 text-sm font-medium transition-colors cursor-pointer ${
              onlyOffers
                ? 'border-mmc-red bg-mmc-red text-white'
                : 'border-mmc-line bg-white text-mmc-ink hover:border-mmc-red'
            }`}
          >
            Offers
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex items-center">
            <Search className="pointer-events-none absolute left-3 h-4 w-4 text-mmc-mute" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter cuts..."
              className="w-48 rounded-lg border border-mmc-line bg-white py-2 pl-9 pr-8 text-sm sm:w-56"
            />
            {query && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setQuery('')}
                className="absolute right-2.5 text-mmc-mute hover:text-mmc-ink cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <select
            aria-label="Sort products"
            value={sortBy}
            onChange={(e) =>
              setSortBy(e.target.value as 'default' | 'price_asc' | 'price_desc')
            }
            className="rounded-lg border border-mmc-line bg-white px-3 py-2 text-sm"
          >
            <option value="default">Sort: Featured</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
          </select>

          <label className="inline-flex items-center gap-2 text-sm text-mmc-ink cursor-pointer">
            <input
              type="checkbox"
              checked={inStockOnly}
              onChange={(e) => setInStockOnly(e.target.checked)}
              className="h-4 w-4 accent-mmc-red"
            />
            In stock only
          </label>
        </div>
      </div>

      {showFishBanner && (
        <div className="mt-6 flex flex-col gap-3 rounded-xl border border-mmc-green/30 bg-[#eef7f1] p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-bold text-[#14582f]">
              Fresh fish is also available daily
            </h2>
            <p className="text-sm text-[#2c5e3f]">
              Call or WhatsApp us for today&apos;s catch and prices.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <a
              href={`tel:+91${shop.settings.phone}`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-mmc-green/40 bg-white px-3 py-2 text-xs font-semibold text-[#14582f] hover:bg-mmc-green hover:text-white transition-colors"
            >
              <Phone className="h-3.5 w-3.5" /> Call {shop.settings.phone}
            </a>
            <a
              href={fishWaUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg bg-mmc-green px-3 py-2 text-xs font-semibold text-white hover:opacity-90"
            >
              <MessageCircle className="h-3.5 w-3.5" /> WhatsApp Rates
            </a>
          </div>
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="mt-12 rounded-2xl border border-mmc-line bg-mmc-cream/50 px-6 py-12 text-center">
          <p className="text-lg font-semibold text-mmc-deep">
            {onlyOffers ? 'No discounted cuts right now.' : 'No matching cuts found.'}
          </p>
          <p className="mt-1 text-sm text-mmc-mute">
            {onlyOffers
              ? 'Check back soon for seasonal offers, or apply coupon MMC50 at checkout.'
              : 'Try clearing your search or viewing all fresh mutton cuts.'}
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setInStockOnly(false);
              onNavigate('/shop');
            }}
            className="mt-4 rounded-lg bg-mmc-red px-5 py-2.5 text-sm font-semibold text-white hover:bg-mmc-deep cursor-pointer"
          >
            Show All Cuts
          </button>
        </div>
      ) : (
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              categoryName={categoryNameById.get(product.categoryId)}
              onAdd={onAdd}
              onBuyNow={onBuyNow}
            />
          ))}
        </div>
      )}
    </div>
  );
}
