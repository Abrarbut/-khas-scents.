import { MessageCircle } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { QuantityInput } from '@/components/ui/QuantityInput';
import { Spinner } from '@/components/ui/Spinner';
import { usePublicSettings } from '@/features/settings/useSettings';
import { ApiClientError } from '@/lib/api';
import { formatMl } from '@/lib/format';
import { productInquiryMessage, whatsappLink } from '@/lib/whatsapp';
import { useCartStore } from '@/stores/cart';
import { usePerfume, useRelatedPerfumes } from '../api';
import { ImageGallery } from '../ImageGallery';
import { PriceTag } from '../PriceTag';
import { ProductGrid } from '../ProductGrid';
import { SizeSelector } from '../SizeSelector';
import type { PerfumeDetail } from '../types';

export function ProductPage() {
  const { slug = '' } = useParams();
  const { data, isLoading, error } = usePerfume(slug);
  if (isLoading) return <Spinner label="Loading perfume" />;
  if (error instanceof ApiClientError && error.status === 404) {
    return (
      <div className="mx-auto max-w-xl px-4 py-24 text-center">
        <h1 className="text-4xl">Perfume not found</h1>
        <p className="mt-4 text-charcoal-700">It may no longer be available.</p>
        <Link to="/shop" className="mt-8 inline-block underline underline-offset-4">
          Browse the collection
        </Link>
      </div>
    );
  }
  if (!data) return <Alert tone="error">We couldn't load this perfume.</Alert>;
  return <ProductView key={data.id} perfume={data} />;
}

function NotesList({ title, notes }: { title: string; notes: string[] }) {
  if (!notes.length) return null;
  return (
    <div>
      <dt className="text-[11px] uppercase tracking-[0.18em] text-gold-700">{title}</dt>
      <dd className="mt-1 capitalize">{notes.join(', ')}</dd>
    </div>
  );
}

function ProductView({ perfume }: { perfume: PerfumeDetail }) {
  const navigate = useNavigate();
  const add = useCartStore((s) => s.add);
  const settings = usePublicSettings();
  const related = useRelatedPerfumes(perfume.slug);
  const [variantId, setVariantId] = useState(perfume.variants[0]?.id);
  const variant = perfume.variants.find((v) => v.id === variantId);
  const [quantity, setQuantity] = useState(variant?.minOrderQty ?? 1);
  const [added, setAdded] = useState(false);

  const addToCart = () => {
    if (!variant) return;
    add({
      variantId: variant.id,
      perfumeSlug: perfume.slug,
      perfumeName: perfume.name,
      variantLabel: variant.label,
      volumeMl: variant.volumeMl,
      unitPrice: variant.effectivePrice,
      imageUrl: perfume.image?.url ?? null,
      quantity,
      minOrderQty: variant.minOrderQty,
      maxOrderQty: variant.maxOrderQty,
    });
    setAdded(true);
  };

  const inquiry = whatsappLink(
    settings.data?.['contact.whatsapp'],
    productInquiryMessage(
      perfume.name,
      variant ? formatMl(variant.volumeMl) : undefined,
      window.location.href,
    ),
  );

  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      <nav
        aria-label="Breadcrumb"
        className="mb-8 text-xs uppercase tracking-[0.15em] text-charcoal-700"
      >
        <Link to="/shop" className="hover:text-gold-700">
          Shop
        </Link>
        <span aria-hidden> / </span>
        <span aria-current="page">{perfume.name}</span>
      </nav>
      <div className="grid gap-12 md:grid-cols-2">
        <ImageGallery images={perfume.images} name={perfume.name} />
        <div className="space-y-8">
          <header>
            {perfume.fragranceFamily && (
              <p className="text-xs uppercase tracking-[0.25em] text-gold-700">
                {perfume.fragranceFamily}
              </p>
            )}
            <h1 className="mt-2 text-5xl leading-tight">{perfume.name}</h1>
            {perfume.shortDescription && (
              <p className="mt-4 text-charcoal-700">{perfume.shortDescription}</p>
            )}
          </header>

          <div aria-live="polite">
            <PriceTag variant={variant} />
          </div>

          <SizeSelector
            variants={perfume.variants}
            value={variantId}
            onChange={(id) => {
              setVariantId(id);
              const next = perfume.variants.find((v) => v.id === id);
              setQuantity(next?.minOrderQty ?? 1);
              setAdded(false);
            }}
          />

          <div className="flex flex-wrap items-center gap-3">
            <QuantityInput
              value={quantity}
              min={variant?.minOrderQty}
              max={variant?.maxOrderQty}
              onChange={setQuantity}
            />
            <Button size="lg" onClick={addToCart} disabled={!variant}>
              Add to cart
            </Button>
            <Button
              size="lg"
              variant="outline"
              disabled={!variant}
              onClick={() => {
                addToCart();
                navigate('/cart');
              }}
            >
              Buy now
            </Button>
          </div>
          {added && (
            <Alert tone="success">
              Added to your cart.{' '}
              <Link to="/cart" className="underline underline-offset-4">
                View cart
              </Link>
            </Alert>
          )}
          {variant && variant.minOrderQty > 1 && (
            <p className="text-xs text-charcoal-700">
              Minimum order: {variant.minOrderQty} bottles.
            </p>
          )}

          {inquiry && (
            <a
              href={inquiry}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 text-sm underline underline-offset-4 hover:text-gold-700"
            >
              <MessageCircle aria-hidden className="size-4" /> Ask about this perfume on WhatsApp
            </a>
          )}

          <dl className="grid gap-4 border-t border-beige-300 pt-6 text-sm sm:grid-cols-3">
            <NotesList title="Top notes" notes={perfume.topNotes} />
            <NotesList title="Heart notes" notes={perfume.middleNotes} />
            <NotesList title="Base notes" notes={perfume.baseNotes} />
          </dl>

          {(perfume.longevity || perfume.projection || perfume.occasion) && (
            <dl className="grid gap-4 text-sm sm:grid-cols-3">
              {perfume.longevity && (
                <div>
                  <dt className="text-[11px] uppercase tracking-[0.18em] text-gold-700">
                    Longevity
                  </dt>
                  <dd className="mt-1">{perfume.longevity}</dd>
                </div>
              )}
              {perfume.projection && (
                <div>
                  <dt className="text-[11px] uppercase tracking-[0.18em] text-gold-700">
                    Projection
                  </dt>
                  <dd className="mt-1">{perfume.projection}</dd>
                </div>
              )}
              {perfume.occasion && (
                <div>
                  <dt className="text-[11px] uppercase tracking-[0.18em] text-gold-700">
                    Occasion
                  </dt>
                  <dd className="mt-1">{perfume.occasion}</dd>
                </div>
              )}
            </dl>
          )}

          {perfume.description && (
            <div className="border-t border-beige-300 pt-6 text-sm leading-relaxed whitespace-pre-line text-charcoal-800">
              {perfume.description}
            </div>
          )}
        </div>
      </div>

      {related.data && related.data.length > 0 && (
        <section aria-labelledby="related-heading" className="mt-24">
          <h2 id="related-heading" className="mb-8 text-center text-3xl">
            You may also like
          </h2>
          <ProductGrid perfumes={related.data} />
        </section>
      )}
    </div>
  );
}
