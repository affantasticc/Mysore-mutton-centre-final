var __defProp = Object.defineProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// server.ts
import "dotenv/config";
import crypto2 from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import { desc, eq as eq3, inArray, sql as sql2 } from "drizzle-orm";
import { z } from "zod";

// src/db/index.ts
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

// src/db/schema.ts
var schema_exports = {};
__export(schema_exports, {
  categories: () => categories,
  coupons: () => coupons,
  orderHistory: () => orderHistory,
  orderItems: () => orderItems,
  orders: () => orders,
  products: () => products,
  reviews: () => reviews,
  serviceAreas: () => serviceAreas,
  shopSettings: () => shopSettings,
  users: () => users,
  whatsappLogs: () => whatsappLogs
});
import {
  boolean,
  doublePrecision,
  integer,
  pgTable,
  serial,
  text,
  timestamp
} from "drizzle-orm/pg-core";
var users = pgTable("users", {
  id: serial("id").primaryKey(),
  uid: text("uid").notNull().unique(),
  email: text("email").notNull(),
  name: text("name").default("").notNull(),
  phone: text("phone").default("").notNull(),
  whatsapp: text("whatsapp").default("").notNull(),
  address: text("address").default("").notNull(),
  area: text("area").default("").notNull(),
  pincode: text("pincode").default("").notNull(),
  landmark: text("landmark").default("").notNull(),
  role: text("role").default("customer").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull()
});
var categories = pgTable("categories", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  description: text("description").default("").notNull(),
  sortOrder: integer("sort_order").default(0).notNull()
});
var products = pgTable("products", {
  id: serial("id").primaryKey(),
  categoryId: integer("category_id").references(() => categories.id, { onDelete: "cascade" }).notNull(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  description: text("description").default("").notNull(),
  unit: text("unit").default("kg").notNull(),
  // 'kg' | 'piece'
  pricePaise: integer("price_paise").notNull(),
  offerPercent: integer("offer_percent").default(0).notNull(),
  featured: boolean("featured").default(false).notNull(),
  inStock: boolean("in_stock").default(true).notNull(),
  available: boolean("available").default(true).notNull(),
  stock: integer("stock"),
  cutKey: text("cut_key").default("").notNull(),
  imageUrl: text("image_url").default("").notNull(),
  sortOrder: integer("sort_order").default(0).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull()
});
var serviceAreas = pgTable("service_areas", {
  id: serial("id").primaryKey(),
  pincode: text("pincode").notNull().unique(),
  name: text("name").notNull(),
  chargePaise: integer("charge_paise"),
  etaMinutes: integer("eta_minutes").default(90).notNull(),
  active: boolean("active").default(true).notNull()
});
var coupons = pgTable("coupons", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(),
  percentOff: integer("percent_off").default(0).notNull(),
  flatPaise: integer("flat_paise").default(0).notNull(),
  minOrderPaise: integer("min_order_paise").default(0).notNull(),
  active: boolean("active").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull()
});
var shopSettings = pgTable("shop_settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull()
});
var orders = pgTable("orders", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(),
  orderToken: text("order_token").notNull(),
  userId: integer("user_id").references(() => users.id, { onDelete: "set null" }),
  fulfilment: text("fulfilment").default("delivery").notNull(),
  // 'delivery' | 'pickup'
  customerName: text("customer_name").notNull(),
  customerPhone: text("customer_phone").notNull(),
  customerWhatsapp: text("customer_whatsapp").default("").notNull(),
  customerEmail: text("customer_email").default("").notNull(),
  address: text("address").default("").notNull(),
  area: text("area").default("").notNull(),
  pincode: text("pincode").default("").notNull(),
  landmark: text("landmark").default("").notNull(),
  latitude: doublePrecision("latitude"),
  longitude: doublePrecision("longitude"),
  instructions: text("instructions").default("").notNull(),
  distanceKm: doublePrecision("distance_km"),
  deliveryDate: text("delivery_date").notNull(),
  expectedEta: text("expected_eta").default("").notNull(),
  paymentMethod: text("payment_method").default("online").notNull(),
  // 'online' | 'cod' | 'upi'
  paymentStatus: text("payment_status").default("pending").notNull(),
  // 'pending' | 'paid' | 'failed' | 'cod_due' | 'upi_pending'
  status: text("status").default("placed").notNull(),
  // 'placed' | 'confirmed' | 'processing' | 'quality_check' | 'ready' | 'out_for_delivery' | 'delivered' | 'cancelled' | 'rejected' | 'delivery_failed'
  subtotalPaise: integer("subtotal_paise").notNull(),
  discountPaise: integer("discount_paise").default(0).notNull(),
  deliveryChargePaise: integer("delivery_charge_paise").default(0).notNull(),
  totalPaise: integer("total_paise").notNull(),
  couponCode: text("coupon_code").default("").notNull(),
  razorpayOrderId: text("razorpay_order_id").default("").notNull(),
  razorpayPaymentId: text("razorpay_payment_id").default("").notNull(),
  upiReference: text("upi_reference").default("").notNull(),
  idempotencyKey: text("idempotency_key").unique(),
  whatsappCustomerStatus: text("whatsapp_customer_status").default("pending").notNull(),
  whatsappCustomerDetail: text("whatsapp_customer_detail").default("").notNull(),
  whatsappShopStatus: text("whatsapp_shop_status").default("pending").notNull(),
  whatsappShopDetail: text("whatsapp_shop_detail").default("").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull()
});
var orderItems = pgTable("order_items", {
  id: serial("id").primaryKey(),
  orderId: integer("order_id").references(() => orders.id, { onDelete: "cascade" }).notNull(),
  productId: integer("product_id").references(() => products.id, { onDelete: "set null" }),
  productName: text("product_name").notNull(),
  unit: text("unit").notNull(),
  grams: integer("grams"),
  qty: integer("qty").notNull(),
  unitPricePaise: integer("unit_price_paise").notNull(),
  lineTotalPaise: integer("line_total_paise").notNull()
});
var orderHistory = pgTable("order_history", {
  id: serial("id").primaryKey(),
  orderId: integer("order_id").references(() => orders.id, { onDelete: "cascade" }).notNull(),
  status: text("status").notNull(),
  note: text("note").default("").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull()
});
var reviews = pgTable("reviews", {
  id: serial("id").primaryKey(),
  orderId: integer("order_id").references(() => orders.id, { onDelete: "set null" }),
  customerName: text("customer_name").notNull(),
  rating: integer("rating").notNull(),
  comment: text("comment").notNull(),
  approved: boolean("approved").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull()
});
var whatsappLogs = pgTable("whatsapp_logs", {
  id: serial("id").primaryKey(),
  orderId: integer("order_id").references(() => orders.id, { onDelete: "cascade" }),
  recipientRole: text("recipient_role").notNull(),
  // 'customer' | 'shop'
  recipientPhone: text("recipient_phone").notNull(),
  eventType: text("event_type").notNull(),
  providerStatus: text("provider_status").notNull(),
  // 'sent' | 'not_configured' | 'failed'
  messageId: text("message_id").default("").notNull(),
  errorMessage: text("error_message").default("").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull()
});

// src/db/index.ts
function isDatabaseConfigured() {
  return Boolean(
    process.env["SQL_HOST"] && process.env["SQL_USER"] && process.env["SQL_DB_NAME"]
  );
}
var createPool = () => {
  if (!global._postgresPool) {
    const sqlHost = process.env["SQL_HOST"];
    const parsedPort = process.env["SQL_PORT"] ? Number(process.env["SQL_PORT"]) : void 0;
    const isRemoteTcpHost = Boolean(
      sqlHost && !sqlHost.startsWith("/") && sqlHost !== "localhost" && sqlHost !== "127.0.0.1"
    );
    const ssl = process.env["SQL_SSL"] === "true" ? { rejectUnauthorized: false } : process.env["SQL_SSL"] === "false" ? false : isRemoteTcpHost ? { rejectUnauthorized: false } : void 0;
    global._postgresPool = new Pool({
      host: sqlHost,
      port: Number.isFinite(parsedPort) ? parsedPort : void 0,
      user: process.env["SQL_USER"],
      password: process.env["SQL_PASSWORD"],
      database: process.env["SQL_DB_NAME"],
      ssl,
      max: process.env["VERCEL"] ? 3 : 10,
      connectionTimeoutMillis: 15e3
    });
    global._postgresPool.on("error", (err) => {
      console.error("Unexpected error on idle SQL pool client:", err);
    });
  }
  return global._postgresPool;
};
var pool = createPool();
var db = drizzle(pool, { schema: schema_exports });

