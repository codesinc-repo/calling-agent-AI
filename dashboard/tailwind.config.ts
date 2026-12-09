import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Foundation — deep near-black for the command-center chrome.
        ink: {
          DEFAULT: '#0F1218',
          950: '#0A0D14',
          900: '#12161F',
          800: '#1B2130',
          700: '#252E42',
          600: '#3B4560',
          500: '#5A6478',
          400: '#8A93A6',
          300: '#B8BFCC',
          200: '#D5DAE3',
          100: '#EAEDF2',
          50:  '#F5F6F9',
        },
        // Warm off-white surfaces — subtle warmth signals the service-industry feel.
        paper: '#F7F5F1',
        canvas: '#FAFAF7',
        surface: '#FFFFFF',
        line: '#EAE7DF',
        muted: '#5A6478',
        // RingHand Ember — the signature accent.
        ember: {
          DEFAULT: '#F26B1F',
          hover:   '#E15A0E',
          soft:    '#FEF1E7',
          ink:     '#5A2408',
          ring:    'rgba(242,107,31,0.20)',
        },
        // Back-compat: legacy `bg-amber`, `text-amber-ink` keep working.
        amber: { DEFAULT: '#F26B1F', ink: '#5A2408' },
        // Semantic status
        status: {
          success:     '#0FA968',
          successSoft: '#E4F5EC',
          successInk:  '#0A6D42',
          alert:       '#F0A020',
          alertSoft:   '#FEF3D9',
          alertInk:    '#7A4E00',
          danger:      '#DC3545',
          dangerSoft:  '#FCEDEE',
          dangerInk:   '#8A1A22',
          info:        '#3B6DFF',
          infoSoft:    '#E9F0FF',
          infoInk:     '#1E3F9E',
        },
        // Back-compat with existing pages
        brand: {
          green: '#0FA968',
          'green-soft': '#E4F5EC',
          red: '#DC3545',
          'red-soft': '#FCEDEE',
          blue: '#3B6DFF',
          'blue-soft': '#E9F0FF',
        },
        slate: {
          950: '#0A0D14',
          900: '#12161F',
          800: '#1B2130',
          700: '#252E42',
          600: '#3B4560',
          500: '#5A6478',
          200: '#D5DAE3',
          100: '#EAEDF2',
        },
      },
      fontFamily: {
        sans:    ['var(--font-sans)', 'system-ui', 'sans-serif'],
        display: ['var(--font-sans)', 'system-ui', 'sans-serif'],
        mono:    ['var(--font-mono)', 'ui-monospace', 'monospace'],
      },
      fontSize: {
        // Tighter typographic scale for the command-center density.
        'display-xl': ['2.75rem',  { lineHeight: '1.05', letterSpacing: '-0.03em', fontWeight: '700' }],
        'display-lg': ['2.125rem', { lineHeight: '1.1',  letterSpacing: '-0.025em', fontWeight: '700' }],
        'display':    ['1.625rem', { lineHeight: '1.15', letterSpacing: '-0.02em',  fontWeight: '700' }],
        'headline':   ['1.125rem', { lineHeight: '1.3',  letterSpacing: '-0.01em',  fontWeight: '600' }],
        'body':       ['0.9375rem',{ lineHeight: '1.5' }],
        'small':      ['0.8125rem',{ lineHeight: '1.45' }],
        'micro':      ['0.6875rem',{ lineHeight: '1.3',  letterSpacing: '0.08em' }],
      },
      borderRadius: {
        card: '14px',
        pill: '999px',
      },
      boxShadow: {
        // Elevation system — quiet by default, more presence on hover.
        card:      '0 1px 2px rgba(15,18,24,0.04), 0 6px 20px rgba(15,18,24,0.05)',
        cardHover: '0 2px 6px rgba(15,18,24,0.06), 0 14px 40px rgba(15,18,24,0.08)',
        pop:       '0 12px 40px rgba(15,18,24,0.14), 0 4px 12px rgba(15,18,24,0.08)',
        ember:     '0 0 0 4px rgba(242,107,31,0.14)',
      },
      keyframes: {
        // AI pulse — the signature "receptionist is alive" animation.
        pulseSoft: {
          '0%, 100%': { opacity: '1', transform: 'scale(1)' },
          '50%':      { opacity: '0.6', transform: 'scale(1.4)' },
        },
        pulseRing: {
          '0%':   { transform: 'scale(0.9)', opacity: '0.7' },
          '80%':  { transform: 'scale(2.2)', opacity: '0'   },
          '100%': { transform: 'scale(2.2)', opacity: '0'   },
        },
        shimmer: {
          '0%':   { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition:  '200% 0' },
        },
        fadeInUp: {
          '0%':   { opacity: '0', transform: 'translateY(6px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
      },
      animation: {
        'pulse-soft': 'pulseSoft 2.4s ease-in-out infinite',
        'pulse-ring': 'pulseRing 2.4s ease-out infinite',
        'shimmer':    'shimmer 2.2s linear infinite',
        'fade-in-up': 'fadeInUp 0.35s ease-out',
      },
      backgroundImage: {
        // Subtle grid used for the AI Pulse backdrop.
        'grid-faint': 'linear-gradient(rgba(15,18,24,.045) 1px, transparent 1px), linear-gradient(90deg, rgba(15,18,24,.045) 1px, transparent 1px)',
        'grid-dark':  'linear-gradient(rgba(255,255,255,.05) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.05) 1px, transparent 1px)',
      },
      backgroundSize: {
        'grid-24': '24px 24px',
      },
    },
  },
  plugins: [],
};

export default config;
