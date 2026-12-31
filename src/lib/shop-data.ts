import type {
  CartItem,
  QuoteResponse,
  ShopPayload,
} from '../types/shop.ts';

export const SHOP_COORDS = {
  lat: 12.3186,
  lng: 76.6238,
};

export const ORDER_STATUS_LABELS: Record<string, string> = {
  placed: 'Order placed',
  confirmed: 'Order confirmed',
  processing: 'Processing',
  quality_check: 'Quality checking',
  ready: 'Ready for dispatch',
  out_for_delivery: 'Out for delivery',
  delivered: 'Delivered',
  cancelled: 'Order cancelled',
  rejected: 'Order rejected',
  delivery_failed: 'Delivery failed',
};

export const ORDER_TIMELINE_STEPS = [
  'placed',
  'confirmed',
  'processing',
  'quality_check',
  'ready',
  'out_for_delivery',
  'delivered',
] as const;

export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  online: 'Online (Razorpay)',
  cod: 'Cash on delivery',
  upi: 'UPI / QR Transfer',
};

export const PAYMENT_STATUS_LABELS: Record<string, string> = {
  pending: 'Payment pending',
  paid: 'Paid via Razorpay',
  failed: 'Payment failed',
  cod_due: 'Pay on delivery',
  upi_pending: 'UPI verification pending',
};

export const formatPaise = (paise: number): string =>
  '₹' +
  (paise / 100).toLocaleString('en-IN', {
    minimumFractionDigits: paise % 100 ? 2 : 0,
    maximumFractionDigits: 2,
  });

export const formatGrams = (grams: number): string =>
  grams >= 1000 ? `${Number((grams / 1000).toFixed(2))} kg` : `${grams} g`;

export const formatItemQty = (item: { grams?: number | null; qty: number; unit?: string }): string =>
  item.grams ? `${formatGrams(item.grams)} × ${item.qty}` : `${item.qty} ${item.unit === 'piece' ? 'pc' : 'item'}`;

export const formatDateTime = (iso?: string | Date | null): string => {
  if (!iso) return '';
  return new Date(iso).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });
};

export const formatDeliveryDate = (ymd: string): string => {
  if (!ymd) return '';
  const [y, m, d] = ymd.split('-').map(Number);
  if (!y || !m || !d) return ymd;
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
};

export function normalizeIndianPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 12 && digits.startsWith('91')) return digits;
  if (digits.length === 11 && digits.startsWith('0')) return `91${digits.slice(1)}`;
  return digits;
}

export function buildWaMeUrl(phone: string, text: string): string {
  const clean = normalizeIndianPhone(phone || '8073765624');
  return `https://wa.me/${clean}?text=${encodeURIComponent(text)}`;
}

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export const WEIGHT_OPTIONS = [
  { grams: 250, label: '250 g' },
  { grams: 500, label: '500 g' },
  { grams: 750, label: '750 g' },
  { grams: 1000, label: '1 kg' },
  { grams: 1500, label: '1.5 kg' },
  { grams: 2000, label: '2 kg' },
  { grams: 3000, label: '3 kg' },
  { grams: 5000, label: '5 kg' },
] as const;

export function buildMapsPinUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${lat},${lng}`)}`;
}

