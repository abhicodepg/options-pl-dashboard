/** @type {import('tailwindcss').Config} */
export default {
  darkMode:'class',
  content:['./index.html','./src/**/*.{js,jsx,ts,tsx}'],
  theme:{
    extend:{
      colors:{ primary:{ DEFAULT:'#0d9488', dark:'#0f766e' }, profit:'#059669', loss:'#dc2626' },
      fontFamily:{ poppins:['Poppins','ui-sans-serif','system-ui'], mono:['ui-monospace','SFMono-Regular','Menlo','Monaco','Consolas','monospace'] },
    }
  },
  plugins:[]
}
