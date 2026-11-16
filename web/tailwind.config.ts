import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        bg: '#F5F6F8',
        card: '#FFFFFF',
        ink: '#0B1020',
        muted: '#5B6478',
        line: '#E6E8EE',
        accent: {
          DEFAULT: '#4338CA',
          soft: '#EEF0FF',
          border: '#D9DDFB',
        },
        success: {
          DEFAULT: '#0B6B45',
          soft: '#E3F6EC',
        },
        warning: {
          DEFAULT: '#8A5A00',
          soft: '#FFF3D6',
        },
        danger: {
          DEFAULT: '#E5484D',
          soft: '#FEECEB',
        },
        darkCard: '#0B1020',
        darkCardText: '#C3C8D6',
        progressTrack: '#2A3047',
        progressFill: '#818CF8',
      },
      borderRadius: {
        hero: '20px',
        card: '16px',
        small: '14px',
        pill: '22px',
      },
      fontFamily: {
        sans: ['Inter', 'sans-serif'],
      },
    },
  },
  plugins: [],
};

export default config;
