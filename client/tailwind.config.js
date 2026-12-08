/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        canvas: '#F0F0F5',
        sidebar: {
          DEFAULT: '#403F5E',
          secondary: '#36354F',
        },
        lavender: {
          DEFAULT: '#A69AEF',
          hover: '#9284E6',
          backdrop: '#A19FC9',
          soft: '#E9E5FF',
        },
        ink: {
          DEFAULT: '#36364A',
          secondary: '#9292A5',
        },
        line: '#E3E3EA',
        brand: {
          50: '#F5F3FF',
          100: '#E9E5FF',
          200: '#D6CEFF',
          300: '#BFB2FA',
          400: '#A69AEF',
          500: '#8F80E2',
          600: '#7666CC',
          700: '#5D4FB0',
          800: '#403F5E',
          900: '#36354F',
        },
      },
      fontFamily: {
        sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'sans-serif'],
        mono: ['"JetBrains Mono"', '"Fira Code"', 'Menlo', 'monospace'],
      },
      boxShadow: {
        card: '0 1px 2px 0 rgba(54, 54, 74, 0.04)',
        'card-hover': '0 4px 12px 0 rgba(54, 54, 74, 0.07)',
        modal: '0 20px 50px -12px rgba(54, 53, 79, 0.2)',
        nav: '0 1px 0 0 #E3E3EA',
      },
      borderRadius: {
        xl: '0.75rem',
        '2xl': '1rem',
      },
      animation: {
        'fade-in': 'fadeIn 0.18s ease-out',
        'scale-in': 'scaleIn 0.15s ease-out',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0', transform: 'translateY(3px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        scaleIn: {
          '0%': { opacity: '0', transform: 'scale(0.97)' },
          '100%': { opacity: '1', transform: 'scale(1)' },
        },
      },
    },
  },
  plugins: [],
};
