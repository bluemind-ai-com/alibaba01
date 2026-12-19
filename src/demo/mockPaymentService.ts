import { customerRequest } from "../customerAuth";
import { demoProducts } from "./menuData";
import { receiptLines, type DemoLine } from "./orderModel";

export type MockMethod = "swish" | "apple" | "google" | "visa" | "mastercard";
export type MockOrder = {
  reference: string;
  payment_method: MockMethod;
  fulfilment: "dine_in" | "pickup";
  lines: Array<{ productKey: string; name: string; quantity: number; unitPriceOre: number; options: string[]; selections: Record<string, string[]> }>;
  total_ore: number;
  created_at: string;
  demoOnly: true;
  paymentStatus?: "mock_succeeded";
};

export async function mockPaymentAccess(): Promise<boolean> {
  const response = await customerRequest("/my/mock-payments/access");
  if (!response.ok) throw new Error("Testläget kunde inte kontrolleras. Försök igen.");
  return (await response.json() as { enabled: boolean }).enabled === true;
}

export async function mockOrders(): Promise<MockOrder[]> {
  const response = await customerRequest("/my/mock-orders");
  if (!response.ok) throw new Error("Testbeställningar kunde inte hämtas.");
  return (await response.json() as { orders: MockOrder[] }).orders.filter(order => order.demoOnly === true);
}

export async function submitMockPayment(input: { requestId: string; method: MockMethod; orderType: "dine-in" | "takeaway"; lines: DemoLine[] }): Promise<MockOrder> {
  const lines = receiptLines(input.lines, demoProducts).map(line => ({
    productKey: line.productKey, name: line.name, quantity: line.quantity,
    unitPriceOre: line.unitPriceOre, options: line.options, selections: line.selections,
  }));
  if (lines.length !== input.lines.length || !lines.length) throw new Error("Varukorgen behöver uppdateras innan du fortsätter.");
  const response = await customerRequest("/my/mock-payments", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ requestId: input.requestId, method: input.method, fulfilment: input.orderType === "dine-in" ? "dine_in" : "pickup", lines }),
  });
  if (!response.ok) throw new Error("Testbetalningen kunde inte slutföras. Försök igen.");
  const order = (await response.json() as { order: MockOrder }).order;
  if (!order?.demoOnly || order.paymentStatus !== "mock_succeeded" || !order.reference.startsWith("DEMO-")) throw new Error("Testbetalningen kunde inte bekräftas.");
  return order;
}
