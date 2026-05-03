/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        'mitra-gold':       '#F5C518',
        'mitra-gold-dark':  '#D4A017',
        'mitra-brown':      '#2C1810',
        'mitra-brown-mid':  '#6B3A2A',
        'mitra-bg':         '#F8F7F4',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      }
    },
  },
  plugins: [],
}