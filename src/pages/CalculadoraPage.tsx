import { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { useFieldArray, useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  AnimatePresence,
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
} from 'framer-motion';
import {
  ArrowRight,
  ArrowUp,
  Briefcase,
  Bus,
  Calculator,
  CheckCircle2,
  ChevronDown,
  Clock,
  GraduationCap,
  HelpCircle,
  LayoutGrid,
  Plus,
  RotateCcw,
  Trash2,
  Utensils,
} from 'lucide-react';
import { ANO_VIGENTE, ANOS_PARAMETROS_SUPORTADOS, obterParametros } from '../config/parametros';
import {
  aplicarMascaraData,
  aplicarMascaraMoeda,
  calcularAvosNoAno,
  calcularPassesValeTransporte,
  calcularSalarioProporcionalJornada,
  calcularTicketAlimentacao,
  compararDatas,
  formatarCentavos,
  HORAS_MENSAIS_POR_JORNADA,
  JornadaSemanal,
  listarVerbasEtapaRescisao,
  ModalidadeRescisao,
  ModoCalculo,
  parseData,
  parseMoedaParaCentavos,
  ResultadoCalculo,
  TipoContrato,
} from '../calc';
import { AjudaCampo } from '../components/AjudaCampo';
import { AnimatedBackground } from '../components/AnimatedBackground';
import { Cabecalho } from '../components/Cabecalho';
import { CalculatorShell } from '../components/CalculatorShell';
import { DadosAplicadosHolerite, ImportadorHolerite } from '../components/ImportadorHolerite';
import { ModalComoCalculamos } from '../components/ModalComoCalculamos';
import { PainelHistorico } from '../components/PainelHistorico';
import { PainelResultado } from '../components/PainelResultado';
import {
  CampoDependenciaHolerite,
  ResumoCalculoAoVivo,
} from '../components/ResumoCalculoAoVivo';
import { ResumoTodosModosCard } from '../components/ResumoTodosModosCard';
import { TabSwitcher } from '../components/TabSwitcher';
import { useAllCalculations, useCalculation } from '../hooks/useCalculation';
import { gerarPdfDemonstrativo } from '../utils/gerarPdf';
import {
  ItemHistoricoCalculo,
  lerHistoricoLocal,
  limparHistoricoLocal,
  removerItemHistoricoLocal,
  salvarItemHistoricoLocal,
} from '../utils/historico';

export const PANEL_SIDE = {
  folha: 'right',
  decimo: 'right',
  ferias: 'right',
  rescisao: 'right',
} as const;

export function obterLadoPainel(_modo: ModoCalculo): 'left' | 'right' {
  return 'right';
}

interface EstadoFluxo {
  modo: ModoCalculo;
  etapa: 'editando' | 'concluido';
  subEtapaRescisao: 'dados' | 'verbas';
}

type AcaoFluxo =
  | { type: 'MUDAR_MODO'; modo: ModoCalculo }
  | { type: 'IR_PARA_VERBAS' }
  | { type: 'VOLTAR_AOS_DADOS' }
  | { type: 'CONCLUIR' }
  | { type: 'EDITAR_DADOS' };

function reducerFluxo(estado: EstadoFluxo, acao: AcaoFluxo): EstadoFluxo {
  switch (acao.type) {
    case 'MUDAR_MODO':
      return {
        modo: acao.modo,
        etapa: 'editando',
        subEtapaRescisao: 'dados',
      };
    case 'IR_PARA_VERBAS':
      return {
        ...estado,
        etapa: 'editando',
        subEtapaRescisao: 'verbas',
      };
    case 'VOLTAR_AOS_DADOS':
      return {
        ...estado,
        etapa: 'editando',
        subEtapaRescisao: 'dados',
      };
    case 'CONCLUIR':
      return {
        ...estado,
        etapa: 'concluido',
      };
    case 'EDITAR_DADOS':
      return {
        ...estado,
        etapa: 'editando',
      };
    default:
      return estado;
  }
}

const esquemaFormulario = z
  .object({
    anoParametros: z.number().int().optional(),
    modo: z.enum(['folha', 'decimo_terceiro', 'ferias', 'rescisao']),
    tipoContrato: z.enum(['clt', 'aprendiz']),
    modalidadeRescisao: z.enum([
      'sem_justa_causa',
      'pedido_demissao',
      'justa_causa',
      'acordo',
      'termino_contrato',
    ]),
    dataAdmissao: z
      .string()
      .min(1, 'Informe a data de admissão.')
      .refine((v) => parseData(v) !== null, 'Use uma data válida no formato DD/MM/AAAA.'),
    dataSaida: z.string().optional(),
    salarioBase: z
      .string()
      .min(1, 'Informe o salário base.')
      .refine((v) => parseMoedaParaCentavos(v) > 0, 'O salário base deve ser maior que zero.'),
    baseInss: z
      .string()
      .min(1, 'Informe a base do INSS.')
      .refine((v) => parseMoedaParaCentavos(v) > 0, 'A base do INSS deve ser maior que zero.'),
    pisoCategoria: z.string().optional(),
    jornada: z.string().min(1, 'Selecione a jornada.'),
    diasTrabalhadosFolha: z
      .number({ invalid_type_error: 'Informe os dias trabalhados.' })
      .int()
      .min(1, 'Mínimo de 1 dia.')
      .max(30, 'Máximo de 30 dias comerciais.'),
    horasExtras50: z.number().min(0).max(120).optional(),
    horasExtras100: z.number().min(0).max(120).optional(),
    horasNoturnas: z.number().min(0).max(220).optional(),
    adicionalInsalubridadePercentual: z.union([z.literal(0), z.literal(10), z.literal(20), z.literal(40)]).optional(),
    adicionalPericulosidade: z.boolean().optional(),
    diasUteisMes: z.number().int().min(1).max(31).optional(),
    domingosFeriadosMes: z.number().int().min(0).max(15).optional(),
    mesesDecimoTerceiro: z
      .number({ invalid_type_error: 'Informe os meses trabalhados.' })
      .int()
      .min(1, 'Mínimo de 1 mês.')
      .max(12, 'Máximo de 12 meses.'),
    diasFerias: z.number().int().min(10).max(30).optional(),
    faltasInjustificadas: z.number().int().min(0).max(60).optional(),
    venderAbonoPecuniario: z.boolean().optional(),
    adiantarPrimeiraParcela13: z.boolean().optional(),
    valeTransporteAtivo: z.boolean(),
    vtModoCalculo: z.enum(['passes', 'valor']).optional(),
    vtTarifa: z.string().optional(),
    vtPassesPorDia: z.number().int().min(1).max(12).optional(),
    vtDiasUteisMes: z.number().int().min(1).max(31).optional(),
    valorValeTransporteMensal: z.string().optional(),
    ticketAtivo: z.boolean().optional(),
    ticketValorDiario: z.string().optional(),
    ticketDiasUteisMes: z.number().int().min(1).max(31).optional(),
    ticketPercentualDesconto: z.number().min(0).max(20).optional(),
    dependentes: z
      .number({ invalid_type_error: 'Informe um número inteiro.' })
      .int()
      .min(0, 'Não pode ser negativo.')
      .max(30, 'Valor inválido.'),
    nome: z.string().optional(),
    outrosDescontos: z.array(
      z.object({
        descricao: z.string(),
        valor: z.string(),
      })
    ),
    avisoPrevioIndenizado: z.boolean(),
    descontarAvisoNaoTrabalhado: z.boolean(),
    feriasVencidas: z.boolean(),
    feriasVencidasEmDobro: z.boolean(),
    encerradoAntesDoPrazo: z.boolean(),
    dataFimPrevistaContrato: z.string().optional(),
    saldoFgtsInformado: z.string().optional(),
  })
  .superRefine((dados, ctx) => {
    if (dados.valeTransporteAtivo) {
      if (dados.vtModoCalculo === 'valor') {
        if (
          !dados.valorValeTransporteMensal ||
          parseMoedaParaCentavos(dados.valorValeTransporteMensal) <= 0
        ) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['valorValeTransporteMensal'],
            message: 'Informe o valor mensal de vale-transporte fornecido.',
          });
        }
      } else if (!dados.vtTarifa || parseMoedaParaCentavos(dados.vtTarifa) <= 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['vtTarifa'],
          message: 'Informe o valor da passagem.',
        });
      }
    }

    if (dados.modo === 'rescisao') {
      const adm = parseData(dados.dataAdmissao);
      const sai = parseData(dados.dataSaida);
      if (!sai) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['dataSaida'],
          message: 'Informe uma data de saída válida no formato DD/MM/AAAA.',
        });
      } else if (adm && compararDatas(sai, adm) < 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['dataSaida'],
          message: 'A data de saída não pode ser anterior à data de admissão.',
        });
      }

      if (dados.modalidadeRescisao === 'termino_contrato' && dados.encerradoAntesDoPrazo) {
        const dtPrevista = parseData(dados.dataFimPrevistaContrato);
        if (!dtPrevista) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['dataFimPrevistaContrato'],
            message: 'Informe a data final prevista do contrato.',
          });
        } else if (sai && compararDatas(dtPrevista, sai) <= 0) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['dataFimPrevistaContrato'],
            message: 'A data final prevista deve ser posterior à data de saída.',
          });
        }
      }
    }
  });

type ValoresFormulario = z.infer<typeof esquemaFormulario>;

const VALORES_BASE_PADRAO: ValoresFormulario = {
  anoParametros: ANO_VIGENTE,
  modo: 'folha',
  tipoContrato: 'aprendiz',
  modalidadeRescisao: 'sem_justa_causa',
  dataAdmissao: '02/03/2026',
  dataSaida: '30/11/2026',
  salarioBase: '736,82',
  baseInss: '736,82',
  pisoCategoria: '',
  jornada: '20h',
  diasTrabalhadosFolha: 30,
  horasExtras50: 0,
  horasExtras100: 0,
  horasNoturnas: 0,
  adicionalInsalubridadePercentual: 0,
  adicionalPericulosidade: false,
  diasUteisMes: 25,
  domingosFeriadosMes: 5,
  mesesDecimoTerceiro: 12,
  diasFerias: 30,
  faltasInjustificadas: 0,
  venderAbonoPecuniario: false,
  adiantarPrimeiraParcela13: false,
  valeTransporteAtivo: true,
  vtModoCalculo: 'passes',
  vtTarifa: '4,00',
  vtPassesPorDia: 2,
  vtDiasUteisMes: 22,
  valorValeTransporteMensal: '176,00',
  ticketAtivo: false,
  ticketValorDiario: '25,00',
  ticketDiasUteisMes: 22,
  ticketPercentualDesconto: 10,
  dependentes: 0,
  nome: '',
  outrosDescontos: [],
  avisoPrevioIndenizado: true,
  descontarAvisoNaoTrabalhado: false,
  feriasVencidas: false,
  feriasVencidasEmDobro: false,
  encerradoAntesDoPrazo: false,
  dataFimPrevistaContrato: '',
  saldoFgtsInformado: '',
};

const CENARIOS_EXEMPLO: Record<
  1 | 2 | 3 | 4,
  { rotulo: string; valores: ValoresFormulario }
> = {
  1: {
    rotulo: 'Aprendiz 4h/dia',
    valores: VALORES_BASE_PADRAO,
  },
  2: {
    rotulo: 'CLT Comércio + Ticket',
    valores: {
      ...VALORES_BASE_PADRAO,
      modo: 'folha',
      tipoContrato: 'clt',
      jornada: '44h',
      salarioBase: '1.850,00',
      baseInss: '1.850,00',
      valeTransporteAtivo: true,
      vtTarifa: '4,00',
      vtPassesPorDia: 2,
      vtDiasUteisMes: 22,
      ticketAtivo: true,
      ticketValorDiario: '25,00',
      ticketDiasUteisMes: 22,
      ticketPercentualDesconto: 10,
    },
  },
  3: {
    rotulo: 'Férias 30 dias',
    valores: {
      ...VALORES_BASE_PADRAO,
      modo: 'ferias',
      tipoContrato: 'clt',
      jornada: '44h',
      salarioBase: '2.400,00',
      baseInss: '2.400,00',
      diasFerias: 30,
      venderAbonoPecuniario: false,
      adiantarPrimeiraParcela13: false,
      valeTransporteAtivo: false,
      ticketAtivo: false,
      dependentes: 1,
    },
  },
  4: {
    rotulo: 'Rescisão CLT',
    valores: {
      ...VALORES_BASE_PADRAO,
      modo: 'rescisao',
      tipoContrato: 'clt',
      jornada: '44h',
      dataAdmissao: '10/03/2025',
      dataSaida: '30/11/2026',
      salarioBase: '2.100,00',
      baseInss: '2.100,00',
      modalidadeRescisao: 'sem_justa_causa',
      valeTransporteAtivo: false,
      ticketAtivo: false,
    },
  },
};

