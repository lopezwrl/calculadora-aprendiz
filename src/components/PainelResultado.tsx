import { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { CheckCircle2, ChevronDown, ShieldAlert } from 'lucide-react';
import { formatarCentavos, LinhaResultado, ResultadoCalculo } from '../calc';

interface PainelResultadoProps {
  resultado: ResultadoCalculo;
  descricaoModo: string;
  nomeTrabalhador?: string;
}

function LinhaExpansivelTabela({ linha }: { linha: LinhaResultado }) {
  const [aberta, setAberta] = useState(false);
  const reduceMotion = Boolean(useReducedMotion());

  const ehDesconto = linha.natureza === 'desconto';
  const ehEncargo = linha.natureza === 'encargo';
  const ehBeneficio = linha.natureza === 'beneficio';
  const categoriaTexto = ehDesconto
    ? 'Desconto'
    : ehEncargo
      ? 'Encargo empresa'
      : ehBeneficio
        ? 'Benefício'
        : linha.natureza === 'parcela'
          ? 'Parcela'
          : 'Provento';

  return (
    <div className="border-b border-border/70 transition-colors last:border-b-0 hover:bg-surface-subtle/50">
      <button
        type="button"
        onClick={() => setAberta((v) => !v)}
        aria-expanded={aberta}
        className="grid w-full cursor-pointer grid-cols-1 gap-2 px-4 py-3.5 text-left sm:grid-cols-[1.6fr_1fr_1.3fr_1fr_auto] sm:items-center sm:gap-3"
      >
        <div className="min-w-0">
          <span className="block break-words text-sm font-bold text-fg">{linha.rotulo}</span>
          <span className="mt-0.5 inline-flex flex-wrap items-center gap-1 text-xs font-semibold text-fg-muted">
            <span
              className={`inline-block rounded px-1.5 py-0.5 text-[11px] font-bold ${
                ehDesconto
                  ? 'bg-status-error-bg text-status-error'
                  : ehEncargo
                    ? 'bg-sand-soft text-olive'
                    : ehBeneficio
                      ? 'bg-sand text-fg'
                      : 'bg-status-success-bg text-status-success'
              }`}
            >
              {categoriaTexto}
            </span>
            {linha.aliquotaTexto ? ` · ${linha.aliquotaTexto}` : ''}
            {linha.estimativa ? ' · Estimativa' : ''}
          </span>
        </div>

        <div className="text-xs sm:text-sm">
          <span className="text-fg-muted sm:hidden">Base: </span>
          <span className="tabular-nums font-medium text-fg-muted">
            {formatarCentavos(linha.baseCentavos)}
          </span>
        </div>

        <div className="min-w-0 font-mono text-xs text-fg-muted">
          <span className="font-sans sm:hidden">Fórmula: </span>
          <span className="block truncate" title={linha.formula}>
            {linha.formula}
          </span>
        </div>

        <div
          className={`tabular-nums text-sm font-extrabold sm:text-right ${
            ehDesconto ? 'text-status-error' : 'text-fg'
          }`}
        >
          {ehDesconto ? '- ' : ''}
          {formatarCentavos(linha.valorCentavos)}
        </div>

        <div className="hidden sm:flex sm:justify-end">
          <ChevronDown
            className={`h-4 w-4 text-fg-muted transition-transform duration-200 ${
              aberta ? 'rotate-180 text-olive' : ''
            }`}
            aria-hidden="true"
          />
        </div>
      </button>

      <AnimatePresence initial={false}>
        {aberta && (
          <motion.div
            initial={reduceMotion ? false : { opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.18 }}
            className="overflow-hidden border-t border-border/60 bg-surface-subtle px-5 py-3"
          >
            <span className="mb-1.5 block text-xs font-extrabold text-fg-muted">
              Memória de cálculo detalhada
            </span>
            <ul className="space-y-1 text-xs text-fg">
              {linha.passos.map((passo, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-bronze" />
                  <span>{passo}</span>
                </li>
              ))}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function PainelResultado({
  resultado,
  descricaoModo,
  nomeTrabalhador,
}: PainelResultadoProps) {
  const todasLinhas = [
    ...resultado.linhasProventos,
    ...resultado.linhasDescontos,
    ...(resultado.linhasBeneficios ?? []),
    ...(resultado.parcelasDecimoTerceiro ?? []),
    ...resultado.linhasEncargos,
  ];

  return (
    <div className="mt-4 overflow-hidden rounded-2xl border border-border bg-surface shadow-sm">
      <div className="border-b border-border bg-surface-subtle px-5 py-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-extrabold text-fg">
              Demonstrativo completo de rubricas
            </h3>
            <p className="text-xs font-medium text-fg-muted">
              {descricaoModo} {nomeTrabalhador ? `· Trabalhador: ${nomeTrabalhador}` : ''}
            </p>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-status-success-bg px-3 py-1 text-xs font-bold text-status-success">
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            Apuração exata em centavos
          </span>
        </div>
      </div>

      <div className="hidden gap-3 border-b border-border bg-surface px-4 py-2.5 text-xs font-extrabold text-fg-muted sm:grid sm:grid-cols-[1.6fr_1fr_1.3fr_1fr_auto]">
        <div>Rubrica / Natureza</div>
        <div>Base de cálculo</div>
        <div>Fórmula legal</div>
        <div className="text-right">Valor apurado</div>
        <div className="w-4" />
      </div>

      <div className="divide-y divide-border/60">
        {todasLinhas.map((linha) => (
          <LinhaExpansivelTabela key={linha.id} linha={linha} />
        ))}
      </div>

      {resultado.avisos.length > 0 && (
        <div className="border-t border-border bg-surface-warm/70 p-4">
          <div className="flex items-start gap-2.5">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-status-warning" aria-hidden="true" />
            <div className="space-y-1">
              <span className="block text-xs font-extrabold text-status-warning">
                Notas técnicas da CLT
              </span>
              <ul className="space-y-1 text-xs text-fg">
                {resultado.avisos.map((aviso, idx) => (
                  <li key={idx}>• {aviso.mensagem}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
