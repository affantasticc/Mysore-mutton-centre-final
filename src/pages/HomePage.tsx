import { useState, type FormEvent } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  MapPin,
  MessageCircle,
  Phone,
  Search,
  ShieldCheck,
  Star,
} from 'lucide-react';
import { buildWaMeUrl, formatPaise } from '../lib/shop-data.ts';
import type { ShopPayload } from '../types/shop.ts';
import { ContactDetails } from '../components/ContactDetails.tsx';
import { GoatCutChart } from '../components/GoatChart.tsx';
import { ProductCard } from '../components/ProductCard.tsx';

interface HomePageProps {
  shop: ShopPayload;
  onNavigate: (path: string) => void;
  onAdd: (item: { productId: number; grams: number | null; qty: number }) => void;
  onBuyNow: (item: { productId: number; grams: number | null; qty: number }) => void;
}

const WHY_PILLARS = [
  {
    num: '01',
    title: 'Serving Mysore since 2001',
    desc: 'A neighbourhood meat shop on Valmiki Road, Vontikoppal that you can also visit in person.',
  },
  {
    num: '02',
    title: 'Cut to your order',
    desc: 'Pick your exact cut and weight — down to 50 grams — prepared fresh every morning.',
  },
  {
    num: '03',
    title: 'Checked and packed',
    desc: 'Every order passes a dedicated quality checking step before it leaves the shop.',
  },
  {
    num: '04',
    title: 'You can follow it',
    desc: 'Track each stage live from the butcher counter to your door, with WhatsApp updates.',
  },
];

