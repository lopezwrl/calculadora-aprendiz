import { obterParametros, ParametrosAno } from '../config/parametros';
import { parseData } from './datas';
import { calcularHorasExtrasEDsr, HORAS_MENSAIS_POR_JORNADA } from './horas';
import { formatarCentavos } from './moeda';
import {
  calcularFgtsDeposito,
  calcularInssProgressivo,
  calcularIrrf,
  calcularPassesValeTransporte,
  calcularTicketAlimentacao,
  calcularValeTransporte,
} from './tributos';
import {
  AvisoCalculo,
  JornadaSemanal,
  LinhaResultado,
  OutroDescontoItem,
  ResultadoCalculo,
  TipoContrato,
} from './types';
import { validarSalarioPiso } from './validacao';

export interface FolhaInput {
  dataAdmissao: string;
  salarioBaseCentavos: number;
  baseInssCentavos?: number;
  diasTrabalhados?: number;
  tipoContrato?: TipoContrato;
  jornada?: JornadaSemanal | string;
  horasExtras50?: number;
  horasExtras100?: number;
  horasNoturnas?: number;
  adicionalInsalubridadePercentual?: 0 | 10 | 20 | 40;
  adicionalPericulosidade?: boolean;
  diasUteisMes?: number;
  domingosFeriadosMes?: number;
  valeTransporteAtivo?: boolean;
  valorValeTransporteMensalCentavos?: number;
  vtTarifaCentavos?: number;
  vtPassesPorDia?: number;
  vtDiasUteisMes?: number;
  ticketAtivo?: boolean;
  ticketValorDiarioCentavos?: number;
  ticketDiasUteisMes?: number;
  ticketPercentualDesconto?: number;
  dependentes?: number;
  outrosDescontos?: OutroDescontoItem[];
  pisoCategoriaCentavos?: number;
  parametros?: ParametrosAno;
}

