import { createHash, timingSafeEqual } from "crypto";

/**
 * Secure token utilities for order access control
 * Replaces plain order references with cryptographically signed tokens
 */

const TOKEN_SECRET = process.env.ORDER_TOKEN_SECRET ?? process.env.NEXTAUTH_SECRET ?? "fallback-secret";
const TOKEN_EXPIRY_HOURS = 24; // Tokens expire after 24 hours

interface OrderTokenPayload {
  orderRef: string;
  customerEmail: string;
  issuedAt: number;
  expiresAt: number;
}

/**
 * Creates a signed token for secure order access
 * @param orderRef - The order reference
 * @param customerEmail - Customer's email for additional validation
 * @returns Base64-encoded signed token
 */
export function createOrderAccessToken(orderRef: string, customerEmail: string): string {
  const payload: OrderTokenPayload = {
    orderRef,
    customerEmail,
    issuedAt: Date.now(),
    expiresAt: Date.now() + TOKEN_EXPIRY_HOURS * 60 * 60 * 1000,
  };

  const payloadStr = JSON.stringify(payload);
  const signature = createHash("sha256")
    .update(payloadStr + TOKEN_SECRET)
    .digest("hex");

  return Buffer.from(payloadStr + "." + signature).toString("base64");
}

/**
 * Verifies and decodes an order access token
 * @param token - Base64-encoded signed token
 * @returns Decoded payload if valid, null if invalid or expired
 */
export function verifyOrderAccessToken(token: string): OrderTokenPayload | null {
  try {
    const decoded = Buffer.from(token, "base64").toString("utf8");
    const lastDotIndex = decoded.lastIndexOf(".");
    
    if (lastDotIndex === -1) {
      return null;
    }

    const payloadStr = decoded.substring(0, lastDotIndex);
    const providedSignature = decoded.substring(lastDotIndex + 1);

    // Verify signature using timing-safe comparison
    const expectedSignature = createHash("sha256")
      .update(payloadStr + TOKEN_SECRET)
      .digest("hex");

    const providedSigBuffer = Buffer.from(providedSignature, "hex");
    const expectedSigBuffer = Buffer.from(expectedSignature, "hex");

    if (providedSigBuffer.length !== expectedSigBuffer.length) {
      return null;
    }

    if (!timingSafeEqual(providedSigBuffer, expectedSigBuffer)) {
      return null;
    }

    // Parse and validate payload
    const payload = JSON.parse(payloadStr) as OrderTokenPayload;
    
    // Check expiration
    if (Date.now() > payload.expiresAt) {
      return null;
    }

    return payload;
  } catch {
    return null;
  }
}

/**
 * Creates multiple order access tokens for a list of order references
 * @param orderRefs - Array of order references
 * @param customerEmail - Customer's email
 * @returns Array of signed tokens
 */
export function createOrderAccessTokens(orderRefs: string[], customerEmail: string): string[] {
  return orderRefs.map(ref => createOrderAccessToken(ref, customerEmail));
}

/**
 * Validates that a token grants access to a specific order
 * @param token - The access token
 * @param orderRef - The order reference to check
 * @param customerEmail - The customer email to validate against
 * @returns True if token is valid for this order and customer
 */
export function validateOrderAccess(token: string, orderRef: string, customerEmail: string): boolean {
  const payload = verifyOrderAccessToken(token);
  
  if (!payload) {
    return false;
  }

  return payload.orderRef === orderRef && payload.customerEmail === customerEmail;
}

/**
 * Extracts order reference from a valid token without full verification
 * Used for cookie organization - still requires full verification for access control
 * @param token - The access token
 * @returns Order reference if extractable, null otherwise
 */
export function extractOrderRefFromToken(token: string): string | null {
  try {
    const decoded = Buffer.from(token, "base64").toString("utf8");
    const lastDotIndex = decoded.lastIndexOf(".");
    
    if (lastDotIndex === -1) {
      return null;
    }

    const payloadStr = decoded.substring(0, lastDotIndex);
    const payload = JSON.parse(payloadStr) as OrderTokenPayload;
    
    return payload.orderRef;
  } catch {
    return null;
  }
}