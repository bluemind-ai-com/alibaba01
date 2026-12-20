import { pageForPath } from "../pages/routes";
import { AppLayout } from "../layouts/AppLayout";
import { DemoCartProvider } from "./DemoCart";
import { DemoMenuPage } from "./DemoMenuPage";
import { DemoFlowProvider } from "./DemoFlow";
import { DemoProductPage } from "./DemoProductPage";
import { TestOrderTracking } from "./TestOrderTracking";
import { FoodCatchGame } from "./FoodCatchGame";
import { DemoCheckoutPage } from "./DemoCheckoutPage";
import { backToMenu, navigate, useDemoPath, withOrderType } from "./navigation";
import "./demoOrdering.css";
import { useCallback, useEffect, useState } from "react";
import { applyLiveCatalog, type LiveCatalog } from "./menuData";

const catalogUrl = "https://alibaba-backend-p1zo.onrender.com/api/v1/menu/catalog";

export default function DemoPreview() {
  const [catalogVersion, setCatalogVersion] = useState(0);
  const [failed, setFailed] = useState(false);
  const refresh = useCallback(async () => {
    try {
      const response = await fetch(catalogUrl, { cache: "no-store" });
      if (!response.ok) throw new Error("Catalog unavailable");
      applyLiveCatalog(await response.json() as LiveCatalog);
      setCatalogVersion(version => version + 1); setFailed(false);
    } catch { setFailed(true); }
  }, []);
  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => { void refresh(); }, 30_000);
    return () => window.clearInterval(timer);
  }, [refresh]);
  if (!catalogVersion) return <section className="demo-ordering" role="status">
    <p>{failed ? "Menyn kan inte hämtas just nu." : "Hämtar menyn…"}</p>
    {failed && <button className="demo-primary" onClick={() => void refresh()}>Försök igen</button>}
  </section>;
  return <DemoCartProvider><DemoFlowProvider><DemoRoutes /></DemoFlowProvider></DemoCartProvider>;
}

function DemoRoutes() {
  const path = useDemoPath();
  const productMatch = path.match(/^\/menu\/product\/([^/]+)$/);
  const orderMatch = path.match(/^\/demo\/order\/([^/]+)$/);
  const ordering = Boolean(productMatch || orderMatch || path === "/demo/checkout" || path === "/food-catch");
  let productKey = "";
  try { productKey = productMatch ? decodeURIComponent(productMatch[1]) : ""; } catch { /* Invalid links show the normal missing-product view. */ }
  let orderReference = "";
  try { orderReference = orderMatch ? decodeURIComponent(orderMatch[1]) : ""; } catch { /* Invalid links cannot match a test order. */ }
  const content = productMatch ? <DemoProductPage productKey={productKey} />
    : orderMatch ? <TestOrderTracking reference={orderReference} /> : path === "/food-catch" ? <FoodCatchGame /> : path === "/demo/checkout" ? <DemoCheckoutPage simulationOnly /> : path === "/menu" ? <DemoMenuPage /> : pageForPath(path);
  return <AppLayout currentPath={path} orderingPage={ordering} onBack={ordering ? productMatch ? backToMenu : () => navigate(withOrderType("/menu")) : undefined}>{content}</AppLayout>;
}
