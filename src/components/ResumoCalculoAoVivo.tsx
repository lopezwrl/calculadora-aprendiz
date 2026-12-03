import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Building2,
  Bus,
  CalendarClock,
  ChevronDown,
  ChevronUp,
  Download,
  X,
} from 'lucide-react';
import {
  AvisoCalculo,
  formatarCentavos,
  LinhaResultado,
  ModoCalculo,
  ResultadoCalculo,
} from '../calc';
import { DATA_ULTIMA_CONFERENCIA } from '../config/parametros';
import { ValorAnimado } from './ValorAnimado';

export type CampoDependenciaHolerite =
  | 'salario'
  | 'inss'
  | 'datas'
  | 'vt'
  | 'ticket'
  | 'horas'
  | 'dependentes'
  | 'descontos'
  | 'regime'
  | 'verbas';

export interface LinhaHoleriteProcessada {
  id: string;
  rotuloLimpo: string;
  memoria: string;
  valorCentavos: number;
  natureza: LinhaResultado['natureza'];
  dependsOn: CampoDependenciaHolerite[];
}

export function separarDetalheRotuloEMemoria(
  linha: LinhaResultado
): { rotuloLimpo: string; memoria: string } {
  let rotulo = linha.rotulo.trim();
  const detalhesExtraidos: string[] = [];

  rotulo = rotulo
    .replace(/\(([^)]+)\)/g, (_match, conteudo: string) => {
      const limpo = conteudo.trim();
      if (limpo) {
        detalhesExtraidos.push(limpo);
      }
      return '';
    })
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+\+/g, ' +')
    .trim();

  const formulaBase = linha.formula.trim();
  const prefixoDetalhe = detalhesExtraidos
    .filter((d) => !formulaBase.toLowerCase().includes(d.toLowerCase()))
    .join(' · ');

  const memoria = prefixoDetalhe ? `${prefixoDetalhe} · ${formulaBase}` : formulaBase;
  return { rotuloLimpo: rotulo, memoria };
}

function inferirDependenciasLinha(
  id: string,
  natureza: LinhaResultado['natureza']
): CampoDependenciaHolerite[] {
  if (id.includes('ticket')) return ['ticket'];
  if (id.includes('vt')) return ['salario', 'datas', 'vt'];
  if (id.includes('horas-extras') || id.includes('dsr')) return ['salario', 'horas'];
  if (id.includes('irrf')) return ['salario', 'inss', 'datas', 'dependentes'];
  if (id.includes('inss')) return ['salario', 'inss', 'datas'];
  if (id.includes('outro-desconto')) return ['descontos'];
  if (id.includes('fgts') || natureza === 'encargo') {
    return ['salario', 'datas', 'regime', 'verbas'];
  }
  if (id.includes('aviso') || id.includes('ferias') || id.includes('abono') || id.includes('479')) {
    return ['salario', 'datas', 'verbas'];
  }
  return ['salario', 'datas'];
}

export function resumirAvisoHolerite(aviso: AvisoCalculo): string {
  if (aviso.codigo === 'SALARIO_ABAIXO_DO_PISO') {
    return 'Salário abaixo do piso de referência; confirme a proporcionalidade por jornada.';
  }
  if (aviso.codigo === 'BASE_INSS_PERSONALIZADA') {
    return 'INSS apurado sobre base informada distinta do salário bruto.';
  }
  return aviso.mensagem;
}

