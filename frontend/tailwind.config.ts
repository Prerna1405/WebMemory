import type { Config } from 'tailwindcss';

export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          950: '#050816',
          900: '#080d1f',
          850: '#0c132b',
          800: '#101935',
          700: '#172347',
          600: '#21305c',
        },
        iris: {
          400: '#a78bfa',
          500: '#8b5cf6',
          600: '#7c3aed',
        },
        cyanGlow: {
          400: '#38bdf8',
          500: '#0ea5e9',
        },
        emeraldGlow: {
          400: '#34d399',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'sans-serif'],
        display: ['"Space Grotesk"', 'Inter', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        glass: '0 8px 32px 0 rgba(2, 6, 23, 0.45)',
        glow: '0 0 28px -6px rgba(139, 92, 246, 0.45)',
        'glow-blue': '0 0 28px -6px rgba(56, 189, 248, 0.35)',
        'glow-sm': '0 0 14px -3px rgba(139, 92, 246, 0.4)',
      },
      backgroundImage: {
        'mesh-dark':
          'radial-gradient(at 15% 10%, rgba(124, 58, 237, 0.16) 0px, transparent 45%), radial-gradient(at 85% 15%, rgba(14, 165, 233, 0.14) 0px, transparent 42%), radial-gradient(at 50% 90%, rgba(99, 102, 241, 0.12) 0px, transparent 50%)',
      },
      animation: {
        'float-slow': 'float 8s ease-in-out infinite',
        'pulse-soft': 'pulseSoft 4s ease-in-out infinite',
      },
      keyframes: {
        float: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-10px)' },
        },
        pulseSoft: {
          '0%, 100%': { opacity: '0.55' },
          '50%': { opacity: '1' },
        },
      },
    },
  },
  plugins: [],
} satisfies Config;
