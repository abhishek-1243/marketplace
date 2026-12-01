import type { Config } from "tailwindcss";

const config: Config = {
  // `hover:` utilities only apply on devices that can really hover, so taps never leave a stuck highlight.
  future: { hoverOnlyWhenSupported: true },
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    // Emits the legal-table / legal-tbc / legal-field classes into HTML built from legal-documents/*.md.
    "./src/lib/legal-documents.ts",
  ],
  theme: {
    extend: {
      colors: {
        canvas: "rgb(var(--canvas) / <alpha-value>)",
        panel: "rgb(var(--panel) / <alpha-value>)",
        raised: "rgb(var(--raised) / <alpha-value>)",
        field: "rgb(var(--field) / <alpha-value>)",
        foreground: "rgb(var(--foreground) / <alpha-value>)",
        secondary: "rgb(var(--secondary) / <alpha-value>)",
        muted: "rgb(var(--muted) / <alpha-value>)",
        line: "rgb(var(--line) / <alpha-value>)",
        "on-accent": "rgb(var(--on-accent) / <alpha-value>)",
        cream: "rgb(var(--cream) / <alpha-value>)",
        "warm-white": "rgb(var(--warm-white) / <alpha-value>)",
        ink: "rgb(var(--ink) / <alpha-value>)",
        "ink-muted": "rgb(var(--slate) / <alpha-value>)",
        accent: {
          100: "#ffe3d6", 200: "#ffbfa3", 300: "rgb(var(--accent-light) / <alpha-value>)",
          400: "rgb(var(--accent-hover) / <alpha-value>)", 500: "rgb(var(--accent) / <alpha-value>)", 600: "rgb(var(--accent-hover) / <alpha-value>)", 700: "rgb(var(--accent-pressed) / <alpha-value>)",
        },
      },
      fontFamily: {
        sans: ["Sora", "-apple-system", "BlinkMacSystemFont", "Segoe UI", "sans-serif"],
      },
    },
  },
  plugins: [],
};

export default config;
