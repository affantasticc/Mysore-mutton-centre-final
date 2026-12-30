import { useState, type ReactNode } from 'react';
import {
  MapPin,
  Menu,
  MessageCircle,
  Phone,
  ShoppingBag,
  User,
  X,
} from 'lucide-react';
import { buildWaMeUrl } from '../lib/shop-data.ts';
import type { ShopSettings, UserProfile } from '../types/shop.ts';

interface LayoutProps {
  children: ReactNode;
  settings: ShopSettings;
  cartCount: number;
  currentPath: string;
  user: UserProfile | null;
  onNavigate: (path: string) => void;
}

const NAV_LINKS = [
  { label: 'Shop All', path: '/shop' },
  { label: 'Fresh Mutton', path: '/fresh-mutton' },
  { label: 'Special Cuts', path: '/special-cuts' },
  { label: 'Track Order', path: '/track' },
];

export function Layout({
  children,
  settings,
  cartCount,
  currentPath,
  user,
  onNavigate,
}: LayoutProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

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

      <div className="bg-mmc-deep px-4 py-1.5 text-center text-xs text-mmc-cream">
        <span>Serving Mysore since 2001</span>
        <span className="mx-2 opacity-60">|</span>
        <span>Tuesday–Sunday fresh cuts</span>
        <span className="mx-2 opacity-60">|</span>
        <a href={`tel:+91${settings.phone}`} className="underline hover:text-white">
          Call {settings.phone}
        </a>
      </div>

      <header className="sticky top-0 z-40 border-b-4 border-mmc-red bg-mmc-cream/95 backdrop-blur-sm">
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
              const active = currentPath === link.path;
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
              onClick={() => handleLink('/cart')}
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
              {NAV_LINKS.map((link) => (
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

      <footer className="mt-16 border-t-4 border-mmc-red bg-mmc-deep text-mmc-cream">
        <div className="mx-auto grid max-w-[1180px] gap-8 px-4 py-12 sm:px-6 md:grid-cols-3">
          <div>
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
                <p className="text-xs text-mmc-cream/80">{settings.tagline}</p>
              </div>
            </div>
            <p className="mt-4 flex items-start gap-2 text-sm text-mmc-cream/85">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{settings.address}</span>
            </p>
            <p className="mt-2 text-xs text-mmc-cream/75 tabular-nums">
              FSSAI License: {settings.fssai}
            </p>
          </div>

          <div>
            <h3 className="text-sm font-semibold uppercase tracking-wider text-white">
              Shop Hours &amp; Contact
            </h3>
            <p className="mt-3 whitespace-pre-line text-sm text-mmc-cream/85 leading-relaxed">
              {settings.hours}
            </p>
            <div className="mt-4 space-y-1.5 text-sm">
              <a
                href={`tel:+91${settings.phone}`}
                className="flex items-center gap-2 text-white hover:underline"
              >
                <Phone className="h-4 w-4" /> +91 {settings.phone}
              </a>
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 text-white hover:underline"
              >
                <MessageCircle className="h-4 w-4" /> WhatsApp: +91 {settings.whatsapp}
              </a>
              <a
                href={`mailto:${settings.email}`}
                className="block text-mmc-cream/85 hover:text-white hover:underline"
              >
                {settings.email}
              </a>
            </div>
          </div>

          <div>
            <h3 className="text-sm font-semibold uppercase tracking-wider text-white">
              Quick Links &amp; Policies
            </h3>
            <ul className="mt-3 grid grid-cols-2 gap-y-2 text-sm text-mmc-cream/85">
              {[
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
          © {new Date().getFullYear()} {settings.shop_name}. Serving Mysore with fresh quality meat since 2001.
        </div>
      </footer>

      <a
        href={whatsappUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Chat on WhatsApp"
        className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 rounded-full bg-mmc-green px-4 py-3 text-sm font-semibold text-white shadow-lg transition-transform hover:scale-105"
      >
        <MessageCircle className="h-5 w-5" />
        <span className="hidden sm:inline">WhatsApp Us</span>
      </a>
    </div>
  );
}