// src/lib/shop-data.ts
var SHOP_COORDS = {
  lat: 12.3186,
  lng: 76.6238
};
var ORDER_STATUS_LABELS = {
  placed: "Order placed",
  confirmed: "Order confirmed",
  processing: "Processing",
  quality_check: "Quality checking",
  ready: "Ready for dispatch",
  out_for_delivery: "Out for delivery",
  delivered: "Delivered",
  cancelled: "Order cancelled",
  rejected: "Order rejected",
  delivery_failed: "Delivery failed"
};
var PAYMENT_METHOD_LABELS = {
  online: "Online (Razorpay)",
  cod: "Cash on delivery",
  upi: "UPI / QR Transfer"
};
var PAYMENT_STATUS_LABELS = {
  pending: "Payment pending",
  paid: "Paid via Razorpay",
  failed: "Payment failed",
  cod_due: "Pay on delivery",
  upi_pending: "UPI verification pending"
};
var formatPaise = (paise) => "\u20B9" + (paise / 100).toLocaleString("en-IN", {
  minimumFractionDigits: paise % 100 ? 2 : 0,
  maximumFractionDigits: 2
});
var formatGrams = (grams) => grams >= 1e3 ? `${Number((grams / 1e3).toFixed(2))} kg` : `${grams} g`;
var formatItemQty = (item) => item.grams ? `${formatGrams(item.grams)} \xD7 ${item.qty}` : `${item.qty} ${item.unit === "piece" ? "pc" : "item"}`;
var formatDeliveryDate = (ymd) => {
  if (!ymd) return "";
  const [y, m, d] = ymd.split("-").map(Number);
  if (!y || !m || !d) return ymd;
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC"
  });
};
function normalizeIndianPhone(phone) {
  const digits = phone.replace(/\D/g, "");
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 12 && digits.startsWith("91")) return digits;
  if (digits.length === 11 && digits.startsWith("0")) return `91${digits.slice(1)}`;
  return digits;
}
function buildWaMeUrl(phone, text2) {
  const clean = normalizeIndianPhone(phone || "8073765624");
  return `https://wa.me/${clean}?text=${encodeURIComponent(text2)}`;
}
function haversineKm(lat1, lon1, lat2, lon2) {
  const toRad = (deg) => deg * Math.PI / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
function buildMapsPinUrl(lat, lng) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${lat},${lng}`)}`;
}
function buildUpiDeepLink(upiId, amountPaise, orderCode, payeeName = "Mysore Mutton Center") {
  if (!upiId) return "";
  const am = (amountPaise / 100).toFixed(2);
  return `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(payeeName)}&am=${encodeURIComponent(am)}&cu=INR&tn=${encodeURIComponent(`Order ${orderCode}`)}`;
}
function getAvailableDates(count = 6) {
  const out = [];
  const now = /* @__PURE__ */ new Date();
  const istNow = new Date(now.getTime() + 5.5 * 60 * 60 * 1e3);
  const cursor = new Date(Date.UTC(istNow.getUTCFullYear(), istNow.getUTCMonth(), istNow.getUTCDate()));
  while (out.length < count) {
    if (cursor.getUTCDay() !== 1) {
      out.push(cursor.toISOString().slice(0, 10));
    }
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return out;
}
function effectiveUnitPricePaise(pricePaise, offerPercent) {
  if (!offerPercent || offerPercent <= 0) return pricePaise;
  const clamped = Math.min(90, Math.max(0, offerPercent));
  return Math.round(pricePaise * (100 - clamped) / 100);
}
function linePricePaise(unit, unitPricePaise, grams, qty) {
  if (unit === "kg") {
    const g = grams ?? 500;
    const perUnit = Math.floor((unitPricePaise * g + 500) / 1e3);
    return perUnit * qty;
  }
  return unitPricePaise * qty;
}
var DEFAULT_SHOP_SETTINGS = {
  shop_name: "Mysore Mutton Center",
  tagline: "Fresh Meat. Quality You Trust.",
  address: "No. 2599, D-6, 6/1, 6/A, 3rd Main Road, Valmiki Road, Vontikoppal, Mysore Mahanagar Palike III Circle, Mysore, Karnataka 570002",
  phone: "9945396936",
  whatsapp: "8073765624",
  email: "mysoremuttoncenter@gmail.com",
  fssai: "21226199000799",
  hours: "Tuesday to Saturday: 7:30 AM to 9:00 PM\nSunday: 6:30 AM to 8:30 PM\nMonday: Closed (holiday)",
  delivery_charge_paise: "4000",
  delivery_radius_km: "5",
  free_above_paise: "0",
  min_order_paise: "0",
  min_weight_grams: "1000",
  eta_text: "Delivery on your chosen date",
  upi_id: ""
};
var SEED_CATEGORIES = [
  {
    name: "Fresh Mutton",
    slug: "fresh-mutton",
    description: "Everyday cuts for curry, biryani and fry",
    sortOrder: 1
  },
  {
    name: "Special Mutton Cuts",
    slug: "special-cuts",
    description: "Whole and speciality cuts",
    sortOrder: 2
  }
];
var SEED_PRODUCTS = [
  {
    categorySlug: "fresh-mutton",
    name: "Regular Mutton",
    slug: "regular-mutton",
    description: "Mixed pieces with bone for home curries.",
    unit: "kg",
    pricePaise: 82e3,
    offerPercent: 0,
    featured: true,
    cutKey: "chops",
    sortOrder: 1
  },
  {
    categorySlug: "fresh-mutton",
    name: "Boneless Mutton",
    slug: "boneless-mutton",
    description: "Cleaned boneless pieces.",
    unit: "kg",
    pricePaise: 125e3,
    offerPercent: 0,
    featured: true,
    cutKey: "leg",
    sortOrder: 2
  },
  {
    categorySlug: "fresh-mutton",
    name: "Curry Cut Mutton",
    slug: "curry-cut-mutton",
    description: "Even medium pieces, ready for the pot.",
    unit: "kg",
    pricePaise: 82e3,
    offerPercent: 0,
    featured: true,
    cutKey: "shoulder",
    sortOrder: 3
  },
  {
    categorySlug: "fresh-mutton",
    name: "Mutton Keema (with bone)",
    slug: "mutton-keema-with-bone",
    description: "Fresh mince made with bone.",
    unit: "kg",
    pricePaise: 82e3,
    offerPercent: 0,
    featured: false,
    cutKey: "shoulder",
    sortOrder: 4
  },
  {
    categorySlug: "fresh-mutton",
    name: "Mutton Keema (without bone)",
    slug: "mutton-keema-without-bone",
    description: "Fresh boneless mince.",
    unit: "kg",
    pricePaise: 125e3,
    offerPercent: 0,
    featured: false,
    cutKey: "leg",
    sortOrder: 5
  },
  {
    categorySlug: "fresh-mutton",
    name: "Mutton Chops",
    slug: "mutton-chops",
    description: "Chops with bone.",
    unit: "kg",
    pricePaise: 82e3,
    offerPercent: 0,
    featured: true,
    cutKey: "chops",
    sortOrder: 6
  },
  {
    categorySlug: "fresh-mutton",
    name: "Mutton Ribs",
    slug: "mutton-ribs",
    description: "Rib pieces.",
    unit: "kg",
    pricePaise: 82e3,
    offerPercent: 0,
    featured: false,
    cutKey: "ribs",
    sortOrder: 7
  },
  {
    categorySlug: "fresh-mutton",
    name: "Boti (1 set)",
    slug: "boti-1-set",
    description: "One set of cleaned goat tripe and intestines.",
    unit: "piece",
    pricePaise: 4e4,
    offerPercent: 0,
    featured: false,
    cutKey: "ribs",
    sortOrder: 8
  },
  {
    categorySlug: "fresh-mutton",
    name: "Mutton Paya (4 legs)",
    slug: "mutton-paya-4-legs",
    description: "Four goat legs for paya.",
    unit: "piece",
    pricePaise: 3e4,
    offerPercent: 0,
    featured: false,
    cutKey: "trotters",
    sortOrder: 9
  },
  {
    categorySlug: "special-cuts",
    name: "Mutton Leg",
    slug: "mutton-leg",
    description: "Sold by weight.",
    unit: "kg",
    pricePaise: 82e3,
    offerPercent: 0,
    featured: false,
    cutKey: "leg",
    sortOrder: 10
  },
  {
    categorySlug: "special-cuts",
    name: "Mutton Shoulder",
    slug: "mutton-shoulder",
    description: "Shoulder cut.",
    unit: "kg",
    pricePaise: 82e3,
    offerPercent: 0,
    featured: false,
    cutKey: "shoulder",
    sortOrder: 11
  },
  {
    categorySlug: "special-cuts",
    name: "Head Meat",
    slug: "head-meat",
    description: "Meat from the head.",
    unit: "kg",
    pricePaise: 32e3,
    offerPercent: 0,
    featured: false,
    cutKey: "head",
    sortOrder: 12
  },
  {
    categorySlug: "special-cuts",
    name: "Mutton Soup Bones",
    slug: "mutton-soup-bones",
    description: "Bones for soup and stock.",
    unit: "kg",
    pricePaise: 4e4,
    offerPercent: 0,
    featured: false,
    cutKey: "trotters",
    sortOrder: 13
  }
];
var SEED_AREAS = [
  { pincode: "570001", name: "Mysore Central / Nazarbad", etaMinutes: 90 },
  { pincode: "570002", name: "Vontikoppal / Valmiki Road", etaMinutes: 45 },
  { pincode: "570004", name: "Krishnamurthypuram / Lakshmipuram", etaMinutes: 75 },
  { pincode: "570009", name: "Saraswathipuram / Kuvempunagar", etaMinutes: 75 },
  { pincode: "570017", name: "Hebbal / Vijayanagar", etaMinutes: 90 },
  { pincode: "570023", name: "Kuvempunagar South", etaMinutes: 90 }
];
var SEED_COUPONS = [
  {
    code: "MMC50",
    percentOff: 0,
    flatPaise: 5e3,
    minOrderPaise: 1e5,
    active: true
  }
];

// src/lib/firebase-admin.ts
import { initializeApp, getApps, getApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";

// firebase-applet-config.json
var firebase_applet_config_default = {
  projectId: "axiomatic-transmitter-wdzmz",
  appId: "1:71436184773:web:9d23b7c7769f324ab514ac",
  apiKey: "AIzaSyCpnTiVbDIyFLKB80cs5KyxqfHooRQauDM",
  authDomain: "axiomatic-transmitter-wdzmz.firebaseapp.com",
  firestoreDatabaseId: "ai-studio-mysoremuttoncent-a7ca268f-23e2-459b-a17e-7e540dbc4e1a",
  storageBucket: "axiomatic-transmitter-wdzmz.firebasestorage.app",
  messagingSenderId: "71436184773",
  measurementId: "",
  oAuthClientId: "71436184773-j1so34k4uf1frcu1mfkqpprlb96ragb4.apps.googleusercontent.com",
  recaptchaSiteKey: ""
};

// src/lib/firebase-admin.ts
var adminApp = getApps().length ? getApp() : initializeApp({
  projectId: firebase_applet_config_default.projectId
});
var adminAuth = getAuth(adminApp);

// src/middleware/auth.ts
function isAdminEmail(email) {
  if (!email) return false;
  const configured = (process.env["ADMIN_EMAILS"] || "naveenmzma@gmail.com,mysoremuttoncenter@gmail.com").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
  return configured.includes(email.toLowerCase());
}
var requireAuth = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    res.status(401).json({ error: "Unauthorized: Please sign in." });
    return;
  }
  const token = authHeader.slice("Bearer ".length).trim();
  if (!token) {
    res.status(401).json({ error: "Unauthorized: Missing token." });
    return;
  }
  try {
    req.user = await adminAuth.verifyIdToken(token);
    next();
  } catch (error) {
    console.error("Error verifying Firebase ID token:", error);
    res.status(401).json({ error: "Unauthorized: Invalid session token." });
  }
};
var optionalAuth = async (req, _res, next) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith("Bearer ")) {
    const token = authHeader.slice("Bearer ".length).trim();
    if (token) {
      try {
        req.user = await adminAuth.verifyIdToken(token);
      } catch {
      }
    }
  }
  next();
};
var requireAdmin = async (req, res, next) => {
  await requireAuth(req, res, () => {
    if (!isAdminEmail(req.user?.email)) {
      res.status(403).json({ error: "Forbidden: Shop admin access required." });
      return;
    }
    next();
  });
};

