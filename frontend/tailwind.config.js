/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        canopy: { 950: '#0f2218', 900: '#17372a', 800: '#1f4d34', 700: '#2b6542' },
        fern: { DEFAULT: '#3f8a56', light: '#8cc084' },
        mist: { DEFAULT: '#edf2e8', card: '#f9fbf6', line: '#d5dfcc' },
        bark: '#5b6b5f',
        amberleaf: '#c9892b',
        blight: '#b3402f',
      },
      fontFamily: {
        display: ['"Bricolage Grotesque"', 'system-ui', 'sans-serif'],
        sans: ['Figtree', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
