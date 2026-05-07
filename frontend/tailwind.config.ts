import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        background: "var(--background)",
        foreground: "var(--foreground)",
        ink: "#14110f",
        paper: "#fff8f0",
        brand: {
          DEFAULT: "#e85d04",
          dark: "#c2410c",
          light: "#ff9233",
          yellow: "#fbbf24",
        },
      },
      fontFamily: {
        sans: ["var(--font-inter)", "system-ui", "sans-serif"],
        display: ["var(--font-display)", "var(--font-inter)", "system-ui"],
      },
      boxShadow: {
        soft: "0 8px 30px rgba(20, 17, 15, 0.08)",
      },
    },
  },
  plugins: [],
};
export default config;
