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
        background: '#f0f2f6',
        card: '#ffffff',
        border: '#d4d9e1',
        text: {
          primary: '#1a1f2e',
          secondary: '#5c6578',
        },
        accent: {
          DEFAULT: '#00B1E6',
          hover: '#0099CC',
          light: '#33C1EA',
          dark: '#0088B3',
        },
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
      boxShadow: {
        card: '0 1px 3px 0 rgb(26 31 46 / 0.08), 0 1px 2px -1px rgb(26 31 46 / 0.06)',
        'card-hover': '0 10px 25px -5px rgb(26 31 46 / 0.12), 0 4px 10px -4px rgb(26 31 46 / 0.08)',
      },
    },
  },
  plugins: [],
}
