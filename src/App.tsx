import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { CartDrawer } from './components/CartDrawer.tsx';
import { Layout } from './components/Layout.tsx';
import { auth } from './lib/firebase.ts';
import {
  fetchUserOrdersFromFirestore,
  getOrSyncUserProfile,
  loadDynamicShopData,
} from './lib/firestore-service.ts';
import { buildInbuiltShopPayload } from './lib/shop-data.ts';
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
  const [shop, setShop] = useState<ShopPayload>(() => buildInbuiltShopPayload());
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

  const fetchShop = useCallback(async () => {
    const base = buildInbuiltShopPayload();
    const merged = await loadDynamicShopData(base);
    setShop(merged);

    // Optionally check server-side Razorpay / WhatsApp flags without blocking
    try {
      const res = await fetch('/api/shop', { cache: 'no-store' });
      const contentType = res.headers.get('content-type') || '';
      if (res.ok && contentType.includes('application/json')) {
        const data = (await res.json()) as Partial<ShopPayload>;
        if (data.payments || typeof data.whatsappConfigured === 'boolean') {
          setShop((prev) => ({
            ...prev,
            payments: {
              ...prev.payments,
              ...(data.payments || {}),
              upi: prev.payments.upi || Boolean(data.payments?.upi),
            },
            whatsappConfigured: Boolean(data.whatsappConfigured),
          }));
        }
      }
    } catch {
      // Optional backend flags unavailable; Firestore storefront stays live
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
        const profile = await getOrSyncUserProfile(fbUser);
        setUser(profile);
        const orders = await fetchUserOrdersFromFirestore(fbUser.uid);
        setUserOrders(orders);
      } catch (err) {
        console.error('Auth/Firestore profile sync error:', err);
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
    if (auth.currentUser) {
      void fetchUserOrdersFromFirestore(auth.currentUser.uid)
        .then(setUserOrders)
        .catch(() => {});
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

  let content = (
    <HomePage
      shop={shop}
      onNavigate={navigate}
      onAdd={addToCart}
      onBuyNow={buyNow}
    />
  );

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
    content = <AdminPage user={user} shop={shop} onCatalogUpdated={fetchShop} />;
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
  }

  return (
    <Layout
      settings={shop.settings}
      cartCount={cartCount}
      currentPath={path}
      user={user}
      onNavigate={navigate}
      onOpenCart={() => setCartOpen(true)}
    >
      {content}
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
