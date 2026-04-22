import type { NextAuthOptions, Session } from "next-auth";
import { createHash } from "crypto";
import { getServerSession } from "next-auth";
import GoogleProvider from "next-auth/providers/google";
import CredentialsProvider from "next-auth/providers/credentials";
import { createCustomer, getCustomerByEmail } from "@/server/repositories/customers-repository";
import { consumeEmailVerificationToken } from "@/server/repositories/email-verification-repository";
import { getRemainingAttempts, isRateLimited } from "@/lib/rate-limiter";

const REQUESTED_ADMIN_TEST_MODE = process.env.ADMIN_TEST_MODE === "true";
const IS_PRODUCTION = process.env.NODE_ENV === "production";

function hasGoogleOAuthConfigured() {
  const googleId = process.env.GOOGLE_ID?.trim();
  const googleSecret = process.env.GOOGLE_SECRET?.trim();

  return Boolean(
    googleId &&
      googleSecret &&
      googleId !== "google-oauth-client-id" &&
      googleSecret !== "google-oauth-client-secret",
  );
}

function isAdminCredentialMode() {
  return REQUESTED_ADMIN_TEST_MODE && !IS_PRODUCTION;
}

function parseEmails(value: string | undefined) {
  return (value ?? "")
    .split(",")
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);
}

function getAdminEmails() {
  const emails = new Set(parseEmails(process.env.ADMIN_EMAILS));

  if (isAdminCredentialMode()) {
    for (const email of parseEmails(process.env.TEST_ADMIN_EMAILS)) {
      emails.add(email);
    }
  }

  return [...emails];
}

export function isAdminTestModeEnabled() {
  return isAdminCredentialMode();
}

export function isAdminEmail(email?: string | null) {
  if (!email) {
    return false;
  }

  return getAdminEmails().includes(email.trim().toLowerCase());
}

export type AuthSession = (Session & { isAdmin?: boolean }) | null;

type AdminAwareSession = Session & { isAdmin?: boolean };

type AuthenticatedUser = {
  id: string;
  email: string;
  name: string;
  isAdminIntent?: boolean;
};

export function isAdminSession(session: AuthSession | null | undefined) {
  return session?.isAdmin === true;
}

function hashVerificationToken(rawToken: string) {
  return createHash("sha256").update(rawToken).digest("hex");
}

const providers = [
  ...(hasGoogleOAuthConfigured()
    ? [
        GoogleProvider({
          clientId: process.env.GOOGLE_ID ?? "",
          clientSecret: process.env.GOOGLE_SECRET ?? "",
        }),
      ]
    : []),
  CredentialsProvider({
    name: "Email",
    credentials: {
      email: { label: "Email", type: "email" },
      name: { label: "Name", type: "text" },
      password: { label: "Password", type: "password" },
      verificationToken: { label: "Verification Token", type: "text" },
      adminIntent: { label: "Admin Intent", type: "text" },
    },
    async authorize(credentials) {
      const email = (credentials?.email ?? "").trim().toLowerCase();
      if (!email) {
        return null;
      }

      const rateLimitKey = `auth:${email}`;
      const rateLimit = Math.max(1, Number(process.env.AUTH_RATE_LIMIT_ATTEMPTS ?? "10"));
      const rateWindowSeconds = Math.max(1, Number(process.env.AUTH_RATE_LIMIT_WINDOW_SECONDS ?? "15"));
      const rateWindowMs = rateWindowSeconds * 1000;

      if (isRateLimited(rateLimitKey, rateLimit, rateWindowMs)) {
        const remaining = getRemainingAttempts(rateLimitKey, rateLimit);
        throw new Error(`RATE_LIMITED:${remaining}`);
      }

      const adminIntent = credentials?.adminIntent === "true";
      const verificationToken = (credentials?.verificationToken ?? "").trim();
      const canUseAdminCredentials = isAdminCredentialMode();

      if (isAdminEmail(email)) {
        if (!adminIntent && !verificationToken) {
          throw new Error(canUseAdminCredentials ? "ADMIN_CREDENTIALS_REQUIRED" : "ADMIN_OAUTH_REQUIRED");
        }

        // Removed hardcoded test password for security - admins must use email verification or OAuth

        if (verificationToken) {
          const tokenRow = await consumeEmailVerificationToken(email, hashVerificationToken(verificationToken));
          if (!tokenRow) {
            throw new Error("INVALID_OR_EXPIRED_LINK");
          }

          return {
            id: "admin",
            email,
            name: tokenRow.name ?? credentials?.name ?? "Admin",
            isAdminIntent: true,
          } satisfies AuthenticatedUser;
        }

        throw new Error(canUseAdminCredentials ? "VERIFICATION_REQUIRED" : "ADMIN_OAUTH_REQUIRED");
      }

      if (!verificationToken) {
        throw new Error("VERIFICATION_REQUIRED");
      }

      const tokenRow = await consumeEmailVerificationToken(email, hashVerificationToken(verificationToken));
      if (!tokenRow) {
        throw new Error("INVALID_OR_EXPIRED_LINK");
      }

      let customer = await getCustomerByEmail(email);
      if (!customer) {
        const tokenName = tokenRow.name?.trim() ?? "";
        if (!tokenName) {
          throw new Error("ACCOUNT_NOT_FOUND");
        }

        customer = await createCustomer(email, tokenName);
      }

      if (!customer) {
        return null;
      }

      return {
        id: String(customer.id),
        email: customer.email,
        name: customer.name,
        isAdminIntent: false,
      } satisfies AuthenticatedUser;
    },
  }),
];

export const authOptions: NextAuthOptions = {
  session: {
    strategy: "jwt",
  },
  pages: {
    error: "/",
  },
  providers,
  callbacks: {
    async signIn({ user, account }) {
      if (account?.provider === "google") {
        return isAdminEmail(user.email);
      }

      if (account?.provider === "credentials") {
        if (isAdminEmail(user.email) && !isAdminCredentialMode()) {
          return false;
        }

        return true;
      }

      return true;
    },
    async jwt({ token, user, account, profile }) {
      if (user?.email) {
        token.email = user.email;
      }
      if (user?.name) {
        token.name = user.name;
      }
      if (user && "isAdminIntent" in user) {
        token.adminIntent = user.isAdminIntent === true;
      }

      const googlePicture =
        (profile as { picture?: string } | undefined)?.picture ??
        (user as { image?: string } | undefined)?.image;
      if (googlePicture) {
        token.picture = googlePicture;
      }

      if (account?.provider) {
        token.authProvider = account.provider;
      }

      const authProvider = typeof token.authProvider === "string" ? token.authProvider : undefined;
      const isAdminViaGoogle = authProvider === "google" && isAdminEmail(token.email as string | undefined);
      const isAdminViaCredentials =
        authProvider === "credentials" && token.adminIntent === true && isAdminEmail(token.email as string | undefined);

      token.isAdmin = isAdminViaGoogle || isAdminViaCredentials;
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        if (typeof token.email === "string") {
          session.user.email = token.email;
        }
        if (typeof token.name === "string") {
          session.user.name = token.name;
        }
        if (typeof token.picture === "string") {
          session.user.image = token.picture;
        }
      }

      (session as AdminAwareSession).isAdmin = token.isAdmin === true;
      return session;
    },
  },
};

export async function getAuthSession(): Promise<AuthSession> {
  return getServerSession(authOptions);
}