import React, { useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Container, Section, Button, Badge, Accordion, Tooltip } from '../../components/ui';
import { SEO } from '../../components/ui/SEO';
import { TreeImageSlider } from '../../components/adopt/TreeImageSlider';
import { TreeImageLightbox } from '../../components/adopt/TreeImageLightbox';
import { useOrchardStore } from '../../stores/orchardStore';
import { formatPrice, getTreePhotos } from '../../lib/utils';
import {
  ArrowLeft,
  ArrowRight,
  MapPin,
  Scale,
  Sparkles,
  ShieldCheck,
  Video,
  HeartHandshake,
  Sprout,
  Calendar,
  Tag,
  CheckCircle2,
} from 'lucide-react';

export default function TreeDetailPage() {
  const { treeId } = useParams<{ treeId: string }>();
  const navigate = useNavigate();
  const { trees, pricingConfig } = useOrchardStore();

  const tree = trees.find(
    (t) => t.tree_id.toLowerCase() === (treeId || '').toLowerCase() || t.id === treeId
  );

  const [plaquePreviewName, setPlaquePreviewName] = useState('');
  const [activePhotoIdx, setActivePhotoIdx] = useState(0);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);

  if (!tree) {
    return (
      <>
        <SEO title="Tree Not Found" description="Could not find the requested Gir Kesar tree." noIndex />
        <div className="pt-28 pb-20 bg-mango-cream min-h-[70vh] flex items-center">
          <Container narrow className="text-center space-y-5">
            <span className="text-6xl block">🌳</span>
            <h1 className="font-display text-4xl text-charcoal">Tree Not Found</h1>
            <p className="font-body text-sm text-charcoal/70">
              We couldn’t find tree <strong>{treeId}</strong> in our 100-tree adoption registry.
            </p>
            <Button href="/adopt-a-tree" variant="primary">
              <ArrowLeft className="w-4 h-4 mr-1.5" /> Browse Available Trees
            </Button>
          </Container>
        </div>
      </>
    );
  }

  const isAvailable = tree.status === 'available';
  const isReserved = tree.status === 'reserved';
  const treePhotos = getTreePhotos(tree);
  const fee = tree.adoption_fee || pricingConfig.price;
  const minKg = tree.min_guarantee_kg || pricingConfig.min_guarantee_kg;

  const currentIdx = trees.findIndex((t) => t.tree_id === tree.tree_id);
  const prevTree = currentIdx > 0 ? trees[currentIdx - 1] : null;
  const nextTree = currentIdx >= 0 && currentIdx < trees.length - 1 ? trees[currentIdx + 1] : null;

  const checkoutUrl = plaquePreviewName.trim()
    ? `/adopt-a-tree/checkout?tree=${tree.tree_id}&plaque=${encodeURIComponent(plaquePreviewName.trim())}`
    : `/adopt-a-tree/checkout?tree=${tree.tree_id}`;

  const journeySteps = [
    {
      step: '01',
      title: 'Personal Brass Plaque',
      desc: `Within days of adopting, we tie an engraved brass tag with your family name onto Tree ${tree.tree_id} and send you a photo of your tree.`,
      icon: Tag,
    },
    {
      step: '02',
      title: 'Weekly Orchard Videos',
      desc: 'Watch blossoms transform into young fruit, see breathable protective bags placed by hand, and follow ripening updates via WhatsApp.',
      icon: Video,
    },
    {
      step: '03',
      title: 'Come Walk Under Its Shade',
      desc: 'Bring your family to our Umbhel grove in Kamrej, Surat anytime during the season to touch your tree and meet our farmers.',
      icon: Calendar,
    },
    {
      step: '04',
      title: `${minKg} kg Guaranteed + Surplus`,
      desc: `When Tree ${tree.tree_id} reaches peak natural maturity, we handpick and deliver at least ${minKg} kg—plus all eligible extra yield—straight home.`,
      icon: Scale,
    },
  ];

  const faqItems = [
    {
      id: 'guarantee',
      title: `What if Tree ${tree.tree_id} produces less than ${minKg} kg?`,
      content: (
        <p>
          You never bear agricultural risk. If weather or natural fruit drop ever reduces this specific tree’s yield below {minKg} kg, we fulfill the remainder from our reserve Gir Kesar buffer trees so your family always receives at least {minKg} kg.
        </p>
      ),
    },
    {
      id: 'surplus',
      title: `What happens if my tree yields more than ${minKg} kg?`,
      content: (
        <p>
          Every eligible mango harvested from your adopted tree belongs to you. Many mature trees produce 30–40+ kg in a healthy season—and all of that extra bounty comes to your table at no added adoption fee.
        </p>
      ),
    },
    {
      id: 'shipping',
      title: 'Are courier charges included in the adoption fee?',
      content: (
        <p>
          The {formatPrice(fee)} seasonal fee covers caring for your tree all season, brass plaque tagging, weekly video dispatches, and guaranteed harvest allocation. Cushioned courier shipping is calculated transparently when harvest crates dispatch in summer.
        </p>
      ),
    },
    {
      id: 'ripening',
      title: 'Are the mangoes naturally ripened without chemicals?',
      content: (
        <p>
          Always. We never use calcium carbide or synthetic ripening dips. Your fruit stays on the branch until natural maturity markers appear and finishes ripening softly at room temperature.
        </p>
      ),
    },
  ];

  return (
    <>
      <SEO
        title={`Tree ${tree.tree_id} — Adopt a Mango Tree`}
        description={`Meet Tree ${tree.tree_id} (${tree.variety}) in ${tree.location_description || 'our Surat grove'}. Adopt for ${formatPrice(fee)} with a ${minKg} kg minimum harvest guarantee.`}
      />

      {/* Top Breadcrumb + Gallery & Tree Profile */}
      <div className="pt-24 pb-14 bg-mango-cream">
        <Container>
          {/* Breadcrumb & Neighbor Navigation */}
          <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
            <nav className="flex items-center gap-2 text-xs font-body text-charcoal/60" aria-label="Breadcrumb">
              <Link to="/" className="hover:text-orchard-green transition-colors">Home</Link>
              <span>/</span>
              <Link to="/adopt-a-tree" className="hover:text-orchard-green transition-colors">Adopt a Tree</Link>
              <span>/</span>
              <span className="text-charcoal font-semibold">Tree {tree.tree_id}</span>
            </nav>

            <div className="flex items-center gap-2">
              {prevTree && (
                <Link
                  to={`/adopt-a-tree/${prevTree.tree_id}`}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white border border-charcoal/15 text-xs font-body font-medium text-charcoal hover:border-orchard-green hover:text-orchard-green transition-colors"
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> {prevTree.tree_id}
                </Link>
              )}
              {nextTree && (
                <Link
                  to={`/adopt-a-tree/${nextTree.tree_id}`}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white border border-charcoal/15 text-xs font-body font-medium text-charcoal hover:border-orchard-green hover:text-orchard-green transition-colors"
                >
                  {nextTree.tree_id} <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              )}
            </div>
          </div>

          {/* Main 2-Column Tree Story Card */}
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start"
          >
            {/* Left: Full Sliding Gallery (4:3 + Click to Enlarge Lightbox) */}
            <div className="lg:col-span-6 space-y-4">
              <div className="aspect-[4/3] w-full rounded-softer bg-white shadow-card border border-charcoal/10 overflow-hidden relative">
                <TreeImageSlider
                  photos={treePhotos}
                  alt={`Tree ${tree.tree_id}`}
                  autoSlideIntervalMs={isLightboxOpen ? 0 : 4500}
                  activeIndexOverride={activePhotoIdx}
                  onSlideChange={setActivePhotoIdx}
                  onImageClick={
                    treePhotos.length > 0
                      ? (idx) => {
                          setActivePhotoIdx(idx);
                          setIsLightboxOpen(true);
                        }
                      : undefined
                  }
                />
                <div className="absolute top-4 right-4 z-10">
                  <Badge
                    variant={isAvailable ? 'green' : isReserved ? 'gold' : 'neutral'}
                    size="md"
                  >
                    {isAvailable ? 'Available for Adoption' : isReserved ? 'Reserved' : 'Adopted'}
                  </Badge>
                </div>
              </div>

              {/* Retail Thumbnail Strip */}
              {treePhotos.length > 1 && (
                <div className="flex items-center gap-2.5 overflow-x-auto pb-1">
                  {treePhotos.map((src, idx) => (
                    <button
                      key={`${idx}-${src.slice(0, 20)}`}
                      type="button"
                      onClick={() => setActivePhotoIdx(idx)}
                      className={`w-20 aspect-[4/3] rounded-soft overflow-hidden border-2 flex-shrink-0 transition-all ${
                        activePhotoIdx === idx
                          ? 'border-orchard-green ring-2 ring-orchard-green/25'
                          : 'border-charcoal/15 opacity-70 hover:opacity-100'
                      }`}
                    >
                      <img src={src} alt={`Tree ${tree.tree_id} view ${idx + 1}`} className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              )}

              {/* Orchard Coordinates Highlight Card */}
              <div className="bg-white/85 rounded-softer p-5 border border-charcoal/10 grid grid-cols-2 sm:grid-cols-3 gap-4">
                <div>
                  <span className="text-[11px] font-body uppercase tracking-wider text-charcoal/50 block">Location</span>
                  <span className="font-body text-xs font-semibold text-charcoal mt-0.5 block">
                    {tree.location_description || 'Surat Grove'}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] font-body uppercase tracking-wider text-charcoal/50 block">Cultivar</span>
                  <span className="font-body text-xs font-semibold text-orchard-green mt-0.5 block">
                    {tree.variety}
                  </span>
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <span className="text-[11px] font-body uppercase tracking-wider text-charcoal/50 block">Season</span>
                  <span className="font-body text-xs font-semibold text-charcoal mt-0.5 block">
                    {pricingConfig.season}
                  </span>
                </div>
              </div>
            </div>

            {/* Right: Warm Adoption Story & Interactive Plaque Preview */}
            <div className="lg:col-span-6 space-y-6">
              <div className="space-y-3">
                <div className="inline-flex items-center gap-2 text-xs font-body font-semibold uppercase tracking-[0.2em] text-dawn-gold">
                  <Sprout className="w-4 h-4" />
                  <span>A Season With Your Own Tree</span>
                </div>

                <h1 className="font-display text-4xl sm:text-5xl text-charcoal leading-tight">
                  Meet Tree {tree.tree_id}
                </h1>

                <p className="font-body text-sm sm:text-base text-charcoal/75 leading-relaxed">
                  Growing quietly in the mineral-rich black soil of Umbhel, Kamrej (Surat), Tree{' '}
                  <strong>{tree.tree_id}</strong> is one of only 100 numbered Gir Kesar trees opened for families this season. Adopting it means knowing the exact trunk, soil, and sunlight behind every mango on your summer table.
                </p>
              </div>

              {/* Key Inclusions Grid */}
              <div className="bg-white rounded-softer p-5 sm:p-6 shadow-card border border-charcoal/10 space-y-4">
                <div className="flex items-baseline justify-between border-b border-charcoal/10 pb-4">
                  <div>
                    <span className="font-body text-xs uppercase tracking-wider text-charcoal/50 block">
                      Full-Season Care & Harvest
                    </span>
                    <div className="flex items-baseline gap-2 mt-1">
                      <span className="font-display text-3xl sm:text-4xl font-bold text-orchard-green">
                        {formatPrice(fee)}
                      </span>
                      <span className="font-body text-xs text-charcoal/55">/ {pricingConfig.season}</span>
                    </div>
                  </div>
                  <Tooltip content="Minimum 25 kg guaranteed even if weather affects yield">
                    <Badge variant="gold" size="md">{minKg} kg Min. Guarantee</Badge>
                  </Tooltip>
                </div>

                <ul className="space-y-2.5 font-body text-sm text-charcoal/80">
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-orchard-green mt-0.5 flex-shrink-0" />
                    <span>
                      <strong>{minKg} kg guaranteed harvest</strong> — plus every eligible surplus mango Tree {tree.tree_id} produces.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-orchard-green mt-0.5 flex-shrink-0" />
                    <span>
                      <strong>Engraved brass plaque</strong> bearing your family name hung directly on the tree’s branch.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-orchard-green mt-0.5 flex-shrink-0" />
                    <span>
                      <strong>Weekly video dispatches</strong> showing flowering, individual fruit bagging, and ripening milestones.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-orchard-green mt-0.5 flex-shrink-0" />
                    <span>
                      <strong>Priority orchard visits</strong> with your family to walk beside your tree in Surat.
                    </span>
                  </li>
                </ul>

                {/* Interactive Plaque Preview (Personal Touch!) */}
                {isAvailable && (
                  <div className="pt-3 border-t border-charcoal/10 space-y-3">
                    <label
                      htmlFor="plaque-preview"
                      className="block font-body text-xs font-semibold text-charcoal"
                    >
                      Preview Your Custom Tree Plaque Name (Optional)
                    </label>
                    <input
                      id="plaque-preview"
                      type="text"
                      maxLength={32}
                      value={plaquePreviewName}
                      onChange={(e) => setPlaquePreviewName(e.target.value)}
                      placeholder="E.g. The Patel Family / Aarav's Tree"
                      className="w-full px-3.5 py-2.5 text-sm font-body rounded-soft border border-charcoal/20 bg-mango-cream/30 focus:outline-none focus:border-orchard-green"
                    />

                    {/* Visual Brass Plaque Mockup */}
                    <div className="bg-gradient-to-br from-[#D4AF37] via-[#F0D37A] to-[#B68B22] text-deep-forest rounded-soft px-4 py-3 shadow-inner border border-amber-900/20 flex items-center justify-between">
                      <div>
                        <span className="block font-body text-[9px] uppercase tracking-[0.22em] opacity-75 font-bold">
                          Kesari Van · {pricingConfig.season}
                        </span>
                        <span className="font-display text-lg font-bold tracking-wide">
                          {plaquePreviewName.trim() || 'Your Family Name Here'}
                        </span>
                      </div>
                      <span className="font-mono text-xs font-bold bg-deep-forest/15 px-2.5 py-1 rounded">
                        {tree.tree_id}
                      </span>
                    </div>
                  </div>
                )}

                {/* Primary CTA */}
                <div className="pt-2 space-y-2.5">
                  {isAvailable ? (
                    <Button
                      onClick={() => navigate(checkoutUrl)}
                      variant="gold"
                      size="lg"
                      fullWidth
                      className="shadow-md text-base"
                    >
                      Begin Adoption for Tree {tree.tree_id} <ArrowRight className="w-4 h-4 ml-1" />
                    </Button>
                  ) : (
                    <div className="p-4 bg-charcoal/5 rounded-soft text-center space-y-2">
                      <p className="font-body text-xs text-charcoal/70 font-medium">
                        Tree {tree.tree_id} is currently <strong>{tree.status}</strong> for {pricingConfig.season}.
                      </p>
                      <Button href="/adopt-a-tree" variant="primary" size="sm">
                        Choose Another Available Tree
                      </Button>
                    </div>
                  )}

                  <div className="flex items-center justify-between text-xs font-body text-charcoal/55 pt-1">
                    <Link to="/adopt-a-tree" className="hover:text-orchard-green inline-flex items-center gap-1">
                      <ArrowLeft className="w-3.5 h-3.5" /> Back to all 100 trees
                    </Link>
                    <Link to="/visit" className="hover:text-orchard-green underline">
                      Want to visit the grove first?
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </Container>
      </div>

      {/* Your Season Together Timeline */}
      <Section background="white" padding="default">
        <div className="max-w-content mx-auto">
          <div className="text-center max-w-reading mx-auto mb-12 space-y-2">
            <Badge variant="sage">How It Feels</Badge>
            <h2 className="font-display text-section text-charcoal">
              What Happens After You Adopt {tree.tree_id}
            </h2>
            <p className="font-body text-sm text-charcoal/70">
              More than a seasonal harvest box — it’s a living relationship with an orchard row you can watch, visit, and taste.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {journeySteps.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.step}
                  className="p-6 rounded-softer bg-mango-cream/45 border border-charcoal/10 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <div className="w-10 h-10 rounded-full bg-soft-sage flex items-center justify-center text-orchard-green">
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className="font-display text-2xl font-bold text-dawn-gold/70">{item.step}</span>
                  </div>
                  <h3 className="font-display text-xl text-charcoal">{item.title}</h3>
                  <p className="font-body text-xs text-charcoal/70 leading-relaxed">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </Section>

      {/* Common Adoption Questions */}
      <Section background="cream" padding="default">
        <div className="max-w-reading mx-auto space-y-8">
          <div className="text-center space-y-2">
            <Badge variant="earth">Transparency First</Badge>
            <h2 className="font-display text-section text-charcoal">Questions Before You Adopt</h2>
          </div>

          <div className="bg-white p-6 md:p-8 rounded-softer shadow-card border border-charcoal/10">
            <Accordion items={faqItems} />
          </div>

          <div className="text-center flex flex-col sm:flex-row items-center justify-center gap-3">
            {isAvailable && (
              <Button onClick={() => navigate(checkoutUrl)} variant="gold" size="lg" className="shadow-md">
                Adopt Tree {tree.tree_id} for {formatPrice(fee)}
              </Button>
            )}
            <Button href="/adopt-a-tree" variant="outline" size="lg">
              Browse Other Trees
            </Button>
          </div>
        </div>
      </Section>
      {/* Retail Fullscreen Photo Lightbox */}
      <TreeImageLightbox
        isOpen={isLightboxOpen}
        photos={treePhotos}
        initialIndex={activePhotoIdx}
        title={`Tree ${tree.tree_id}`}
        subtitle={tree.location_description || `${tree.variety} · Surat Grove`}
        onClose={() => setIsLightboxOpen(false)}
      />
    </>
  );
}
