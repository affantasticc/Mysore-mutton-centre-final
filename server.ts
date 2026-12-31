import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type NextFunction, type Request, type Response } from 'express';
import { desc, eq, inArray, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db, isDatabaseConfigured } from './src/db/index.ts';
import {
  categories,
  coupons,
  orderHistory,
  orderItems,
  orders,
  products,
  reviews,
  serviceAreas,
  shopSettings,
  users,
} from './src/db/schema.ts';
import {
  buildUpiDeepLink,
  buildWaMeUrl,
  effectiveUnitPricePaise,
  getAvailableDates,
  haversineKm,
  linePricePaise,
  normalizeIndianPhone,
  ORDER_STATUS_LABELS,
  SHOP_COORDS,
} from './src/lib/shop-data.ts';
import {
  isAdminEmail,
  optionalAuth,
  requireAdmin,
  requireAuth,
  type AuthRequest,
} from './src/middleware/auth.ts';
import {
  createRazorpayOrder,
  getRazorpayKeyId,
  isRazorpayConfigured,
  verifyRazorpayPaymentSignature,
  verifyRazorpayWebhookSignature,
} from './src/server/razorpay.ts';
import { ensureSeeded } from './src/server/seed.ts';
import {
  buildOrderSummaryText,
  dispatchOrderWhatsAppConfirmation,
  isWhatsAppConfigured,
  type OrderMessagePayload,
} from './src/server/whatsapp.ts';

const app = express();
const PORT = Number(process.env['PORT'] || 3000);
const IS_PROD = process.env['NODE_ENV'] === 'production';

// Trust reverse proxy headers
app.set('trust proxy', 1);

// Security headers
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// Razorpay webhook MUST read raw body before express.json()
app.post(
  '/api/webhooks/razorpay',
  express.raw({ type: 'application/json', limit: '256kb' }),
  async (req: Request, res: Response) => {
    try {
      const signature = String(req.headers['x-razorpay-signature'] || '');
      const rawBody = Buffer.isBuffer(req.body) ? req.body : Buffer.from('');
      if (!verifyRazorpayWebhookSignature(rawBody, signature)) {
        res.status(401).json({ error: 'Invalid webhook signature' });
        return;
      }

      const event = JSON.parse(rawBody.toString('utf8')) as {
        event?: string;
        payload?: {
          payment?: { entity?: { id?: string; order_id?: string; status?: string } };
          order?: { entity?: { id?: string } };
        };
      };

      if (event.event === 'payment.captured' || event.event === 'order.paid') {
        const rzpOrderId =
          event.payload?.payment?.entity?.order_id || event.payload?.order?.entity?.id || '';
        const rzpPaymentId = event.payload?.payment?.entity?.id || '';
        if (rzpOrderId) {
          const matched = await db
            .select()
            .from(orders)
            .where(eq(orders.razorpayOrderId, rzpOrderId));
          const order = matched[0];
          if (order && order.paymentStatus !== 'paid') {
            await markOrderPaidAndConfirm(order.id, rzpPaymentId || order.razorpayPaymentId, 'Verified via Razorpay webhook');
          }
        }
      }

      res.json({ ok: true });
    } catch (error) {
      console.error('Webhook handling failed:', error);
      res.status(500).json({ error: 'Webhook processing failed' });
    }
  },
);

app.use(express.json({ limit: '512kb' }));

