import { User } from 'lucide-react';
import { Link } from 'react-router';
import { useAuth } from '@/features/auth/useAuth';

export function AccountMenu() {
  const { session, me, isStaff, signOut } = useAuth();
  if (!session) {
    return (
      <Link to="/sign-in" className="flex items-center gap-1 text-sm hover:text-gold-600">
        <User aria-hidden className="size-4" /> Sign in
      </Link>
    );
  }
  return (
    <div className="flex items-center gap-4 text-sm">
      {isStaff && (
        <Link to="/admin" className="hover:text-gold-600">
          Admin
        </Link>
      )}
      <Link to="/account/orders" className="hover:text-gold-600">
        Orders
      </Link>
      <Link to="/account" className="flex items-center gap-1 hover:text-gold-600">
        <User aria-hidden className="size-4" />
        <span className="max-w-32 truncate">{me?.fullName ?? 'Account'}</span>
      </Link>
      <button type="button" onClick={() => void signOut()} className="hover:text-gold-600">
        Sign out
      </button>
    </div>
  );
}
