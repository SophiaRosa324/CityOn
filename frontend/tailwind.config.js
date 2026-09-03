/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        brand:    { DEFAULT: '#1E40AF', light: '#2563EB', dark: '#172554' },
        pendente:  '#D97706',
        urgente:   '#DC2626',
        analise:   '#2563EB',
        resolvido: '#059669',
      },
      fontFamily: {
        sans: ['Poppins', 'Inter', 'system-ui', 'sans-serif'],
        display: ['Michroma', 'serif'],
      },
      boxShadow: {
        card:    '0 1px 2px 0 rgba(15, 23, 42, 0.06), 0 1px 3px 0 rgba(15, 23, 42, 0.08)',
        'card-hover': '0 4px 12px -2px rgba(15, 23, 42, 0.12)',
      },
      borderRadius: {
        xl: '0.75rem',
      },
      keyframes: {
        'fade-up': { '0%': { opacity: '0', transform: 'translateY(18px)' }, '100%': { opacity: '1', transform: 'translateY(0)' } },
        'float': { '0%, 100%': { transform: 'translateY(0)' }, '50%': { transform: 'translateY(-10px)' } },
      },
      animation: { 'fade-up': 'fade-up .55s ease-out both', 'float': 'float 4s ease-in-out infinite' },
    },
  },
  plugins: [],
};