// Helpers
function safeTokenEquals(expected: string, provided: string): boolean {
  if (!expected || !provided) return false;
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(provided, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function generateOrderCode(): string {
  const ist = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
  const yy = String(ist.getUTCFullYear()).slice(-2);
  const mm = String(ist.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(ist.getUTCDate()).padStart(2, '0');
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase().slice(0, 5);
  return `MMC-${yy}${mm}${dd}-${suffix}`;
}

async function getSettingsMap(): Promise<Record<string, string>> {
  const rows = await db.select().from(shopSettings);
  const map: Record<string, string> = {};
  for (const row of rows) {
    map[row.key] = row.value;
  }
  return map;
}

async function getOrCreateDbUser(uid: string, email: string, name?: string) {
  const role = isAdminEmail(email) ? 'admin' : 'customer';
  const result = await db
    .insert(users)
    .values({
      uid,
      email,
      name: name || '',
      role,
    })
    .onConflictDoUpdate({
      target: users.uid,
      set: {
        email,
        role,
        updatedAt: new Date(),
      },
    })
    .returning();
  return result[0];
}

const cartItemSchema = z.object({
  productId: z.number().int().positive(),
  grams: z.number().int().min(100).max(20000).nullable().optional(),
  qty: z.number().int().min(1).max(50),
});

const quoteRequestSchema = z.object({
  items: z.array(cartItemSchema).min(1).max(40),
  fulfilment: z.enum(['delivery', 'pickup']).default('delivery'),
  pincode: z.string().trim().max(10).optional().default(''),
  couponCode: z.string().trim().max(40).optional().default(''),
  lat: z.number().min(-90).max(90).nullable().optional(),
  lng: z.number().min(-180).max(180).nullable().optional(),
});

const createOrderSchema = quoteRequestSchema.extend({
  customerName: z.string().trim().min(2).max(120),
  customerPhone: z
    .string()
    .trim()
    .transform((v) => v.replace(/\D/g, ''))
    .refine((v) => v.length === 10 || (v.length === 12 && v.startsWith('91')), {
      message: 'Please enter a valid 10-digit Indian mobile number.',
    }),
  customerWhatsapp: z
    .string()
    .trim()
    .optional()
    .default('')
    .transform((v) => v.replace(/\D/g, '')),
  customerEmail: z.string().trim().email().max(160).optional().or(z.literal('')),
  address: z.string().trim().max(400).optional().default(''),
  area: z.string().trim().max(160).optional().default(''),
  landmark: z.string().trim().max(160).optional().default(''),
  instructions: z.string().trim().max(400).optional().default(''),
  deliveryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  paymentMethod: z.enum(['online', 'cod', 'upi']),
  idempotencyKey: z.string().trim().min(6).max(120).optional(),
});

interface ComputedQuote {
  items: Array<{
    productId: number;
    productName: string;
    unit: string;
    grams: number | null;
    qty: number;
    unitPricePaise: number;
    lineTotalPaise: number;
  }>;
  totalGrams: number;
  subtotalPaise: number;
  discountPaise: number;
  deliveryChargePaise: number;
  totalPaise: number;
  couponCode: string;
  couponMessage: string;
  areaName: string;
  etaMinutes: number | null;
  distanceKm: number | null;
  errors: string[];
}

async function computeQuote(
  input: z.infer<typeof quoteRequestSchema>,
): Promise<ComputedQuote> {
  const settings = await getSettingsMap();
  const minWeightGrams = Number(settings['min_weight_grams'] || 1000);
  const minOrderPaise = Number(settings['min_order_paise'] || 0);
  const defaultDeliveryPaise = Number(settings['delivery_charge_paise'] || 4000);
  const freeAbovePaise = Number(settings['free_above_paise'] || 0);
  const radiusKm = Number(settings['delivery_radius_km'] || 5);

  const ids = [...new Set(input.items.map((i) => i.productId))];
  const prodRows = await db.select().from(products).where(inArray(products.id, ids));
  const prodMap = new Map(prodRows.map((p) => [p.id, p]));

  const errors: string[] = [];
  const lineItems: ComputedQuote['items'] = [];
  let subtotalPaise = 0;
  let totalGrams = 0;

  for (const item of input.items) {
    const product = prodMap.get(item.productId);
    if (!product || !product.available) {
      errors.push('One or more items in your cart are no longer available.');
      continue;
    }
    if (!product.inStock) {
      errors.push(`${product.name} is currently out of stock.`);
      continue;
    }

    const isKg = product.unit === 'kg';
    let grams: number | null = null;
    if (isKg) {
      grams = item.grams ?? 500;
      if (grams < 100 || grams > 20000 || grams % 50 !== 0) {
        errors.push(`Invalid weight for ${product.name}. Use 100 g or more in steps of 50 g.`);
        continue;
      }
      totalGrams += grams * item.qty;
    }

    const unitPricePaise = effectiveUnitPricePaise(product.pricePaise, product.offerPercent);
    const lineTotalPaise = linePricePaise(product.unit, unitPricePaise, grams, item.qty);
    subtotalPaise += lineTotalPaise;

    lineItems.push({
      productId: product.id,
      productName: product.name,
      unit: product.unit,
      grams,
      qty: item.qty,
      unitPricePaise,
      lineTotalPaise,
    });
  }

  let couponCode = '';
  let couponMessage = '';
  let discountPaise = 0;
  if (input.couponCode) {
    const normalizedCode = input.couponCode.trim().toUpperCase();
    const matched = await db
      .select()
      .from(coupons)
      .where(eq(coupons.code, normalizedCode));
    const coupon = matched[0];
    if (!coupon || !coupon.active) {
      couponMessage = 'Invalid or expired coupon code.';
    } else if (subtotalPaise < coupon.minOrderPaise) {
      couponMessage = `Minimum order of ₹${(coupon.minOrderPaise / 100).toFixed(0)} required for ${coupon.code}.`;
    } else {
      couponCode = coupon.code;
      const pct = Math.round((subtotalPaise * coupon.percentOff) / 100);
      discountPaise = Math.min(subtotalPaise, coupon.flatPaise + pct);
      couponMessage = `Coupon ${coupon.code} applied.`;
    }
  }

  let deliveryChargePaise = 0;
  let areaName = '';
  let etaMinutes: number | null = null;
  let distanceKm: number | null = null;

  if (input.fulfilment === 'delivery') {
    if (totalGrams > 0 && totalGrams < minWeightGrams) {
      errors.push(
        `Minimum ${(minWeightGrams / 1000).toFixed(1).replace(/\.0$/, '')} kg total weight is required for home delivery. Choose Store Pickup for smaller orders.`,
      );
    }
    if (minOrderPaise > 0 && subtotalPaise < minOrderPaise) {
      errors.push(`Minimum order value of ₹${(minOrderPaise / 100).toFixed(0)} required for delivery.`);
    }

    deliveryChargePaise =
      freeAbovePaise > 0 && subtotalPaise >= freeAbovePaise ? 0 : defaultDeliveryPaise;

    if (input.pincode) {
      const areas = await db
        .select()
        .from(serviceAreas)
        .where(eq(serviceAreas.pincode, input.pincode));
      const area = areas[0];
      if (!area || !area.active) {
        errors.push(`We don't deliver to pincode ${input.pincode} yet. You can still choose store pickup.`);
      } else {
        areaName = area.name;
        etaMinutes = area.etaMinutes;
        if (area.chargePaise !== null && area.chargePaise !== undefined) {
          deliveryChargePaise =
            freeAbovePaise > 0 && subtotalPaise >= freeAbovePaise ? 0 : area.chargePaise;
        }
      }
    }

    if (typeof input.lat === 'number' && typeof input.lng === 'number') {
      distanceKm = Number(
        haversineKm(SHOP_COORDS.lat, SHOP_COORDS.lng, input.lat, input.lng).toFixed(2),
      );
      if (distanceKm > radiusKm) {
        errors.push(
          `Your pinned location is ${distanceKm} km from the shop (outside our ${radiusKm} km delivery radius). Please choose store pickup.`,
        );
      }
    }
  }

  const totalPaise = Math.max(0, subtotalPaise - discountPaise + deliveryChargePaise);

  return {
    items: lineItems,
    totalGrams,
    subtotalPaise,
    discountPaise,
    deliveryChargePaise,
    totalPaise,
    couponCode,
    couponMessage,
    areaName,
    etaMinutes,
    distanceKm,
    errors,
  };
}

async function loadOrderResponse(orderId: number, includeSecret = false) {
  const rows = await db.select().from(orders).where(eq(orders.id, orderId));
  const order = rows[0];
  if (!order) return null;

  const [items, history, reviewRows, settings] = await Promise.all([
    db.select().from(orderItems).where(eq(orderItems.orderId, order.id)),
    db
      .select()
      .from(orderHistory)
      .where(eq(orderHistory.orderId, order.id))
      .orderBy(desc(orderHistory.createdAt)),
    db.select({ id: reviews.id }).from(reviews).where(eq(reviews.orderId, order.id)).limit(1),
    getSettingsMap(),
  ]);

  const shopWhatsApp = settings['whatsapp'] || '8073765624';
  const shopName = settings['shop_name'] || 'Mysore Mutton Center';
  const upiId = settings['upi_id'] || '';

  const msgPayload: OrderMessagePayload = {
    orderId: order.id,
    code: order.code,
    customerName: order.customerName,
    customerPhone: order.customerPhone,
    customerWhatsapp: order.customerWhatsapp || order.customerPhone,
    fulfilment: order.fulfilment,
    address: order.address,
    area: order.area,
    pincode: order.pincode,
    landmark: order.landmark,
    latitude: order.latitude,
    longitude: order.longitude,
    deliveryDate: order.deliveryDate,
    expectedEta: order.expectedEta,
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
    status: order.status,
    totalPaise: order.totalPaise,
    razorpayPaymentId: order.razorpayPaymentId,
    items,
  };

  const summaryText = buildOrderSummaryText(msgPayload, true);

  return {
    id: order.id,
    code: order.code,
    ...(includeSecret ? { orderToken: order.orderToken } : {}),
    fulfilment: order.fulfilment,
    customerName: order.customerName,
    customerPhone: order.customerPhone,
    customerWhatsapp: order.customerWhatsapp || order.customerPhone,
    customerEmail: order.customerEmail,
    address: order.address,
    area: order.area,
    pincode: order.pincode,
    landmark: order.landmark,
    latitude: order.latitude,
    longitude: order.longitude,
    instructions: order.instructions,
    distanceKm: order.distanceKm,
    deliveryDate: order.deliveryDate,
    expectedEta: order.expectedEta,
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
    status: order.status,
    subtotalPaise: order.subtotalPaise,
    discountPaise: order.discountPaise,
    deliveryChargePaise: order.deliveryChargePaise,
    totalPaise: order.totalPaise,
    couponCode: order.couponCode,
    razorpayOrderId: order.razorpayOrderId,
    razorpayPaymentId: order.razorpayPaymentId,
    upiReference: order.upiReference,
    upiLink: buildUpiDeepLink(upiId, order.totalPaise, order.code, shopName),
    hasReview: reviewRows.length > 0,
    whatsappCustomerStatus: order.whatsappCustomerStatus,
    whatsappCustomerDetail: order.whatsappCustomerDetail,
    whatsappShopStatus: order.whatsappShopStatus,
    whatsappShopDetail: order.whatsappShopDetail,
    whatsappShopUrl: buildWaMeUrl(shopWhatsApp, summaryText),
    whatsappCustomerUrl: buildWaMeUrl(
      order.customerWhatsapp || order.customerPhone,
      buildOrderSummaryText(msgPayload, false),
    ),
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
    items,
    history,
  };
}

async function markOrderPaidAndConfirm(
  orderId: number,
  razorpayPaymentId: string,
  note: string,
) {
  const existingRows = await db.select().from(orders).where(eq(orders.id, orderId));
  const order = existingRows[0];
  if (!order) return null;

  await db
    .update(orders)
    .set({
      paymentStatus: 'paid',
      status: order.status === 'placed' ? 'confirmed' : order.status,
      razorpayPaymentId,
      updatedAt: new Date(),
    })
    .where(eq(orders.id, orderId));

  await db.insert(orderHistory).values({
    orderId,
    status: 'confirmed',
    note,
  });

  const items = await db.select().from(orderItems).where(eq(orderItems.orderId, orderId));
  await dispatchOrderWhatsAppConfirmation(
    {
      orderId,
      code: order.code,
      customerName: order.customerName,
      customerPhone: order.customerPhone,
      customerWhatsapp: order.customerWhatsapp || order.customerPhone,
      fulfilment: order.fulfilment,
      address: order.address,
      area: order.area,
      pincode: order.pincode,
      landmark: order.landmark,
      latitude: order.latitude,
      longitude: order.longitude,
      deliveryDate: order.deliveryDate,
      expectedEta: order.expectedEta,
      paymentMethod: order.paymentMethod,
      paymentStatus: 'paid',
      status: 'confirmed',
      totalPaise: order.totalPaise,
      razorpayPaymentId,
      items,
    },
    'order_confirmed',
  );

  return loadOrderResponse(orderId);
}

async function canReadOrder(
  req: AuthRequest,
  order: typeof orders.$inferSelect,
): Promise<boolean> {
  const tokenHeader = String(req.headers['x-order-token'] || req.query['token'] || '');
  if (tokenHeader && safeTokenEquals(order.orderToken, tokenHeader)) {
    return true;
  }
  if (req.user) {
    if (isAdminEmail(req.user.email)) return true;
    if (order.userId) {
      const dbUsers = await db.select().from(users).where(eq(users.uid, req.user.uid));
      if (dbUsers[0]?.id === order.userId) return true;
    }
    if (req.user.email && order.customerEmail && order.customerEmail.toLowerCase() === req.user.email.toLowerCase()) {
      return true;
    }
  }
  return false;
}

// =========================================================================
// PUBLIC SHOP API
// =========================================================================

app.get('/api/health', async (_req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store');
  if (!isDatabaseConfigured()) {
    res.status(503).json({
      ok: false,
      db: false,
      error: 'Database environment variables are not configured on this server.',
    });
    return;
  }
  try {
    await db.execute(sql`SELECT 1`);
    res.json({ ok: true, db: true });
  } catch (error) {
    console.error('Health check database error:', error);
    res.status(503).json({ ok: false, db: false, error: 'Database unavailable.' });
  }
});

app.get('/api/shop', async (_req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store');
  if (!isDatabaseConfigured()) {
    res.status(503).json({
      error: 'Database is not configured on this server. Add SQL_HOST, SQL_USER, SQL_PASSWORD, and SQL_DB_NAME in your hosting environment.',
    });
    return;
  }
  try {
    await ensureSeeded();
    const [settingsMap, catRows, prodRows, areaRows, reviewRows] = await Promise.all([
      getSettingsMap(),
      db.select().from(categories).orderBy(categories.sortOrder, categories.id),
      db.select().from(products).where(eq(products.available, true)).orderBy(products.sortOrder, products.id),
      db.select().from(serviceAreas).where(eq(serviceAreas.active, true)).orderBy(serviceAreas.pincode),
      db.select().from(reviews).where(eq(reviews.approved, true)).orderBy(desc(reviews.createdAt)).limit(20),
    ]);

    const formattedProducts = prodRows.map((p) => ({
      id: p.id,
      categoryId: p.categoryId,
      name: p.name,
      slug: p.slug,
      description: p.description,
      unit: p.unit,
      pricePaise: p.pricePaise,
      priceNow: effectiveUnitPricePaise(p.pricePaise, p.offerPercent),
      offerPercent: p.offerPercent,
      featured: p.featured,
      inStock: p.inStock,
      available: p.available,
      stock: p.stock,
      cutKey: p.cutKey,
      imageUrl: p.imageUrl,
    }));

    res.json({
      settings: {
        shop_name: settingsMap['shop_name'] || 'Mysore Mutton Center',
        tagline: settingsMap['tagline'] || 'Fresh Meat. Quality You Trust.',
        address: settingsMap['address'] || '',
        phone: settingsMap['phone'] || '9945396936',
        whatsapp: settingsMap['whatsapp'] || '8073765624',
        email: settingsMap['email'] || 'mysoremuttoncenter@gmail.com',
        fssai: settingsMap['fssai'] || '21226199000799',
        hours: settingsMap['hours'] || '',
        delivery_charge_paise: Number(settingsMap['delivery_charge_paise'] || 4000),
        delivery_radius_km: Number(settingsMap['delivery_radius_km'] || 5),
        free_above_paise: Number(settingsMap['free_above_paise'] || 0),
        min_order_paise: Number(settingsMap['min_order_paise'] || 0),
        min_weight_grams: Number(settingsMap['min_weight_grams'] || 1000),
        eta_text: settingsMap['eta_text'] || 'Delivery on your chosen date',
        upi_id: settingsMap['upi_id'] || '',
      },
      categories: catRows,
      products: formattedProducts,
      areas: areaRows,
      dates: getAvailableDates(6),
      reviews: reviewRows,
      payments: {
        cod: true,
        online: isRazorpayConfigured(),
        razorpayConfigured: isRazorpayConfigured(),
        upi: Boolean(settingsMap['upi_id']),
      },
      whatsappConfigured: isWhatsAppConfigured(),
    });
  } catch (error) {
    console.error('Failed to load shop catalog:', error);
    res.status(500).json({ error: 'Could not load shop catalog. Please try again.' });
  }
});

app.post('/api/quote', async (req: Request, res: Response) => {
  try {
    await ensureSeeded();
    const parsed = quoteRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid cart data.', details: parsed.error.flatten() });
      return;
    }
    const quote = await computeQuote(parsed.data);
    res.json(quote);
  } catch (error) {
    console.error('Quote calculation failed:', error);
    res.status(500).json({ error: 'Failed to calculate quote.' });
  }
});

app.post('/api/orders', optionalAuth, async (req: AuthRequest, res: Response) => {
  try {
    await ensureSeeded();
    const parsed = createOrderSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Please check all required checkout fields.',
      });
      return;
    }

    const input = parsed.data;
    const phoneDigits = normalizeIndianPhone(input.customerPhone).slice(-10);

    if (input.fulfilment === 'delivery') {
      if (!input.address || input.address.trim().length < 6) {
        res.status(400).json({ error: 'Please enter your complete delivery address.' });
        return;
      }
      if (!/^\d{6}$/.test(input.pincode)) {
        res.status(400).json({ error: 'Please enter a valid 6-digit Mysore pincode.' });
        return;
      }
    }

    // Idempotency check
    if (input.idempotencyKey) {
      const existing = await db
        .select()
        .from(orders)
        .where(eq(orders.idempotencyKey, input.idempotencyKey));
      if (existing[0]) {
        const orderPayload = await loadOrderResponse(existing[0].id, true);
        res.json({ order: orderPayload });
        return;
      }
    }

    const quote = await computeQuote(input);
    if (quote.errors.length > 0) {
      res.status(400).json({ error: quote.errors[0], errors: quote.errors });
      return;
    }
    if (quote.items.length === 0 || quote.totalPaise <= 0) {
      res.status(400).json({ error: 'Your cart is empty.' });
      return;
    }

    const settings = await getSettingsMap();
    if (input.paymentMethod === 'online' && !isRazorpayConfigured()) {
      res.status(503).json({
        error: 'Online Razorpay payment is not configured yet. Please select Cash on Delivery or configure Razorpay keys in Secrets.',
      });
      return;
    }
    if (input.paymentMethod === 'upi' && !settings['upi_id']) {
      res.status(400).json({ error: 'UPI transfer is currently unavailable. Please choose Online or Cash on Delivery.' });
      return;
    }

    let linkedUserId: number | null = null;
    if (req.user?.uid) {
      const dbUser = await getOrCreateDbUser(
        req.user.uid,
        req.user.email || input.customerEmail || '',
        input.customerName,
      );
      linkedUserId = dbUser?.id ?? null;
    }

    const code = generateOrderCode();
    const orderToken = crypto.randomBytes(24).toString('hex');
    const isCod = input.paymentMethod === 'cod';
    const initialStatus = isCod ? 'confirmed' : 'placed';
    const initialPaymentStatus = isCod
      ? 'cod_due'
      : input.paymentMethod === 'upi'
        ? 'upi_pending'
        : 'pending';

    const whatsappDigits =
      input.customerWhatsapp && input.customerWhatsapp.length >= 10
        ? normalizeIndianPhone(input.customerWhatsapp).slice(-10)
        : phoneDigits;
    const expectedEta =
      input.fulfilment === 'pickup'
        ? 'Ready for collection on your chosen date'
        : quote.etaMinutes
          ? `Approx. ${quote.etaMinutes} min after dispatch`
          : settings['eta_text'] || 'Delivery on your chosen date';

    const inserted = await db
      .insert(orders)
      .values({
        code,
        orderToken,
        userId: linkedUserId,
        fulfilment: input.fulfilment,
        customerName: input.customerName,
        customerPhone: phoneDigits,
        customerWhatsapp: whatsappDigits,
        customerEmail: input.customerEmail || req.user?.email || '',
        address: input.fulfilment === 'delivery' ? input.address : 'Store Pickup — Valmiki Road, Vontikoppal',
        area: input.fulfilment === 'delivery' ? (input.area || quote.areaName) : 'Vontikoppal',
        pincode: input.fulfilment === 'delivery' ? input.pincode : '570002',
        landmark: input.landmark,
        latitude: input.fulfilment === 'delivery' && typeof input.lat === 'number' ? input.lat : null,
        longitude: input.fulfilment === 'delivery' && typeof input.lng === 'number' ? input.lng : null,
        instructions: input.instructions,
        distanceKm: quote.distanceKm,
        deliveryDate: input.deliveryDate,
        expectedEta,
        paymentMethod: input.paymentMethod,
        paymentStatus: initialPaymentStatus,
        status: initialStatus,
        subtotalPaise: quote.subtotalPaise,
        discountPaise: quote.discountPaise,
        deliveryChargePaise: quote.deliveryChargePaise,
        totalPaise: quote.totalPaise,
        couponCode: quote.couponCode,
        idempotencyKey: input.idempotencyKey ?? null,
      })
      .returning();

    const createdOrder = inserted[0];

    await db.insert(orderItems).values(
      quote.items.map((item) => ({
        orderId: createdOrder.id,
        productId: item.productId,
        productName: item.productName,
        unit: item.unit,
        grams: item.grams,
        qty: item.qty,
        unitPricePaise: item.unitPricePaise,
        lineTotalPaise: item.lineTotalPaise,
      })),
    );

    await db.insert(orderHistory).values({
      orderId: createdOrder.id,
      status: initialStatus,
      note: isCod
        ? 'Cash on delivery order confirmed.'
        : input.paymentMethod === 'upi'
          ? 'Order placed — awaiting UPI reference.'
          : 'Order placed — awaiting Razorpay payment.',
    });

    // Save customer contact info on user profile if signed in
    if (linkedUserId) {
      await db
        .update(users)
        .set({
          name: input.customerName,
          phone: phoneDigits,
          whatsapp: whatsappDigits,
          ...(input.fulfilment === 'delivery'
            ? {
                address: input.address,
                area: input.area || quote.areaName,
                pincode: input.pincode,
                landmark: input.landmark,
              }
            : {}),
          updatedAt: new Date(),
        })
        .where(eq(users.id, linkedUserId));
    }

    // Send WhatsApp confirmation immediately for COD orders
    if (isCod) {
      await dispatchOrderWhatsAppConfirmation(
        {
          orderId: createdOrder.id,
          code: createdOrder.code,
          customerName: createdOrder.customerName,
          customerPhone: createdOrder.customerPhone,
          customerWhatsapp: createdOrder.customerWhatsapp,
          fulfilment: createdOrder.fulfilment,
          address: createdOrder.address,
          area: createdOrder.area,
          pincode: createdOrder.pincode,
          landmark: createdOrder.landmark,
          latitude: createdOrder.latitude,
          longitude: createdOrder.longitude,
          deliveryDate: createdOrder.deliveryDate,
          expectedEta: createdOrder.expectedEta,
          paymentMethod: createdOrder.paymentMethod,
          paymentStatus: createdOrder.paymentStatus,
          status: createdOrder.status,
          totalPaise: createdOrder.totalPaise,
          items: quote.items,
        },
        'order_confirmed',
      );
    }

    const responseOrder = await loadOrderResponse(createdOrder.id, true);
    res.status(201).json({ order: responseOrder });
  } catch (error) {
    console.error('Order creation failed:', error);
    res.status(500).json({ error: 'Could not place order. Please try again.' });
  }
});

