export type SideMenuHighlight = {
  kind: "offer" | "favorite";
  enabled: boolean;
  productKey?: string;
  productName?: string;
  image?: string;
  priceLabel?: string;
  headline: string;
  discountPercent?: number;
  startsAt?: string;
  endsAt?: string;
  selection?: "manual" | "best-selling";
};

// Examples are development-only until approved data and analytics are connected.
export const sideMenuHighlights: SideMenuHighlight[] = import.meta.env.DEV ? [
  { kind: "offer", enabled: true, productKey: "demo:offers:shawarma-menu", productName: "Shawarmameny", image: "/assets/hero-shawarma.webp", headline: "rabatt på shawarma", discountPercent: 15 },
  { kind: "favorite", enabled: true, productKey: "demo:chicken-shawarma:wrap", productName: "Kycklingshawarmarulle", priceLabel: "115 kr", image: "/assets/hero-shawarma.webp", headline: "Kundernas favorit", selection: "manual" },
] : [
  { kind: "offer", enabled: true, headline: "Erbjudanden" },
  { kind: "favorite", enabled: true, headline: "Våra rätter" },
];
