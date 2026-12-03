import { useState } from 'react';
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from 'framer-motion';
import { Briefcase, CalendarDays, FileCheck2, Umbrella } from 'lucide-react';
import { ModoCalculo } from '../calc';

interface TabSwitcherProps {
  value: ModoCalculo;
  onChange: (mode: ModoCalculo) => void;
}

const tabs: Array<{
  value: ModoCalculo;
  label: string;
  mobileLabel: string;
  icon: typeof Briefcase;
}> = [
  { value: 'folha', label: 'Folha e Horas', mobileLabel: 'Folha', icon: Briefcase },
  { value: 'decimo_terceiro', label: '13º Salário', mobileLabel: '13º', icon: CalendarDays },
  { value: 'ferias', label: 'Férias', mobileLabel: 'Férias', icon: Umbrella },
  { value: 'rescisao', label: 'Rescisão', mobileLabel: 'Rescisão', icon: FileCheck2 },
];

export function TabSwitcher({ value, onChange }: TabSwitcherProps) {
  const reduceMotion = Boolean(useReducedMotion());
  const [hoveredTab, setHoveredTab] = useState<ModoCalculo | null>(null);

  return (
    <div className="no-print w-full" role="tablist" aria-label="Modo de cálculo">
      <LayoutGroup id="modo-calculo-tabs">
        <div
          onMouseLeave={() => setHoveredTab(null)}
          className="relative flex w-full items-center gap-1 overflow-x-auto border-b border-border pb-0.5"
        >
          {tabs.map((tab) => {
            const ativo = value === tab.value;
            const emHover = hoveredTab === tab.value;
            const Icone = tab.icon;

            return (
              <motion.button
                key={tab.value}
                type="button"
                role="tab"
                aria-selected={ativo}
                aria-label={tab.label}
                whileTap={reduceMotion ? undefined : { scale: 0.97 }}
                onMouseEnter={() => setHoveredTab(tab.value)}
                onFocus={() => setHoveredTab(tab.value)}
                onBlur={() => setHoveredTab((atual) => (atual === tab.value ? null : atual))}
                onClick={() => onChange(tab.value)}
                className={`relative flex min-h-[46px] shrink-0 cursor-pointer items-center gap-2 px-3 py-2.5 text-left transition-colors duration-150 focus-visible:z-10 sm:px-4 ${
                  ativo
                    ? 'text-olive'
                    : emHover
                      ? 'text-fg'
                      : 'text-fg-muted'
                }`}
              >
                {/* Pílula suave que desliza ao passar o mouse */}
                <AnimatePresence>
                  {emHover && (
                    <motion.span
                      layoutId="tab-hover-pill"
                      initial={reduceMotion ? false : { opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={
                        reduceMotion
                          ? { duration: 0 }
                          : { type: 'spring', stiffness: 420, damping: 32 }
                      }
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0.5 inset-y-1.5 rounded-lg bg-sand/65"
                    />
                  )}
                </AnimatePresence>

                <Icone
                  className={`relative z-10 h-4 w-4 shrink-0 transition-colors duration-150 ${
                    ativo ? 'text-olive' : emHover ? 'text-bronze' : 'text-bronze/80'
                  }`}
                  aria-hidden="true"
                />

                <span
                  className={`relative z-10 whitespace-nowrap font-display text-xs tracking-tight sm:text-sm ${
                    ativo ? 'font-extrabold' : 'font-bold'
                  }`}
                >
                  <span className="sm:hidden">{tab.mobileLabel}</span>
                  <span className="hidden sm:inline">{tab.label}</span>
                </span>

                {/* Barra inferior que desliza entre as abas ao clicar */}
                {ativo && (
                  <motion.span
                    layoutId="tab-active-underline"
                    transition={
                      reduceMotion
                        ? { duration: 0 }
                        : { type: 'spring', stiffness: 420, damping: 34 }
                    }
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-1.5 bottom-0 z-10 h-[3px] rounded-full bg-olive"
                  />
                )}
              </motion.button>
            );
          })}
        </div>
      </LayoutGroup>
    </div>
  );
}