export function useHoleriteLinhas(
  resultado: ResultadoCalculo,
  modo: ModoCalculo
): {
  proventos: LinhaHoleriteProcessada[];
  descontos: LinhaHoleriteProcessada[];
  beneficios: LinhaHoleriteProcessada[];
  parcelas13: LinhaHoleriteProcessada[];
  encargos: LinhaHoleriteProcessada[];
} {
  return useMemo(() => {
    const mapear = (linhas: LinhaResultado[] = []): LinhaHoleriteProcessada[] =>
      linhas.map((l) => {
        const { rotuloLimpo, memoria } = separarDetalheRotuloEMemoria(l);
        return {
          id: `${modo}-${l.id}`,
          rotuloLimpo,
          memoria,
          valorCentavos: l.valorCentavos,
          natureza: l.natureza,
          dependsOn: inferirDependenciasLinha(l.id, l.natureza),
        };
      });

    return {
      proventos: mapear(resultado.linhasProventos),
      descontos: mapear(resultado.linhasDescontos),
      beneficios: mapear(resultado.linhasBeneficios ?? []),
      parcelas13: mapear(resultado.parcelasDecimoTerceiro ?? []),
      encargos: mapear(resultado.linhasEncargos),
    };
  }, [resultado, modo]);
}

export function useDigitacao(
  texto: string,
  opcoes: {
    velocidade?: number;
    ativo: boolean;
    atrasoMs?: number;
    cicloId: number;
  }
): { textoExibido: string; escrevendo: boolean; concluido: boolean } {
  const { velocidade = 12, ativo, atrasoMs = 0, cicloId } = opcoes;
  const [indice, setIndice] = useState<number>(texto.length);
  const [escrevendo, setEscrevendo] = useState<boolean>(false);

  useEffect(() => {
    if (!ativo || cicloId === 0 || texto.length === 0) {
      setIndice(texto.length);
      setEscrevendo(false);
      return;
    }

    let cancelado = false;
    let intervaloId: ReturnType<typeof setInterval> | null = null;
    const duracaoAlvo = Math.min(360, texto.length * velocidade);
    const passoCaracteres = Math.max(
      1,
      Math.ceil(texto.length / Math.max(1, Math.floor(duracaoAlvo / 14)))
    );

    setIndice(0);
    setEscrevendo(true);

    const timeoutInicio = setTimeout(() => {
      if (cancelado) return;
      intervaloId = setInterval(() => {
        setIndice((atual) => {
          const proximo = atual + passoCaracteres;
          if (proximo >= texto.length) {
            if (intervaloId) clearInterval(intervaloId);
            setEscrevendo(false);
            return texto.length;
          }
          return proximo;
        });
      }, 14);
    }, atrasoMs);

    return () => {
      cancelado = true;
      clearTimeout(timeoutInicio);
      if (intervaloId) clearInterval(intervaloId);
      setIndice(texto.length);
      setEscrevendo(false);
    };
  }, [texto, velocidade, ativo, atrasoMs, cicloId]);

  const textoExibido = ativo && escrevendo ? texto.slice(0, indice) : texto;
  return {
    textoExibido,
    escrevendo: ativo && escrevendo,
    concluido: !ativo || !escrevendo,
  };
}

interface LinhaQuadradoHoleriteProps {
  linha: LinhaHoleriteProcessada;
  indiceOrdem: number;
  sinal?: '+' | '-' | '';
  corValor?: string;
  animarDigitacao: boolean;
  cicloDigitacao: number;
  atrasoDigitacaoMs: number;
  reduzirMovimento: boolean;
}

