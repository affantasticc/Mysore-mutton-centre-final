export interface ShopCategory {
  id: number;
  name: string;
  slug: string;
  description: string;
  sortOrder: number;
}

export interface ShopProduct {
  id: number;
  categoryId: number;
  name: string;
  slug: string;
  description: string;
  unit: string;
  pricePaise: number;
  priceNow: number;
  offerPercent: number;
  featured: boolean;
  inStock: boolean;
  available: boolean;
  stock: number | null;
  cutKey: string;
  imageUrl: string;
}

export interface ServiceArea {
  id: number;
  pincode: string;
  name: string;
  chargePaise: number | null;
  etaMinutes: number;
  active: boolean;
}

export interface CustomerReview {
  id: number;
  orderId: number | null;
  firestoreId?: string;
  customerName: string;
  rating: number;
  comment: string;
  approved: boolean;
  createdAt: string;
}

export interface ShopSettings {
  shop_name: string;
  tagline: string;
  address: string;
  phone: string;
  whatsapp: string;
  email: string;
  fssai: string;
  hours: string;
  delivery_charge_paise: number;
  delivery_radius_km: number;
  free_above_paise: number;
  min_order_paise: number;
  min_weight_grams: number;
  eta_text: string;
  upi_id: string;
}

export interface ShopPayload {
  settings: ShopSettings;
  categories: ShopCategory[];
  products: ShopProduct[];
  areas: ServiceArea[];
  dates: string[];
  reviews: CustomerReview[];
  payments: {
    cod: boolean;
    online: boolean;
    razorpayConfigured: boolean;
    upi: boolean;
  };
  whatsappConfigured: boolean;
}

export interface CartItem {
  productId: number;
  grams: number | null;
  qty: number;
}

export interface QuoteResponse {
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

export interface OrderItem {
  id: number;
  productId: number | null;
  productName: string;
  unit: string;
  grams: number | null;
  qty: number;
  unitPricePaise: number;
  lineTotalPaise: number;
}

export interface OrderHistoryEntry {
  id: number;
  status: string;
  note: string;
  createdAt: string;
}

export interface OrderRecord {
  id: number;
  code: string;
  orderToken?: string;
  fulfilment: 'delivery' | 'pickup';
  customerName: string;
  customerPhone: string;
  customerWhatsapp: string;
  customerEmail: string;
  address: string;
  area: string;
  pincode: string;
  landmark: string;
  latitude: number | null;
  longitude: number | null;
  instructions: string;
  distanceKm: number | null;
  deliveryDate: string;
  expectedEta: string;
  paymentMethod: 'online' | 'cod' | 'upi';
  paymentStatus: string;
  status: string;
  subtotalPaise: number;
  discountPaise: number;
  deliveryChargePaise: number;
  totalPaise: number;
  couponCode: string;
  razorpayOrderId: string;
  razorpayPaymentId: string;
  upiReference: string;
  upiLink: string;
  hasReview: boolean;
  whatsappCustomerStatus: string;
  whatsappCustomerDetail: string;
  whatsappShopStatus: string;
  whatsappShopDetail: string;
  whatsappShopUrl: string;
  whatsappCustomerUrl: string;
  createdAt: string;
  updatedAt: string;
  items: OrderItem[];
  history: OrderHistoryEntry[];
}

export interface UserProfile {
  uid: string;
  email: string;
  name: string;
  phone: string;
  whatsapp: string;
  address: string;
  area: string;
  pincode: string;
  landmark: string;
  isAdmin: boolean;
}

export interface AccountOrderSummary {
  id: number;
  code: string;
  orderToken?: string;
  fulfilment: 'delivery' | 'pickup';
  deliveryDate: string;
  expectedEta?: string;
  paymentMethod: string;
  paymentStatus: string;
  status: string;
  totalPaise: number;
  whatsappCustomerStatus: string;
  createdAt: string;
  items: OrderItem[];
}

export interface AdminCoupon {
  id: number;
  code: string;
  percentOff: number;
  flatPaise: number;
  minOrderPaise: number;
  active: boolean;
  createdAt: string;
}
