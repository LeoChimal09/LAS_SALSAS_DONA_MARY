"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { OrderStatus, PlacedOrder, OrderEtaMinutes } from "./checkout.types";

const STORAGE_KEY = "dona_mary_order_history";

type OrderHistoryContextType = {
  orders: PlacedOrder[];
  addOrder: (order: PlacedOrder) => void;
  getOrder: (ref: string) => PlacedOrder | undefined;
  updateStatus: (ref: string, status: OrderStatus) => void;
  updateEta: (ref: string, etaMinutes: OrderEtaMinutes) => void;
  cancelOrder: (ref: string) => boolean;
  removeFromHistory: (ref: string) => void;
  dismissNotification: (ref: string) => void;
};

const OrderHistoryContext = createContext<OrderHistoryContextType | undefined>(undefined);

/**
 * Generates a unique order reference for Las Salsas Doña Mary
 * Format: LSD-YYYYMMDD-#### (e.g., LSD-20260415-0001)
 */
function generateOrderRef(): string {
  const now = new Date();
  const dateStr = now.toISOString().slice(0, 10).replace(/-/g, "");
  const timeStr = now.getTime().toString().slice(-4);
  return `LSD-${dateStr}-${timeStr}`;
}

export function OrderHistoryProvider({ children }: { children: React.ReactNode }) {
  const [orders, setOrders] = useState<PlacedOrder[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? (JSON.parse(raw) as PlacedOrder[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      if (orders.length > 0) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(orders));
      } else {
        localStorage.removeItem(STORAGE_KEY);
      }
    } catch {
      // Ignore storage failures
    }
  }, [orders]);

  const addOrder = useCallback((order: PlacedOrder) => {
    setOrders((prev) => {
      const orderWithRef = {
        ...order,
        ref: order.ref || generateOrderRef(),
        placedAt: order.placedAt || new Date().toISOString(),
      };
      const next = [orderWithRef, ...prev];
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage failures
      }
      return next;
    });
  }, []);

  const getOrder = useCallback(
    (ref: string) => orders.find((o) => o.ref === ref),
    [orders],
  );

  const updateStatus = useCallback((ref: string, status: OrderStatus) => {
    setOrders((prev) => {
      const next = prev.map((o) => (o.ref === ref ? { ...o, status } : o));
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage failures
      }
      return next;
    });
  }, []);

  const updateEta = useCallback((ref: string, etaMinutes: OrderEtaMinutes) => {
    setOrders((prev) => {
      const next = prev.map((o) =>
        o.ref === ref ? { ...o, etaMinutes } : o
      );
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage failures
      }
      return next;
    });
  }, []);

  const cancelOrder = useCallback((ref: string) => {
    let cancelled = false;
    setOrders((prev) => {
      const next = prev.map((o) => {
        if (o.ref === ref && o.status === "pending") {
          cancelled = true;
          return { ...o, status: "cancelled" as const, cancelledBy: "customer" as const };
        }
        return o;
      });
      if (cancelled) {
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        } catch {
          // Ignore storage failures
        }
      }
      return next;
    });
    return cancelled;
  }, []);

  const dismissNotification = useCallback((ref: string) => {
    setOrders((prev) => {
      const next = prev.map((o) =>
        o.ref === ref ? { ...o, notificationDismissedAt: new Date().toISOString() } : o
      );
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage failures
      }
      return next;
    });
  }, []);

  const removeFromHistory = useCallback((ref: string) => {
    setOrders((prev) => {
      const next = prev.filter((order) => order.ref !== ref);
      try {
        if (next.length > 0) {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        } else {
          localStorage.removeItem(STORAGE_KEY);
        }
      } catch {
        // Ignore storage failures
      }
      return next;
    });
  }, []);

  return (
    <OrderHistoryContext.Provider
      value={{
        orders,
        addOrder,
        getOrder,
        updateStatus,
        updateEta,
        cancelOrder,
        removeFromHistory,
        dismissNotification,
      }}
    >
      {children}
    </OrderHistoryContext.Provider>
  );
}

export function useOrderHistory() {
  const ctx = useContext(OrderHistoryContext);
  if (!ctx) throw new Error("useOrderHistory must be used inside OrderHistoryProvider");
  return ctx;
}