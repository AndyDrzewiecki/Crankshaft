import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      // Crankshaft brand colours — extend as the design evolves
      colors: {
        brand: {
          DEFAULT: "#F97316", // orange-500
          dark: "#EA580C",    // orange-600
        },
      },
    },
  },
  plugins: [],
};

export default config;
