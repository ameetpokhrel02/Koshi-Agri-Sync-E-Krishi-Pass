import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        "brand-sovereign-green": "var(--brand-sovereign-green)",
        "brand-civic-crimson": "var(--brand-civic-crimson)",
        "brand-governance-navy": "var(--brand-governance-navy)",
        "brand-terai-amber": "var(--brand-terai-amber)",
        "status-verified": "var(--status-verified)",
        "status-danger": "var(--status-danger)",
        "surface-canvas": "var(--surface-canvas)",
        "surface-card": "var(--surface-card)",
        "ink-primary": "var(--ink-primary)",
        "ink-secondary": "var(--ink-secondary)",
      },
      fontFamily: {
        sans: ["var(--font-jakarta)", "var(--font-devanagari)", "sans-serif"],
        nepali: ["var(--font-devanagari)", "sans-serif"],
        mono: ["var(--font-jetbrains)", "monospace"],
      },
    },
  },
  plugins: [],
};

export default config;
