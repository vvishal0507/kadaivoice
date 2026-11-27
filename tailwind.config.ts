import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        canvas: '#FAFAF8',
        surface: '#FFFFFF',
        warmborder: '#E7E5E4',
        emeraldBrand: '#059669',
        saffronBrand: '#D97706',
        coralBrand: '#DC2626',
        ink: '#0F172A',
      },
      fontFamily: {
        sans: [
          'var(--font-jakarta)',
          'var(--font-tamil)',
          'var(--font-devanagari)',
          'system-ui',
          'sans-serif',
        ],
      },
      keyframes: {
        'pulse-ring': {
          '0%': { transform: 'scale(0.95)', opacity: '0.75' },
          '70%': { transform: 'scale(1.42)', opacity: '0' },
          '100%': { transform: 'scale(1.42)', opacity: '0' },
        },
        'wave-bar': {
          '0%, 100%': { transform: 'scaleY(0.35)' },
          '50%': { transform: 'scaleY(1)' },
        },
        'shrink-bar': {
          '0%': { width: '100%' },
          '100%': { width: '0%' },
        },
      },
      animation: {
        'pulse-ring': 'pulse-ring 1.6s cubic-bezier(0.215, 0.61, 0.355, 1) infinite',
        'pulse-ring-delayed': 'pulse-ring 1.6s cubic-bezier(0.215, 0.61, 0.355, 1) 0.55s infinite',
        'wave-bar': 'wave-bar 0.75s ease-in-out infinite',
        'shrink-bar': 'shrink-bar 6s linear forwards',
      },
    },
  },
  plugins: [],
};

export default config;