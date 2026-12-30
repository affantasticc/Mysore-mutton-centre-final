import { eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { orders, whatsappLogs } from '../db/schema.ts';
import {
  buildMapsPinUrl,
  formatDeliveryDate,
  formatItemQty,
  formatPaise,
  normalizeIndianPhone,
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
} from '../lib/shop-data.ts';

export function isWhatsAppConfigured(): boolean {
  return Boolean(process.env['WHATSAPP_ACCESS_TOKEN'] && process.env['WHATSAPP_PHONE_NUMBER_ID']);
}

export interface WhatsAppSendResult {
  status: 'sent' | 'not_configured' | 'failed';
  messageId: string;
  detail: string;
}

export interface OrderMessagePayload {
  orderId: number;
  code: string;
  customerName: string;
  customerPhone: string;
  customerWhatsapp?: string;
  fulfilment: string;
  address: string;
  area?: string;
  pincode: string;
  landmark: string;
  latitude?: number | null;
  longitude?: number | null;
  deliveryDate: string;
  expectedEta?: string;
  paymentMethod: string;
  paymentStatus: string;
  status: string;
  totalPaise: number;
  razorpayPaymentId?: string;
  items: Array<{ productName: string; grams: number | null; qty: number; unit: string }>;
}

export function buildOrderSummaryText(order: OrderMessagePayload, forShop = false): string {
  const lines = order.items.map(
    (item) => `• ${item.productName} (${formatItemQty(item)})`,
  );
  const statusLabel = ORDER_STATUS_LABELS[order.status] || order.status;
  const payMethod = PAYMENT_METHOD_LABELS[order.paymentMethod] || order.paymentMethod;
  const payStatus = PAYMENT_STATUS_LABELS[order.paymentStatus] || order.paymentStatus;
  const addressParts = [
    order.address,
    order.area ? order.area : '',
    order.landmark ? `Near ${order.landmark}` : '',
    order.pincode ? `Mysore ${order.pincode}` : '',
  ].filter(Boolean);
  const fulfilmentLine =
    order.fulfilment === 'pickup'
      ? 'Store Pickup — Valmiki Road, Vontikoppal, Mysore 570002'
      : `Delivery: ${addressParts.join(', ')}`;
  const mapLine =
    order.fulfilment === 'delivery' &&
    typeof order.latitude === 'number' &&
    typeof order.longitude === 'number'
      ? `Map pin: ${buildMapsPinUrl(order.latitude, order.longitude)}`
      : '';
  const waDiffLine =
    order.customerWhatsapp && order.customerWhatsapp !== order.customerPhone
      ? `WhatsApp: +91 ${normalizeIndianPhone(order.customerWhatsapp).slice(-10)}`
      : '';

  if (forShop) {
    return [
      `NEW ORDER — Mysore Mutton Center`,
      `Order: ${order.code}`,
      `Status: ${statusLabel}`,
      `Customer: ${order.customerName} (+91 ${normalizeIndianPhone(order.customerPhone).slice(-10)})`,
      waDiffLine,
      fulfilmentLine,
      mapLine,
      `Date: ${formatDeliveryDate(order.deliveryDate)}${order.expectedEta ? ` (${order.expectedEta})` : ''}`,
      ``,
      `Items:`,
      ...lines,
      ``,
      `Total: ${formatPaise(order.totalPaise)}`,
      `Payment: ${payMethod} — ${payStatus}${order.razorpayPaymentId ? ` (ID: ${order.razorpayPaymentId})` : ''}`,
    ]
      .filter((line) => line !== undefined && !(line === '' && false))
      .filter((line, idx, arr) => !(line === '' && arr[idx - 1] === ''))
      .join('\n');
  }

  return [
    `Namaskara ${order.customerName},`,
    `Your order with *Mysore Mutton Center* is *${statusLabel}*!`,
    ``,
    `Order Code: ${order.code}`,
    `Date: ${formatDeliveryDate(order.deliveryDate)}${order.expectedEta ? ` (${order.expectedEta})` : ''}`,
    fulfilmentLine,
    mapLine,
    ``,
    `Items:`,
    ...lines,
    ``,
    `Total: ${formatPaise(order.totalPaise)}`,
    `Payment: ${payMethod} (${payStatus})${order.razorpayPaymentId ? `\nPayment ID: ${order.razorpayPaymentId}` : ''}`,
    ``,
    `Thank you for trusting Mysore Mutton Center since 2001.`,
    `FSSAI Reg. No. 21226199000799`,
    `Call: +91 9945396936 | WhatsApp: +91 8073765624`,
  ]
    .filter((line) => line !== '')
    .join('\n')
    .replace('Items:', '\nItems:')
    .replace('Total:', '\nTotal:')
    .replace('Thank you', '\nThank you');
}

export function buildStatusUpdateText(order: OrderMessagePayload): string {
  const statusLabel = ORDER_STATUS_LABELS[order.status] || order.status;
  return [
    `Mysore Mutton Center — Order Update`,
    `Hi ${order.customerName}, your order *${order.code}* is now: *${statusLabel}*.`,
    `Total: ${formatPaise(order.totalPaise)} | Date: ${formatDeliveryDate(order.deliveryDate)}`,
    `For help, call +91 9945396936 or WhatsApp +91 8073765624.`,
  ].join('\n');
}

async function sendMetaWhatsAppMessage(
  toPhone: string,
  textBody: string,
  templateVars?: { code: string; customerName: string; totalFormatted: string; dateFormatted: string },
): Promise<WhatsAppSendResult> {
  const token = process.env['WHATSAPP_ACCESS_TOKEN'];
  const phoneNumberId = process.env['WHATSAPP_PHONE_NUMBER_ID'];
  const templateName = process.env['WHATSAPP_ORDER_TEMPLATE'];
  const templateLang = process.env['WHATSAPP_TEMPLATE_LANG'] || 'en_US';

  if (!token || !phoneNumberId) {
    return {
      status: 'not_configured',
      messageId: '',
      detail: 'WhatsApp Cloud API credentials are not configured yet.',
    };
  }

  const recipient = normalizeIndianPhone(toPhone);
  if (!recipient || recipient.length < 11) {
    return {
      status: 'failed',
      messageId: '',
      detail: 'Invalid recipient phone number.',
    };
  }

  const endpoint = `https://graph.facebook.com/v20.0/${encodeURIComponent(phoneNumberId)}/messages`;

  const payload =
    templateName && templateVars
      ? {
          messaging_product: 'whatsapp',
          to: recipient,
          type: 'template',
          template: {
            name: templateName,
            language: { code: templateLang },
            components: [
              {
                type: 'body',
                parameters: [
                  { type: 'text', text: templateVars.customerName },
                  { type: 'text', text: templateVars.code },
                  { type: 'text', text: templateVars.totalFormatted },
                  { type: 'text', text: templateVars.dateFormatted },
                ],
              },
            ],
          },
        }
      : {
          messaging_product: 'whatsapp',
          to: recipient,
          type: 'text',
          text: { body: textBody },
        };

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const raw = await res.json().catch(() => ({})) as {
      messages?: Array<{ id?: string }>;
      error?: { message?: string };
    };

    if (!res.ok) {
      const errMsg = raw?.error?.message || `WhatsApp API HTTP ${res.status}`;
      console.error('WhatsApp send failed:', res.status, errMsg);
      return {
        status: 'failed',
        messageId: '',
        detail: errMsg,
      };
    }

    const messageId = raw?.messages?.[0]?.id || '';
    return {
      status: 'sent',
      messageId,
      detail: `Delivered to WhatsApp (+${recipient})`,
    };
  } catch (error) {
    console.error('WhatsApp network error:', error);
    return {
      status: 'failed',
      messageId: '',
      detail: 'Network error contacting WhatsApp Cloud API.',
    };
  }
}

