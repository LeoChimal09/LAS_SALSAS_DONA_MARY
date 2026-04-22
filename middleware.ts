import { NextRequest, NextResponse } from "next/server";
import { csrfMiddleware } from "@/lib/csrf-middleware";

/**
 * Next.js Middleware for Security Protection
 * Implements CSRF protection and security headers
 */

export async function middleware(request: NextRequest) {
  const response = NextResponse.next();

  // Apply security headers
  applySecurityHeaders(response);

  // Apply CSRF protection for API routes
  const csrfResponse = await csrfMiddleware(request);
  if (csrfResponse) {
    // CSRF middleware returned a response (either token setting or error)
    if (csrfResponse.status === 403) {
      return csrfResponse; // CSRF validation failed
    }
    // Merge CSRF cookies with security headers
    for (const [key, value] of csrfResponse.headers.entries()) {
      response.headers.set(key, value);
    }
    for (const cookie of csrfResponse.cookies.getAll()) {
      response.cookies.set(cookie);
    }
  }

  return response;
}

/**
 * Applies comprehensive security headers
 */
function applySecurityHeaders(response: NextResponse) {
  // Content Security Policy (CSP)
  const csp = [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://apis.google.com https://js.stripe.com",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com",
    "img-src 'self' data: https:",
    "connect-src 'self' https://api.stripe.com https://accounts.google.com",
    "frame-src 'self' https://js.stripe.com https://accounts.google.com",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "upgrade-insecure-requests"
  ].join("; ");

  // Security headers
  const securityHeaders = {
    // Content Security Policy
    "Content-Security-Policy": csp,
    
    // Strict Transport Security (HTTPS enforcement)
    "Strict-Transport-Security": "max-age=31536000; includeSubDomains; preload",
    
    // Prevent MIME type sniffing
    "X-Content-Type-Options": "nosniff",
    
    // Clickjacking protection
    "X-Frame-Options": "DENY",
    
    // XSS Protection
    "X-XSS-Protection": "1; mode=block",
    
    // Referrer Policy
    "Referrer-Policy": "strict-origin-when-cross-origin",
    
    // Permissions Policy (formerly Feature Policy)
    "Permissions-Policy": [
      "camera=()",
      "microphone=()",
      "geolocation=()",
      "payment=(self)"
    ].join(", "),
    
    // Cross-Origin policies
    "Cross-Origin-Embedder-Policy": "credentialless",
    "Cross-Origin-Opener-Policy": "same-origin",
    "Cross-Origin-Resource-Policy": "same-origin",
  };

  // Apply headers only in production or if explicitly enabled
  const applyInDev = process.env.SECURITY_HEADERS_DEV === "true";
  if (process.env.NODE_ENV === "production" || applyInDev) {
    Object.entries(securityHeaders).forEach(([key, value]) => {
      response.headers.set(key, value);
    });
  }

  // Remove server identification
  response.headers.set("Server", "");
  response.headers.set("X-Powered-By", "");
}

// Configure which paths should run the middleware
export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public folder files
     */
    "/((?!_next/static|_next/image|favicon.ico|.*\\.png$|.*\\.jpg$|.*\\.jpeg$|.*\\.svg$|.*\\.ico$).*)",
  ],
};