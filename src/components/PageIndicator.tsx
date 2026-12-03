interface PageIndicatorProps {
  page: number;
  onChange: (page: number) => void;
}

export function PageIndicator({ page, onChange }: PageIndicatorProps) {
  return (
    <nav aria-label="Páginas do caderno" className="flex items-center gap-1.5">
      {[0, 1, 2].map((item) => (
        <button
          key={item}
          type="button"
          aria-label={`Ir para página ${item + 1}`}
          aria-current={page === item ? 'step' : undefined}
          onClick={() => onChange(item)}
          className={`min-h-11 min-w-11 rounded-full transition-all duration-150 ${
            page === item
              ? 'border border-laranja bg-laranja px-3 text-xs font-extrabold text-white'
              : 'border border-border bg-surface px-3 text-xs font-extrabold text-fg-muted hover:border-laranja'
          }`}
        >
          0{item + 1}
        </button>
      ))}
    </nav>
  );
}
