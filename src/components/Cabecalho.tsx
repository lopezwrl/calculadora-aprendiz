import { motion, useReducedMotion, useScroll, useSpring } from 'framer-motion';
import { BookOpen, History } from 'lucide-react';

interface CabecalhoProps {
  onAbrirComoCalculamos: () => void;
  onAbrirHistorico: () => void;
  quantidadeHistorico: number;
}

export function Cabecalho({
  onAbrirComoCalculamos,
  onAbrirHistorico,
  quantidadeHistorico,
}: CabecalhoProps) {
  const prefereMenosMovimento = Boolean(useReducedMotion());
  const { scrollYProgress } = useScroll();
  const escalaProgresso = useSpring(scrollYProgress, {
    stiffness: 220,
    damping: 30,
    restDelta: 0.001,
  });

  return (
    <header className="no-print sticky top-0 z-30 border-b border-olive-deep/30 bg-olive text-white shadow-sm">
      <div className="mx-auto flex max-w-layout items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-3">
          <motion.div
            whileHover={prefereMenosMovimento ? undefined : { scale: 1.05, rotate: -2 }}
            whileTap={prefereMenosMovimento ? undefined : { scale: 0.95 }}
            transition={{ type: 'spring', stiffness: 420, damping: 24 }}
            aria-hidden="true"
            className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-sand/60 bg-olive-deep font-display text-sm font-extrabold tracking-tight text-sand shadow-sm"
          >
            <span>CLT</span>
            <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full border border-olive-deep bg-bronze text-[9px] font-black text-white">
              PI
            </span>
          </motion.div>

          <div className="min-w-0">
            <h1 className="truncate font-display text-base font-extrabold tracking-tight text-white sm:text-lg">
              Calculadora CLT
            </h1>
            <p className="hidden truncate text-xs font-medium text-sand/90 sm:block">
              Folha, horas, 13º, férias e rescisão ao centavo
            </p>
          </div>
        </div>

        <nav aria-label="Navegação principal" className="flex shrink-0 items-center gap-2 sm:gap-2.5">
          <motion.button
            type="button"
            whileHover={prefereMenosMovimento ? undefined : { y: -1 }}
            whileTap={prefereMenosMovimento ? undefined : { scale: 0.96 }}
            onClick={onAbrirComoCalculamos}
            className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-lg border border-sand/35 bg-olive-deep/80 px-3 py-1.5 text-xs font-bold text-sand transition-colors hover:border-sand hover:bg-olive-deep hover:text-white sm:px-3.5 sm:text-sm"
          >
            <BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Como calculamos</span>
          </motion.button>

          <motion.button
            type="button"
            whileHover={prefereMenosMovimento ? undefined : { y: -1 }}
            whileTap={prefereMenosMovimento ? undefined : { scale: 0.96 }}
            onClick={onAbrirHistorico}
            className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-lg border border-sand bg-sand px-3 py-1.5 text-xs font-extrabold text-fg shadow-sm transition-colors hover:bg-sand-soft sm:px-3.5 sm:text-sm"
          >
            <History className="h-4 w-4 shrink-0 text-olive" aria-hidden="true" />
            <span className="hidden sm:inline">Histórico</span>
            {quantidadeHistorico > 0 && (
              <span className="tabular-nums flex h-5 min-w-[20px] items-center justify-center rounded-full bg-olive px-1.5 text-[11px] font-extrabold leading-none text-white">
                {quantidadeHistorico}
              </span>
            )}
          </motion.button>
        </nav>
      </div>

      {/* Barra animada de progresso da rolagem */}
      {!prefereMenosMovimento && (
        <motion.div
          aria-hidden="true"
          style={{ scaleX: escalaProgresso, transformOrigin: '0% 50%' }}
          className="h-[3px] w-full bg-gradient-to-r from-sand via-bronze to-sand"
        />
      )}
    </header>
  );
}