export function buildShopMapsUrl(address: string): string {
  const query = address || 'No. 2599, 3rd Main Road, Valmiki Road, Vontikoppal, Mysore 570002';
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

export function buildUpiDeepLink(
  upiId: string,
  amountPaise: number,
  orderCode: string,
  payeeName = 'Mysore Mutton Center',
): string {
  if (!upiId) return '';
  const am = (amountPaise / 100).toFixed(2);
  return `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(payeeName)}&am=${encodeURIComponent(am)}&cu=INR&tn=${encodeURIComponent(`Order ${orderCode}`)}`;
}

export interface ShopOpenStatus {
  isOpen: boolean;
  label: string;
  detail: string;
}

export function getShopOpenStatus(nowDate: Date = new Date()): ShopOpenStatus {
  // Convert current UTC time to IST (+05:30)
  const ist = new Date(nowDate.getTime() + 5.5 * 60 * 60 * 1000);
  const day = ist.getUTCDay(); // 0 = Sun, 1 = Mon, ... 6 = Sat
  const minutes = ist.getUTCHours() * 60 + ist.getUTCMinutes();

  if (day === 1) {
    return {
      isOpen: false,
      label: 'Closed today (Monday holiday)',
      detail: 'Opens Tuesday at 7:30 AM',
    };
  }

  if (day === 0) {
    const open = 6 * 60 + 30;
    const close = 20 * 60 + 30;
    if (minutes >= open && minutes < close) {
      return {
        isOpen: true,
        label: 'Open now',
        detail: 'Sunday hours: until 8:30 PM',
      };
    }
    return {
      isOpen: false,
      label: minutes < open ? 'Opens today at 6:30 AM' : 'Closed for today',
      detail: minutes < open ? 'Sunday hours: 6:30 AM – 8:30 PM' : 'Closed Monday · Opens Tuesday 7:30 AM',
    };
  }

  // Tuesday–Saturday: 7:30 AM – 9:00 PM
  const open = 7 * 60 + 30;
  const close = 21 * 60;
  if (minutes >= open && minutes < close) {
    return {
      isOpen: true,
      label: 'Open now',
      detail: 'Until 9:00 PM today',
    };
  }
  return {
    isOpen: false,
    label: minutes < open ? 'Opens today at 7:30 AM' : 'Closed for today',
    detail: day === 6 && minutes >= close ? 'Opens Sunday at 6:30 AM' : 'Opens 7:30 AM',
  };
}

export function formatPhoneDisplay(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 10) return `+91 ${digits}`;
  if (digits.length === 12 && digits.startsWith('91')) return `+${digits.slice(0, 2)} ${digits.slice(2)}`;
  return phone;
}

