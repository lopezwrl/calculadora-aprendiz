import { describe, expect, it } from 'vitest';
import { ANOS_PARAMETROS_SUPORTADOS, obterParametros } from '../config/parametros';
import {
  calcularDecimoTerceiro,
  calcularFerias,
  calcularFgtsDeposito,
  calcularFolhaMensal,
  calcularHorasExtrasEDsr,
  calcularInssProgressivo,
  calcularIrrf,
  calcularPassesValeTransporte,
  calcularRescisao,
  calcularSalarioProporcionalJornada,
  calcularTicketAlimentacao,
  calcularValeTransporte,
  validarSalarioPiso,
} from './index';

const params2026 = obterParametros(2026);

describe('Casos de referência oficiais (R$ 712,00 calculados à mão)', () => {
  it('Caso 1(a): Folha do mês com salário R$ 712,00 e Base INSS R$ 710,00 resulta em INSS R$ 53,25 e líquido R$ 658,75', () => {
    const res = calcularFolhaMensal({
      dataAdmissao: '02/03/2026',
      salarioBaseCentavos: 71200,
      baseInssCentavos: 71000,
      dependentes: 0,
      valeTransporteAtivo: false,
      parametros: params2026,
    });

    expect(res.valido).toBe(true);
    expect(res.totalBrutoCentavos).toBe(71200);
    expect(res.totalDescontosCentavos).toBe(5325);
    expect(res.valorLiquidoCentavos).toBe(65875);

    const linhaInss = res.linhasDescontos.find((d) => d.id === 'desconto-inss');
    expect(linhaInss?.valorCentavos).toBe(5325);
    expect(res.linhasDescontos.find((d) => d.id === 'desconto-irrf')).toBeUndefined();
  });

  it('Caso 1(b): Folha do mês com salário R$ 712,00 e Base INSS R$ 712,00 resulta em INSS R$ 53,40 e líquido R$ 658,60 (diferença de R$ 0,15)', () => {
    const res = calcularFolhaMensal({
      dataAdmissao: '02/03/2026',
      salarioBaseCentavos: 71200,
      baseInssCentavos: 71200,
      dependentes: 0,
      valeTransporteAtivo: false,
      parametros: params2026,
    });

    expect(res.valido).toBe(true);
    expect(res.totalBrutoCentavos).toBe(71200);
    expect(res.totalDescontosCentavos).toBe(5340);
    expect(res.valorLiquidoCentavos).toBe(65860);
    expect(65875 - res.valorLiquidoCentavos).toBe(15);
  });

  it('Caso 1 adicional: Vale-transporte de 6% ativado sobre R$ 712,00 desconta R$ 42,72 e resulta em líquido R$ 615,88', () => {
    const res = calcularFolhaMensal({
      dataAdmissao: '02/03/2026',
      salarioBaseCentavos: 71200,
      baseInssCentavos: 71200,
      dependentes: 0,
      valeTransporteAtivo: true,
      valorValeTransporteMensalCentavos: 22000,
      parametros: params2026,
    });

    const linhaVt = res.linhasDescontos.find((d) => d.id === 'desconto-vt');
    expect(linhaVt?.valorCentavos).toBe(4272);
    expect(res.totalBrutoCentavos).toBe(71200);
    expect(res.totalDescontosCentavos).toBe(9612);
    expect(res.valorLiquidoCentavos).toBe(61588);
  });

  it('Caso 2: 13º salário de 12 meses com bruto R$ 712,00, INSS R$ 53,40, líquido R$ 658,60, 1ª parcela R$ 356,00 e 2ª parcela R$ 302,60', () => {
    const res = calcularDecimoTerceiro({
      dataAdmissao: '02/01/2026',
      anoReferencia: 2026,
      mesesTrabalhados: 12,
      salarioBaseCentavos: 71200,
      dependentes: 0,
      parametros: params2026,
    });

    expect(res.valido).toBe(true);
    expect(res.totalBrutoCentavos).toBe(71200);
    expect(res.totalDescontosCentavos).toBe(5340);
    expect(res.valorLiquidoCentavos).toBe(65860);
    expect(res.parcelasDecimoTerceiro).toHaveLength(2);
    expect(res.parcelasDecimoTerceiro?.[0].valorCentavos).toBe(35600);
    expect(res.parcelasDecimoTerceiro?.[1].valorCentavos).toBe(30260);
  });

  it('Caso 3: 13º proporcional de 7 meses com bruto R$ 415,33, INSS R$ 31,15 e líquido R$ 384,18', () => {
    const res = calcularDecimoTerceiro({
      dataAdmissao: '01/06/2026',
      anoReferencia: 2026,
      salarioBaseCentavos: 71200,
      dependentes: 0,
      parametros: params2026,
    });

    expect(res.valido).toBe(true);
    expect(res.totalBrutoCentavos).toBe(41533);
    expect(res.totalDescontosCentavos).toBe(3115);
    expect(res.valorLiquidoCentavos).toBe(38418);
  });
});

