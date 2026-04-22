import { createHash, randomBytes } from "crypto";
import { NextResponse } from "next/server";
import { isAdminEmail, isAdminTestModeEnabled } from "@/lib/auth";
import { validateAndNormalizeEmail } from "@/lib/email-validation";
import { isRateLimited } from "@/lib/rate-limiter";
import { sendSignInLinkEmail } from "@/lib/resend-mailer";
import { createEmailVerificationToken, deleteExpiredEmailVerificationTokens } from "@/server/repositories/email-verification-repository";

type RequestBody = {
  email?: string;
  name?: string;
  adminIntent?: boolean;
};

function getAppBaseUrl() {
  const nextAuthUrl = process.env.NEXTAUTH_URL?.trim();
  if (nextAuthUrl) {
    return nextAuthUrl.replace(/\/$/, "");
  }

  return "http://localhost:3000";
}

function hashToken(rawToken: string) {
  return createHash("sha256").update(rawToken).digest("hex");
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as RequestBody | null;
  const email = (body?.email ?? "").trim().toLowerCase();
  const name = (body?.name ?? "").trim();
  const adminIntent = body?.adminIntent === true;
  const adminTestMode = isAdminTestModeEnabled();

  const emailValidation = validateAndNormalizeEmail(email);
  if (!emailValidation.isValid) {
    return NextResponse.json({ 
      error: emailValidation.error || "Please enter a valid email address." 
    }, { status: 400 });
  }
  
  const normalizedEmail = emailValidation.normalizedEmail!;

  const ip = request.headers.get("x-forwarded-for") || request.headers.get("x-real-ip") || "unknown";
  const emailKey = `magic-link:email:${normalizedEmail}`;
  const ipKey = `magic-link:ip:${ip}`;

  if (isRateLimited(emailKey, 3, 60_000) || isRateLimited(ipKey, 20, 60_000)) {
    return NextResponse.json({ error: "Too many requests. Please wait 1 minute and try again." }, { status: 429 });
  }

  if (isAdminEmail(normalizedEmail) && !adminTestMode) {
    return NextResponse.json({ error: "ADMIN_OAUTH_REQUIRED" }, { status: 400 });
  }

  if (isAdminEmail(normalizedEmail) && adminIntent && adminTestMode) {
    return NextResponse.json({ ok: true, directAdminSignIn: true });
  }

  const rawToken = randomBytes(32).toString("hex");
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();

  await createEmailVerificationToken({ email: normalizedEmail, tokenHash, expiresAt, name: name || null });
  await deleteExpiredEmailVerificationTokens();

  const url = new URL("/verify-email", getAppBaseUrl());
  url.searchParams.set("email", normalizedEmail);
  url.searchParams.set("token", rawToken);
  if (adminIntent) {
    url.searchParams.set("admin", "1");
  }

  try {
    await sendSignInLinkEmail({ email: normalizedEmail, signInUrl: url.toString() });
  } catch {
    return NextResponse.json(
      {
        error: "Email service is not configured. Set RESEND_API_KEY and EMAIL_FROM.",
        developmentSignInUrl: process.env.NODE_ENV === "development" ? url.toString() : undefined,
      },
      { status: 500 },
    );
  }

  return NextResponse.json({
    ok: true,
    developmentSignInUrl: process.env.NODE_ENV === "development" ? url.toString() : undefined,
  });
}