import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { HelpCircle, X } from 'lucide-react';

interface AjudaCampoProps {
  titulo: string;
  texto: string;
}

/**
 * Botao discreto com balao flutuante em linguagem simples para explicar termos
 * trabalhistas sem deslocar o alinhamento dos campos do formulario.
 */
export function AjudaCampo({ titulo, texto }: AjudaCampoProps) {
  const [aberta, setAberta] = useState(false);
  const reduceMotion = Boolean(useReducedMotion());
  const containerRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    if (!aberta) return;
    const aoClicarFora = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setAberta(false);
      }
    };
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAberta(false);
    };
    document.addEventListener('mousedown', aoClicarFora);
    window.addEventListener('keydown', aoTeclar);
    return () => {
      document.removeEventListener('mousedown', aoClicarFora);
      window.removeEventListener('keydown', aoTeclar);
    };
  }, [aberta]);

  return (
    <span ref={containerRef} className="relative inline-block shrink-0">
      <motion.button
        type="button"
        whileTap={reduceMotion ? undefined : { scale: 0.94 }}
        onClick={() => setAberta((v) => !v)}
        aria-expanded={aberta}
        aria-label={`Explicar: ${titulo}`}
        className={`inline-flex cursor-pointer items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-bold transition-colors ${
          aberta
            ? 'border-olive bg-olive text-white'
            : 'border-bronze/40 bg-sand-soft text-olive hover:bg-sand'
        }`}
      >
        <HelpCircle
          className={`h-3 w-3 shrink-0 ${aberta ? 'text-sand' : 'text-bronze'}`}
          aria-hidden="true"
        />
        <span>Entender</span>
      </motion.button>

      <AnimatePresence>
        {aberta && (
          <motion.div
            role="note"
            initial={reduceMotion ? false : { opacity: 0, y: -4, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.96 }}
            transition={{ duration: 0.16 }}
            className="absolute right-0 top-full z-30 mt-2 w-64 rounded-xl border border-bronze bg-surface p-3 text-xs font-medium leading-relaxed text-fg shadow-xl sm:w-72"
          >
            <div className="flex items-start justify-between gap-2">
              <strong className="font-display text-xs font-extrabold text-olive">{titulo}</strong>
              <button
                type="button"
                onClick={() => setAberta(false)}
                aria-label="Fechar explicação"
                className="cursor-pointer rounded p-0.5 text-fg-muted hover:bg-sand-soft hover:text-fg"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
            <p className="mt-1 text-fg-muted">{texto}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </span>
  );
}
