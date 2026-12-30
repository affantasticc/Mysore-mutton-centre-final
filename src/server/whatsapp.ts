import { eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { orders, whatsappLogs } from '../db/schema.ts';
import {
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
  fulfilment: string;
  address: string;
  pincode: string;
  landmark: string;
  deliveryDate: string;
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
  const fulfilmentLine =
    order.fulfilment === 'pickup'
      ? 'Store Pickup — Valmiki Road, Vontikoppal, Mysore'
      : `Delivery: ${order.address}${order.landmark ? `, Near ${order.landmark}` : ''}, Mysore ${order.pincode}`;

  if (forShop) {
    return [
      `NEW CONFIRMED ORDER — Mysore Mutton Center`,
      `Order: ${order.code}`,
      `Status: ${statusLabel}`,
      `Customer: ${order.customerName} (${order.customerPhone})`,
      fulfilmentLine,
      `Date: ${formatDeliveryDate(order.deliveryDate)}`,
      ``,
      `Items:`,
      ...lines,
      ``,
      `Total: ${formatPaise(order.totalPaise)}`,
      `Payment: ${payMethod} — ${payStatus}${order.razorpayPaymentId ? ` (ID: ${order.razorpayPaymentId})` : ''}`,
    ].join('\n');
  }

  return [
    `Namaskara ${order.customerName},`,
    `Your order with *Mysore Mutton Center* is *${statusLabel}*!`,
    ``,
    `Order Code: ${order.code}`,
    `Date: ${formatDeliveryDate(order.deliveryDate)}`,
    fulfilmentLine,
    ``,
    `Items:`,
    ...lines,
    ``,
    `Total: ${formatPaise(order.totalPaise)}`,
    `Payment: ${payMethod} (${payStatus})${order.razorpayPaymentId ? `\nPayment ID: ${order.razorpayPaymentId}` : ''}`,
    ``,
    `Thank you for trusting Mysore Mutton Center since 2001.`,
    `Questions? Call 9945396936 or reply to this message.`,
  ].join('\n');
}

export function buildStatusUpdateText(order: OrderMessagePayload): string {
  const statusLabel = ORDER_STATUS_LABELS[order.status] || order.status;
  return [
    `Mysore Mutton Center — Order Update`,
    `Hi ${order.customerName}, your order *${order.code}* is now: *${statusLabel}*.`,
    `Total: ${formatPaise(order.totalPaise)} | Date: ${formatDeliveryDate(order.deliveryDate)}`,
    `For help, call 9945396936.`,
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

  const customerResult = await sendMetaWhatsAppMessage(
    order.customerPhone,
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
    recipientPhone: normalizeIndianPhone(order.customerPhone),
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
