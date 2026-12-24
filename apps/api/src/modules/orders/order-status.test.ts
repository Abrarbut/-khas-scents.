import { describe, expect, it } from 'vitest';
import { ORDER_STATUSES } from '@khas/shared';
import { canTransition, isGuarded, ORDER_TRANSITIONS } from './order-status.js';

describe('order status machine', () => {
  it('follows the happy path', () => {
    const path = [
      'pending',
      'confirmed',
      'in_production',
      'quality_check',
      'packaging',
      'ready_for_dispatch',
      'shipped',
      'delivered',
    ] as const;
    for (let i = 0; i < path.length - 1; i++)
      expect(canTransition(path[i]!, path[i + 1]!)).toBe(true);
  });

  it('rejects skipping steps and going backwards', () => {
    expect(canTransition('pending', 'in_production')).toBe(false);
    expect(canTransition('pending', 'shipped')).toBe(false);
    expect(canTransition('shipped', 'packaging')).toBe(false);
    expect(canTransition('delivered', 'cancelled')).toBe(false);
  });

  it('allows a failed quality check to return to production', () => {
    expect(canTransition('quality_check', 'in_production')).toBe(true);
  });

  it('treats delivered and cancelled as terminal', () => {
    expect(ORDER_TRANSITIONS.delivered).toEqual([]);
    expect(ORDER_TRANSITIONS.cancelled).toEqual([]);
  });

  it('defines transitions for every status', () => {
    for (const s of ORDER_STATUSES) expect(ORDER_TRANSITIONS[s]).toBeDefined();
  });

  it('guards transitions with inventory side-effects', () => {
    expect(isGuarded('pending', 'confirmed')).toBe(true);
    expect(isGuarded('confirmed', 'in_production')).toBe(true);
    expect(isGuarded('packaging', 'ready_for_dispatch')).toBe(false);
  });
});