describe('Datas, saldo comercial de 30 dias e avos de 15 dias', () => {
  it('bloqueia o cálculo quando falta data ou quando saída é anterior à admissão', () => {
    const semData = calcularRescisao({
      dataAdmissao: '',
      dataSaida: '10/05/2026',
      modalidade: 'sem_justa_causa',
      salarioBaseCentavos: 200000,
      parametros: params2026,
    });
    expect(semData.valido).toBe(false);

    const invertida = calcularRescisao({
      dataAdmissao: '15/05/2026',
      dataSaida: '10/05/2026',
      modalidade: 'sem_justa_causa',
      salarioBaseCentavos: 200000,
      parametros: params2026,
    });
    expect(invertida.valido).toBe(false);
  });

  it('limita o saldo de salário ao salário integral na saída no dia 31 (mês comercial)', () => {
    const res = calcularRescisao({
      dataAdmissao: '10/01/2025',
      dataSaida: '31/05/2026',
      modalidade: 'pedido_demissao',
      salarioBaseCentavos: 300000,
      parametros: params2026,
    });

    const saldo = res.linhasProventos.find((p) => p.id === 'saldo-salario');
    expect(saldo?.valorCentavos).toBe(300000);
  });

  it('calcula saldo proporcional exato em mês parcial (12 dias de R$ 3.000,00 = R$ 1.200,00)', () => {
    const res = calcularRescisao({
      dataAdmissao: '10/01/2025',
      dataSaida: '12/05/2026',
      modalidade: 'pedido_demissao',
      salarioBaseCentavos: 300000,
      parametros: params2026,
    });

    const saldo = res.linhasProventos.find((p) => p.id === 'saldo-salario');
    expect(saldo?.valorCentavos).toBe(120000);
  });

  it('considera como mês completo no 13º aquele com 15 dias ou mais trabalhados e descarta com 14 dias', () => {
    const com15Dias = calcularRescisao({
      dataAdmissao: '01/01/2026',
      dataSaida: '15/08/2026',
      modalidade: 'pedido_demissao',
      salarioBaseCentavos: 240000,
      parametros: params2026,
    });
    const com14Dias = calcularRescisao({
      dataAdmissao: '01/01/2026',
      dataSaida: '14/08/2026',
      modalidade: 'pedido_demissao',
      salarioBaseCentavos: 240000,
      parametros: params2026,
    });

    // 8/12 de R$ 2.400,00 = R$ 1.600,00 (160000) vs 7/12 = R$ 1.400,00 (140000)
    expect(
      com15Dias.linhasProventos.find((p) => p.id === 'decimo-terceiro-rescisao')?.valorCentavos
    ).toBe(160000);
    expect(
      com14Dias.linhasProventos.find((p) => p.id === 'decimo-terceiro-rescisao')?.valorCentavos
    ).toBe(140000);
  });
});

