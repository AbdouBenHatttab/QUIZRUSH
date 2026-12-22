/** Theme QuizRush : toutes les couleurs du projet sont definies ici. */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        night: '#070A14',
        surface: '#0B1020',
        card: '#10172A',
        elevated: '#151E35',
        line: '#25304A',
        purple: { DEFAULT: '#8B5CF6', soft: '#A78BFA', deep: '#6D43E8' },
        electric: '#3B82F6',
        cyan: '#22D3EE',
        success: '#10D9A0',
        danger: '#FF5263',
        warning: '#FFB547',
        ink: '#F8FAFC',
        muted: '#94A3B8',
        faint: '#64748B',
      },
      fontFamily: {
        display: ['"Space Grotesk"', 'system-ui', 'sans-serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        card: '0 1px 0 0 rgba(255,255,255,0.04) inset, 0 18px 40px -24px rgba(0,0,0,0.9)',
        lift: '0 24px 60px -28px rgba(109,67,232,0.55)',
        glow: '0 0 0 1px rgba(139,92,246,0.35), 0 12px 40px -16px rgba(139,92,246,0.5)',
      },
      backgroundImage: {
        'grad-primary': 'linear-gradient(120deg, #8B5CF6 0%, #6D43E8 45%, #3B82F6 100%)',
        'grad-text': 'linear-gradient(100deg, #A78BFA 0%, #3B82F6 60%, #22D3EE 100%)',
      },
      keyframes: {
        'fade-up': {
          from: { opacity: '0', transform: 'translateY(10px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        sweep: {
          '0%': { transform: 'translateX(-120%)' },
          '100%': { transform: 'translateX(220%)' },
        },
        'pulse-ring': {
          '0%': { transform: 'scale(0.9)', opacity: '0.7' },
          '100%': { transform: 'scale(1.6)', opacity: '0' },
        },
        shake: {
          '0%,100%': { transform: 'translateX(0)' },
          '20%': { transform: 'translateX(-7px)' },
          '40%': { transform: 'translateX(6px)' },
          '60%': { transform: 'translateX(-4px)' },
          '80%': { transform: 'translateX(3px)' },
        },
        'float-up': {
          from: { opacity: '0', transform: 'translateY(6px) scale(0.9)' },
          '20%': { opacity: '1' },
          to: { opacity: '0', transform: 'translateY(-38px) scale(1.05)' },
        },
      },
      animation: {
        'fade-up': 'fade-up 0.4s ease-out both',
        sweep: 'sweep 1.6s ease-in-out infinite',
        'pulse-ring': 'pulse-ring 1.6s ease-out infinite',
        shake: 'shake 0.4s ease-in-out',
        'float-up': 'float-up 1.3s ease-out forwards',
      },
    },
  },
  plugins: [],
}
