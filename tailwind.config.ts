import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          bg: "var(--color-bg)",
          paper: "var(--color-paper)",
          text: "var(--color-text)",
          primary: "var(--color-primary)",
          accent: "var(--color-accent)"
        }
      },
      boxShadow: {
        card: "0 10px 24px rgba(47, 42, 38, 0.12)"
      },
      borderRadius: {
        organic: "1.25rem"
      },
      keyframes: {
        stamp: {
          "0%": { transform: "translateY(0)" },
          "50%": { transform: "translateY(2px)" },
          "100%": { transform: "translateY(0)" }
        },
        floatIn: {
          "0%": { opacity: "0", transform: "translateY(8px)" },
          "100%": { opacity: "1", transform: "translateY(0)" }
        }
      },
      animation: {
        stamp: "stamp 180ms ease-out",
        floatIn: "floatIn 300ms ease-out both"
      }
    }
  },
  plugins: []
};

export default config;