const ROTULOS_MODO: Record<ModoCalculo, string> = {
  folha: 'Folha do mês',
  decimo_terceiro: 'Décimo terceiro',
  ferias: 'Férias',
  rescisao: 'Rescisão',
};

const ROTULOS_MODALIDADE: Record<ModalidadeRescisao, string> = {
  sem_justa_causa: 'Sem justa causa',
  pedido_demissao: 'Pedido de demissão',
  justa_causa: 'Justa causa',
  acordo: 'Acordo entre as partes (art. 484 A)',
  termino_contrato: 'Término de contrato a termo ou experiência',
};

interface InterruptorProps {
  id: string;
  ativo: boolean;
  desabilitado?: boolean;
  ariaLabel?: string;
  ariaLabelledBy?: string;
  onAlternar: (novoEstado: boolean) => void;
}

function Interruptor({
  id,
  ativo,
  desabilitado = false,
  ariaLabel,
  ariaLabelledBy,
  onAlternar,
}: InterruptorProps) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={ativo}
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledBy}
      disabled={desabilitado}
      onClick={() => onAlternar(!ativo)}
      className={`relative inline-flex h-7 w-13 shrink-0 cursor-pointer items-center rounded-full border-2 px-0.5 transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-60 ${
        ativo ? 'border-olive-deep bg-olive' : 'border-border-strong bg-sand-tint'
      }`}
      style={{ width: 52 }}
    >
      <motion.span
        layout
        transition={{ type: 'spring', stiffness: 500, damping: 32 }}
        aria-hidden="true"
        className={`inline-block h-5 w-5 rounded-full shadow-xs ${
          ativo ? 'translate-x-6 bg-sand' : 'translate-x-0 bg-bronze'
        }`}
      />
    </button>
  );
}

