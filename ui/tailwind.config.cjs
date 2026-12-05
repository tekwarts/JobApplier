// One palette for every surface: light only, one blue for action, tones for icon tiles and section accents.
module.exports = {
  content: [__dirname + '/src/**/*.{js,jsx}', __dirname + '/*.html'],
  theme: {
    extend: {
      fontFamily: { sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', '"Helvetica Neue"', 'system-ui', 'sans-serif'] },
      colors: {
        ink: { DEFAULT: '#1B1E24', 2: '#4A4F5A', 3: '#6B7080', 4: '#8A8F9A', 5: '#A3A7B0' },
        line: { DEFAULT: '#E4E7EC', 2: '#F0F1F4', hover: '#CDD2DA' },
        canvas: '#FAFAF9', side: '#F7F7F5', tint: { DEFAULT: '#F2F4F7', 2: '#E9ECF1' },
        accent: { DEFAULT: '#3366F0', 2: '#2D5BDB', wash: '#EAF1FF', deep: '#1F4FD1' },
        good: { DEFAULT: '#12895A', 2: '#1FA971', wash: '#E6F6EE', deep: '#0E6B45' },
        warn: { DEFAULT: '#A65A0C', wash: '#FFF3E5', dot: '#F08A2B', warm: '#FFE9D4', deep: '#8A3B03' },
        bad: { DEFAULT: '#C2372E', wash: '#FDEEEC' },
      },
      boxShadow: {
        field: '0 1px 2px rgba(16,24,40,.04)', lift: '0 3px 10px rgba(16,24,40,.06)', card: '0 0 0 1px #ECEEF1, 0 6px 20px rgba(16,24,40,.04)',
        pop: '0 16px 44px rgba(30,40,70,.16), 0 0 0 1px rgba(30,40,70,.06)', dock: '0 18px 50px rgba(30,40,70,.14), 0 2px 6px rgba(30,40,70,.06), 0 0 0 1px rgba(30,40,70,.07)',
        ring: '0 0 0 4px var(--ring, rgba(51,102,240,.14))',
      },
      keyframes: {
        up: { from: { opacity: 0, transform: 'translateY(8px)' } }, pop: { from: { opacity: 0, transform: 'translateY(-4px)' } },
        cardIn: { from: { opacity: 0, transform: 'translateY(24px) scale(.94)' } },
        leave: { '0%': { transform: 'translateY(0)', opacity: 1 }, '100%': { transform: 'translateY(160%)', opacity: 0 } },
        draw: { to: { strokeDashoffset: 0 } }, popin: { '0%': { transform: 'scale(.55)', opacity: 0 }, '55%': { transform: 'scale(1.1)', opacity: 1 }, '75%': { transform: 'scale(.96)' }, '100%': { transform: 'scale(1)' } },
        glow: { '0%': { boxShadow: '0 0 0 0 rgba(31,169,113,.35)' }, '100%': { boxShadow: '0 0 0 22px rgba(31,169,113,0)' } },
        slide: { from: { opacity: 0, transform: 'translateX(16px)' } },
        runway: { '0%': { transform: 'scale(1)', boxShadow: '0 0 0 0 rgba(16,185,129,.45)' }, '50%': { transform: 'scale(1.02)', boxShadow: '0 0 0 10px rgba(16,185,129,0)' }, '100%': { transform: 'scale(1)', boxShadow: '0 0 0 0 rgba(16,185,129,0)' } },
      },
      animation: { up: 'up .24s cubic-bezier(.2,.8,.2,1)', pop: 'pop .14s ease-out', cardIn: 'cardIn .5s cubic-bezier(.2,.9,.3,1.15) both', leave: 'leave .35s cubic-bezier(.4,0,.8,.4) forwards', slide: 'slide .22s ease-out' },
    },
  },
  plugins: [],
};
