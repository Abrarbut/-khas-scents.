import type { PaymentMethod } from '@khas/shared';

export type CartIssue = 'unavailable' | 'below_minimum' | 'above_maximum' | null;

export interface ServerCartLine {
  id: string;
  variantId: string;
  perfumeId: string;
  perfumeName: string;
  perfumeSlug: string;
  variantLabel: string;
  volumeMl: string;
  quantity: number;
  price: string;
  discountPrice: string | null;
  unitPrice: string;
  lineTotal: string;
  minOrderQty: number;
  maxOrderQty: number | null;
  imageUrl: string | null;
  issue: CartIssue;
}

export interface Quote {
  lines: ServerCartLine[];
  hasIssues: boolean;
  itemCount: number;
  subtotal: string;
  discountTotal: string;
  coupon: { id: string; code: string; discount: string } | null;
  couponError: string | null;
  deliveryCharge: string;
  grandTotal: string;
  currency: string;
}

export interface PlaceOrderInput {
  addressId?: string;
  address?: {
    recipientName: string;
    phone: string;
    line1: string;
    line2?: string | null;
    city: string;
    postalCode?: string | null;
    instructions?: string | null;
  };
  saveAddress?: boolean;
  paymentMethod: PaymentMethod;
  couponCode?: string | null;
  customerNotes?: string | null;
}