// Track order safely requiring BOTH code and phone number
app.post('/api/track', async (req: Request, res: Response) => {
  try {
    await ensureSeeded();
    const schema = z.object({
      code: z.string().trim().min(4).max(40),
      phone: z.string().trim().min(4).max(20),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please enter both order code and mobile number.' });
      return;
    }

    const code = parsed.data.code.toUpperCase();
    const providedDigits = parsed.data.phone.replace(/\D/g, '').slice(-10);
    const matched = await db.select().from(orders).where(eq(orders.code, code));
    const order = matched[0];
    if (!order || order.customerPhone.slice(-10) !== providedDigits) {
      res.status(404).json({ error: 'No matching order found for that code and phone number.' });
      return;
    }

    const payload = await loadOrderResponse(order.id, true);
    res.json({ order: payload });
  } catch (error) {
    console.error('Track order failed:', error);
    res.status(500).json({ error: 'Could not look up order.' });
  }
});

app.get('/api/orders/:code', optionalAuth, async (req: AuthRequest, res: Response) => {
  try {
    await ensureSeeded();
    const code = String(req.params['code'] || '').toUpperCase();
    const matched = await db.select().from(orders).where(eq(orders.code, code));
    const order = matched[0];
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }

    const allowed = await canReadOrder(req, order);
    if (!allowed) {
      res.status(403).json({ error: 'Please enter your order code and phone number on Track Order to view this order.' });
      return;
    }

    const payload = await loadOrderResponse(order.id, false);
    res.json({ order: payload });
  } catch (error) {
    console.error('Order fetch failed:', error);
    res.status(500).json({ error: 'Could not fetch order details.' });
  }
});

