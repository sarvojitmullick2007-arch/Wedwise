/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        wedwise: {
          burgundy: '#701F35',
          'burgundy-light': '#8B2A45',
          'burgundy-dark': '#541728',
          gold: '#C69A52',
          'gold-light': '#D4AA6B',
          'gold-dark': '#A68040',
          ivory: '#FFF9F0',
          beige: '#F3EBDD',
          'beige-dark': '#E8DFD0',
          charcoal: '#29252A',
          'charcoal-light': '#3D383C',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['Playfair Display', 'Georgia', 'serif'],
      },
      boxShadow: {
        'soft': '0 2px 15px -3px rgba(0, 0, 0, 0.07), 0 10px 20px -2px rgba(0, 0, 0, 0.04)',
        'elegant': '0 4px 25px -5px rgba(112, 31, 53, 0.15), 0 10px 30px -5px rgba(112, 31, 53, 0.1)',
      },
    },
  },
  plugins: [],
}