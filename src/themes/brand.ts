// れっつごーPT東京 palette: ai (indigo), shu-iro (vermilion), washi, gold.
// Key names kept from upstream: ember = shu-iro, mana = ai, sage = gold.
export const BRAND_COLORS = {
  ember: {
    50: "#FDF0EC", 100: "#FADED6", 200: "#F4B8A8", 300: "#EC8A72",
    400: "#E0654C", 500: "#D14A33", 600: "#C73E2E", 700: "#A93226",
    800: "#8C2A20", 900: "#70221B", 950: "#3D130E",
  },
  mana: {
    50: "#EFF4FA", 100: "#DCE8F3", 200: "#B9D0E6", 300: "#8FB0D2",
    400: "#5F87B4", 500: "#3E6694", 600: "#2C5280", 700: "#234E7A",
    800: "#1B3A5C", 900: "#12263F", 950: "#0B1828",
  },
  sage: { 100: "#F3E8C8", 400: "#C9A227", 700: "#8A6D1A" },
  neutral: {
    soot: "#101C2C", cauldron: "#182A42", ash: "#22364F",
    steam: "#F7F1E3", cream: "#F3EBD8", linen: "#FAF5E9",
    ivory: "#FFFDF6", pewter: "#A9B8C6", darkPewter: "#54687C",
    white: "#FFFFFF",
  },
} as const;
