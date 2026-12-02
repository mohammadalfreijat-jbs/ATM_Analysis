/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './index.html',
    './src/**/*.{js,jsx,ts,tsx}',
  ],
  // Disable Tailwind's base/preflight reset — Carbon already provides its own reset
  corePlugins: {
    preflight: false,
  },
  theme: {
    extend: {
      colors: {
        // 5-step JBS teal palette
        'jbs-teal-900':  '#008080',    // Primary — deepest
        'jbs-teal-800':  '#1B807F',    // Secondary
        'jbs-teal-500':  '#49B3B2',    // Mid teal — interactive
        'jbs-teal-300':  '#8CE6E5',    // Pale teal
        'jbs-teal-100':  '#AAFFFE',    // Lightest teal

        // Semantic aliases for backward compat
        'jbs-navy':       '#008080',
        'jbs-teal':       '#008080',
        'jbs-teal-light': '#49B3B2',

        // Surface ramp
        'jbs-surface-00': '#101010',
        'jbs-surface-01': '#161616',
        'jbs-surface-02': '#1c1c1c',
        'jbs-surface-03': '#222222',
        'jbs-surface-04': '#2a2a2a',
        'jbs-surface-05': '#393939',
      },
    },
  },
  plugins: [],
};
