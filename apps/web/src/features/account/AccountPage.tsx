import { Alert } from '@/components/ui/Alert';
import { Spinner } from '@/components/ui/Spinner';
import { useAuth } from '@/features/auth/useAuth';
import { AddressBook } from './AddressBook';
import { ProfileForm } from './ProfileForm';

export function AccountPage() {
  const { me, loading } = useAuth();
  if (loading) return <Spinner />;
  if (!me) return <Alert tone="error">Could not load your account.</Alert>;
  return (
    <div className="mx-auto max-w-4xl space-y-12 px-4 py-12">
      <h1 className="text-4xl">My account</h1>
      <section aria-labelledby="profile-heading" className="max-w-md">
        <h2 id="profile-heading" className="mb-4 text-2xl">
          Profile
        </h2>
        <ProfileForm me={me} />
      </section>
      <section aria-labelledby="addresses-heading">
        <h2 id="addresses-heading" className="mb-4 text-2xl">
          Delivery addresses
        </h2>
        <AddressBook />
      </section>
    </div>
  );
}
