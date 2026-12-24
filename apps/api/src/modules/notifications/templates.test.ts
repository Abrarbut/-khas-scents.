import { describe, expect, it } from 'vitest';
import { render, type OrderSummaryPayload } from './templates.js';

const order: OrderSummaryPayload = {
  orderNumber: 'KS-261225-ABCDEF',
  customerName: 'Ayesha <script>',
  paymentMethod: 'cod',
  items: [{ name: 'Oud Noir', volumeMl: '50.00', quantity: 2, lineTotal: '3000.00' }],
  subtotal: '3000.00',
  discountTotal: '0.00',
  deliveryCharge: '0.00',
  grandTotal: '3000.00',
  city: 'Lahore',
  orderUrl: 'https://example.com/account/orders/1',
};

describe('email templates', () => {
  it('renders an order confirmation with totals', () => {
    const e = render('order_placed', order);
    expect(e.subject).toBe('We received your order KS-261225-ABCDEF');
    expect(e.text).toContain('Oud Noir 50ml × 2');
    expect(e.text).toContain('Delivery: Free');
    expect(e.text).toContain('Cash on Delivery');
    expect(e.text).not.toContain('Discount');
  });

  it('escapes user content in HTML', () => {
    const e = render('order_placed', order);
    expect(e.html).toContain('Ayesha &lt;script&gt;');
    expect(e.html).not.toContain('<script>');
  });

  it('renders shipping updates with tracking', () => {
    const e = render('order_status', {
      orderNumber: 'KS-1',
      customerName: 'Ayesha',
      status: 'shipped',
      courierName: 'TCS',
      trackingNumber: '12345',
      orderUrl: 'https://example.com',
    });
    expect(e.subject).toBe('Order KS-1: Shipped');
    expect(e.text).toContain('Courier: TCS — tracking 12345');
  });
});