function LinhaQuadradoHolerite({
  linha,
  indiceOrdem,
  sinal = '',
  corValor = 'text-fg',
  animarDigitacao,
  cicloDigitacao,
  atrasoDigitacaoMs,
  reduzirMovimento,
}: LinhaQuadradoHoleriteProps) {
  const { textoExibido, escrevendo, concluido } = useDigitacao(linha.memoria, {
    velocidade: 12,
    ativo: animarDigitacao && !reduzirMovimento,
    atrasoMs: atrasoDigitacaoMs,
    cicloId: cicloDigitacao,
  });

  return (
    <motion.li
      initial={reduzirMovimento ? { opacity: 0 } : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: reduzirMovimento ? 0.1 : 0.24,
        delay: reduzirMovimento ? 0 : Math.min(0.2, indiceOrdem * 0.03),
        ease: [0.16, 1, 0.3, 1],
      }}
      className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-2 gap-y-1 border-b border-border/70 pb-2.5 last:border-b-0 last:pb-0"
    >
      <div className="flex min-w-0 items-baseline gap-1.5">
        <span className="min-w-0 break-words font-sans text-sm font-bold leading-snug text-fg [overflow-wrap:anywhere]">
          {linha.rotuloLimpo}
        </span>
        <span
          aria-hidden="true"
          className="min-w-0 flex-1 border-b border-dotted border-border"
        />
      </div>

      <motion.span
        initial={false}
        animate={{ opacity: concluido ? 1 : 0.4 }}
        transition={{ duration: 0.14 }}
        className={`tabular-nums shrink-0 whitespace-nowrap text-right font-mono text-sm font-extrabold leading-snug ${corValor}`}
      >
        {sinal ? `${sinal} ` : ''}
        {formatarCentavos(linha.valorCentavos)}
      </motion.span>

      <div className="col-span-full min-w-0 font-mono text-xs leading-relaxed text-fg-muted [overflow-wrap:anywhere]">
        <span>{textoExibido}</span>
        {escrevendo && (
          <span
            aria-hidden="true"
            className="ml-0.5 inline-block h-[12px] w-[2px] translate-y-[2px] bg-bronze"
          />
        )}
      </div>
    </motion.li>
  );
}

interface ResumoCalculoAoVivoProps {
  resultado: ResultadoCalculo;
  modo: ModoCalculo;
  subtituloHolerite: string;
  salarioVazio: boolean;
  etapa: 'editando' | 'concluido';
  camposAlterados: CampoDependenciaHolerite[];
  cicloDigitacao: number;
  direcaoAba?: number;
  ancorado?: boolean;
  onBaixarPdfRapido?: () => void;
}

