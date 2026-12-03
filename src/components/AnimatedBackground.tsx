import { motion } from 'framer-motion';

interface AnimatedBackgroundProps {
  animacoesAtivas?: boolean;
}

const COR_OLIVA = 'rgba(65, 74, 55, 0.44)';
const COR_BRONZE = 'rgba(153, 116, 74, 0.54)';
const COR_OLIVA_SUAVE = 'rgba(65, 74, 55, 0.30)';
const COR_BRONZE_SUAVE = 'rgba(153, 116, 74, 0.38)';

const SINAIS_FLUXO = [
  // Margem esquerda visivel
  { id: 'l1', sinal: '+', left: '1.2%', dur: '11s', delay: '-2s', cor: COR_OLIVA, tam: 'text-3xl sm:text-4xl' },
  { id: 'l2', sinal: '-', left: '2.4%', dur: '14s', delay: '-7s', cor: COR_BRONZE, tam: 'text-4xl sm:text-5xl' },
  { id: 'l3', sinal: '%', left: '1.5%', dur: '16s', delay: '-11s', cor: COR_OLIVA, tam: 'text-2xl sm:text-3xl' },
  // Área central-esquerda
  { id: 'c1', sinal: '×', left: '14%', dur: '15s', delay: '-4s', cor: COR_OLIVA_SUAVE, tam: 'text-3xl' },
  { id: 'c2', sinal: '+', left: '28%', dur: '13s', delay: '-9s', cor: COR_BRONZE_SUAVE, tam: 'text-4xl' },
  { id: 'c3', sinal: '÷', left: '42%', dur: '17s', delay: '-13s', cor: COR_OLIVA_SUAVE, tam: 'text-3xl' },
  // Vão central entre formulário e holerite (sempre visivel)
  { id: 'g1', sinal: '+', left: '56.2%', dur: '12s', delay: '-1s', cor: COR_OLIVA, tam: 'text-3xl sm:text-4xl' },
  { id: 'g2', sinal: '-', left: '57.6%', dur: '15s', delay: '-6s', cor: COR_BRONZE, tam: 'text-4xl sm:text-5xl' },
  { id: 'g3', sinal: '=', left: '56.8%', dur: '13s', delay: '-10s', cor: COR_OLIVA, tam: 'text-3xl sm:text-4xl' },
  // Área direita
  { id: 'r1', sinal: '%', left: '72%', dur: '16s', delay: '-5s', cor: COR_BRONZE_SUAVE, tam: 'text-3xl' },
  { id: 'r2', sinal: '×', left: '85%', dur: '14s', delay: '-11s', cor: COR_OLIVA_SUAVE, tam: 'text-3xl' },
  // Margem direita visivel
  { id: 'e1', sinal: '+', left: '95.8%', dur: '12s', delay: '-3s', cor: COR_BRONZE, tam: 'text-3xl sm:text-4xl' },
  { id: 'e2', sinal: '-', left: '97.2%', dur: '15s', delay: '-8s', cor: COR_OLIVA, tam: 'text-4xl sm:text-5xl' },
  { id: 'e3', sinal: '÷', left: '96.2%', dur: '13s', delay: '-12s', cor: COR_BRONZE, tam: 'text-2xl sm:text-3xl' },
];

export function AnimatedBackground({ animacoesAtivas = true }: AnimatedBackgroundProps) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none bg-bg"
    >
      {/* Grade sutil */}
      <div
        className="absolute inset-0 opacity-35"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(153, 116, 74, 0.13) 1px, transparent 1px), linear-gradient(to bottom, rgba(153, 116, 74, 0.13) 1px, transparent 1px)',
          backgroundSize: '48px 48px',
          maskImage: 'radial-gradient(ellipse 92% 82% at 50% 35%, black 45%, transparent 100%)',
          WebkitMaskImage:
            'radial-gradient(ellipse 92% 82% at 50% 35%, black 45%, transparent 100%)',
        }}
      />

      {/* Orbes suaves nas cores do site */}
      <motion.div
        animate={
          animacoesAtivas
            ? {
                x: [0, -60, 30, 0],
                y: [0, 40, -20, 0],
              }
            : undefined
        }
        transition={{ duration: 18, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute -right-24 -top-20 h-[440px] w-[440px] rounded-full blur-3xl sm:h-[560px] sm:w-[560px]"
        style={{
          background:
            'radial-gradient(circle, rgba(219, 194, 166, 0.85) 0%, rgba(153, 116, 74, 0.22) 55%, transparent 78%)',
          willChange: 'transform',
        }}
      />

      <motion.div
        animate={
          animacoesAtivas
            ? {
                x: [0, 50, -20, 0],
                y: [0, -45, 30, 0],
              }
            : undefined
        }
        transition={{ duration: 22, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute -left-24 bottom-[-8%] h-[400px] w-[400px] rounded-full blur-3xl sm:h-[520px] sm:w-[520px]"
        style={{
          background:
            'radial-gradient(circle, rgba(65, 74, 55, 0.24) 0%, rgba(153, 116, 74, 0.12) 55%, transparent 78%)',
          willChange: 'transform',
        }}
      />

      {/* Fluxo contínuo de sinais da matemática (+ - × ÷ % =) subindo pela tela */}
      {animacoesAtivas &&
        SINAIS_FLUXO.map((item) => (
          <span
            key={item.id}
            className={`simbolo-subindo font-display font-extrabold leading-none ${item.tam}`}
            style={{
              left: item.left,
              color: item.cor,
              animationDuration: item.dur,
              animationDelay: item.delay,
            }}
          >
            {item.sinal}
          </span>
        ))}
    </div>
  );
}
