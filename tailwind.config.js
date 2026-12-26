/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,jsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', '"Inter Fallback"', 'ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        display: ['"Bricolage Grotesque"', '"Bricolage Grotesque Fallback"', 'Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      colors: {
        ink: '#0b0b0f',
        cream: '#fffaf3',
        lime: { DEFAULT: '#c6f432', soft: '#effbc8' },
        lilac: { DEFAULT: '#c9b6ff', soft: '#f1ecff' },
        bubble: { DEFAULT: '#ff8fc7', soft: '#ffe6f2' },
        sky2: { DEFAULT: '#8fd3ff', soft: '#e5f5ff' },
        sun: { DEFAULT: '#ffd23f', soft: '#fff6d6' },
        brand: {
          50: '#fdf2f2',
          100: '#fde8e8',
          200: '#fbd5d5',
          300: '#f8b4b4',
          400: '#f98080',
          500: '#f05252',
          600: '#e02424',
          700: '#c81e1e',
          800: '#9b1c1c',
          900: '#771d1d',
          950: '#450a0a',
        },
        dark: {
          50: '#f9fafb',
          100: '#f3f4f6',
          200: '#e5e7eb',
          300: '#d1d5db',
          400: '#6b7280', // muted text: 4.8:1 on white (WCAG AA)
          500: '#5f6673', // 4.5:1+ on dark-50/100 backgrounds
          600: '#4b5563',
          700: '#374151',
          800: '#1f2937',
          900: '#111827',
          950: '#030712',
        },
      },
      animation: {
        'fade-up':        'fadeUp 0.35s ease both',
        'fade-in':        'fadeIn 0.2s ease both',
        // Dialogs: pop in (ease-out-expo), drop out quickly. Sheets slide from the bottom on phones.
        'modal-in':       'modalIn 0.32s cubic-bezier(0.16, 1, 0.3, 1) both',
        'modal-out':      'modalOut 0.18s cubic-bezier(0.4, 0, 1, 1) both',
        'fade-out':       'fadeOut 0.18s ease both',
        'slide-up':       'slideUp 0.3s cubic-bezier(0.16,1,0.3,1) both',
        'slide-down':     'slideDown 0.2s ease both',
        'slide-progress': 'slideProgress 1.2s ease-in-out infinite',
        'wiggle':         'wiggle 0.5s ease-in-out',
        // Toasts: ease-out-expo in (no overshoot), quick ease-in out. Slide from the right on
        // desktop, from the top on phones (where toasts span the width).
        'toast-in':       'toastIn 0.55s cubic-bezier(0.16, 1, 0.3, 1) both',
        'toast-out':      'toastOut 0.3s cubic-bezier(0.4, 0, 1, 1) both',
        'toast-in-y':     'toastInY 0.5s cubic-bezier(0.16, 1, 0.3, 1) both',
        'toast-out-y':    'toastOutY 0.28s cubic-bezier(0.4, 0, 1, 1) both',
        'toast-icon':     'toastIcon 0.5s cubic-bezier(0.34, 1.56, 0.64, 1) 0.12s both',
        'toast-bar':      'toastBar linear forwards',
        'marquee':        'marquee 32s linear infinite',
        // Hero marker stroke: waits for the heading to fade in, then draws left → right.
        'draw':           'draw 1.1s cubic-bezier(0.65, 0, 0.35, 1) 0.55s both',
      },
      boxShadow: {
        pop: '4px 4px 0 0 #0b0b0f',
        'pop-sm': '2px 2px 0 0 #0b0b0f',
      },
      keyframes: {
        fadeUp:        { from: { opacity: '0', transform: 'translateY(12px)' }, to: { opacity: '1', transform: 'none' } },
        fadeIn:        { from: { opacity: '0' }, to: { opacity: '1' } },
        fadeOut:       { from: { opacity: '1' }, to: { opacity: '0' } },
        modalIn:       { from: { opacity: '0', transform: 'translateY(16px) scale(0.97)' }, to: { opacity: '1', transform: 'none' } },
        modalOut:      { from: { opacity: '1', transform: 'none' }, to: { opacity: '0', transform: 'translateY(10px) scale(0.98)' } },
        slideUp:       { from: { opacity: '0', transform: 'translateY(100%)' }, to: { opacity: '1', transform: 'none' } },
        slideDown:     { from: { opacity: '0', transform: 'translateY(-8px)' }, to: { opacity: '1', transform: 'none' } },
        slideProgress: { '0%': { transform: 'translateX(-100%)' }, '100%': { transform: 'translateX(350%)' } },
        wiggle:        { '0%,100%': { transform: 'rotate(0)' }, '25%': { transform: 'rotate(-6deg)' }, '75%': { transform: 'rotate(6deg)' } },
        toastIn:       { '0%': { opacity: '0', transform: 'translate3d(32px,0,0) scale(0.97)' }, '55%': { opacity: '1' }, '100%': { opacity: '1', transform: 'translate3d(0,0,0) scale(1)' } },
        toastOut:      { '0%': { opacity: '1', transform: 'translate3d(0,0,0) scale(1)' }, '100%': { opacity: '0', transform: 'translate3d(40px,0,0) scale(0.97)' } },
        toastInY:      { '0%': { opacity: '0', transform: 'translate3d(0,-18px,0) scale(0.97)' }, '55%': { opacity: '1' }, '100%': { opacity: '1', transform: 'translate3d(0,0,0) scale(1)' } },
        toastOutY:     { '0%': { opacity: '1', transform: 'translate3d(0,0,0) scale(1)' }, '100%': { opacity: '0', transform: 'translate3d(0,-14px,0) scale(0.97)' } },
        toastIcon:     { '0%': { opacity: '0', transform: 'scale(0.5) rotate(-24deg)' }, '100%': { opacity: '1', transform: 'scale(1) rotate(-6deg)' } },
        toastBar:      { from: { transform: 'scaleX(1)' }, to: { transform: 'scaleX(0)' } },
        marquee:       { from: { transform: 'translateX(0)' }, to: { transform: 'translateX(-50%)' } },
        draw:          { from: { strokeDashoffset: '1' }, to: { strokeDashoffset: '0' } },
      },
    },
  },
  plugins: [],
}
