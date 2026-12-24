/**
 * A fake signed-in Supabase client for tests. Use with:
 *   vi.mock('@/lib/supabase', () => import('@/test/signed-in'));
 */
const session = {
  access_token: 'test-token',
  user: { id: 'u1', email: 'buyer@example.com' },
};

export const supabase = {
  auth: {
    getSession: async () => ({ data: { session } }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
    signOut: async () => ({ error: null }),
  },
};

export const authConfigured = true;

export const meFixture = (over: Record<string, unknown> = {}) => ({
  id: 'u1',
  email: 'buyer@example.com',
  fullName: 'Ayesha Khan',
  phone: null,
  roles: ['customer'],
  permissions: [],
  createdAt: '2026-12-01T00:00:00Z',
  ...over,
});
