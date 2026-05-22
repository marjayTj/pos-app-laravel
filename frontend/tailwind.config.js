/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}', './features/**/*.{ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      fontFamily: {
        poppins: ['Poppins_400Regular', 'System'],
        'poppins-medium': ['Poppins_500Medium', 'System'],
        'poppins-semibold': ['Poppins_600SemiBold', 'System'],
        'poppins-bold': ['Poppins_700Bold', 'System'],
      },
      colors: {
        'custom-green': '#00B140',
        'custom-gray-input': '#ECEBEB',
        'custom-gray-text': '#6F6F6F',
      },
    },
  },
  plugins: [],
};
