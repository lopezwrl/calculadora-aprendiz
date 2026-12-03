import { motion, useReducedMotion } from 'framer-motion';

export function SkeletonHolerite() {
  const reduceMotion = useReducedMotion();

  return (
    <motion.div
      initial={reduceMotion ? false : { opacity: 0.4 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
      aria-label="Atualizando demonstrativo"
      className="cartao-identidade overflow-hidden"
    >
      <div className="faixa-paleta" aria-hidden="true" />
      <div className="space-y-4 p-5">
        <div className="flex items-center justify-between gap-3">
          <div className="space-y-2">
            <div className="skeleton-shimmer h-4 w-36 rounded-md" />
            <div className="skeleton-shimmer h-3 w-52 rounded-md" />
          </div>
          <div className="skeleton-shimmer h-6 w-20 rounded-full" />
        </div>

        <div className="rounded-xl border border-border bg-surface-subtle/60 p-4">
          <div className="skeleton-shimmer h-3 w-28 rounded" />
          <div className="skeleton-shimmer mt-2 h-8 w-44 rounded-lg" />
          <div className="skeleton-shimmer mt-3 h-2 w-full rounded-full" />
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div className="skeleton-shimmer h-16 rounded-xl" />
          <div className="skeleton-shimmer h-16 rounded-xl" />
        </div>

        <div className="space-y-2.5 pt-1">
          {[1, 2, 3].map((row) => (
            <div key={row} className="flex items-center justify-between gap-4">
              <div className="skeleton-shimmer h-4 w-40 rounded" />
              <div className="skeleton-shimmer h-4 w-20 rounded" />
            </div>
          ))}
        </div>
      </div>
    </motion.div>
  );
}
