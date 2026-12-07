import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        ink: "#13221f",
        paper: "#f6f7f2",
        moss: "#315c50",
        lime: "#c5ef7b",
        muted: "#687772"
      },
      fontFamily: {
        sans: ["var(--font-geist-sans)", "Arial", "sans-serif"],
        serif: ["var(--font-newsreader)", "Georgia", "serif"]
      },
      boxShadow: {
        soft: "0 16px 48px rgba(20, 42, 34, 0.08)"
      }
    }
  },
  plugins: []
};

export default config;
