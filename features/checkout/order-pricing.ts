import type { OrderEntry } from "@/features/cart/cart.types";

export function calculateOrderSubtotal(orders: OrderEntry[]) {
  return orders.reduce((total, order) => total + order.total, 0);
}

export function calculateOrderTax(subtotal: number) {
  return Number((subtotal * 0.08).toFixed(2));
}

export function calculateOrderTotal(subtotal: number) {
  return Number((subtotal + calculateOrderTax(subtotal)).toFixed(2));
}