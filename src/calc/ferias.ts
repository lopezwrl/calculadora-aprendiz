import { obterParametros, ParametrosAno } from '../config/parametros';
import { parseData } from './datas';
import { formatarCentavos } from './moeda';
import { calcularFgtsDeposito, calcularInssProgressivo, calcularIrrf } from './tributos';
import {
  AvisoCalculo,
  JornadaSemanal,
  LinhaResultado,
  OutroDescontoItem,
  ResultadoCalculo,
  TipoContrato,
} from './types';
import { validarSalarioPiso } from './validacao';

export interface FeriasInput {
  dataAdmissao: string;
  salarioBaseCentavos: number;
  baseInssCentavos?: number;
  diasFerias?: number;
  faltasInjustificadas?: number;
  venderAbonoPecuniario?: boolean;
  adiantarPrimeiraParcela13?: boolean;
  tipoContrato?: TipoContrato;
  jornada?: JornadaSemanal | string;
  dependentes?: number;
  outrosDescontos?: OutroDescontoItem[];
  pisoCategoriaCentavos?: number;
  parametros?: ParametrosAno;
}

/**
 * Calcula quantos dias de férias o trabalhador tem direito conforme o art. 130 da CLT
 * considerando faltas injustificadas no período aquisitivo.
 */
export function calcularDiasDireitoFeriasPorFaltas(faltasInjustificadas: number): number {
  const f = Math.max(0, Math.floor(faltasInjustificadas || 0));
  if (f <= 5) return 30;
  if (f <= 14) return 24;
  if (f <= 23) return 18;
  if (f <= 32) return 12;
  return 0;
}

/**
 * Calcula férias individuais CLT/Aprendiz (arts. 129 a 145 da CLT):
 * - Férias gozadas + 1/3 constitucional (tributáveis para INSS, IRRF e FGTS)
 * - Abono pecuniário opcional de 1/3 (até 10 dias) + 1/3 constitucional (isentos de INSS e IRRF)
 * - Adiantamento opcional da 1ª parcela do 13º salário (50% sem descontos)
 */
