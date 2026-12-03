/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Nova paleta oficial: Principal #414A37 | Secundária #99744A | Detalhes #DBC2A6
        olive: {
          DEFAULT: '#414A37',
          hover: '#343C2B',
          deep: '#2B3224',
          soft: '#EEF1EA',
        },
        bronze: {
          DEFAULT: '#99744A',
          hover: '#7D5E3A',
          deep: '#61482B',
          soft: '#F5EFE6',
        },
        sand: {
          DEFAULT: '#DBC2A6',
          soft: '#F4ECE1',
          tint: '#FAF6F0',
        },
        // Tokens semânticos unificados
        bg: 'var(--bg-page)',
        surface: 'var(--bg-surface)',
        'surface-subtle': 'var(--bg-surface-subtle)',
        'surface-warm': 'var(--bg-surface-warm)',
        'input-bg': 'var(--bg-input)',
        border: 'var(--border-default)',
        'border-strong': 'var(--border-strong)',
        'border-input': 'var(--border-input)',
        fg: 'var(--text-primary)',
        'fg-muted': 'var(--text-secondary)',
        'fg-subtle': 'var(--text-muted)',
        brand: 'var(--brand-primary)',
        'brand-hover': 'var(--brand-hover)',
        secondary: 'var(--brand-secondary)',
        accent: 'var(--brand-accent)',
        status: {
          success: 'var(--status-success)',
          'success-bg': 'var(--status-success-bg)',
          warning: 'var(--status-warning)',
          'warning-bg': 'var(--status-warning-bg)',
          error: 'var(--status-error)',
          'error-bg': 'var(--status-error-bg)',
        },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['"Bricolage Grotesque"', 'system-ui', '-apple-system', 'sans-serif'],
        mono: [
          '"IBM Plex Mono"',
          '"JetBrains Mono"',
          'ui-monospace',
          'SFMono-Regular',
          'Menlo',
          'Consolas',
          'monospace',
        ],
      },
      fontSize: {
        xs: ['13px', { lineHeight: '19px' }],
        sm: ['14px', { lineHeight: '21px' }],
        base: ['16px', { lineHeight: '24px' }],
        lg: ['20px', { lineHeight: '28px' }],
        xl: ['28px', { lineHeight: '34px' }],
        '2xl': ['36px', { lineHeight: '42px' }],
      },
      maxWidth: {
        layout: '1280px',
      },
    },
  },
  plugins: [],
};
