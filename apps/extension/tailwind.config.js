/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./src/entrypoints/**/*.{html,ts,svelte}",
    "./src/components/**/*.{ts,svelte,css}",
    "./src/lib/**/*.{ts,svelte,css}",
    "./src/utils/**/*.{ts,svelte,css}",
    "./src/assets/styles/**/*.css",
    "./src/app.config.ts",
  ],
  theme: {
    extend: {
      colors: {
        sand: {
          50: "#f8f4ec",
          100: "#f1e5d2",
          200: "#e7d2af",
          300: "#d8b986",
          400: "#c9a264",
          500: "#b98d4f",
          600: "#9b7241",
          700: "#7c5936",
          800: "#5e442d",
          900: "#463321",
        },
      },
      boxShadow: {
        float: "0 18px 60px -28px rgba(41, 37, 36, 0.35)",
      },
      fontFamily: {
        sans: ["IBM Plex Sans", "Avenir Next", "Segoe UI", "sans-serif"],
        mono: ["IBM Plex Mono", "ui-monospace", "monospace"],
      },
    },
  },
  plugins: [],
};
