import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, ChevronLeft, ChevronRight, ZoomIn, ZoomOut, ArrowRight } from 'lucide-react';
import { Button } from '../ui';

interface TreeImageLightboxProps {
  isOpen: boolean;
  photos: string[];
  initialIndex?: number;
  title: string;
  subtitle?: string;
  onClose: () => void;
  onViewTree?: () => void;
}

export function TreeImageLightbox({
  isOpen,
  photos,
  initialIndex = 0,
  title,
  subtitle,
  onClose,
  onViewTree,
}: TreeImageLightboxProps) {
  const [index, setIndex] = useState(initialIndex);
  const [isZoomed, setIsZoomed] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setIndex(Math.max(0, Math.min(photos.length - 1, initialIndex)));
      setIsZoomed(false);
    }
  }, [isOpen, initialIndex, photos.length]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft' && photos.length > 1) {
        setIsZoomed(false);
        setIndex((i) => (i - 1 + photos.length) % photos.length);
      }
      if (e.key === 'ArrowRight' && photos.length > 1) {
        setIsZoomed(false);
        setIndex((i) => (i + 1) % photos.length);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, photos.length, onClose]);

  if (!isOpen || photos.length === 0) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
        className="fixed inset-0 z-50 bg-black/92 backdrop-blur-md flex flex-col justify-between p-3 sm:p-6 select-none"
        onClick={onClose}
      >
        {/* Top Bar */}
        <div
          className="flex items-center justify-between text-white gap-3 z-20"
          onClick={(e) => e.stopPropagation()}
        >
          <div>
            <h3 className="font-display text-xl sm:text-2xl font-semibold text-white leading-none">
              {title}
            </h3>
            <p className="font-body text-xs text-white/65 mt-1">
              {subtitle ? `${subtitle} · ` : ''}Photo {index + 1} of {photos.length}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsZoomed((z) => !z)}
              className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-colors"
              aria-label={isZoomed ? 'Zoom out' : 'Zoom in'}
              title={isZoomed ? 'Zoom out' : 'Zoom in'}
            >
              {isZoomed ? <ZoomOut className="w-4 h-4" /> : <ZoomIn className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-colors"
              aria-label="Close photo viewer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Center Retail Image Stage */}
        <div
          className="relative flex-1 flex items-center justify-center overflow-hidden my-3"
          onClick={(e) => e.stopPropagation()}
        >
          {photos.length > 1 && (
            <button
              type="button"
              onClick={() => {
                setIsZoomed(false);
                setIndex((i) => (i - 1 + photos.length) % photos.length);
              }}
              aria-label="Previous image"
              className="absolute left-1 sm:left-4 z-20 w-10 h-10 rounded-full bg-white/15 hover:bg-white/30 text-white flex items-center justify-center transition-colors"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
          )}

          <motion.div
            key={index}
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: isZoomed ? 1.65 : 1 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            onClick={() => setIsZoomed((z) => !z)}
            className={`max-w-4xl max-h-[72vh] flex items-center justify-center ${
              isZoomed ? 'cursor-zoom-out' : 'cursor-zoom-in'
            }`}
          >
            <img
              src={photos[index]}
              alt={`${title} photo ${index + 1}`}
              className="max-w-full max-h-[72vh] rounded-soft object-contain shadow-2xl"
              draggable={false}
            />
          </motion.div>

          {photos.length > 1 && (
            <button
              type="button"
              onClick={() => {
                setIsZoomed(false);
                setIndex((i) => (i + 1) % photos.length);
              }}
              aria-label="Next image"
              className="absolute right-1 sm:right-4 z-20 w-10 h-10 rounded-full bg-white/15 hover:bg-white/30 text-white flex items-center justify-center transition-colors"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Bottom Retail Thumbnails + Optional Action */}
        <div
          className="flex flex-col items-center gap-3 z-20"
          onClick={(e) => e.stopPropagation()}
        >
          {photos.length > 1 && (
            <div className="flex items-center gap-2 overflow-x-auto max-w-full py-1 px-2">
              {photos.map((src, idx) => (
                <button
                  key={`${idx}-${src.slice(0, 20)}`}
                  type="button"
                  onClick={() => {
                    setIsZoomed(false);
                    setIndex(idx);
                  }}
                  className={`w-14 h-11 rounded-soft overflow-hidden border-2 flex-shrink-0 transition-all ${
                    index === idx
                      ? 'border-[#FFBD59] scale-105 opacity-100'
                      : 'border-white/25 opacity-60 hover:opacity-90'
                  }`}
                >
                  <img src={src} alt={`Thumbnail ${idx + 1}`} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}

          {onViewTree && (
            <Button
              type="button"
              variant="gold"
              size="sm"
              onClick={() => {
                onClose();
                onViewTree();
              }}
              className="shadow-lg"
            >
              Open Full Tree Page & Adopt <ArrowRight className="w-4 h-4 ml-1" />
            </Button>
          )}
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
