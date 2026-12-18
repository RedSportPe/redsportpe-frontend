import { environment } from '../../../environments/environment';
import { Product, Variant } from '../domain/product.model';

/** Shown when a product still has no photo */
export const NO_PHOTO_URL = '/images/sin-foto.svg';

/** The API's ProductView / VariantView (same JSON the old Java backend sent) */
export interface ProductResource {
  id: string;
  name: string;
  description: string | null;
  category: string | null;
  price: number;
  imageUrl: string | null;
  images: string[];
  /** Color of each photo, same order as images (older APIs don't send it) */
  imageColors?: { color: string | null; color2: string | null }[];
  published: boolean;
  featured: boolean;
  salesCount: number;
  createdAt: string;
  variants: {
    sku: string;
    gender: string | null;
    size: string | null;
    color: string | null;
    totalStock: number;
  }[];
}

const GENDERS: Variant['gender'][] = ['H', 'M', 'U', 'NO', 'NA'];

/** Photos uploaded by the admin come back as "/api/media/<file>": they live on
 *  the API's server, not on the web's, so they need the API's address in front.
 *  Full https addresses are left as they are. */
export function mediaUrl(url: string | null | undefined): string {
  if (!url) return NO_PHOTO_URL;
  if (url.startsWith('/api/')) {
    return environment.apiUrl.replace(/\/api\/?$/, '') + url;
  }
  return url;
}

export function toProduct(resource: ProductResource): Product {
  const images = (resource.images ?? []).map(mediaUrl);
  return {
    id: resource.id,
    name: resource.name,
    description: resource.description ?? '',
    category: resource.category ?? '',
    price: resource.price,
    imageUrl: mediaUrl(resource.imageUrl),
    images: images.length > 0 ? images : undefined,
    imageColors:
      images.length > 0
        ? images.map((_, i) => ({
            color: resource.imageColors?.[i]?.color ?? null,
            color2: resource.imageColors?.[i]?.color2 ?? null,
          }))
        : undefined,
    published: resource.published,
    featured: resource.featured,
    salesCount: resource.salesCount,
    createdAt: resource.createdAt,
    variants: (resource.variants ?? []).map(v => ({
      sku: v.sku,
      gender: GENDERS.includes(v.gender as Variant['gender'])
        ? (v.gender as Variant['gender'])
        : 'U',
      size: v.size ?? '',
      color: v.color ?? '',
      totalStock: v.totalStock,
    })),
  };
}
