import { useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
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
    ? 'Current Offers'
    : activeCategory
      ? activeCategory.name
      : 'All Fresh Cuts';

  return (
    <div className="mx-auto max-w-[1180px] px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-mmc-line pb-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-mmc-red">
            Mysore Mutton Center
          </p>
          <h1 className="mt-1 text-3xl font-bold text-mmc-deep">{title}</h1>
          {activeCategory && (
            <p className="mt-1 text-sm text-mmc-mute">{activeCategory.description}</p>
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

      {filtered.length === 0 ? (
        <div className="mt-12 rounded-2xl border border-mmc-line bg-mmc-cream/50 px-6 py-12 text-center">
          <p className="text-lg font-semibold text-mmc-deep">
            No matching cuts found.
          </p>
          <p className="mt-1 text-sm text-mmc-mute">
            Try clearing your search or viewing all fresh mutton cuts.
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
