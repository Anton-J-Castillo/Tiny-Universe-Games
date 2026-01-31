import type { Config } from "tailwindcss";

export default {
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
        nexus: {
          dark: "#050510", // Deep dark background
          violet: "#7c3aed", // Deep violet
          purple: "#9974d0", // Nexus purple
          blue: "#2563eb", // Electric blue
          cyan: "#06b6d4", // Neon cyan
          accent: "#00f0ff", // Bright neon accent
        },
      },
    },
  },
  plugins: [],
} satisfies Config;