export function CalculadoraPage() {
  const prefereMenosMovimento = Boolean(useReducedMotion());
  const campoAdmissaoRef = useRef<HTMLInputElement | null>(null);
  const debounceDigitacaoRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [fluxo, dispatchFluxo] = useReducer(reducerFluxo, {
    modo: 'folha',
    etapa: 'editando',
    subEtapaRescisao: 'dados',
  });

  const [baseInssPersonalizada, setBaseInssPersonalizada] = useState<boolean>(false);
  const [baseInssEditadaManualmente, setBaseInssEditadaManualmente] = useState<boolean>(false);
  const [cenarioAtivo, setCenarioAtivo] = useState<1 | 2 | 3 | 4 | null>(1);
  const [camposAlterados, setCamposAlterados] = useState<CampoDependenciaHolerite[]>([]);
  const [cicloDigitacao, setCicloDigitacao] = useState<number>(0);
  const [mostrarRubricasConcluido, setMostrarRubricasConcluido] = useState<boolean>(true);
  const [mostrarResumoGeral, setMostrarResumoGeral] = useState<boolean>(false);
  const [mostrarHorasExtras, setMostrarHorasExtras] = useState<boolean>(false);
  const [mostrarAjudaTicket, setMostrarAjudaTicket] = useState<boolean>(false);
  const [mostrarBaseInssAvancada, setMostrarBaseInssAvancada] = useState<boolean>(false);
  const [menuExemplosAberto, setMenuExemplosAberto] = useState<boolean>(false);
  const [direcaoAba, setDirecaoAba] = useState<number>(1);
  const [holeriteAncorado, setHoleriteAncorado] = useState<boolean>(false);
  const [mostrarBotaoTopo, setMostrarBotaoTopo] = useState<boolean>(false);
  const [animacoesAtivas, setAnimacoesAtivas] = useState<boolean>(true);
  const [erroShake, setErroShake] = useState(false);
  const [avisoDesfazer, setAvisoDesfazer] = useState<{
    mensagem: string;
    snapshot: ValoresFormulario;
    cenarioAnterior: 1 | 2 | 3 | 4 | null;
  } | null>(null);
  const timeoutDesfazerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const menuExemplosRef = useRef<HTMLDivElement | null>(null);

  const { scrollY } = useScroll();
  useMotionValueEvent(scrollY, 'change', (latest) => {
    setHoleriteAncorado(latest > 260);
    setMostrarBotaoTopo(latest > 340);
  });

  useEffect(() => {
    if (!menuExemplosAberto) return;
    const aoClicarFora = (e: MouseEvent) => {
      if (menuExemplosRef.current && !menuExemplosRef.current.contains(e.target as Node)) {
        setMenuExemplosAberto(false);
      }
    };
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuExemplosAberto(false);
    };
    document.addEventListener('mousedown', aoClicarFora);
    window.addEventListener('keydown', aoTeclar);
    return () => {
      document.removeEventListener('mousedown', aoClicarFora);
      window.removeEventListener('keydown', aoTeclar);
    };
  }, [menuExemplosAberto]);

  const [modalComoCalculamos, setModalComoCalculamos] = useState(false);
  const [historicoAberto, setHistoricoAberto] = useState(false);
  const [itensHistorico, setItensHistorico] = useState<ItemHistoricoCalculo[]>(() =>
    lerHistoricoLocal()
  );

  const {
    register,
    control,
    watch,
    setValue,
    reset,
    trigger,
    getValues,
    formState: { errors },
  } = useForm<ValoresFormulario>({
    resolver: zodResolver(esquemaFormulario),
    mode: 'onTouched',
    defaultValues: VALORES_BASE_PADRAO,
  });

  const {
    fields: camposDescontos,
    append: adicionarDesconto,
    remove: removerDesconto,
  } = useFieldArray({
    control,
    name: 'outrosDescontos',
  });

  const valores = watch();
  const anoTabelaAtual = valores.anoParametros ?? ANO_VIGENTE;
  const parametros = useMemo(() => obterParametros(anoTabelaAtual), [anoTabelaAtual]);

  useEffect(() => {
    return () => {
      if (debounceDigitacaoRef.current) clearTimeout(debounceDigitacaoRef.current);
      if (timeoutDesfazerRef.current) clearTimeout(timeoutDesfazerRef.current);
    };
  }, []);

  const notificarAlteracaoCampo = (deps: CampoDependenciaHolerite[]) => {
    if (debounceDigitacaoRef.current) {
      clearTimeout(debounceDigitacaoRef.current);
    }
    debounceDigitacaoRef.current = setTimeout(() => {
      setCamposAlterados(deps);
      setCicloDigitacao((c) => c + 1);
    }, 180);
  };

  const salarioCentavosAtual = parseMoedaParaCentavos(valores.salarioBase);
  const salarioVazio = !valores.salarioBase.trim() || salarioCentavosAtual <= 0;

  const referenciaAprendiz = useMemo(
    () =>
      calcularSalarioProporcionalJornada(
        valores.jornada,
        parametros,
        parseMoedaParaCentavos(valores.pisoCategoria ?? '')
      ),
    [valores.jornada, valores.pisoCategoria, parametros]
  );

  const metricasUnidadesContrato = useMemo(() => {
    const divisorHoras =
      HORAS_MENSAIS_POR_JORNADA[valores.jornada as JornadaSemanal] ?? 220;
    const valorDiaCentavos = salarioCentavosAtual > 0 ? Math.round(salarioCentavosAtual / 30) : 0;
    const valorHoraCentavos =
      salarioCentavosAtual > 0 ? Math.round(salarioCentavosAtual / divisorHoras) : 0;
    const valorAvoCentavos = salarioCentavosAtual > 0 ? Math.round(salarioCentavosAtual / 12) : 0;
    const aliquotaFgts = valores.tipoContrato === 'aprendiz' ? 0.02 : 0.08;
    const fgtsMensalCentavos =
      salarioCentavosAtual > 0 ? Math.round(salarioCentavosAtual * aliquotaFgts) : 0;

    return {
      divisorHoras,
      valorDiaCentavos,
      valorHoraCentavos,
      valorAvoCentavos,
      aliquotaFgtsTexto: valores.tipoContrato === 'aprendiz' ? '2%' : '8%',
      fgtsMensalCentavos,
    };
  }, [salarioCentavosAtual, valores.jornada, valores.tipoContrato]);

  const previaPassesVt = useMemo(
    () =>
      calcularPassesValeTransporte({
        tarifaCentavos: parseMoedaParaCentavos(valores.vtTarifa ?? ''),
        passesPorDia: valores.vtPassesPorDia ?? 2,
        diasUteisMes: valores.vtDiasUteisMes ?? 22,
      }),
    [valores.vtTarifa, valores.vtPassesPorDia, valores.vtDiasUteisMes]
  );

  const previaTicket = useMemo(
    () =>
      calcularTicketAlimentacao({
        ativado: Boolean(valores.ticketAtivo),
        valorDiarioCentavos: parseMoedaParaCentavos(valores.ticketValorDiario ?? ''),
        diasUteisMes: valores.ticketDiasUteisMes ?? 22,
        percentualDescontoPat: valores.ticketPercentualDesconto ?? 0,
      }),
    [
      valores.ticketAtivo,
      valores.ticketValorDiario,
      valores.ticketDiasUteisMes,
      valores.ticketPercentualDesconto,
    ]
  );

  const resultadoAoVivo = useCalculation(valores, baseInssPersonalizada);
  const todosOsResumos = useAllCalculations(valores, baseInssPersonalizada);

  const verbasEtapa2 = useMemo(() => {
    if (valores.modo !== 'rescisao') return [];
    return listarVerbasEtapaRescisao({
      dataAdmissao: valores.dataAdmissao,
      dataSaida: valores.dataSaida ?? '',
      modalidade: valores.modalidadeRescisao,
      salarioBaseCentavos: parseMoedaParaCentavos(valores.salarioBase),
      tipoContrato: valores.tipoContrato,
      opcoes: {
        avisoPrevioIndenizado: valores.avisoPrevioIndenizado,
        descontarAvisoNaoTrabalhado: valores.descontarAvisoNaoTrabalhado,
        feriasVencidas: valores.feriasVencidas,
        feriasVencidasEmDobro: valores.feriasVencidasEmDobro,
        encerradoAntesDoPrazo: valores.encerradoAntesDoPrazo,
        dataFimPrevistaContrato: valores.dataFimPrevistaContrato,
        saldoFgtsInformadoCentavos: parseMoedaParaCentavos(valores.saldoFgtsInformado ?? ''),
      },
      parametros,
    });
  }, [
    valores.modo,
    valores.dataAdmissao,
    valores.dataSaida,
    valores.modalidadeRescisao,
    valores.salarioBase,
    valores.tipoContrato,
    valores.avisoPrevioIndenizado,
    valores.descontarAvisoNaoTrabalhado,
    valores.feriasVencidas,
    valores.feriasVencidasEmDobro,
    valores.encerradoAntesDoPrazo,
    valores.dataFimPrevistaContrato,
    valores.saldoFgtsInformado,
    parametros,
  ]);

  const descricaoModoAtual =
    valores.modo === 'rescisao'
      ? `Rescisão: ${ROTULOS_MODALIDADE[valores.modalidadeRescisao]}`
      : ROTULOS_MODO[valores.modo];

  const textoRegimeHolerite =
    valores.tipoContrato === 'aprendiz' ? 'Aprendizagem' : 'CLT padrão';

  const subtituloHolerite =
    valores.modo === 'rescisao'
      ? `Rescisão · ${ROTULOS_MODALIDADE[valores.modalidadeRescisao].toLowerCase()} · ${textoRegimeHolerite} · ${valores.jornada}/sem`
      : `${ROTULOS_MODO[valores.modo]} · ${textoRegimeHolerite} · ${valores.jornada}/sem`;

  const ORDEM_MODOS: Record<ModoCalculo, number> = {
    folha: 0,
    decimo_terceiro: 1,
    ferias: 2,
    rescisao: 3,
  };

  const mudarModo = (novoModo: ModoCalculo) => {
    const dir = ORDEM_MODOS[novoModo] >= ORDEM_MODOS[valores.modo] ? 1 : -1;
    setDirecaoAba(dir);
    setValue('modo', novoModo, { shouldValidate: false });
    dispatchFluxo({ type: 'MUDAR_MODO', modo: novoModo });
    setCamposAlterados([]);
    setCicloDigitacao(0);
  };

  const agendarDesfazer = (mensagem: string, snapshot: ValoresFormulario, cenarioAnt: 1 | 2 | 3 | 4 | null) => {
    if (timeoutDesfazerRef.current) clearTimeout(timeoutDesfazerRef.current);
    setAvisoDesfazer({ mensagem, snapshot, cenarioAnterior: cenarioAnt });
    timeoutDesfazerRef.current = setTimeout(() => setAvisoDesfazer(null), 6500);
  };

  const restaurarDesfazer = () => {
    if (!avisoDesfazer) return;
    reset(avisoDesfazer.snapshot);
    setCenarioAtivo(avisoDesfazer.cenarioAnterior);
    const diferente = avisoDesfazer.snapshot.baseInss !== avisoDesfazer.snapshot.salarioBase;
    setBaseInssPersonalizada(diferente);
    setBaseInssEditadaManualmente(diferente);
    setMostrarBaseInssAvancada(diferente);
    setAvisoDesfazer(null);
  };

  const carregarCasoReferencia = (qual: 1 | 2 | 3 | 4) => {
    const atual = getValues();
    if (cenarioAtivo === null && parseMoedaParaCentavos(atual.salarioBase) > 0) {
      agendarDesfazer('Dados anteriores substituídos pelo exemplo.', atual, cenarioAtivo);
    }
    const cenario = CENARIOS_EXEMPLO[qual];
    const dir = ORDEM_MODOS[cenario.valores.modo] >= ORDEM_MODOS[valores.modo] ? 1 : -1;
    setDirecaoAba(dir);
    reset(cenario.valores);
    setBaseInssPersonalizada(false);
    setBaseInssEditadaManualmente(false);
    setCenarioAtivo(qual);
    setMenuExemplosAberto(false);
    setCamposAlterados([]);
    setCicloDigitacao(0);
    dispatchFluxo({ type: 'MUDAR_MODO', modo: cenario.valores.modo });
  };

  const iniciarPreenchimentoManualLimpo = () => {
    const atual = getValues();
    if (parseMoedaParaCentavos(atual.salarioBase) > 0) {
      agendarDesfazer('Formulário limpo.', atual, cenarioAtivo);
    }
    reset({
      ...VALORES_BASE_PADRAO,
      anoParametros: atual.anoParametros ?? ANO_VIGENTE,
      modo: valores.modo,
      tipoContrato: 'clt',
      jornada: '44h',
      dataAdmissao: '',
      dataSaida: '',
      salarioBase: '',
      baseInss: '',
      pisoCategoria: '',
      horasExtras50: 0,
      horasExtras100: 0,
      horasNoturnas: 0,
      adicionalInsalubridadePercentual: 0,
      adicionalPericulosidade: false,
      valeTransporteAtivo: false,
      valorValeTransporteMensal: '',
      ticketAtivo: false,
      dependentes: 0,
      nome: '',
      outrosDescontos: [],
      saldoFgtsInformado: '',
    });
    setBaseInssPersonalizada(false);
    setBaseInssEditadaManualmente(false);
    setCenarioAtivo(null);
    setMostrarResumoGeral(false);
    setCamposAlterados([]);
    setCicloDigitacao(0);
    dispatchFluxo({ type: 'VOLTAR_AOS_DADOS' });
    setTimeout(() => campoAdmissaoRef.current?.focus(), 50);
  };

  const aplicarSalarioMinimoHoraAprendiz = () => {
    const reais = Math.floor(referenciaAprendiz.salarioProporcionalCentavos / 100);
    const frac = String(referenciaAprendiz.salarioProporcionalCentavos % 100).padStart(2, '0');
    const formatado = `${reais.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.')},${frac}`;
    setValue('salarioBase', formatado, { shouldValidate: true });
    if (!baseInssEditadaManualmente) {
      setValue('baseInss', formatado, { shouldValidate: true });
    }
    setCenarioAtivo(null);
    notificarAlteracaoCampo(['salario', 'horas']);
  };

  const aoAplicarHoleriteImportado = (dados: DadosAplicadosHolerite) => {
    const anoEncontrado = ANOS_PARAMETROS_SUPORTADOS.find((ano) =>
      dados.competencia?.includes(String(ano))
    );
    if (anoEncontrado) {
      setValue('anoParametros', anoEncontrado);
    }
    if (dados.nome) setValue('nome', dados.nome, { shouldValidate: true });
    if (dados.dataAdmissao) {
      setValue('dataAdmissao', dados.dataAdmissao, { shouldValidate: true });
    } else if (!getValues('dataAdmissao')) {
      setValue('dataAdmissao', '01/01/2026', { shouldValidate: true });
    }
    if (dados.tipoContrato) setValue('tipoContrato', dados.tipoContrato);
    if (dados.salarioBaseFormatado) {
      setValue('salarioBase', dados.salarioBaseFormatado, { shouldValidate: true });
    }
    if (dados.baseInssFormatado) {
      setValue('baseInss', dados.baseInssFormatado, { shouldValidate: true });
      const diferente = dados.baseInssFormatado !== dados.salarioBaseFormatado;
      setBaseInssPersonalizada(diferente);
      setBaseInssEditadaManualmente(diferente);
      setMostrarBaseInssAvancada(diferente);
    }
    setValue('valeTransporteAtivo', dados.valeTransporteAtivo);
    if (dados.valeTransporteAtivo && dados.valorValeTransporteFormatado) {
      setValue('vtModoCalculo', 'valor');
      setValue('valorValeTransporteMensal', dados.valorValeTransporteFormatado);
    }
    setValue(
      'outrosDescontos',
      dados.outrosDescontos.map((d) => ({ descricao: d.descricao, valor: d.valorFormatado }))
    );
    setCenarioAtivo(null);
    setMostrarResumoGeral(true);
    notificarAlteracaoCampo(['salario', 'inss', 'datas', 'vt', 'descontos', 'regime']);
  };

  const salvarResultadoNoHistorico = (res: ResultadoCalculo) => {
    if (!res.valido) return;
    const snap = getValues();
    const atualizados = salvarItemHistoricoLocal({
      modo: snap.modo,
      descricaoModo: descricaoModoAtual,
      nomeTrabalhador: snap.nome?.trim() || undefined,
      totalBrutoCentavos: res.totalBrutoCentavos,
      totalDescontosCentavos: res.totalDescontosCentavos,
      valorLiquidoCentavos: res.valorLiquidoCentavos,
      valoresFormulario: snap as unknown as Record<string, unknown>,
    });
    setItensHistorico(atualizados);
  };

  const rolarParaPrimeiroErro = () => {
    setErroShake(true);
    window.setTimeout(() => setErroShake(false), 450);
    window.setTimeout(() => {
      const invalido = document.querySelector<HTMLElement>(
        'form [aria-invalid="true"], form [role="alert"]'
      );
      if (invalido) {
        if (typeof invalido.scrollIntoView === 'function') {
          invalido.scrollIntoView({ behavior: prefereMenosMovimento ? 'auto' : 'smooth', block: 'center' });
        }
        invalido.focus?.({ preventScroll: true });
      }
    }, 30);
  };

  const concluirCalculo = async () => {
    const valido = await trigger();
    if (!valido || !resultadoAoVivo.valido) {
      rolarParaPrimeiroErro();
      return;
    }
    salvarResultadoNoHistorico(resultadoAoVivo);
    setCamposAlterados([]);
    setCicloDigitacao(0);
    dispatchFluxo({ type: 'CONCLUIR' });
    window.scrollTo({ top: 0, behavior: prefereMenosMovimento ? 'auto' : 'smooth' });
  };

  const avancarParaVerbasRescisao = async () => {
    const valido = await trigger();
    if (!valido) {
      rolarParaPrimeiroErro();
      return;
    }
    dispatchFluxo({ type: 'IR_PARA_VERBAS' });
    window.scrollTo({ top: 0, behavior: prefereMenosMovimento ? 'auto' : 'smooth' });
  };

  const finalizarEtapaDados = async () => {
    if (valores.modo === 'rescisao') {
      await avancarParaVerbasRescisao();
    } else {
      await concluirCalculo();
    }
  };

  const baixarPdfAtual = () => {
    void gerarPdfDemonstrativo(resultadoAoVivo, {
      nomeTrabalhador: valores.nome?.trim() || undefined,
      dataAdmissao: valores.dataAdmissao,
      dataSaida: valores.modo === 'rescisao' ? valores.dataSaida : undefined,
      descricaoModo: descricaoModoAtual,
      tipoContrato: textoRegimeHolerite,
      jornada: valores.jornada,
    });
  };

  const regAdmissao = register('dataAdmissao');

  return (
    <div
      data-reduce-motion={!animacoesAtivas ? 'true' : undefined}
      className="relative isolate flex min-h-dvh flex-col text-fg"
    >
      <AnimatedBackground animacoesAtivas={animacoesAtivas} />

      <Cabecalho
        onAbrirComoCalculamos={() => setModalComoCalculamos(true)}
        onAbrirHistorico={() => setHistoricoAberto(true)}
        quantidadeHistorico={itensHistorico.length}
      />

      {/* Barra de Modos e Menu único de Exemplos */}
      <div className="no-print relative z-20 border-b border-border bg-surface/90 backdrop-blur-sm">
        <div className="mx-auto max-w-layout space-y-3 px-4 py-3.5 sm:px-6 lg:px-8">
          <TabSwitcher value={valores.modo} onChange={mudarModo} />

          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div ref={menuExemplosRef} className="relative">
              <motion.button
                type="button"
                whileHover={prefereMenosMovimento ? undefined : { y: -1 }}
                whileTap={prefereMenosMovimento ? undefined : { scale: 0.96 }}
                onClick={() => setMenuExemplosAberto((v) => !v)}
                aria-expanded={menuExemplosAberto}
                aria-haspopup="menu"
                className="inline-flex min-h-[38px] cursor-pointer items-center gap-2 rounded-lg border border-border bg-surface-subtle px-3.5 py-1.5 text-xs font-extrabold text-fg transition-colors hover:border-bronze hover:bg-sand-soft"
              >
                <span>
                  {cenarioAtivo ? `Exemplo: ${CENARIOS_EXEMPLO[cenarioAtivo].rotulo}` : 'Carregar exemplo'}
                </span>
                <ChevronDown
                  className={`h-3.5 w-3.5 text-bronze transition-transform duration-150 ${
                    menuExemplosAberto ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </motion.button>

              <AnimatePresence>
                {menuExemplosAberto && (
                  <motion.div
                    role="menu"
                    initial={prefereMenosMovimento ? false : { opacity: 0, y: -6, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -6, scale: 0.97 }}
                    transition={{ duration: 0.15 }}
                    className="absolute left-0 top-full z-40 mt-1.5 w-60 overflow-hidden rounded-xl border border-bronze bg-surface p-1.5 shadow-xl"
                  >
                    {([1, 2, 3, 4] as const).map((id) => {
                      const ativo = cenarioAtivo === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          role="menuitem"
                          onClick={() => carregarCasoReferencia(id)}
                          className={`flex w-full cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-bold transition-colors ${
                            ativo
                              ? 'bg-olive text-white'
                              : 'text-fg hover:bg-sand-soft'
                          }`}
                        >
                          <span>{CENARIOS_EXEMPLO[id].rotulo}</span>
                          {ativo && <CheckCircle2 className="h-3.5 w-3.5 text-sand" aria-hidden="true" />}
                        </button>
                      );
                    })}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <div
              role="group"
              aria-label="Ano das tabelas INSS e IRRF"
              className="inline-flex flex-wrap items-center rounded-lg border border-bronze/40 bg-surface p-0.5"
            >
              {ANOS_PARAMETROS_SUPORTADOS.map((anoOpcao) => {
                const ativo = anoTabelaAtual === anoOpcao;
                return (
                  <button
                    key={anoOpcao}
                    type="button"
                    onClick={() => setValue('anoParametros', anoOpcao)}
                    aria-pressed={ativo}
                    title={
                      anoOpcao > ANO_VIGENTE
                        ? `${anoOpcao} (referência provisória baseada em ${ANO_VIGENTE})`
                        : `Tabela oficial de ${anoOpcao}`
                    }
                    className={`cursor-pointer rounded-md px-2 py-1.5 text-xs font-extrabold transition-colors ${
                      ativo
                        ? 'bg-olive text-white'
                        : 'text-fg-muted hover:bg-sand-soft hover:text-fg'
                    }`}
                  >
                    {anoOpcao}
                  </button>
                );
              })}
            </div>

            {parametros.tabelaProvisoria && (
              <span
                role="status"
                aria-live="polite"
                className="rounded-lg border border-bronze/35 bg-sand-tint px-2.5 py-1 text-[11px] font-bold text-olive"
              >
                {anoTabelaAtual}: base provisória de {ANO_VIGENTE}
              </span>
            )}

            <motion.button
              type="button"
              whileHover={prefereMenosMovimento ? undefined : { y: -1 }}
              whileTap={prefereMenosMovimento ? undefined : { scale: 0.96 }}
              onClick={() => setMostrarResumoGeral((v) => !v)}
              aria-pressed={mostrarResumoGeral}
              className={`inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg border px-3.5 py-1.5 text-xs font-extrabold transition-colors ${
                mostrarResumoGeral
                  ? 'border-olive bg-sand text-fg'
                  : 'border-bronze/50 bg-surface text-olive hover:bg-sand-soft'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5 text-bronze" aria-hidden="true" />
              <span>{mostrarResumoGeral ? 'Ocultar visão dos 4 cálculos' : 'Ver os 4 cálculos juntos'}</span>
            </motion.button>
          </div>
        </div>
      </div>

      <CalculatorShell>
        <div className="space-y-5">
          <AnimatePresence>
            {avisoDesfazer && (
              <motion.div
                role="status"
                aria-live="polite"
                initial={prefereMenosMovimento ? false : { opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                className="no-print flex flex-wrap items-center justify-between gap-2 rounded-xl border border-olive/30 bg-sand-tint px-4 py-2.5 text-xs font-bold text-fg shadow-sm"
              >
                <span>{avisoDesfazer.mensagem}</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={restaurarDesfazer}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-olive px-3 py-1.5 text-xs font-extrabold text-white transition-colors hover:bg-olive-deep"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Desfazer</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setAvisoDesfazer(null)}
                    className="cursor-pointer rounded-lg px-2 py-1 text-xs font-bold text-fg-muted hover:text-fg"
                  >
                    Fechar
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Importador de Holerite */}
          <ImportadorHolerite
            onAplicarDados={aoAplicarHoleriteImportado}
            onPreencherManualmente={iniciarPreenchimentoManualLimpo}
          />

          {/* Visão Geral Multi-Cálculo (Folha + 13º + Férias + Rescisão) */}
          <AnimatePresence>
            {mostrarResumoGeral && (
              <ResumoTodosModosCard
                resumos={todosOsResumos}
                modoAtivo={valores.modo}
                nomeTrabalhador={valores.nome?.trim() || undefined}
                onSelecionarModo={(m) => {
                  mudarModo(m);
                  if (fluxo.etapa === 'concluido') {
                    dispatchFluxo({ type: 'EDITAR_DADOS' });
                  }
                }}
                onFechar={() => setMostrarResumoGeral(false)}
              />
            )}
          </AnimatePresence>

          {fluxo.etapa === 'concluido' ? (
            <motion.div
              key="modo-concluido"
              initial={prefereMenosMovimento ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25 }}
              className="mx-auto w-full max-w-[740px] space-y-5"
            >
              <ResumoCalculoAoVivo
                resultado={resultadoAoVivo}
                modo={valores.modo}
                subtituloHolerite={subtituloHolerite}
                salarioVazio={salarioVazio}
                etapa="concluido"
                camposAlterados={[]}
                cicloDigitacao={0}
              />

              <div className="cartao-identidade no-print space-y-4 p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => dispatchFluxo({ type: 'EDITAR_DADOS' })}
                      className="btn-superficie text-sm"
                    >
                      Editar dados
                    </button>

                    <button type="button" onClick={baixarPdfAtual} className="btn-principal text-sm">
                      Baixar demonstrativo (PDF)
                    </button>

                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="btn-secundario text-sm"
                    >
                      Imprimir
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={iniciarPreenchimentoManualLimpo}
                    className="btn-superficie text-sm"
                  >
                    Novo cálculo
                  </button>
                </div>

                <div className="border-t border-border pt-3">
                  <button
                    type="button"
                    onClick={() => setMostrarRubricasConcluido((v) => !v)}
                    className="cursor-pointer bg-transparent p-0 text-xs font-extrabold text-olive underline underline-offset-4"
                  >
                    {mostrarRubricasConcluido
                      ? 'Ocultar detalhamento passo a passo por rubrica'
                      : 'Ver detalhamento por rubrica (passo a passo)'}
                  </button>
                </div>

                {mostrarRubricasConcluido && (
                  <PainelResultado
                    resultado={resultadoAoVivo}
                    descricaoModo={descricaoModoAtual}
                    nomeTrabalhador={valores.nome?.trim() || undefined}
                  />
                )}
              </div>
            </motion.div>
          ) : (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.28fr)_minmax(340px,0.92fr)] lg:items-start">
              {/* Coluna Esquerda: Formulário com transição animada entre abas */}
              <div className="min-w-0">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={`${valores.modo}-${fluxo.subEtapaRescisao}`}
                    initial={
                      prefereMenosMovimento
                        ? false
                        : { opacity: 0, x: direcaoAba >= 0 ? 22 : -22 }
                    }
                    animate={{ opacity: 1, x: 0 }}
                    exit={
                      prefereMenosMovimento
                        ? undefined
                        : { opacity: 0, x: direcaoAba >= 0 ? -22 : 22 }
                    }
                    transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                  >
                {fluxo.subEtapaRescisao === 'dados' ? (
                  <div className="cartao-identidade overflow-hidden">
                    <div className="faixa-paleta" aria-hidden="true" />
                    <form
                      noValidate
                      onSubmit={(e) => {
                        e.preventDefault();
                        void finalizarEtapaDados();
                      }}
                      className={`space-y-6 p-4 sm:p-6 ${erroShake ? 'animate-form-shake' : ''}`}
                    >
                      {/* Seção 1: Regime, Jornada e Salário */}
                      <section aria-labelledby="titulo-secao-1">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2.5">
                          <div className="flex items-center gap-2.5">
                            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-olive font-display text-xs font-extrabold text-sand">
                              1
                            </span>
                            <h2
                              id="titulo-secao-1"
                              className="font-display text-base font-extrabold text-fg sm:text-lg"
                            >
                              Regime, horas e remuneração
                            </h2>
                          </div>
                        </div>

                        {/* Seleção CLT vs Aprendiz */}
                        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                          {(
                            [
                              {
                                tipo: 'clt' as TipoContrato,
                                titulo: 'CLT padrão',
                                subtitulo: 'FGTS 8% · Horas extras permitidas',
                                icone: Briefcase,
                              },
                              {
                                tipo: 'aprendiz' as TipoContrato,
                                titulo: 'Jovem Aprendiz',
                                subtitulo: 'Lei 10.097/2000 · FGTS 2% · Mínimo-hora',
                                icone: GraduationCap,
                              },
                            ] as const
                          ).map((item) => {
                            const ativo = valores.tipoContrato === item.tipo;
                            const Icone = item.icone;
                            return (
                              <motion.button
                                key={item.tipo}
                                type="button"
                                whileHover={prefereMenosMovimento ? undefined : { y: -2 }}
                                whileTap={prefereMenosMovimento ? undefined : { scale: 0.98 }}
                                onClick={() => {
                                  setValue('tipoContrato', item.tipo);
                                  notificarAlteracaoCampo(['regime']);
                                }}
                                aria-pressed={ativo}
                                className={`flex cursor-pointer items-center gap-3 rounded-xl border-2 p-3 text-left transition-all ${
                                  ativo
                                    ? 'border-olive bg-olive text-white shadow-sm'
                                    : 'border-border bg-surface-subtle/60 text-fg hover:border-bronze hover:bg-sand-soft'
                                }`}
                              >
                                <span
                                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                                    ativo ? 'bg-sand text-olive' : 'bg-surface text-bronze'
                                  }`}
                                >
                                  <Icone className="h-4 w-4" aria-hidden="true" />
                                </span>
                                <span className="min-w-0">
                                  <span className="block font-display text-sm font-extrabold">
                                    {item.titulo}
                                  </span>
                                  <span
                                    className={`block text-xs ${
                                      ativo ? 'text-sand' : 'text-fg-muted'
                                    }`}
                                  >
                                    {item.subtitulo}
                                  </span>
                                </span>
                              </motion.button>
                            );
                          })}
                        </div>

                        {/* Jornada + Botão Mínimo-Hora Aprendiz perfeitamente alinhados */}
                        <div className="mt-4 grid grid-cols-1 items-end gap-3 sm:grid-cols-2">
                          <div>
                            <label
                              htmlFor="campo-jornada"
                              className="block text-sm font-extrabold text-fg"
                            >
                              Jornada semanal
                            </label>
                            <select
                              id="campo-jornada"
                              {...register('jornada', {
                                onChange: () => notificarAlteracaoCampo(['salario', 'horas']),
                              })}
                              className="campo-tactile mt-1.5"
                            >
                              <option value="20h">20h semanais (4h/dia · 100h/mês)</option>
                              <option value="24h">24h semanais (120h/mês)</option>
                              <option value="30h">30h semanais (6h/dia · 150h/mês)</option>
                              <option value="36h">36h semanais (180h/mês)</option>
                              <option value="40h">40h semanais (200h/mês)</option>
                              <option value="44h">44h semanais (220h/mês)</option>
                            </select>
                          </div>

                          <div>
                            <span className="block text-sm font-extrabold text-fg">
                              Salário mínimo-hora
                            </span>
                            <motion.button
                              type="button"
                              whileHover={prefereMenosMovimento ? undefined : { y: -1 }}
                              whileTap={prefereMenosMovimento ? undefined : { scale: 0.97 }}
                              onClick={aplicarSalarioMinimoHoraAprendiz}
                              className="btn-secundario mt-1.5 !min-h-[44px] w-full text-xs"
                            >
                              <Clock className="h-4 w-4 shrink-0 text-olive" aria-hidden="true" />
                              <span>
                                Aplicar piso ({valores.jornada} ={' '}
                                {formatarCentavos(referenciaAprendiz.salarioProporcionalCentavos)})
                              </span>
                            </motion.button>
                          </div>
                        </div>

                        {/* Salário Base + Base INSS recolhível para não confundir */}
                        <div className="mt-4 space-y-3">
                          <div>
                            <label
                              htmlFor="campo-salario-base"
                              className="block text-sm font-extrabold text-fg"
                            >
                              Salário bruto mensal (na carteira)
                            </label>
                            <div className="grupo-moeda-tactile mt-1.5">
                              <span className="flex h-full items-center border-r border-border-input bg-olive px-3.5 font-display text-sm font-extrabold text-sand">
                                R$
                              </span>
                              <input
                                id="campo-salario-base"
                                type="text"
                                inputMode="numeric"
                                enterKeyHint="next"
                                placeholder="0,00"
                                aria-invalid={Boolean(errors.salarioBase)}
                                aria-describedby={errors.salarioBase ? 'erro-salario' : undefined}
                                {...register('salarioBase')}
                                onChange={(e) => {
                                  const mascarado = aplicarMascaraMoeda(e.target.value);
                                  setValue('salarioBase', mascarado, { shouldValidate: true });
                                  setCenarioAtivo(null);
                                  if (!baseInssEditadaManualmente) {
                                    setValue('baseInss', mascarado, { shouldValidate: true });
                                    setBaseInssPersonalizada(false);
                                  }
                                  notificarAlteracaoCampo(['salario']);
                                }}
                                className="tabular-nums h-full w-full bg-transparent px-3.5 font-display text-lg font-extrabold text-fg focus:outline-none"
                              />
                            </div>
                            {errors.salarioBase && (
                              <p
                                id="erro-salario"
                                role="alert"
                                aria-live="polite"
                                className="mt-1.5 text-xs font-bold text-status-error"
                              >
                                {errors.salarioBase.message}
                              </p>
                            )}
                          </div>

                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setMostrarBaseInssAvancada((v) => !v)}
                                aria-expanded={mostrarBaseInssAvancada}
                                className="cursor-pointer bg-transparent p-0 text-xs font-bold text-olive underline underline-offset-4 hover:text-bronze"
                              >
                                {mostrarBaseInssAvancada
                                  ? 'Ocultar Base do INSS separada'
                                  : 'A Base do INSS do seu holerite é diferente do salário? (opcional)'}
                              </button>
                              <AjudaCampo
                                titulo="Base do INSS"
                                texto="É o valor sobre o qual o INSS é descontado. Normalmente é igual ao salário bruto; só altere se o seu holerite mostrar uma coluna Base INSS diferente."
                              />
                            </div>

                            <AnimatePresence initial={false}>
                              {(mostrarBaseInssAvancada || baseInssPersonalizada) && (
                                <motion.div
                                  initial={prefereMenosMovimento ? false : { opacity: 0, height: 0 }}
                                  animate={{ opacity: 1, height: 'auto' }}
                                  exit={{ opacity: 0, height: 0 }}
                                  className="mt-2.5 overflow-hidden rounded-xl border border-border bg-surface-subtle/60 p-3"
                                >
                                  <div className="flex items-baseline justify-between gap-2">
                                    <label
                                      htmlFor="campo-base-inss"
                                      className="block text-xs font-extrabold text-fg"
                                    >
                                      Base do INSS informada
                                    </label>
                                    {valores.baseInss !== valores.salarioBase && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setBaseInssPersonalizada(false);
                                          setBaseInssEditadaManualmente(false);
                                          setValue('baseInss', valores.salarioBase, {
                                            shouldValidate: true,
                                          });
                                          notificarAlteracaoCampo(['inss']);
                                        }}
                                        className="cursor-pointer rounded-md border border-bronze/50 bg-sand-soft px-2 py-0.5 text-xs font-bold text-olive hover:bg-sand"
                                      >
                                        Igualar ao salário
                                      </button>
                                    )}
                                  </div>
                                  <div className="grupo-moeda-tactile mt-1.5 max-w-xs">
                                    <span className="flex h-full items-center border-r border-border-input bg-surface-subtle px-3 font-display text-sm font-extrabold text-fg">
                                      R$
                                    </span>
                                    <input
                                      id="campo-base-inss"
                                      type="text"
                                      inputMode="numeric"
                                      placeholder="0,00"
                                      aria-invalid={Boolean(errors.baseInss)}
                                      aria-describedby={
                                        errors.baseInss ? 'erro-base-inss' : undefined
                                      }
                                      {...register('baseInss')}
                                      onChange={(e) => {
                                        const mascarado = aplicarMascaraMoeda(e.target.value);
                                        setBaseInssEditadaManualmente(true);
                                        setBaseInssPersonalizada(mascarado !== valores.salarioBase);
                                        setCenarioAtivo(null);
                                        setValue('baseInss', mascarado, { shouldValidate: true });
                                        notificarAlteracaoCampo(['inss']);
                                      }}
                                      className="tabular-nums h-full w-full bg-transparent px-3 font-display text-base font-extrabold text-fg focus:outline-none"
                                    />
                                  </div>
                                  {errors.baseInss && (
                                    <p
                                      id="erro-base-inss"
                                      role="alert"
                                      aria-live="polite"
                                      className="mt-1.5 text-xs font-bold text-status-error"
                                    >
                                      {errors.baseInss.message}
                                    </p>
                                  )}
                                </motion.div>
                              )}
                            </AnimatePresence>
                          </div>
                        </div>

                        {/* Unidades do Contrato em linguagem clara */}
                        <div className="mt-4 rounded-xl border border-border bg-surface-subtle/70 p-3">
                          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-olive">
                            <Calculator className="h-3.5 w-3.5 text-bronze" aria-hidden="true" />
                            <span>Quanto vale cada parte do seu salário</span>
                          </span>
                          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                            <div className="rounded-lg border border-border bg-surface p-2">
                              <span className="block text-[11px] font-bold text-fg-muted">
                                Por dia (÷ 30)
                              </span>
                              <span className="tabular-nums mt-0.5 block font-display text-sm font-extrabold text-fg">
                                {formatarCentavos(metricasUnidadesContrato.valorDiaCentavos)}
                              </span>
                            </div>
                            <div className="rounded-lg border border-border bg-surface p-2">
                              <span className="block text-[11px] font-bold text-fg-muted">
                                Por hora (÷ {metricasUnidadesContrato.divisorHoras}h)
                              </span>
                              <span className="tabular-nums mt-0.5 block font-display text-sm font-extrabold text-fg">
                                {formatarCentavos(metricasUnidadesContrato.valorHoraCentavos)}
                              </span>
                            </div>
                            <div className="rounded-lg border border-border bg-surface p-2">
                              <span className="block text-[11px] font-bold text-fg-muted">
                                Por mês no 13º (1/12)
                              </span>
                              <span className="tabular-nums mt-0.5 block font-display text-sm font-extrabold text-fg">
                                {formatarCentavos(metricasUnidadesContrato.valorAvoCentavos)}
                              </span>
                            </div>
                            <div className="rounded-lg border border-sand bg-sand-tint p-2">
                              <span className="block text-[11px] font-extrabold text-olive">
                                FGTS empresa ({metricasUnidadesContrato.aliquotaFgtsTexto})
                              </span>
                              <span className="tabular-nums mt-0.5 block font-display text-sm font-extrabold text-olive">
                                {formatarCentavos(metricasUnidadesContrato.fgtsMensalCentavos)}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Horas extras e DSR (somente na Folha) */}
                        {valores.modo === 'folha' && (
                          <div className="mt-3 rounded-xl border border-border bg-surface">
                            <button
                              type="button"
                              onClick={() => setMostrarHorasExtras((v) => !v)}
                              aria-expanded={mostrarHorasExtras}
                              className="flex w-full cursor-pointer items-center justify-between px-3.5 py-2.5 text-left text-xs font-extrabold text-olive"
                            >
                              <span className="inline-flex items-center gap-2">
                                <Clock className="h-3.5 w-3.5 text-bronze" aria-hidden="true" />
                                <span>Horas extras, noturno, insalubridade e periculosidade</span>
                              </span>
                              <ChevronDown
                                className={`h-4 w-4 transition-transform ${
                                  mostrarHorasExtras ? 'rotate-180' : ''
                                }`}
                                aria-hidden="true"
                              />
                            </button>
                            <AnimatePresence initial={false}>
                              {mostrarHorasExtras && (
                                <motion.div
                                  initial={prefereMenosMovimento ? false : { opacity: 0, height: 0 }}
                                  animate={{ opacity: 1, height: 'auto' }}
                                  exit={{ opacity: 0, height: 0 }}
                                  className="overflow-hidden border-t border-border px-3.5 py-3"
                                >
                                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                                    <div>
                                      <label
                                        htmlFor="campo-he-50"
                                        className="block text-xs font-bold text-fg"
                                      >
                                        Extras 50% (h)
                                      </label>
                                      <input
                                        id="campo-he-50"
                                        type="number"
                                        min={0}
                                        max={120}
                                        step="0.5"
                                        {...register('horasExtras50', {
                                          valueAsNumber: true,
                                          onChange: () => notificarAlteracaoCampo(['horas']),
                                        })}
                                        className="campo-tactile tabular-nums mt-1 !min-h-[38px] text-sm"
                                      />
                                    </div>
                                    <div>
                                      <label
                                        htmlFor="campo-he-100"
                                        className="block text-xs font-bold text-fg"
                                      >
                                        Extras 100% (h)
                                      </label>
                                      <input
                                        id="campo-he-100"
                                        type="number"
                                        min={0}
                                        max={120}
                                        step="0.5"
                                        {...register('horasExtras100', {
                                          valueAsNumber: true,
                                          onChange: () => notificarAlteracaoCampo(['horas']),
                                        })}
                                        className="campo-tactile tabular-nums mt-1 !min-h-[38px] text-sm"
                                      />
                                    </div>
                                    <div>
                                      <label
                                        htmlFor="campo-dias-uteis-dsr"
                                        className="block text-xs font-bold text-fg"
                                      >
                                        Dias úteis mês
                                      </label>
                                      <input
                                        id="campo-dias-uteis-dsr"
                                        type="number"
                                        min={1}
                                        max={31}
                                        {...register('diasUteisMes', {
                                          valueAsNumber: true,
                                          onChange: () => notificarAlteracaoCampo(['horas']),
                                        })}
                                        className="campo-tactile tabular-nums mt-1 !min-h-[38px] text-sm"
                                      />
                                    </div>
                                    <div>
                                      <label
                                        htmlFor="campo-domingos-dsr"
                                        className="block text-xs font-bold text-fg"
                                      >
                                        Dom./feriados
                                      </label>
                                      <input
                                        id="campo-domingos-dsr"
                                        type="number"
                                        min={0}
                                        max={15}
                                        {...register('domingosFeriadosMes', {
                                          valueAsNumber: true,
                                          onChange: () => notificarAlteracaoCampo(['horas']),
                                        })}
                                        className="campo-tactile tabular-nums mt-1 !min-h-[38px] text-sm"
                                      />
                                    </div>
                                  </div>

                                  <div className="mt-3 grid grid-cols-1 gap-3 border-t border-border/70 pt-3 sm:grid-cols-3 sm:items-end">
                                    <div>
                                      <label
                                        htmlFor="campo-horas-noturnas"
                                        className="block text-xs font-bold text-fg"
                                      >
                                        Horas noturnas (22h às 5h)
                                      </label>
                                      <input
                                        id="campo-horas-noturnas"
                                        type="number"
                                        min={0}
                                        max={300}
                                        step="0.5"
                                        {...register('horasNoturnas', {
                                          valueAsNumber: true,
                                          onChange: () => notificarAlteracaoCampo(['horas']),
                                        })}
                                        className="campo-tactile tabular-nums mt-1 !min-h-[38px] text-sm"
                                      />
                                    </div>

                                    <div>
                                      <label
                                        htmlFor="campo-insalubridade"
                                        className="block text-xs font-bold text-fg"
                                      >
                                        Insalubridade (sobre o mínimo)
                                      </label>
                                      <select
                                        id="campo-insalubridade"
                                        value={valores.adicionalInsalubridadePercentual ?? 0}
                                        onChange={(e) => {
                                          setValue(
                                            'adicionalInsalubridadePercentual',
                                            Number(e.target.value) as 0 | 10 | 20 | 40
                                          );
                                          notificarAlteracaoCampo(['salario']);
                                        }}
                                        className="campo-tactile mt-1 !min-h-[38px] text-sm"
                                      >
                                        <option value={0}>Não se aplica (0%)</option>
                                        <option value={10}>Grau mínimo (10%)</option>
                                        <option value={20}>Grau médio (20%)</option>
                                        <option value={40}>Grau máximo (40%)</option>
                                      </select>
                                    </div>

                                    <label className="flex min-h-[38px] cursor-pointer items-center gap-2 rounded-lg border border-border-input bg-surface-subtle px-3 py-1.5 text-xs font-extrabold text-fg transition-colors hover:border-bronze">
                                      <input
                                        type="checkbox"
                                        checked={Boolean(valores.adicionalPericulosidade)}
                                        onChange={(e) => {
                                          setValue('adicionalPericulosidade', e.target.checked);
                                          notificarAlteracaoCampo(['salario']);
                                        }}
                                        className="h-4 w-4 accent-olive"
                                      />
                                      <span>Periculosidade (30%)</span>
                                    </label>
                                  </div>
                                </motion.div>
                              )}
                            </AnimatePresence>
                          </div>
                        )}
                      </section>

                      {/* Seção 2: Datas e Regras do Modo */}
                      <section aria-labelledby="titulo-secao-2" className="border-t border-border pt-5">
                        <div className="flex items-center gap-2.5 border-b border-border pb-2.5">
                          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-bronze font-display text-xs font-extrabold text-white">
                            2
                          </span>
                          <h2
                            id="titulo-secao-2"
                            className="font-display text-base font-extrabold text-fg sm:text-lg"
                          >
                            Datas e parâmetros do cálculo
                          </h2>
                        </div>

                        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                          <div>
                            <label
                              htmlFor="campo-data-admissao"
                              className="block text-sm font-extrabold text-fg"
                            >
                              Data de admissão
                            </label>
                            <input
                              id="campo-data-admissao"
                              type="text"
                              inputMode="numeric"
                              placeholder="DD/MM/AAAA"
                              aria-invalid={Boolean(errors.dataAdmissao)}
                              aria-describedby={errors.dataAdmissao ? 'erro-admissao' : undefined}
                              {...regAdmissao}
                              ref={(el) => {
                                regAdmissao.ref(el);
                                campoAdmissaoRef.current = el;
                              }}
                              onChange={(e) => {
                                const mascarada = aplicarMascaraData(e.target.value);
                                setValue('dataAdmissao', mascarada, { shouldValidate: true });
                                const dt = parseData(mascarada);
                                if (dt && valores.modo === 'decimo_terceiro') {
                                  const avosAuto = calcularAvosNoAno(
                                    dt,
                                    { dia: 31, mes: 12, ano: anoTabelaAtual },
                                    anoTabelaAtual
                                  );
                                  if (avosAuto >= 1) {
                                    setValue('mesesDecimoTerceiro', avosAuto);
                                  }
                                }
                                notificarAlteracaoCampo(['datas']);
                              }}
                              className="campo-tactile tabular-nums mt-1.5"
                            />
                            {errors.dataAdmissao && (
                              <p
                                id="erro-admissao"
                                role="alert"
                                aria-live="polite"
                                className="mt-1.5 text-xs font-bold text-status-error"
                              >
                                {errors.dataAdmissao.message}
                              </p>
                            )}
                          </div>

                          {valores.modo === 'folha' && (
                            <div>
                              <label
                                htmlFor="campo-dias-folha"
                                className="block text-sm font-extrabold text-fg"
                              >
                                Dias trabalhados no mês
                              </label>
                              <input
                                id="campo-dias-folha"
                                type="number"
                                min={1}
                                max={30}
                                {...register('diasTrabalhadosFolha', {
                                  valueAsNumber: true,
                                  onChange: () => notificarAlteracaoCampo(['datas']),
                                })}
                                className="campo-tactile tabular-nums mt-1.5"
                              />
                              {errors.diasTrabalhadosFolha && (
                                <p role="alert" className="mt-1.5 text-xs font-bold text-status-error">
                                  {errors.diasTrabalhadosFolha.message}
                                </p>
                              )}
                            </div>
                          )}

                          {valores.modo === 'decimo_terceiro' && (
                            <div>
                              <label
                                htmlFor="campo-meses-13"
                                className="block text-sm font-extrabold text-fg"
                              >
                                Meses trabalhados no ano (15 dias ou mais)
                              </label>
                              <input
                                id="campo-meses-13"
                                type="number"
                                min={1}
                                max={12}
                                {...register('mesesDecimoTerceiro', {
                                  valueAsNumber: true,
                                  onChange: () => notificarAlteracaoCampo(['datas']),
                                })}
                                className="campo-tactile tabular-nums mt-1.5"
                              />
                              {errors.mesesDecimoTerceiro && (
                                <p role="alert" className="mt-1.5 text-xs font-bold text-status-error">
                                  {errors.mesesDecimoTerceiro.message}
                                </p>
                              )}
                            </div>
                          )}

                          {valores.modo === 'ferias' && (
                            <>
                              <div>
                                <label
                                  htmlFor="campo-dias-ferias"
                                  className="block text-sm font-extrabold text-fg"
                                >
                                  Dias de descanso (10 a 30)
                                </label>
                                <input
                                  id="campo-dias-ferias"
                                  type="number"
                                  min={10}
                                  max={30}
                                  {...register('diasFerias', {
                                    valueAsNumber: true,
                                    onChange: () => notificarAlteracaoCampo(['datas', 'verbas']),
                                  })}
                                  className="campo-tactile tabular-nums mt-1.5"
                                />
                              </div>

                              <div>
                                <label
                                  htmlFor="campo-faltas-ferias"
                                  className="block text-sm font-extrabold text-fg"
                                >
                                  Faltas injustificadas no período (art. 130)
                                </label>
                                <input
                                  id="campo-faltas-ferias"
                                  type="number"
                                  min={0}
                                  max={60}
                                  {...register('faltasInjustificadas', {
                                    valueAsNumber: true,
                                    onChange: () => notificarAlteracaoCampo(['datas', 'verbas']),
                                  })}
                                  className="campo-tactile tabular-nums mt-1.5"
                                />
                              </div>
                            </>
                          )}

                          {valores.modo === 'rescisao' && (
                            <div>
                              <label
                                htmlFor="campo-data-saida"
                                className="block text-sm font-extrabold text-fg"
                              >
                                Data de saída
                              </label>
                              <input
                                id="campo-data-saida"
                                type="text"
                                inputMode="numeric"
                                placeholder="DD/MM/AAAA"
                                aria-invalid={Boolean(errors.dataSaida)}
                                aria-describedby={errors.dataSaida ? 'erro-saida' : undefined}
                                {...register('dataSaida')}
                                onChange={(e) => {
                                  setValue('dataSaida', aplicarMascaraData(e.target.value), {
                                    shouldValidate: true,
                                  });
                                  notificarAlteracaoCampo(['datas']);
                                }}
                                className="campo-tactile tabular-nums mt-1.5"
                              />
                              {errors.dataSaida && (
                                <p
                                  id="erro-saida"
                                  role="alert"
                                  className="mt-1.5 text-xs font-bold text-status-error"
                                >
                                  {errors.dataSaida.message}
                                </p>
                              )}
                            </div>
                          )}
                        </div>

                        {valores.modo === 'ferias' && (
                          <div className="mt-4 space-y-3 rounded-xl border border-border bg-surface-subtle p-4">
                            <div className="flex items-center justify-between gap-3">
                              <div>
                                <span id="label-abono-ferias" className="block text-sm font-bold text-fg">
                                  Vender 1/3 das férias (Abono pecuniário · 10 dias)
                                </span>
                                <span className="text-xs text-fg-muted">
                                  20 dias de descanso + 10 dias vendidos sem desconto de INSS ou IRRF.
                                </span>
                              </div>
                              <Interruptor
                                id="switch-abono-ferias"
                                ariaLabelledBy="label-abono-ferias"
                                ativo={Boolean(valores.venderAbonoPecuniario)}
                                onAlternar={(v) => {
                                  setValue('venderAbonoPecuniario', v);
                                  if (v && (valores.diasFerias ?? 30) > 20) {
                                    setValue('diasFerias', 20);
                                  } else if (!v && (valores.diasFerias ?? 20) === 20) {
                                    setValue('diasFerias', 30);
                                  }
                                  notificarAlteracaoCampo(['verbas']);
                                }}
                              />
                            </div>

                            <div className="flex items-center justify-between gap-3 border-t border-border pt-3">
                              <div>
                                <span id="label-adiantar-13" className="block text-sm font-bold text-fg">
                                  Adiantar 1ª parcela do 13º nas férias (50%)
                                </span>
                                <span className="text-xs text-fg-muted">
                                  Valor pago junto às férias sem descontos nesta saída.
                                </span>
                              </div>
                              <Interruptor
                                id="switch-adiantar-13"
                                ariaLabelledBy="label-adiantar-13"
                                ativo={Boolean(valores.adiantarPrimeiraParcela13)}
                                onAlternar={(v) => {
                                  setValue('adiantarPrimeiraParcela13', v);
                                  notificarAlteracaoCampo(['verbas']);
                                }}
                              />
                            </div>
                          </div>
                        )}

                        {valores.modo === 'rescisao' && (
                          <div className="mt-4 space-y-3 rounded-xl border border-border bg-surface-subtle p-4">
                            <div>
                              <label
                                htmlFor="campo-modalidade"
                                className="block text-sm font-extrabold text-fg"
                              >
                                Modalidade da rescisão
                              </label>
                              <select
                                id="campo-modalidade"
                                {...register('modalidadeRescisao', {
                                  onChange: () => notificarAlteracaoCampo(['verbas']),
                                })}
                                className="campo-tactile mt-1.5"
                              >
                                {Object.entries(ROTULOS_MODALIDADE).map(([valor, texto]) => (
                                  <option key={valor} value={valor}>
                                    {texto}
                                  </option>
                                ))}
                              </select>
                            </div>

                            {valores.modalidadeRescisao === 'termino_contrato' && (
                              <div className="space-y-3 pt-1">
                                <div className="flex items-center justify-between gap-3">
                                  <span
                                    id="label-encerrado-antes"
                                    className="text-sm font-bold text-fg"
                                  >
                                    Contrato encerrado antes do prazo pela empresa
                                  </span>
                                  <Interruptor
                                    id="switch-encerrado-antes"
                                    ariaLabelledBy="label-encerrado-antes"
                                    ativo={valores.encerradoAntesDoPrazo}
                                    onAlternar={(v) => {
                                      setValue('encerradoAntesDoPrazo', v);
                                      notificarAlteracaoCampo(['verbas']);
                                    }}
                                  />
                                </div>

                                {valores.encerradoAntesDoPrazo && (
                                  <div>
                                    <label
                                      htmlFor="campo-data-fim-prevista"
                                      className="block text-sm font-extrabold text-fg"
                                    >
                                      Data final prevista do contrato
                                    </label>
                                    <input
                                      id="campo-data-fim-prevista"
                                      type="text"
                                      inputMode="numeric"
                                      placeholder="DD/MM/AAAA"
                                      aria-invalid={Boolean(errors.dataFimPrevistaContrato)}
                                      value={valores.dataFimPrevistaContrato ?? ''}
                                      onChange={(e) => {
                                        setValue(
                                          'dataFimPrevistaContrato',
                                          aplicarMascaraData(e.target.value),
                                          { shouldValidate: true }
                                        );
                                        notificarAlteracaoCampo(['datas', 'verbas']);
                                      }}
                                      className="campo-tactile tabular-nums mt-1.5 max-w-xs"
                                    />
                                    {errors.dataFimPrevistaContrato && (
                                      <p role="alert" className="mt-1.5 text-xs font-bold text-status-error">
                                        {errors.dataFimPrevistaContrato.message}
                                      </p>
                                    )}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        )}
                      </section>

                      {/* Seção 3: Transporte (Passes/mês) & Ticket (PAT) */}
                      {valores.modo !== 'decimo_terceiro' && valores.modo !== 'ferias' && (
                        <section aria-labelledby="titulo-secao-3" className="border-t border-border pt-5">
                          <div className="flex items-center gap-2.5 border-b border-border pb-2.5">
                            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-sand font-display text-xs font-extrabold text-olive">
                              3
                            </span>
                            <h2
                              id="titulo-secao-3"
                              className="font-display text-base font-extrabold text-fg sm:text-lg"
                            >
                              Transporte (passes no mês) e Ticket alimentação
                            </h2>
                          </div>

                          {/* Bloco Vale-Transporte */}
                          <div className="mt-4 rounded-xl border border-border bg-surface-subtle/60 p-4">
                            <div className="flex items-center justify-between gap-3">
                              <div className="flex items-start gap-2.5">
                                <Bus className="mt-0.5 h-4 w-4 shrink-0 text-olive" aria-hidden="true" />
                                <div>
                                  <span
                                    id="label-switch-vt"
                                    className="block text-sm font-extrabold text-fg"
                                  >
                                    Vale-transporte (passes no mês)
                                  </span>
                                  <span className="text-xs text-fg-muted">
                                    Calcula a quantidade de passes no mês e limita o desconto a 6% do salário.
                                  </span>
                                </div>
                              </div>
                              <Interruptor
                                id="switch-vale-transporte"
                                ariaLabelledBy="label-switch-vt"
                                ativo={valores.valeTransporteAtivo}
                                onAlternar={(v) => {
                                  setValue('valeTransporteAtivo', v);
                                  notificarAlteracaoCampo(['vt']);
                                }}
                              />
                            </div>

                            {valores.valeTransporteAtivo && (
                              <div className="mt-4 space-y-3 border-t border-border pt-3.5">
                                <div className="flex flex-wrap gap-2">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setValue('vtModoCalculo', 'passes');
                                      notificarAlteracaoCampo(['vt']);
                                    }}
                                    className={`cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors ${
                                      (valores.vtModoCalculo ?? 'passes') === 'passes'
                                        ? 'border-olive bg-olive text-white'
                                        : 'border-border bg-surface text-fg-muted hover:bg-sand-soft'
                                    }`}
                                  >
                                    Calcular por passes no mês
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setValue('vtModoCalculo', 'valor');
                                      notificarAlteracaoCampo(['vt']);
                                    }}
                                    className={`cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors ${
                                      valores.vtModoCalculo === 'valor'
                                        ? 'border-olive bg-olive text-white'
                                        : 'border-border bg-surface text-fg-muted hover:bg-sand-soft'
                                    }`}
                                  >
                                    Informar valor total mensal
                                  </button>
                                </div>

                                {(valores.vtModoCalculo ?? 'passes') === 'passes' ? (
                                  <>
                                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                                      <div>
                                        <label
                                          htmlFor="campo-vt-tarifa"
                                          className="block text-xs font-bold text-fg"
                                        >
                                          Tarifa da passagem
                                        </label>
                                        <div className="grupo-moeda-tactile mt-1">
                                          <span className="flex h-full items-center border-r border-border-input bg-surface-subtle px-2.5 text-xs font-extrabold text-fg">
                                            R$
                                          </span>
                                          <input
                                            id="campo-vt-tarifa"
                                            type="text"
                                            inputMode="numeric"
                                            placeholder="4,00"
                                            value={valores.vtTarifa ?? ''}
                                            onChange={(e) => {
                                              setValue('vtTarifa', aplicarMascaraMoeda(e.target.value), {
                                                shouldValidate: true,
                                              });
                                              notificarAlteracaoCampo(['vt']);
                                            }}
                                            className="tabular-nums h-full w-full bg-transparent px-2.5 text-sm font-bold text-fg focus:outline-none"
                                          />
                                        </div>
                                        {errors.vtTarifa && (
                                          <p role="alert" className="mt-1 text-xs font-bold text-status-error">
                                            {errors.vtTarifa.message}
                                          </p>
                                        )}
                                      </div>

                                      <div>
                                        <label
                                          htmlFor="campo-vt-passes-dia"
                                          className="block text-xs font-bold text-fg"
                                        >
                                          Passes por dia
                                        </label>
                                        <input
                                          id="campo-vt-passes-dia"
                                          type="number"
                                          min={1}
                                          max={12}
                                          {...register('vtPassesPorDia', {
                                            valueAsNumber: true,
                                            onChange: () => notificarAlteracaoCampo(['vt']),
                                          })}
                                          className="campo-tactile tabular-nums mt-1 text-sm"
                                        />
                                      </div>

                                      <div>
                                        <label
                                          htmlFor="campo-vt-dias-uteis"
                                          className="block text-xs font-bold text-fg"
                                        >
                                          Dias úteis no mês
                                        </label>
                                        <input
                                          id="campo-vt-dias-uteis"
                                          type="number"
                                          min={1}
                                          max={31}
                                          {...register('vtDiasUteisMes', {
                                            valueAsNumber: true,
                                            onChange: () => notificarAlteracaoCampo(['vt']),
                                          })}
                                          className="campo-tactile tabular-nums mt-1 text-sm"
                                        />
                                      </div>
                                    </div>

                                    <div className="rounded-lg border border-sand bg-sand-tint px-3 py-2 text-xs font-bold text-olive">
                                      Total no mês: {previaPassesVt.totalPassesMes} passes · Recarga{' '}
                                      {formatarCentavos(previaPassesVt.valorTotalRecargaCentavos)}
                                    </div>
                                  </>
                                ) : (
                                  <div className="max-w-xs">
                                    <label
                                      htmlFor="campo-valor-vt"
                                      className="block text-xs font-bold text-fg"
                                    >
                                      Valor mensal fornecido
                                    </label>
                                    <div className="grupo-moeda-tactile mt-1">
                                      <span className="flex h-full items-center border-r border-border-input bg-olive px-3 text-xs font-extrabold text-sand">
                                        R$
                                      </span>
                                      <input
                                        id="campo-valor-vt"
                                        type="text"
                                        inputMode="numeric"
                                        placeholder="0,00"
                                        aria-invalid={Boolean(errors.valorValeTransporteMensal)}
                                        value={valores.valorValeTransporteMensal ?? ''}
                                        onChange={(e) => {
                                          setValue(
                                            'valorValeTransporteMensal',
                                            aplicarMascaraMoeda(e.target.value),
                                            { shouldValidate: true }
                                          );
                                          notificarAlteracaoCampo(['vt']);
                                        }}
                                        className="tabular-nums h-full w-full bg-transparent px-3 text-sm font-bold text-fg focus:outline-none"
                                      />
                                    </div>
                                    {errors.valorValeTransporteMensal && (
                                      <p role="alert" className="mt-1 text-xs font-bold text-status-error">
                                        {errors.valorValeTransporteMensal.message}
                                      </p>
                                    )}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>

                          {/* Bloco Ticket / Vale-Refeição / Alimentação (PAT) */}
                          {valores.modo === 'folha' && (
                            <div className="mt-3 rounded-xl border border-border bg-surface-subtle/60 p-4">
                              <div className="flex items-center justify-between gap-3">
                                <div className="flex items-start gap-2.5">
                                  <Utensils className="mt-0.5 h-4 w-4 shrink-0 text-bronze" aria-hidden="true" />
                                  <div>
                                    <div className="flex flex-wrap items-center gap-2">
                                      <span
                                        id="label-switch-ticket"
                                        className="text-sm font-extrabold text-fg"
                                      >
                                        Ticket (Vale-Refeição / Alimentação)
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() => setMostrarAjudaTicket((v) => !v)}
                                        className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-bronze/40 bg-sand-soft px-2 py-0.5 text-[11px] font-bold text-olive hover:bg-sand"
                                      >
                                        <HelpCircle className="h-3 w-3" aria-hidden="true" />
                                        <span>Como funciona?</span>
                                      </button>
                                    </div>
                                    <span className="text-xs text-fg-muted">
                                      Crédito por dia útil pelo PAT (desconto máximo legal de 20% do ticket).
                                    </span>
                                  </div>
                                </div>
                                <Interruptor
                                  id="switch-ticket"
                                  ariaLabelledBy="label-switch-ticket"
                                  ativo={Boolean(valores.ticketAtivo)}
                                  onAlternar={(v) => {
                                    setValue('ticketAtivo', v);
                                    notificarAlteracaoCampo(['ticket']);
                                  }}
                                />
                              </div>

                              <AnimatePresence initial={false}>
                                {mostrarAjudaTicket && (
                                  <motion.div
                                    initial={prefereMenosMovimento ? false : { opacity: 0, height: 0 }}
                                    animate={{ opacity: 1, height: 'auto' }}
                                    exit={{ opacity: 0, height: 0 }}
                                    className="mt-3 overflow-hidden rounded-lg border border-sand bg-sand-tint p-3 text-xs leading-relaxed text-fg"
                                  >
                                    <strong>Guia rápido do Ticket (VR / VA - PAT):</strong>
                                    <ul className="mt-1 list-inside list-disc space-y-1 text-fg-muted">
                                      <li>
                                        Não é obrigatório por lei federal, mas pode ser exigido pela
                                        Convenção Coletiva da categoria ou oferecido pela empresa.
                                      </li>
                                      <li>
                                        Pelo Programa de Alimentação do Trabalhador (PAT), a empresa
                                        pode descontar até <strong>20% do valor do benefício</strong>{' '}
                                        (muitas descontam menos ou R$ 1,00 simbólico).
                                      </li>
                                      <li>
                                        Não integra o salário (art. 457 § 2º CLT), então{' '}
                                        <strong>não desconta INSS e não altera FGTS/13º</strong>.
                                      </li>
                                    </ul>
                                  </motion.div>
                                )}
                              </AnimatePresence>

                              {valores.ticketAtivo && (
                                <div className="mt-4 space-y-3 border-t border-border pt-3.5">
                                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                                    <div>
                                      <label
                                        htmlFor="campo-ticket-diario"
                                        className="block text-xs font-bold text-fg"
                                      >
                                        Valor por dia
                                      </label>
                                      <div className="grupo-moeda-tactile mt-1">
                                        <span className="flex h-full items-center border-r border-border-input bg-surface-subtle px-2.5 text-xs font-extrabold text-fg">
                                          R$
                                        </span>
                                        <input
                                          id="campo-ticket-diario"
                                          type="text"
                                          inputMode="numeric"
                                          placeholder="25,00"
                                          value={valores.ticketValorDiario ?? ''}
                                          onChange={(e) => {
                                            setValue(
                                              'ticketValorDiario',
                                              aplicarMascaraMoeda(e.target.value)
                                            );
                                            notificarAlteracaoCampo(['ticket']);
                                          }}
                                          className="tabular-nums h-full w-full bg-transparent px-2.5 text-sm font-bold text-fg focus:outline-none"
                                        />
                                      </div>
                                    </div>

                                    <div>
                                      <label
                                        htmlFor="campo-ticket-dias"
                                        className="block text-xs font-bold text-fg"
                                      >
                                        Dias úteis no mês
                                      </label>
                                      <input
                                        id="campo-ticket-dias"
                                        type="number"
                                        min={1}
                                        max={31}
                                        {...register('ticketDiasUteisMes', {
                                          valueAsNumber: true,
                                          onChange: () => notificarAlteracaoCampo(['ticket']),
                                        })}
                                        className="campo-tactile tabular-nums mt-1 text-sm"
                                      />
                                    </div>

                                    <div>
                                      <label
                                        htmlFor="campo-ticket-desc"
                                        className="block text-xs font-bold text-fg"
                                      >
                                        Desconto PAT (0% a 20%)
                                      </label>
                                      <input
                                        id="campo-ticket-desc"
                                        type="number"
                                        min={0}
                                        max={20}
                                        step={1}
                                        {...register('ticketPercentualDesconto', {
                                          valueAsNumber: true,
                                          onChange: () => notificarAlteracaoCampo(['ticket']),
                                        })}
                                        className="campo-tactile tabular-nums mt-1 text-sm"
                                      />
                                    </div>
                                  </div>

                                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-sand bg-sand-tint px-3 py-2 text-xs font-bold text-olive">
                                    <span>
                                      Crédito: {formatarCentavos(previaTicket.creditoTotalCentavos)} ·
                                      Desconto em folha:{' '}
                                      {formatarCentavos(previaTicket.descontoTrabalhadorCentavos)} ·
                                      Empresa paga:{' '}
                                      {formatarCentavos(previaTicket.custoEmpresaCentavos)}
                                    </span>
                                  </div>
                                </div>
                              )}
                            </div>
                          )}
                        </section>
                      )}

                      {/* Seção 4: Dependentes, Piso, Nome e Outros Descontos */}
                      <section aria-labelledby="titulo-secao-4" className="border-t border-border pt-5">
                        <div className="flex items-center gap-2.5 border-b border-border pb-2.5">
                          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-olive-soft font-display text-xs font-extrabold text-olive">
                            {valores.modo === 'decimo_terceiro' || valores.modo === 'ferias' ? '3' : '4'}
                          </span>
                          <h2
                            id="titulo-secao-4"
                            className="font-display text-base font-extrabold text-fg sm:text-lg"
                          >
                            Dependentes, identificação e outros descontos
                          </h2>
                        </div>

                        <div className="mt-4 grid grid-cols-1 items-end gap-3 sm:grid-cols-2">
                          <div>
                            <div className="flex min-h-[26px] items-center justify-between gap-2">
                              <label
                                htmlFor="campo-dependentes"
                                className="truncate text-sm font-extrabold text-fg"
                              >
                                Dependentes (IRRF)
                              </label>
                              <AjudaCampo
                                titulo="Dependentes"
                                texto="Filhos ou dependentes no Imposto de Renda. Quem ganha até R$ 5.000,00 já é isento de IRRF em 2026 mesmo com 0 dependentes."
                              />
                            </div>
                            <input
                              id="campo-dependentes"
                              type="number"
                              inputMode="numeric"
                              min={0}
                              max={30}
                              {...register('dependentes', {
                                valueAsNumber: true,
                                onChange: () => notificarAlteracaoCampo(['dependentes']),
                              })}
                              className="campo-tactile tabular-nums mt-1.5"
                            />
                          </div>

                          <div>
                            <div className="flex min-h-[26px] items-center justify-between gap-2">
                              <label
                                htmlFor="campo-piso-categoria"
                                className="truncate text-sm font-extrabold text-fg"
                              >
                                Piso da categoria
                              </label>
                              <AjudaCampo
                                titulo="Piso da categoria"
                                texto={`Só preencha se o sindicato da sua profissão definir um piso maior que o salário mínimo nacional (${formatarCentavos(parametros.salarioMinimoCentavos)}).`}
                              />
                            </div>
                            <div className="grupo-moeda-tactile mt-1.5">
                              <span className="flex h-full items-center border-r border-border-input bg-surface-subtle px-3 text-xs font-extrabold text-fg">
                                R$
                              </span>
                              <input
                                id="campo-piso-categoria"
                                type="text"
                                inputMode="numeric"
                                placeholder="Opcional (usa o mínimo)"
                                value={valores.pisoCategoria ?? ''}
                                onChange={(e) =>
                                  setValue('pisoCategoria', aplicarMascaraMoeda(e.target.value))
                                }
                                className="tabular-nums h-full w-full bg-transparent px-3 text-sm font-semibold text-fg focus:outline-none"
                              />
                            </div>
                          </div>

                          {valores.modo === 'rescisao' && (
                            <div>
                              <label
                                htmlFor="campo-saldo-fgts"
                                className="block text-sm font-extrabold text-fg"
                              >
                                Saldo acumulado do FGTS{' '}
                                <span className="font-normal text-fg-muted">(opcional)</span>
                              </label>
                              <div className="grupo-moeda-tactile mt-1.5">
                                <span className="flex h-full items-center border-r border-border-input bg-surface-subtle px-3 text-xs font-extrabold text-fg">
                                  R$
                                </span>
                                <input
                                  id="campo-saldo-fgts"
                                  type="text"
                                  inputMode="numeric"
                                  placeholder="Em branco estima pelos meses"
                                  value={valores.saldoFgtsInformado ?? ''}
                                  onChange={(e) => {
                                    setValue(
                                      'saldoFgtsInformado',
                                      aplicarMascaraMoeda(e.target.value)
                                    );
                                    notificarAlteracaoCampo(['verbas']);
                                  }}
                                  className="tabular-nums h-full w-full bg-transparent px-3 text-sm font-semibold text-fg focus:outline-none"
                                />
                              </div>
                            </div>
                          )}

                          <div>
                            <label htmlFor="campo-nome" className="block text-sm font-extrabold text-fg">
                              Nome do trabalhador{' '}
                              <span className="font-normal text-fg-muted">(para o PDF)</span>
                            </label>
                            <input
                              id="campo-nome"
                              type="text"
                              placeholder="Opcional"
                              {...register('nome')}
                              className="campo-tactile mt-1.5"
                            />
                          </div>
                        </div>

                        <div className="mt-4 space-y-2.5 border-t border-border pt-4">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-sm font-extrabold text-fg">
                              Outros descontos{' '}
                              <span className="text-xs font-normal text-fg-muted">(opcional)</span>
                            </span>
                            <button
                              type="button"
                              onClick={() => adicionarDesconto({ descricao: '', valor: '' })}
                              className="btn-superficie !min-h-[36px] !px-3 !py-1 text-xs"
                            >
                              <Plus className="h-3.5 w-3.5 text-bronze" aria-hidden="true" />
                              <span>Adicionar desconto</span>
                            </button>
                          </div>

                          {camposDescontos.length > 0 && (
                            <div className="space-y-2">
                              <AnimatePresence initial={false}>
                                {camposDescontos.map((campo, idx) => (
                                  <motion.div
                                    key={campo.id}
                                    initial={prefereMenosMovimento ? false : { opacity: 0, y: -6 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={{ opacity: 0, y: -6 }}
                                    transition={{ duration: 0.16 }}
                                    className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_140px_auto]"
                                  >
                                    <input
                                      type="text"
                                      placeholder="Descrição (ex.: Adiantamento, Convênio)"
                                      aria-label={`Descrição do desconto ${idx + 1}`}
                                      {...register(`outrosDescontos.${idx}.descricao`)}
                                      className="campo-tactile !min-h-[40px] text-xs"
                                    />
                                    <div className="grupo-moeda-tactile !min-h-[40px]">
                                      <span className="flex h-full items-center border-r border-border-input bg-surface-subtle px-2.5 text-xs font-extrabold text-fg">
                                        R$
                                      </span>
                                      <input
                                        type="text"
                                        inputMode="numeric"
                                        placeholder="0,00"
                                        aria-label={`Valor do desconto ${idx + 1}`}
                                        value={valores.outrosDescontos?.[idx]?.valor ?? ''}
                                        onChange={(e) => {
                                          setValue(
                                            `outrosDescontos.${idx}.valor`,
                                            aplicarMascaraMoeda(e.target.value)
                                          );
                                          notificarAlteracaoCampo(['descontos']);
                                        }}
                                        className="tabular-nums h-full w-full bg-transparent px-2.5 text-xs font-semibold text-fg focus:outline-none"
                                      />
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        removerDesconto(idx);
                                        notificarAlteracaoCampo(['descontos']);
                                      }}
                                      aria-label={`Remover desconto ${idx + 1}`}
                                      className="btn-superficie !min-h-[40px] !px-3 text-xs"
                                    >
                                      <Trash2 className="h-3.5 w-3.5 text-status-error" aria-hidden="true" />
                                      <span>Remover</span>
                                    </button>
                                  </motion.div>
                                ))}
                              </AnimatePresence>
                            </div>
                          )}
                        </div>
                      </section>

                      {/* Rodapé do Formulário */}
                      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
                        <button
                          type="button"
                          onClick={iniciarPreenchimentoManualLimpo}
                          className="btn-superficie text-xs font-bold"
                        >
                          Limpar formulário
                        </button>

                        <button type="submit" className="btn-principal text-sm">
                          <span>
                            {valores.modo === 'rescisao'
                              ? 'Revisar verbas da rescisão'
                              : 'Concluir cálculo'}
                          </span>
                          <ArrowRight className="h-4 w-4 text-sand" aria-hidden="true" />
                        </button>
                      </div>
                    </form>
                  </div>
                ) : (
                  <div className="cartao-identidade overflow-hidden">
                    <div className="faixa-paleta" aria-hidden="true" />
                    <div className="border-b border-border bg-surface-subtle px-5 py-4">
                      <h2 className="font-display text-lg font-extrabold text-fg">
                        Verbas da modalidade selecionada
                      </h2>
                      <p className="mt-0.5 text-xs font-medium text-fg-muted">
                        {ROTULOS_MODALIDADE[valores.modalidadeRescisao]}. As verbas obrigatórias vêm
                        ativadas e fixadas por lei.
                      </p>
                    </div>

                    <div className="divide-y divide-border">
                      {verbasEtapa2.map((verba) => {
                        const alternar = (checked: boolean) => {
                          if (verba.id === 'avisoPrevioIndenizado') {
                            setValue('avisoPrevioIndenizado', checked);
                          } else if (verba.id === 'descontarAvisoNaoTrabalhado') {
                            setValue('descontarAvisoNaoTrabalhado', checked);
                          } else if (verba.id === 'feriasVencidas') {
                            setValue('feriasVencidas', checked);
                            if (!checked) setValue('feriasVencidasEmDobro', false);
                          } else if (verba.id === 'feriasVencidasEmDobro') {
                            setValue('feriasVencidasEmDobro', checked);
                          }
                          notificarAlteracaoCampo(['verbas']);
                        };

                        const idRotulo = `rotulo-verba-${verba.id}`;

                        return (
                          <div
                            key={verba.id}
                            className="flex flex-wrap items-center justify-between gap-4 px-5 py-4"
                          >
                            <div className="max-w-md space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span id={idRotulo} className="text-sm font-extrabold text-fg">
                                  {verba.rotulo}
                                </span>
                                {verba.obrigatoria && (
                                  <span className="rounded-md border border-sand bg-sand-soft px-2 py-0.5 text-xs font-extrabold text-olive">
                                    Obrigatória
                                  </span>
                                )}
                              </div>
                              <p className="text-xs font-medium text-fg-muted">
                                {verba.descricaoCurta}
                              </p>
                              {verba.obrigatoria && verba.motivoBloqueio && (
                                <p className="text-xs font-bold text-olive">{verba.motivoBloqueio}</p>
                              )}
                            </div>

                            <div className="flex items-center gap-4">
                              <span className="tabular-nums font-display text-base font-extrabold text-fg">
                                {formatarCentavos(verba.valorPrevistoCentavos)}
                              </span>
                              <Interruptor
                                id={`switch-verba-${verba.id}`}
                                ariaLabelledBy={idRotulo}
                                ativo={verba.ativa}
                                desabilitado={verba.obrigatoria}
                                onAlternar={alternar}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-surface-subtle px-5 py-4">
                      <button
                        type="button"
                        onClick={() => dispatchFluxo({ type: 'VOLTAR_AOS_DADOS' })}
                        className="btn-superficie text-sm"
                      >
                        Voltar aos dados
                      </button>

                      <button
                        type="button"
                        onClick={() => void concluirCalculo()}
                        className="btn-principal text-sm"
                      >
                        <span>Concluir cálculo</span>
                        <ArrowRight className="h-4 w-4 text-sand" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                )}
                  </motion.div>
                </AnimatePresence>
              </div>

              {/* Coluna Direita: Holerite ao vivo sticky no desktop */}
              <div className="min-w-0 lg:sticky lg:top-20">
                <ResumoCalculoAoVivo
                  resultado={resultadoAoVivo}
                  modo={valores.modo}
                  subtituloHolerite={subtituloHolerite}
                  salarioVazio={salarioVazio}
                  etapa="editando"
                  camposAlterados={camposAlterados}
                  cicloDigitacao={cicloDigitacao}
                  direcaoAba={direcaoAba}
                  ancorado={holeriteAncorado}
                  onBaixarPdfRapido={baixarPdfAtual}
                />
              </div>
            </div>
          )}
        </div>
      </CalculatorShell>

      {/* Botão flutuante animado para voltar ao topo */}
      <AnimatePresence>
        {mostrarBotaoTopo && (
          <motion.button
            type="button"
            initial={prefereMenosMovimento ? false : { opacity: 0, y: 16, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.9 }}
            whileHover={prefereMenosMovimento ? undefined : { y: -2, scale: 1.05 }}
            whileTap={prefereMenosMovimento ? undefined : { scale: 0.92 }}
            transition={{ type: 'spring', stiffness: 360, damping: 24 }}
            onClick={() =>
              window.scrollTo({ top: 0, behavior: prefereMenosMovimento ? 'auto' : 'smooth' })
            }
            aria-label="Voltar ao topo"
            className="no-print fixed bottom-24 right-3 z-20 flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-sand bg-olive text-sand shadow-lg hover:bg-olive-deep lg:bottom-6 lg:right-6"
          >
            <ArrowUp className="h-5 w-5" aria-hidden="true" />
          </motion.button>
        )}
      </AnimatePresence>

      <footer className="no-print relative z-10 mt-auto border-t border-olive-deep/20 bg-olive py-4 text-white">
        <div className="mx-auto flex max-w-layout flex-wrap items-center justify-between gap-3 px-4 text-xs sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-sand" aria-hidden="true" />
            <span className="font-display font-extrabold text-white">
              Calculadora CLT · Parâmetros de {anoTabelaAtual}
              {parametros.tabelaProvisoria ? ' (provisório)' : ''}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setAnimacoesAtivas((v) => !v)}
            className="cursor-pointer rounded-lg border border-sand/35 bg-olive-deep/70 px-2.5 py-1 text-[11px] font-bold text-sand transition-colors hover:border-sand hover:text-white"
          >
            {animacoesAtivas ? 'Pausar animações' : 'Ativar animações'}
          </button>
        </div>
      </footer>

      <ModalComoCalculamos
        aberto={modalComoCalculamos}
        ano={anoTabelaAtual}
        onFechar={() => setModalComoCalculamos(false)}
      />

      <PainelHistorico
        aberto={historicoAberto}
        itens={itensHistorico}
        onFechar={() => setHistoricoAberto(false)}
        onRestaurar={(item, irParaEdicao) => {
          const salvo = item.valoresFormulario as unknown as ValoresFormulario;
          if (salvo && salvo.salarioBase) {
            reset({
              ...VALORES_BASE_PADRAO,
              ...salvo,
            });
            const diferente = salvo.baseInss !== salvo.salarioBase;
            setBaseInssPersonalizada(diferente);
            setBaseInssEditadaManualmente(diferente);
            setMostrarBaseInssAvancada(diferente);
            dispatchFluxo({ type: irParaEdicao ? 'EDITAR_DADOS' : 'CONCLUIR' });
          }
          setHistoricoAberto(false);
        }}
        onRemover={(id) => setItensHistorico(removerItemHistoricoLocal(id))}
        onLimparTudo={() => setItensHistorico(limparHistoricoLocal())}
      />
    </div>
  );
}
