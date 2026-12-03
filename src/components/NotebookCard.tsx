import { ReactNode } from 'react';

interface NotebookCardProps {
  page: number;
  onPageChange: (page: number) => void;
  children: ReactNode;
  onKeyDown?: (event: React.KeyboardEvent<HTMLDivElement>) => void;
}

export function NotebookCard({
  page,
  onPageChange,
  children,
  onKeyDown,
}: NotebookCardProps) {
  return (
    <div
      role="group"
      aria-label="Caderno de dados"
      tabIndex={-1}
      onKeyDown={onKeyDown}
      className="notebook-card relative flex min-w-0 flex-col overflow-hidden"
    >
      <div className="flex flex-wrap items-center justify-between border-b border-border bg-surface-subtle/60 px-4 py-2.5 gap-2">
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-laranja shrink-0" aria-hidden="true" />
          <h2 className="font-display text-sm font-extrabold text-fg">
            Preenchimento de Dados (Sem rolagem)
          </h2>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onPageChange(0)}
            aria-label="Ir para página 1"
            className={`rounded-md px-2.5 py-1 text-xs font-bold transition-colors ${
              page === 0 ? 'bg-azul text-white' : 'bg-surface text-fg-muted border border-border hover:text-fg'
            }`}
          >
            01. Remuneração
          </button>
          <button
            type="button"
            onClick={() => onPageChange(1)}
            aria-label="Ir para página 2"
            className={`rounded-md px-2.5 py-1 text-xs font-bold transition-colors ${
              page === 1 ? 'bg-azul text-white' : 'bg-surface text-fg-muted border border-border hover:text-fg'
            }`}
          >
            02. Contrato
          </button>
          <button
            type="button"
            onClick={() => onPageChange(2)}
            aria-label="Ir para página 3"
            className={`rounded-md px-2.5 py-1 text-xs font-bold transition-colors ${
              page === 2 ? 'bg-azul text-white' : 'bg-surface text-fg-muted border border-border hover:text-fg'
            }`}
          >
            03. Benefícios
          </button>
        </div>
      </div>
      {children}
    </div>
  );
}
