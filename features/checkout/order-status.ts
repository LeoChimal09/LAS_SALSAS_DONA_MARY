import type { OrderEtaMinutes, OrderStatus } from "./checkout.types";

export const ORDER_ETA_OPTIONS: OrderEtaMinutes[] = [15, 30, 45, 60];

export function isValidOrderEtaMinutes(value: unknown): value is OrderEtaMinutes {
  return typeof value === "number" && ORDER_ETA_OPTIONS.includes(value as OrderEtaMinutes);
}

export function formatOrderEtaMinutes(value: OrderEtaMinutes) {
  return value === 60 ? "60+ minutes" : `${value} minutes`;
}

export function canRemoveOrderFromHistory(status: OrderStatus) {
  return status === "completed" || status === "cancelled";
}
