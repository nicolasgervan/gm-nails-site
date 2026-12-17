import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        lilac: {
          50: "#F8F5FC",
          100: "#F0E9F8",
          300: "#CDB8E8",
        },
        purple: {
          500: "#8B6BB8",
          700: "#5E4690",
        },
        ink: "#2A1F3D",
        teal: {
          300: "#A5DAD4",
          500: "#5FB3AC",
        },
        gold: "#C9A878",
      },
      fontFamily: {
        serif: ["var(--font-cormorant)", "serif"],
        sans: ["var(--font-jost)", "system-ui", "sans-serif"],
        script: ["var(--font-allura)", "cursive"],
      },
    },
  },
  plugins: [],
};
export default config;
