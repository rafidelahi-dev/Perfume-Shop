/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-body)", "var(--font-bn)", "system-ui", "sans-serif"],
        serif: ["var(--font-display)", "var(--font-bn)", "Georgia", "serif"],
      },
    },
  },
  plugins: [require('@tailwindcss/typography')],
};