describe('Modalidades de rescisão e FGTS', () => {
  it('calcula dispensa sem justa causa com aviso indenizado projetado, multa de 40% do FGTS e isenção de INSS sobre férias e aviso', () => {
    const res = calcularRescisao({
      dataAdmissao: '01/03/2025',
      dataSaida: '30/04/2026',
      modalidade: 'sem_justa_causa',
      salarioBaseCentavos: 300000,
      tipoContrato: 'clt',
      opcoes: {
        avisoPrevioIndenizado: true,
        feriasVencidas: false,
        saldoFgtsInformadoCentavos: 400000,
      },
      parametros: params2026,
    });

    expect(res.valido).toBe(true);
    // Saldo (30d): 300000; Aviso (33d): 330000; 13º projetado até 02/06 (5/12): 125000; Férias prop (3/12 + 1/3): 100000; Multa 40%: 160000
    expect(res.linhasProventos.find((p) => p.id === 'saldo-salario')?.valorCentavos).toBe(300000);
    expect(res.linhasProventos.find((p) => p.id === 'aviso-previo-indenizado')?.valorCentavos).toBe(330000);
    expect(res.linhasProventos.find((p) => p.id === 'decimo-terceiro-rescisao')?.valorCentavos).toBe(125000);
    expect(res.linhasProventos.find((p) => p.id === 'ferias-proporcionais')?.valorCentavos).toBe(100000);
    expect(res.linhasProventos.find((p) => p.id === 'multa-fgts')?.valorCentavos).toBe(160000);
    expect(res.totalBrutoCentavos).toBe(1015000);

    // INSS apenas sobre saldo (24860) e sobre 13º (9375) = 34235
    expect(res.linhasDescontos.find((d) => d.id === 'inss-saldo-salario')?.valorCentavos).toBe(24860);
    expect(res.linhasDescontos.find((d) => d.id === 'inss-13-rescisao')?.valorCentavos).toBe(9375);
    expect(res.totalDescontosCentavos).toBe(34235);
    expect(res.valorLiquidoCentavos).toBe(980765);

    // FGTS nunca entra nos descontos
    expect(res.linhasDescontos.some((d) => d.rotulo.includes('FGTS'))).toBe(false);
  });

  it('calcula pedido de demissão sem aviso indenizado e sem multa do FGTS', () => {
    const res = calcularRescisao({
      dataAdmissao: '01/01/2026',
      dataSaida: '30/06/2026',
      modalidade: 'pedido_demissao',
      salarioBaseCentavos: 240000,
      parametros: params2026,
    });

    expect(res.linhasProventos.find((p) => p.id === 'aviso-previo-indenizado')).toBeUndefined();
    expect(res.linhasProventos.find((p) => p.id === 'multa-fgts')).toBeUndefined();
    // Saldo 30d = 240000; 13º 6/12 = 120000; Férias prop 6/12 (120000) + 1/3 (40000) = 160000 -> Bruto = 520000
    expect(res.totalBrutoCentavos).toBe(520000);
  });

  it('calcula acordo entre as partes (art. 484 A) com aviso indenizado pela metade e multa de 20% do FGTS', () => {
    const res = calcularRescisao({
      dataAdmissao: '01/03/2026',
      dataSaida: '30/08/2026',
      modalidade: 'acordo',
      salarioBaseCentavos: 300000,
      opcoes: {
        avisoPrevioIndenizado: true,
        saldoFgtsInformadoCentavos: 200000,
      },
      parametros: params2026,
    });

    // 0 anos completos -> 30 dias de aviso -> metade de R$ 3.000,00 = R$ 1.500,00 (150000)
    expect(res.linhasProventos.find((p) => p.id === 'aviso-previo-indenizado')?.valorCentavos).toBe(150000);
    // Multa de 20% sobre R$ 2.000,00 = R$ 400,00 (40000)
    expect(res.linhasProventos.find((p) => p.id === 'multa-fgts')?.valorCentavos).toBe(40000);
  });

  it('aplica indenização do art. 479 exclusivamente em contrato por prazo determinado encerrado antes do prazo', () => {
    const semJustaCausa = calcularRescisao({
      dataAdmissao: '01/03/2026',
      dataSaida: '30/04/2026',
      modalidade: 'sem_justa_causa',
      salarioBaseCentavos: 300000,
      opcoes: {
        encerradoAntesDoPrazo: true,
        dataFimPrevistaContrato: '30/05/2026',
      },
      parametros: params2026,
    });
    expect(semJustaCausa.linhasProventos.find((p) => p.id === 'indenizacao-art-479')).toBeUndefined();

    const prazoDeterminado = calcularRescisao({
      dataAdmissao: '01/03/2026',
      dataSaida: '30/04/2026',
      modalidade: 'termino_contrato',
      salarioBaseCentavos: 300000,
      opcoes: {
        encerradoAntesDoPrazo: true,
        dataFimPrevistaContrato: '30/05/2026',
      },
      parametros: params2026,
    });
    // Faltam 30 dias (01/05 a 30/05): metade de R$ 3.000,00 = R$ 1.500,00 (150000)
    expect(prazoDeterminado.linhasProventos.find((p) => p.id === 'indenizacao-art-479')?.valorCentavos).toBe(150000);
  });
});

