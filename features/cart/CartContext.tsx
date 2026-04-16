"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { Cart, CartItem, MenuItem, OrderEntry } from "./cart.types";

export type PendingLine = { item: MenuItem; quantity: number };

type CartContextType = {
  cart: Cart;
  placeOrder: (lines: PendingLine[]) => void;
  removeOrder: (orderId: string) => void;
  updateOrderLine: (orderId: string, itemId: string, quantity: number) => void;
  clearCart: () => void;
  remakeOrder: (sourceOrders: OrderEntry[]) => void;
};

const CartContext = createContext<CartContextType | undefined>(undefined);
const CART_STORAGE_KEY = "dona_mary_cart";

function loadOrdersFromStorage(): OrderEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed as OrderEntry[];
  } catch {
    return [];
  }
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [orders, setOrders] = useState<OrderEntry[]>(() => loadOrdersFromStorage());

  useEffect(() => {
    try {
      if (orders.length === 0) {
        localStorage.removeItem(CART_STORAGE_KEY);
      } else {
        localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(orders));
      }
    } catch {
      // Ignore storage failures.
    }
  }, [orders]);

  const placeOrder = useCallback((lines: PendingLine[]) => {
    const cartItems: CartItem[] = lines.map(({ item, quantity }) => ({
      ...item,
      cartQuantity: quantity,
    }));

    const total = cartItems.reduce((sum, i) => sum + i.price * i.cartQuantity, 0);
    const orderId = Date.now().toString();

    setOrders((prev) => [...prev, { orderId, lines: cartItems, total }]);
  }, []);

  const removeOrder = useCallback((orderId: string) => {
    setOrders((prev) => prev.filter((o) => o.orderId !== orderId));
  }, []);

  const updateOrderLine = useCallback(
    (orderId: string, itemId: string, quantity: number) => {
      setOrders((prev) =>
        prev
          .map((order) => {
            if (order.orderId !== orderId) return order;

            const nextLines =
              quantity <= 0
                ? order.lines.filter((line) => line.id !== itemId)
                : order.lines.map((line) =>
                    line.id === itemId ? { ...line, cartQuantity: quantity } : line,
                  );

            if (nextLines.length === 0) return null;

            return {
              ...order,
              lines: nextLines,
              total: nextLines.reduce(
                (sum, line) => sum + line.price * line.cartQuantity,
                0,
              ),
            };
          })
          .filter((order): order is OrderEntry => order !== null),
      );
    },
    [],
  );

  const clearCart = useCallback(() => {
    setOrders([]);
  }, []);

  const remakeOrder = useCallback((sourceOrders: OrderEntry[]) => {
    const sanitized = sourceOrders
      .map((order, index) => {
        const lines = order.lines
          .map((line) => ({ ...line, cartQuantity: Math.max(1, Number(line.cartQuantity) || 1) }))
          .filter((line) => Boolean(line.id) && Boolean(line.name));

        if (lines.length === 0) return null;

        return {
          orderId: `${Date.now()}-${index}`,
          lines,
          total: lines.reduce((sum, item) => sum + item.price * item.cartQuantity, 0),
        } as OrderEntry;
      })
      .filter((order): order is OrderEntry => order !== null);

    if (sanitized.length > 0) {
      setOrders(sanitized);
    }
  }, []);

  const cart = useMemo<Cart>(
    () => ({
      orders,
      totalOrders: orders.length,
      totalPrice: orders.reduce((sum, order) => sum + order.total, 0),
    }),
    [orders],
  );

  return (
    <CartContext.Provider
      value={{ cart, placeOrder, removeOrder, updateOrderLine, clearCart, remakeOrder }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart(): CartContextType {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error("useCart must be used within a CartProvider");
  }
  return context;
}
