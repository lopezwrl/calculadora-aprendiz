import { motion, useReducedMotion } from 'framer-motion';
import { Briefcase, CalendarDays, FileCheck2, Umbrella, X } from 'lucide-react';
import { formatarCentavos, ModoCalculo } from '../calc';
import { ResumoTodosModos } from '../hooks/useCalculation';

interface ResumoTodosModosCardProps {
  resumos: ResumoTodosModos;
  modoAtivo: ModoCalculo;
  nomeTrabalhador?: string;
  onSelecionarModo: (modo: ModoCalculo) => void;
  onFechar: () => void;
}

export function ResumoTodosModosCard({
  resumos,
  modoAtivo,
  nomeTrabalhador,
  onSelecionarModo,
  onFechar,
}: ResumoTodosModosCardProps) {
  const reduceMotion = Boolean(useReducedMotion());

  const cartoes: Array<{
    modo: ModoCalculo;
    titulo: string;
    subtitulo: string;
    liquido: number;
    descontos: number;
    valido: boolean;
    icone: typeof Briefcase;
  }> = [
    {
      modo: 'folha',
      titulo: 'Folha e descontos',
      subtitulo: 'Salário líquido mensal',
      liquido: resumos.folha.valorLiquidoCentavos,
      descontos: resumos.folha.totalDescontosCentavos,
      valido: resumos.folha.valido,
      icone: Briefcase,
    },
    {
      modo: 'decimo_terceiro',
      titulo: 'Décimo terceiro',
      subtitulo: 'Proporcional aos avos no ano',
      liquido: resumos.decimoTerceiro.valorLiquidoCentavos,
      descontos: resumos.decimoTerceiro.totalDescontosCentavos,
      valido: resumos.decimoTerceiro.valido,
      icone: CalendarDays,
    },
    {
      modo: 'ferias',
      titulo: 'Férias + 1/3',
      subtitulo: '30 dias com 1/3 constitucional',
      liquido: resumos.ferias.valorLiquidoCentavos,
      descontos: resumos.ferias.totalDescontosCentavos,
      valido: resumos.ferias.valido,
      icone: Umbrella,
    },
    {
      modo: 'rescisao',
      titulo: 'Rescisão estimada',
      subtitulo: 'Verbas + multa FGTS',
      liquido: resumos.rescisao.valorLiquidoCentavos,
      descontos: resumos.rescisao.totalDescontosCentavos,
      valido: resumos.rescisao.valido,
      icone: FileCheck2,
    },
  ];

  return (
    <motion.section
      initial={reduceMotion ? false : { opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      aria-label="Resumo geral da folha importada"
      className="cartao-identidade no-print overflow-hidden border-bronze/60 bg-sand-tint"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-olive px-4 py-3 text-white sm:px-5">
        <div className="min-w-0">
          <h2 className="font-display text-sm font-extrabold sm:text-base">
            Visão completa da folha{nomeTrabalhador ? ` · ${nomeTrabalhador}` : ''}
          </h2>
          <p className="text-xs text-sand">
            Clique em qualquer cartão para abrir e ajustar os detalhes da simulação.
          </p>
        </div>
        <button
          type="button"
          onClick={onFechar}
          aria-label="Fechar resumo geral"
          className="cursor-pointer rounded-lg border border-sand/40 p-1.5 text-sand hover:border-sand hover:text-white"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
        {cartoes.map((c) => {
          const Icone = c.icone;
          const ativo = modoAtivo === c.modo;
          return (
            <button
              key={c.modo}
              type="button"
              onClick={() => onSelecionarModo(c.modo)}
              className={`flex cursor-pointer flex-col justify-between rounded-xl border p-3.5 text-left transition-all ${
                ativo
                  ? 'border-olive bg-olive text-white shadow-sm'
                  : 'border-border bg-surface text-fg hover:border-bronze hover:bg-surface-warm/60'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-sm font-extrabold">{c.titulo}</span>
                <Icone
                  className={`h-4 w-4 shrink-0 ${ativo ? 'text-sand' : 'text-bronze'}`}
                  aria-hidden="true"
                />
              </div>

              <div className="mt-2.5">
                <span
                  className={`tabular-nums block font-display text-lg font-extrabold ${
                    ativo ? 'text-white' : 'text-olive'
                  }`}
                >
                  {c.valido ? formatarCentavos(c.liquido) : `R$ ${String.fromCharCode(8212)}`}
                </span>
                <span
                  className={`mt-0.5 block text-xs ${
                    ativo ? 'text-sand/90' : 'text-fg-muted'
                  }`}
                >
                  {c.valido ? `Descontos: ${formatarCentavos(c.descontos)}` : c.subtitulo}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </motion.section>
  );
}
