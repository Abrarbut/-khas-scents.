import type { orderItems, orderStatusHistory, payments } from '../../database/schema/index.js';
import type { OrderRow } from './orders.repository.js';

type Item = typeof orderItems.$inferSelect;
type History = typeof orderStatusHistory.$inferSelect;
type Payment = typeof payments.$inferSelect;

/**
 * Customer-safe order view (spec §4.9): never includes admin notes,
 * formulas, supplier details or internal costs.
 */
export function customerOrder(
  o: OrderRow,
  parts: { items: Item[]; history: History[]; payments: Payment[] },
) {
  const payment = parts.payments.at(-1);
  return {
    id: o.id,
    orderNumber: o.orderNumber,
    status: o.status,
    paymentMethod: o.paymentMethod,
    paymentStatus: o.paymentStatus,
    subtotal: o.subtotal,
    discountTotal: o.discountTotal,
    deliveryCharge: o.deliveryCharge,
    grandTotal: o.grandTotal,
    currency: o.currency,
    couponCode: o.couponCode,
    shipping: {
      name: o.shipName,
      phone: o.shipPhone,
      line1: o.shipLine1,
      line2: o.shipLine2,
      city: o.shipCity,
      postalCode: o.shipPostalCode,
      instructions: o.shipInstructions,
    },
    customerNotes: o.customerNotes,
    courierName: o.courierName,
    trackingNumber: o.trackingNumber,
    createdAt: o.createdAt,
    items: parts.items.map((i) => ({
      id: i.id,
      perfumeId: i.perfumeId,
      variantId: i.variantId,
      perfumeName: i.perfumeName,
      variantLabel: i.variantLabel,
      volumeMl: i.volumeMl,
      unitPrice: i.unitPrice,
      discountPerUnit: i.discountPerUnit,
      quantity: i.quantity,
      lineTotal: i.lineTotal,
    })),
    timeline: parts.history
      .filter((h) => h.isCustomerVisible)
      .map((h) => ({ status: h.toStatus, at: h.createdAt })),
    payment: payment
      ? {
          status: payment.status,
          reference: payment.providerRef,
          submittedProof: !!payment.proofUrl,
        }
      : null,
  };
}
export type CustomerOrder = ReturnType<typeof customerOrder>;
