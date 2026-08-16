export const theme = {
  color: {
    ink900: "#161a24",
    ink800: "#262c3a",
    ink600: "#4b5468",
    ink500: "#66708a",
    ink400: "#8b93a7",
    ink200: "#d5d9e2",
    ink100: "#eceef2",
    ink50: "#f6f7f9",
    leaf600: "#17864e",
    leaf500: "#1faa63",
    leaf50: "#eefbf3",
    clay500: "#d4813c",
    clay100: "#fdf1e7",
    danger: "#c8324b",
    white: "#ffffff",
  },
  radius: { sm: "6px", md: "10px", lg: "16px", pill: "999px" },
  shadow: {
    card: "0 1px 2px rgba(22,26,36,.06), 0 8px 24px rgba(22,26,36,.06)",
    lift: "0 2px 6px rgba(22,26,36,.08), 0 16px 40px rgba(22,26,36,.1)",
  },
} as const;

export type Theme = typeof theme;
