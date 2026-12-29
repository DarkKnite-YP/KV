import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { Container, Button, Badge, Accordion, Card } from '../../components/ui';
import { SEO } from '../../components/ui/SEO';
import { TreeImageLightbox } from '../../components/adopt/TreeImageLightbox';
import { useOrchardStore } from '../../stores/orchardStore';
import { formatPrice } from '../../lib/utils';
import { getProductGallery, getProductThumbnail } from '../../lib/productMedia';
import { useCartStore } from '../../stores/cartStore';
import { Check, ShieldCheck, Truck, ChevronLeft, ChevronRight, Maximize2, Camera } from 'lucide-react';

export default function ProductDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const [quantity, setQuantity] = useState(1);
  const [justAdded, setJustAdded] = useState(false);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const addItem = useCartStore((s) => s.addItem);

  const products = useOrchardStore((s) => s.products);
  const product = products.find((p) => p.slug === slug) || products[0];
  const gallery = getProductGallery(product.slug);
  const primaryImage = gallery[0]?.url ?? null;
  const activeImage = gallery[activeImageIndex] ?? gallery[0];

  useEffect(() => {
    setActiveImageIndex(0);
    setQuantity(1);
    setLightboxOpen(false);
  }, [product.slug]);

  const handlePrevImage = () => {
    if (gallery.length <= 1) return;
    setActiveImageIndex((prev) => (prev - 1 + gallery.length) % gallery.length);
  };

  const handleNextImage = () => {
    if (gallery.length <= 1) return;
    setActiveImageIndex((prev) => (prev + 1) % gallery.length);
  };

  function handleAddToCart() {
    addItem({
      id: product.id,
      name: product.name,
      slug: product.slug,
      price: product.price,
      weight_kg: product.weight_kg,
      mango_count: product.mango_count,
      min_weight_g: product.min_weight_g,
      is_bagged: product.is_bagged,
      image_url: primaryImage,
      stock_quantity: product.stock_quantity,
    }, quantity);
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 1500);
  }

  function handleBuyNow() {
    handleAddToCart();
    navigate('/cart');
  }

  const accordionItems = [
    {
      id: 'details',
      title: 'Fruit & Harvest Specifications',
      content: (
        <div className="space-y-2 text-sm text-charcoal/80">
          <p><strong>Cultivar:</strong> 100% Authentic Gir Kesar grafted saplings.</p>
          <p><strong>Orchard Terroir:</strong> Deep alluvial clay-loam, Umbhel, Kamrej, Surat, Gujarat.</p>
          <p><strong>Minimum Sizing:</strong> Guaranteed {product.min_weight_g} g minimum per fruit.</p>
          <p><strong>Treatment:</strong> Absolutely carbide-free and chemical-dip free. Ripens purely with natural plant ethylene.</p>
        </div>
      ),
    },
    {
      id: 'packaging',
      title: 'Packaging & Cushioning',
      content: (
        <p className="text-sm text-charcoal/80 leading-relaxed">
          Packed in heavy-gauge 5-ply corrugated ventilated crates. Each mango sits in its own protective nest with unbleached organic wood wool and soft separators to prevent pressure bruising during transit.
        </p>
      ),
    },
    {
      id: 'ripening',
      title: 'Ripening & Storage Guidance',
      content: (
        <div className="space-y-2 text-sm text-charcoal/80 leading-relaxed">
          <p>1. Open the box upon arrival and inspect the fruit. Mangoes are dispatched at semi-mature raw stage to withstand transit.</p>
          <p>2. Keep mangoes in a single layer at room temperature in a dry, ventilated corner of your room.</p>
          <p>3. As skin turns saffron-golden and the stem emits an intense perfume, the fruit is ready to savor.</p>
          <p>4. <em>Do not refrigerate until fully ripe.</em> Refrigeration stops natural sugar development.</p>
        </div>
      ),
    },
    {
      id: 'shipping',
      title: 'Shipping & Delivery Details',
      content: (
        <p className="text-sm text-charcoal/80 leading-relaxed">
          We ship across Gujarat, Maharashtra, Rajasthan, and Madhya Pradesh via express parcel courier. Shipping fee is calculated at checkout based on destination PIN code. Standard transit time is 24 to 48 hours from dispatch.
        </p>
      ),
    },
  ];

  return (
    <>
      <SEO
        title={`${product.name} — ${product.weight_kg ? `${product.weight_kg}kg Box` : `${product.mango_count} Mangoes`}`}
        description={product.short_description || product.description}
        image={primaryImage ?? undefined}
        type="product"
        jsonLd={{
          '@context': 'https://schema.org',
          '@type': 'Product',
          name: product.name,
          description: product.short_description || product.description,
          image: gallery.map((img) => `https://kesarivan.in${img.url}`),
          brand: { '@type': 'Brand', name: 'Kesari Van' },
          offers: {
            '@type': 'Offer',
            priceCurrency: 'INR',
            price: (product.price / 100).toFixed(2),
            availability: product.stock_quantity > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
            url: `https://kesarivan.in/shop/${product.slug}`,
          },
        }}
      />

      <div className="pt-24 pb-16 bg-mango-cream">
        <Container>
          {/* Breadcrumb */}
          <div className="mb-6 flex items-center gap-2 text-xs font-body text-charcoal/60">
            <Link to="/" className="hover:text-orchard-green">Home</Link>
            <span>/</span>
            <Link to="/shop" className="hover:text-orchard-green">Shop</Link>
            <span>/</span>
            <span className="text-charcoal font-medium">{product.name}</span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
            {/* Gallery Left */}
            <div className="lg:col-span-7 space-y-3">
              <div className="bg-white rounded-softer shadow-card border border-charcoal/10 aspect-[4/3] relative overflow-hidden group">
                {activeImage ? (
                  <img
                    src={activeImage.url}
                    alt={activeImage.alt}
                    onClick={() => setLightboxOpen(true)}
                    className="w-full h-full object-cover cursor-zoom-in transition-transform duration-300 group-hover:scale-[1.015]"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center p-8">
                    <span className="text-9xl drop-shadow select-none">🥭</span>
                  </div>
                )}

                {activeImage && (
                  <button
                    type="button"
                    onClick={() => setLightboxOpen(true)}
                    aria-label="Enlarge product image"
                    className="absolute top-4 left-4 w-9 h-9 rounded-full bg-black/50 hover:bg-black/75 text-white flex items-center justify-center shadow-sm transition-opacity sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 z-10"
                  >
                    <Maximize2 className="w-4 h-4" />
                  </button>
                )}

                {product.is_bagged && (
                  <div className="absolute top-4 right-4 sm:top-6 sm:right-6 z-10">
                    <Badge variant="green" size="md">Individually Protected on Tree</Badge>
                  </div>
                )}

                <div className="absolute bottom-4 left-4 sm:bottom-6 sm:left-6 z-10">
                  <Badge variant="sage" size="md">
                    {product.weight_kg ? `${product.weight_kg} kg Box` : `${product.mango_count} Mangoes`}
                  </Badge>
                </div>

                {gallery.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={handlePrevImage}
                      aria-label="Previous product image"
                      className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/50 hover:bg-black/75 text-white flex items-center justify-center shadow-md transition-opacity sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 z-10"
                    >
                      <ChevronLeft className="w-5 h-5" />
                    </button>
                    <button
                      type="button"
                      onClick={handleNextImage}
                      aria-label="Next product image"
                      className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/50 hover:bg-black/75 text-white flex items-center justify-center shadow-md transition-opacity sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 z-10"
                    >
                      <ChevronRight className="w-5 h-5" />
                    </button>

                    <div className="absolute bottom-4 right-4 sm:bottom-6 sm:right-6 bg-black/55 backdrop-blur-xs text-white text-xs font-body font-medium px-2.5 py-1 rounded-full flex items-center gap-1.5 z-10">
                      <Camera className="w-3.5 h-3.5" />
                      {activeImageIndex + 1} / {gallery.length}
                    </div>
                  </>
                )}
              </div>

              {activeImage?.caption && (
                <p className="font-body text-xs text-charcoal/60 px-1">
                  {activeImage.caption}
                </p>
              )}

              {/* Thumbnails */}
              {gallery.length > 1 && (
                <div className="grid grid-cols-4 gap-3">
                  {gallery.map((img, idx) => {
                    const isActive = idx === activeImageIndex;
                    return (
                      <button
                        key={img.url}
                        type="button"
                        onClick={() => setActiveImageIndex(idx)}
                        aria-label={`View image ${idx + 1}: ${img.alt}`}
                        className={`bg-white rounded-soft aspect-[4/3] overflow-hidden border-2 transition-all focus:outline-none focus:ring-2 focus:ring-orchard-green/40 ${
                          isActive
                            ? 'border-orchard-green shadow-sm opacity-100'
                            : 'border-charcoal/10 opacity-70 hover:opacity-100 hover:border-charcoal/30'
                        }`}
                      >
                        <img
                          src={img.url}
                          alt={img.alt}
                          className="w-full h-full object-cover"
                          loading="lazy"
                        />
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Product Details Right */}
            <div className="lg:col-span-5 space-y-6">
              <div>
                <p className="font-body text-xs font-semibold uppercase tracking-widest text-dawn-gold mb-1">
                  Gir Kesar · Kesari Van, Surat
                </p>
                <h1 className="font-display text-4xl md:text-5xl text-charcoal">
                  {product.name}
                </h1>
                <p className="font-body text-sm text-charcoal/60 mt-1">
                  {product.weight_kg ? `${product.weight_kg} kg box · Individual protection for every mango` : `${product.mango_count} selected mangoes`}
                </p>
              </div>

              <div className="flex items-baseline gap-4">
                <span className="font-display text-3xl md:text-4xl font-semibold text-orchard-green">
                  {formatPrice(product.price)}
                </span>
                <span className="font-body text-xs text-charcoal/50">Shipping calculated separately</span>
              </div>

              <p className="font-body text-sm text-charcoal/80 leading-relaxed italic border-l-2 border-dawn-gold pl-3">
                “Picked only when nature says they’re ready.”
              </p>

              {/* Bullet Highlights */}
              <ul className="space-y-2 font-body text-sm text-charcoal/80">
                <li className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-orchard-green" />
                  <span>Authentic Gir Kesar mangoes from Surat</span>
                </li>
                {product.is_bagged && (
                  <li className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-orchard-green" />
                    <span>Each mango individually protected with breathable bag</span>
                  </li>
                )}
                <li className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-orchard-green" />
                  <span>Minimum fruit weight {product.min_weight_g} g onwards</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-orchard-green" />
                  <span>No calcium carbide or chemical artificial ripening</span>
                </li>
              </ul>

              {/* Quantity & Actions */}
              <div className="space-y-3 pt-2">
                <div className="flex items-center gap-4">
                  <label className="font-body text-sm font-medium text-charcoal">Quantity:</label>
                  <div className="flex items-center border border-charcoal/20 rounded-soft bg-white">
                    <button
                      onClick={() => setQuantity(Math.max(1, quantity - 1))}
                      className="px-3 py-1.5 text-charcoal hover:bg-soft-sage/40 transition-colors"
                      disabled={quantity <= 1}
                    >
                      -
                    </button>
                    <span className="px-4 py-1.5 font-body font-semibold text-sm">
                      {quantity}
                    </span>
                    <button
                      onClick={() => setQuantity(quantity + 1)}
                      className="px-3 py-1.5 text-charcoal hover:bg-soft-sage/40 transition-colors"
                    >
                      +
                    </button>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-3 pt-2">
                  <Button
                    onClick={handleAddToCart}
                    variant="primary"
                    size="lg"
                    className={`flex-1 transition-all ${justAdded ? 'bg-deep-forest ring-2 ring-dawn-gold/60' : ''}`}
                  >
                    {justAdded ? (
                      <span className="inline-flex items-center gap-1.5">
                        <Check className="w-4 h-4" /> Added to Basket
                      </span>
                    ) : (
                      'Add to Basket'
                    )}
                  </Button>
                  <Button
                    onClick={handleBuyNow}
                    variant="gold"
                    size="lg"
                    className="flex-1"
                  >
                    Buy Now
                  </Button>
                </div>
              </div>

              {/* Reassurance */}
              <div className="pt-4 border-t border-charcoal/10 grid grid-cols-2 gap-4 font-body text-xs text-charcoal/70">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-orchard-green" />
                  <span>Genuine orchard guarantee</span>
                </div>
                <div className="flex items-center gap-2">
                  <Truck className="w-4 h-4 text-orchard-green" />
                  <span>Express courier tracking</span>
                </div>
              </div>

              {/* Accordions */}
              <div className="pt-4">
                <Accordion items={accordionItems} />
              </div>
            </div>
          </div>

          {/* Related Products */}
          <div className="mt-24 pt-12 border-t border-charcoal/10">
            <h3 className="font-display text-3xl text-charcoal mb-8 text-center">
              Other Selections from the Orchard
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-3xl mx-auto">
              {products.filter((p) => p.slug !== product.slug).map((rel) => {
                const relThumb = getProductThumbnail(rel.slug);
                return (
                  <Card key={rel.id} hover padding="md" className="flex items-center gap-4 bg-white border border-charcoal/10">
                    {relThumb ? (
                      <img
                        src={relThumb}
                        alt={rel.name}
                        className="w-16 h-16 rounded-soft object-cover flex-shrink-0 border border-charcoal/10"
                        loading="lazy"
                      />
                    ) : (
                      <span className="text-4xl">🥭</span>
                    )}
                    <div className="flex-1 min-w-0">
                      <h4 className="font-display text-xl text-charcoal">{rel.name}</h4>
                      <p className="font-body text-xs text-charcoal/60">{formatPrice(rel.price)}</p>
                    </div>
                    <Button href={`/shop/${rel.slug}`} variant="outline" size="sm">
                      View
                    </Button>
                  </Card>
                );
              })}
            </div>
          </div>
        </Container>
      </div>

      <TreeImageLightbox
        isOpen={lightboxOpen}
        photos={gallery.map((g) => g.url)}
        initialIndex={activeImageIndex}
        title={product.name}
        subtitle={product.weight_kg ? `${product.weight_kg} kg Box` : `${product.mango_count} Mangoes`}
        onClose={() => setLightboxOpen(false)}
      />
    </>
  );
}
