import type { OrderStatus, PaymentMethod, PaymentStatus } from '@khas/shared';

export interface OrderItem {
  id: string;
  perfumeId: string;
  variantId: string;
  perfumeName: string;
  variantLabel: string;
  volumeMl: string;
  unitPrice: string;
  discountPerUnit: string;
  quantity: number;
  lineTotal: string;
}

export interface CustomerOrder {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  subtotal: string;
  discountTotal: string;
  deliveryCharge: string;
  grandTotal: string;
  currency: string;
  couponCode: string | null;
  shipping: {
    name: string;
    phone: string;
    line1: string;
    line2: string | null;
    city: string;
    postalCode: string | null;
    instructions: string | null;
  };
  customerNotes: string | null;
  courierName: string | null;
  trackingNumber: string | null;
  createdAt: string;
  items: OrderItem[];
  timeline: { status: OrderStatus; at: string }[];
  payment: { status: PaymentStatus; reference: string | null; submittedProof: boolean } | null;
}

export interface OrderSummary {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  grandTotal: string;
  currency: string;
  createdAt: string;
  itemCount: number;
  preview: string[];
}