app.post('/api/orders/:code/pay', optionalAuth, async (req: AuthRequest, res: Response) => {
  try {
    await ensureSeeded();
    if (!isRazorpayConfigured()) {
      res.status(503).json({ error: 'Razorpay is not configured on the server yet.' });
      return;
    }

    const code = String(req.params['code'] || '').toUpperCase();
    const matched = await db.select().from(orders).where(eq(orders.code, code));
    const order = matched[0];
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    if (!(await canReadOrder(req, order))) {
      res.status(403).json({ error: 'Unauthorized order access.' });
      return;
    }
    if (order.paymentStatus === 'paid') {
      res.status(400).json({ error: 'This order is already paid.' });
      return;
    }

    let rzpOrderId = order.razorpayOrderId;
    if (!rzpOrderId) {
      const rzpOrder = await createRazorpayOrder({
        amountPaise: order.totalPaise,
        receipt: order.code,
        notes: {
          order_code: order.code,
          customer_name: order.customerName,
          customer_phone: order.customerPhone,
        },
      });
      rzpOrderId = rzpOrder.id;
      await db
        .update(orders)
        .set({ razorpayOrderId: rzpOrderId, updatedAt: new Date() })
        .where(eq(orders.id, order.id));
    }

    res.json({
      key: getRazorpayKeyId(),
      razorpayOrderId: rzpOrderId,
      amount: order.totalPaise,
      currency: 'INR',
      name: 'Mysore Mutton Center',
      description: `Order ${order.code}`,
      prefill: {
        name: order.customerName,
        contact: normalizeIndianPhone(order.customerPhone),
        email: order.customerEmail || undefined,
      },
    });
  } catch (error) {
    console.error('Razorpay init failed:', error);
    res.status(500).json({ error: 'Could not start Razorpay payment.' });
  }
});

