import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useCartStore } from '../../stores/cartStore';
import { CheckCircle2, ShoppingBag, ArrowRight, X } from 'lucide-react';

export function CartToast() {
  const { lastAddedEvent, dismissAddedEvent, totalItems } = useCartStore();

  useEffect(() => {
    if (!lastAddedEvent) return;
    const timer = setTimeout(() => {
      dismissAddedEvent();
    }, 3600);
    return () => clearTimeout(timer);
  }, [lastAddedEvent?.timestamp, dismissAddedEvent]);

  const count = totalItems();

  return (
    <div className="fixed bottom-4 right-4 left-4 sm:left-auto sm:w-96 z-50 pointer-events-none">
      <AnimatePresence>
        {lastAddedEvent && (
          <motion.div
            key={lastAddedEvent.timestamp}
            initial={{ opacity: 0, scale: 0.97, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 12 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="pointer-events-auto bg-deep-forest text-white rounded-softer shadow-elevated border border-dawn-gold/40 p-4 flex items-center gap-3.5"
            role="status"
            aria-live="polite"
          >
            <motion.div
              initial={{ scale: 0.7, rotate: -12 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: 'spring', stiffness: 420, damping: 18 }}
              className="w-10 h-10 rounded-full bg-dawn-gold/20 text-dawn-gold flex items-center justify-center flex-shrink-0"
            >
              <CheckCircle2 className="w-5 h-5" />
            </motion.div>

            <div className="flex-1 min-w-0">
              <p className="font-body text-xs font-bold uppercase tracking-wider text-dawn-gold">
                Added to Basket
              </p>
              <p className="font-body text-sm text-white font-medium truncate">
                {lastAddedEvent.quantity}× {lastAddedEvent.productName}
              </p>
              <div className="mt-1 flex items-center gap-3">
                <Link
                  to="/cart"
                  onClick={() => dismissAddedEvent()}
                  className="inline-flex items-center gap-1 text-xs font-body font-semibold text-white underline decoration-dawn-gold underline-offset-2 hover:text-dawn-gold transition-colors"
                >
                  <ShoppingBag className="w-3 h-3" />
                  View Basket ({count}) <ArrowRight className="w-3 h-3" />
                </Link>
              </div>
            </div>

            <button
              type="button"
              onClick={() => dismissAddedEvent()}
              aria-label="Dismiss notification"
              className="text-white/50 hover:text-white p-1 rounded-full hover:bg-white/10 transition-colors flex-shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
