/** @type {import('tailwindcss').Config} */
// Цвета, которые меняются между светлой и тёмной темой, берутся из CSS-переменных (см. src/index.css).
const v = (name) => `rgb(var(--${name}) / <alpha-value>)`

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        canopy: { 950: '#0f2218', 900: '#17372a', 800: '#1f4d34', 700: '#2b6542' },
        fern: { DEFAULT: '#3f8a56', light: '#8cc084' },
        mist: { DEFAULT: v('mist'), card: v('mist-card'), line: v('mist-line') },
        bark: v('bark'),
        ink: v('ink'),
        surface: v('surface'),
        brand: { DEFAULT: v('brand'), hover: v('brand-hover') },
        link: v('link'),
        amberleaf: '#c9892b',
        blight: v('blight'),
      },
      fontFamily: {
        display: ['Manrope', 'system-ui', 'sans-serif'],
        sans: ['Onest', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