// src/server/razorpay.ts
import crypto from "node:crypto";
function isRazorpayConfigured() {
  return Boolean(process.env["RAZORPAY_KEY_ID"] && process.env["RAZORPAY_KEY_SECRET"]);
}
function getRazorpayKeyId() {
  return process.env["RAZORPAY_KEY_ID"] || "";
}
async function createRazorpayOrder(input) {
  const keyId = process.env["RAZORPAY_KEY_ID"];
  const keySecret = process.env["RAZORPAY_KEY_SECRET"];
  if (!keyId || !keySecret) {
    throw new Error("Razorpay credentials are not configured on the server.");
  }
  const authHeader = "Basic " + Buffer.from(`${keyId}:${keySecret}`).toString("base64");
  const response = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: {
      Authorization: authHeader,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      amount: input.amountPaise,
      currency: "INR",
      receipt: input.receipt.slice(0, 40),
      notes: input.notes ?? {}
    })
  });
  if (!response.ok) {
    const errText = await response.text();
    console.error("Razorpay order creation failed:", response.status, errText);
    throw new Error("Could not initialize Razorpay order.");
  }
  const data = await response.json();
  return data;
}
function safeEqualHex(expectedHex, receivedHex) {
  if (!expectedHex || !receivedHex) return false;
  const a = Buffer.from(expectedHex, "utf8");
  const b = Buffer.from(receivedHex, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
function verifyRazorpayPaymentSignature(razorpayOrderId, razorpayPaymentId, razorpaySignature) {
  const keySecret = process.env["RAZORPAY_KEY_SECRET"];
  if (!keySecret) return false;
  const expected = crypto.createHmac("sha256", keySecret).update(`${razorpayOrderId}|${razorpayPaymentId}`).digest("hex");
  return safeEqualHex(expected, razorpaySignature);
}
function verifyRazorpayWebhookSignature(rawBody, signatureHeader) {
  const secret = process.env["RAZORPAY_WEBHOOK_SECRET"];
  if (!secret || !signatureHeader) return false;
  const expected = crypto.createHmac("sha256", secret).update(rawBody).digest("hex");
  return safeEqualHex(expected, signatureHeader);
}

// src/server/seed.ts
import { eq, sql } from "drizzle-orm";
var seedPromise = null;
var seeded = false;
async function runSeed() {
  try {
    const settingsRows = Object.entries(DEFAULT_SHOP_SETTINGS).map(([key, value]) => ({ key, value }));
    if (settingsRows.length > 0) {
      await db.insert(shopSettings).values(settingsRows).onConflictDoNothing({ target: shopSettings.key });
    }
    if (SEED_CATEGORIES.length > 0) {
      await db.insert(categories).values(SEED_CATEGORIES).onConflictDoNothing({ target: categories.slug });
    }
    const catRows = await db.select().from(categories);
    const catBySlug = new Map(catRows.map((c) => [c.slug, c.id]));
    const countRes = await db.select({ count: sql`count(*)::int` }).from(products);
    if ((countRes[0]?.count ?? 0) === 0) {
      const productRows = SEED_PRODUCTS.flatMap((prod) => {
        const categoryId = catBySlug.get(prod.categorySlug);
        if (!categoryId) return [];
        return [
          {
            categoryId,
            name: prod.name,
            slug: prod.slug,
            description: prod.description,
            unit: prod.unit,
            pricePaise: prod.pricePaise,
            offerPercent: prod.offerPercent,
            featured: prod.featured,
            inStock: true,
            available: true,
            stock: null,
            cutKey: prod.cutKey,
            imageUrl: "",
            sortOrder: prod.sortOrder
          }
        ];
      });
      if (productRows.length > 0) {
        await db.insert(products).values(productRows).onConflictDoNothing({ target: products.slug });
      }
    }
    if (SEED_AREAS.length > 0) {
      await db.insert(serviceAreas).values(
        SEED_AREAS.map((area) => ({
          pincode: area.pincode,
          name: area.name,
          chargePaise: null,
          etaMinutes: area.etaMinutes,
          active: true
        }))
      ).onConflictDoNothing({ target: serviceAreas.pincode });
    }
    if (SEED_COUPONS.length > 0) {
      await db.insert(coupons).values(SEED_COUPONS).onConflictDoNothing({ target: coupons.code });
    }
    const existingWa = await db.select().from(shopSettings).where(eq(shopSettings.key, "whatsapp"));
    if (!existingWa[0]?.value) {
      await db.insert(shopSettings).values({ key: "whatsapp", value: DEFAULT_SHOP_SETTINGS.whatsapp }).onConflictDoUpdate({
        target: shopSettings.key,
        set: { value: DEFAULT_SHOP_SETTINGS.whatsapp }
      });
    }
    seeded = true;
  } catch (error) {
    console.error("Database seed failed:", error);
    throw new Error("Failed to initialize shop catalog.", { cause: error });
  }
}
async function ensureSeeded() {
  if (seeded) return;
  if (!seedPromise) {
    seedPromise = runSeed().finally(() => {
      seedPromise = null;
    });
  }
  await seedPromise;
}

// src/server/whatsapp.ts
import { eq as eq2 } from "drizzle-orm";
function isWhatsAppConfigured() {
  return Boolean(process.env["WHATSAPP_ACCESS_TOKEN"] && process.env["WHATSAPP_PHONE_NUMBER_ID"]);
}
function buildOrderSummaryText(order, forShop = false) {
  const lines = order.items.map(
    (item) => `\u2022 ${item.productName} (${formatItemQty(item)})`
  );
  const statusLabel = ORDER_STATUS_LABELS[order.status] || order.status;
  const payMethod = PAYMENT_METHOD_LABELS[order.paymentMethod] || order.paymentMethod;
  const payStatus = PAYMENT_STATUS_LABELS[order.paymentStatus] || order.paymentStatus;
  const addressParts = [
    order.address,
    order.area ? order.area : "",
    order.landmark ? `Near ${order.landmark}` : "",
    order.pincode ? `Mysore ${order.pincode}` : ""
  ].filter(Boolean);
  const fulfilmentLine = order.fulfilment === "pickup" ? "Store Pickup \u2014 Valmiki Road, Vontikoppal, Mysore 570002" : `Delivery: ${addressParts.join(", ")}`;
  const mapLine = order.fulfilment === "delivery" && typeof order.latitude === "number" && typeof order.longitude === "number" ? `Map pin: ${buildMapsPinUrl(order.latitude, order.longitude)}` : "";
  const waDiffLine = order.customerWhatsapp && order.customerWhatsapp !== order.customerPhone ? `WhatsApp: +91 ${normalizeIndianPhone(order.customerWhatsapp).slice(-10)}` : "";
  if (forShop) {
    return [
      `NEW ORDER \u2014 Mysore Mutton Center`,
      `Order: ${order.code}`,
      `Status: ${statusLabel}`,
      `Customer: ${order.customerName} (+91 ${normalizeIndianPhone(order.customerPhone).slice(-10)})`,
      waDiffLine,
      fulfilmentLine,
      mapLine,
      `Date: ${formatDeliveryDate(order.deliveryDate)}${order.expectedEta ? ` (${order.expectedEta})` : ""}`,
      ``,
      `Items:`,
      ...lines,
      ``,
      `Total: ${formatPaise(order.totalPaise)}`,
      `Payment: ${payMethod} \u2014 ${payStatus}${order.razorpayPaymentId ? ` (ID: ${order.razorpayPaymentId})` : ""}`
    ].filter((line) => line !== void 0 && !(line === "" && false)).filter((line, idx, arr) => !(line === "" && arr[idx - 1] === "")).join("\n");
  }
  return [
    `Namaskara ${order.customerName},`,
    `Your order with *Mysore Mutton Center* is *${statusLabel}*!`,
    ``,
    `Order Code: ${order.code}`,
    `Date: ${formatDeliveryDate(order.deliveryDate)}${order.expectedEta ? ` (${order.expectedEta})` : ""}`,
    fulfilmentLine,
    mapLine,
    ``,
    `Items:`,
    ...lines,
    ``,
    `Total: ${formatPaise(order.totalPaise)}`,
    `Payment: ${payMethod} (${payStatus})${order.razorpayPaymentId ? `
Payment ID: ${order.razorpayPaymentId}` : ""}`,
    ``,
    `Thank you for trusting Mysore Mutton Center since 2001.`,
    `FSSAI Reg. No. 21226199000799`,
    `Call: +91 9945396936 | WhatsApp: +91 8073765624`
  ].filter((line) => line !== "").join("\n").replace("Items:", "\nItems:").replace("Total:", "\nTotal:").replace("Thank you", "\nThank you");
}
function buildStatusUpdateText(order) {
  const statusLabel = ORDER_STATUS_LABELS[order.status] || order.status;
  return [
    `Mysore Mutton Center \u2014 Order Update`,
    `Hi ${order.customerName}, your order *${order.code}* is now: *${statusLabel}*.`,
    `Total: ${formatPaise(order.totalPaise)} | Date: ${formatDeliveryDate(order.deliveryDate)}`,
    `For help, call +91 9945396936 or WhatsApp +91 8073765624.`
  ].join("\n");
}
async function sendMetaWhatsAppMessage(toPhone, textBody, templateVars) {
  const token = process.env["WHATSAPP_ACCESS_TOKEN"];
  const phoneNumberId = process.env["WHATSAPP_PHONE_NUMBER_ID"];
  const templateName = process.env["WHATSAPP_ORDER_TEMPLATE"];
  const templateLang = process.env["WHATSAPP_TEMPLATE_LANG"] || "en_US";
  if (!token || !phoneNumberId) {
    return {
      status: "not_configured",
      messageId: "",
      detail: "WhatsApp Cloud API credentials are not configured yet."
    };
  }
  const recipient = normalizeIndianPhone(toPhone);
  if (!recipient || recipient.length < 11) {
    return {
      status: "failed",
      messageId: "",
      detail: "Invalid recipient phone number."
    };
  }
  const endpoint = `https://graph.facebook.com/v20.0/${encodeURIComponent(phoneNumberId)}/messages`;
  const payload = templateName && templateVars ? {
    messaging_product: "whatsapp",
    to: recipient,
    type: "template",
    template: {
      name: templateName,
      language: { code: templateLang },
      components: [
        {
          type: "body",
          parameters: [
            { type: "text", text: templateVars.customerName },
            { type: "text", text: templateVars.code },
            { type: "text", text: templateVars.totalFormatted },
            { type: "text", text: templateVars.dateFormatted }
          ]
        }
      ]
    }
  } : {
    messaging_product: "whatsapp",
    to: recipient,
    type: "text",
    text: { body: textBody }
  };
  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify(payload)
    });
    const raw = await res.json().catch(() => ({}));
    if (!res.ok) {
      const errMsg = raw?.error?.message || `WhatsApp API HTTP ${res.status}`;
      console.error("WhatsApp send failed:", res.status, errMsg);
      return {
        status: "failed",
        messageId: "",
        detail: errMsg
      };
    }
    const messageId = raw?.messages?.[0]?.id || "";
    return {
      status: "sent",
      messageId,
      detail: `Delivered to WhatsApp (+${recipient})`
    };
  } catch (error) {
    console.error("WhatsApp network error:", error);
    return {
      status: "failed",
      messageId: "",
      detail: "Network error contacting WhatsApp Cloud API."
    };
  }
}
async function dispatchOrderWhatsAppConfirmation(order, eventType = "order_confirmed") {
  const shopWhatsApp = process.env["SHOP_WHATSAPP_NUMBER"] || "8073765624";
  const customerText = eventType === "order_confirmed" ? buildOrderSummaryText(order, false) : buildStatusUpdateText(order);
  const customerTargetPhone = order.customerWhatsapp || order.customerPhone;
  const customerResult = await sendMetaWhatsAppMessage(
    customerTargetPhone,
    customerText,
    eventType === "order_confirmed" ? {
      code: order.code,
      customerName: order.customerName,
      totalFormatted: formatPaise(order.totalPaise),
      dateFormatted: formatDeliveryDate(order.deliveryDate)
    } : void 0
  );
  await db.insert(whatsappLogs).values({
    orderId: order.orderId,
    recipientRole: "customer",
    recipientPhone: normalizeIndianPhone(customerTargetPhone),
    eventType,
    providerStatus: customerResult.status,
    messageId: customerResult.messageId,
    errorMessage: customerResult.status === "failed" ? customerResult.detail : ""
  });
  let shopResult = null;
  if (eventType === "order_confirmed") {
    const shopText = buildOrderSummaryText(order, true);
    shopResult = await sendMetaWhatsAppMessage(shopWhatsApp, shopText);
    await db.insert(whatsappLogs).values({
      orderId: order.orderId,
      recipientRole: "shop",
      recipientPhone: normalizeIndianPhone(shopWhatsApp),
      eventType: "shop_alert",
      providerStatus: shopResult.status,
      messageId: shopResult.messageId,
      errorMessage: shopResult.status === "failed" ? shopResult.detail : ""
    });
  }
  await db.update(orders).set({
    whatsappCustomerStatus: customerResult.status,
    whatsappCustomerDetail: customerResult.detail,
    ...shopResult ? {
      whatsappShopStatus: shopResult.status,
      whatsappShopDetail: shopResult.detail
    } : {},
    updatedAt: /* @__PURE__ */ new Date()
  }).where(eq2(orders.id, order.orderId));
  return { customer: customerResult, shop: shopResult };
}

