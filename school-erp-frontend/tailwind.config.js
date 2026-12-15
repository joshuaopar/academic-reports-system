/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        surface: "#FFFFFF",
        canvas: "#F5F5F7",
        ink: "#1D1D1F",
        muted: "#86868B",
        school: {
          DEFAULT: "#0071E3",
          dark: "#0058B0",
          light: "#E8F1FC",
        },
        amber: {
          DEFAULT: "#C98A2B",
          light: "#F7EBD3",
        },
        moss: {
          DEFAULT: "#3A6B52",
          light: "#E7F0EA",
        },
      },
      fontFamily: {
        sans: ["-apple-system", "BlinkMacSystemFont", "SF Pro Display", "Inter", "Segoe UI", "sans-serif"],
        display: ["-apple-system", "BlinkMacSystemFont", "SF Pro Display", "Inter", "Segoe UI", "sans-serif"],
      },
      borderRadius: {
        xl: "0.625rem",
        "2xl": "0.75rem",
      },
      boxShadow: {
        card: "0 1px 2px rgba(0,0,0,0.04), 0 4px 12px rgba(0,0,0,0.04)",
        "card-hover": "0 2px 4px rgba(0,0,0,0.06), 0 8px 20px rgba(0,0,0,0.06)",
      },
    },
  },
  plugins: [],
}