export function ResumoCalculoAoVivo({
  resultado,
  modo,
  subtituloHolerite,
  salarioVazio,
  etapa,
  camposAlterados,
  cicloDigitacao,
  direcaoAba = 1,
  ancorado = false,
  onBaixarPdfRapido,
}: ResumoCalculoAoVivoProps) {
  const prefereMenosMovimento = Boolean(useReducedMotion());
  const [gavetaCelularAberta, setGavetaCelularAberta] = useState(false);

  const { proventos, descontos, beneficios, parcelas13, encargos } = useHoleriteLinhas(
    resultado,
    modo
  );

  const brutoRef = Math.max(1, resultado.totalBrutoCentavos);
  const pctLiquido = resultado.valido
    ? Math.min(100, Math.max(0, Math.round((resultado.valorLiquidoCentavos / brutoRef) * 100)))
    : 0;
  const pctDesconto = resultado.valido ? Math.max(0, 100 - pctLiquido) : 0;

  const concluido = etapa === 'concluido';
  const VALOR_VAZIO = `R$ ${String.fromCharCode(8212)}`;

  const estaAfetada = (linha: LinhaHoleriteProcessada): boolean => {
    if (concluido || cicloDigitacao === 0 || camposAlterados.length === 0) return false;
    return linha.dependsOn.some((dep) => camposAlterados.includes(dep));
  };

  let contadorAfetadas = 0;
  const proximoAtraso = (afetada: boolean): number => {
    if (!afetada) return 0;
    const atraso = Math.min(280, contadorAfetadas * 55);
    contadorAfetadas += 1;
    return atraso;
  };

  const renderizarQuadradoHolerite = (emGavetaMobile = false) => {
    const deslocamentoX = prefereMenosMovimento ? 0 : direcaoAba >= 0 ? 18 : -18;

    return (
      <motion.div
        animate={
          ancorado && !emGavetaMobile && !prefereMenosMovimento
            ? { scale: 1.008 }
            : { scale: 1 }
        }
        transition={{ type: 'spring', stiffness: 320, damping: 26 }}
        className={`cartao-identidade box-border flex min-w-0 flex-col justify-between overflow-hidden transition-shadow duration-300 ${
          ancorado && !emGavetaMobile ? 'ring-2 ring-sand shadow-xl' : ''
        } ${
          emGavetaMobile ? 'max-h-[88dvh] w-full overflow-y-auto rounded-b-none rounded-t-2xl' : 'w-full'
        }`}
      >
        <div>
          <div className="faixa-paleta" aria-hidden="true" />

          {/* Cabeçalho e visor do Líquido */}
          <div className="border-b border-border bg-surface-subtle/75 px-4 pb-4 pt-3.5 sm:px-5 sm:pt-4">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h2 className="font-display text-base font-extrabold text-olive">
                  Cálculo ao vivo
                </h2>
                <p className="mt-0.5 break-words font-mono text-xs text-fg-muted [overflow-wrap:anywhere]">
                  {subtituloHolerite}
                </p>
              </div>

              {emGavetaMobile ? (
                <motion.button
                  type="button"
                  whileTap={prefereMenosMovimento ? undefined : { scale: 0.92 }}
                  onClick={() => setGavetaCelularAberta(false)}
                  aria-label="Fechar holerite"
                  className="shrink-0 cursor-pointer rounded-lg border border-border bg-surface p-1.5 text-fg hover:bg-sand-soft"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </motion.button>
              ) : (
                onBaixarPdfRapido &&
                resultado.valido &&
                !salarioVazio && (
                  <motion.button
                    type="button"
                    whileHover={prefereMenosMovimento ? undefined : { y: -1 }}
                    whileTap={prefereMenosMovimento ? undefined : { scale: 0.94 }}
                    onClick={onBaixarPdfRapido}
                    title="Baixar demonstrativo em PDF"
                    className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-bronze/50 bg-sand px-3 py-1.5 text-xs font-extrabold text-fg transition-colors hover:bg-sand-soft"
                  >
                    <Download className="h-3.5 w-3.5 text-olive" aria-hidden="true" />
                    <span>PDF</span>
                  </motion.button>
                )
              )}
            </div>

            <div className="mt-3 rounded-xl border border-sand bg-olive p-4 text-white shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-sand">Líquido a receber</span>
              </div>

              <div className="mt-1 flex items-baseline justify-between gap-2">
                <span aria-live="polite" className="inline-block">
                  {resultado.valido && !salarioVazio ? (
                    <ValorAnimado
                      centavos={resultado.valorLiquidoCentavos}
                      className="whitespace-nowrap font-display text-2xl font-extrabold tracking-tight text-white"
                    />
                  ) : (
                    <span className="tabular-nums font-display text-2xl font-extrabold text-sand/80">
                      {VALOR_VAZIO}
                    </span>
                  )}
                </span>
              </div>

              {resultado.valido && !salarioVazio && (
                <div className="mt-3">
                  <div className="flex flex-wrap justify-between gap-1 text-xs font-semibold text-sand">
                    <span>Líquido ({pctLiquido}%)</span>
                    <span>
                      Descontos: {formatarCentavos(resultado.totalDescontosCentavos)} ({pctDesconto}%)
                    </span>
                  </div>
                  <div className="mt-1.5 flex h-2 w-full overflow-hidden rounded-full bg-olive-deep p-0.5">
                    <motion.div
                      initial={false}
                      animate={{ width: `${pctLiquido}%` }}
                      transition={{ duration: prefereMenosMovimento ? 0 : 0.4, ease: 'easeOut' }}
                      className="h-full rounded-l-full bg-sand"
                    />
                    <motion.div
                      initial={false}
                      animate={{ width: `${pctDesconto}%` }}
                      transition={{ duration: prefereMenosMovimento ? 0 : 0.4, ease: 'easeOut' }}
                      className="h-full rounded-r-full bg-bronze"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Corpo do demonstrativo com transição animada de aba */}
          <div className="min-w-0 overflow-hidden px-4 py-4 sm:px-5">
            <AnimatePresence initial={false} mode="wait">
              {salarioVazio || !resultado.valido ? (
                <motion.div
                  key="estado-vazio"
                  initial={prefereMenosMovimento ? false : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.16 }}
                  className="space-y-4 rounded-xl border border-sand bg-surface-warm/60 p-5"
                >
                  <p className="font-display text-sm font-extrabold text-fg">
                    {salarioVazio
                      ? 'Digite o salário para começar'
                      : (resultado.erroBloqueante ?? 'Confira os dados para calcular')}
                  </p>

                  <ul className="space-y-2.5" aria-hidden="true">
                    {['Salário base', 'INSS', 'FGTS do mês'].map((item) => (
                      <li
                        key={item}
                        className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-baseline gap-2"
                      >
                        <div className="flex min-w-0 items-baseline gap-1.5">
                          <span className="text-sm font-medium text-fg-muted">{item}</span>
                          <span className="min-w-0 flex-1 border-b border-dotted border-border" />
                        </div>
                        <span className="tabular-nums whitespace-nowrap font-mono text-sm text-fg-muted">
                          {VALOR_VAZIO}
                        </span>
                      </li>
                    ))}
                  </ul>
                </motion.div>
              ) : (
                <motion.div
                  key={`conteudo-${modo}`}
                  initial={prefereMenosMovimento ? false : { opacity: 0, x: deslocamentoX }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={prefereMenosMovimento ? undefined : { opacity: 0, x: -deslocamentoX }}
                  transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                  className="space-y-3.5"
                >
                {/* Bruto vs Descontos */}
                <div className="grid grid-cols-2 gap-2.5">
                  <motion.div
                    whileHover={prefereMenosMovimento ? undefined : { y: -2 }}
                    className="min-w-0 rounded-xl border border-border bg-surface-subtle p-3 transition-shadow hover:shadow-xs"
                  >
                    <span className="block truncate text-xs font-bold text-fg-muted">
                      {resultado.rotuloBruto}
                    </span>
                    <span className="tabular-nums mt-0.5 block whitespace-nowrap font-mono text-sm font-extrabold text-fg">
                      {formatarCentavos(resultado.totalBrutoCentavos)}
                    </span>
                  </motion.div>
                  <motion.div
                    whileHover={prefereMenosMovimento ? undefined : { y: -2 }}
                    className="min-w-0 rounded-xl border border-border bg-status-error-bg/50 p-3 transition-shadow hover:shadow-xs"
                  >
                    <span className="block truncate text-xs font-bold text-status-error">
                      Total de descontos
                    </span>
                    <span className="tabular-nums mt-0.5 block whitespace-nowrap font-mono text-sm font-extrabold text-status-error">
                      {formatarCentavos(resultado.totalDescontosCentavos)}
                    </span>
                  </motion.div>
                </div>

                  {/* Proventos */}
                  <div className="rounded-xl border border-border bg-surface p-3.5">
                    <h3 className="flex items-center gap-1.5 font-sans text-xs font-extrabold text-olive">
                      <ArrowUpRight className="h-4 w-4 shrink-0 text-status-success" aria-hidden="true" />
                      <span>O que você recebe</span>
                    </h3>
                    <ul className="mt-2.5 space-y-2.5">
                      {proventos.map((linha, idx) => {
                        const afetada = estaAfetada(linha);
                        return (
                          <LinhaQuadradoHolerite
                            key={linha.id}
                            linha={linha}
                            indiceOrdem={idx}
                            sinal="+"
                            corValor="text-fg"
                            animarDigitacao={afetada}
                            cicloDigitacao={cicloDigitacao}
                            atrasoDigitacaoMs={proximoAtraso(afetada)}
                            reduzirMovimento={prefereMenosMovimento}
                          />
                        );
                      })}
                    </ul>
                  </div>

                  {/* Descontos */}
                  <div className="rounded-xl border border-border bg-surface p-3.5">
                    <h3 className="flex items-center gap-1.5 font-sans text-xs font-extrabold text-status-error">
                      <ArrowDownRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>Descontos</span>
                    </h3>
                    {descontos.length > 0 ? (
                      <ul className="mt-2.5 space-y-2.5">
                        {descontos.map((d, idx) => {
                          const afetada = estaAfetada(d);
                          return (
                            <LinhaQuadradoHolerite
                              key={d.id}
                              linha={d}
                              indiceOrdem={proventos.length + idx}
                              sinal="-"
                              corValor="text-status-error"
                              animarDigitacao={afetada}
                              cicloDigitacao={cicloDigitacao}
                              atrasoDigitacaoMs={proximoAtraso(afetada)}
                              reduzirMovimento={prefereMenosMovimento}
                            />
                          );
                        })}
                      </ul>
                    ) : (
                      <p className="mt-1.5 font-mono text-xs font-medium text-fg-muted">
                        Sem descontos apurados.
                      </p>
                    )}
                  </div>

                  {/* Benefícios & Passes (VT / Ticket PAT) */}
                  {beneficios.length > 0 && (
                    <div className="rounded-xl border border-sand bg-sand-tint p-3.5">
                      <h3 className="flex items-center gap-1.5 font-sans text-xs font-extrabold text-olive">
                        <Bus className="h-4 w-4 shrink-0 text-bronze" aria-hidden="true" />
                        <span>Transporte &amp; Ticket no mês (crédito extra)</span>
                      </h3>
                      <ul className="mt-2.5 space-y-2.5">
                        {beneficios.map((ben, idx) => {
                          const afetada = estaAfetada(ben);
                          return (
                            <LinhaQuadradoHolerite
                              key={ben.id}
                              linha={ben}
                              indiceOrdem={proventos.length + descontos.length + idx}
                              corValor="text-olive"
                              animarDigitacao={afetada}
                              cicloDigitacao={cicloDigitacao}
                              atrasoDigitacaoMs={proximoAtraso(afetada)}
                              reduzirMovimento={prefereMenosMovimento}
                            />
                          );
                        })}
                      </ul>
                    </div>
                  )}

                  {/* Parcelas do 13º */}
                  {parcelas13.length > 0 && (
                    <div className="rounded-xl border border-bronze/40 bg-surface-warm/70 p-3.5">
                      <h3 className="flex items-center gap-1.5 font-sans text-xs font-extrabold text-olive">
                        <CalendarClock className="h-4 w-4 shrink-0 text-bronze" aria-hidden="true" />
                        <span>Parcelas do 13º salário</span>
                      </h3>
                      <ul className="mt-2.5 space-y-2.5">
                        {parcelas13.map((p, idx) => {
                          const afetada = estaAfetada(p);
                          return (
                            <LinhaQuadradoHolerite
                              key={p.id}
                              linha={p}
                              indiceOrdem={proventos.length + descontos.length + idx}
                              corValor="text-olive"
                              animarDigitacao={afetada}
                              cicloDigitacao={cicloDigitacao}
                              atrasoDigitacaoMs={proximoAtraso(afetada)}
                              reduzirMovimento={prefereMenosMovimento}
                            />
                          );
                        })}
                      </ul>
                    </div>
                  )}

                  {/* Encargo da empresa (FGTS) */}
                  {encargos.length > 0 && (
                    <div className="rounded-xl border border-border bg-surface-subtle p-3.5">
                      <h3 className="flex items-center gap-1.5 font-sans text-xs font-extrabold text-fg-muted">
                        <Building2 className="h-4 w-4 shrink-0 text-bronze" aria-hidden="true" />
                        <span>Encargo da empresa (não desconta)</span>
                      </h3>
                      <ul className="mt-2.5 space-y-2.5">
                        {encargos.map((enc, idx) => {
                          const afetada = estaAfetada(enc);
                          return (
                            <LinhaQuadradoHolerite
                              key={enc.id}
                              linha={enc}
                              indiceOrdem={
                                proventos.length +
                                descontos.length +
                                beneficios.length +
                                parcelas13.length +
                                idx
                              }
                              corValor="text-olive"
                              animarDigitacao={afetada}
                              cicloDigitacao={cicloDigitacao}
                              atrasoDigitacaoMs={proximoAtraso(afetada)}
                              reduzirMovimento={prefereMenosMovimento}
                            />
                          );
                        })}
                      </ul>
                    </div>
                  )}

                  {/* Avisos */}
                  {resultado.avisos.length > 0 && (
                    <div className="space-y-2">
                      {resultado.avisos.map((av) => (
                        <div
                          key={av.codigo}
                          className="rounded-xl border border-status-warning/50 bg-status-warning-bg p-3 text-xs text-fg"
                        >
                          <p className="leading-snug [overflow-wrap:anywhere]">
                            <AlertTriangle
                              className="mr-1.5 inline h-3.5 w-3.5 text-status-warning"
                              aria-hidden="true"
                            />
                            <strong className="font-extrabold text-status-warning">Atenção:</strong>{' '}
                            {resumirAvisoHolerite(av)}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Rodapé do Holerite */}
        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-surface-subtle/80 px-5 py-3">
          <div className="min-w-0">
            <span className="block text-[11px] font-bold text-fg-muted">Líquido a receber</span>
            {resultado.valido && !salarioVazio ? (
              <ValorAnimado
                centavos={resultado.valorLiquidoCentavos}
                duracaoSegundos={0.4}
                className="font-display text-lg font-extrabold text-olive"
              />
            ) : (
              <span className="tabular-nums font-display text-lg font-extrabold text-fg-muted">
                {VALOR_VAZIO}
              </span>
            )}
          </div>
          <span className="font-mono text-[11px] font-medium text-fg-muted">
            Parâmetros {resultado.anoParametros} · {DATA_ULTIMA_CONFERENCIA}
          </span>
        </footer>
      </motion.div>
    );
  };

  return (
    <>
      <aside
        id="holerite-estimado"
        aria-label="Holerite estimado"
        className={`no-print box-border min-w-0 ${
          concluido ? 'mx-auto w-full max-w-[680px]' : 'w-full'
        }`}
      >
        {renderizarQuadradoHolerite(false)}
      </aside>

      {/* Barra fixa no celular e tablet (< 1024px) */}
      {!concluido && (
        <>
          <div className="no-print fixed inset-x-0 bottom-0 z-30 border-t-2 border-sand bg-olive text-white shadow-2xl lg:hidden pb-[env(safe-area-inset-bottom)]">
            <div className="flex items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <span className="block text-xs font-semibold text-sand">Líquido a receber</span>
                <strong className="font-display text-lg font-extrabold text-white">
                  {resultado.valido && !salarioVazio ? (
                    <ValorAnimado centavos={resultado.valorLiquidoCentavos} duracaoSegundos={0.3} />
                  ) : (
                    <span className="tabular-nums">{VALOR_VAZIO}</span>
                  )}
                </strong>
              </div>
              <button
                type="button"
                onClick={() => setGavetaCelularAberta((v) => !v)}
                className="btn-secundario !min-h-[40px] !px-3.5 !py-2 text-xs"
              >
                <span>{gavetaCelularAberta ? 'Ocultar holerite' : 'Ver holerite'}</span>
                {gavetaCelularAberta ? (
                  <ChevronDown className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <ChevronUp className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          <AnimatePresence>
            {gavetaCelularAberta && (
              <div
                className="no-print fixed inset-0 z-50 flex flex-col justify-end bg-olive-deep/75 backdrop-blur-xs lg:hidden"
                role="dialog"
                aria-modal="true"
                aria-label="Holerite estimado no celular"
              >
                <div
                  className="flex-1"
                  onClick={() => setGavetaCelularAberta(false)}
                  aria-hidden="true"
                />
                <motion.div
                  initial={prefereMenosMovimento ? { opacity: 0 } : { y: '100%' }}
                  animate={prefereMenosMovimento ? { opacity: 1 } : { y: 0 }}
                  exit={prefereMenosMovimento ? { opacity: 0 } : { y: '100%' }}
                  transition={
                    prefereMenosMovimento
                      ? { duration: 0.12 }
                      : { type: 'spring', stiffness: 280, damping: 28 }
                  }
                  className="max-h-[90dvh] w-full overflow-hidden px-2 pb-1"
                >
                  {renderizarQuadradoHolerite(true)}
                </motion.div>
              </div>
            )}
          </AnimatePresence>
        </>
      )}
    </>
  );
}