export function calcularFerias(input: FeriasInput): ResultadoCalculo {
  const parametros = input.parametros ?? obterParametros();
  const admissao = parseData(input.dataAdmissao);

  if (!admissao) {
    return {
      valido: false,
      erroBloqueante: 'Informe uma data de admissão válida para calcular as férias.',
      modo: 'ferias',
      anoParametros: parametros.ano,
      rotuloBruto: 'Total bruto das férias',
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
      modo: 'ferias',
      anoParametros: parametros.ano,
      rotuloBruto: 'Total bruto das férias',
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

  const faltas = Math.max(0, Math.floor(input.faltasInjustificadas ?? 0));
  const maximoLegalPorFaltas = calcularDiasDireitoFeriasPorFaltas(faltas);
  if (maximoLegalPorFaltas === 0) {
    return {
      valido: false,
      erroBloqueante:
        'Com mais de 32 faltas injustificadas no período aquisitivo, não há direito a férias (art. 130, IV da CLT).',
      modo: 'ferias',
      anoParametros: parametros.ano,
      rotuloBruto: 'Total bruto das férias',
      totalBrutoCentavos: 0,
      totalDescontosCentavos: 0,
      valorLiquidoCentavos: 0,
      linhasProventos: [],
      linhasDescontos: [],
      linhasEncargos: [],
      avisos,
    };
  }

  if (faltas >= 6) {
    avisos.push({
      codigo: 'FERIAS_REDUZIDAS_POR_FALTAS',
      nivel: 'info',
      titulo: 'Férias reduzidas por faltas injustificadas',
      mensagem: `Conforme art. 130 da CLT, ${faltas} faltas injustificadas limitam as férias a ${maximoLegalPorFaltas} dias corridos.`,
    });
  }

  const diasInformados = Math.min(
    maximoLegalPorFaltas,
    Math.max(10, Math.floor(input.diasFerias ?? maximoLegalPorFaltas))
  );
  const venderAbono = Boolean(input.venderAbonoPecuniario);
  const tetoAbono = Math.floor(maximoLegalPorFaltas / 3);
  const diasAbono = venderAbono
    ? Math.min(tetoAbono, Math.max(0, maximoLegalPorFaltas - Math.min(diasInformados, maximoLegalPorFaltas - tetoAbono)))
    : 0;
  const diasGozados = venderAbono
    ? Math.min(diasInformados, maximoLegalPorFaltas - diasAbono)
    : diasInformados;

  const valorFeriasGozadas =
    diasGozados === 30 ? salarioBase : Math.round((salarioBase * diasGozados) / 30);
  const tercoFeriasGozadas = Math.round(valorFeriasGozadas / 3);
  const baseTributavelFerias = valorFeriasGozadas + tercoFeriasGozadas;

  const linhasProventos: LinhaResultado[] = [
    {
      id: 'ferias-gozadas',
      rotulo: `Férias (${diasGozados} dias)`,
      natureza: 'provento',
      baseCentavos: salarioBase,
      formula:
        diasGozados === 30
          ? `${formatarCentavos(salarioBase)} (30 dias integrais)`
          : `${formatarCentavos(salarioBase)} ÷ 30 × ${diasGozados}`,
      valorCentavos: valorFeriasGozadas,
      passos: [
        `Dias de descanso considerados: ${diasGozados} dias.`,
        `Remuneração base das férias: ${formatarCentavos(valorFeriasGozadas)}.`,
      ],
    },
    {
      id: 'terco-constitucional-ferias',
      rotulo: '1/3 constitucional de férias',
      natureza: 'provento',
      baseCentavos: valorFeriasGozadas,
      aliquotaTexto: '1/3',
      formula: `${formatarCentavos(valorFeriasGozadas)} ÷ 3`,
      valorCentavos: tercoFeriasGozadas,
      passos: [
        `Adicional previsto no art. 7º, XVII da Constituição Federal: ${formatarCentavos(valorFeriasGozadas)} ÷ 3 = ${formatarCentavos(tercoFeriasGozadas)}.`,
      ],
    },
  ];

  if (diasAbono > 0) {
    const valorAbono = Math.round((salarioBase * diasAbono) / 30);
    const tercoAbono = Math.round(valorAbono / 3);
    linhasProventos.push({
      id: 'abono-pecuniario',
      rotulo: `Abono pecuniário (${diasAbono} dias vendidos)`,
      natureza: 'provento',
      baseCentavos: salarioBase,
      formula: `${formatarCentavos(salarioBase)} ÷ 30 × ${diasAbono}`,
      valorCentavos: valorAbono,
      passos: [
        `Conversão de 1/3 das férias em dinheiro (art. 143 da CLT): ${diasAbono} dias.`,
        'Verba indenizatória isenta de INSS e IRRF.',
      ],
    });
    linhasProventos.push({
      id: 'terco-abono-pecuniario',
      rotulo: '1/3 sobre abono pecuniário',
      natureza: 'provento',
      baseCentavos: valorAbono,
      aliquotaTexto: '1/3',
      formula: `${formatarCentavos(valorAbono)} ÷ 3 (isento de INSS/IRRF)`,
      valorCentavos: tercoAbono,
      passos: [
        `Terço constitucional incidente sobre o abono pecuniário: ${formatarCentavos(tercoAbono)}.`,
      ],
    });
  }

  if (input.adiantarPrimeiraParcela13) {
    const valorAdiantamento13 = Math.round(salarioBase / 2);
    linhasProventos.push({
      id: 'adiantamento-13-ferias',
      rotulo: 'Adiantamento 1ª parcela do 13º',
      natureza: 'provento',
      baseCentavos: salarioBase,
      aliquotaTexto: '50%',
      formula: `${formatarCentavos(salarioBase)} ÷ 2 (sem descontos)`,
      valorCentavos: valorAdiantamento13,
      passos: [
        'Adiantamento de 50% do salário base solicitado para recebimento junto às férias.',
        'INSS e IRRF do 13º são descontados somente na 2ª parcela, em dezembro.',
      ],
    });
  }

  const baseInssFerias =
    input.baseInssCentavos !== undefined &&
    input.baseInssCentavos > 0 &&
    input.baseInssCentavos !== salarioBase &&
    diasGozados === 30
      ? Math.round(input.baseInssCentavos + Math.round(input.baseInssCentavos / 3))
      : baseTributavelFerias;

  const linhasDescontos: LinhaResultado[] = [];

  const inss = calcularInssProgressivo(baseInssFerias, parametros);
  if (inss.valorCentavos > 0) {
    linhasDescontos.push({
      id: 'desconto-inss-ferias',
      rotulo: 'INSS sobre férias + 1/3',
      natureza: 'desconto',
      baseCentavos: inss.baseConsideradaCentavos,
      aliquotaTexto: inss.aliquotaTexto,
      formula: inss.formulaLegivel,
      valorCentavos: inss.valorCentavos,
      passos: [
        'Incide sobre as férias gozadas + 1/3 constitucional (abono pecuniário é isento).',
        ...inss.passos,
      ],
    });
  }

  const irrf = calcularIrrf(
    baseTributavelFerias,
    inss.valorCentavos,
    input.dependentes ?? 0,
    parametros
  );
  if (irrf.valorCentavos > 0) {
    linhasDescontos.push({
      id: 'desconto-irrf-ferias',
      rotulo: 'IRRF sobre férias + 1/3',
      natureza: 'desconto',
      baseCentavos: irrf.baseCalculoCentavos,
      aliquotaTexto: irrf.aliquotaTexto,
      formula: irrf.formulaLegivel,
      valorCentavos: irrf.valorCentavos,
      passos: [
        'Apurado em separado sobre férias gozadas + 1/3 constitucional.',
        ...irrf.passos,
      ],
    });
  }

  (input.outrosDescontos ?? []).forEach((item, idx) => {
    const val = Math.max(0, Math.round(item.valorCentavos));
    if (val > 0) {
      const desc = item.descricao.trim() || 'Outros descontos';
      linhasDescontos.push({
        id: `outro-desconto-ferias-${idx}`,
        rotulo: desc,
        natureza: 'desconto',
        baseCentavos: baseTributavelFerias,
        aliquotaTexto: 'Valor fixo',
        formula: `Desconto informado: ${formatarCentavos(val)}`,
        valorCentavos: val,
        passos: [`Desconto manual registrado sob "${desc}": ${formatarCentavos(val)}.`],
      });
    }
  });

  const fgts = calcularFgtsDeposito(baseTributavelFerias, tipoContrato, parametros);
  const linhasEncargos: LinhaResultado[] = [
    {
      id: 'encargo-fgts-ferias',
      rotulo: `FGTS sobre férias (${fgts.aliquotaTexto})`,
      natureza: 'encargo',
      baseCentavos: baseTributavelFerias,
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
    modo: 'ferias',
    anoParametros: parametros.ano,
    rotuloBruto: 'Total bruto das férias',
    totalBrutoCentavos,
    totalDescontosCentavos,
    valorLiquidoCentavos,
    linhasProventos,
    linhasDescontos,
    linhasEncargos,
    avisos,
  };
}
