import {
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  type OrderStatus,
  type PaymentMethod,
} from '@khas/shared';

export interface OrderSummaryPayload {
  orderNumber: string;
  customerName: string;
  paymentMethod: PaymentMethod;
  items: { name: string; volumeMl: string; quantity: number; lineTotal: string }[];
  subtotal: string;
  discountTotal: string;
  deliveryCharge: string;
  grandTotal: string;
  city: string;
  orderUrl: string;
}

export interface StatusPayload {
  orderNumber: string;
  customerName: string;
  status: OrderStatus;
  note?: string | null;
  courierName?: string | null;
  trackingNumber?: string | null;
  orderUrl: string;
}

export interface LowStockPayload {
  items: { name: string; sku: string; unit: string; available: string; threshold: string }[];
  inventoryUrl: string;
}

export type TemplatePayloads = {
  order_placed: OrderSummaryPayload;
  admin_new_order: OrderSummaryPayload;
  order_status: StatusPayload;
  low_stock: LowStockPayload;
};
export type TemplateName = keyof TemplatePayloads;

export interface RenderedEmail {
  subject: string;
  text: string;
  html: string;
}

const esc = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
  );

const rs = (amount: string) =>
  `Rs. ${Number(amount).toLocaleString('en-PK', { maximumFractionDigits: 2 })}`;

function layout(title: string, bodyHtml: string) {
  return `<!doctype html><html><body style="margin:0;background:#faf7f2;font-family:Georgia,serif;color:#2b2b2b">
<div style="max-width:560px;margin:0 auto;padding:32px 24px">
<p style="font-size:22px;letter-spacing:2px;color:#a88b4a;margin:0 0 24px">KHAS SCENTS</p>
<h1 style="font-size:20px;font-weight:normal;margin:0 0 16px">${esc(title)}</h1>
${bodyHtml}
</div></body></html>`;
}

function orderLines(p: OrderSummaryPayload) {
  const text = p.items
    .map((i) => `- ${i.name} ${Number(i.volumeMl)}ml × ${i.quantity}: ${rs(i.lineTotal)}`)
    .join('\n');
  const rows = p.items
    .map(
      (i) =>
        `<tr><td style="padding:4px 0">${esc(i.name)} ${esc(String(Number(i.volumeMl)))}ml × ${i.quantity}</td><td style="text-align:right">${esc(rs(i.lineTotal))}</td></tr>`,
    )
    .join('');
  const totals: [string, string][] = [
    ['Subtotal', rs(p.subtotal)],
    ...(Number(p.discountTotal) > 0
      ? ([['Discount', `− ${rs(p.discountTotal)}`]] as [string, string][])
      : []),
    ['Delivery', Number(p.deliveryCharge) > 0 ? rs(p.deliveryCharge) : 'Free'],
    ['Total', rs(p.grandTotal)],
  ];
  const totalText = totals.map(([k, v]) => `${k}: ${v}`).join('\n');
  const totalRows = totals
    .map(
      ([k, v]) =>
        `<tr><td style="padding:4px 0">${esc(k)}</td><td style="text-align:right">${esc(v)}</td></tr>`,
    )
    .join('');
  return {
    text: `${text}\n\n${totalText}`,
    html: `<table style="width:100%;border-collapse:collapse;font-size:14px">${rows}<tr><td colspan="2"><hr style="border:0;border-top:1px solid #e5dccb"></td></tr>${totalRows}</table>`,
  };
}

const STATUS_MESSAGES: Partial<Record<OrderStatus, string>> = {
  confirmed: 'Your order is confirmed and will be prepared for you.',
  in_production: 'Your perfume is now being made.',
  ready_for_dispatch: 'Your order is packed and ready for dispatch.',
  shipped: 'Your order is on its way.',
  delivered: 'Your order has been delivered. We hope you enjoy it.',
  cancelled: 'Your order has been cancelled.',
};

/** Statuses that trigger a customer email. */
export const NOTIFY_STATUSES = Object.keys(STATUS_MESSAGES) as OrderStatus[];

export function render<T extends TemplateName>(
  template: T,
  payload: TemplatePayloads[T],
): RenderedEmail {
  switch (template) {
    case 'order_placed':
    case 'admin_new_order': {
      const p = payload as OrderSummaryPayload;
      const lines = orderLines(p);
      const admin = template === 'admin_new_order';
      const subject = admin
        ? `New order ${p.orderNumber} (${rs(p.grandTotal)})`
        : `We received your order ${p.orderNumber}`;
      const intro = admin
        ? `${p.customerName} placed order ${p.orderNumber} (${PAYMENT_METHOD_LABELS[p.paymentMethod]}, ${p.city}).`
        : `Thank you, ${p.customerName}. We have received order ${p.orderNumber} and will confirm it shortly. Payment: ${PAYMENT_METHOD_LABELS[p.paymentMethod]}.`;
      return {
        subject,
        text: `${intro}\n\n${lines.text}\n\nView order: ${p.orderUrl}`,
        html: layout(
          subject,
          `<p>${esc(intro)}</p>${lines.html}<p><a href="${esc(p.orderUrl)}" style="color:#a88b4a">View order</a></p>`,
        ),
      };
    }
    case 'order_status': {
      const p = payload as StatusPayload;
      const label = ORDER_STATUS_LABELS[p.status];
      const subject = `Order ${p.orderNumber}: ${label}`;
      const parts = [
        `Hi ${p.customerName},`,
        STATUS_MESSAGES[p.status] ?? `Your order status is now ${label}.`,
        ...(p.status === 'shipped' && p.courierName
          ? [
              `Courier: ${p.courierName}${p.trackingNumber ? ` — tracking ${p.trackingNumber}` : ''}`,
            ]
          : []),
        ...(p.note ? [p.note] : []),
      ];
      return {
        subject,
        text: `${parts.join('\n\n')}\n\nView order: ${p.orderUrl}`,
        html: layout(
          subject,
          `${parts.map((x) => `<p>${esc(x)}</p>`).join('')}<p><a href="${esc(p.orderUrl)}" style="color:#a88b4a">View order</a></p>`,
        ),
      };
    }
    case 'low_stock': {
      const p = payload as LowStockPayload;
      const subject =
        p.items.length === 1
          ? `Low stock: ${p.items[0]!.name}`
          : `Low stock: ${p.items.length} materials`;
      const rows = p.items.map(
        (i) => `${i.name} (${i.sku}): ${i.available} ${i.unit} left, alert at ${i.threshold}`,
      );
      return {
        subject,
        text: `These materials reached their low-stock level:\n\n${rows.join('\n')}\n\nInventory: ${p.inventoryUrl}`,
        html: layout(
          subject,
          `<p>These materials reached their low-stock level:</p><ul>${rows.map((r) => `<li>${esc(r)}</li>`).join('')}</ul><p><a href="${esc(p.inventoryUrl)}" style="color:#a88b4a">Open inventory</a></p>`,
        ),
      };
    }
  }
  throw new Error(`Unknown template ${String(template)}`);
}
