"use client";

import { useCallback, useEffect, useState } from "react";
import type { CancellationActor, CreateOrderInput, OrderEtaMinutes, OrderStatus, PlacedOrder } from "@/features/checkout/checkout.types";

type UseOrdersApiOptions = {
  ref?: string | null;
  enabled?: boolean;
  pollIntervalMs?: number;
  mode?: "guest" | "admin";
};

type ApiError = {
  error?: string;
};

function getOrdersListUrl(mode: "guest" | "admin") {
  if (mode === "admin") {
    return "/api/orders?scope=admin";
  }

  return "/api/orders";
}

async function parseApiResponse<T>(response: Response): Promise<T> {
  if (response.ok) {
    if (response.status === 204) {
      return undefined as T;
    }

    return response.json() as Promise<T>;
  }

  const payload = (await response.json().catch(() => null)) as ApiError | null;
  if (payload?.error) {
    throw new Error(payload.error);
  }

  const text = await response.text().catch(() => "");
  throw new Error(text.trim() || `${response.status} ${response.statusText}` || "Request failed.");
}

export function useOrdersApi(options: UseOrdersApiOptions = {}) {
  const { ref, enabled = true, pollIntervalMs = 0, mode = "guest" } = options;
  const [orders, setOrders] = useState<PlacedOrder[]>([]);
  const [order, setOrder] = useState<PlacedOrder | null>(null);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState<string | null>(null);

  const refetch = useCallback(async () => {
    if (!enabled) {
      setLoading(false);
      return;
    }

    setError(null);

    try {
      if (ref) {
        const nextOrder = await fetch(`/api/orders/${ref}`, { cache: "no-store" }).then(parseApiResponse<PlacedOrder>);
        setOrder(nextOrder);
        setOrders([]);
      } else {
        const nextOrders = await fetch(getOrdersListUrl(mode), { cache: "no-store" }).then(parseApiResponse<PlacedOrder[]>);
        setOrders(nextOrders);
        setOrder(null);
      }
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to load orders.");
      if (!ref) {
        setOrders([]);
      }
    } finally {
      setLoading(false);
    }
  }, [enabled, mode, ref]);

  useEffect(() => {
    setLoading(true);
    void refetch();

    if (pollIntervalMs <= 0) {
      return;
    }

    const interval = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState !== "visible") {
        return;
      }

      void refetch();
    }, pollIntervalMs);

    return () => clearInterval(interval);
  }, [pollIntervalMs, refetch]);

  const createOrder = useCallback(async (input: CreateOrderInput) => {
    const createdOrder = await fetch("/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    }).then(parseApiResponse<PlacedOrder>);

    setOrders((prev) => [createdOrder, ...prev]);
    setOrder((prev) => (prev?.ref === createdOrder.ref ? createdOrder : prev));
    return createdOrder;
  }, []);

  const updateOrder = useCallback((nextOrder: PlacedOrder) => {
    setOrder((prev) => (prev?.ref === nextOrder.ref ? nextOrder : prev));
    setOrders((prev) => prev.map((entry) => (entry.ref === nextOrder.ref ? nextOrder : entry)));
    return nextOrder;
  }, []);

  const updateOrderStatus = useCallback(
    async (
      orderRef: string,
      status: OrderStatus,
      options?: { etaMinutes?: OrderEtaMinutes; cancellationNote?: string; cancelledBy?: CancellationActor },
    ) => {
      const payload: {
        status: OrderStatus;
        etaMinutes?: OrderEtaMinutes;
        cancellationNote?: string;
        cancelledBy?: CancellationActor;
      } = { status };

      if (options?.etaMinutes) {
        payload.etaMinutes = options.etaMinutes;
      }
      if (options?.cancellationNote !== undefined) {
        payload.cancellationNote = options.cancellationNote;
      }
      if (options?.cancelledBy !== undefined) {
        payload.cancelledBy = options.cancelledBy;
      }

      const updatedOrder = await fetch(`/api/orders/${orderRef}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }).then(parseApiResponse<PlacedOrder>);

      return updateOrder(updatedOrder);
    },
    [updateOrder],
  );

  const deleteOrder = useCallback(async (orderRef: string) => {
    await fetch(`/api/orders/${orderRef}`, { method: "DELETE" }).then(parseApiResponse<void>);
    setOrder((prev) => (prev?.ref === orderRef ? null : prev));
    setOrders((prev) => prev.filter((entry) => entry.ref !== orderRef));
  }, []);

  const dismissNotification = useCallback(
    async (orderRef: string) => {
      const updated = await fetch(`/api/orders/${orderRef}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notificationDismissed: true }),
      }).then(parseApiResponse<PlacedOrder>);

      return updateOrder(updated);
    },
    [updateOrder],
  );

  return {
    orders,
    order,
    loading,
    error,
    refetch,
    createOrder,
    updateOrderStatus,
    deleteOrder,
    dismissNotification,
  };
}