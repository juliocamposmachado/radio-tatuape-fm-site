/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Bebas Neue"', 'sans-serif'],
        condensed: ['"Oswald"', 'sans-serif'],
        sans: ['Inter', 'sans-serif'],
      },
      colors: {
        rock: {
          black: '#0a0a0a',
          graphite: '#161616',
          steel: '#1f1f1f',
          metal: '#2a2a2a',
          red: '#e10600',
          'red-dark': '#b00500',
          'red-bright': '#ff1a14',
          ember: '#ff4d1a',
          gold: '#c9a227',
        },
      },
      boxShadow: {
        glow: '0 0 30px rgba(225, 6, 0, 0.35)',
        'glow-lg': '0 0 60px rgba(225, 6, 0, 0.5)',
        metal: 'inset 0 1px 0 rgba(255,255,255,0.08), 0 8px 24px rgba(0,0,0,0.6)',
      },
      keyframes: {
        eq: {
          '0%, 100%': { transform: 'scaleY(0.3)' },
          '50%': { transform: 'scaleY(1)' },
        },
        pulseGlow: {
          '0%, 100%': { boxShadow: '0 0 20px rgba(225,6,0,0.4)' },
          '50%': { boxShadow: '0 0 45px rgba(225,6,0,0.75)' },
        },
        spinSlow: {
          to: { transform: 'rotate(360deg)' },
        },
        marquee: {
          '0%': { transform: 'translateX(0)' },
          '100%': { transform: 'translateX(-50%)' },
        },
        fadeUp: {
          '0%': { opacity: '0', transform: 'translateY(20px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        tvFadeIn: {
          '0%': { opacity: '0', backgroundColor: 'rgba(0,0,0,0)' },
          '100%': { opacity: '1', backgroundColor: 'rgba(0,0,0,0.95)' },
        },
        tvFadeOut: {
          '0%': { opacity: '1', backgroundColor: 'rgba(0,0,0,0.95)' },
          '100%': { opacity: '0', backgroundColor: 'rgba(0,0,0,0)' },
        },
        wave: {
          '0%, 100%': { transform: 'scaleX(0.8)', opacity: '0.5' },
          '50%': { transform: 'scaleX(1.2)', opacity: '1' },
        },
      },
      animation: {
        eq: 'eq 0.8s ease-in-out infinite',
        pulseGlow: 'pulseGlow 2s ease-in-out infinite',
        spinSlow: 'spinSlow 8s linear infinite',
        marquee: 'marquee 30s linear infinite',
        fadeUp: 'fadeUp 0.6s ease-out both',
        fadeIn: 'fadeIn 0.4s ease-out both',
        tvFadeIn: 'tvFadeIn 1.2s ease-in-out both',
        tvFadeOut: 'tvFadeOut 1.2s ease-in-out both',
        wave: 'wave 3s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
