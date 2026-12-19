import { pageForPath } from "../pages/routes";
import { AppLayout } from "../layouts/AppLayout";
import { DemoCartProvider } from "./DemoCart";
import { DemoMenuPage } from "./DemoMenuPage";
import { DemoFlowProvider } from "./DemoFlow";
import { DemoProductPage } from "./DemoProductPage";
import { OrderUnavailable } from "./OrderUnavailable";
import { DemoCheckoutPage } from "./DemoCheckoutPage";
import { MockOrderConfirmation } from "./MockOrderConfirmation";
import { backToMenu, navigate, useDemoPath, withOrderType } from "./navigation";
import "./demoOrdering.css";

export default function DemoPreview() {
  return <DemoCartProvider><DemoFlowProvider><DemoRoutes /></DemoFlowProvider></DemoCartProvider>;
}

function DemoRoutes() {
  const path = useDemoPath();
  const productMatch = path.match(/^\/menu\/product\/([^/]+)$/);
  const orderMatch = path.match(/^\/demo\/order\/([^/]+)$/);
  const simulationConfirmation = path === "/demo/payment-simulation/confirmation";
  const simulationCheckout = path === "/demo/payment-simulation";
  const ordering = Boolean(productMatch || orderMatch || simulationConfirmation || simulationCheckout || path === "/demo/checkout");
  let productKey = "";
  try { productKey = productMatch ? decodeURIComponent(productMatch[1]) : ""; } catch { /* Invalid links show the normal missing-product view. */ }
  const content = simulationConfirmation ? <MockOrderConfirmation /> : productMatch ? <DemoProductPage productKey={productKey} />
    : orderMatch ? <OrderUnavailable /> : simulationCheckout ? <DemoCheckoutPage simulationOnly /> : path === "/demo/checkout" ? <DemoCheckoutPage /> : path === "/menu" ? <DemoMenuPage /> : pageForPath(path);
  return <AppLayout currentPath={path} orderingPage={ordering} onBack={ordering ? productMatch ? backToMenu : () => navigate(withOrderType("/menu")) : undefined}>{content}</AppLayout>;
}
