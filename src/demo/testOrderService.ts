import { customerRequest } from "../customerAuth";
import { demoProducts } from "./menuData";
import { receiptLines, type DemoLine } from "./orderModel";
import type { SimulatedMethod } from "./paymentSimulation";

export async function testOrderAccess() {
  const response = await customerRequest("/my/mock-payments/access");
  if (response.status === 403) return false;
  if (!response.ok) throw new Error("Testläget kunde inte kontrolleras.");
  return (await response.json() as { enabled: boolean }).enabled === true;
}

export async function createTestOrder(input: { requestId: string; method: SimulatedMethod; orderType: "dine-in" | "takeaway" | "delivery"; lines: DemoLine[]; delivery?: { address: string; contactPhone?: string; instructions?: string } }) {
  const lines = receiptLines(input.lines, demoProducts).map(line => ({ productKey: line.productKey, name: line.name, quantity: line.quantity,
    unitPriceOre: line.unitPriceOre, options: line.options, selections: line.selections }));
  if (lines.length !== input.lines.length || !lines.length) throw new Error("Varukorgen behöver uppdateras innan du fortsätter.");
  const response = await customerRequest("/my/mock-payments", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({
    requestId: input.requestId, method: input.method, fulfilment: input.orderType === "dine-in" ? "dine_in" : input.orderType === "takeaway" ? "pickup" : "delivery",
    delivery: input.delivery, lines,
  }) });
  if (!response.ok) throw new Error("Testbeställningen kunde inte sparas. Försök igen.");
  const result = await response.json() as { order: { id: string; reference: string; demoOnly: boolean; paymentStatus: string } };
  if (!result.order?.demoOnly || result.order.paymentStatus !== "mock_succeeded" || !result.order.reference.startsWith("DEMO-")) throw new Error("Testbeställningen kunde inte bekräftas.");
  return result.order;
}
