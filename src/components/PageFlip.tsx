import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ReactNode } from 'react';

interface PageFlipProps {
  page: number;
  direction: number;
  label: string;
  children: ReactNode;
}

export function PageFlip({ page, direction, label, children }: PageFlipProps) {
  const reduceMotion = useReducedMotion();

  return (
    <AnimatePresence mode="wait" custom={direction}>
      <motion.div
        key={page}
        role="group"
        aria-label={label}
        aria-live="polite"
        custom={direction}
        initial={
          reduceMotion
            ? { opacity: 0 }
            : { opacity: 0.2, rotateY: direction >= 0 ? -70 : 70, transformOrigin: 'left center' }
        }
        animate={{ opacity: 1, rotateY: 0 }}
        exit={
          reduceMotion
            ? { opacity: 0 }
            : { opacity: 0.15, rotateY: direction >= 0 ? 68 : -68, transformOrigin: 'left center' }
        }
        transition={{ duration: reduceMotion ? 0.12 : 0.72, ease: [0.4, 0, 0.2, 1] }}
        className="notebook-page flex min-h-0 flex-1 flex-col"
        style={{ perspective: 1400, backfaceVisibility: 'hidden', willChange: 'transform, opacity' }}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}