describe('INSS progressivo por faixa, IRRF com dependentes/redutor, vale-transporte e piso salarial', () => {
  it('calcula o INSS corretamente em cada uma das 4 faixas e respeita o teto de 2026', () => {
    expect(calcularInssProgressivo(100000, params2026).valorCentavos).toBe(7500);
    expect(calcularInssProgressivo(200000, params2026).valorCentavos).toBe(15569);
    expect(calcularInssProgressivo(350000, params2026).valorCentavos).toBe(30860);
    expect(calcularInssProgressivo(600000, params2026).valorCentavos).toBe(64151);
    expect(calcularInssProgressivo(1000000, params2026).valorCentavos).toBe(98809);
  });

  it('calcula o IRRF aplicando isenção até R$ 5.000,00, redutor parcial em R$ 6.000,00 e dedução por dependentes em R$ 8.000,00', () => {
    const isento4500 = calcularIrrf(450000, 43151, 0, params2026);
    expect(isento4500.valorCentavos).toBe(0);

    const isento5000 = calcularIrrf(500000, 64151, 0, params2026);
    expect(isento5000.valorCentavos).toBe(0);

    const parcial6000 = calcularIrrf(600000, 64151, 0, params2026);
    expect(parcial6000.valorCentavos).toBe(38510);

    const semRedutor7350 = calcularIrrf(735000, 92151, 0, params2026);
    expect(semRedutor7350.redutorAplicadoCentavos).toBe(0);
    expect(semRedutor7350.valorCentavos).toBeGreaterThan(0);

    const semDep8000 = calcularIrrf(800000, 92151, 0, params2026);
    const com2Dep8000 = calcularIrrf(800000, 92151, 2, params2026);
    expect(semDep8000.valorCentavos).toBe(103785);
    expect(com2Dep8000.valorCentavos).toBe(93358);
  });

  it('limita o desconto do vale-transporte ao valor efetivamente fornecido quando inferior a 6%', () => {
    const vtLimitado = calcularValeTransporte(200000, 30, true, 8500);
    expect(vtLimitado.valorCentavos).toBe(8500);
    expect(vtLimitado.limitadoAoFornecido).toBe(true);
  });

  it('aplica FGTS de 8% na CLT e 2% no contrato de aprendizagem', () => {
    const fgtsClt = calcularFgtsDeposito(200000, 'clt', params2026);
    const fgtsAprendiz = calcularFgtsDeposito(200000, 'aprendiz', params2026);

    expect(fgtsClt.valorCentavos).toBe(16000);
    expect(fgtsAprendiz.valorCentavos).toBe(4000);
  });

  it('emite aviso não bloqueante de salário abaixo do piso e permite substituição pelo piso da categoria', () => {
    const abaixoMinimo = validarSalarioPiso({
      salarioBaseCentavos: 150000,
      parametros: params2026,
    });
    expect(abaixoMinimo.abaixoDoPiso).toBe(true);
    expect(abaixoMinimo.aviso).not.toBeNull();

    const acimaMinimoMasAbaixoCategoria = validarSalarioPiso({
      salarioBaseCentavos: 185000,
      pisoCategoriaCentavos: 210000,
      parametros: params2026,
    });
    expect(acimaMinimoMasAbaixoCategoria.abaixoDoPiso).toBe(true);
    expect(acimaMinimoMasAbaixoCategoria.origemPiso).toBe('categoria');
    expect(acimaMinimoMasAbaixoCategoria.pisoReferenciaCentavos).toBe(210000);
  });
});

