import { DATA_ULTIMA_CONFERENCIA } from '../config/parametros';
import { formatarCentavos, LinhaResultado, ResultadoCalculo } from '../calc';

export interface MetadadosPdf {
  nomeTrabalhador?: string;
  dataAdmissao?: string;
  dataSaida?: string;
  descricaoModo: string;
  tipoContrato?: string;
  jornada?: string;
}

const COR_PRINCIPAL: [number, number, number] = [65, 74, 55]; // #414A37
const COR_SECUNDARIA: [number, number, number] = [153, 116, 74]; // #99744A
const COR_DETALHE: [number, number, number] = [219, 194, 166]; // #DBC2A6
const COR_FUNDO_SUAVE: [number, number, number] = [247, 244, 238]; // #F7F4EE
const COR_TEXTO: [number, number, number] = [31, 36, 26]; // #1F241A
const COR_MUTED: [number, number, number] = [94, 99, 86]; // #5E6356
const COR_BORDA: [number, number, number] = [223, 211, 195]; // #DFD3C3

export async function gerarPdfDemonstrativo(
  resultado: ResultadoCalculo,
  meta: MetadadosPdf
): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const margem = 40;
  const larguraPagina = doc.internal.pageSize.getWidth();
  const alturaPagina = doc.internal.pageSize.getHeight();
  const larguraUtil = larguraPagina - margem * 2;
  let y = 36;

  const garantirEspaco = (alturaNecessaria: number) => {
    if (y + alturaNecessaria > alturaPagina - 58) {
      doc.addPage();
      y = 42;
      doc.setFillColor(...COR_PRINCIPAL);
      doc.rect(margem, y, larguraUtil, 3, 'F');
      y += 16;
    }
  };

  // Faixa superior em 3 blocos da paleta (#414A37 / #99744A / #DBC2A6)
  doc.setFillColor(...COR_DETALHE);
  doc.rect(margem, y, larguraUtil * 0.6, 5, 'F');
  doc.setFillColor(...COR_SECUNDARIA);
  doc.rect(margem + larguraUtil * 0.6, y, larguraUtil * 0.4, 5, 'F');
  y += 5;

  // Bloco principal do cabeçalho (#414A37)
  doc.setFillColor(...COR_PRINCIPAL);
  doc.rect(margem, y, larguraUtil, 92, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text('Calculadora CLT', margem + 18, y + 26);

  doc.setTextColor(...COR_DETALHE);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  const linhaModo = [meta.descricaoModo, meta.tipoContrato, meta.jornada ? `${meta.jornada}/sem` : null]
    .filter(Boolean)
    .join('  |  ');
  doc.text(linhaModo, margem + 18, y + 45);

  const subtituloDatas = [
    meta.nomeTrabalhador ? `Trabalhador: ${meta.nomeTrabalhador}` : null,
    meta.dataAdmissao ? `Admissao: ${meta.dataAdmissao}` : null,
    meta.dataSaida ? `Saida: ${meta.dataSaida}` : null,
  ]
    .filter(Boolean)
    .join('   |   ');

  if (subtituloDatas) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.8);
    doc.setTextColor(247, 244, 238);
    doc.text(subtituloDatas, margem + 18, y + 66);
  }

  // Caixa destaque do líquido (#DBC2A6) dentro do cabeçalho
  const caixaW = 164;
  const caixaX = larguraPagina - margem - caixaW - 14;
  doc.setFillColor(...COR_DETALHE);
  doc.roundedRect(caixaX, y + 14, caixaW, 64, 6, 6, 'F');

  doc.setTextColor(...COR_PRINCIPAL);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text('LIQUIDO A RECEBER', caixaX + caixaW - 12, y + 32, { align: 'right' });

  doc.setTextColor(...COR_TEXTO);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text(formatarCentavos(resultado.valorLiquidoCentavos), caixaX + caixaW - 12, y + 58, {
    align: 'right',
  });

  y += 108;

  // 3 cartões de resumo com borda suave e fundo #F7F4EE
  const gapCard = 10;
  const cardW = (larguraUtil - gapCard * 2) / 3;
  const cards = [
    {
      titulo: resultado.rotuloBruto.toUpperCase(),
      valor: formatarCentavos(resultado.totalBrutoCentavos),
      destaque: false,
    },
    {
      titulo: 'TOTAL DE DESCONTOS',
      valor: formatarCentavos(resultado.totalDescontosCentavos),
      destaque: false,
    },
    {
      titulo: 'VALOR LIQUIDO',
      valor: formatarCentavos(resultado.valorLiquidoCentavos),
      destaque: true,
    },
  ];

  cards.forEach((c, i) => {
    const cx = margem + i * (cardW + gapCard);
    doc.setFillColor(...(c.destaque ? COR_DETALHE : COR_FUNDO_SUAVE));
    doc.setDrawColor(...(c.destaque ? COR_SECUNDARIA : COR_BORDA));
    doc.roundedRect(cx, y, cardW, 50, 5, 5, 'FD');

    doc.setTextColor(...COR_MUTED);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.text(c.titulo, cx + 12, y + 18);

    doc.setTextColor(...(c.destaque ? COR_PRINCIPAL : COR_TEXTO));
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text(c.valor, cx + 12, y + 38);
  });

  y += 70;

  const desenharSecao = (titulo: string, linhas: LinhaResultado[], isDesconto = false) => {
    if (linhas.length === 0) return;
    garantirEspaco(48);

    doc.setTextColor(...COR_PRINCIPAL);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text(titulo.toUpperCase(), margem, y);
    y += 6;

    doc.setDrawColor(...COR_SECUNDARIA);
    doc.setLineWidth(1.2);
    doc.line(margem, y, larguraPagina - margem, y);
    doc.setLineWidth(0.5);
    y += 14;

    linhas.forEach((linha, idx) => {
      const colRotuloW = 185;
      const colFormulaW = 205;
      const rotuloQuebrado = doc.splitTextToSize(linha.rotulo, colRotuloW) as string[];
      const formulaQuebrada = doc.splitTextToSize(linha.formula, colFormulaW) as string[];
      const qtdLinhas = Math.max(rotuloQuebrado.length, formulaQuebrada.length);
      const alturaLinha = Math.max(24, qtdLinhas * 12 + 10);

      garantirEspaco(alturaLinha + 4);

      if (idx % 2 === 0) {
        doc.setFillColor(...COR_FUNDO_SUAVE);
        doc.rect(margem, y - 10, larguraUtil, alturaLinha, 'F');
      }

      doc.setTextColor(...COR_TEXTO);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.text(rotuloQuebrado, margem + 6, y + 2);

      doc.setFont('helvetica', 'normal');
      doc.setTextColor(...COR_MUTED);
      doc.setFontSize(8.2);
      doc.text(formulaQuebrada, margem + colRotuloW + 16, y + 2);

      if (isDesconto) {
        doc.setTextColor(140, 43, 43);
      } else {
        doc.setTextColor(...COR_PRINCIPAL);
      }
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      const valorTexto = `${isDesconto ? '- ' : ''}${formatarCentavos(linha.valorCentavos)}`;
      doc.text(valorTexto, larguraPagina - margem - 6, y + 2, { align: 'right' });

      y += alturaLinha;
      doc.setDrawColor(...COR_BORDA);
      doc.line(margem, y - 8, larguraPagina - margem, y - 8);
    });

    y += 10;
  };

  desenharSecao('Proventos e verbas', resultado.linhasProventos, false);
  desenharSecao('Descontos legais e contratuais', resultado.linhasDescontos, true);
  if (resultado.linhasBeneficios && resultado.linhasBeneficios.length > 0) {
    desenharSecao('Transporte e Ticket no mes (beneficios)', resultado.linhasBeneficios, false);
  }
  if (resultado.parcelasDecimoTerceiro && resultado.parcelasDecimoTerceiro.length > 0) {
    desenharSecao('Cronograma de parcelas do 13o salario', resultado.parcelasDecimoTerceiro, false);
  }
  desenharSecao('Encargos da empresa (informativo)', resultado.linhasEncargos, false);

  if (resultado.avisos.length > 0) {
    garantirEspaco(54);
    doc.setFillColor(...COR_DETALHE);
    doc.roundedRect(margem, y, larguraUtil, 18 + resultado.avisos.length * 14, 4, 4, 'F');
    doc.setTextColor(...COR_TEXTO);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.text('Observacoes legais:', margem + 10, y + 14);
    doc.setFont('helvetica', 'normal');
    resultado.avisos.forEach((av, i) => {
      const textoLimpo = doc.splitTextToSize(`- ${av.mensagem}`, larguraUtil - 20)[0] ?? av.mensagem;
      doc.text(textoLimpo, margem + 10, y + 28 + i * 13);
    });
    y += 28 + resultado.avisos.length * 14;
  }

  // Rodapé com numeração em todas as páginas
  const totalPaginas = doc.getNumberOfPages();
  for (let p = 1; p <= totalPaginas; p += 1) {
    doc.setPage(p);
    doc.setDrawColor(...COR_BORDA);
    doc.line(margem, alturaPagina - 42, larguraPagina - margem, alturaPagina - 42);
    doc.setTextColor(...COR_MUTED);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.text(
      `Estimativa informativa. Parametros ${resultado.anoParametros} conferidos em ${DATA_ULTIMA_CONFERENCIA}.`,
      margem,
      alturaPagina - 26
    );
    doc.text(`Pagina ${p} de ${totalPaginas}`, larguraPagina - margem, alturaPagina - 26, {
      align: 'right',
    });
  }

  doc.save(`demonstrativo-clt-${resultado.modo}.pdf`);
}