app.post('/api/orders/:code/verify', optionalAuth, async (req: AuthRequest, res: Response) => {
  try {
    await ensureSeeded();
    const schema = z.object({
      razorpay_order_id: z.string().min(4),
      razorpay_payment_id: z.string().min(4),
      razorpay_signature: z.string().min(10),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Missing Razorpay verification details.' });
      return;
    }

    const code = String(req.params['code'] || '').toUpperCase();
    const matched = await db.select().from(orders).where(eq(orders.code, code));
    const order = matched[0];
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    if (!(await canReadOrder(req, order))) {
      res.status(403).json({ error: 'Unauthorized order access.' });
      return;
    }

    if (order.razorpayOrderId && order.razorpayOrderId !== parsed.data.razorpay_order_id) {
      res.status(400).json({ error: 'Payment order ID mismatch.' });
      return;
    }

    const valid = verifyRazorpayPaymentSignature(
      parsed.data.razorpay_order_id,
      parsed.data.razorpay_payment_id,
      parsed.data.razorpay_signature,
    );
    if (!valid) {
      res.status(400).json({ error: 'Payment signature verification failed.' });
      return;
    }

    const updatedOrder = await markOrderPaidAndConfirm(
      order.id,
      parsed.data.razorpay_payment_id,
      `Paid online via Razorpay (${parsed.data.razorpay_payment_id}).`,
    );

    res.json({ order: updatedOrder, verified: true });
  } catch (error) {
    console.error('Payment verification failed:', error);
    res.status(500).json({ error: 'Could not verify payment.' });
  }
});

app.post('/api/orders/:code/upi', optionalAuth, async (req: AuthRequest, res: Response) => {
  try {
    const schema = z.object({ reference: z.string().trim().min(6).max(60) });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please enter a valid UPI transaction reference (UTR).' });
      return;
    }

    const code = String(req.params['code'] || '').toUpperCase();
    const matched = await db.select().from(orders).where(eq(orders.code, code));
    const order = matched[0];
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    if (!(await canReadOrder(req, order))) {
      res.status(403).json({ error: 'Unauthorized order access.' });
      return;
    }

    await db
      .update(orders)
      .set({ upiReference: parsed.data.reference, updatedAt: new Date() })
      .where(eq(orders.id, order.id));
    await db.insert(orderHistory).values({
      orderId: order.id,
      status: order.status,
      note: `Customer submitted UPI reference: ${parsed.data.reference}`,
    });

    const updated = await loadOrderResponse(order.id, false);
    res.json({ order: updated });
  } catch (error) {
    console.error('UPI update failed:', error);
    res.status(500).json({ error: 'Could not save UPI reference.' });
  }
});

