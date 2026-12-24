import { MessageCircle } from 'lucide-react';
import { usePublicSettings } from '@/features/settings/useSettings';
import { whatsappLink } from '@/lib/whatsapp';

/** Floating WhatsApp support button; hidden until a number is configured. */
export function WhatsAppFloat() {
  const { data } = usePublicSettings();
  const href = whatsappLink(data?.['contact.whatsapp'], 'Hello Khas Scents! I have a question.');
  if (!href) return null;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with us on WhatsApp"
      className="fixed bottom-5 right-5 z-40 flex size-14 items-center justify-center rounded-full bg-[#25D366] text-white shadow-lg transition-transform hover:scale-105"
    >
      <MessageCircle aria-hidden className="size-7" />
    </a>
  );
}
