import { useMemo } from 'react';
import { ANO_VIGENTE, obterParametros } from '../config/parametros';
import {
  calcularAvosNoAno,
  calcularDecimoTerceiro,
  calcularFerias,
  calcularFolhaMensal,
  calcularRescisao,
  parseData,
  parseMoedaParaCentavos,
  ResultadoCalculo,
} from '../calc';

export interface CalculationValues {
  anoParametros?: number;
  modo: 'folha' | 'decimo_terceiro' | 'ferias' | 'rescisao';
  tipoContrato: 'clt' | 'aprendiz';
  modalidadeRescisao:
    | 'sem_justa_causa'
    | 'pedido_demissao'
    | 'justa_causa'
    | 'acordo'
    | 'termino_contrato';
  dataAdmissao: string;
  dataSaida?: string;
  salarioBase: string;
  baseInss: string;
  pisoCategoria?: string;
  jornada: string;
  diasTrabalhadosFolha: number;
  horasExtras50?: number;
  horasExtras100?: number;
  horasNoturnas?: number;
  adicionalInsalubridadePercentual?: 0 | 10 | 20 | 40;
  adicionalPericulosidade?: boolean;
  diasUteisMes?: number;
  domingosFeriadosMes?: number;
  mesesDecimoTerceiro: number;
  diasFerias?: number;
  faltasInjustificadas?: number;
  venderAbonoPecuniario?: boolean;
  adiantarPrimeiraParcela13?: boolean;
  valeTransporteAtivo: boolean;
  vtModoCalculo?: 'passes' | 'valor';
  vtTarifa?: string;
  vtPassesPorDia?: number;
  vtDiasUteisMes?: number;
  valorValeTransporteMensal?: string;
  ticketAtivo?: boolean;
  ticketValorDiario?: string;
  ticketDiasUteisMes?: number;
  ticketPercentualDesconto?: number;
  dependentes: number;
  outrosDescontos: Array<{ descricao: string; valor: string }>;
  avisoPrevioIndenizado: boolean;
  descontarAvisoNaoTrabalhado: boolean;
  feriasVencidas: boolean;
  feriasVencidasEmDobro: boolean;
  encerradoAntesDoPrazo: boolean;
  dataFimPrevistaContrato?: string;
  saldoFgtsInformado?: string;
}

function resolverValorVtCentavos(values: CalculationValues): {
  valorMensalCentavos: number;
  tarifaCentavos: number;
  passesPorDia: number;
  diasUteisMes: number;
} {
  const tarifa = parseMoedaParaCentavos(values.vtTarifa ?? '');
  const passesPorDia = Math.max(0, Math.floor(values.vtPassesPorDia ?? 2));
  const diasUteisMes = Math.max(0, Math.floor(values.vtDiasUteisMes ?? 22));
  const modo = values.vtModoCalculo ?? 'passes';

  if (modo === 'passes' && tarifa > 0 && passesPorDia > 0 && diasUteisMes > 0) {
    return {
      valorMensalCentavos: tarifa * passesPorDia * diasUteisMes,
      tarifaCentavos: tarifa,
      passesPorDia,
      diasUteisMes,
    };
  }

  return {
    valorMensalCentavos: parseMoedaParaCentavos(values.valorValeTransporteMensal ?? ''),
    tarifaCentavos: 0,
    passesPorDia: 0,
    diasUteisMes: 0,
  };
}

