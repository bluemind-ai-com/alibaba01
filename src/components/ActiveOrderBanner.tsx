import { useEffect, useState } from "react";
import { CheckCircle2, ChevronRight, Clock3, PackageCheck, Truck } from "lucide-react";
import { customerRequest } from "../customerAuth";
import { displayOrderNumber } from "../orderNumber";
import { DemoLink } from "../demo/navigation";
import "./activeOrderBanner.css";

type ActiveOrder = {
  reference: string;
  order_number?: number | string;
  status: "new" | "preparing" | "ready" | "picked" | "en_route" | "delivered";
  fulfilment: "dine_in" | "pickup" | "delivery";
  preparation_ends_at: string | null;
};

const activeStatuses = new Set(["new", "preparing", "ready", "picked", "en_route"]);

export function ActiveOrderBanner({ customerEmail }: { customerEmail: string | null }) {
  const [snapshot, setSnapshot] = useState<{ email: string; order: ActiveOrder | null } | null>(null);
  const order = snapshot?.email === customerEmail ? snapshot.order : null;
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    setSnapshot(null);
    if (!customerEmail) return;
    let active = true;
    let pending = false;
    const refresh = async () => {
      if (pending || document.visibilityState === "hidden") return;
      pending = true;
      try {
        const response = await customerRequest("/my/mock-orders");
        if (!response.ok) throw new Error("Orders unavailable");
        const result = await response.json() as { orders: ActiveOrder[] };
        if (active) setSnapshot({ email: customerEmail, order: result.orders.find(item => activeStatuses.has(item.status)) ?? null });
      } catch {
        // Keep the last confirmed state through brief connection failures.
      } finally { pending = false; }
    };
    void refresh();
    const timer = window.setInterval(refresh, 4000);
    const onVisible = () => { if (document.visibilityState === "visible") void refresh(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => { active = false; window.clearInterval(timer); document.removeEventListener("visibilitychange", onVisible); };
  }, [customerEmail]);

  useEffect(() => {
    if (order?.status !== "preparing") return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [order?.status]);

  if (!customerEmail || !order) return null;
  const remaining = order.preparation_ends_at ? Math.max(0, Math.ceil((Date.parse(order.preparation_ends_at) - now) / 60000)) : null;
  const ready = order.status === "ready";
  const status = order.status === "new" ? "Väntar på bekräftelse"
    : order.status === "preparing" ? "Din beställning tillagas"
    : ready ? "Din beställning är klar!"
    : order.fulfilment === "delivery" ? "På väg till dig" : "Din beställning är klar!";
  const Icon = order.status === "new" || order.status === "preparing" ? Clock3 : ready ? CheckCircle2 : order.fulfilment === "delivery" ? Truck : PackageCheck;

  return <DemoLink className={`active-order-banner${ready ? " active-order-banner--ready" : ""}`} href={`/demo/order/${encodeURIComponent(order.reference)}`} aria-label={`${displayOrderNumber(order.order_number, order.reference)}, ${status}. Följ din beställning`}>
    <Icon size={22} aria-hidden="true" />
    <span className="active-order-banner__copy"><strong>{displayOrderNumber(order.order_number, order.reference)}</strong><span>{status}</span></span>
    {order.status === "preparing" && remaining !== null && Number.isFinite(remaining) ? <span className="active-order-banner__time">{remaining} min</span> : null}
    <ChevronRight size={20} aria-hidden="true" />
  </DemoLink>;
}