// server.ts
var app = express();
var PORT = Number(process.env["PORT"] || 3e3);
var IS_PROD = process.env["NODE_ENV"] === "production";
app.set("trust proxy", 1);
app.use((_req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  next();
});
app.post(
  "/api/webhooks/razorpay",
  express.raw({ type: "application/json", limit: "256kb" }),
  async (req, res) => {
    try {
      const signature = String(req.headers["x-razorpay-signature"] || "");
      const rawBody = Buffer.isBuffer(req.body) ? req.body : Buffer.from("");
      if (!verifyRazorpayWebhookSignature(rawBody, signature)) {
        res.status(401).json({ error: "Invalid webhook signature" });
        return;
      }
      const event = JSON.parse(rawBody.toString("utf8"));
      if (event.event === "payment.captured" || event.event === "order.paid") {
        const rzpOrderId = event.payload?.payment?.entity?.order_id || event.payload?.order?.entity?.id || "";
        const rzpPaymentId = event.payload?.payment?.entity?.id || "";
        if (rzpOrderId) {
          const matched = await db.select().from(orders).where(eq3(orders.razorpayOrderId, rzpOrderId));
          const order = matched[0];
          if (order && order.paymentStatus !== "paid") {
            await markOrderPaidAndConfirm(order.id, rzpPaymentId || order.razorpayPaymentId, "Verified via Razorpay webhook");
          }
        }
      }
      res.json({ ok: true });
    } catch (error) {
      console.error("Webhook handling failed:", error);
      res.status(500).json({ error: "Webhook processing failed" });
    }
  }
);
app.use(express.json({ limit: "512kb" }));
function safeTokenEquals(expected, provided) {
  if (!expected || !provided) return false;
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(provided, "utf8");
  if (a.length !== b.length) return false;
  return crypto2.timingSafeEqual(a, b);
}
function generateOrderCode() {
  const ist = new Date(Date.now() + 5.5 * 60 * 60 * 1e3);
  const yy = String(ist.getUTCFullYear()).slice(-2);
  const mm = String(ist.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(ist.getUTCDate()).padStart(2, "0");
  const suffix = crypto2.randomBytes(3).toString("hex").toUpperCase().slice(0, 5);
  return `MMC-${yy}${mm}${dd}-${suffix}`;
}
async function getSettingsMap() {
  const rows = await db.select().from(shopSettings);
  const map = {};
  for (const row of rows) {
    map[row.key] = row.value;
  }
  return map;
}
async function getOrCreateDbUser(uid, email, name) {
  const role = isAdminEmail(email) ? "admin" : "customer";
  const result = await db.insert(users).values({
    uid,
    email,
    name: name || "",
    role
  }).onConflictDoUpdate({
    target: users.uid,
    set: {
      email,
      role,
      updatedAt: /* @__PURE__ */ new Date()
    }
  }).returning();
  return result[0];
}
var cartItemSchema = z.object({
  productId: z.number().int().positive(),
  grams: z.number().int().min(100).max(2e4).nullable().optional(),
  qty: z.number().int().min(1).max(50)
});
var quoteRequestSchema = z.object({
  items: z.array(cartItemSchema).min(1).max(40),
  fulfilment: z.enum(["delivery", "pickup"]).default("delivery"),
  pincode: z.string().trim().max(10).optional().default(""),
  couponCode: z.string().trim().max(40).optional().default(""),
  lat: z.number().min(-90).max(90).nullable().optional(),
  lng: z.number().min(-180).max(180).nullable().optional()
});
var createOrderSchema = quoteRequestSchema.extend({
  customerName: z.string().trim().min(2).max(120),
  customerPhone: z.string().trim().transform((v) => v.replace(/\D/g, "")).refine((v) => v.length === 10 || v.length === 12 && v.startsWith("91"), {
    message: "Please enter a valid 10-digit Indian mobile number."
  }),
  customerWhatsapp: z.string().trim().optional().default("").transform((v) => v.replace(/\D/g, "")),
  customerEmail: z.string().trim().email().max(160).optional().or(z.literal("")),
  address: z.string().trim().max(400).optional().default(""),
  area: z.string().trim().max(160).optional().default(""),
  landmark: z.string().trim().max(160).optional().default(""),
  instructions: z.string().trim().max(400).optional().default(""),
  deliveryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  paymentMethod: z.enum(["online", "cod", "upi"]),
  idempotencyKey: z.string().trim().min(6).max(120).optional()
});
async function computeQuote(input) {
  const settings = await getSettingsMap();
  const minWeightGrams = Number(settings["min_weight_grams"] || 1e3);
  const minOrderPaise = Number(settings["min_order_paise"] || 0);
  const defaultDeliveryPaise = Number(settings["delivery_charge_paise"] || 4e3);
  const freeAbovePaise = Number(settings["free_above_paise"] || 0);
  const radiusKm = Number(settings["delivery_radius_km"] || 5);
  const ids = [...new Set(input.items.map((i) => i.productId))];
  const prodRows = await db.select().from(products).where(inArray(products.id, ids));
  const prodMap = new Map(prodRows.map((p) => [p.id, p]));
  const errors = [];
  const lineItems = [];
  let subtotalPaise = 0;
  let totalGrams = 0;
  for (const item of input.items) {
    const product = prodMap.get(item.productId);
    if (!product || !product.available) {
      errors.push("One or more items in your cart are no longer available.");
      continue;
    }
    if (!product.inStock) {
      errors.push(`${product.name} is currently out of stock.`);
      continue;
    }
    const isKg = product.unit === "kg";
    let grams = null;
    if (isKg) {
      grams = item.grams ?? 500;
      if (grams < 100 || grams > 2e4 || grams % 50 !== 0) {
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
      lineTotalPaise
    });
  }
  let couponCode = "";
  let couponMessage = "";
  let discountPaise = 0;
  if (input.couponCode) {
    const normalizedCode = input.couponCode.trim().toUpperCase();
    const matched = await db.select().from(coupons).where(eq3(coupons.code, normalizedCode));
    const coupon = matched[0];
    if (!coupon || !coupon.active) {
      couponMessage = "Invalid or expired coupon code.";
    } else if (subtotalPaise < coupon.minOrderPaise) {
      couponMessage = `Minimum order of \u20B9${(coupon.minOrderPaise / 100).toFixed(0)} required for ${coupon.code}.`;
    } else {
      couponCode = coupon.code;
      const pct = Math.round(subtotalPaise * coupon.percentOff / 100);
      discountPaise = Math.min(subtotalPaise, coupon.flatPaise + pct);
      couponMessage = `Coupon ${coupon.code} applied.`;
    }
  }
  let deliveryChargePaise = 0;
  let areaName = "";
  let etaMinutes = null;
  let distanceKm = null;
  if (input.fulfilment === "delivery") {
    if (totalGrams > 0 && totalGrams < minWeightGrams) {
      errors.push(
        `Minimum ${(minWeightGrams / 1e3).toFixed(1).replace(/\.0$/, "")} kg total weight is required for home delivery. Choose Store Pickup for smaller orders.`
      );
    }
    if (minOrderPaise > 0 && subtotalPaise < minOrderPaise) {
      errors.push(`Minimum order value of \u20B9${(minOrderPaise / 100).toFixed(0)} required for delivery.`);
    }
    deliveryChargePaise = freeAbovePaise > 0 && subtotalPaise >= freeAbovePaise ? 0 : defaultDeliveryPaise;
    if (input.pincode) {
      const areas = await db.select().from(serviceAreas).where(eq3(serviceAreas.pincode, input.pincode));
      const area = areas[0];
      if (!area || !area.active) {
        errors.push(`We don't deliver to pincode ${input.pincode} yet. You can still choose store pickup.`);
      } else {
        areaName = area.name;
        etaMinutes = area.etaMinutes;
        if (area.chargePaise !== null && area.chargePaise !== void 0) {
          deliveryChargePaise = freeAbovePaise > 0 && subtotalPaise >= freeAbovePaise ? 0 : area.chargePaise;
        }
      }
    }
    if (typeof input.lat === "number" && typeof input.lng === "number") {
      distanceKm = Number(
        haversineKm(SHOP_COORDS.lat, SHOP_COORDS.lng, input.lat, input.lng).toFixed(2)
      );
      if (distanceKm > radiusKm) {
        errors.push(
          `Your pinned location is ${distanceKm} km from the shop (outside our ${radiusKm} km delivery radius). Please choose store pickup.`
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
    errors
  };
}
async function loadOrderResponse(orderId, includeSecret = false) {
  const rows = await db.select().from(orders).where(eq3(orders.id, orderId));
  const order = rows[0];
  if (!order) return null;
  const [items, history, reviewRows, settings] = await Promise.all([
    db.select().from(orderItems).where(eq3(orderItems.orderId, order.id)),
    db.select().from(orderHistory).where(eq3(orderHistory.orderId, order.id)).orderBy(desc(orderHistory.createdAt)),
    db.select({ id: reviews.id }).from(reviews).where(eq3(reviews.orderId, order.id)).limit(1),
    getSettingsMap()
  ]);
  const shopWhatsApp = settings["whatsapp"] || "8073765624";
  const shopName = settings["shop_name"] || "Mysore Mutton Center";
  const upiId = settings["upi_id"] || "";
  const msgPayload = {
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
    items
  };
  const summaryText = buildOrderSummaryText(msgPayload, true);
  return {
    id: order.id,
    code: order.code,
    ...includeSecret ? { orderToken: order.orderToken } : {},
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
      buildOrderSummaryText(msgPayload, false)
    ),
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
    items,
    history
  };
}
async function markOrderPaidAndConfirm(orderId, razorpayPaymentId, note) {
  const existingRows = await db.select().from(orders).where(eq3(orders.id, orderId));
  const order = existingRows[0];
  if (!order) return null;
  await db.update(orders).set({
    paymentStatus: "paid",
    status: order.status === "placed" ? "confirmed" : order.status,
    razorpayPaymentId,
    updatedAt: /* @__PURE__ */ new Date()
  }).where(eq3(orders.id, orderId));
  await db.insert(orderHistory).values({
    orderId,
    status: "confirmed",
    note
  });
  const items = await db.select().from(orderItems).where(eq3(orderItems.orderId, orderId));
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
      paymentStatus: "paid",
      status: "confirmed",
      totalPaise: order.totalPaise,
      razorpayPaymentId,
      items
    },
    "order_confirmed"
  );
  return loadOrderResponse(orderId);
}
async function canReadOrder(req, order) {
  const tokenHeader = String(req.headers["x-order-token"] || req.query["token"] || "");
  if (tokenHeader && safeTokenEquals(order.orderToken, tokenHeader)) {
    return true;
  }
  if (req.user) {
    if (isAdminEmail(req.user.email)) return true;
    if (order.userId) {
      const dbUsers = await db.select().from(users).where(eq3(users.uid, req.user.uid));
      if (dbUsers[0]?.id === order.userId) return true;
    }
    if (req.user.email && order.customerEmail && order.customerEmail.toLowerCase() === req.user.email.toLowerCase()) {
      return true;
    }
  }
  return false;
}
app.get("/api/health", async (_req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (!isDatabaseConfigured()) {
    res.status(503).json({
      ok: false,
      db: false,
      error: "Database environment variables are not configured on this server."
    });
    return;
  }
  try {
    await db.execute(sql2`SELECT 1`);
    res.json({ ok: true, db: true });
  } catch (error) {
    console.error("Health check database error:", error);
    res.status(503).json({ ok: false, db: false, error: "Database unavailable." });
  }
});
app.get("/api/shop", async (_req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (!isDatabaseConfigured()) {
    res.status(503).json({
      error: "Database is not configured on this server. Add SQL_HOST, SQL_USER, SQL_PASSWORD, and SQL_DB_NAME in your hosting environment."
    });
    return;
  }
  try {
    await ensureSeeded();
    const [settingsMap, catRows, prodRows, areaRows, reviewRows] = await Promise.all([
      getSettingsMap(),
      db.select().from(categories).orderBy(categories.sortOrder, categories.id),
      db.select().from(products).where(eq3(products.available, true)).orderBy(products.sortOrder, products.id),
      db.select().from(serviceAreas).where(eq3(serviceAreas.active, true)).orderBy(serviceAreas.pincode),
      db.select().from(reviews).where(eq3(reviews.approved, true)).orderBy(desc(reviews.createdAt)).limit(20)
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
      imageUrl: p.imageUrl
    }));
    res.json({
      settings: {
        shop_name: settingsMap["shop_name"] || "Mysore Mutton Center",
        tagline: settingsMap["tagline"] || "Fresh Meat. Quality You Trust.",
        address: settingsMap["address"] || "",
        phone: settingsMap["phone"] || "9945396936",
        whatsapp: settingsMap["whatsapp"] || "8073765624",
        email: settingsMap["email"] || "mysoremuttoncenter@gmail.com",
        fssai: settingsMap["fssai"] || "21226199000799",
        hours: settingsMap["hours"] || "",
        delivery_charge_paise: Number(settingsMap["delivery_charge_paise"] || 4e3),
        delivery_radius_km: Number(settingsMap["delivery_radius_km"] || 5),
        free_above_paise: Number(settingsMap["free_above_paise"] || 0),
        min_order_paise: Number(settingsMap["min_order_paise"] || 0),
        min_weight_grams: Number(settingsMap["min_weight_grams"] || 1e3),
        eta_text: settingsMap["eta_text"] || "Delivery on your chosen date",
        upi_id: settingsMap["upi_id"] || ""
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
        upi: Boolean(settingsMap["upi_id"])
      },
      whatsappConfigured: isWhatsAppConfigured()
    });
  } catch (error) {
    console.error("Failed to load shop catalog:", error);
    res.status(500).json({ error: "Could not load shop catalog. Please try again." });
  }
});
app.post("/api/quote", async (req, res) => {
  try {
    await ensureSeeded();
    const parsed = quoteRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid cart data.", details: parsed.error.flatten() });
      return;
    }
    const quote = await computeQuote(parsed.data);
    res.json(quote);
  } catch (error) {
    console.error("Quote calculation failed:", error);
    res.status(500).json({ error: "Failed to calculate quote." });
  }
});
app.post("/api/orders", optionalAuth, async (req, res) => {
  try {
    await ensureSeeded();
    const parsed = createOrderSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || "Please check all required checkout fields."
      });
      return;
    }
    const input = parsed.data;
    const phoneDigits = normalizeIndianPhone(input.customerPhone).slice(-10);
    if (input.fulfilment === "delivery") {
      if (!input.address || input.address.trim().length < 6) {
        res.status(400).json({ error: "Please enter your complete delivery address." });
        return;
      }
      if (!/^\d{6}$/.test(input.pincode)) {
        res.status(400).json({ error: "Please enter a valid 6-digit Mysore pincode." });
        return;
      }
    }
    if (input.idempotencyKey) {
      const existing = await db.select().from(orders).where(eq3(orders.idempotencyKey, input.idempotencyKey));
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
      res.status(400).json({ error: "Your cart is empty." });
      return;
    }
    const settings = await getSettingsMap();
    if (input.paymentMethod === "online" && !isRazorpayConfigured()) {
      res.status(503).json({
        error: "Online Razorpay payment is not configured yet. Please select Cash on Delivery or configure Razorpay keys in Secrets."
      });
      return;
    }
    if (input.paymentMethod === "upi" && !settings["upi_id"]) {
      res.status(400).json({ error: "UPI transfer is currently unavailable. Please choose Online or Cash on Delivery." });
      return;
    }
    let linkedUserId = null;
    if (req.user?.uid) {
      const dbUser = await getOrCreateDbUser(
        req.user.uid,
        req.user.email || input.customerEmail || "",
        input.customerName
      );
      linkedUserId = dbUser?.id ?? null;
    }
    const code = generateOrderCode();
    const orderToken = crypto2.randomBytes(24).toString("hex");
    const isCod = input.paymentMethod === "cod";
    const initialStatus = isCod ? "confirmed" : "placed";
    const initialPaymentStatus = isCod ? "cod_due" : input.paymentMethod === "upi" ? "upi_pending" : "pending";
    const whatsappDigits = input.customerWhatsapp && input.customerWhatsapp.length >= 10 ? normalizeIndianPhone(input.customerWhatsapp).slice(-10) : phoneDigits;
    const expectedEta = input.fulfilment === "pickup" ? "Ready for collection on your chosen date" : quote.etaMinutes ? `Approx. ${quote.etaMinutes} min after dispatch` : settings["eta_text"] || "Delivery on your chosen date";
    const inserted = await db.insert(orders).values({
      code,
      orderToken,
      userId: linkedUserId,
      fulfilment: input.fulfilment,
      customerName: input.customerName,
      customerPhone: phoneDigits,
      customerWhatsapp: whatsappDigits,
      customerEmail: input.customerEmail || req.user?.email || "",
      address: input.fulfilment === "delivery" ? input.address : "Store Pickup \u2014 Valmiki Road, Vontikoppal",
      area: input.fulfilment === "delivery" ? input.area || quote.areaName : "Vontikoppal",
      pincode: input.fulfilment === "delivery" ? input.pincode : "570002",
      landmark: input.landmark,
      latitude: input.fulfilment === "delivery" && typeof input.lat === "number" ? input.lat : null,
      longitude: input.fulfilment === "delivery" && typeof input.lng === "number" ? input.lng : null,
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
      idempotencyKey: input.idempotencyKey ?? null
    }).returning();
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
        lineTotalPaise: item.lineTotalPaise
      }))
    );
    await db.insert(orderHistory).values({
      orderId: createdOrder.id,
      status: initialStatus,
      note: isCod ? "Cash on delivery order confirmed." : input.paymentMethod === "upi" ? "Order placed \u2014 awaiting UPI reference." : "Order placed \u2014 awaiting Razorpay payment."
    });
    if (linkedUserId) {
      await db.update(users).set({
        name: input.customerName,
        phone: phoneDigits,
        whatsapp: whatsappDigits,
        ...input.fulfilment === "delivery" ? {
          address: input.address,
          area: input.area || quote.areaName,
          pincode: input.pincode,
          landmark: input.landmark
        } : {},
        updatedAt: /* @__PURE__ */ new Date()
      }).where(eq3(users.id, linkedUserId));
    }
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
          items: quote.items
        },
        "order_confirmed"
      );
    }
    const responseOrder = await loadOrderResponse(createdOrder.id, true);
    res.status(201).json({ order: responseOrder });
  } catch (error) {
    console.error("Order creation failed:", error);
    res.status(500).json({ error: "Could not place order. Please try again." });
  }
});
app.post("/api/track", async (req, res) => {
  try {
    await ensureSeeded();
    const schema = z.object({
      code: z.string().trim().min(4).max(40),
      phone: z.string().trim().min(4).max(20)
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Please enter both order code and mobile number." });
      return;
    }
    const code = parsed.data.code.toUpperCase();
    const providedDigits = parsed.data.phone.replace(/\D/g, "").slice(-10);
    const matched = await db.select().from(orders).where(eq3(orders.code, code));
    const order = matched[0];
    if (!order || order.customerPhone.slice(-10) !== providedDigits) {
      res.status(404).json({ error: "No matching order found for that code and phone number." });
      return;
    }
    const payload = await loadOrderResponse(order.id, true);
    res.json({ order: payload });
  } catch (error) {
    console.error("Track order failed:", error);
    res.status(500).json({ error: "Could not look up order." });
  }
});
app.get("/api/orders/:code", optionalAuth, async (req, res) => {
  try {
    await ensureSeeded();
    const code = String(req.params["code"] || "").toUpperCase();
    const matched = await db.select().from(orders).where(eq3(orders.code, code));
    const order = matched[0];
    if (!order) {
      res.status(404).json({ error: "Order not found." });
      return;
    }
    const allowed = await canReadOrder(req, order);
    if (!allowed) {
      res.status(403).json({ error: "Please enter your order code and phone number on Track Order to view this order." });
      return;
    }
    const payload = await loadOrderResponse(order.id, false);
    res.json({ order: payload });
  } catch (error) {
    console.error("Order fetch failed:", error);
    res.status(500).json({ error: "Could not fetch order details." });
  }
});
app.post("/api/orders/:code/pay", optionalAuth, async (req, res) => {
  try {
    await ensureSeeded();
    if (!isRazorpayConfigured()) {
      res.status(503).json({ error: "Razorpay is not configured on the server yet." });
      return;
    }
    const code = String(req.params["code"] || "").toUpperCase();
    const matched = await db.select().from(orders).where(eq3(orders.code, code));
    const order = matched[0];
    if (!order) {
      res.status(404).json({ error: "Order not found." });
      return;
    }
    if (!await canReadOrder(req, order)) {
      res.status(403).json({ error: "Unauthorized order access." });
      return;
    }
    if (order.paymentStatus === "paid") {
      res.status(400).json({ error: "This order is already paid." });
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
          customer_phone: order.customerPhone
        }
      });
      rzpOrderId = rzpOrder.id;
      await db.update(orders).set({ razorpayOrderId: rzpOrderId, updatedAt: /* @__PURE__ */ new Date() }).where(eq3(orders.id, order.id));
    }
    res.json({
      key: getRazorpayKeyId(),
      razorpayOrderId: rzpOrderId,
      amount: order.totalPaise,
      currency: "INR",
      name: "Mysore Mutton Center",
      description: `Order ${order.code}`,
      prefill: {
        name: order.customerName,
        contact: normalizeIndianPhone(order.customerPhone),
        email: order.customerEmail || void 0
      }
    });
  } catch (error) {
    console.error("Razorpay init failed:", error);
    res.status(500).json({ error: "Could not start Razorpay payment." });
  }
});
app.post("/api/orders/:code/verify", optionalAuth, async (req, res) => {
  try {
    await ensureSeeded();
    const schema = z.object({
      razorpay_order_id: z.string().min(4),
      razorpay_payment_id: z.string().min(4),
      razorpay_signature: z.string().min(10)
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Missing Razorpay verification details." });
      return;
    }
    const code = String(req.params["code"] || "").toUpperCase();
    const matched = await db.select().from(orders).where(eq3(orders.code, code));
    const order = matched[0];
    if (!order) {
      res.status(404).json({ error: "Order not found." });
      return;
    }
    if (!await canReadOrder(req, order)) {
      res.status(403).json({ error: "Unauthorized order access." });
      return;
    }
    if (order.razorpayOrderId && order.razorpayOrderId !== parsed.data.razorpay_order_id) {
      res.status(400).json({ error: "Payment order ID mismatch." });
      return;
    }
    const valid = verifyRazorpayPaymentSignature(
      parsed.data.razorpay_order_id,
      parsed.data.razorpay_payment_id,
      parsed.data.razorpay_signature
    );
    if (!valid) {
      res.status(400).json({ error: "Payment signature verification failed." });
      return;
    }
    const updatedOrder = await markOrderPaidAndConfirm(
      order.id,
      parsed.data.razorpay_payment_id,
      `Paid online via Razorpay (${parsed.data.razorpay_payment_id}).`
    );
    res.json({ order: updatedOrder, verified: true });
  } catch (error) {
    console.error("Payment verification failed:", error);
    res.status(500).json({ error: "Could not verify payment." });
  }
});
app.post("/api/orders/:code/upi", optionalAuth, async (req, res) => {
  try {
    const schema = z.object({ reference: z.string().trim().min(6).max(60) });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Please enter a valid UPI transaction reference (UTR)." });
      return;
    }
    const code = String(req.params["code"] || "").toUpperCase();
    const matched = await db.select().from(orders).where(eq3(orders.code, code));
    const order = matched[0];
    if (!order) {
      res.status(404).json({ error: "Order not found." });
      return;
    }
    if (!await canReadOrder(req, order)) {
      res.status(403).json({ error: "Unauthorized order access." });
      return;
    }
    await db.update(orders).set({ upiReference: parsed.data.reference, updatedAt: /* @__PURE__ */ new Date() }).where(eq3(orders.id, order.id));
    await db.insert(orderHistory).values({
      orderId: order.id,
      status: order.status,
      note: `Customer submitted UPI reference: ${parsed.data.reference}`
    });
    const updated = await loadOrderResponse(order.id, false);
    res.json({ order: updated });
  } catch (error) {
    console.error("UPI update failed:", error);
    res.status(500).json({ error: "Could not save UPI reference." });
  }
});
app.post("/api/orders/:code/resend-whatsapp", optionalAuth, async (req, res) => {
  try {
    const code = String(req.params["code"] || "").toUpperCase();
    const matched = await db.select().from(orders).where(eq3(orders.code, code));
    const order = matched[0];
    if (!order) {
      res.status(404).json({ error: "Order not found." });
      return;
    }
    if (!await canReadOrder(req, order)) {
      res.status(403).json({ error: "Unauthorized order access." });
      return;
    }
    const items = await db.select().from(orderItems).where(eq3(orderItems.orderId, order.id));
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
        items
      },
      "order_confirmed"
    );
    const updated = await loadOrderResponse(order.id, false);
    res.json({ order: updated, dispatch });
  } catch (error) {
    console.error("WhatsApp resend failed:", error);
    res.status(500).json({ error: "Could not send WhatsApp confirmation." });
  }
});
app.post("/api/orders/:code/review", optionalAuth, async (req, res) => {
  try {
    const schema = z.object({
      rating: z.number().int().min(1).max(5),
      comment: z.string().trim().min(3).max(500)
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Please provide a rating (1\u20135) and a short comment." });
      return;
    }
    const code = String(req.params["code"] || "").toUpperCase();
    const matched = await db.select().from(orders).where(eq3(orders.code, code));
    const order = matched[0];
    if (!order) {
      res.status(404).json({ error: "Order not found." });
      return;
    }
    if (!await canReadOrder(req, order)) {
      res.status(403).json({ error: "Unauthorized order access." });
      return;
    }
    const inserted = await db.insert(reviews).values({
      orderId: order.id,
      customerName: order.customerName,
      rating: parsed.data.rating,
      comment: parsed.data.comment,
      approved: false
    }).returning();
    res.status(201).json({ review: inserted[0] });
  } catch (error) {
    console.error("Review save failed:", error);
    res.status(500).json({ error: "Could not save review." });
  }
});
app.get("/api/me", requireAuth, async (req, res) => {
  try {
    await ensureSeeded();
    const uid = req.user.uid;
    const email = req.user.email || "";
    const dbUser = await getOrCreateDbUser(uid, email, req.user.name);
    const userOrders = await db.select().from(orders).where(eq3(orders.userId, dbUser.id)).orderBy(desc(orders.createdAt)).limit(30);
    const detailedOrders = await Promise.all(
      userOrders.map(async (o) => {
        const items = await db.select().from(orderItems).where(eq3(orderItems.orderId, o.id));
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
          items
        };
      })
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
        isAdmin: isAdminEmail(dbUser.email)
      },
      orders: detailedOrders
    });
  } catch (error) {
    console.error("Failed to fetch profile:", error);
    res.status(500).json({ error: "Could not load your account." });
  }
});
app.post("/api/me", requireAuth, async (req, res) => {
  try {
    const schema = z.object({
      name: z.string().trim().max(120).optional(),
      phone: z.string().trim().max(20).optional(),
      whatsapp: z.string().trim().max(20).optional(),
      address: z.string().trim().max(400).optional(),
      area: z.string().trim().max(160).optional(),
      pincode: z.string().trim().max(10).optional(),
      landmark: z.string().trim().max(160).optional()
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid profile details." });
      return;
    }
    const dbUser = await getOrCreateDbUser(req.user.uid, req.user.email || "");
    const updated = await db.update(users).set({
      ...parsed.data.name !== void 0 ? { name: parsed.data.name } : {},
      ...parsed.data.phone !== void 0 ? { phone: parsed.data.phone.replace(/\D/g, "").slice(-10) } : {},
      ...parsed.data.whatsapp !== void 0 ? { whatsapp: parsed.data.whatsapp.replace(/\D/g, "").slice(-10) } : {},
      ...parsed.data.address !== void 0 ? { address: parsed.data.address } : {},
      ...parsed.data.area !== void 0 ? { area: parsed.data.area } : {},
      ...parsed.data.pincode !== void 0 ? { pincode: parsed.data.pincode } : {},
      ...parsed.data.landmark !== void 0 ? { landmark: parsed.data.landmark } : {},
      updatedAt: /* @__PURE__ */ new Date()
    }).where(eq3(users.id, dbUser.id)).returning();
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
        isAdmin: isAdminEmail(updated[0].email)
      }
    });
  } catch (error) {
    console.error("Failed to update profile:", error);
    res.status(500).json({ error: "Could not save profile." });
  }
});
app.get("/api/admin/overview", requireAdmin, async (_req, res) => {
  try {
    await ensureSeeded();
    const [orderRows, prodRows, catRows, reviewRows, areaRows, couponRows, settingsMap] = await Promise.all([
      db.select().from(orders).orderBy(desc(orders.createdAt)).limit(100),
      db.select().from(products).orderBy(products.sortOrder, products.id),
      db.select().from(categories).orderBy(categories.sortOrder, categories.id),
      db.select().from(reviews).orderBy(desc(reviews.createdAt)).limit(50),
      db.select().from(serviceAreas).orderBy(serviceAreas.pincode),
      db.select().from(coupons).orderBy(desc(coupons.createdAt)),
      getSettingsMap()
    ]);
    const detailedOrders = await Promise.all(
      orderRows.map((o) => loadOrderResponse(o.id, true))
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
        whatsappConfigured: isWhatsAppConfigured()
      }
    });
  } catch (error) {
    console.error("Admin overview failed:", error);
    res.status(500).json({ error: "Could not load admin dashboard." });
  }
});
app.patch("/api/admin/orders/:code/status", requireAdmin, async (req, res) => {
  try {
    const allowedStatuses = Object.keys(ORDER_STATUS_LABELS);
    const schema = z.object({
      status: z.string().refine((s) => allowedStatuses.includes(s), "Invalid status"),
      note: z.string().trim().max(240).optional().default(""),
      notifyWhatsApp: z.boolean().optional().default(true),
      markPaid: z.boolean().optional().default(false)
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid status update." });
      return;
    }
    const code = String(req.params["code"] || "").toUpperCase();
    const matched = await db.select().from(orders).where(eq3(orders.code, code));
    const order = matched[0];
    if (!order) {
      res.status(404).json({ error: "Order not found." });
      return;
    }
    await db.update(orders).set({
      status: parsed.data.status,
      ...parsed.data.markPaid ? { paymentStatus: "paid" } : {},
      updatedAt: /* @__PURE__ */ new Date()
    }).where(eq3(orders.id, order.id));
    await db.insert(orderHistory).values({
      orderId: order.id,
      status: parsed.data.status,
      note: parsed.data.note || `Status updated to ${ORDER_STATUS_LABELS[parsed.data.status]}.`
    });
    if (parsed.data.notifyWhatsApp) {
      const items = await db.select().from(orderItems).where(eq3(orderItems.orderId, order.id));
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
          paymentStatus: parsed.data.markPaid ? "paid" : order.paymentStatus,
          status: parsed.data.status,
          totalPaise: order.totalPaise,
          razorpayPaymentId: order.razorpayPaymentId,
          items
        },
        parsed.data.status === "confirmed" ? "order_confirmed" : "status_update"
      );
    }
    const updated = await loadOrderResponse(order.id, true);
    res.json({ order: updated });
  } catch (error) {
    console.error("Admin status update failed:", error);
    res.status(500).json({ error: "Could not update order status." });
  }
});
app.post("/api/admin/products", requireAdmin, async (req, res) => {
  try {
    const schema = z.object({
      categoryId: z.number().int().positive(),
      name: z.string().trim().min(2).max(120),
      description: z.string().trim().max(400).optional().default(""),
      unit: z.enum(["kg", "piece"]).default("kg"),
      pricePaise: z.number().int().min(1e3).max(5e6),
      offerPercent: z.number().int().min(0).max(90).optional().default(0),
      featured: z.boolean().optional().default(false),
      inStock: z.boolean().optional().default(true),
      cutKey: z.enum(["", "head", "shoulder", "chops", "ribs", "leg", "trotters"]).optional().default("")
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid product details." });
      return;
    }
    const baseSlug = parsed.data.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "cut";
    const slug = `${baseSlug}-${crypto2.randomBytes(2).toString("hex")}`;
    const inserted = await db.insert(products).values({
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
      sortOrder: 99
    }).returning();
    res.status(201).json({ product: inserted[0] });
  } catch (error) {
    console.error("Admin product create failed:", error);
    res.status(500).json({ error: "Could not create product." });
  }
});
app.patch("/api/admin/products/:id", requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params["id"]);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: "Invalid product ID." });
      return;
    }
    const schema = z.object({
      name: z.string().trim().min(2).max(120).optional(),
      description: z.string().trim().max(400).optional(),
      categoryId: z.number().int().positive().optional(),
      unit: z.enum(["kg", "piece"]).optional(),
      pricePaise: z.number().int().min(1e3).max(5e6).optional(),
      offerPercent: z.number().int().min(0).max(90).optional(),
      inStock: z.boolean().optional(),
      available: z.boolean().optional(),
      featured: z.boolean().optional(),
      cutKey: z.enum(["", "head", "shoulder", "chops", "ribs", "leg", "trotters"]).optional()
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid product update." });
      return;
    }
    const updated = await db.update(products).set(parsed.data).where(eq3(products.id, id)).returning();
    if (!updated[0]) {
      res.status(404).json({ error: "Product not found." });
      return;
    }
    res.json({ product: updated[0] });
  } catch (error) {
    console.error("Admin product update failed:", error);
    res.status(500).json({ error: "Could not update product." });
  }
});
app.patch("/api/admin/reviews/:id", requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params["id"]);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: "Invalid review ID." });
      return;
    }
    const schema = z.object({ approved: z.boolean() });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid review update." });
      return;
    }
    const updated = await db.update(reviews).set({ approved: parsed.data.approved }).where(eq3(reviews.id, id)).returning();
    if (!updated[0]) {
      res.status(404).json({ error: "Review not found." });
      return;
    }
    res.json({ review: updated[0] });
  } catch (error) {
    console.error("Admin review update failed:", error);
    res.status(500).json({ error: "Could not update review." });
  }
});
app.put("/api/admin/settings", requireAdmin, async (req, res) => {
  try {
    const allowedKeys = [
      "shop_name",
      "tagline",
      "address",
      "phone",
      "whatsapp",
      "email",
      "fssai",
      "hours",
      "delivery_charge_paise",
      "delivery_radius_km",
      "free_above_paise",
      "min_order_paise",
      "min_weight_grams",
      "eta_text",
      "upi_id"
    ];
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
      upi_id: z.string().trim().max(120).optional()
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid shop settings." });
      return;
    }
    for (const key of allowedKeys) {
      const value = parsed.data[key];
      if (value !== void 0) {
        const strValue = String(value).trim();
        await db.insert(shopSettings).values({ key, value: strValue, updatedAt: /* @__PURE__ */ new Date() }).onConflictDoUpdate({
          target: shopSettings.key,
          set: { value: strValue, updatedAt: /* @__PURE__ */ new Date() }
        });
      }
    }
    const updatedMap = await getSettingsMap();
    res.json({ settings: updatedMap });
  } catch (error) {
    console.error("Admin settings update failed:", error);
    res.status(500).json({ error: "Could not save shop settings." });
  }
});
app.post("/api/admin/areas", requireAdmin, async (req, res) => {
  try {
    const schema = z.object({
      pincode: z.string().trim().regex(/^\d{6}$/, "Enter a valid 6-digit PIN code."),
      name: z.string().trim().min(2).max(120),
      chargePaise: z.number().int().min(0).max(1e5).nullable().optional(),
      etaMinutes: z.number().int().min(15).max(720).default(90),
      active: z.boolean().optional().default(true)
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid service area." });
      return;
    }
    const inserted = await db.insert(serviceAreas).values({
      pincode: parsed.data.pincode,
      name: parsed.data.name,
      chargePaise: parsed.data.chargePaise ?? null,
      etaMinutes: parsed.data.etaMinutes,
      active: parsed.data.active
    }).onConflictDoUpdate({
      target: serviceAreas.pincode,
      set: {
        name: parsed.data.name,
        chargePaise: parsed.data.chargePaise ?? null,
        etaMinutes: parsed.data.etaMinutes,
        active: parsed.data.active
      }
    }).returning();
    res.status(201).json({ area: inserted[0] });
  } catch (error) {
    console.error("Admin area create failed:", error);
    res.status(500).json({ error: "Could not save service area." });
  }
});
app.patch("/api/admin/areas/:id", requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params["id"]);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: "Invalid area ID." });
      return;
    }
    const schema = z.object({
      name: z.string().trim().min(2).max(120).optional(),
      chargePaise: z.number().int().min(0).max(1e5).nullable().optional(),
      etaMinutes: z.number().int().min(15).max(720).optional(),
      active: z.boolean().optional()
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid area update." });
      return;
    }
    const updated = await db.update(serviceAreas).set(parsed.data).where(eq3(serviceAreas.id, id)).returning();
    if (!updated[0]) {
      res.status(404).json({ error: "Service area not found." });
      return;
    }
    res.json({ area: updated[0] });
  } catch (error) {
    console.error("Admin area update failed:", error);
    res.status(500).json({ error: "Could not update service area." });
  }
});
app.post("/api/admin/coupons", requireAdmin, async (req, res) => {
  try {
    const schema = z.object({
      code: z.string().trim().min(3).max(30).transform((v) => v.toUpperCase().replace(/[^A-Z0-9]/g, "")),
      percentOff: z.number().int().min(0).max(90).optional().default(0),
      flatPaise: z.number().int().min(0).max(1e6).optional().default(0),
      minOrderPaise: z.number().int().min(0).max(5e6).optional().default(0),
      active: z.boolean().optional().default(true)
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid coupon details." });
      return;
    }
    const inserted = await db.insert(coupons).values(parsed.data).onConflictDoUpdate({
      target: coupons.code,
      set: {
        percentOff: parsed.data.percentOff,
        flatPaise: parsed.data.flatPaise,
        minOrderPaise: parsed.data.minOrderPaise,
        active: parsed.data.active
      }
    }).returning();
    res.status(201).json({ coupon: inserted[0] });
  } catch (error) {
    console.error("Admin coupon create failed:", error);
    res.status(500).json({ error: "Could not save coupon." });
  }
});
app.patch("/api/admin/coupons/:id", requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params["id"]);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: "Invalid coupon ID." });
      return;
    }
    const schema = z.object({ active: z.boolean() });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid coupon update." });
      return;
    }
    const updated = await db.update(coupons).set({ active: parsed.data.active }).where(eq3(coupons.id, id)).returning();
    if (!updated[0]) {
      res.status(404).json({ error: "Coupon not found." });
      return;
    }
    res.json({ coupon: updated[0] });
  } catch (error) {
    console.error("Admin coupon update failed:", error);
    res.status(500).json({ error: "Could not update coupon." });
  }
});
app.delete("/api/admin/coupons/:id", requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params["id"]);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: "Invalid coupon ID." });
      return;
    }
    await db.delete(coupons).where(eq3(coupons.id, id));
    res.json({ ok: true });
  } catch (error) {
    console.error("Admin coupon delete failed:", error);
    res.status(500).json({ error: "Could not delete coupon." });
  }
});
app.all("/api/*", (_req, res) => {
  res.status(404).json({ error: "API endpoint not found." });
});
app.use("/api", (err, _req, res, next) => {
  if (res.headersSent) {
    next(err);
    return;
  }
  console.error("Unhandled API error:", err);
  res.status(500).json({ error: "Unexpected server error." });
});
var __serverDir = path.dirname(fileURLToPath(import.meta.url));
async function startServer() {
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__serverDir, "dist");
    const fallbackDistDir = path.resolve(process.cwd(), "dist");
    const activeDistDir = fs.existsSync(path.join(distDir, "index.html")) ? distDir : fallbackDistDir;
    app.use(express.static(activeDistDir));
    app.get("*", (_req, res) => {
      const indexFile = path.join(activeDistDir, "index.html");
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send("Build not found.");
      }
    });
  }
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Mysore Mutton Center server running on http://0.0.0.0:${PORT}`);
  });
}
var server_default = app;
var isDirectRun = Boolean(process.argv[1]) && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isDirectRun && !process.env["VERCEL"]) {
  startServer().catch((err) => {
    console.error("Server failed to start:", err);
    process.exit(1);
  });
}
export {
  app,
  server_default as default
};
