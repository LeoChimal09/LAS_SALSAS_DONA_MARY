import { NextRequest, NextResponse } from "next/server";

/**
 * CSRF Protection Middleware for Next.js
 * Protects against Cross-Site Request Forgery attacks
 */

const CSRF_TOKEN_HEADER = "x-csrf-token";
const CSRF_COOKIE_NAME = "csrf-token";
const SAFE_METHODS = ["GET", "HEAD", "OPTIONS"];
const API_ROUTES = ["/api/"];

/**
 * Generates a cryptographically secure CSRF token
 */
function generateCSRFToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);

  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }

  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

/**
 * Validates CSRF token for state-changing requests
 */
function validateCSRFToken(request: NextRequest): boolean {
  const method = request.method;

  // Skip CSRF validation for safe methods
  if (SAFE_METHODS.includes(method)) {
    return true;
  }

  // Get tokens from header and cookie
  const headerToken = request.headers.get(CSRF_TOKEN_HEADER);
  const cookieToken = request.cookies.get(CSRF_COOKIE_NAME)?.value;

  // Preferred validation path: both tokens are present and match.
  if (headerToken && cookieToken && headerToken === cookieToken) {
    return true;
  }

  // Fallback for same-origin browser requests to avoid blocking first mutating request
  // before a CSRF cookie is established.
  const origin = request.headers.get("origin");
  const expectedOrigin = request.nextUrl.origin;
  const fetchSite = request.headers.get("sec-fetch-site");
  const isSameSiteFetch =
    fetchSite === null ||
    fetchSite === "same-origin" ||
    fetchSite === "same-site" ||
    fetchSite === "none";

  if (origin && origin === expectedOrigin && isSameSiteFetch) {
    return true;
  }

  return false;
}

/**
 * Checks if the request path requires CSRF protection
 */
function requiresCSRFProtection(pathname: string): boolean {
  return API_ROUTES.some(route => pathname.startsWith(route));
}

/**
 * Main CSRF middleware function
 */
export async function csrfMiddleware(request: NextRequest): Promise<NextResponse | null> {
  const { pathname } = request.nextUrl;

  // Only apply CSRF protection to API routes
  if (!requiresCSRFProtection(pathname)) {
    return null; // Continue to next middleware
  }

  // Validate CSRF token for protected requests
  if (!validateCSRFToken(request)) {
    return NextResponse.json(
      { 
        error: "CSRF token validation failed. Please refresh the page and try again.",
        code: "CSRF_INVALID" 
      },
      { status: 403 }
    );
  }

  // For GET requests, ensure CSRF token is set in response
  if (request.method === "GET") {
    const response = NextResponse.next();
    
    // Set CSRF token in cookie if not present
    const existingToken = request.cookies.get(CSRF_COOKIE_NAME)?.value;
    if (!existingToken) {
      const newToken = generateCSRFToken();
      response.cookies.set(CSRF_COOKIE_NAME, newToken, {
        httpOnly: false, // Must be accessible to JavaScript
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24, // 24 hours
      });
    }
    
    return response;
  }

  return null; // Continue to next middleware
}

/**
 * Client-side utility to get CSRF token for fetch requests
 * Add this to your frontend code:
 * 
 * ```typescript
 * function getCSRFToken(): string | null {
 *   return document.cookie
 *     .split('; ')
 *     .find(row => row.startsWith('csrf-token='))
 *     ?.split('=')[1] || null;
 * }
 * 
 * // Usage in fetch requests:
 * fetch('/api/orders', {
 *   method: 'POST',
 *   headers: {
 *     'Content-Type': 'application/json',
 *     'x-csrf-token': getCSRFToken() || '',
 *   },
 *   body: JSON.stringify(data),
 * });
 * ```
 */