export function getAvailableDates(count = 6): string[] {
  const out: string[] = [];
  const now = new Date();
  // Convert to IST (+05:30)
  const istNow = new Date(now.getTime() + 5.5 * 60 * 60 * 1000);
  const cursor = new Date(Date.UTC(istNow.getUTCFullYear(), istNow.getUTCMonth(), istNow.getUTCDate()));
  while (out.length < count) {
    // Monday (1) is closed holiday
    if (cursor.getUTCDay() !== 1) {
      out.push(cursor.toISOString().slice(0, 10));
    }
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return out;
}

export function effectiveUnitPricePaise(pricePaise: number, offerPercent: number): number {
  if (!offerPercent || offerPercent <= 0) return pricePaise;
  const clamped = Math.min(90, Math.max(0, offerPercent));
  return Math.round((pricePaise * (100 - clamped)) / 100);
}

export function linePricePaise(
  unit: string,
  unitPricePaise: number,
  grams: number | null | undefined,
  qty: number,
): number {
  if (unit === 'kg') {
    const g = grams ?? 500;
    const perUnit = Math.floor((unitPricePaise * g + 500) / 1000);
    return perUnit * qty;
  }
  return unitPricePaise * qty;
}

export const DEFAULT_SHOP_SETTINGS: Record<string, string> = {
  shop_name: 'Mysore Mutton Center',
  tagline: 'Fresh Meat. Quality You Trust.',
  address:
    'No. 2599, D-6, 6/1, 6/A, 3rd Main Road, Valmiki Road, Vontikoppal, Mysore Mahanagar Palike III Circle, Mysore, Karnataka 570002',
  phone: '9945396936',
  whatsapp: '8073765624',
  email: 'mysoremuttoncenter@gmail.com',
  fssai: '21226199000799',
  hours:
    'Tuesday to Saturday: 7:30 AM to 9:00 PM\nSunday: 6:30 AM to 8:30 PM\nMonday: Closed (holiday)',
  delivery_charge_paise: '4000',
  delivery_radius_km: '5',
  free_above_paise: '0',
  min_order_paise: '0',
  min_weight_grams: '1000',
  eta_text: 'Delivery on your chosen date',
  upi_id: '',
};

export const SEED_CATEGORIES = [
  {
    name: 'Fresh Mutton',
    slug: 'fresh-mutton',
    description: 'Everyday cuts for curry, biryani and fry',
    sortOrder: 1,
  },
  {
    name: 'Special Mutton Cuts',
    slug: 'special-cuts',
    description: 'Whole and speciality cuts',
    sortOrder: 2,
  },
];

export const SEED_PRODUCTS = [
  {
    categorySlug: 'fresh-mutton',
    name: 'Regular Mutton',
    slug: 'regular-mutton',
    description: 'Mixed pieces with bone for home curries.',
    unit: 'kg',
    pricePaise: 82000,
    offerPercent: 0,
    featured: true,
    cutKey: 'chops',
    sortOrder: 1,
  },
  {
    categorySlug: 'fresh-mutton',
    name: 'Boneless Mutton',
    slug: 'boneless-mutton',
    description: 'Cleaned boneless pieces.',
    unit: 'kg',
    pricePaise: 125000,
    offerPercent: 0,
    featured: true,
    cutKey: 'leg',
    sortOrder: 2,
  },
  {
    categorySlug: 'fresh-mutton',
    name: 'Curry Cut Mutton',
    slug: 'curry-cut-mutton',
    description: 'Even medium pieces, ready for the pot.',
    unit: 'kg',
    pricePaise: 82000,
    offerPercent: 0,
    featured: true,
    cutKey: 'shoulder',
    sortOrder: 3,
  },
  {
    categorySlug: 'fresh-mutton',
    name: 'Mutton Keema (with bone)',
    slug: 'mutton-keema-with-bone',
    description: 'Fresh mince made with bone.',
    unit: 'kg',
    pricePaise: 82000,
    offerPercent: 0,
    featured: false,
    cutKey: 'shoulder',
    sortOrder: 4,
  },
  {
    categorySlug: 'fresh-mutton',
    name: 'Mutton Keema (without bone)',
    slug: 'mutton-keema-without-bone',
    description: 'Fresh boneless mince.',
    unit: 'kg',
    pricePaise: 125000,
    offerPercent: 0,
    featured: false,
    cutKey: 'leg',
    sortOrder: 5,
  },
  {
    categorySlug: 'fresh-mutton',
    name: 'Mutton Chops',
    slug: 'mutton-chops',
    description: 'Chops with bone.',
    unit: 'kg',
    pricePaise: 82000,
    offerPercent: 0,
    featured: true,
    cutKey: 'chops',
    sortOrder: 6,
  },
  {
    categorySlug: 'fresh-mutton',
    name: 'Mutton Ribs',
    slug: 'mutton-ribs',
    description: 'Rib pieces.',
    unit: 'kg',
    pricePaise: 82000,
    offerPercent: 0,
    featured: false,
    cutKey: 'ribs',
    sortOrder: 7,
  },
  {
    categorySlug: 'fresh-mutton',
    name: 'Boti (1 set)',
    slug: 'boti-1-set',
    description: 'One set of cleaned goat tripe and intestines.',
    unit: 'piece',
    pricePaise: 40000,
    offerPercent: 0,
    featured: false,
    cutKey: 'ribs',
    sortOrder: 8,
  },
  {
    categorySlug: 'fresh-mutton',
    name: 'Mutton Paya (4 legs)',
    slug: 'mutton-paya-4-legs',
    description: 'Four goat legs for paya.',
    unit: 'piece',
    pricePaise: 30000,
    offerPercent: 0,
    featured: false,
    cutKey: 'trotters',
    sortOrder: 9,
  },
  {
    categorySlug: 'special-cuts',
    name: 'Mutton Leg',
    slug: 'mutton-leg',
    description: 'Sold by weight.',
    unit: 'kg',
    pricePaise: 82000,
    offerPercent: 0,
    featured: false,
    cutKey: 'leg',
    sortOrder: 10,
  },
  {
    categorySlug: 'special-cuts',
    name: 'Mutton Shoulder',
    slug: 'mutton-shoulder',
    description: 'Shoulder cut.',
    unit: 'kg',
    pricePaise: 82000,
    offerPercent: 0,
    featured: false,
    cutKey: 'shoulder',
    sortOrder: 11,
  },
  {
    categorySlug: 'special-cuts',
    name: 'Head Meat',
    slug: 'head-meat',
    description: 'Meat from the head.',
    unit: 'kg',
    pricePaise: 32000,
    offerPercent: 0,
    featured: false,
    cutKey: 'head',
    sortOrder: 12,
  },
  {
    categorySlug: 'special-cuts',
    name: 'Mutton Soup Bones',
    slug: 'mutton-soup-bones',
    description: 'Bones for soup and stock.',
    unit: 'kg',
    pricePaise: 40000,
    offerPercent: 0,
    featured: false,
    cutKey: 'trotters',
    sortOrder: 13,
  },
];

export const SEED_AREAS = [
  { pincode: '570001', name: 'Mysore Central / Nazarbad', etaMinutes: 90 },
  { pincode: '570002', name: 'Vontikoppal / Valmiki Road', etaMinutes: 45 },
  { pincode: '570004', name: 'Krishnamurthypuram / Lakshmipuram', etaMinutes: 75 },
  { pincode: '570009', name: 'Saraswathipuram / Kuvempunagar', etaMinutes: 75 },
  { pincode: '570017', name: 'Hebbal / Vijayanagar', etaMinutes: 90 },
  { pincode: '570023', name: 'Kuvempunagar South', etaMinutes: 90 },
];

export const SEED_COUPONS = [
  {
    code: 'MMC50',
    percentOff: 0,
    flatPaise: 5000,
    minOrderPaise: 100000,
    active: true,
  },
];

export function buildInbuiltShopPayload(): ShopPayload {
  const catIdBySlug = new Map(SEED_CATEGORIES.map((c, idx) => [c.slug, idx + 1]));

  return {
    settings: {
      shop_name: DEFAULT_SHOP_SETTINGS.shop_name,
      tagline: DEFAULT_SHOP_SETTINGS.tagline,
      address: DEFAULT_SHOP_SETTINGS.address,
      phone: DEFAULT_SHOP_SETTINGS.phone,
      whatsapp: DEFAULT_SHOP_SETTINGS.whatsapp,
      email: DEFAULT_SHOP_SETTINGS.email,
      fssai: DEFAULT_SHOP_SETTINGS.fssai,
      hours: DEFAULT_SHOP_SETTINGS.hours,
      delivery_charge_paise: Number(DEFAULT_SHOP_SETTINGS.delivery_charge_paise),
      delivery_radius_km: Number(DEFAULT_SHOP_SETTINGS.delivery_radius_km),
      free_above_paise: Number(DEFAULT_SHOP_SETTINGS.free_above_paise),
      min_order_paise: Number(DEFAULT_SHOP_SETTINGS.min_order_paise),
      min_weight_grams: Number(DEFAULT_SHOP_SETTINGS.min_weight_grams),
      eta_text: DEFAULT_SHOP_SETTINGS.eta_text,
      upi_id: DEFAULT_SHOP_SETTINGS.upi_id,
    },
    categories: SEED_CATEGORIES.map((cat, idx) => ({
      id: idx + 1,
      name: cat.name,
      slug: cat.slug,
      description: cat.description,
      sortOrder: cat.sortOrder,
    })),
    products: SEED_PRODUCTS.map((prod, idx) => ({
      id: idx + 1,
      categoryId: catIdBySlug.get(prod.categorySlug) ?? 1,
      name: prod.name,
      slug: prod.slug,
      description: prod.description,
      unit: prod.unit,
      pricePaise: prod.pricePaise,
      priceNow: effectiveUnitPricePaise(prod.pricePaise, prod.offerPercent),
      offerPercent: prod.offerPercent,
      featured: prod.featured,
      inStock: true,
      available: true,
      stock: null,
      cutKey: prod.cutKey,
      imageUrl: '',
    })),
    areas: SEED_AREAS.map((area, idx) => ({
      id: idx + 1,
      pincode: area.pincode,
      name: area.name,
      chargePaise: null,
      etaMinutes: area.etaMinutes,
      active: true,
    })),
    dates: getAvailableDates(6),
    reviews: [],
    payments: {
      cod: true,
      online: false,
      razorpayConfigured: false,
      upi: false,
    },
    whatsappConfigured: false,
  };
}

export function computeLocalQuote(
  shop: ShopPayload,
  input: {
    items: CartItem[];
    fulfilment: 'delivery' | 'pickup';
    pincode?: string;
    couponCode?: string;
    lat?: number | null;
    lng?: number | null;
  },
): QuoteResponse {
  const productMap = new Map(shop.products.map((p) => [p.id, p]));
  const items: QuoteResponse['items'] = [];
  let totalGrams = 0;
  let subtotalPaise = 0;
  const errors: string[] = [];

  for (const item of input.items) {
    const prod = productMap.get(item.productId);
    if (!prod || !prod.available || !prod.inStock) continue;
    const grams = prod.unit === 'kg' ? item.grams ?? 500 : null;
    const qty = Math.max(1, Math.min(50, Math.floor(item.qty || 1)));
    if (prod.unit === 'kg' && grams) {
      totalGrams += grams * qty;
    }
    const lineTotalPaise = linePricePaise(prod.unit, prod.priceNow, grams, qty);
    subtotalPaise += lineTotalPaise;
    items.push({
      productId: prod.id,
      productName: prod.name,
      unit: prod.unit,
      grams,
      qty,
      unitPricePaise: prod.priceNow,
      lineTotalPaise,
    });
  }

  let appliedCoupon = '';
  let couponMessage = '';
  let discountPaise = 0;
  const normalizedCode = (input.couponCode || '').trim().toUpperCase();
  if (normalizedCode) {
    const match = SEED_COUPONS.find((c) => c.active && c.code === normalizedCode);
    if (!match) {
      couponMessage = 'Coupon code will be verified when connected to the shop server.';
    } else if (subtotalPaise < match.minOrderPaise) {
      couponMessage = `Minimum order ${formatPaise(match.minOrderPaise)} required for ${match.code}.`;
    } else {
      appliedCoupon = match.code;
      discountPaise = Math.min(
        subtotalPaise,
        match.flatPaise || Math.round((subtotalPaise * match.percentOff) / 100),
      );
      couponMessage = `Coupon ${match.code} applied.`;
    }
  }

  let areaName = '';
  let etaMinutes: number | null = null;
  let distanceKm: number | null = null;
  let deliveryChargePaise = 0;

  if (input.fulfilment === 'delivery') {
    deliveryChargePaise = shop.settings.delivery_charge_paise;
    const pin = (input.pincode || '').trim();
    if (pin) {
      const area = shop.areas.find((a) => a.active && a.pincode === pin);
      if (area) {
        areaName = area.name;
        etaMinutes = area.etaMinutes;
        if (area.chargePaise !== null) {
          deliveryChargePaise = area.chargePaise;
        }
      }
    }
    if (shop.settings.free_above_paise > 0 && subtotalPaise >= shop.settings.free_above_paise) {
      deliveryChargePaise = 0;
    }
    if (input.lat != null && input.lng != null) {
      distanceKm = Number(
        haversineKm(SHOP_COORDS.lat, SHOP_COORDS.lng, input.lat, input.lng).toFixed(2),
      );
      if (distanceKm > shop.settings.delivery_radius_km) {
        errors.push(
          `Pinned location is ${distanceKm} km away (home delivery is within ${shop.settings.delivery_radius_km} km).`,
        );
      }
    }
    if (totalGrams < shop.settings.min_weight_grams) {
      errors.push(
        `Minimum ${formatGrams(shop.settings.min_weight_grams)} required for home delivery.`,
      );
    }
  }

  const totalPaise = Math.max(0, subtotalPaise - discountPaise + deliveryChargePaise);
  return {
    items,
    totalGrams,
    subtotalPaise,
    discountPaise,
    deliveryChargePaise,
    totalPaise,
    couponCode: appliedCoupon,
    couponMessage,
    areaName,
    etaMinutes,
    distanceKm,
    errors,
  };
}

