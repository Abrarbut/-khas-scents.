import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';

export interface PublicSettings {
  currency: string;
  'store.name': string;
  'contact.phone': string;
  'contact.whatsapp': string;
  'contact.email': string;
  'contact.address': string;
  'social.instagram': string;
  'social.facebook': string;
  'social.tiktok': string;
  'payments.enabled': ('cod' | 'bank_transfer')[];
  'payments.bankDetails': {
    bankName: string;
    accountTitle: string;
    accountNumber: string;
    iban: string;
  };
}

export const usePublicSettings = () =>
  useQuery({
    queryKey: ['settings', 'public'],
    queryFn: () => api.get<PublicSettings>('/settings'),
    staleTime: 10 * 60_000,
  });
