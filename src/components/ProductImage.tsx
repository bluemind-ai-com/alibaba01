import { useState } from "react";

export const DEFAULT_PRODUCT_IMAGE = "/assets/menu-utensils.svg";

export function ProductImage({ src, alt = "", className }: { src?: string; alt?: string; className?: string }) {
  const [failedSource, setFailedSource] = useState<string | null>(null);
  const placeholder = !src || src === failedSource || src === DEFAULT_PRODUCT_IMAGE;
  return <img src={placeholder ? DEFAULT_PRODUCT_IMAGE : src} alt={alt} className={className} data-placeholder={placeholder || undefined} onError={() => { if (!placeholder && src) setFailedSource(src); }} />;
}
