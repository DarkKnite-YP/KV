import React, { useState, useRef, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, useMotionValue, animate } from 'framer-motion';
import { Hero, Section, SectionHeading, Button, Badge, Tooltip } from '../../components/ui';
import { SEO } from '../../components/ui/SEO';
import { useOrchardStore } from '../../stores/orchardStore';
import { formatPrice, getTreePhotos } from '../../lib/utils';
import { TreeImageSlider } from '../../components/adopt/TreeImageSlider';
import { TreeImageLightbox } from '../../components/adopt/TreeImageLightbox';
import {
  ChevronLeft,
  ChevronRight,
  Search,
  X,
} from 'lucide-react';
import type { Tree } from '../../types/database';

const TREES_PER_PAGE = 10;

export default function AdoptPage() {
  const navigate = useNavigate();
  const { trees, pricingConfig } = useOrchardStore();

  const [filter, setFilter] = useState<'all' | 'available' | 'adopted' | 'reserved'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(0);
  const [lightboxState, setLightboxState] = useState<{ tree: Tree; index: number } | null>(null);

  const carouselRef = useRef<HTMLDivElement>(null);
  const scrollerPullX = useMotionValue(0);
  const pullStartX = useRef<number | null>(null);
  const pullLastX = useRef<number>(0);
  const pullLastTime = useRef<number>(0);
  const pullVelocity = useRef<number>(0);

  // Filter & search trees
  const filteredTrees = useMemo(() => {
    return trees.filter((tree) => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchId = tree.tree_id.toLowerCase().includes(q);
        const matchLoc = tree.location_description?.toLowerCase().includes(q) ?? false;
        if (!matchId && !matchLoc) return false;
      }

      if (filter === 'available') return tree.status === 'available';
      if (filter === 'adopted') return tree.status === 'adopted';
      if (filter === 'reserved') return tree.status === 'reserved';
      return true;
    });
  }, [trees, filter, searchQuery]);

  // Split into pages of 10 cards each (e.g., 10 pages for 100 trees)
  const pages = useMemo<Tree[][]>(() => {
    const chunks: Tree[][] = [];
    for (let i = 0; i < filteredTrees.length; i += TREES_PER_PAGE) {
      chunks.push(filteredTrees.slice(i, i + TREES_PER_PAGE));
    }
    return chunks;
  }, [filteredTrees]);

  const totalPages = pages.length;

  // Reset to page 0 on filter or search change
  useEffect(() => {
    setCurrentPage(0);
    if (carouselRef.current) {
      carouselRef.current.scrollTo({ left: 0, behavior: 'auto' });
    }
  }, [filter, searchQuery]);

  const totalCount = trees.length;
  const availableCount = trees.filter((t) => t.status === 'available').length;
  const adoptedCount = trees.filter((t) => t.status === 'adopted').length;
  const reservedCount = trees.filter((t) => t.status === 'reserved').length;

  const activeCategoryLabel =
    filter === 'all'
      ? 'All Trees'
      : filter === 'available'
      ? 'Available'
      : filter === 'adopted'
      ? 'Adopted'
      : 'Reserved';

  // Sync bottom pagination indicator with horizontal swipe scroll
  const handleScroll = () => {
    if (!carouselRef.current) return;
    const { scrollLeft, clientWidth } = carouselRef.current;
    if (clientWidth <= 0) return;
    const idx = Math.round(scrollLeft / clientWidth);
    setCurrentPage(Math.max(0, Math.min(Math.max(0, totalPages - 1), idx)));
  };

  const goToPage = (pageIdx: number) => {
    if (!carouselRef.current || totalPages === 0) return;
    const clamped = Math.max(0, Math.min(totalPages - 1, pageIdx));
    setCurrentPage(clamped);
    carouselRef.current.scrollTo({
      left: clamped * carouselRef.current.clientWidth,
      behavior: 'smooth',
    });
  };

  // Keep aligned on resize
  useEffect(() => {
    const onResize = () => {
      if (!carouselRef.current) return;
      carouselRef.current.scrollTo({
        left: currentPage * carouselRef.current.clientWidth,
        behavior: 'auto',
      });
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [currentPage]);

  // Carousel end-edge resistance + velocity-preserving spring back
  const handleScrollerPointerDown = (e: React.PointerEvent) => {
    pullStartX.current = e.clientX;
    pullLastX.current = e.clientX;
    pullLastTime.current = performance.now();
    pullVelocity.current = 0;
  };

  const handleScrollerPointerMove = (e: React.PointerEvent) => {
    if (pullStartX.current === null || !carouselRef.current) return;
    const { scrollLeft, scrollWidth, clientWidth } = carouselRef.current;
    const delta = e.clientX - pullStartX.current;
    const now = performance.now();
    const dt = Math.max(1, now - pullLastTime.current);
    pullVelocity.current = ((e.clientX - pullLastX.current) / dt) * 1000;
    pullLastX.current = e.clientX;
    pullLastTime.current = now;

    const atLeftEnd = scrollLeft <= 1 && delta > 0;
    const atRightEnd = scrollLeft + clientWidth >= scrollWidth - 1 && delta < 0;
    if (atLeftEnd || atRightEnd) {
      const sign = delta >= 0 ? 1 : -1;
      const abs = Math.abs(delta);
      scrollerPullX.set(sign * (abs / (1 + abs * 0.014)));
    } else if (scrollerPullX.get() !== 0) {
      scrollerPullX.set(0);
    }
  };

  const handleScrollerPointerEnd = () => {
    pullStartX.current = null;
    if (scrollerPullX.get() !== 0) {
      animate(scrollerPullX, 0, {
        type: 'spring',
        duration: 0.5,
        bounce: 0,
        velocity: pullVelocity.current,
      });
    }
  };

  const activeStart = filteredTrees.length > 0 ? currentPage * TREES_PER_PAGE + 1 : 0;
  const activeEnd = Math.min((currentPage + 1) * TREES_PER_PAGE, filteredTrees.length);

  return (
    <>
      <SEO
        title="Adopt a Tree — A Season with Your Own Mango Tree"
        description="Adopt a specific Gir Kesar mango tree at Kesari Van in Surat for ₹6,499. Includes 25 kg minimum harvest guarantee, surplus yield, and weekly orchard updates."
      />

      {/* Hero */}
      <Hero
        eyebrow="A SEASON WITH YOUR OWN TREE"
        headline="What if this season, you had a tree of your own?"
        copy="Know the tree your mangoes grow on. Follow its journey through the season, see how it’s cared for, and experience the trust of knowing where your mangoes come from."
        primaryCTA={{ label: 'Choose Your Tree', href: '#tree-carousel' }}
        secondaryCTA={{ label: 'How It Works', href: '/adopt-a-tree/how-it-works' }}
        size="large"
      />

      {/* Value Proposition */}
      <Section background="white" padding="default">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-content mx-auto text-center">
          <div className="p-6 rounded-soft bg-mango-cream/40 border border-charcoal/5 space-y-3">
            <span className="text-4xl block">🌳</span>
            <h3 className="font-display text-2xl text-charcoal">Your Specific Tree</h3>
            <p className="font-body text-xs text-charcoal/70 leading-relaxed">
              Choose from 100 actual numbered trees (KV-001 to KV-100) in our Surat grove. Your name is physically tagged to its row and trunk.
            </p>
          </div>

          <div className="p-6 rounded-soft bg-mango-cream/40 border border-charcoal/5 space-y-3">
            <span className="text-4xl block">⚖️</span>
            <h3 className="font-display text-2xl text-charcoal">{pricingConfig.min_guarantee_kg} kg Harvest Guarantee</h3>
            <p className="font-body text-xs text-charcoal/70 leading-relaxed">
              No agricultural gambling. You are guaranteed a minimum of {pricingConfig.min_guarantee_kg} kg of fresh Gir Kesar mangoes, plus any eligible surplus your tree yields!
            </p>
          </div>

          <div className="p-6 rounded-soft bg-mango-cream/40 border border-charcoal/5 space-y-3">
            <span className="text-4xl block">📹</span>
            <h3 className="font-display text-2xl text-charcoal">Weekly Orchard Updates</h3>
            <p className="font-body text-xs text-charcoal/70 leading-relaxed">
              Follow along with real orchard video dispatches via WhatsApp and email as blossoms become fruit, and fruit ripens toward harvest.
            </p>
          </div>
        </div>
      </Section>

      {/* 10-Page Horizontal Carousel with 2x5 Mobile Compact Grid & Bottom Pagination */}
      <Section id="tree-carousel" background="cream" padding="default">
        <div className="max-w-wide mx-auto">
          {/* Section Header & Search/Filters */}
          <div className="max-w-reading mx-auto text-center mb-8">
            <Badge variant="gold">100 Trees · {pricingConfig.season}</Badge>
            <h2 className="font-display text-section text-charcoal mt-2">
              Select Your Mango Tree
            </h2>
            <p className="font-body text-sm text-charcoal/70 mt-2">
              Tap any tree to view its full orchard profile, harvest guarantee, and seasonal journey.{' '}
              <span className="font-bold text-orchard-green">{availableCount} trees currently available</span>.
            </p>

            {/* Search Input & Status Filter Tabs */}
            <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-3">
              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-charcoal/40 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search Tree ID (e.g. KV-018)..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-8 py-2 text-xs font-body rounded-full bg-white border border-charcoal/15 focus:outline-none focus:border-orchard-green transition-colors"
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery('')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-charcoal/40 hover:text-charcoal"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Status Filters */}
              <div className="flex flex-wrap justify-center gap-1.5 bg-charcoal/5 p-1 rounded-full">
                <button
                  onClick={() => setFilter('all')}
                  className={`px-3 py-1.5 rounded-full text-xs font-body font-semibold transition-colors ${
                    filter === 'all'
                      ? 'bg-orchard-green text-white shadow-sm'
                      : 'text-charcoal/70 hover:text-charcoal'
                  }`}
                >
                  All ({totalCount})
                </button>
                <button
                  onClick={() => setFilter('available')}
                  className={`px-3 py-1.5 rounded-full text-xs font-body font-semibold transition-colors ${
                    filter === 'available'
                      ? 'bg-orchard-green text-white shadow-sm'
                      : 'text-charcoal/70 hover:text-charcoal'
                  }`}
                >
                  Available ({availableCount})
                </button>
                <button
                  onClick={() => setFilter('adopted')}
                  className={`px-3 py-1.5 rounded-full text-xs font-body font-semibold transition-colors ${
                    filter === 'adopted'
                      ? 'bg-orchard-green text-white shadow-sm'
                      : 'text-charcoal/70 hover:text-charcoal'
                  }`}
                >
                  Adopted ({adoptedCount})
                </button>
                {reservedCount > 0 && (
                  <button
                    onClick={() => setFilter('reserved')}
                    className={`px-3 py-1.5 rounded-full text-xs font-body font-semibold transition-colors ${
                      filter === 'reserved'
                        ? 'bg-orchard-green text-white shadow-sm'
                        : 'text-charcoal/70 hover:text-charcoal'
                    }`}
                  >
                    Reserved ({reservedCount})
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* 10-Page Horizontal Scroll-Snap Carousel (Each page = 100% width with 2x5 grid on mobile, 5x2 on desktop) */}
          {pages.length === 0 ? (
            <div className="bg-white rounded-softer p-12 text-center border border-charcoal/10">
              <p className="font-body text-sm text-charcoal/60">
                No trees found matching your search or filter.
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-4"
                onClick={() => {
                  setFilter('all');
                  setSearchQuery('');
                }}
              >
                Reset Filters
              </Button>
            </div>
          ) : (
            <motion.div
              ref={carouselRef}
              onScroll={handleScroll}
              style={{ x: scrollerPullX }}
              onPointerDown={handleScrollerPointerDown}
              onPointerMove={handleScrollerPointerMove}
              onPointerUp={handleScrollerPointerEnd}
              onPointerCancel={handleScrollerPointerEnd}
              className="flex overflow-x-auto snap-x snap-mandatory scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              {pages.map((pageTrees, pageIdx) => (
                <div
                  key={`page-${pageIdx}`}
                  className="w-full flex-shrink-0 snap-start px-0.5 sm:px-1"
                >
                  {/* 2x5 Compact Grid on Mobile (grid-cols-2), 5x2 on Desktop (lg:grid-cols-5) */}
                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-2.5 sm:gap-4">
                    {pageTrees.map((tree) => {
                      const isAvailable = tree.status === 'available';
                      const isReserved = tree.status === 'reserved';
                      const treePhotos = getTreePhotos(tree);

                      return (
                        <div
                          key={tree.id}
                          onClick={() => navigate(`/adopt-a-tree/${tree.tree_id}`)}
                          className={`cursor-pointer rounded-softer p-2.5 sm:p-3.5 bg-white border flex flex-col justify-between transition-all duration-200 hover:shadow-card-hover select-none ${
                            isAvailable
                              ? 'border-charcoal/12 hover:border-orchard-green hover:-translate-y-0.5'
                              : 'border-charcoal/10 opacity-85 bg-charcoal/[0.02]'
                          }`}
                        >
                          <div>
                            {/* 4:3 Tree Image Slider (Click photo to enlarge like retail app) */}
                            <div className="aspect-[4/3] rounded-soft bg-soft-sage/20 border border-charcoal/5 relative overflow-hidden mb-2.5">
                              <TreeImageSlider
                                photos={treePhotos}
                                alt={`Tree ${tree.tree_id}`}
                                showCountBadge={treePhotos.length > 1}
                                onImageClick={
                                  treePhotos.length > 0
                                    ? (imgIdx) => setLightboxState({ tree, index: imgIdx })
                                    : undefined
                                }
                              />

                              {/* Status Badge */}
                              <div className="absolute top-1.5 right-1.5 z-10">
                                <Badge
                                  variant={isAvailable ? 'green' : isReserved ? 'gold' : 'neutral'}
                                  size="sm"
                                >
                                  {isAvailable ? 'Available' : isReserved ? 'Reserved' : 'Adopted'}
                                </Badge>
                              </div>
                            </div>

                            {/* Compact Card Title, Short Detail & Price */}
                            <div className="space-y-1 mb-2.5">
                              <div className="flex items-center justify-between gap-1">
                                <h4 className="font-display text-lg sm:text-xl font-bold text-charcoal leading-tight">
                                  {tree.tree_id}
                                </h4>
                                <Tooltip content="Minimum guaranteed harvest; eligible surplus included">
                                  <span className="font-body text-[10px] font-semibold text-charcoal/60 bg-mango-cream px-1.5 py-0.5 rounded-full">
                                    {tree.min_guarantee_kg || pricingConfig.min_guarantee_kg}kg+
                                  </span>
                                </Tooltip>
                              </div>

                              <p
                                className="font-body text-[11px] sm:text-xs text-charcoal/65 truncate"
                                title={tree.location_description || undefined}
                              >
                                {tree.location_description || `Surat Grove · Row ${tree.tree_id.slice(-2)}`}
                              </p>

                              <div className="pt-1 flex items-baseline justify-between">
                                <span className="font-body text-sm sm:text-base font-bold text-orchard-green">
                                  {formatPrice(tree.adoption_fee || pricingConfig.price)}
                                </span>
                                <span className="font-body text-[10px] text-charcoal/45">
                                  {tree.variety}
                                </span>
                              </div>
                            </div>
                          </div>

                          {/* Single Adopt Button (navigates to full Tree Detail page before checkout) */}
                          <Button
                            type="button"
                            variant={isAvailable ? 'gold' : 'outline'}
                            size="sm"
                            fullWidth
                            className={`text-xs py-2 ${isAvailable ? 'shadow-sm font-semibold' : 'opacity-75'}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              navigate(`/adopt-a-tree/${tree.tree_id}`);
                            }}
                          >
                            {isAvailable ? 'Adopt' : 'View Tree'}
                          </Button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </motion.div>
          )}

          {/* Grounded Bottom Navigation Bar below the 10-card grid */}
          {totalPages > 0 && (
            <div className="mt-7 flex justify-center">
              <div className="w-full max-w-2xl bg-deep-forest text-white rounded-2xl shadow-card border border-white/10 px-3 py-2.5 sm:px-4 sm:py-3 space-y-2">
                {/* Active Category & Range Status */}
                <div className="flex items-center justify-between text-[11px] font-body px-1">
                  <span className="text-dawn-gold font-semibold uppercase tracking-wider">
                    {activeCategoryLabel} · Trees {activeStart}–{activeEnd} of {filteredTrees.length}
                  </span>
                  <span className="text-white/70">
                    Page {currentPage + 1} / {totalPages}
                  </span>
                </div>

                {/* Arrows + Numbered Page Pills */}
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => goToPage(currentPage - 1)}
                    disabled={currentPage === 0}
                    aria-label="Previous 10 trees"
                    className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center flex-shrink-0 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>

                  <div className="flex items-center gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden py-0.5 px-1">
                    {pages.map((_, idx) => {
                      const isActive = idx === currentPage;
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => goToPage(idx)}
                          aria-label={`Go to page ${idx + 1}`}
                          className={`min-w-[28px] h-7 px-2 rounded-full text-xs font-body font-semibold transition-all flex-shrink-0 ${
                            isActive
                              ? 'bg-[#FFBD59] text-deep-forest shadow-sm scale-105'
                              : 'bg-white/10 text-white/80 hover:bg-white/20 hover:text-white'
                          }`}
                        >
                          {idx + 1}
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={() => goToPage(currentPage + 1)}
                    disabled={currentPage >= totalPages - 1}
                    aria-label="Next 10 trees"
                    className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center flex-shrink-0 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </Section>

      {/* Inclusions Panel */}
      <Section background="white" padding="default">
        <SectionHeading
          eyebrow="What's Included"
          title="The Full Adoption Experience"
          subtitle="A complete seasonal relationship with an authentic orchard tree."
          align="center"
          className="mb-12"
        />

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 max-w-content mx-auto">
          <div className="p-6 bg-mango-cream/40 rounded-soft border border-charcoal/5 space-y-2">
            <span className="text-3xl">🌳</span>
            <h4 className="font-display text-xl text-charcoal">Dedicated Tree Number</h4>
            <p className="font-body text-xs text-charcoal/70 leading-relaxed">
              Your specific numbered tree (KV-001 to KV-100) is exclusively linked to your account for {pricingConfig.season}.
            </p>
          </div>
          <div className="p-6 bg-mango-cream/40 rounded-soft border border-charcoal/5 space-y-2">
            <span className="text-3xl">📦</span>
            <h4 className="font-display text-xl text-charcoal">{pricingConfig.min_guarantee_kg} kg Guarantee</h4>
            <p className="font-body text-xs text-charcoal/70 leading-relaxed">
              Receive at least {pricingConfig.min_guarantee_kg} kg of fresh Gir Kesar mangoes packed in cushioned boxes and delivered to your doorstep.
            </p>
          </div>
          <div className="p-6 bg-mango-cream/40 rounded-soft border border-charcoal/5 space-y-2">
            <span className="text-3xl">📱</span>
            <h4 className="font-display text-xl text-charcoal">Weekly Video Dispatch</h4>
            <p className="font-body text-xs text-charcoal/70 leading-relaxed">
              Collective WhatsApp updates showing flowering progress, fruit bagging, canopy pruning, and harvest readiness.
            </p>
          </div>
          <div className="p-6 bg-mango-cream/40 rounded-soft border border-charcoal/5 space-y-2">
            <span className="text-3xl">🌿</span>
            <h4 className="font-display text-xl text-charcoal">Orchard Visit Priority</h4>
            <p className="font-body text-xs text-charcoal/70 leading-relaxed">
              Complimentary arranged farm visits to see and touch your adopted tree in Surat with your family.
            </p>
          </div>
        </div>
      </Section>
      {/* Retail-Style Tree Photo Lightbox Viewer */}
      {lightboxState && (
        <TreeImageLightbox
          isOpen={Boolean(lightboxState)}
          photos={getTreePhotos(lightboxState.tree)}
          initialIndex={lightboxState.index}
          title={`Tree ${lightboxState.tree.tree_id}`}
          subtitle={lightboxState.tree.location_description || `${lightboxState.tree.variety} · Surat Grove`}
          onClose={() => setLightboxState(null)}
          onViewTree={() => navigate(`/adopt-a-tree/${lightboxState.tree.tree_id}`)}
        />
      )}
    </>
  );
}