export function HomePage({ shop, onNavigate, onAdd, onBuyNow }: HomePageProps) {
  const [search, setSearch] = useState('');
  const [pinInput, setPinInput] = useState('');
  const [pinResult, setPinResult] = useState<{ ok: boolean; msg: string } | null>(null);

  const featuredProducts = shop.products.filter((p) => p.featured).slice(0, 6);
  const offerProducts = shop.products.filter((p) => p.offerPercent > 0).slice(0, 6);
  const newArrivals = shop.products.slice(-4).reverse();
  const categoryNameById = new Map(shop.categories.map((c) => [c.id, c.name]));

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    const q = search.trim();
    onNavigate(q ? `/shop?q=${encodeURIComponent(q)}` : '/shop');
  };

  const handlePinCheck = (e: FormEvent) => {
    e.preventDefault();
    const clean = pinInput.replace(/\D/g, '').slice(0, 6);
    if (clean.length !== 6) {
      setPinResult({ ok: false, msg: 'Please enter a valid 6-digit Mysore pincode.' });
      return;
    }
    const area = shop.areas.find((a) => a.pincode === clean);
    if (area) {
      const fee = area.chargePaise ?? shop.settings.delivery_charge_paise;
      setPinResult({
        ok: true,
        msg: `Delivery available to ${area.name} (${clean}). Delivery fee ${formatPaise(fee)}, approx. ${area.etaMinutes} minutes after dispatch.`,
      });
    } else {
      setPinResult({
        ok: false,
        msg: `We don't deliver to ${clean} yet. You can still order online for Store Pickup at Vontikoppal.`,
      });
    }
  };

  const fishWaUrl = buildWaMeUrl(
    shop.settings.whatsapp,
    'Namaskara, please share today’s fresh fish and mutton rates.',
  );
  const orderWaUrl = buildWaMeUrl(
    shop.settings.whatsapp,
    'Namaskara Mysore Mutton Center, I would like to place an order.',
  );

  return (
    <div>
      {/* 1. Hero with Interactive Goat Cut Chart */}
      <section className="border-b border-mmc-line bg-mmc-cream">
        <div className="mx-auto grid max-w-[1180px] items-center gap-10 px-4 py-12 sm:px-6 lg:grid-cols-12 lg:py-16">
          <div className="lg:col-span-6">
            <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-mmc-red">
              <span>Vontikoppal, Mysore · Since 2001</span>
              <span className="text-mmc-mute">•</span>
              <span className="inline-flex items-center gap-1 text-mmc-deep">
                <ShieldCheck className="h-3.5 w-3.5" />
                FSSAI {shop.settings.fssai || '21226199000799'}
              </span>
            </p>
            <h1 className="mt-3 text-4xl font-bold leading-[1.1] text-mmc-deep sm:text-5xl">
              Fresh mutton, cut to order &amp; delivered to your door.
            </h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-mmc-mute">
              Hand-picked local goat cuts prepared hygienically every morning. Pay securely online with Razorpay or choose Cash on Delivery, with instant order confirmation on WhatsApp.
            </p>

            <form
              onSubmit={handleSearch}
              className="mt-6 flex max-w-md overflow-hidden rounded-xl border border-mmc-line bg-white shadow-sm"
            >
              <div className="flex flex-1 items-center px-3">
                <Search className="h-4 w-4 text-mmc-mute" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search chops, keema, paya, boneless..."
                  className="w-full px-2.5 py-3 text-sm text-mmc-ink focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="bg-mmc-red px-5 text-sm font-semibold text-white transition-colors hover:bg-mmc-deep cursor-pointer"
              >
                Find Cut
              </button>
            </form>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('/shop')}
                className="inline-flex items-center gap-2 rounded-lg bg-mmc-red px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-mmc-deep cursor-pointer"
              >
                Order Fresh Mutton <ArrowRight className="h-4 w-4" />
              </button>
              <a
                href={orderWaUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-lg bg-mmc-green px-5 py-3 text-sm font-semibold text-white transition-opacity hover:opacity-90"
              >
                <MessageCircle className="h-4 w-4" /> Order on WhatsApp
              </a>
              <button
                type="button"
                onClick={() => onNavigate('/track')}
                className="inline-flex items-center gap-2 rounded-lg border border-mmc-deep/30 bg-white px-5 py-3 text-sm font-semibold text-mmc-deep transition-colors hover:border-mmc-red cursor-pointer"
              >
                Track Order
              </button>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="rounded-2xl border border-mmc-line bg-mmc-paper p-5 shadow-sm">
              <div className="mb-2 flex items-center justify-between">
                <h2 className="text-lg font-bold text-mmc-deep">
                  Choose a cut from the chart
                </h2>
                <span className="text-xs font-medium text-mmc-mute">
                  Tap any region
                </span>
              </div>
              <GoatCutChart
                onPick={(cut) => onNavigate(`/shop?q=${encodeURIComponent(cut)}`)}
              />
            </div>
          </div>
        </div>
      </section>

      {/* 2. Shop Categories & Fresh Fish Banner */}
      <section className="mx-auto max-w-[1180px] px-4 pt-12 sm:px-6">
        <div className="grid gap-5 md:grid-cols-3">
          {shop.categories.map((cat) => {
            const count = shop.products.filter((p) => p.categoryId === cat.id).length;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => onNavigate(`/${cat.slug}`)}
                className="flex flex-col justify-between rounded-xl border border-mmc-line bg-white p-5 text-left transition-colors hover:border-mmc-red hover:bg-mmc-cream/55 cursor-pointer"
              >
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-mmc-red tabular-nums">
                    {count} {count === 1 ? 'cut' : 'cuts'}
                  </p>
                  <h3 className="mt-1 font-display text-xl font-bold text-mmc-deep">
                    {cat.name}
                  </h3>
                  <p className="mt-1 text-sm text-mmc-mute">{cat.description}</p>
                </div>
                <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-mmc-red">
                  Browse category <ArrowRight className="h-4 w-4" />
                </span>
              </button>
            );
          })}

          <div className="flex flex-col justify-between rounded-xl border border-mmc-green/30 bg-[#eef7f1] p-5">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#14582f]">
                Daily Catch
              </p>
              <h3 className="mt-1 font-display text-xl font-bold text-[#14582f]">
                Fresh Fish Available
              </h3>
              <p className="mt-1 text-sm text-[#2c5e3f]">
                Call or WhatsApp the shop for today&apos;s fresh fish availability and daily rates.
              </p>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <a
                href={`tel:+91${shop.settings.phone}`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-mmc-green/40 bg-white px-3 py-1.5 text-xs font-semibold text-[#14582f] transition-colors hover:bg-mmc-green hover:text-white"
              >
                <Phone className="h-3.5 w-3.5" /> Call {shop.settings.phone}
              </a>
              <a
                href={fishWaUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg bg-mmc-green px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90"
              >
                <MessageCircle className="h-3.5 w-3.5" /> WhatsApp Rates
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Today's Offers (only when active offers exist) */}
      {offerProducts.length > 0 && (
        <section className="mx-auto max-w-[1180px] px-4 pt-14 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-mmc-line pb-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-mmc-red">
                Limited Savings
              </p>
              <h2 className="mt-1 text-3xl font-bold text-mmc-deep">
                Today&apos;s Offers
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/offers')}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-mmc-red hover:underline cursor-pointer"
            >
              View all offers <ArrowRight className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {offerProducts.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                categoryName={categoryNameById.get(product.categoryId)}
                onAdd={onAdd}
                onBuyNow={onBuyNow}
              />
            ))}
          </div>
        </section>
      )}

      {/* 4. Popular Picks / Featured Cuts Grid */}
      <section className="mx-auto max-w-[1180px] px-4 py-14 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-mmc-line pb-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-mmc-red">
              Popular Picks
            </p>
            <h2 className="mt-1 text-3xl font-bold text-mmc-deep">
              Fresh Mutton Selection
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/shop')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-mmc-red hover:underline cursor-pointer"
          >
            View all {shop.products.length} cuts <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {featuredProducts.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              categoryName={categoryNameById.get(product.categoryId)}
              onAdd={onAdd}
              onBuyNow={onBuyNow}
            />
          ))}
        </div>
      </section>

      {/* 5. Why Choose MMC Burgundy Band */}
      <section className="bg-mmc-deep text-mmc-cream">
        <div className="mx-auto max-w-[1180px] px-4 py-14 sm:px-6">
          <div className="max-w-xl">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#f6d6a8]">
              Since 2001 · FSSAI Reg. No. {shop.settings.fssai || '21226199000799'}
            </p>
            <h2 className="mt-2 font-display text-3xl font-bold text-white">
              Why families choose Mysore Mutton Center
            </h2>
          </div>
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {WHY_PILLARS.map((p) => (
              <div
                key={p.num}
                className="rounded-xl border border-white/15 bg-white/5 p-5"
              >
                <span className="font-display text-2xl font-bold text-[#f6d6a8]">
                  {p.num}
                </span>
                <h3 className="mt-2 text-base font-semibold text-white">
                  {p.title}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-mmc-cream/80">
                  {p.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 6. New / Special Cuts */}
      {newArrivals.length > 0 && (
        <section className="mx-auto max-w-[1180px] px-4 py-14 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-mmc-line pb-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-mmc-red">
                From the Speciality Counter
              </p>
              <h2 className="mt-1 text-3xl font-bold text-mmc-deep">
                New &amp; Speciality Cuts
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/special-cuts')}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-mmc-red hover:underline cursor-pointer"
            >
              Special Mutton Cuts <ArrowRight className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {newArrivals.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                categoryName={categoryNameById.get(product.categoryId)}
                onAdd={onAdd}
                onBuyNow={onBuyNow}
              />
            ))}
          </div>
        </section>
      )}

      {/* 7. Founder Heritage + Delivery Checker + Contact & FSSAI */}
      <section className="border-y border-mmc-line bg-mmc-cream/55">
        <div className="mx-auto max-w-[1180px] space-y-10 px-4 py-14 sm:px-6">
          <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
            <figure className="grid gap-6 rounded-2xl border border-mmc-line bg-white p-6 shadow-sm sm:grid-cols-12 sm:items-center lg:col-span-7">
              <img
                src="/assets/brand/founder-taj-qureshi.jpg"
                alt="Taj Qureshi, CEO and Founder of Mysore Mutton Center"
                loading="lazy"
                className="aspect-[3/4] w-full rounded-xl object-cover object-top sm:col-span-5"
              />
              <figcaption className="sm:col-span-7">
                <p className="text-xs font-semibold uppercase tracking-wider text-mmc-red">
                  Our Heritage
                </p>
                <h2 className="mt-1 text-2xl font-bold text-mmc-deep">
                  Taj Qureshi
                </h2>
                <p className="mt-1 text-sm font-medium text-mmc-mute">
                  CEO &amp; Founder, Mysore Mutton Center
                  <br />
                  Serving People Since 2001.
                </p>
                <blockquote className="mt-4 border-l-4 border-mmc-red pl-4 text-sm italic leading-relaxed text-mmc-ink">
                  &ldquo;Serving with trust, quality and dedication since 2001. Every cut tells a story of freshness, every customer a story of trust. Our journey is built on the love and support of our people.&rdquo;
                </blockquote>
                <button
                  type="button"
                  onClick={() => onNavigate('/about')}
                  className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-mmc-red hover:underline cursor-pointer"
                >
                  Read our story <ArrowRight className="h-4 w-4" />
                </button>
              </figcaption>
            </figure>

            <div className="rounded-2xl border border-mmc-line bg-white p-6 shadow-sm lg:col-span-5">
              <div className="flex items-center gap-2 text-mmc-red">
                <MapPin className="h-5 w-5" />
                <h2 className="text-xl font-bold text-mmc-deep">
                  Check Delivery in Mysore
                </h2>
              </div>
              <p className="mt-2 text-sm text-mmc-mute">
                We deliver within {shop.settings.delivery_radius_km} km of Vontikoppal (min.{' '}
                {(shop.settings.min_weight_grams / 1000).toFixed(0)} kg for home delivery,{' '}
                {formatPaise(shop.settings.delivery_charge_paise)} fee). Store pickup has no minimum weight.
              </p>
              <form onSubmit={handlePinCheck} className="mt-4 flex gap-2">
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value)}
                  placeholder="Enter 6-digit pincode (e.g. 570002)"
                  className="flex-1 rounded-lg border border-mmc-line bg-mmc-paper px-3 py-2.5 text-sm tabular-nums"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-mmc-red px-4 py-2.5 text-sm font-semibold text-white hover:bg-mmc-deep cursor-pointer"
                >
                  Check
                </button>
              </form>
              {pinResult && (
                <div
                  className={`mt-3 rounded-lg border p-3 text-sm ${
                    pinResult.ok
                      ? 'border-mmc-green/30 bg-[#eef7f1] text-[#14582f]'
                      : 'border-mmc-red/30 bg-[#fcf1f1] text-mmc-deep'
                  }`}
                >
                  {pinResult.ok && (
                    <CheckCircle2 className="mr-1.5 inline h-4 w-4 align-text-bottom" />
                  )}
                  {pinResult.msg}
                </div>
              )}
              <p className="mt-4 text-xs text-mmc-mute">
                Serviceable pincodes: {shop.areas.map((a) => a.pincode).join(', ')}
              </p>
            </div>
          </div>

          <div className="pt-2">
            <div className="mb-5 flex flex-wrap items-end justify-between gap-2">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-mmc-red">
                  Visit or Reach Us
                </p>
                <h2 className="mt-1 text-2xl font-bold text-mmc-deep">
                  Contact, Hours &amp; FSSAI Details
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('/contact')}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-mmc-red hover:underline cursor-pointer"
              >
                Full contact page <ArrowRight className="h-4 w-4" />
              </button>
            </div>
            <ContactDetails settings={shop.settings} />
          </div>
        </div>
      </section>

      {/* 8. Customer Reviews */}
      <section className="mx-auto max-w-[1180px] px-4 pt-14 sm:px-6">
        <h2 className="text-2xl font-bold text-mmc-deep">Customer Reviews</h2>
        {shop.reviews.length > 0 ? (
          <div className="mt-6 grid gap-5 md:grid-cols-3">
            {shop.reviews.slice(0, 6).map((review) => (
              <div
                key={review.id}
                className="rounded-xl border border-mmc-line bg-white p-5"
              >
                <div className="flex items-center gap-0.5 text-[#c78016]">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star
                      key={i}
                      className={`h-4 w-4 ${
                        i < review.rating ? 'fill-current' : 'opacity-25'
                      }`}
                    />
                  ))}
                </div>
                <p className="mt-3 text-sm leading-relaxed text-mmc-ink">
                  &ldquo;{review.comment}&rdquo;
                </p>
                <p className="mt-3 text-xs font-semibold text-mmc-mute">
                  — {review.customerName}
                </p>
              </div>
            ))}
          </div>
        ) : (
          <div className="mt-4 rounded-xl border border-mmc-line bg-white p-6 text-sm text-mmc-mute">
            No reviews yet. Customers can leave a review directly from their order page after delivery.
          </div>
        )}
      </section>
    </div>
  );
}
