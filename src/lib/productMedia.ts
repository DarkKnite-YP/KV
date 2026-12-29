export interface ProductGalleryImage {
  url: string;
  alt: string;
  caption?: string;
}

/**
 * Product image galleries mapped by slug so they work seamlessly whether
 * catalog records come from local mockData or Supabase.
 * The first image in each array serves as the primary/thumbnail image.
 */
export const PRODUCT_GALLERIES: Record<string, ProductGalleryImage[]> = {
  'premium-kesar': [
    {
      url: '/images/products/premium-kesar-1.jpg',
      alt: 'Gir Kesar mango growing on the tree at Kesari Van orchard',
      caption: 'Hand-selected Gir Kesar on the branch',
    },
    {
      url: '/images/products/kesar-crate-10kg.jpg',
      alt: 'Reference photo of a 10 kg ventilated box packed with Gir Kesar mangoes and wood wool',
      caption: '10 kg ventilated box · Wood wool cushioning (reference)',
    },
    {
      url: '/images/products/kesar-sliced-saffron.jpg',
      alt: 'Reference photo of a freshly sliced ripe Gir Kesar mango showing saffron flesh',
      caption: 'Rich saffron-orange flesh (reference)',
    },
    {
      url: '/images/products/kesar-orchard-harvest.jpg',
      alt: 'Reference photo of sunlit Gir Kesar mango orchard rows in the morning',
      caption: 'Morning light across our orchard rows (reference)',
    },
  ],
  'golden-kesar': [
    {
      url: '/images/products/golden-kesar-1.jpg',
      alt: 'Pair of Gir Kesar mangoes growing on the branch at Kesari Van orchard',
      caption: 'Tree-ripened Golden Kesar pair at Kesari Van',
    },
    {
      url: '/images/products/golden-bagged-tree.jpg',
      alt: 'Reference photo of individual mangoes enclosed in breathable cream paper protection bags on the tree',
      caption: 'Individually bagged on the branch (reference)',
    },
    {
      url: '/images/products/kesar-crate-10kg.jpg',
      alt: 'Reference photo of a 10 kg ventilated box packed with Gir Kesar mangoes and wood wool',
      caption: '10 kg cushioned delivery box (reference)',
    },
    {
      url: '/images/products/kesar-sliced-saffron.jpg',
      alt: 'Reference photo of a freshly sliced ripe Gir Kesar mango showing saffron flesh',
      caption: 'Concentrated sweetness & velvety texture (reference)',
    },
  ],
  'signature-harvest': [
    {
      url: '/images/products/signature-harvest-1.jpg',
      alt: 'Sunlit Gir Kesar mango hanging in front of Kesari Van orchard rows',
      caption: 'Signature Harvest selection on the tree',
    },
    {
      url: '/images/products/signature-gift-box.jpg',
      alt: 'Reference photo of a 12-mango luxury presentation box with molded pulp cradles',
      caption: '12-mango presentation box · 300 g+ grade (reference)',
    },
    {
      url: '/images/products/signature-close-pair.jpg',
      alt: 'Reference photo of two large golden-blushed Gir Kesar mangoes on natural linen',
      caption: 'Oversized, golden-blushed finish (reference)',
    },
    {
      url: '/images/products/golden-bagged-tree.jpg',
      alt: 'Reference photo of individual mangoes enclosed in breathable cream paper protection bags on the tree',
      caption: 'Protected from sun & wind on the branch (reference)',
    },
  ],
};

export function getProductGallery(slug: string): ProductGalleryImage[] {
  return PRODUCT_GALLERIES[slug] ?? [];
}

export function getProductThumbnail(slug: string): string | null {
  const gallery = getProductGallery(slug);
  return gallery.length > 0 ? gallery[0].url : null;
}