export function useCalculation(
  values: CalculationValues,
  baseInssPersonalizada: boolean
): ResultadoCalculo {
  return useMemo(() => {
    const parametros = obterParametros(values.anoParametros ?? ANO_VIGENTE);
    const salario = parseMoedaParaCentavos(values.salarioBase);
    const baseInss = parseMoedaParaCentavos(values.baseInss);
    const outros = (values.outrosDescontos ?? [])
      .map((item) => ({
        descricao: item.descricao,
        valorCentavos: parseMoedaParaCentavos(item.valor),
      }))
      .filter((item) => item.valorCentavos > 0);
    const vtInfo = resolverValorVtCentavos(values);

    if (values.modo === 'folha') {
      return calcularFolhaMensal({
        dataAdmissao: values.dataAdmissao,
        salarioBaseCentavos: salario,
        baseInssCentavos: baseInss,
        diasTrabalhados: values.diasTrabalhadosFolha,
        tipoContrato: values.tipoContrato,
        jornada: values.jornada,
        horasExtras50: values.horasExtras50,
        horasExtras100: values.horasExtras100,
        horasNoturnas: values.horasNoturnas,
        adicionalInsalubridadePercentual: values.adicionalInsalubridadePercentual,
        adicionalPericulosidade: values.adicionalPericulosidade,
        diasUteisMes: values.diasUteisMes,
        domingosFeriadosMes: values.domingosFeriadosMes,
        valeTransporteAtivo: values.valeTransporteAtivo,
        valorValeTransporteMensalCentavos: vtInfo.valorMensalCentavos,
        vtTarifaCentavos: vtInfo.tarifaCentavos,
        vtPassesPorDia: vtInfo.passesPorDia,
        vtDiasUteisMes: vtInfo.diasUteisMes,
        ticketAtivo: values.ticketAtivo,
        ticketValorDiarioCentavos: parseMoedaParaCentavos(values.ticketValorDiario ?? ''),
        ticketDiasUteisMes: values.ticketDiasUteisMes,
        ticketPercentualDesconto: values.ticketPercentualDesconto,
        dependentes: values.dependentes,
        outrosDescontos: outros,
        pisoCategoriaCentavos: parseMoedaParaCentavos(values.pisoCategoria ?? ''),
        parametros,
      });
    }

    if (values.modo === 'decimo_terceiro') {
      return calcularDecimoTerceiro({
        dataAdmissao: values.dataAdmissao,
        anoReferencia: parametros.ano,
        mesesTrabalhados: values.mesesDecimoTerceiro,
        salarioBaseCentavos: salario,
        baseInssCentavos: baseInssPersonalizada ? baseInss : undefined,
        tipoContrato: values.tipoContrato,
        jornada: values.jornada,
        dependentes: values.dependentes,
        outrosDescontos: outros,
        pisoCategoriaCentavos: parseMoedaParaCentavos(values.pisoCategoria ?? ''),
        parametros,
      });
    }

    if (values.modo === 'ferias') {
      return calcularFerias({
        dataAdmissao: values.dataAdmissao,
        salarioBaseCentavos: salario,
        baseInssCentavos: baseInssPersonalizada ? baseInss : undefined,
        diasFerias: values.diasFerias,
        faltasInjustificadas: values.faltasInjustificadas,
        venderAbonoPecuniario: values.venderAbonoPecuniario,
        adiantarPrimeiraParcela13: values.adiantarPrimeiraParcela13,
        tipoContrato: values.tipoContrato,
        jornada: values.jornada,
        dependentes: values.dependentes,
        outrosDescontos: outros,
        pisoCategoriaCentavos: parseMoedaParaCentavos(values.pisoCategoria ?? ''),
        parametros,
      });
    }

    return calcularRescisao({
      dataAdmissao: values.dataAdmissao,
      dataSaida: values.dataSaida ?? '',
      modalidade: values.modalidadeRescisao,
      salarioBaseCentavos: salario,
      baseInssCentavos: baseInss,
      tipoContrato: values.tipoContrato,
      jornada: values.jornada,
      valeTransporteAtivo: values.valeTransporteAtivo,
      valorValeTransporteMensalCentavos: vtInfo.valorMensalCentavos,
      vtTarifaCentavos: vtInfo.tarifaCentavos,
      vtPassesPorDia: vtInfo.passesPorDia,
      vtDiasUteisMes: vtInfo.diasUteisMes,
      dependentes: values.dependentes,
      outrosDescontos: outros,
      pisoCategoriaCentavos: parseMoedaParaCentavos(values.pisoCategoria ?? ''),
      opcoes: {
        avisoPrevioIndenizado: values.avisoPrevioIndenizado,
        descontarAvisoNaoTrabalhado: values.descontarAvisoNaoTrabalhado,
        feriasVencidas: values.feriasVencidas,
        feriasVencidasEmDobro: values.feriasVencidasEmDobro,
        encerradoAntesDoPrazo: values.encerradoAntesDoPrazo,
        dataFimPrevistaContrato: values.dataFimPrevistaContrato,
        saldoFgtsInformadoCentavos: parseMoedaParaCentavos(values.saldoFgtsInformado ?? ''),
      },
      parametros,
    });
  }, [values, baseInssPersonalizada]);
}

export interface ResumoTodosModos {
  folha: ResultadoCalculo;
  decimoTerceiro: ResultadoCalculo;
  ferias: ResultadoCalculo;
  rescisao: ResultadoCalculo;
}