app.post('/api/orders/:code/resend-whatsapp', optionalAuth, async (req: AuthRequest, res: Response) => {
  try {
    const code = String(req.params['code'] || '').toUpperCase();
    const matched = await db.select().from(orders).where(eq(orders.code, code));
    const order = matched[0];
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    if (!(await canReadOrder(req, order))) {
      res.status(403).json({ error: 'Unauthorized order access.' });
      return;
    }

    const items = await db.select().from(orderItems).where(eq(orderItems.orderId, order.id));
    const dispatch = await dispatchOrderWhatsAppConfirmation(
      {
        orderId: order.id,
        code: order.code,
        customerName: order.customerName,
        customerPhone: order.customerPhone,
        customerWhatsapp: order.customerWhatsapp || order.customerPhone,
        fulfilment: order.fulfilment,
        address: order.address,
        area: order.area,
        pincode: order.pincode,
        landmark: order.landmark,
        latitude: order.latitude,
        longitude: order.longitude,
        deliveryDate: order.deliveryDate,
        expectedEta: order.expectedEta,
        paymentMethod: order.paymentMethod,
        paymentStatus: order.paymentStatus,
        status: order.status,
        totalPaise: order.totalPaise,
        razorpayPaymentId: order.razorpayPaymentId,
        items,
      },
      'order_confirmed',
    );
    const updated = await loadOrderResponse(order.id, false);
    res.json({ order: updated, dispatch });
  } catch (error) {
    console.error('WhatsApp resend failed:', error);
    res.status(500).json({ error: 'Could not send WhatsApp confirmation.' });
  }
});

app.post('/api/orders/:code/review', optionalAuth, async (req: AuthRequest, res: Response) => {
  try {
    const schema = z.object({
      rating: z.number().int().min(1).max(5),
      comment: z.string().trim().min(3).max(500),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please provide a rating (1–5) and a short comment.' });
      return;
    }
    const code = String(req.params['code'] || '').toUpperCase();
    const matched = await db.select().from(orders).where(eq(orders.code, code));
    const order = matched[0];
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    if (!(await canReadOrder(req, order))) {
      res.status(403).json({ error: 'Unauthorized order access.' });
      return;
    }

    const inserted = await db
      .insert(reviews)
      .values({
        orderId: order.id,
        customerName: order.customerName,
        rating: parsed.data.rating,
        comment: parsed.data.comment,
        approved: false,
      })
      .returning();

    res.status(201).json({ review: inserted[0] });
  } catch (error) {
    console.error('Review save failed:', error);
    res.status(500).json({ error: 'Could not save review.' });
  }
});

// =========================================================================
// CUSTOMER ACCOUNT API (FIREBASE AUTH)
// =========================================================================

app.get('/api/me', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    await ensureSeeded();
    const uid = req.user!.uid;
    const email = req.user!.email || '';
    const dbUser = await getOrCreateDbUser(uid, email, req.user!.name);

    const userOrders = await db
      .select()
      .from(orders)
      .where(eq(orders.userId, dbUser.id))
      .orderBy(desc(orders.createdAt))
      .limit(30);

    const detailedOrders = await Promise.all(
      userOrders.map(async (o) => {
        const items = await db.select().from(orderItems).where(eq(orderItems.orderId, o.id));
        return {
          id: o.id,
          code: o.code,
          orderToken: o.orderToken,
          fulfilment: o.fulfilment,
          deliveryDate: o.deliveryDate,
          expectedEta: o.expectedEta,
          paymentMethod: o.paymentMethod,
          paymentStatus: o.paymentStatus,
          status: o.status,
          totalPaise: o.totalPaise,
          whatsappCustomerStatus: o.whatsappCustomerStatus,
          createdAt: o.createdAt,
          items,
        };
      }),
    );

    res.json({
      user: {
        uid: dbUser.uid,
        email: dbUser.email,
        name: dbUser.name,
        phone: dbUser.phone,
        whatsapp: dbUser.whatsapp,
        address: dbUser.address,
        area: dbUser.area,
        pincode: dbUser.pincode,
        landmark: dbUser.landmark,
        isAdmin: isAdminEmail(dbUser.email),
      },
      orders: detailedOrders,
    });
  } catch (error) {
    console.error('Failed to fetch profile:', error);
    res.status(500).json({ error: 'Could not load your account.' });
  }
});

app.post('/api/me', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const schema = z.object({
      name: z.string().trim().max(120).optional(),
      phone: z.string().trim().max(20).optional(),
      whatsapp: z.string().trim().max(20).optional(),
      address: z.string().trim().max(400).optional(),
      area: z.string().trim().max(160).optional(),
      pincode: z.string().trim().max(10).optional(),
      landmark: z.string().trim().max(160).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid profile details.' });
      return;
    }
    const dbUser = await getOrCreateDbUser(req.user!.uid, req.user!.email || '');
    const updated = await db
      .update(users)
      .set({
        ...(parsed.data.name !== undefined ? { name: parsed.data.name } : {}),
        ...(parsed.data.phone !== undefined
          ? { phone: parsed.data.phone.replace(/\D/g, '').slice(-10) }
          : {}),
        ...(parsed.data.whatsapp !== undefined
          ? { whatsapp: parsed.data.whatsapp.replace(/\D/g, '').slice(-10) }
          : {}),
        ...(parsed.data.address !== undefined ? { address: parsed.data.address } : {}),
        ...(parsed.data.area !== undefined ? { area: parsed.data.area } : {}),
        ...(parsed.data.pincode !== undefined ? { pincode: parsed.data.pincode } : {}),
        ...(parsed.data.landmark !== undefined ? { landmark: parsed.data.landmark } : {}),
        updatedAt: new Date(),
      })
      .where(eq(users.id, dbUser.id))
      .returning();

    res.json({
      user: {
        uid: updated[0].uid,
        email: updated[0].email,
        name: updated[0].name,
        phone: updated[0].phone,
        whatsapp: updated[0].whatsapp,
        address: updated[0].address,
        area: updated[0].area,
        pincode: updated[0].pincode,
        landmark: updated[0].landmark,
        isAdmin: isAdminEmail(updated[0].email),
      },
    });
  } catch (error) {
    console.error('Failed to update profile:', error);
    res.status(500).json({ error: 'Could not save profile.' });
  }
});

// =========================================================================
// SHOP ADMIN API
// =========================================================================

