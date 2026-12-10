/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: { DEFAULT: '#FC8019', dark: '#E26B0A', soft: '#FFF1E4' },
        ink: { DEFAULT: '#1C1C1C', muted: '#5C5C5C' },
        paper: '#FBF8F4',
        ok: '#1E8E3E',
        late: '#C92A2A',
      },
      fontFamily: {
        sans: ['"Nunito Sans"', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        display: ['Nunito', '"Nunito Sans"', 'system-ui', 'sans-serif'],
      },
      boxShadow: { card: '0 1px 2px rgba(28,28,28,.06), 0 6px 18px rgba(28,28,28,.06)' },
    },
  },
  plugins: [],
};
