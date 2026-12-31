import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { Loader2 } from 'lucide-react';
import { CartDrawer } from './components/CartDrawer.tsx';
import { Layout } from './components/Layout.tsx';
import { auth, authFetch } from './lib/firebase.ts';
import { DEFAULT_SHOP_SETTINGS } from './lib/shop-data.ts';
import { AdminPage } from './pages/AdminPage.tsx';
import { CartPage } from './pages/CartPage.tsx';
import { CheckoutPage } from './pages/CheckoutPage.tsx';
import { HomePage } from './pages/HomePage.tsx';
import { OrderPage } from './pages/OrderPage.tsx';
import { ShopPage } from './pages/ShopPage.tsx';
import {
  AccountPage,
  InfoPage,
  TrackPage,
} from './pages/TrackAndAccountPages.tsx';
import type {
  AccountOrderSummary,
  CartItem,
  OrderItem,
  OrderRecord,
  ShopPayload,
  UserProfile,
} from './types/shop.ts';

const CART_STORAGE_KEY = 'mmc_cart_v1';
const ORDER_TOKENS_KEY = 'mmc_order_tokens_v1';

function readStoredCart(): CartItem[] {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function readOrderTokens(): Record<string, string> {
  try {
    const raw = localStorage.getItem(ORDER_TOKENS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, string>) : {};
  } catch {
    return {};
  }
}

function saveOrderToken(code: string, token: string) {
  try {
    const current = readOrderTokens();
    current[code.toUpperCase()] = token;
    localStorage.setItem(ORDER_TOKENS_KEY, JSON.stringify(current));
  } catch {
    // Ignore storage quota errors
  }
}

export default function App() {
  const [locationUrl, setLocationUrl] = useState(() => ({
    pathname: window.location.pathname,
    search: window.location.search,
  }));
  const [shop, setShop] = useState<ShopPayload | null>(null);
  const [loadError, setLoadError] = useState('');
  const [loadingShop, setLoadingShop] = useState(true);
  const [cart, setCart] = useState<CartItem[]>(readStoredCart);
  const [couponCode, setCouponCode] = useState('');
  const [user, setUser] = useState<UserProfile | null>(null);
  const [userOrders, setUserOrders] = useState<AccountOrderSummary[]>([]);
  const [authLoading, setAuthLoading] = useState(true);
  const [autoPayOrderCode, setAutoPayOrderCode] = useState<string | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [toast, setToast] = useState('');

  const navigate = useCallback((to: string) => {
    window.history.pushState({}, '', to);
    const parsed = new URL(to, window.location.origin);
    setLocationUrl({ pathname: parsed.pathname, search: parsed.search });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onPop = () => {
      setLocationUrl({
        pathname: window.location.pathname,
        search: window.location.search,
      });
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage error
    }
  }, [cart]);

  const fetchShop = useCallback(async (attempt = 0) => {
    setLoadingShop(true);
    try {
      const res = await fetch('/api/shop', { cache: 'no-store' });
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        if (attempt < 1) {
          await new Promise((r) => setTimeout(r, 1200));
          return fetchShop(attempt + 1);
        }
        setLoadError(
          res.ok
            ? 'Shop API is unreachable (the app may be running as a static site without its Node.js backend).'
            : `Shop server returned an unexpected response (HTTP ${res.status}).`,
        );
        setLoadingShop(false);
        return;
      }

      const data = await res.json();
      if (!res.ok) {
        if (res.status >= 500 && attempt < 1) {
          await new Promise((r) => setTimeout(r, 1200));
          return fetchShop(attempt + 1);
        }
        setLoadError(data?.error || 'Could not load Mysore Mutton Center.');
        setLoadingShop(false);
        return;
      }
      setShop(data);
      setLoadError('');
      setLoadingShop(false);
    } catch {
      if (attempt < 1) {
        await new Promise((r) => setTimeout(r, 1200));
        return fetchShop(attempt + 1);
      }
      setLoadError('Network error while connecting to the shop. Please try again.');
      setLoadingShop(false);
    }
  }, []);

  useEffect(() => {
    fetchShop();
  }, [fetchShop]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        setUser(null);
        setUserOrders([]);
        setAuthLoading(false);
        return;
      }
      try {
        const res = await authFetch('/api/me');
        if (res.ok) {
          const data = await res.json();
          setUser(data.user);
          setUserOrders(data.orders || []);
        }
      } catch {
        // Ignore transient profile sync errors
      } finally {
        setAuthLoading(false);
      }
    });
    return () => unsub();
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2200);
  };

  const addToCart = (incoming: CartItem) => {
    setCart((prev) => {
      const idx = prev.findIndex(
        (i) => i.productId === incoming.productId && (i.grams ?? null) === (incoming.grams ?? null),
      );
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], qty: Math.min(50, next[idx].qty + incoming.qty) };
        return next;
      }
      return [...prev, incoming];
    });
    setCartOpen(true);
    showToast('Added to bag');
  };

  const buyNow = (incoming: CartItem) => {
    setCart((prev) => {
      const idx = prev.findIndex(
        (i) => i.productId === incoming.productId && (i.grams ?? null) === (incoming.grams ?? null),
      );
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], qty: Math.min(50, next[idx].qty + incoming.qty) };
        return next;
      }
      return [...prev, incoming];
    });
    navigate('/checkout');
  };

  const updateCartQty = (idx: number, qty: number) => {
    setCart((prev) => prev.map((item, i) => (i === idx ? { ...item, qty } : item)));
  };

  const updateCartQtyDelta = (idx: number, delta: number) => {
    setCart((prev) => {
      const item = prev[idx];
      if (!item) return prev;
      const nextQty = item.qty + delta;
      if (nextQty <= 0) return prev.filter((_, i) => i !== idx);
      return prev.map((it, i) => (i === idx ? { ...it, qty: Math.min(50, nextQty) } : it));
    });
  };

  const updateCartGrams = (idx: number, grams: number) => {
    setCart((prev) => prev.map((item, i) => (i === idx ? { ...item, grams } : item)));
  };

  const removeCartItem = (idx: number) => {
    setCart((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleReorder = (items: OrderItem[]) => {
    if (!shop) return;
    const validIds = new Set(shop.products.filter((p) => p.inStock && p.available).map((p) => p.id));
    const reAdded: CartItem[] = [];
    for (const item of items) {
      if (item.productId && validIds.has(item.productId)) {
        reAdded.push({
          productId: item.productId,
          grams: item.grams ?? null,
          qty: item.qty,
        });
      }
    }
    if (reAdded.length === 0) {
      showToast('Those cuts are currently out of stock');
      return;
    }
    setCart(reAdded);
    setCartOpen(true);
    showToast(`Added ${reAdded.length} ${reAdded.length === 1 ? 'cut' : 'cuts'} to your bag`);
  };

  const handleOrderCreated = (order: OrderRecord, autoPayOnline: boolean) => {
    if (order.orderToken) {
      saveOrderToken(order.code, order.orderToken);
    }
    setCart([]);
    setCouponCode('');
    setAutoPayOrderCode(autoPayOnline ? order.code : null);
    navigate(`/order/${order.code}`);
  };

  const handleFoundOrder = (order: OrderRecord) => {
    if (order.orderToken) {
      saveOrderToken(order.code, order.orderToken);
    }
    navigate(`/order/${order.code}`);
  };

  const cartCount = cart.reduce((sum, i) => sum + i.qty, 0);
  const path = locationUrl.pathname;
  const searchParams = new URLSearchParams(locationUrl.search);

  const fallbackSettings = {
    shop_name: DEFAULT_SHOP_SETTINGS.shop_name,
    tagline: DEFAULT_SHOP_SETTINGS.tagline,
    address: DEFAULT_SHOP_SETTINGS.address,
    phone: DEFAULT_SHOP_SETTINGS.phone,
    whatsapp: DEFAULT_SHOP_SETTINGS.whatsapp,
    email: DEFAULT_SHOP_SETTINGS.email,
    fssai: DEFAULT_SHOP_SETTINGS.fssai,
    hours: DEFAULT_SHOP_SETTINGS.hours,
    delivery_charge_paise: 4000,
    delivery_radius_km: 5,
    free_above_paise: 0,
    min_order_paise: 0,
    min_weight_grams: 1000,
    eta_text: DEFAULT_SHOP_SETTINGS.eta_text,
    upi_id: '',
  };

  let content = (
    <div className="mx-auto max-w-[600px] px-4 py-20 text-center text-mmc-mute">
      <Loader2 className="mx-auto h-7 w-7 animate-spin text-mmc-red" />
      <p className="mt-3 text-sm">Loading fresh cuts...</p>
    </div>
  );

  if (loadError && !loadingShop) {
    content = (
      <div className="mx-auto max-w-[540px] px-4 py-20 text-center">
        <h1 className="text-2xl font-bold text-mmc-deep">Could not load shop</h1>
        <p className="mt-2 text-sm text-mmc-mute">{loadError}</p>
        <button
          type="button"
          onClick={() => fetchShop(0)}
          className="mt-5 rounded-lg bg-mmc-red px-5 py-2.5 text-sm font-semibold text-white cursor-pointer"
        >
          Retry
        </button>
      </div>
    );
  } else if (shop) {
    const orderMatch = path.match(/^\/order\/([A-Za-z0-9-]+)$/);
    if (orderMatch) {
      const code = orderMatch[1].toUpperCase();
      const tokens = readOrderTokens();
      content = (
        <OrderPage
          code={code}
          orderToken={tokens[code]}
          autoPay={autoPayOrderCode === code}
          shop={shop}
          onNavigate={navigate}
          onReorder={handleReorder}
        />
      );
    } else if (path === '/shop') {
      content = (
        <ShopPage
          shop={shop}
          initialQuery={searchParams.get('q') || ''}
          onNavigate={navigate}
          onAdd={addToCart}
          onBuyNow={buyNow}
        />
      );
    } else if (path === '/fresh-mutton' || path === '/special-cuts') {
      content = (
        <ShopPage
          shop={shop}
          categorySlug={path.slice(1)}
          onNavigate={navigate}
          onAdd={addToCart}
          onBuyNow={buyNow}
        />
      );
    } else if (path === '/offers') {
      content = (
        <ShopPage
          shop={shop}
          onlyOffers
          onNavigate={navigate}
          onAdd={addToCart}
          onBuyNow={buyNow}
        />
      );
    } else if (path === '/cart') {
      content = (
        <CartPage
          shop={shop}
          cart={cart}
          couponCode={couponCode}
          onSetCoupon={setCouponCode}
          onUpdateQty={updateCartQty}
          onUpdateGrams={updateCartGrams}
          onRemoveItem={removeCartItem}
          onNavigate={navigate}
        />
      );
    } else if (path === '/checkout') {
      content = (
        <CheckoutPage
          shop={shop}
          cart={cart}
          couponCode={couponCode}
          user={user}
          onOrderCreated={handleOrderCreated}
          onNavigate={navigate}
        />
      );
    } else if (path === '/track') {
      content = <TrackPage onFoundOrder={handleFoundOrder} />;
    } else if (path === '/account' || path === '/login') {
      content = (
        <AccountPage
          user={user}
          orders={userOrders}
          authLoading={authLoading}
          onProfileUpdated={setUser}
          onOpenOrder={(code, token) => {
            saveOrderToken(code, token);
            navigate(`/order/${code}`);
          }}
          onReorder={handleReorder}
          onNavigate={navigate}
        />
      );
    } else if (path === '/admin') {
      content = <AdminPage user={user} onCatalogUpdated={fetchShop} />;
    } else if (
      path === '/about' ||
      path === '/contact' ||
      path === '/privacy' ||
      path === '/terms' ||
      path === '/refunds'
    ) {
      content = (
        <InfoPage
          page={path.slice(1) as 'about' | 'contact' | 'privacy' | 'terms' | 'refunds'}
          shop={shop}
        />
      );
    } else {
      content = (
        <HomePage
          shop={shop}
          onNavigate={navigate}
          onAdd={addToCart}
          onBuyNow={buyNow}
        />
      );
    }
  }

  return (
    <Layout
      settings={shop?.settings || fallbackSettings}
      cartCount={cartCount}
      currentPath={path}
      user={user}
      onNavigate={navigate}
      onOpenCart={() => setCartOpen(true)}
    >
      {content}
      {shop && (
        <CartDrawer
          open={cartOpen}
          onClose={() => setCartOpen(false)}
          cart={cart}
          products={shop.products}
          settings={shop.settings}
          onUpdateQty={updateCartQtyDelta}
          onUpdateGrams={updateCartGrams}
          onRemove={removeCartItem}
          onNavigate={navigate}
        />
      )}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-lg bg-mmc-deep px-4 py-2.5 text-sm font-medium text-white shadow-lg print:hidden"
        >
          {toast}
        </div>
      )}
    </Layout>
  );
}
