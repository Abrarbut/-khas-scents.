import { useState } from 'react';
import { cn } from '@/lib/cn';
import { ProductImage } from './ProductImage';
import type { PublicImage } from './types';

export function ImageGallery({ images, name }: { images: PublicImage[]; name: string }) {
  const [index, setIndex] = useState(0);
  const current = images[index] ?? images[0];
  return (
    <div className="space-y-3">
      <div className="aspect-[4/5] overflow-hidden bg-cream-200">
        <ProductImage image={current} name={name} eager />
      </div>
      {images.length > 1 && (
        <ul className="grid grid-cols-5 gap-2" aria-label="More photos">
          {images.map((img, i) => (
            <li key={img.id}>
              <button
                type="button"
                aria-label={`Show photo ${i + 1}`}
                aria-current={i === index}
                onClick={() => setIndex(i)}
                className={cn(
                  'aspect-square w-full overflow-hidden border-2',
                  i === index
                    ? 'border-gold-600'
                    : 'border-transparent opacity-70 hover:opacity-100',
                )}
              >
                <ProductImage image={img} name={name} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