app.get('/api/admin/overview', requireAdmin, async (_req: AuthRequest, res: Response) => {
  try {
    await ensureSeeded();
    const [orderRows, prodRows, catRows, reviewRows, areaRows, couponRows, settingsMap] = await Promise.all([
      db.select().from(orders).orderBy(desc(orders.createdAt)).limit(100),
      db.select().from(products).orderBy(products.sortOrder, products.id),
      db.select().from(categories).orderBy(categories.sortOrder, categories.id),
      db.select().from(reviews).orderBy(desc(reviews.createdAt)).limit(50),
      db.select().from(serviceAreas).orderBy(serviceAreas.pincode),
      db.select().from(coupons).orderBy(desc(coupons.createdAt)),
      getSettingsMap(),
    ]);

    const detailedOrders = await Promise.all(
      orderRows.map((o) => loadOrderResponse(o.id, true)),
    );

    res.json({
      orders: detailedOrders.filter(Boolean),
      products: prodRows,
      categories: catRows,
      reviews: reviewRows,
      areas: areaRows,
      coupons: couponRows,
      settings: settingsMap,
      integrations: {
        razorpayConfigured: isRazorpayConfigured(),
        whatsappConfigured: isWhatsAppConfigured(),
      },
    });
  } catch (error) {
    console.error('Admin overview failed:', error);
    res.status(500).json({ error: 'Could not load admin dashboard.' });
  }
});

app.patch('/api/admin/orders/:code/status', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const allowedStatuses = Object.keys(ORDER_STATUS_LABELS);
    const schema = z.object({
      status: z.string().refine((s) => allowedStatuses.includes(s), 'Invalid status'),
      note: z.string().trim().max(240).optional().default(''),
      notifyWhatsApp: z.boolean().optional().default(true),
      markPaid: z.boolean().optional().default(false),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid status update.' });
      return;
    }

    const code = String(req.params['code'] || '').toUpperCase();
    const matched = await db.select().from(orders).where(eq(orders.code, code));
    const order = matched[0];
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }

    await db
      .update(orders)
      .set({
        status: parsed.data.status,
        ...(parsed.data.markPaid ? { paymentStatus: 'paid' } : {}),
        updatedAt: new Date(),
      })
      .where(eq(orders.id, order.id));

    await db.insert(orderHistory).values({
      orderId: order.id,
      status: parsed.data.status,
      note: parsed.data.note || `Status updated to ${ORDER_STATUS_LABELS[parsed.data.status]}.`,
    });

    if (parsed.data.notifyWhatsApp) {
      const items = await db.select().from(orderItems).where(eq(orderItems.orderId, order.id));
      await dispatchOrderWhatsAppConfirmation(
        {
          orderId: order.id,
          code: order.code,
          customerName: order.customerName,
          customerPhone: order.customerPhone,
          customerWhatsapp: order.customerWhatsapp || order.customerPhone,
          fulfilment: order.fulfilment,
          address: order.address,
          area: order.area,
          pincode: order.pincode,
          landmark: order.landmark,
          latitude: order.latitude,
          longitude: order.longitude,
          deliveryDate: order.deliveryDate,
          expectedEta: order.expectedEta,
          paymentMethod: order.paymentMethod,
          paymentStatus: parsed.data.markPaid ? 'paid' : order.paymentStatus,
          status: parsed.data.status,
          totalPaise: order.totalPaise,
          razorpayPaymentId: order.razorpayPaymentId,
          items,
        },
        parsed.data.status === 'confirmed' ? 'order_confirmed' : 'status_update',
      );
    }

    const updated = await loadOrderResponse(order.id, true);
    res.json({ order: updated });
  } catch (error) {
    console.error('Admin status update failed:', error);
    res.status(500).json({ error: 'Could not update order status.' });
  }
});

app.post('/api/admin/products', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const schema = z.object({
      categoryId: z.number().int().positive(),
      name: z.string().trim().min(2).max(120),
      description: z.string().trim().max(400).optional().default(''),
      unit: z.enum(['kg', 'piece']).default('kg'),
      pricePaise: z.number().int().min(1000).max(5000000),
      offerPercent: z.number().int().min(0).max(90).optional().default(0),
      featured: z.boolean().optional().default(false),
      inStock: z.boolean().optional().default(true),
      cutKey: z.enum(['', 'head', 'shoulder', 'chops', 'ribs', 'leg', 'trotters']).optional().default(''),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid product details.' });
      return;
    }
    const baseSlug = parsed.data.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 60) || 'cut';
    const slug = `${baseSlug}-${crypto.randomBytes(2).toString('hex')}`;
    const inserted = await db
      .insert(products)
      .values({
        categoryId: parsed.data.categoryId,
        name: parsed.data.name,
        slug,
        description: parsed.data.description,
        unit: parsed.data.unit,
        pricePaise: parsed.data.pricePaise,
        offerPercent: parsed.data.offerPercent,
        featured: parsed.data.featured,
        inStock: parsed.data.inStock,
        available: true,
        cutKey: parsed.data.cutKey,
        sortOrder: 99,
      })
      .returning();
    res.status(201).json({ product: inserted[0] });
  } catch (error) {
    console.error('Admin product create failed:', error);
    res.status(500).json({ error: 'Could not create product.' });
  }
});

app.patch('/api/admin/products/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params['id']);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid product ID.' });
      return;
    }
    const schema = z.object({
      name: z.string().trim().min(2).max(120).optional(),
      description: z.string().trim().max(400).optional(),
      categoryId: z.number().int().positive().optional(),
      unit: z.enum(['kg', 'piece']).optional(),
      pricePaise: z.number().int().min(1000).max(5000000).optional(),
      offerPercent: z.number().int().min(0).max(90).optional(),
      inStock: z.boolean().optional(),
      available: z.boolean().optional(),
      featured: z.boolean().optional(),
      cutKey: z.enum(['', 'head', 'shoulder', 'chops', 'ribs', 'leg', 'trotters']).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid product update.' });
      return;
    }
    const updated = await db
      .update(products)
      .set(parsed.data)
      .where(eq(products.id, id))
      .returning();
    if (!updated[0]) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    res.json({ product: updated[0] });
  } catch (error) {
    console.error('Admin product update failed:', error);
    res.status(500).json({ error: 'Could not update product.' });
  }
});

app.patch('/api/admin/reviews/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params['id']);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid review ID.' });
      return;
    }
    const schema = z.object({ approved: z.boolean() });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid review update.' });
      return;
    }
    const updated = await db
      .update(reviews)
      .set({ approved: parsed.data.approved })
      .where(eq(reviews.id, id))
      .returning();
    if (!updated[0]) {
      res.status(404).json({ error: 'Review not found.' });
      return;
    }
    res.json({ review: updated[0] });
  } catch (error) {
    console.error('Admin review update failed:', error);
    res.status(500).json({ error: 'Could not update review.' });
  }
});

