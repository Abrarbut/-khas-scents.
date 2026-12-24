import { cn } from '@/lib/cn';
import type { PublicImage } from './types';

/** Product photo with an elegant monogram placeholder when no image exists. */
export function ProductImage({
  image,
  name,
  className,
  eager,
}: {
  image: PublicImage | null | undefined;
  name: string;
  className?: string;
  eager?: boolean;
}) {
  if (image) {
    return (
      <img
        src={image.url}
        alt={image.altText ?? name}
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        className={cn('size-full object-cover', className)}
      />
    );
  }
  return (
    <div
      role="img"
      aria-label={name}
      className={cn(
        'flex size-full items-center justify-center bg-gradient-to-b from-cream-200 to-beige-300',
        className,
      )}
    >
      <span aria-hidden className="font-display text-5xl text-gold-600/70">
        {name.replace(/^demo\s+/i, '').charAt(0)}
      </span>
    </div>
  );
}