describe('Aprendiz por horas, Horas Extras CLT, Férias, Passes VT e Ticket PAT', () => {
  it('calcula salário mínimo-hora proporcional do aprendiz em 20h e 30h semanais (2026)', () => {
    const jornada20h = calcularSalarioProporcionalJornada('20h', params2026);
    expect(jornada20h.horasMensais).toBe(100);
    expect(jornada20h.salarioProporcionalCentavos).toBe(73682);

    const jornada30h = calcularSalarioProporcionalJornada('30h', params2026);
    expect(jornada30h.horasMensais).toBe(150);
    expect(jornada30h.salarioProporcionalCentavos).toBe(110523);
  });

  it('calcula horas extras 50%, 100% e reflexo no DSR e alerta quando aprendiz', () => {
    const he = calcularHorasExtrasEDsr({
      salarioBaseCentavos: 220000,
      divisorHoras: 220,
      horasExtras50: 10,
      horasExtras100: 5,
      diasUteisMes: 25,
      domingosFeriadosMes: 5,
    });
    expect(he.valorHoraCentavos).toBe(1000);
    expect(he.valorHe50Centavos).toBe(15000);
    expect(he.valorHe100Centavos).toBe(10000);
    expect(he.valorDsrCentavos).toBe(5000);

    const folhaAprendizComHe = calcularFolhaMensal({
      dataAdmissao: '02/03/2026',
      salarioBaseCentavos: 73682,
      tipoContrato: 'aprendiz',
      jornada: '20h',
      horasExtras50: 2,
      parametros: params2026,
    });
    expect(folhaAprendizComHe.avisos.some((a) => a.codigo === 'APRENDIZ_HORA_EXTRA')).toBe(true);
  });

  it('calcula férias com 1/3 constitucional, abono pecuniário isento e adiantamento de 13º', () => {
    const ferias30 = calcularFerias({
      dataAdmissao: '02/03/2025',
      salarioBaseCentavos: 240000,
      diasFerias: 30,
      dependentes: 1,
      parametros: params2026,
    });
    expect(ferias30.valido).toBe(true);
    expect(ferias30.totalBrutoCentavos).toBe(320000);

    const feriasComAbono = calcularFerias({
      dataAdmissao: '02/03/2025',
      salarioBaseCentavos: 300000,
      diasFerias: 20,
      venderAbonoPecuniario: true,
      adiantarPrimeiraParcela13: true,
      parametros: params2026,
    });
    expect(feriasComAbono.valido).toBe(true);
    expect(feriasComAbono.linhasProventos.some((l) => l.id === 'abono-pecuniario')).toBe(true);
    expect(feriasComAbono.linhasProventos.some((l) => l.id === 'adiantamento-13-ferias')).toBe(true);
  });

  it('calcula passes mensais de vale-transporte e ticket PAT com teto de 20%', () => {
    const passes = calcularPassesValeTransporte({
      tarifaCentavos: 400,
      passesPorDia: 2,
      diasUteisMes: 22,
    });
    expect(passes.totalPassesMes).toBe(44);
    expect(passes.valorTotalRecargaCentavos).toBe(17600);

    const ticket = calcularTicketAlimentacao({
      ativado: true,
      valorDiarioCentavos: 2500,
      diasUteisMes: 22,
      percentualDescontoPat: 25,
    });
    expect(ticket.creditoTotalCentavos).toBe(55000);
    expect(ticket.limitadoAoTetoPat).toBe(true);
    expect(ticket.percentualAplicado).toBe(20);
    expect(ticket.descontoTrabalhadorCentavos).toBe(11000);
    expect(ticket.custoEmpresaCentavos).toBe(44000);
  });

  it('valida piso proporcional para Jovem Aprendiz (20h -> R$ 736,82 sem falso aviso) e aplica tabela 2025', () => {
    const resPiso = validarSalarioPiso({
      salarioBaseCentavos: 73682,
      tipoContrato: 'aprendiz',
      jornada: '20h',
      parametros: params2026,
    });
    expect(resPiso.abaixoDoPiso).toBe(false);
    expect(resPiso.aviso).toBeNull();

    const params2025 = obterParametros(2025);
    expect(params2025.salarioMinimoCentavos).toBe(151800);
    const folha2025 = calcularFolhaMensal({
      dataAdmissao: '02/03/2025',
      salarioBaseCentavos: 151800,
      dependentes: 0,
      valeTransporteAtivo: false,
      parametros: params2025,
    });
    expect(folha2025.valido).toBe(true);
    const linhaInss = folha2025.linhasDescontos.find((d) => d.id === 'desconto-inss');
    expect(linhaInss?.valorCentavos).toBe(11385);
  });

  it('calcula adicional noturno e escolhe o maior adicional entre insalubridade e periculosidade (CLT art. 193 §2º)', () => {
    const folha = calcularFolhaMensal({
      dataAdmissao: '02/03/2025',
      salarioBaseCentavos: 220000,
      jornada: '44h',
      horasNoturnas: 14,
      adicionalInsalubridadePercentual: 20,
      adicionalPericulosidade: true,
      parametros: params2026,
    });
    expect(folha.valido).toBe(true);
    expect(folha.linhasProventos.some((l) => l.id === 'adicional-noturno')).toBe(true);
    // Periculosidade (30% de 2200 = 660,00) > Insalubridade (20% de 1621 = 324,20)
    expect(folha.linhasProventos.some((l) => l.id === 'adicional-periculosidade')).toBe(true);
    expect(folha.linhasProventos.some((l) => l.id === 'adicional-insalubridade')).toBe(false);
    expect(
      folha.avisos.some((a) => a.codigo === 'NAO_ACUMULA_INSALUBRIDADE_PERICULOSIDADE')
    ).toBe(true);
  });

  it('ajusta férias conforme faltas injustificadas (CLT art. 130) e estima passes de VT na rescisão', () => {
    const feriasComFaltas = calcularFerias({
      dataAdmissao: '02/03/2025',
      salarioBaseCentavos: 240000,
      diasFerias: 30,
      faltasInjustificadas: 10,
      parametros: params2026,
    });
    expect(feriasComFaltas.valido).toBe(true);
    expect(feriasComFaltas.avisos.some((a) => a.codigo === 'FERIAS_REDUZIDAS_POR_FALTAS')).toBe(
      true
    );
    // 24 dias de R$ 2.400 = R$ 1.920 + 1/3 (R$ 640) = R$ 2.560
    expect(feriasComFaltas.totalBrutoCentavos).toBe(256000);

    const feriasPerdidas = calcularFerias({
      dataAdmissao: '02/03/2025',
      salarioBaseCentavos: 240000,
      diasFerias: 30,
      faltasInjustificadas: 35,
      parametros: params2026,
    });
    expect(feriasPerdidas.valido).toBe(false);

    const rescisaoComVtPasses = calcularRescisao({
      dataAdmissao: '01/03/2025',
      dataSaida: '15/11/2026',
      salarioBaseCentavos: 200000,
      modalidade: 'sem_justa_causa',
      valeTransporteAtivo: true,
      vtTarifaCentavos: 400,
      vtPassesPorDia: 2,
      vtDiasUteisMes: 22,
      parametros: params2026,
    });
    expect(rescisaoComVtPasses.valido).toBe(true);
    expect(
      rescisaoComVtPasses.linhasBeneficios?.some((l) => l.id === 'beneficio-vt-rescisao')
    ).toBe(true);
  });

  it('suporta anos de parâmetros de 2025 até 2029 (usando 2026 como referência provisória futura)', () => {
    expect([...ANOS_PARAMETROS_SUPORTADOS]).toEqual([2025, 2026, 2027, 2028, 2029]);
    for (const ano of [2027, 2028, 2029]) {
      const paramsFuturo = obterParametros(ano);
      expect(paramsFuturo.ano).toBe(ano);
      expect(paramsFuturo.tabelaProvisoria).toBe(true);
      const res = calcularFolhaMensal({
        dataAdmissao: '02/03/2026',
        salarioBaseCentavos: 200000,
        dependentes: 0,
        valeTransporteAtivo: false,
        parametros: paramsFuturo,
      });
      expect(res.valido).toBe(true);
      expect(res.anoParametros).toBe(ano);
    }
  });
});
