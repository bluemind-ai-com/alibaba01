import type { OrderType, ReceiptLine } from "./orderModel";

export type SimulatedMethod = "swish" | "apple" | "google" | "visa" | "mastercard";
export type SimulatedReceipt = {
  reference: string;
  method: SimulatedMethod;
  orderType: OrderType | "delivery";
  lines: ReceiptLine[];
  totalOre: number;
  linked?: boolean;
};

let latestSimulation: SimulatedReceipt | null = null;

export function saveSimulation(receipt: SimulatedReceipt) { latestSimulation = receipt; }
export function readSimulation() { return latestSimulation; }
