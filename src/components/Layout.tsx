import { useState, type ReactNode } from 'react';
import {
  Menu,
  MessageCircle,
  ShieldCheck,
  ShoppingBag,
  User,
  X,
} from 'lucide-react';
import { buildWaMeUrl, formatPhoneDisplay, getShopOpenStatus } from '../lib/shop-data.ts';
import type { ShopSettings, UserProfile } from '../types/shop.ts';
import { ContactDetails } from './ContactDetails.tsx';

interface LayoutProps {
  children: ReactNode;
  settings: ShopSettings;
  cartCount: number;
  currentPath: string;
  user: UserProfile | null;
  onNavigate: (path: string) => void;
  onOpenCart: () => void;
}

const NAV_LINKS = [
  { label: 'Shop', path: '/shop' },
  { label: 'Offers', path: '/offers' },
  { label: 'Track Order', path: '/track' },
  { label: 'About', path: '/about' },
  { label: 'Contact', path: '/contact' },
];

export function Layout({
  children,
  settings,
  cartCount,
  currentPath,
  user,
  onNavigate,
  onOpenCart,
}: LayoutProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const openStatus = getShopOpenStatus();

  const handleLink = (path: string) => {
    setMobileOpen(false);
    onNavigate(path);
  };

  const whatsappUrl = buildWaMeUrl(
    settings.whatsapp,
    'Namaskara Mysore Mutton Center, I would like to enquire about fresh mutton availability today.',
  );

  return (
    <div className="flex min-h-screen flex-col bg-mmc-paper text-mmc-ink">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded focus:bg-white focus:px-4 focus:py-2 focus:text-mmc-red focus:shadow"
      >
        Skip to content
      </a>

      <div className="bg-mmc-deep px-4 py-1.5 text-center text-xs text-mmc-cream print:hidden">
        <div className="mx-auto flex max-w-[1180px] flex-wrap items-center justify-center gap-x-3 gap-y-0.5">
          <span className="inline-flex items-center gap-1.5">
            <span
              className={`inline-block h-2 w-2 rounded-full ${
                openStatus.isOpen ? 'bg-emerald-400' : 'bg-[#f4a4a8]'
              }`}
            />
            <strong className="font-semibold text-white">{openStatus.label}</strong>
          </span>
          <span className="hidden opacity-50 sm:inline">|</span>
          <span>Serving Mysore since 2001</span>
          <span className="hidden opacity-50 md:inline">|</span>
          <span className="hidden items-center gap-1 md:inline-flex">
            <ShieldCheck className="h-3.5 w-3.5 text-[#f6d6a8]" />
            FSSAI Reg. No. {settings.fssai || '21226199000799'}
          </span>
          <span className="hidden opacity-50 sm:inline">|</span>
          <a href={`tel:+91${settings.phone}`} className="underline hover:text-white">
            {formatPhoneDisplay(settings.phone)}
          </a>
        </div>
      </div>

      <header className="sticky top-0 z-40 border-b-4 border-mmc-red bg-mmc-cream/95 backdrop-blur-sm print:hidden">
        <div className="mx-auto flex max-w-[1180px] items-center justify-between gap-4 px-4 py-2.5 sm:px-6">
          <button
            type="button"
            onClick={() => handleLink('/')}
            className="flex items-center gap-3 text-left cursor-pointer"
          >
            <img
              src="/assets/brand/mmc-logo.jpg"
              alt="Mysore Mutton Center logo"
              className="h-12 w-12 rounded-full border border-mmc-red/20 bg-white object-cover"
            />
            <span className="leading-tight">
              <strong className="block font-display text-lg font-bold text-mmc-deep sm:text-xl">
                {settings.shop_name}
              </strong>
              <span className="block text-xs text-mmc-mute">
                {settings.tagline}
              </span>
            </span>
          </button>

          <nav className="hidden items-center gap-1 md:flex" aria-label="Main navigation">
            {NAV_LINKS.map((link) => {
              const active =
                currentPath === link.path ||
                (link.path === '/shop' &&
                  (currentPath === '/fresh-mutton' || currentPath === '/special-cuts'));
              return (
                <button
                  key={link.path}
                  type="button"
                  onClick={() => handleLink(link.path)}
                  className={`whitespace-nowrap shrink-0 rounded-md px-3 py-2 text-sm font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-mmc-red text-white'
                      : 'text-mmc-ink hover:bg-mmc-line/60 hover:text-mmc-red'
                  }`}
                >
                  {link.label}
                </button>
              );
            })}
            {user?.isAdmin && (
              <button
                type="button"
                onClick={() => handleLink('/admin')}
                className={`whitespace-nowrap shrink-0 rounded-md px-3 py-2 text-sm font-medium transition-colors cursor-pointer ${
                  currentPath === '/admin'
                    ? 'bg-mmc-deep text-white'
                    : 'text-mmc-deep hover:bg-mmc-line/60'
                }`}
              >
                Admin
              </button>
            )}
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleLink('/account')}
              aria-label="Account"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-mmc-line bg-white px-3 py-2 text-sm font-medium text-mmc-ink hover:border-mmc-red cursor-pointer"
            >
              <User className="h-4 w-4" />
              <span className="max-w-[90px] truncate">
                {user ? user.name?.split(' ')[0] || 'Account' : 'Sign in'}
              </span>
            </button>

            <button
              type="button"
              onClick={onOpenCart}
              aria-label={`Open shopping bag with ${cartCount} items`}
              className="inline-flex items-center gap-1.5 rounded-lg bg-mmc-red px-3.5 py-2 text-sm font-semibold text-white hover:bg-mmc-deep transition-colors cursor-pointer"
            >
              <ShoppingBag className="h-4 w-4" />
              <span>Bag</span>
              <span className="ml-0.5 inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-white px-1 text-xs font-bold text-mmc-red tabular-nums">
                {cartCount}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label="Toggle menu"
              className="inline-flex items-center justify-center rounded-lg border border-mmc-line bg-white p-2 text-mmc-ink md:hidden cursor-pointer"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <nav
            className="border-t border-mmc-line bg-white px-4 py-3 md:hidden"
            aria-label="Mobile navigation"
          >
            <div className="flex flex-col gap-1">
              {[
                { label: 'Fresh Mutton', path: '/fresh-mutton' },
                { label: 'Special Mutton Cuts', path: '/special-cuts' },
                ...NAV_LINKS,
              ].map((link) => (
                <button
                  key={link.path}
                  type="button"
                  onClick={() => handleLink(link.path)}
                  className={`rounded-md px-3 py-2.5 text-left text-sm font-medium ${
                    currentPath === link.path
                      ? 'bg-mmc-red text-white'
                      : 'text-mmc-ink hover:bg-mmc-cream'
                  }`}
                >
                  {link.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => handleLink('/cart')}
                className="rounded-md px-3 py-2.5 text-left text-sm font-medium text-mmc-ink hover:bg-mmc-cream"
              >
                Full Cart ({cartCount})
              </button>
              <button
                type="button"
                onClick={() => handleLink('/account')}
                className="rounded-md px-3 py-2.5 text-left text-sm font-medium text-mmc-ink hover:bg-mmc-cream"
              >
                {user ? `Account (${user.email})` : 'Sign in / Account'}
              </button>
              {user?.isAdmin && (
                <button
                  type="button"
                  onClick={() => handleLink('/admin')}
                  className="rounded-md px-3 py-2.5 text-left text-sm font-semibold text-mmc-deep hover:bg-mmc-cream"
                >
                  Shop Admin Dashboard
                </button>
              )}
            </div>
          </nav>
        )}
      </header>

      <main id="main-content" className="flex-1">
        {children}
      </main>

      <footer className="mt-16 border-t-4 border-mmc-red bg-mmc-deep text-mmc-cream print:hidden">
        <div className="mx-auto grid max-w-[1180px] gap-10 px-4 py-12 sm:px-6 md:grid-cols-12">
          <div className="md:col-span-5">
            <div className="flex items-center gap-3">
              <img
                src="/assets/brand/mmc-logo.jpg"
                alt="Mysore Mutton Center"
                className="h-12 w-12 rounded-full bg-white object-cover"
              />
              <div>
                <h3 className="font-display text-lg font-bold text-white">
                  {settings.shop_name}
                </h3>
                <p className="text-xs text-mmc-cream/80">
                  {settings.tagline} · Serving People Since 2001.
                </p>
              </div>
            </div>
            <div className="mt-5">
              <ContactDetails settings={settings} compact tone="dark" />
            </div>
          </div>

          <div className="md:col-span-3">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-white">
              Shop Hours
            </h3>
            <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-mmc-cream/85">
              {settings.hours}
            </p>
            <p className="mt-3 text-xs text-mmc-cream/70">
              Minimum {(settings.min_weight_grams / 1000).toFixed(0)} kg for home delivery within{' '}
              {settings.delivery_radius_km} km. Store pickup has no minimum.
            </p>
          </div>

          <div className="md:col-span-4">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-white">
              Quick Links &amp; Policies
            </h3>
            <ul className="mt-3 grid grid-cols-2 gap-y-2 text-sm text-mmc-cream/85">
              {[
                ['Shop All', '/shop'],
                ['Fresh Mutton', '/fresh-mutton'],
                ['Special Cuts', '/special-cuts'],
                ['Today’s Offers', '/offers'],
                ['About Us', '/about'],
                ['Contact', '/contact'],
                ['Track Order', '/track'],
                ['My Account', '/account'],
                ['Privacy Policy', '/privacy'],
                ['Terms of Use', '/terms'],
                ['Refund Policy', '/refunds'],
              ].map(([label, path]) => (
                <li key={path}>
                  <button
                    type="button"
                    onClick={() => handleLink(path)}
                    className="hover:text-white hover:underline cursor-pointer"
                  >
                    {label}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <div className="border-t border-white/10 px-4 py-4 text-center text-xs text-mmc-cream/70">
          © {new Date().getFullYear()} {settings.shop_name}. Serving Mysore since 2001. · FSSAI Reg. No.{' '}
          {settings.fssai || '21226199000799'}
        </div>
      </footer>

      <a
        href={whatsappUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Chat on WhatsApp"
        className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 rounded-full bg-mmc-green px-4 py-3 text-sm font-semibold text-white shadow-lg transition-transform hover:scale-105 print:hidden"
      >
        <MessageCircle className="h-5 w-5" />
        <span className="hidden sm:inline">WhatsApp Us</span>
      </a>
    </div>
  );
}
