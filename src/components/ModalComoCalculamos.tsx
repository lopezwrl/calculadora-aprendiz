import { useEffect } from 'react';
import { X } from 'lucide-react';
import { obterParametros } from '../config/parametros';
import { formatarCentavos, formatarPercentual } from '../calc';

interface ModalComoCalculamosProps {
  aberto: boolean;
  ano?: number;
  onFechar: () => void;
}

export function ModalComoCalculamos({ aberto, ano, onFechar }: ModalComoCalculamosProps) {
  const parametros = obterParametros(ano);

  useEffect(() => {
    if (!aberto) return;
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onFechar();
    };
    window.addEventListener('keydown', aoTeclar);
    return () => window.removeEventListener('keydown', aoTeclar);
  }, [aberto, onFechar]);

  if (!aberto) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-olive-deep/75 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="titulo-como-calculamos"
    >
      <div className="max-h-[88dvh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-bronze bg-surface shadow-2xl">
        <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-olive-deep bg-olive px-6 py-4 text-white">
          <div>
            <h2 id="titulo-como-calculamos" className="font-display text-lg font-extrabold text-white">
              Critérios e fórmulas da CLT e Aprendizagem
            </h2>
            <p className="mt-0.5 text-xs text-sand">
              Apuração em centavos inteiros conforme legislação trabalhista e tributária de{' '}
              {parametros.ano}
              {parametros.tabelaProvisoria ? ' (base provisória de 2026)' : ''}.
            </p>
          </div>
          <button
            type="button"
            onClick={onFechar}
            aria-label="Fechar critérios de cálculo"
            className="cursor-pointer rounded-lg border border-sand/40 p-1.5 text-sand hover:border-sand hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="divide-y divide-border px-6 text-sm leading-relaxed text-fg-muted">
          <section className="py-4">
            <h3 className="font-display text-sm font-extrabold text-fg">
              Horas CLT, Aprendizagem e Horas Extras
            </h3>
            <p className="mt-1.5">
              O divisor mensal acompanha a jornada semanal (44h = 220h/mês, 30h = 150h/mês, 20h =
              100h/mês). Para contratos de aprendizagem (Lei nº 10.097/2000 e art. 428 § 2º da CLT),
              garante-se ao menos o salário mínimo-hora ({formatarCentavos(parametros.salarioMinimoCentavos)} ÷
              220h) multiplicado pelas horas mensais, com FGTS patronal de 2% e vedação a horas extras
              (art. 432 CLT). Horas extras de CLT somam +50% (dias úteis) ou +100% (domingos/feriados)
              mais reflexo no DSR (Súmula 172 do TST).
            </p>
          </section>

          <section className="py-4">
            <h3 className="font-display text-sm font-extrabold text-fg">
              Férias, Abono Pecuniário e 13º Salário
            </h3>
            <p className="mt-1.5">
              Nas férias gozadas, soma-se 1/3 constitucional com incidência separada de INSS e IRRF.
              Ao vender 1/3 das férias (abono pecuniário de até 10 dias, art. 143 CLT) ou adiantar a
              1ª parcela do 13º, esses valores não sofrem desconto de INSS nem IRRF no recebimento. No
              13º anual, cada mês com 15 dias ou mais vale 1/12 avo.
            </p>
          </section>

          <section className="py-4">
            <h3 className="font-display text-sm font-extrabold text-fg">
              INSS progressivo ({parametros.ano}) e IRRF (Lei nº 15.270/2025)
            </h3>
            <p className="mt-1.5">
              O INSS aplica alíquotas progressivas por faixa até o teto de{' '}
              <span className="tabular-nums font-bold text-fg">
                {formatarCentavos(parametros.tetoInssCentavos)}
              </span>
              . O IRRF utiliza a maior dedução entre as legais (INSS +{' '}
              <span className="tabular-nums font-semibold">
                {formatarCentavos(parametros.deducaoDependenteCentavos)}
              </span>{' '}
              por dependente) e o desconto simplificado ({' '}
              <span className="tabular-nums font-semibold">
                {formatarCentavos(parametros.descontoSimplificadoIrrfCentavos)}
              </span>
              ), aplicando o redutor mensal de isenção até R$ 5.000,00.
            </p>
            <div className="mt-3 grid grid-cols-2 divide-x divide-border rounded-xl border border-border bg-surface-subtle text-xs sm:grid-cols-4">
              {parametros.faixasInss.map((f, idx) => (
                <div key={f.ateCentavos} className="p-2.5">
                  <span className="block font-extrabold text-fg">
                    {formatarPercentual(f.aliquota)} (Faixa {idx + 1})
                  </span>
                  <span className="tabular-nums text-fg-muted">
                    Até {formatarCentavos(f.ateCentavos)}
                  </span>
                </div>
              ))}
            </div>
          </section>

          <section className="py-4">
            <h3 className="font-display text-sm font-extrabold text-fg">
              Vale-Transporte (Passes/mês) e Ticket / Alimentação (PAT)
            </h3>
            <p className="mt-1.5">
              <strong>Vale-transporte:</strong> calcula a quantidade total de passes no mês (passes
              por dia × dias úteis × tarifa) e limita o desconto do trabalhador a 6% do salário
              proporcional (ou ao valor total fornecido, se menor).
            </p>
            <p className="mt-2">
              <strong>Ticket (VR/VA):</strong> benefício ligado ao Programa de Alimentação do
              Trabalhador (PAT, Lei nº 6.321/1976). Não integra o salário (art. 457 § 2º CLT), logo
              não incide INSS nem FGTS, e o desconto máximo permitido em folha é de{' '}
              <strong>20% do valor total do benefício</strong> concedido no mês.
            </p>
          </section>
        </div>

        <div className="flex justify-end border-t border-border bg-surface-subtle px-6 py-3.5">
          <button type="button" onClick={onFechar} className="btn-principal !min-h-[38px] text-xs">
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
}
