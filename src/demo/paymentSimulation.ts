import type { OrderType, ReceiptLine } from "./orderModel";

export type SimulatedMethod = "swish" | "apple" | "google" | "visa" | "mastercard";
export type SimulatedReceipt = {
  reference: string;
  method: SimulatedMethod;
  orderType: OrderType;
  lines: ReceiptLine[];
  totalOre: number;
};

let latestSimulation: SimulatedReceipt | null = null;

export function saveSimulation(receipt: SimulatedReceipt) { latestSimulation = receipt; }
export function readSimulation() { return latestSimulation; }