app.put('/api/admin/settings', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const allowedKeys = [
      'shop_name',
      'tagline',
      'address',
      'phone',
      'whatsapp',
      'email',
      'fssai',
      'hours',
      'delivery_charge_paise',
      'delivery_radius_km',
      'free_above_paise',
      'min_order_paise',
      'min_weight_grams',
      'eta_text',
      'upi_id',
    ] as const;
    const schema = z.object({
      shop_name: z.string().trim().min(2).max(120).optional(),
      tagline: z.string().trim().max(160).optional(),
      address: z.string().trim().max(400).optional(),
      phone: z.string().trim().max(30).optional(),
      whatsapp: z.string().trim().max(30).optional(),
      email: z.string().trim().max(160).optional(),
      fssai: z.string().trim().max(40).optional(),
      hours: z.string().trim().max(400).optional(),
      delivery_charge_paise: z.union([z.number(), z.string()]).optional(),
      delivery_radius_km: z.union([z.number(), z.string()]).optional(),
      free_above_paise: z.union([z.number(), z.string()]).optional(),
      min_order_paise: z.union([z.number(), z.string()]).optional(),
      min_weight_grams: z.union([z.number(), z.string()]).optional(),
      eta_text: z.string().trim().max(160).optional(),
      upi_id: z.string().trim().max(120).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid shop settings.' });
      return;
    }

    for (const key of allowedKeys) {
      const value = parsed.data[key];
      if (value !== undefined) {
        const strValue = String(value).trim();
        await db
          .insert(shopSettings)
          .values({ key, value: strValue, updatedAt: new Date() })
          .onConflictDoUpdate({
            target: shopSettings.key,
            set: { value: strValue, updatedAt: new Date() },
          });
      }
    }

    const updatedMap = await getSettingsMap();
    res.json({ settings: updatedMap });
  } catch (error) {
    console.error('Admin settings update failed:', error);
    res.status(500).json({ error: 'Could not save shop settings.' });
  }
});

app.post('/api/admin/areas', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const schema = z.object({
      pincode: z.string().trim().regex(/^\d{6}$/, 'Enter a valid 6-digit PIN code.'),
      name: z.string().trim().min(2).max(120),
      chargePaise: z.number().int().min(0).max(100000).nullable().optional(),
      etaMinutes: z.number().int().min(15).max(720).default(90),
      active: z.boolean().optional().default(true),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid service area.' });
      return;
    }
    const inserted = await db
      .insert(serviceAreas)
      .values({
        pincode: parsed.data.pincode,
        name: parsed.data.name,
        chargePaise: parsed.data.chargePaise ?? null,
        etaMinutes: parsed.data.etaMinutes,
        active: parsed.data.active,
      })
      .onConflictDoUpdate({
        target: serviceAreas.pincode,
        set: {
          name: parsed.data.name,
          chargePaise: parsed.data.chargePaise ?? null,
          etaMinutes: parsed.data.etaMinutes,
          active: parsed.data.active,
        },
      })
      .returning();
    res.status(201).json({ area: inserted[0] });
  } catch (error) {
    console.error('Admin area create failed:', error);
    res.status(500).json({ error: 'Could not save service area.' });
  }
});

app.patch('/api/admin/areas/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params['id']);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid area ID.' });
      return;
    }
    const schema = z.object({
      name: z.string().trim().min(2).max(120).optional(),
      chargePaise: z.number().int().min(0).max(100000).nullable().optional(),
      etaMinutes: z.number().int().min(15).max(720).optional(),
      active: z.boolean().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid area update.' });
      return;
    }
    const updated = await db
      .update(serviceAreas)
      .set(parsed.data)
      .where(eq(serviceAreas.id, id))
      .returning();
    if (!updated[0]) {
      res.status(404).json({ error: 'Service area not found.' });
      return;
    }
    res.json({ area: updated[0] });
  } catch (error) {
    console.error('Admin area update failed:', error);
    res.status(500).json({ error: 'Could not update service area.' });
  }
});

app.post('/api/admin/coupons', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const schema = z.object({
      code: z.string().trim().min(3).max(30).transform((v) => v.toUpperCase().replace(/[^A-Z0-9]/g, '')),
      percentOff: z.number().int().min(0).max(90).optional().default(0),
      flatPaise: z.number().int().min(0).max(1000000).optional().default(0),
      minOrderPaise: z.number().int().min(0).max(5000000).optional().default(0),
      active: z.boolean().optional().default(true),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid coupon details.' });
      return;
    }
    const inserted = await db
      .insert(coupons)
      .values(parsed.data)
      .onConflictDoUpdate({
        target: coupons.code,
        set: {
          percentOff: parsed.data.percentOff,
          flatPaise: parsed.data.flatPaise,
          minOrderPaise: parsed.data.minOrderPaise,
          active: parsed.data.active,
        },
      })
      .returning();
    res.status(201).json({ coupon: inserted[0] });
  } catch (error) {
    console.error('Admin coupon create failed:', error);
    res.status(500).json({ error: 'Could not save coupon.' });
  }
});

app.patch('/api/admin/coupons/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params['id']);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid coupon ID.' });
      return;
    }
    const schema = z.object({ active: z.boolean() });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid coupon update.' });
      return;
    }
    const updated = await db
      .update(coupons)
      .set({ active: parsed.data.active })
      .where(eq(coupons.id, id))
      .returning();
    if (!updated[0]) {
      res.status(404).json({ error: 'Coupon not found.' });
      return;
    }
    res.json({ coupon: updated[0] });
  } catch (error) {
    console.error('Admin coupon update failed:', error);
    res.status(500).json({ error: 'Could not update coupon.' });
  }
});

app.delete('/api/admin/coupons/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params['id']);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid coupon ID.' });
      return;
    }
    await db.delete(coupons).where(eq(coupons.id, id));
    res.json({ ok: true });
  } catch (error) {
    console.error('Admin coupon delete failed:', error);
    res.status(500).json({ error: 'Could not delete coupon.' });
  }
});

// Unknown API routes return clean JSON 404
app.all('/api/*', (_req: Request, res: Response) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

// Ensure unexpected API errors always return JSON instead of HTML
app.use('/api', (err: unknown, _req: Request, res: Response, next: NextFunction) => {
  if (res.headersSent) {
    next(err);
    return;
  }
  console.error('Unhandled API error:', err);
  res.status(500).json({ error: 'Unexpected server error.' });
});

const __serverDir = path.dirname(fileURLToPath(import.meta.url));

async function startServer() {
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__serverDir, 'dist');
    const fallbackDistDir = path.resolve(process.cwd(), 'dist');
    const activeDistDir = fs.existsSync(path.join(distDir, 'index.html')) ? distDir : fallbackDistDir;
    app.use(express.static(activeDistDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(activeDistDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Mysore Mutton Center server running on http://0.0.0.0:${PORT}`);
  });
}

export { app };
export default app;

const isDirectRun =
  Boolean(process.argv[1]) &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectRun && !process.env['VERCEL']) {
  startServer().catch((err) => {
    console.error('Server failed to start:', err);
    process.exit(1);
  });
}
