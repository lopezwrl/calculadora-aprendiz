import { ParametrosAno } from '../config/parametros';
import { formatarCentavos } from './moeda';
import { JornadaSemanal } from './types';

export const HORAS_MENSAIS_POR_JORNADA: Record<JornadaSemanal, number> = {
  '44h': 220,
  '40h': 200,
  '36h': 180,
  '30h': 150,
  '24h': 120,
  '20h': 100,
};

export interface ResultadoSalarioAprendiz {
  horasSemanais: number;
  horasMensais: number;
  valorHoraMinimoCentavos: number;
  salarioProporcionalCentavos: number;
  formulaLegivel: string;
}

/**
 * Calcula o salário mínimo proporcional do aprendiz (Lei nº 10.097/2000 e art. 428 § 2º da CLT)
 * usando o salário mínimo-hora nacional (ou piso informado) multiplicado pelo divisor mensal da jornada.
 */
export function calcularSalarioProporcionalJornada(
  jornada: JornadaSemanal | string,
  parametros: ParametrosAno,
  pisoReferenciaCentavos?: number
): ResultadoSalarioAprendiz {
  const horasMensais =
    HORAS_MENSAIS_POR_JORNADA[jornada as JornadaSemanal] ?? 220;
  const horasSemanais = Math.round(horasMensais / 5);
  const pisoBase =
    pisoReferenciaCentavos && pisoReferenciaCentavos > 0
      ? pisoReferenciaCentavos
      : parametros.salarioMinimoCentavos;

  const valorHoraMinimoCentavos = Math.round(pisoBase / 220);
  const salarioProporcionalCentavos = Math.round((pisoBase * horasMensais) / 220);

  return {
    horasSemanais,
    horasMensais,
    valorHoraMinimoCentavos,
    salarioProporcionalCentavos,
    formulaLegivel: `${formatarCentavos(pisoBase)} ÷ 220h × ${horasMensais}h`,
  };
}

export interface HorasExtrasInput {
  salarioBaseCentavos: number;
  divisorHoras: number;
  horasExtras50?: number;
  horasExtras100?: number;
  diasUteisMes?: number;
  domingosFeriadosMes?: number;
}

export interface ResultadoHorasExtras {
  valorHoraCentavos: number;
  valorHe50Centavos: number;
  valorHe100Centavos: number;
  valorDsrCentavos: number;
  totalAdicionalHorasCentavos: number;
  passosHe50: string[];
  passosHe100: string[];
  passosDsr: string[];
}

/**
 * Calcula horas extras (50% e 100%) e reflexo no Descanso Semanal Remunerado (DSR, Súmula 172 do TST).
 */
export function calcularHorasExtrasEDsr(input: HorasExtrasInput): ResultadoHorasExtras {
  const salario = Math.max(0, Math.round(input.salarioBaseCentavos));
  const divisor = Math.max(1, Math.round(input.divisorHoras || 220));
  const qtd50 = Math.max(0, Number(input.horasExtras50 || 0));
  const qtd100 = Math.max(0, Number(input.horasExtras100 || 0));
  const diasUteis = Math.max(1, Math.floor(input.diasUteisMes || 25));
  const domingosFeriados = Math.max(0, Math.floor(input.domingosFeriadosMes ?? 5));

  const valorHoraExato = salario / divisor;
  const valorHoraCentavos = Math.round(valorHoraExato);
  const valorHe50Centavos = qtd50 > 0 ? Math.round(valorHoraExato * 1.5 * qtd50) : 0;
  const valorHe100Centavos = qtd100 > 0 ? Math.round(valorHoraExato * 2.0 * qtd100) : 0;
  const somaHe = valorHe50Centavos + valorHe100Centavos;
  const valorDsrCentavos =
    somaHe > 0 && domingosFeriados > 0
      ? Math.round((somaHe / diasUteis) * domingosFeriados)
      : 0;

  return {
    valorHoraCentavos,
    valorHe50Centavos,
    valorHe100Centavos,
    valorDsrCentavos,
    totalAdicionalHorasCentavos: somaHe + valorDsrCentavos,
    passosHe50:
      qtd50 > 0
        ? [
            `Valor da hora normal: ${formatarCentavos(salario)} ÷ ${divisor}h = ${formatarCentavos(valorHoraCentavos)}.`,
            `Adicional de 50%: ${formatarCentavos(valorHoraCentavos)} × 1,5 × ${qtd50}h = ${formatarCentavos(valorHe50Centavos)}.`,
          ]
        : [],
    passosHe100:
      qtd100 > 0
        ? [
            `Valor da hora normal: ${formatarCentavos(salario)} ÷ ${divisor}h = ${formatarCentavos(valorHoraCentavos)}.`,
            `Adicional de 100% (domingo/feriado): ${formatarCentavos(valorHoraCentavos)} × 2 × ${qtd100}h = ${formatarCentavos(valorHe100Centavos)}.`,
          ]
        : [],
    passosDsr:
      valorDsrCentavos > 0
        ? [
            `Soma das horas extras: ${formatarCentavos(somaHe)}.`,
            `Reflexo no DSR (Súmula 172 do TST): ${formatarCentavos(somaHe)} ÷ ${diasUteis} dias úteis × ${domingosFeriados} domingos/feriados = ${formatarCentavos(valorDsrCentavos)}.`,
          ]
        : [],
  };
}
