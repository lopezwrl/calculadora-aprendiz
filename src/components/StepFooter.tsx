import { ArrowLeft, ArrowRight } from 'lucide-react';
import { motion, useReducedMotion } from 'framer-motion';

interface StepFooterProps {
  page: number;
  invalid: boolean;
  onBack: () => void;
  onNext: () => void;
  onShake: () => void;
}

export function StepFooter({
  page,
  invalid,
  onBack,
  onNext,
  onShake,
}: StepFooterProps) {
  const reduceMotion = useReducedMotion();
  const handleNext = () => {
    if (invalid) onShake();
    else onNext();
  };

  return (
    <footer className="mt-auto flex min-h-[72px] items-center justify-between gap-3 border-t border-border bg-surface/95 px-5 py-3 backdrop-blur-xl">
      {page > 0 ? (
        <button type="button" onClick={onBack} className="btn-superficie-tactile min-h-11 text-sm">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Voltar
        </button>
      ) : (
        <span />
      )}
      <motion.button
        type="button"
        onClick={handleNext}
        whileTap={reduceMotion ? undefined : { scale: 0.98 }}
        className={`btn-laranja-tactile min-h-11 text-sm ${invalid ? 'opacity-70' : ''}`}
      >
        {page === 2 ? 'Concluir cálculo' : 'Próximo'}
        <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </motion.button>
    </footer>
  );
}
