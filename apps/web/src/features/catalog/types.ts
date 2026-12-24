import type { Gender } from '@khas/shared';

export interface PublicVariant {
  id: string;
  volumeMl: string;
  label: string;
  price: string;
  discountPrice: string | null;
  effectivePrice: string;
  discountPercent: number | null;
  minOrderQty: number;
  maxOrderQty: number | null;
}

export interface PublicImage {
  id: string;
  url: string;
  altText: string | null;
  isPrimary: boolean;
}

export interface PerfumeSummary {
  id: string;
  slug: string;
  name: string;
  shortDescription: string | null;
  fragranceFamily: string | null;
  gender: Gender | null;
  isFeatured: boolean;
  isNewArrival: boolean;
  image: PublicImage | null;
  priceFrom: string | null;
  hasDiscount: boolean;
  variants: PublicVariant[];
}

export interface PerfumeDetail extends PerfumeSummary {
  description: string | null;
  topNotes: string[];
  middleNotes: string[];
  baseNotes: string[];
  occasion: string | null;
  longevity: string | null;
  projection: string | null;
  images: PublicImage[];
  categories: { name: string; slug: string }[];
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string | null;
}
