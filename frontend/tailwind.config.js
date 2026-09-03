/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        brand:    { DEFAULT: '#1E40AF', light: '#2563EB', dark: '#172554' },
        'brand-dm': '#2C6099',
        pendente:  '#D97706',
        urgente:   '#DC2626',
        analise:   '#2563EB',
        resolvido: '#059669',
      },
      fontFamily: {
        sans: ['Poppins', 'Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card:    '0 1px 2px 0 rgba(15, 23, 42, 0.06), 0 1px 3px 0 rgba(15, 23, 42, 0.08)',
        'card-hover': '0 4px 12px -2px rgba(15, 23, 42, 0.12)',
      },
      borderRadius: {
        xl: '0.75rem',
      },
    },
  },
  plugins: [],
};