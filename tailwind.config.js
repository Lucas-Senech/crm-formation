/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        // Couleurs principales Ringenwald
        background: '#000000',
        card: '#0a0a0a',
        border: '#1a1a1a',
        text: {
          primary: '#ffffff',
          secondary: '#b0b0b0',
        },
        // Bleu turquoise Ringenwald (couleur principale)
        accent: {
          DEFAULT: '#00B1E6',
          hover: '#0099CC',
          light: '#33C1EA',
          dark: '#0088B3',
        },
        // Rouge vif Ringenwald (couleur secondaire/alertes)
        ringenwald: {
          red: {
            DEFAULT: '#E80000',
            hover: '#CC0000',
            light: '#FF3333',
            dark: '#B30000',
          },
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
