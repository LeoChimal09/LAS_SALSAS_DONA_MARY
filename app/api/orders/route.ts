import { NextRequest, NextResponse } from "next/server";
import { createHmac, timingSafeEqual } from "node:crypto";
import type { CreateOrderInput } from "@/features/checkout/checkout.types";
import { calculateOrderSubtotal, calculateOrderTax, calculateOrderTotal } from "@/features/checkout/order-pricing";
import { getAuthSession, isAdminSession } from "@/lib/auth";
import { isRateLimited } from "@/lib/rate-limiter";
import { sendAdminNewOrderEmail } from "@/lib/resend-mailer";
import { createOrder, getAllOrders, getOrdersByCustomerEmail, getOrdersByRefs } from "@/server/repositories/orders-repository";

const MAX_GUEST_REFS = 50;
const ORDER_REF_PATTERN = /^LSD-[A-Z0-9-]{8,64}$/;
const OWNED_REFS_COOKIE = "lassalsas_owned_order_refs";
const DEV_COOKIE_SECRET = "dev-owned-order-refs-secret";

function getCookieSigningSecret() {
  const authSecret = process.env.AUTH_SECRET?.trim();
  if (authSecret) {
    return authSecret;
  }

  if (process.env.NODE_ENV === "production") {
    return null;
  }

  return DEV_COOKIE_SECRET;
}

function signOwnedRefsPayload(payload: string) {
  const secret = getCookieSigningSecret();
  if (!secret) {
    return null;
  }

  return createHmac("sha256", secret).update(payload).digest("base64url");
}

function parseOwnedRefsCookie(request: NextRequest) {
  const raw = request.cookies.get(OWNED_REFS_COOKIE)?.value;
  if (!raw) {
    return [] as string[];
  }

  try {
    const decoded = decodeURIComponent(raw);
    const separator = decoded.lastIndexOf(".");
    if (separator <= 0 || separator === decoded.length - 1) {
      return [];
    }

    const payload = decoded.slice(0, separator);
    const signature = decoded.slice(separator + 1);
    const expectedSignature = signOwnedRefsPayload(payload);
    if (!expectedSignature) {
      return [];
    }

    const providedBuffer = Buffer.from(signature);
    const expectedBuffer = Buffer.from(expectedSignature);
    if (
      providedBuffer.length !== expectedBuffer.length ||
      !timingSafeEqual(providedBuffer, expectedBuffer)
    ) {
      return [];
    }

    const parsed = JSON.parse(payload) as unknown;
    if (!Array.isArray(parsed)) {
      return [];
    }

    return parsed
      .filter((value): value is string => typeof value === "string")
      .filter((value) => ORDER_REF_PATTERN.test(value))
      .slice(0, MAX_GUEST_REFS);
  } catch {
    return [];
  }
}

function encodeOwnedRefsCookie(refs: string[]) {
  const payload = JSON.stringify(refs.slice(0, MAX_GUEST_REFS));
  const signature = signOwnedRefsPayload(payload);
  if (!signature) {
    return null;
  }

  return encodeURIComponent(`${payload}.${signature}`);
}

function isCreateOrderInput(value: unknown): value is CreateOrderInput {
  if (!value || typeof value !== "object") {
    return false;
  }

  const candidate = value as Partial<CreateOrderInput>;
  return Boolean(candidate.form) && Array.isArray(candidate.orders);
}

export async function GET(request: NextRequest) {
  const clientIp = request.headers.get("x-forwarded-for") ?? request.headers.get("x-real-ip") ?? "unknown";
  if (isRateLimited(`orders-get:${clientIp}`, 30, 60_000)) {
    return NextResponse.json({ error: "Too many requests. Please try again later." }, { status: 429 });
  }

  const url = new URL(request.url);
  const scope = (url.searchParams.get("scope") ?? "").trim().toLowerCase();
  const session = await getAuthSession();
  const sessionEmail = session?.user?.email?.trim().toLowerCase();

  if (scope === "admin") {
    if (!session || !isAdminSession(session)) {
      return NextResponse.json({ error: "Forbidden." }, { status: 403 });
    }

    try {
      return NextResponse.json(await getAllOrders());
    } catch {
      return NextResponse.json({ error: "Failed to load orders." }, { status: 500 });
    }
  }

  if (sessionEmail) {
    try {
      return NextResponse.json(await getOrdersByCustomerEmail(sessionEmail));
    } catch {
      return NextResponse.json({ error: "Failed to load orders." }, { status: 500 });
    }
  }

  const refs = parseOwnedRefsCookie(request);

  if (refs.length === 0) {
    return NextResponse.json([]);
  }

  return NextResponse.json(await getOrdersByRefs(refs));
}

export async function POST(request: NextRequest) {
  const clientIp = request.headers.get("x-forwarded-for") ?? request.headers.get("x-real-ip") ?? "unknown";
  if (isRateLimited(`order-create:${clientIp}`, 10, 60_000)) {
    return NextResponse.json({ error: "Too many requests. Please try again later." }, { status: 429 });
  }

  const body = await request.json().catch(() => null);
  if (!isCreateOrderInput(body)) {
    return NextResponse.json({ error: "Invalid order payload." }, { status: 400 });
  }

  const subtotal = calculateOrderSubtotal(body.orders);
  const taxAmount = calculateOrderTax(subtotal);
  const totalPrice = calculateOrderTotal(subtotal);
  const normalizedEmail = body.form.email?.trim().toLowerCase() || null;

  try {
    const order = await createOrder(
      {
        ...body,
        totalPrice,
        taxAmount,
      },
      { customerEmail: normalizedEmail },
    );

    if (order.paymentStatus === "paid") {
      void sendAdminNewOrderEmail({ order }).catch(() => undefined);
    }

    const response = NextResponse.json(order, { status: 201 });

    const ownedRefs = parseOwnedRefsCookie(request);
    const nextOwnedRefs = [order.ref, ...ownedRefs.filter((ref) => ref !== order.ref)].slice(
      0,
      MAX_GUEST_REFS,
    );

    const encodedCookie = encodeOwnedRefsCookie(nextOwnedRefs);
    if (encodedCookie) {
      response.cookies.set(OWNED_REFS_COOKIE, encodedCookie, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 60 * 60 * 24 * 30,
      });
    }

    return response;
  } catch {
    return NextResponse.json({ error: "Failed to create order." }, { status: 500 });
  }
}