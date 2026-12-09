export type SideMenuHighlight = {
  kind: "offer" | "favorite";
  enabled: boolean;
  productKey?: string;
  productName?: string;
  image?: string;
  headline: string;
  discountPercent?: number;
  startsAt?: string;
  endsAt?: string;
  selection?: "manual" | "best-selling";
};

// Examples are development-only until approved data and analytics are connected.
export const sideMenuHighlights: SideMenuHighlight[] = import.meta.env.DEV ? [
  { kind: "offer", enabled: true, productKey: "demo:offers:shawarma-menu", productName: "Shawarmameny", image: "/assets/hero-shawarma.webp", headline: "15% rabatt på shawarma", discountPercent: 15 },
  { kind: "favorite", enabled: true, productKey: "demo:chicken-shawarma:wrap", productName: "Kycklingshawarmarulle", image: "/assets/hero-shawarma.webp", headline: "Kundernas favorit", selection: "manual" },
] : [
  { kind: "offer", enabled: true, headline: "Utforska vår meny" },
  { kind: "favorite", enabled: true, headline: "Upptäck våra rätter" },
];
