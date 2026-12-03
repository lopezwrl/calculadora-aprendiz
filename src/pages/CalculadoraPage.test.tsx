import '@testing-library/jest-dom/vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { App } from '../App';
import { separarDetalheRotuloEMemoria } from '../components/ResumoCalculoAoVivo';

function luminanciaRelativa(hex: string): number {
  const limpo = hex.replace('#', '');
  const r = parseInt(limpo.slice(0, 2), 16) / 255;
  const g = parseInt(limpo.slice(2, 4), 16) / 255;
  const b = parseInt(limpo.slice(4, 6), 16) / 255;
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function razaoContraste(hexA: string, hexB: string): number {
  const l1 = luminanciaRelativa(hexA);
  const l2 = luminanciaRelativa(hexB);
  const claro = Math.max(l1, l2);
  const escuro = Math.min(l1, l2);
  return (claro + 0.05) / (escuro + 0.05);
}

describe('Interface Calculadora CLT', () => {
  it('renderiza cabeçalho limpo, abas, menu único de exemplos e cálculo ao vivo', async () => {
    render(<App />);

    expect(screen.getByText('Calculadora CLT')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Como calculamos/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Histórico/i })).toBeInTheDocument();
    expect(screen.queryByText(/99% fiel/i)).not.toBeInTheDocument();

    expect(screen.getByRole('tab', { name: /Folha e Horas/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /13º Salário/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Férias/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Rescisão/i })).toBeInTheDocument();

    // Exemplo inicial: Aprendiz 4h/dia (R$ 736,82) com 44 passes VT
    expect(screen.getAllByText('Cálculo ao vivo').length).toBeGreaterThan(0);
    expect(screen.getAllByText(/44 passes/i).length).toBeGreaterThan(0);

    // Seleciona CLT Comércio + Ticket pelo menu único
    fireEvent.click(screen.getByRole('button', { name: /Exemplo:/i }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'CLT Comércio + Ticket' }));
    await waitFor(() => {
      expect(screen.getAllByText(/Ticket/i).length).toBeGreaterThan(0);
    });

    // Alterna para Férias 30 dias pelo menu
    fireEvent.click(screen.getByRole('button', { name: /Exemplo:/i }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Férias 30 dias' }));
    await waitFor(() => {
      expect(screen.getByText(/1\/3 constitucional de férias/i)).toBeInTheDocument();
    });

    // Alterna para Rescisão CLT pelo menu
    fireEvent.click(screen.getByRole('button', { name: /Exemplo:/i }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Rescisão CLT' }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Revisar verbas da rescisão/i })).toBeInTheDocument();
    });
  });

  it('abre visão dos 4 cálculos juntos, separa rótulo e memória e permite fluxo completo de rescisão', async () => {
    window.scrollTo = () => {};
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: /Ver os 4 cálculos juntos/i }));
    await waitFor(() => {
      expect(screen.getByLabelText('Resumo geral da folha importada')).toBeInTheDocument();
    });

    const avisoSeparado = separarDetalheRotuloEMemoria({
      id: 'aviso-previo-indenizado',
      rotulo: 'Aviso prévio indenizado (30 dias)',
      natureza: 'provento',
      baseCentavos: 71200,
      formula: 'R$ 712,00 ÷ 30 × 30',
      valorCentavos: 71200,
      passos: [],
    });
    expect(avisoSeparado.rotuloLimpo).toBe('Aviso prévio indenizado');
    expect(avisoSeparado.memoria).toBe('30 dias · R$ 712,00 ÷ 30 × 30');

    fireEvent.click(screen.getByRole('button', { name: 'Preencher manualmente' }));
    await waitFor(() => {
      expect(screen.getByText('Digite o salário para começar')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Carregar exemplo/i }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Rescisão CLT' }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Revisar verbas da rescisão/i })).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('button', { name: /Revisar verbas da rescisão/i }));

    await waitFor(() => {
      expect(screen.getByText('Verbas da modalidade selecionada')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Concluir cálculo' }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Editar dados' })).toBeInTheDocument();
    });
    expect(screen.getByRole('button', { name: /Baixar demonstrativo \(PDF\)/i })).toBeInTheDocument();
  });

  it('garante contraste WCAG AA na nova paleta oficial #414A37, #99744A e #DBC2A6', () => {
    expect(razaoContraste('#FFFFFF', '#414A37')).toBeGreaterThanOrEqual(4.5);
    expect(razaoContraste('#414A37', '#DBC2A6')).toBeGreaterThanOrEqual(4.5);
    expect(razaoContraste('#1F241A', '#DBC2A6')).toBeGreaterThanOrEqual(4.5);
    expect(razaoContraste('#1F241A', '#F7F4EE')).toBeGreaterThanOrEqual(4.5);
    expect(razaoContraste('#1F241A', '#99744A')).toBeGreaterThanOrEqual(3);
  });
});
