export const BRAND_KIT_PATH = "/brand/";
export const WORDMARK_SVG_PATH = "/brand/kit/sky-bots-wordmark.svg";

export const BRAND_LOGOS = [
  {
    name: "Logo",
    file: "/brand/kit/sky-bots-logo.svg",
    preview: "/brand/kit/sky-bots-logo.svg",
    format: "SVG",
  },
  {
    name: "Wordmark",
    file: WORDMARK_SVG_PATH,
    preview: WORDMARK_SVG_PATH,
    format: "SVG",
  },
  {
    name: "App icon",
    file: "/brand/kit/sky-bots-icon.svg",
    preview: "/brand/kit/sky-bots-icon.svg",
    format: "SVG",
  },
  {
    name: "Mascot",
    file: "/brand/kit/sky-bots-mascot.svg",
    preview: "/brand/kit/sky-bots-mascot.svg",
    format: "SVG",
  },
] as const;

export const BRAND_COLORS = [
  { name: "Orange", hex: "#F97D16" },
  { name: "Black", hex: "#141414" },
  { name: "White", hex: "#FFFFFF" },
] as const;
