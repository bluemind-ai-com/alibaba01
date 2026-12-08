import { Plus } from "lucide-react";
import { formatDemoPrice, type DemoProduct } from "./menuData";
import { ProductMedia } from "./DemoUi";
import { categoryCardMedia } from "./categoryCardMedia";

export function DemoProductCard({ product, onOpen }: { product: DemoProduct; onOpen: (key: string) => void }) {
  const media = categoryCardMedia(product);
  return <li className="demo-product-row" data-product-key={product.key}>
    <button type="button" className="demo-product-row-button" onClick={() => onOpen(product.key)} aria-label={`Visa ${product.name}`}>
      <span className="demo-product-row-copy"><strong>{product.name}</strong><span className="demo-product-row-description">{product.description || "Se detaljer och tillval."}</span><b>Från {formatDemoPrice(product.priceOre)}</b></span>
      <span className="demo-product-row-media"><ProductMedia src={media.src} emoji={media.emoji} name={media.temporary ? `Exempelbild: ${product.name}` : product.name} /><span className="demo-product-plus" aria-hidden="true"><Plus size={19} /></span></span>
    </button>
  </li>;
}