export function useAllCalculations(
  values: CalculationValues,
  baseInssPersonalizada: boolean
): ResumoTodosModos {
  return useMemo(() => {
    const parametros = obterParametros(values.anoParametros ?? ANO_VIGENTE);
    const salario = parseMoedaParaCentavos(values.salarioBase);
    const baseInss = parseMoedaParaCentavos(values.baseInss);
    const outros = (values.outrosDescontos ?? [])
      .map((item) => ({
        descricao: item.descricao,
        valorCentavos: parseMoedaParaCentavos(item.valor),
      }))
      .filter((item) => item.valorCentavos > 0);
    const vtInfo = resolverValorVtCentavos(values);
    const dataAdm = values.dataAdmissao?.trim() || '01/01/2026';
    const dataSaidaRescisao = values.dataSaida?.trim() || '30/11/2026';
    const admParsed = parseData(dataAdm);
    const avos13 = admParsed
      ? Math.max(
          1,
          calcularAvosNoAno(admParsed, { dia: 31, mes: 12, ano: parametros.ano }, parametros.ano)
        )
      : values.mesesDecimoTerceiro || 12;

    return {
      folha: calcularFolhaMensal({
        dataAdmissao: dataAdm,
        salarioBaseCentavos: salario,
        baseInssCentavos: baseInss,
        diasTrabalhados: values.diasTrabalhadosFolha,
        tipoContrato: values.tipoContrato,
        jornada: values.jornada,
        horasExtras50: values.horasExtras50,
        horasExtras100: values.horasExtras100,
        horasNoturnas: values.horasNoturnas,
        adicionalInsalubridadePercentual: values.adicionalInsalubridadePercentual,
        adicionalPericulosidade: values.adicionalPericulosidade,
        diasUteisMes: values.diasUteisMes,
        domingosFeriadosMes: values.domingosFeriadosMes,
        valeTransporteAtivo: values.valeTransporteAtivo,
        valorValeTransporteMensalCentavos: vtInfo.valorMensalCentavos,
        vtTarifaCentavos: vtInfo.tarifaCentavos,
        vtPassesPorDia: vtInfo.passesPorDia,
        vtDiasUteisMes: vtInfo.diasUteisMes,
        ticketAtivo: values.ticketAtivo,
        ticketValorDiarioCentavos: parseMoedaParaCentavos(values.ticketValorDiario ?? ''),
        ticketDiasUteisMes: values.ticketDiasUteisMes,
        ticketPercentualDesconto: values.ticketPercentualDesconto,
        dependentes: values.dependentes,
        outrosDescontos: outros,
        pisoCategoriaCentavos: parseMoedaParaCentavos(values.pisoCategoria ?? ''),
        parametros,
      }),
      decimoTerceiro: calcularDecimoTerceiro({
        dataAdmissao: dataAdm,
        anoReferencia: parametros.ano,
        mesesTrabalhados: avos13,
        salarioBaseCentavos: salario,
        baseInssCentavos: baseInssPersonalizada ? baseInss : undefined,
        tipoContrato: values.tipoContrato,
        jornada: values.jornada,
        dependentes: values.dependentes,
        outrosDescontos: outros,
        pisoCategoriaCentavos: parseMoedaParaCentavos(values.pisoCategoria ?? ''),
        parametros,
      }),
      ferias: calcularFerias({
        dataAdmissao: dataAdm,
        salarioBaseCentavos: salario,
        baseInssCentavos: baseInssPersonalizada ? baseInss : undefined,
        diasFerias: values.diasFerias,
        faltasInjustificadas: values.faltasInjustificadas,
        venderAbonoPecuniario: values.venderAbonoPecuniario,
        adiantarPrimeiraParcela13: values.adiantarPrimeiraParcela13,
        tipoContrato: values.tipoContrato,
        jornada: values.jornada,
        dependentes: values.dependentes,
        outrosDescontos: outros,
        pisoCategoriaCentavos: parseMoedaParaCentavos(values.pisoCategoria ?? ''),
        parametros,
      }),
      rescisao: calcularRescisao({
        dataAdmissao: dataAdm,
        dataSaida: dataSaidaRescisao,
        modalidade: values.modalidadeRescisao,
        salarioBaseCentavos: salario,
        baseInssCentavos: baseInss,
        tipoContrato: values.tipoContrato,
        jornada: values.jornada,
        valeTransporteAtivo: values.valeTransporteAtivo,
        valorValeTransporteMensalCentavos: vtInfo.valorMensalCentavos,
        vtTarifaCentavos: vtInfo.tarifaCentavos,
        vtPassesPorDia: vtInfo.passesPorDia,
        vtDiasUteisMes: vtInfo.diasUteisMes,
        dependentes: values.dependentes,
        outrosDescontos: outros,
        pisoCategoriaCentavos: parseMoedaParaCentavos(values.pisoCategoria ?? ''),
        opcoes: {
          avisoPrevioIndenizado: values.avisoPrevioIndenizado,
          descontarAvisoNaoTrabalhado: values.descontarAvisoNaoTrabalhado,
          feriasVencidas: values.feriasVencidas,
          feriasVencidasEmDobro: values.feriasVencidasEmDobro,
          encerradoAntesDoPrazo: values.encerradoAntesDoPrazo,
          dataFimPrevistaContrato: values.dataFimPrevistaContrato,
          saldoFgtsInformadoCentavos: parseMoedaParaCentavos(values.saldoFgtsInformado ?? ''),
        },
        parametros,
      }),
    };
  }, [values, baseInssPersonalizada]);
}