export function calcularFolhaMensal(input: FolhaInput): ResultadoCalculo {
  const parametros = input.parametros ?? obterParametros();
  const admissao = parseData(input.dataAdmissao);

  if (!admissao) {
    return {
      valido: false,
      erroBloqueante: 'Informe uma data de admissão válida para calcular a folha.',
      modo: 'folha',
      anoParametros: parametros.ano,
      rotuloBruto: 'Salário bruto',
      totalBrutoCentavos: 0,
      totalDescontosCentavos: 0,
      valorLiquidoCentavos: 0,
      linhasProventos: [],
      linhasDescontos: [],
      linhasEncargos: [],
      avisos: [],
    };
  }

  if (!Number.isFinite(input.salarioBaseCentavos) || input.salarioBaseCentavos <= 0) {
    return {
      valido: false,
      erroBloqueante: 'Informe um salário base maior que zero.',
      modo: 'folha',
      anoParametros: parametros.ano,
      rotuloBruto: 'Salário bruto',
      totalBrutoCentavos: 0,
      totalDescontosCentavos: 0,
      valorLiquidoCentavos: 0,
      linhasProventos: [],
      linhasDescontos: [],
      linhasEncargos: [],
      avisos: [],
    };
  }

  const salarioBase = Math.round(input.salarioBaseCentavos);
  const dias = Math.min(30, Math.max(1, Math.floor(input.diasTrabalhados ?? 30)));
  const salarioBrutoMes = dias >= 30 ? salarioBase : Math.round((salarioBase * dias) / 30);

  const divisorHoras =
    HORAS_MENSAIS_POR_JORNADA[(input.jornada ?? '44h') as JornadaSemanal] ?? 220;
  const qtdHe50 = Math.max(0, Number(input.horasExtras50 ?? 0));
  const qtdHe100 = Math.max(0, Number(input.horasExtras100 ?? 0));
  const heResult = calcularHorasExtrasEDsr({
    salarioBaseCentavos: salarioBase,
    divisorHoras,
    horasExtras50: qtdHe50,
    horasExtras100: qtdHe100,
    diasUteisMes: input.diasUteisMes ?? 25,
    domingosFeriadosMes: input.domingosFeriadosMes ?? 5,
  });

  const qtdHorasNoturnas = Math.max(0, Number(input.horasNoturnas ?? 0));
  const valorAdicionalNoturnoCentavos =
    qtdHorasNoturnas > 0
      ? Math.round((salarioBase / divisorHoras) * (8 / 7) * 0.2 * qtdHorasNoturnas)
      : 0;

  const pctInsalubridade = input.adicionalInsalubridadePercentual ?? 0;
  const valorInsalubridadeBruto =
    pctInsalubridade > 0
      ? Math.round((parametros.salarioMinimoCentavos * pctInsalubridade) / 100)
      : 0;
  const valorPericulosidadeBruto = input.adicionalPericulosidade
    ? Math.round(salarioBase * 0.3)
    : 0;

  // Art. 193 § 2º da CLT: não acumula insalubridade e periculosidade; prevalece o mais vantajoso
  const acumulouInsalPeric = valorInsalubridadeBruto > 0 && valorPericulosidadeBruto > 0;
  const usarPericulosidade = valorPericulosidadeBruto >= valorInsalubridadeBruto && valorPericulosidadeBruto > 0;
  const valorAdicionalRiscoCentavos = usarPericulosidade
    ? valorPericulosidadeBruto
    : valorInsalubridadeBruto;

  const totalBrutoProventos =
    salarioBrutoMes +
    heResult.totalAdicionalHorasCentavos +
    valorAdicionalNoturnoCentavos +
    valorAdicionalRiscoCentavos;
  const baseInssExplicitamenteDiferente =
    input.baseInssCentavos !== undefined &&
    input.baseInssCentavos > 0 &&
    input.baseInssCentavos !== salarioBase;

  const baseInss = baseInssExplicitamenteDiferente
    ? Math.round(input.baseInssCentavos!)
    : totalBrutoProventos;

  const tipoContrato: TipoContrato = input.tipoContrato ?? 'clt';
  const avisos: AvisoCalculo[] = [];

  const checkPiso = validarSalarioPiso({
    salarioBaseCentavos: salarioBase,
    pisoCategoriaCentavos: input.pisoCategoriaCentavos,
    tipoContrato,
    jornada: input.jornada,
    parametros,
  });
  if (checkPiso.aviso) {
    avisos.push(checkPiso.aviso);
  }

  if (acumulouInsalPeric) {
    avisos.push({
      codigo: 'NAO_ACUMULA_INSALUBRIDADE_PERICULOSIDADE',
      nivel: 'info',
      titulo: 'Insalubridade e periculosidade não acumulam',
      mensagem:
        'Pelo art. 193 § 2º da CLT, o trabalhador opta pelo adicional mais vantajoso. Aplicamos automaticamente o maior valor.',
    });
  }

  if (tipoContrato === 'aprendiz' && (qtdHe50 > 0 || qtdHe100 > 0)) {
    avisos.push({
      codigo: 'APRENDIZ_HORA_EXTRA',
      nivel: 'aviso',
      titulo: 'Hora extra em contrato de aprendizagem',
      mensagem:
        'O art. 432 da CLT proíbe a prorrogação e a compensação de jornada para o aprendiz. Os valores de horas extras foram somados apenas para conferência.',
    });
  }

  if (baseInss !== totalBrutoProventos) {
    avisos.push({
      codigo: 'BASE_INSS_PERSONALIZADA',
      nivel: 'info',
      titulo: 'Base do INSS diferenciada',
      mensagem: `O INSS foi calculado sobre a base informada de ${formatarCentavos(baseInss)}, distinta do salário bruto de ${formatarCentavos(totalBrutoProventos)}.`,
    });
  }

  const linhasProventos: LinhaResultado[] = [
    {
      id: 'salario-mensal',
      rotulo: dias === 30 ? 'Salário base mensal' : `Saldo de salário (${dias} dias)`,
      natureza: 'provento',
      baseCentavos: salarioBase,
      formula:
        dias === 30
          ? `${formatarCentavos(salarioBase)} (mês comercial de 30 dias)`
          : `${formatarCentavos(salarioBase)} ÷ 30 × ${dias}`,
      valorCentavos: salarioBrutoMes,
      passos:
        dias === 30
          ? [`Remuneração mensal integral contratada: ${formatarCentavos(salarioBrutoMes)}.`]
          : [
              `Valor diário comercial: ${formatarCentavos(salarioBase)} ÷ 30 = ${formatarCentavos(Math.round(salarioBase / 30))}.`,
              `Multiplicado por ${dias} dias trabalhados: ${formatarCentavos(salarioBrutoMes)}.`,
            ],
    },
  ];

  if (heResult.valorHe50Centavos > 0) {
    linhasProventos.push({
      id: 'horas-extras-50',
      rotulo: `Horas extras 50% (${qtdHe50}h)`,
      natureza: 'provento',
      baseCentavos: heResult.valorHoraCentavos,
      aliquotaTexto: '+50%',
      formula: `${formatarCentavos(heResult.valorHoraCentavos)} × 1,5 × ${qtdHe50}h`,
      valorCentavos: heResult.valorHe50Centavos,
      passos: heResult.passosHe50,
    });
  }

  if (heResult.valorHe100Centavos > 0) {
    linhasProventos.push({
      id: 'horas-extras-100',
      rotulo: `Horas extras 100% (${qtdHe100}h)`,
      natureza: 'provento',
      baseCentavos: heResult.valorHoraCentavos,
      aliquotaTexto: '+100%',
      formula: `${formatarCentavos(heResult.valorHoraCentavos)} × 2 × ${qtdHe100}h`,
      valorCentavos: heResult.valorHe100Centavos,
      passos: heResult.passosHe100,
    });
  }

  if (heResult.valorDsrCentavos > 0) {
    linhasProventos.push({
      id: 'dsr-horas-extras',
      rotulo: 'DSR sobre horas extras',
      natureza: 'provento',
      baseCentavos: heResult.valorHe50Centavos + heResult.valorHe100Centavos,
      formula: `(${formatarCentavos(heResult.valorHe50Centavos + heResult.valorHe100Centavos)} ÷ ${input.diasUteisMes ?? 25}) × ${input.domingosFeriadosMes ?? 5}`,
      valorCentavos: heResult.valorDsrCentavos,
      passos: heResult.passosDsr,
    });
  }

  if (valorAdicionalNoturnoCentavos > 0) {
    linhasProventos.push({
      id: 'adicional-noturno',
      rotulo: `Adicional noturno 20% (${qtdHorasNoturnas}h)`,
      natureza: 'provento',
      baseCentavos: heResult.valorHoraCentavos,
      aliquotaTexto: '20% + hora 52m30s',
      formula: `${formatarCentavos(heResult.valorHoraCentavos)} × 1,1429 × 20% × ${qtdHorasNoturnas}h`,
      valorCentavos: valorAdicionalNoturnoCentavos,
      passos: [
        `Hora noturna reduzida (art. 73 § 1º CLT): 60 ÷ 52,5 = 1,1429.`,
        `Adicional de 20% sobre ${qtdHorasNoturnas}h noturnas: ${formatarCentavos(valorAdicionalNoturnoCentavos)}.`,
      ],
    });
  }

  if (valorAdicionalRiscoCentavos > 0) {
    if (usarPericulosidade) {
      linhasProventos.push({
        id: 'adicional-periculosidade',
        rotulo: 'Adicional de periculosidade (30%)',
        natureza: 'provento',
        baseCentavos: salarioBase,
        aliquotaTexto: '30%',
        formula: `${formatarCentavos(salarioBase)} × 30%`,
        valorCentavos: valorAdicionalRiscoCentavos,
        passos: [
          `Art. 193 § 1º da CLT: 30% sobre o salário base de ${formatarCentavos(salarioBase)} = ${formatarCentavos(valorAdicionalRiscoCentavos)}.`,
        ],
      });
    } else {
      linhasProventos.push({
        id: 'adicional-insalubridade',
        rotulo: `Adicional de insalubridade (${pctInsalubridade}%)`,
        natureza: 'provento',
        baseCentavos: parametros.salarioMinimoCentavos,
        aliquotaTexto: `${pctInsalubridade}%`,
        formula: `${formatarCentavos(parametros.salarioMinimoCentavos)} × ${pctInsalubridade}%`,
        valorCentavos: valorAdicionalRiscoCentavos,
        passos: [
          `Art. 192 da CLT: ${pctInsalubridade}% sobre o salário mínimo de ${formatarCentavos(parametros.salarioMinimoCentavos)} = ${formatarCentavos(valorAdicionalRiscoCentavos)}.`,
        ],
      });
    }
  }

  const linhasDescontos: LinhaResultado[] = [];
  const linhasBeneficios: LinhaResultado[] = [];

  const inss = calcularInssProgressivo(baseInss, parametros);
  if (inss.valorCentavos > 0) {
    linhasDescontos.push({
      id: 'desconto-inss',
      rotulo: 'INSS',
      natureza: 'desconto',
      baseCentavos: inss.baseConsideradaCentavos,
      aliquotaTexto: inss.aliquotaTexto,
      formula: inss.formulaLegivel,
      valorCentavos: inss.valorCentavos,
      passos: inss.passos,
    });
  }

  const irrf = calcularIrrf(
    totalBrutoProventos,
    inss.valorCentavos,
    input.dependentes ?? 0,
    parametros
  );
  if (irrf.valorCentavos > 0) {
    linhasDescontos.push({
      id: 'desconto-irrf',
      rotulo: 'IRRF',
      natureza: 'desconto',
      baseCentavos: irrf.baseCalculoCentavos,
      aliquotaTexto: irrf.aliquotaTexto,
      formula: irrf.formulaLegivel,
      valorCentavos: irrf.valorCentavos,
      passos: irrf.passos,
    });
  }

  const passesVt =
    input.valeTransporteAtivo &&
    (input.vtTarifaCentavos ?? 0) > 0 &&
    (input.vtPassesPorDia ?? 0) > 0 &&
    (input.vtDiasUteisMes ?? 0) > 0
      ? calcularPassesValeTransporte({
          tarifaCentavos: input.vtTarifaCentavos!,
          passesPorDia: input.vtPassesPorDia!,
          diasUteisMes: input.vtDiasUteisMes!,
        })
      : null;

  const valorFornecidoVtCentavos =
    passesVt && passesVt.valorTotalRecargaCentavos > 0
      ? passesVt.valorTotalRecargaCentavos
      : input.valorValeTransporteMensalCentavos ?? 0;

  const vt = calcularValeTransporte(
    salarioBase,
    dias,
    Boolean(input.valeTransporteAtivo),
    valorFornecidoVtCentavos,
    parametros.limiteValeTransporte
  );
  if (vt.valorCentavos > 0) {
    linhasDescontos.push({
      id: 'desconto-vt',
      rotulo: 'Vale-transporte',
      natureza: 'desconto',
      baseCentavos: vt.baseProporcionalCentavos,
      aliquotaTexto: vt.aliquotaTexto,
      formula: vt.formulaLegivel,
      valorCentavos: vt.valorCentavos,
      passos: passesVt ? [...passesVt.passos, ...vt.passos] : vt.passos,
    });
  }

  if (input.valeTransporteAtivo && valorFornecidoVtCentavos > 0) {
    const subsidioEmpresaVt = Math.max(0, valorFornecidoVtCentavos - vt.valorCentavos);
    linhasBeneficios.push({
      id: 'beneficio-vt-passes',
      rotulo: passesVt
        ? `Vale-transporte (${passesVt.totalPassesMes} passes no mês)`
        : 'Vale-transporte fornecido',
      natureza: 'beneficio',
      baseCentavos: valorFornecidoVtCentavos,
      formula: passesVt
        ? `${passesVt.formulaLegivel} · empresa custeia ${formatarCentavos(subsidioEmpresaVt)}`
        : `Recarga de ${formatarCentavos(valorFornecidoVtCentavos)} · empresa custeia ${formatarCentavos(subsidioEmpresaVt)}`,
      valorCentavos: valorFornecidoVtCentavos,
      passos: [
        ...(passesVt ? passesVt.passos : [`Recarga mensal: ${formatarCentavos(valorFornecidoVtCentavos)}.`]),
        `Desconto do trabalhador (até 6%): ${formatarCentavos(vt.valorCentavos)}.`,
        `Parte custeada pela empresa: ${formatarCentavos(subsidioEmpresaVt)}.`,
      ],
    });
  }

  const ticket = calcularTicketAlimentacao({
    ativado: Boolean(input.ticketAtivo),
    valorDiarioCentavos: input.ticketValorDiarioCentavos ?? 0,
    diasUteisMes: input.ticketDiasUteisMes ?? 22,
    percentualDescontoPat: input.ticketPercentualDesconto ?? 0,
  });

  if (input.ticketAtivo && ticket.creditoTotalCentavos > 0) {
    linhasBeneficios.push({
      id: 'beneficio-ticket',
      rotulo: `Ticket / VA-VR (${input.ticketDiasUteisMes ?? 22} dias úteis)`,
      natureza: 'beneficio',
      baseCentavos: ticket.creditoTotalCentavos,
      aliquotaTexto: 'PAT',
      formula: `${ticket.formulaLegivel} · empresa custeia ${formatarCentavos(ticket.custoEmpresaCentavos)}`,
      valorCentavos: ticket.creditoTotalCentavos,
      passos: ticket.passos,
    });

    if (ticket.descontoTrabalhadorCentavos > 0) {
      linhasDescontos.push({
        id: 'desconto-ticket',
        rotulo: `Ticket alimentação (${ticket.percentualAplicado}% PAT)`,
        natureza: 'desconto',
        baseCentavos: ticket.creditoTotalCentavos,
        aliquotaTexto: `${ticket.percentualAplicado}% PAT`,
        formula: `${formatarCentavos(ticket.creditoTotalCentavos)} × ${ticket.percentualAplicado}%`,
        valorCentavos: ticket.descontoTrabalhadorCentavos,
        passos: ticket.passos,
      });
    }
  }

  (input.outrosDescontos ?? []).forEach((item, idx) => {
    const val = Math.max(0, Math.round(item.valorCentavos));
    if (val > 0) {
      const desc = item.descricao.trim() || 'Outros descontos';
      linhasDescontos.push({
        id: `outro-desconto-${idx}`,
        rotulo: desc,
        natureza: 'desconto',
        baseCentavos: totalBrutoProventos,
        aliquotaTexto: 'Valor fixo',
        formula: `Desconto informado: ${formatarCentavos(val)}`,
        valorCentavos: val,
        passos: [`Desconto manual registrado sob "${desc}": ${formatarCentavos(val)}.`],
      });
    }
  });

  const fgts = calcularFgtsDeposito(totalBrutoProventos, tipoContrato, parametros);
  const linhasEncargos: LinhaResultado[] = [
    {
      id: 'encargo-fgts-mes',
      rotulo: `FGTS do mês (${fgts.aliquotaTexto})`,
      natureza: 'encargo',
      baseCentavos: totalBrutoProventos,
      aliquotaTexto: fgts.aliquotaTexto,
      formula: fgts.formulaLegivel,
      valorCentavos: fgts.valorCentavos,
      passos: fgts.passos,
    },
  ];

  const totalBrutoCentavos = linhasProventos.reduce((acc, l) => acc + l.valorCentavos, 0);
  const totalDescontosCentavos = linhasDescontos.reduce((acc, l) => acc + l.valorCentavos, 0);
  const valorLiquidoCentavos = Math.max(0, totalBrutoCentavos - totalDescontosCentavos);

  return {
    valido: true,
    modo: 'folha',
    anoParametros: parametros.ano,
    rotuloBruto: 'Salário bruto',
    totalBrutoCentavos,
    totalDescontosCentavos,
    valorLiquidoCentavos,
    linhasProventos,
    linhasDescontos,
    linhasEncargos,
    linhasBeneficios,
    avisos,
  };
}
