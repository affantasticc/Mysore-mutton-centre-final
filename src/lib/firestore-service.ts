import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
} from './firebase.ts';
import {
  buildUpiDeepLink,
  buildWaMeUrl,
  computeLocalQuote,
  effectiveUnitPricePaise,
  formatGrams,
  formatPaise,
} from './shop-data.ts';
import type {
  AccountOrderSummary,
  AdminCoupon,
  CartItem,
  CustomerReview,
  OrderHistoryEntry,
  OrderItem,
  OrderRecord,
  ServiceArea,
  ShopPayload,
  ShopProduct,
  ShopSettings,
  UserProfile,
} from '../types/shop.ts';

const ADMIN_EMAILS = new Set([
  'naveenmzma@gmail.com',
  'mysoremuttoncenter@gmail.com',
]);

export function isConfiguredAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  return ADMIN_EMAILS.has(email.trim().toLowerCase());
}

function toIsoString(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

function cleanStr(val: unknown, maxLen: number): string {
  return String(val ?? '').trim().slice(0, maxLen);
}

function generateClientOrderCode(): string {
  const ist = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
  const yy = String(ist.getUTCFullYear()).slice(-2);
  const mm = String(ist.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(ist.getUTCDate()).padStart(2, '0');
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 5; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `MMC-${yy}${mm}${dd}-${suffix}`;
}

function buildOrderWhatsAppText(order: {
  code: string;
  customerName: string;
  customerPhone: string;
  fulfilment: string;
  deliveryDate: string;
  expectedEta: string;
  address: string;
  area: string;
  pincode: string;
  landmark: string;
  items: OrderItem[];
  totalPaise: number;
  paymentMethod: string;
  paymentStatus: string;
}): string {
  const lines = [
    `*Mysore Mutton Center — Order ${order.code}*`,
    `Name: ${order.customerName}`,
    `Phone: ${order.customerPhone}`,
    `Type: ${order.fulfilment === 'pickup' ? 'Store Pickup' : 'Home Delivery'}`,
    `Date: ${order.deliveryDate}${order.expectedEta ? ` (${order.expectedEta})` : ''}`,
  ];
  if (order.fulfilment === 'delivery' && order.address) {
    lines.push(
      `Address: ${[order.address, order.area, order.pincode, order.landmark].filter(Boolean).join(', ')}`,
    );
  }
  lines.push('', '*Items:*');
  for (const item of order.items) {
    const qtyLabel = item.grams ? `${formatGrams(item.grams)} x ${item.qty}` : `${item.qty} pc`;
    lines.push(`• ${item.productName} (${qtyLabel}) — ${formatPaise(item.lineTotalPaise)}`);
  }
  lines.push(
    '',
    `Total: *${formatPaise(order.totalPaise)}*`,
    `Payment: ${order.paymentMethod.toUpperCase()} (${order.paymentStatus.replace(/_/g, ' ')})`,
  );
  return lines.join('\n');
}

function mapDocToOrderRecord(
  id: string,
  data: Record<string, unknown>,
  history: OrderHistoryEntry[],
  shopSettings: ShopSettings,
): OrderRecord {
  const items = Array.isArray(data['items']) ? (data['items'] as OrderItem[]) : [];
  const code = String(data['code'] || id);
  const paymentMethod = (data['paymentMethod'] || 'cod') as 'online' | 'cod' | 'upi';
  const totalPaise = Number(data['totalPaise'] || 0);
  const customerPhone = String(data['customerPhone'] || '');
  const customerWhatsapp = String(data['customerWhatsapp'] || customerPhone);
  const fulfilment = (data['fulfilment'] || 'delivery') as 'delivery' | 'pickup';
  const deliveryDate = String(data['deliveryDate'] || '');
  const expectedEta = String(data['expectedEta'] || '');
  const address = String(data['address'] || '');
  const area = String(data['area'] || '');
  const pincode = String(data['pincode'] || '');
  const landmark = String(data['landmark'] || '');
  const paymentStatus = String(data['paymentStatus'] || 'pending');
  const customerName = String(data['customerName'] || '');

  const summary = buildOrderWhatsAppText({
    code,
    customerName,
    customerPhone,
    fulfilment,
    deliveryDate,
    expectedEta,
    address,
    area,
    pincode,
    landmark,
    items,
    totalPaise,
    paymentMethod,
    paymentStatus,
  });

  return {
    id: 0,
    code,
    fulfilment,
    customerName,
    customerPhone,
    customerWhatsapp,
    customerEmail: String(data['customerEmail'] || ''),
    address,
    area,
    pincode,
    landmark,
    latitude: null,
    longitude: null,
    instructions: String(data['instructions'] || ''),
    distanceKm: null,
    deliveryDate,
    expectedEta,
    paymentMethod,
    paymentStatus,
    status: String(data['status'] || 'placed'),
    subtotalPaise: Number(data['subtotalPaise'] || 0),
    discountPaise: Number(data['discountPaise'] || 0),
    deliveryChargePaise: Number(data['deliveryChargePaise'] || 0),
    totalPaise,
    couponCode: String(data['couponCode'] || ''),
    razorpayOrderId: String(data['razorpayOrderId'] || ''),
    razorpayPaymentId: String(data['razorpayPaymentId'] || ''),
    upiReference: String(data['upiReference'] || ''),
    upiLink:
      paymentMethod === 'upi' && shopSettings.upi_id
        ? buildUpiDeepLink(shopSettings.upi_id, totalPaise, code, shopSettings.shop_name)
        : '',
    hasReview: Boolean(data['hasReview']),
    whatsappCustomerStatus: String(data['whatsappCustomerStatus'] || 'not_sent'),
    whatsappCustomerDetail: String(data['whatsappCustomerDetail'] || ''),
    whatsappShopStatus: String(data['whatsappShopStatus'] || 'not_sent'),
    whatsappShopDetail: String(data['whatsappShopDetail'] || ''),
    whatsappShopUrl: buildWaMeUrl(shopSettings.whatsapp || '8073765624', summary),
    whatsappCustomerUrl: buildWaMeUrl(customerWhatsapp || customerPhone, summary),
    createdAt: toIsoString(data['createdAt']),
    updatedAt: toIsoString(data['updatedAt']),
    items,
    history,
  };
}

// =========================================================================
// PUBLIC DYNAMIC OVERLAYS (Merged onto inbuilt static catalog)
// =========================================================================

export async function loadDynamicShopData(base: ShopPayload): Promise<ShopPayload> {
  const mergedSettings: ShopSettings = { ...base.settings };
  const productMap = new Map<number, ShopProduct>(base.products.map((p) => [p.id, p]));
  const areaMap = new Map<string, ServiceArea>(base.areas.map((a) => [a.pincode, a]));
  let reviews: CustomerReview[] = [];

  try {
    const [settingsSnap, productsSnap, areasSnap, reviewsSnap] = await Promise.all([
      getDoc(doc(db, 'settings', 'shop')).catch(() => null),
      getDocs(query(collection(db, 'products'), limit(100))).catch(() => null),
      getDocs(query(collection(db, 'areas'), limit(50))).catch(() => null),
      getDocs(
        query(collection(db, 'reviews'), where('approved', '==', true), limit(20)),
      ).catch(() => null),
    ]);

    if (settingsSnap?.exists()) {
      const s = settingsSnap.data();
      if (typeof s['shop_name'] === 'string' && s['shop_name']) mergedSettings.shop_name = s['shop_name'];
      if (typeof s['tagline'] === 'string' && s['tagline']) mergedSettings.tagline = s['tagline'];
      if (typeof s['address'] === 'string' && s['address']) mergedSettings.address = s['address'];
      if (typeof s['phone'] === 'string' && s['phone']) mergedSettings.phone = s['phone'];
      if (typeof s['whatsapp'] === 'string' && s['whatsapp']) mergedSettings.whatsapp = s['whatsapp'];
      if (typeof s['email'] === 'string' && s['email']) mergedSettings.email = s['email'];
      if (typeof s['fssai'] === 'string' && s['fssai']) mergedSettings.fssai = s['fssai'];
      if (typeof s['hours'] === 'string' && s['hours']) mergedSettings.hours = s['hours'];
      if (typeof s['eta_text'] === 'string' && s['eta_text']) mergedSettings.eta_text = s['eta_text'];
      if (typeof s['upi_id'] === 'string') mergedSettings.upi_id = s['upi_id'];
      if (typeof s['delivery_charge_paise'] === 'number') {
        mergedSettings.delivery_charge_paise = s['delivery_charge_paise'];
      }
      if (typeof s['delivery_radius_km'] === 'number') {
        mergedSettings.delivery_radius_km = s['delivery_radius_km'];
      }
      if (typeof s['free_above_paise'] === 'number') {
        mergedSettings.free_above_paise = s['free_above_paise'];
      }
      if (typeof s['min_order_paise'] === 'number') {
        mergedSettings.min_order_paise = s['min_order_paise'];
      }
      if (typeof s['min_weight_grams'] === 'number') {
        mergedSettings.min_weight_grams = s['min_weight_grams'];
      }
    }

    if (productsSnap) {
      productsSnap.forEach((docSnap) => {
        const d = docSnap.data();
        const id = Number(d['id']);
        if (!Number.isFinite(id) || id < 1) return;
        const pricePaise = Number(d['pricePaise'] || 0);
        const offerPercent = Number(d['offerPercent'] || 0);
        productMap.set(id, {
          id,
          categoryId: Number(d['categoryId'] || 1),
          name: String(d['name'] || ''),
          slug: String(d['slug'] || `cut-${id}`),
          description: String(d['description'] || ''),
          unit: d['unit'] === 'piece' ? 'piece' : 'kg',
          pricePaise,
          priceNow: effectiveUnitPricePaise(pricePaise, offerPercent),
          offerPercent,
          featured: Boolean(d['featured']),
          inStock: Boolean(d['inStock']),
          available: Boolean(d['available']),
          stock: null,
          cutKey: String(d['cutKey'] || 'chops'),
          imageUrl: String(d['imageUrl'] || ''),
        });
      });
    }

    if (areasSnap) {
      areasSnap.forEach((docSnap) => {
        const d = docSnap.data();
        const pincode = String(d['pincode'] || docSnap.id);
        areaMap.set(pincode, {
          id: Number(d['id'] || areaMap.size + 1),
          pincode,
          name: String(d['name'] || ''),
          chargePaise: d['useDefaultCharge'] ? null : Number(d['chargePaise'] ?? 0),
          etaMinutes: Number(d['etaMinutes'] || 90),
          active: Boolean(d['active']),
        });
      });
    }

    if (reviewsSnap) {
      reviews = reviewsSnap.docs.map((docSnap, idx) => {
        const d = docSnap.data();
        return {
          id: idx + 1,
          orderId: null,
          customerName: String(d['customerName'] || 'Customer'),
          rating: Number(d['rating'] || 5),
          comment: String(d['comment'] || ''),
          approved: true,
          createdAt: toIsoString(d['createdAt']),
        };
      });
    }
  } catch (error) {
    console.warn('Dynamic Firestore catalog load skipped:', error);
  }

  return {
    ...base,
    settings: mergedSettings,
    products: Array.from(productMap.values()).filter((p) => p.available),
    areas: Array.from(areaMap.values()).filter((a) => a.active),
    reviews,
    payments: {
      ...base.payments,
      upi: Boolean(mergedSettings.upi_id),
    },
  };
}

export async function lookupCouponFromFirestore(code: string): Promise<AdminCoupon | null> {
  const normalized = code.trim().toUpperCase();
  if (!normalized || !/^[A-Z0-9_-]{2,32}$/.test(normalized)) return null;
  try {
    const snap = await getDoc(doc(db, 'coupons', normalized));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      id: 0,
      code: String(d['code'] || normalized),
      percentOff: Number(d['percentOff'] || 0),
      flatPaise: Number(d['flatPaise'] || 0),
      minOrderPaise: Number(d['minOrderPaise'] || 0),
      active: Boolean(d['active']),
      createdAt: toIsoString(d['createdAt']),
    };
  } catch {
    return null;
  }
}

// =========================================================================
// AUTH USER PROFILE
// =========================================================================

export async function getOrSyncUserProfile(fbUser: User): Promise<UserProfile> {
  const path = `users/${fbUser.uid}`;
  try {
    const ref = doc(db, 'users', fbUser.uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const d = snap.data();
      return {
        uid: fbUser.uid,
        email: String(d['email'] || fbUser.email || ''),
        name: String(d['name'] || fbUser.displayName || ''),
        phone: String(d['phone'] || ''),
        whatsapp: String(d['whatsapp'] || ''),
        address: String(d['address'] || ''),
        area: String(d['area'] || ''),
        pincode: String(d['pincode'] || ''),
        landmark: String(d['landmark'] || ''),
        isAdmin: isConfiguredAdminEmail(fbUser.email),
      };
    }

    const payload = {
      uid: fbUser.uid,
      email: cleanStr(fbUser.email, 180),
      name: cleanStr(fbUser.displayName, 120),
      phone: '',
      whatsapp: '',
      address: '',
      area: '',
      pincode: '',
      landmark: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, payload);
    return {
      uid: fbUser.uid,
      email: payload.email,
      name: payload.name,
      phone: '',
      whatsapp: '',
      address: '',
      area: '',
      pincode: '',
      landmark: '',
      isAdmin: isConfiguredAdminEmail(fbUser.email),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveUserProfile(
  uid: string,
  profile: {
    name: string;
    phone: string;
    whatsapp: string;
    address: string;
    area: string;
    pincode: string;
    landmark: string;
    email?: string;
  },
): Promise<UserProfile> {
  const path = `users/${uid}`;
  try {
    const ref = doc(db, 'users', uid);
    const email = cleanStr(profile.email || auth.currentUser?.email || '', 180);
    await updateDoc(ref, {
      name: cleanStr(profile.name, 120),
      phone: cleanStr(profile.phone, 20),
      whatsapp: cleanStr(profile.whatsapp, 20),
      address: cleanStr(profile.address, 400),
      area: cleanStr(profile.area, 120),
      pincode: cleanStr(profile.pincode, 10),
      landmark: cleanStr(profile.landmark, 180),
      email,
      updatedAt: serverTimestamp(),
    });
    return {
      uid,
      email,
      name: cleanStr(profile.name, 120),
      phone: cleanStr(profile.phone, 20),
      whatsapp: cleanStr(profile.whatsapp, 20),
      address: cleanStr(profile.address, 400),
      area: cleanStr(profile.area, 120),
      pincode: cleanStr(profile.pincode, 10),
      landmark: cleanStr(profile.landmark, 180),
      isAdmin: isConfiguredAdminEmail(email),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// =========================================================================
// ORDERS (Firestore dynamic store — strict owner/admin access)
// =========================================================================

export async function createOrderInFirestore(
  shop: ShopPayload,
  input: {
    items: CartItem[];
    fulfilment: 'delivery' | 'pickup';
    customerName: string;
    customerPhone: string;
    customerWhatsapp: string;
    customerEmail: string;
    address: string;
    area: string;
    pincode: string;
    landmark: string;
    instructions: string;
    deliveryDate: string;
    paymentMethod: 'online' | 'cod' | 'upi';
    couponCode: string;
    lat?: number | null;
    lng?: number | null;
  },
): Promise<OrderRecord> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in with Google to place and save your order.');
  }

  const quote = computeLocalQuote(shop, {
    items: input.items,
    fulfilment: input.fulfilment,
    pincode: input.pincode,
    couponCode: input.couponCode,
    lat: input.lat ?? null,
    lng: input.lng ?? null,
  });

  if (quote.items.length === 0) {
    throw new Error('Your bag has no available cuts.');
  }
  if (quote.errors.length > 0) {
    throw new Error(quote.errors[0]);
  }

  // Re-verify coupon dynamically against Firestore if provided
  let couponCode = quote.couponCode;
  let discountPaise = quote.discountPaise;
  const requestedCode = cleanStr(input.couponCode, 32).toUpperCase();
  if (requestedCode) {
    const dbCoupon = await lookupCouponFromFirestore(requestedCode);
    if (dbCoupon && dbCoupon.active && quote.subtotalPaise >= dbCoupon.minOrderPaise) {
      couponCode = dbCoupon.code;
      discountPaise = Math.min(
        quote.subtotalPaise,
        dbCoupon.flatPaise || Math.round((quote.subtotalPaise * dbCoupon.percentOff) / 100),
      );
    }
  }

  const totalPaise = Math.max(0, quote.subtotalPaise - discountPaise + quote.deliveryChargePaise);
  const code = generateClientOrderCode();
  const paymentStatus =
    input.paymentMethod === 'cod'
      ? 'cod_due'
      : input.paymentMethod === 'upi'
        ? 'upi_pending'
        : 'pending';
  const expectedEta =
    input.fulfilment === 'pickup'
      ? 'Ready for store pickup'
      : quote.etaMinutes
        ? `Estimated ${quote.etaMinutes} mins`
        : shop.settings.eta_text;

  const orderItemsData: OrderItem[] = quote.items.slice(0, 25).map((item, idx) => ({
    id: idx + 1,
    productId: item.productId,
    productName: cleanStr(item.productName, 120),
    unit: item.unit,
    grams: item.grams,
    qty: item.qty,
    unitPricePaise: item.unitPricePaise,
    lineTotalPaise: item.lineTotalPaise,
  }));

  const orderDocData = {
    code,
    userId: user.uid,
    fulfilment: input.fulfilment,
    customerName: cleanStr(input.customerName, 120),
    customerPhone: cleanStr(input.customerPhone, 20),
    customerWhatsapp: cleanStr(input.customerWhatsapp || input.customerPhone, 20),
    customerEmail: cleanStr(input.customerEmail || user.email || '', 180),
    address: input.fulfilment === 'delivery' ? cleanStr(input.address, 400) : '',
    area: input.fulfilment === 'delivery' ? cleanStr(input.area || quote.areaName, 120) : '',
    pincode: input.fulfilment === 'delivery' ? cleanStr(input.pincode, 10) : '',
    landmark: cleanStr(input.landmark, 180),
    instructions: cleanStr(input.instructions, 400),
    deliveryDate: cleanStr(input.deliveryDate, 20),
    expectedEta: cleanStr(expectedEta, 120),
    paymentMethod: input.paymentMethod,
    paymentStatus,
    status: 'placed',
    subtotalPaise: quote.subtotalPaise,
    discountPaise,
    deliveryChargePaise: quote.deliveryChargePaise,
    totalPaise,
    couponCode: cleanStr(couponCode, 32),
    razorpayOrderId: '',
    razorpayPaymentId: '',
    upiReference: '',
    hasReview: false,
    whatsappCustomerStatus: 'manual_link',
    whatsappCustomerDetail: 'Use the WhatsApp button to send your order details.',
    whatsappShopStatus: 'manual_link',
    whatsappShopDetail: 'Tap Send on WhatsApp to notify the shop directly.',
    items: orderItemsData,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const orderPath = `orders/${code}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'orders', code), orderDocData);
    batch.set(doc(db, 'orders', code, 'history', 'init'), {
      status: 'placed',
      note: 'Order placed by customer.',
      createdAt: serverTimestamp(),
    });
    await batch.commit();

    return mapDocToOrderRecord(
      code,
      {
        ...orderDocData,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      [
        {
          id: 1,
          status: 'placed',
          note: 'Order placed by customer.',
          createdAt: new Date().toISOString(),
        },
      ],
      shop.settings,
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, orderPath);
  }
}

export async function fetchOrderFromFirestore(
  code: string,
  shopSettings: ShopSettings,
): Promise<OrderRecord | null> {
  const normalized = code.trim().toUpperCase();
  const path = `orders/${normalized}`;
  try {
    const snap = await getDoc(doc(db, 'orders', normalized));
    if (!snap.exists()) return null;
    const histSnap = await getDocs(
      query(collection(db, 'orders', normalized, 'history'), limit(30)),
    );
    const history: OrderHistoryEntry[] = histSnap.docs
      .map((h, idx) => ({
        id: idx + 1,
        status: String(h.data()['status'] || 'placed'),
        note: String(h.data()['note'] || ''),
        createdAt: toIsoString(h.data()['createdAt']),
      }))
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

    return mapDocToOrderRecord(snap.id, snap.data(), history, shopSettings);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchUserOrdersFromFirestore(uid: string): Promise<AccountOrderSummary[]> {
  const path = 'orders';
  try {
    const snap = await getDocs(
      query(collection(db, 'orders'), where('userId', '==', uid), limit(50)),
    );
    return snap.docs
      .map((docSnap, idx) => {
        const d = docSnap.data();
        return {
          id: idx + 1,
          code: String(d['code'] || docSnap.id),
          fulfilment: (d['fulfilment'] || 'delivery') as 'delivery' | 'pickup',
          deliveryDate: String(d['deliveryDate'] || ''),
          expectedEta: String(d['expectedEta'] || ''),
          paymentMethod: String(d['paymentMethod'] || 'cod'),
          paymentStatus: String(d['paymentStatus'] || 'pending'),
          status: String(d['status'] || 'placed'),
          totalPaise: Number(d['totalPaise'] || 0),
          whatsappCustomerStatus: String(d['whatsappCustomerStatus'] || 'manual_link'),
          createdAt: toIsoString(d['createdAt']),
          items: Array.isArray(d['items']) ? (d['items'] as OrderItem[]) : [],
        };
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function submitUpiReferenceInFirestore(
  code: string,
  upiReference: string,
): Promise<void> {
  const path = `orders/${code}`;
  try {
    await updateDoc(doc(db, 'orders', code), {
      upiReference: cleanStr(upiReference, 100),
      paymentStatus: 'upi_pending',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function submitReviewInFirestore(
  orderCode: string,
  customerName: string,
  rating: number,
  comment: string,
): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error('Please sign in to submit a review.');
  const revId = `rev-${Date.now()}`;
  const path = `reviews/${revId}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'reviews', revId), {
      userId: user.uid,
      orderCode: cleanStr(orderCode, 40),
      customerName: cleanStr(customerName || user.displayName || 'Customer', 80),
      rating: Math.max(1, Math.min(5, Math.round(rating))),
      comment: cleanStr(comment, 600),
      approved: false,
      createdAt: serverTimestamp(),
    });
    if (orderCode) {
      batch.update(doc(db, 'orders', orderCode), {
        hasReview: true,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

// =========================================================================
// ADMIN FIRESTORE OPERATIONS
// =========================================================================

export async function adminLoadOverviewFromFirestore(base: ShopPayload) {
  const path = 'orders';
  try {
    const [ordersSnap, reviewsSnap, couponsSnap, productsSnap, areasSnap, settingsSnap] =
      await Promise.all([
        getDocs(query(collection(db, 'orders'), limit(100))),
        getDocs(query(collection(db, 'reviews'), limit(50))),
        getDocs(query(collection(db, 'coupons'), limit(50))),
        getDocs(query(collection(db, 'products'), limit(100))),
        getDocs(query(collection(db, 'areas'), limit(50))),
        getDoc(doc(db, 'settings', 'shop')),
      ]);

    const settings: ShopSettings = {
      ...base.settings,
      ...(settingsSnap.exists() ? (settingsSnap.data() as Partial<ShopSettings>) : {}),
    };

    const orders = ordersSnap.docs
      .map((d) => mapDocToOrderRecord(d.id, d.data(), [], settings))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const reviews: CustomerReview[] = reviewsSnap.docs
      .map((docSnap, idx) => {
        const d = docSnap.data();
        return {
          id: idx + 1,
          orderId: null,
          firestoreId: docSnap.id,
          customerName: String(d['customerName'] || 'Customer'),
          rating: Number(d['rating'] || 5),
          comment: String(d['comment'] || ''),
          approved: Boolean(d['approved']),
          createdAt: toIsoString(d['createdAt']),
        } as CustomerReview & { firestoreId: string };
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const coupons: AdminCoupon[] = couponsSnap.docs.map((docSnap, idx) => {
      const d = docSnap.data();
      return {
        id: idx + 1,
        code: String(d['code'] || docSnap.id),
        percentOff: Number(d['percentOff'] || 0),
        flatPaise: Number(d['flatPaise'] || 0),
        minOrderPaise: Number(d['minOrderPaise'] || 0),
        active: Boolean(d['active']),
        createdAt: toIsoString(d['createdAt']),
      };
    });

    const prodMap = new Map<number, ShopProduct>(base.products.map((p) => [p.id, p]));
    productsSnap.forEach((docSnap) => {
      const d = docSnap.data();
      const id = Number(d['id']);
      if (!Number.isFinite(id) || id < 1) return;
      const pricePaise = Number(d['pricePaise'] || 0);
      const offerPercent = Number(d['offerPercent'] || 0);
      prodMap.set(id, {
        id,
        categoryId: Number(d['categoryId'] || 1),
        name: String(d['name'] || ''),
        slug: String(d['slug'] || `cut-${id}`),
        description: String(d['description'] || ''),
        unit: d['unit'] === 'piece' ? 'piece' : 'kg',
        pricePaise,
        priceNow: effectiveUnitPricePaise(pricePaise, offerPercent),
        offerPercent,
        featured: Boolean(d['featured']),
        inStock: Boolean(d['inStock']),
        available: Boolean(d['available']),
        stock: null,
        cutKey: String(d['cutKey'] || 'chops'),
        imageUrl: String(d['imageUrl'] || ''),
      });
    });

    const areaMap = new Map<string, ServiceArea>(base.areas.map((a) => [a.pincode, a]));
    areasSnap.forEach((docSnap) => {
      const d = docSnap.data();
      const pincode = String(d['pincode'] || docSnap.id);
      areaMap.set(pincode, {
        id: Number(d['id'] || areaMap.size + 1),
        pincode,
        name: String(d['name'] || ''),
        chargePaise: d['useDefaultCharge'] ? null : Number(d['chargePaise'] ?? 0),
        etaMinutes: Number(d['etaMinutes'] || 90),
        active: Boolean(d['active']),
      });
    });

    return {
      orders,
      reviews,
      coupons,
      products: Array.from(prodMap.values()),
      areas: Array.from(areaMap.values()),
      settings,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminUpdateOrderStatusInFirestore(
  code: string,
  payload: {
    status: string;
    paymentStatus?: string;
    expectedEta?: string;
    note?: string;
  },
): Promise<void> {
  const path = `orders/${code}`;
  try {
    const updateData: Record<string, unknown> = {
      status: payload.status,
      updatedAt: serverTimestamp(),
    };
    if (payload.paymentStatus) updateData['paymentStatus'] = payload.paymentStatus;
    if (payload.expectedEta !== undefined) {
      updateData['expectedEta'] = cleanStr(payload.expectedEta, 120);
    }

    const batch = writeBatch(db);
    batch.update(doc(db, 'orders', code), updateData);
    const histId = `h-${Date.now()}`;
    batch.set(doc(db, 'orders', code, 'history', histId), {
      status: payload.status,
      note: cleanStr(payload.note || `Updated to ${payload.status} by admin`, 240),
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminSaveSettingsInFirestore(settings: ShopSettings): Promise<void> {
  const path = 'settings/shop';
  try {
    await setDoc(doc(db, 'settings', 'shop'), {
      shop_name: cleanStr(settings.shop_name, 120) || 'Mysore Mutton Center',
      tagline: cleanStr(settings.tagline, 180),
      address: cleanStr(settings.address, 400),
      phone: cleanStr(settings.phone, 20),
      whatsapp: cleanStr(settings.whatsapp, 20),
      email: cleanStr(settings.email, 180),
      fssai: cleanStr(settings.fssai, 40),
      hours: cleanStr(settings.hours, 400),
      delivery_charge_paise: Math.max(0, Math.round(Number(settings.delivery_charge_paise || 0))),
      delivery_radius_km: Math.max(0, Number(settings.delivery_radius_km || 5)),
      free_above_paise: Math.max(0, Math.round(Number(settings.free_above_paise || 0))),
      min_order_paise: Math.max(0, Math.round(Number(settings.min_order_paise || 0))),
      min_weight_grams: Math.max(0, Math.round(Number(settings.min_weight_grams || 0))),
      eta_text: cleanStr(settings.eta_text, 180),
      upi_id: cleanStr(settings.upi_id, 120),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function adminSaveProductInFirestore(product: {
  id: number;
  categoryId: number;
  name: string;
  slug: string;
  description: string;
  unit: 'kg' | 'piece';
  pricePaise: number;
  offerPercent: number;
  featured: boolean;
  inStock: boolean;
  available: boolean;
  cutKey: string;
  imageUrl?: string;
  sortOrder?: number;
}): Promise<void> {
  const docId = String(product.id);
  const path = `products/${docId}`;
  try {
    await setDoc(doc(db, 'products', docId), {
      id: Math.round(product.id),
      categoryId: Math.round(product.categoryId),
      name: cleanStr(product.name, 120),
      slug: cleanStr(product.slug, 120).toLowerCase().replace(/[^a-z0-9-]+/g, '-'),
      description: cleanStr(product.description, 400),
      unit: product.unit === 'piece' ? 'piece' : 'kg',
      pricePaise: Math.max(100, Math.round(product.pricePaise)),
      offerPercent: Math.max(0, Math.min(90, Math.round(product.offerPercent))),
      featured: Boolean(product.featured),
      inStock: Boolean(product.inStock),
      available: Boolean(product.available),
      cutKey: cleanStr(product.cutKey, 40) || 'chops',
      imageUrl: cleanStr(product.imageUrl || '', 500),
      sortOrder: Math.max(0, Math.round(product.sortOrder ?? product.id)),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function adminSaveAreaInFirestore(area: {
  id: number;
  pincode: string;
  name: string;
  chargePaise: number | null;
  etaMinutes: number;
  active: boolean;
}): Promise<void> {
  const pin = area.pincode.replace(/\D/g, '').slice(0, 6);
  const path = `areas/${pin}`;
  try {
    await setDoc(doc(db, 'areas', pin), {
      id: Math.max(1, Math.round(area.id)),
      pincode: pin,
      name: cleanStr(area.name, 140),
      chargePaise: area.chargePaise === null ? 0 : Math.max(0, Math.round(area.chargePaise)),
      useDefaultCharge: area.chargePaise === null,
      etaMinutes: Math.max(10, Math.round(area.etaMinutes || 90)),
      active: Boolean(area.active),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function adminModerateReviewInFirestore(
  firestoreId: string,
  approved: boolean,
): Promise<void> {
  const path = `reviews/${firestoreId}`;
  try {
    await updateDoc(doc(db, 'reviews', firestoreId), { approved });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminSaveCouponInFirestore(coupon: {
  code: string;
  percentOff: number;
  flatPaise: number;
  minOrderPaise: number;
  active: boolean;
}): Promise<void> {
  const code = coupon.code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 32);
  const path = `coupons/${code}`;
  try {
    await setDoc(doc(db, 'coupons', code), {
      code,
      percentOff: Math.max(0, Math.min(90, Math.round(coupon.percentOff))),
      flatPaise: Math.max(0, Math.round(coupon.flatPaise)),
      minOrderPaise: Math.max(0, Math.round(coupon.minOrderPaise)),
      active: Boolean(coupon.active),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function adminDeleteCouponInFirestore(code: string): Promise<void> {
  const normalized = code.trim().toUpperCase();
  const path = `coupons/${normalized}`;
  try {
    await deleteDoc(doc(db, 'coupons', normalized));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
