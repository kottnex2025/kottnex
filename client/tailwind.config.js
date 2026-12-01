/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        brand: '#b85c38',
        'brand-dark': '#8f4529',
        'brand-soft': '#f4d7c7',
        cream: '#fffaf3',
        clay: '#ebc7ae',
        sand: {
          50: '#fff7ef',
          100: '#f8eadc',
          200: '#edd8c6',
          300: '#dcbc9e',
        },
      },
      fontFamily: {
        sans: ['Manrope', 'system-ui', 'sans-serif'],
        display: ['Space Grotesk', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 18px 45px rgba(15, 23, 42, 0.08)',
      },
    },
  },
  plugins: [],
}
