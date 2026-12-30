import {
  boolean,
  doublePrecision,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  name: text('name').default('').notNull(),
  phone: text('phone').default('').notNull(),
  whatsapp: text('whatsapp').default('').notNull(),
  address: text('address').default('').notNull(),
  area: text('area').default('').notNull(),
  pincode: text('pincode').default('').notNull(),
  landmark: text('landmark').default('').notNull(),
  role: text('role').default('customer').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const categories = pgTable('categories', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  slug: text('slug').notNull().unique(),
  description: text('description').default('').notNull(),
  sortOrder: integer('sort_order').default(0).notNull(),
});

export const products = pgTable('products', {
  id: serial('id').primaryKey(),
  categoryId: integer('category_id')
    .references(() => categories.id, { onDelete: 'cascade' })
    .notNull(),
  name: text('name').notNull(),
  slug: text('slug').notNull().unique(),
  description: text('description').default('').notNull(),
  unit: text('unit').default('kg').notNull(), // 'kg' | 'piece'
  pricePaise: integer('price_paise').notNull(),
  offerPercent: integer('offer_percent').default(0).notNull(),
  featured: boolean('featured').default(false).notNull(),
  inStock: boolean('in_stock').default(true).notNull(),
  available: boolean('available').default(true).notNull(),
  stock: integer('stock'),
  cutKey: text('cut_key').default('').notNull(),
  imageUrl: text('image_url').default('').notNull(),
  sortOrder: integer('sort_order').default(0).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const serviceAreas = pgTable('service_areas', {
  id: serial('id').primaryKey(),
  pincode: text('pincode').notNull().unique(),
  name: text('name').notNull(),
  chargePaise: integer('charge_paise'),
  etaMinutes: integer('eta_minutes').default(90).notNull(),
  active: boolean('active').default(true).notNull(),
});

export const coupons = pgTable('coupons', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  percentOff: integer('percent_off').default(0).notNull(),
  flatPaise: integer('flat_paise').default(0).notNull(),
  minOrderPaise: integer('min_order_paise').default(0).notNull(),
  active: boolean('active').default(true).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const shopSettings = pgTable('shop_settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const orders = pgTable('orders', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  orderToken: text('order_token').notNull(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
  fulfilment: text('fulfilment').default('delivery').notNull(), // 'delivery' | 'pickup'
  customerName: text('customer_name').notNull(),
  customerPhone: text('customer_phone').notNull(),
  customerWhatsapp: text('customer_whatsapp').default('').notNull(),
  customerEmail: text('customer_email').default('').notNull(),
  address: text('address').default('').notNull(),
  area: text('area').default('').notNull(),
  pincode: text('pincode').default('').notNull(),
  landmark: text('landmark').default('').notNull(),
  latitude: doublePrecision('latitude'),
  longitude: doublePrecision('longitude'),
  instructions: text('instructions').default('').notNull(),
  distanceKm: doublePrecision('distance_km'),
  deliveryDate: text('delivery_date').notNull(),
  expectedEta: text('expected_eta').default('').notNull(),
  paymentMethod: text('payment_method').default('online').notNull(), // 'online' | 'cod' | 'upi'
  paymentStatus: text('payment_status').default('pending').notNull(), // 'pending' | 'paid' | 'failed' | 'cod_due' | 'upi_pending'
  status: text('status').default('placed').notNull(), // 'placed' | 'confirmed' | 'processing' | 'quality_check' | 'ready' | 'out_for_delivery' | 'delivered' | 'cancelled' | 'rejected' | 'delivery_failed'
  subtotalPaise: integer('subtotal_paise').notNull(),
  discountPaise: integer('discount_paise').default(0).notNull(),
  deliveryChargePaise: integer('delivery_charge_paise').default(0).notNull(),
  totalPaise: integer('total_paise').notNull(),
  couponCode: text('coupon_code').default('').notNull(),
  razorpayOrderId: text('razorpay_order_id').default('').notNull(),
  razorpayPaymentId: text('razorpay_payment_id').default('').notNull(),
  upiReference: text('upi_reference').default('').notNull(),
  idempotencyKey: text('idempotency_key').unique(),
  whatsappCustomerStatus: text('whatsapp_customer_status').default('pending').notNull(),
  whatsappCustomerDetail: text('whatsapp_customer_detail').default('').notNull(),
  whatsappShopStatus: text('whatsapp_shop_status').default('pending').notNull(),
  whatsappShopDetail: text('whatsapp_shop_detail').default('').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const orderItems = pgTable('order_items', {
  id: serial('id').primaryKey(),
  orderId: integer('order_id')
    .references(() => orders.id, { onDelete: 'cascade' })
    .notNull(),
  productId: integer('product_id').references(() => products.id, { onDelete: 'set null' }),
  productName: text('product_name').notNull(),
  unit: text('unit').notNull(),
  grams: integer('grams'),
  qty: integer('qty').notNull(),
  unitPricePaise: integer('unit_price_paise').notNull(),
  lineTotalPaise: integer('line_total_paise').notNull(),
});

export const orderHistory = pgTable('order_history', {
  id: serial('id').primaryKey(),
  orderId: integer('order_id')
    .references(() => orders.id, { onDelete: 'cascade' })
    .notNull(),
  status: text('status').notNull(),
  note: text('note').default('').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const reviews = pgTable('reviews', {
  id: serial('id').primaryKey(),
  orderId: integer('order_id').references(() => orders.id, { onDelete: 'set null' }),
  customerName: text('customer_name').notNull(),
  rating: integer('rating').notNull(),
  comment: text('comment').notNull(),
  approved: boolean('approved').default(true).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const whatsappLogs = pgTable('whatsapp_logs', {
  id: serial('id').primaryKey(),
  orderId: integer('order_id').references(() => orders.id, { onDelete: 'cascade' }),
  recipientRole: text('recipient_role').notNull(), // 'customer' | 'shop'
  recipientPhone: text('recipient_phone').notNull(),
  eventType: text('event_type').notNull(),
  providerStatus: text('provider_status').notNull(), // 'sent' | 'not_configured' | 'failed'
  messageId: text('message_id').default('').notNull(),
  errorMessage: text('error_message').default('').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});
