export type FulfillmentType = "pickup" | "delivery";

export type PaymentMethod = "cash" | "card";

export type PaymentStatus = "pending" | "paid" | "failed" | "refunded";

export type OrderStatus =
  | "pending"
  | "in_progress"
  | "ready"
  | "completed"
  | "cancelled";

export type OrderEtaMinutes = 15 | 30 | 45 | 60;

export type CancellationActor = "admin" | "customer";

// Simplified delivery address for future use
export type DeliveryAddress = {
  street: string;
  city: string;
  state: string;
  zipCode: string;
};

// Simplified checkout form for Las Salsas Doña Mary's pickup-focused model
export type CheckoutForm = {
  name: string;
  phone: string;
  email?: string; // Optional for future use
  fulfillment: FulfillmentType;
  deliveryAddress?: DeliveryAddress; // Optional for future delivery
  specialInstructions?: string;
  payment: PaymentMethod;
};

export type PlacedOrder = {
  ref: string;
  placedAt: string; // ISO string
  status: OrderStatus;
  paymentStatus?: PaymentStatus;
  paymentProvider?: "stripe" | null;
  stripeCheckoutSessionId?: string | null;
  stripePaymentIntentId?: string | null;
  paymentCurrency?: string | null;
  paymentAmountCents?: number | null;
  paidAt?: string | null;
  etaMinutes?: OrderEtaMinutes | null;
  cancellationNote?: string | null;
  cancelledBy?: CancellationActor | null;
  notificationDismissedAt?: string | null;
  form: CheckoutForm;
  orders: import("@/features/cart/cart.types").OrderEntry[];
  totalPrice: number;
  taxAmount: number; // 8% tax tracking
};

export type CreateOrderInput = Pick<PlacedOrder, "form" | "orders" | "totalPrice" | "taxAmount">;

// Customer profile for local storage persistence
export type CustomerProfile = {
  name: string;
  phone: string;
  email?: string;
  preferredPayment: PaymentMethod;
  deliveryAddress?: DeliveryAddress;
  lastUpdated: string; // ISO string
};