export async function dispatchOrderWhatsAppConfirmation(
  order: OrderMessagePayload,
  eventType: 'order_confirmed' | 'status_update' = 'order_confirmed',
): Promise<{ customer: WhatsAppSendResult; shop: WhatsAppSendResult | null }> {
  const shopWhatsApp = process.env['SHOP_WHATSAPP_NUMBER'] || '8073765624';

  const customerText =
    eventType === 'order_confirmed'
      ? buildOrderSummaryText(order, false)
      : buildStatusUpdateText(order);

  const customerTargetPhone = order.customerWhatsapp || order.customerPhone;
  const customerResult = await sendMetaWhatsAppMessage(
    customerTargetPhone,
    customerText,
    eventType === 'order_confirmed'
      ? {
          code: order.code,
          customerName: order.customerName,
          totalFormatted: formatPaise(order.totalPaise),
          dateFormatted: formatDeliveryDate(order.deliveryDate),
        }
      : undefined,
  );

  await db.insert(whatsappLogs).values({
    orderId: order.orderId,
    recipientRole: 'customer',
    recipientPhone: normalizeIndianPhone(customerTargetPhone),
    eventType,
    providerStatus: customerResult.status,
    messageId: customerResult.messageId,
    errorMessage: customerResult.status === 'failed' ? customerResult.detail : '',
  });

  let shopResult: WhatsAppSendResult | null = null;
  if (eventType === 'order_confirmed') {
    const shopText = buildOrderSummaryText(order, true);
    shopResult = await sendMetaWhatsAppMessage(shopWhatsApp, shopText);
    await db.insert(whatsappLogs).values({
      orderId: order.orderId,
      recipientRole: 'shop',
      recipientPhone: normalizeIndianPhone(shopWhatsApp),
      eventType: 'shop_alert',
      providerStatus: shopResult.status,
      messageId: shopResult.messageId,
      errorMessage: shopResult.status === 'failed' ? shopResult.detail : '',
    });
  }

  await db
    .update(orders)
    .set({
      whatsappCustomerStatus: customerResult.status,
      whatsappCustomerDetail: customerResult.detail,
      ...(shopResult
        ? {
            whatsappShopStatus: shopResult.status,
            whatsappShopDetail: shopResult.detail,
          }
        : {}),
      updatedAt: new Date(),
    })
    .where(eq(orders.id, order.orderId));

  return { customer: customerResult, shop: shopResult };
}
