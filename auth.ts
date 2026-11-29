import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Nodemailer from "next-auth/providers/nodemailer";
import Yandex from "next-auth/providers/yandex";
import { PrismaAdapter } from "@auth/prisma-adapter";

import { exchangeVkIdCode } from "@/lib/auth/vk-id";
import { commitPendingConsents } from "@/lib/consent/commit";
import { getMissingConsents } from "@/lib/consent/service";
import { createConsentTicket, verifyConsentTicket } from "@/lib/consent/ticket";
import { getEmailFrom, getSmtpConfig } from "@/lib/email/smtp";
import { prisma } from "@/lib/prisma";

const smtpConfig = getSmtpConfig();
const smtpProvider = smtpConfig
  ? {
      ...Nodemailer({
        server: smtpConfig,
        from: getEmailFrom(),
      }),
      id: "email",
      name: "Email",
    }
  : null;

const TEST_EMAILS = Array.from(
  { length: 10 },
  (_, index) => `test${String(index + 1).padStart(2, "0")}@example.com`,
);
const ADMIN_EMAIL = "test01@example.com";

const credentialsProvider = Credentials({
  name: "Test email",
  credentials: {
    email: {
      label: "Email",
      type: "email",
    },
  },
  async authorize(credentials) {
    const email = String(credentials?.email ?? "")
      .trim()
      .toLowerCase();

    if (!TEST_EMAILS.includes(email)) {
      return null;
    }

    try {
      const user = await prisma.user.upsert({
        where: { email },
        update: {
          name: `Test User ${email.slice(4, 6)}`,
        },
        create: {
          email,
          name: `Test User ${email.slice(4, 6)}`,
        },
      });

      return {
        id: user.id,
        email: user.email,
        name: user.name,
      };
    } catch (error) {
      console.error("[auth] Failed to create test user", error);
      return null;
    }
  },
});

const vkIdProvider = Credentials({
  id: "vk",
  name: "VK ID",
  credentials: {
    code: { type: "text" },
    deviceId: { type: "text" },
    codeVerifier: { type: "text" },
    state: { type: "text" },
  },
  async authorize(credentials) {
    const code = String(credentials?.code ?? "");
    const deviceId = String(credentials?.deviceId ?? "");
    const codeVerifier = String(credentials?.codeVerifier ?? "");
    const state = String(credentials?.state ?? "");

    if (!code || !deviceId || !codeVerifier || !state) {
      return null;
    }

    try {
      const user = await exchangeVkIdCode({
        code,
        deviceId,
        codeVerifier,
        state,
      });

      return {
        id: user.id,
        email: user.email,
        name: user.name,
        image: user.image,
      };
    } catch (error) {
      console.error(
        "[auth] VK ID sign-in failed",
        error instanceof Error ? error.message : "unknown error",
      );
      return null;
    }
  },
});

const consentProvider = Credentials({
  id: "consent",
  name: "Consent completion",
  credentials: {
    ticket: { type: "text" },
  },
  async authorize(credentials) {
    const ticket = verifyConsentTicket(String(credentials?.ticket ?? ""));
    if (!ticket) return null;

    const user = await prisma.user.findUnique({
      where: { id: ticket.userId },
      select: { id: true, email: true, name: true, image: true },
    });

    if (!user?.email) return null;

    const missing = await getMissingConsents(user.id);
    if (missing.length > 0) return null;

    return {
      id: user.id,
      email: user.email,
      name: user.name,
      image: user.image,
    };
  },
});

async function resolveConsentUser(
  user: {
    id?: string;
    email?: string | null;
    name?: string | null;
    image?: string | null;
  },
  account?: {
    type: string;
    provider: string;
    providerAccountId: string;
    refresh_token?: string | null;
    access_token?: string | null;
    expires_at?: number | null;
    token_type?: string | null;
    scope?: string | null;
    id_token?: string | null;
    session_state?: string | null;
  } | null,
) {
  let dbUser: { id: string; email: string } | null = null;

  if (user.id) {
    dbUser = await prisma.user.findUnique({
      where: { id: user.id },
      select: { id: true, email: true },
    });
  }

  if (!dbUser && user.email) {
    const email = user.email.trim().toLowerCase();
    dbUser = await prisma.user.upsert({
      where: { email },
      update: {
        name: user.name ?? undefined,
        image: user.image ?? undefined,
      },
      create: {
        email,
        name: user.name ?? null,
        image: user.image ?? null,
        emailVerified: new Date(),
      },
      select: { id: true, email: true },
    });
  }

  if (!dbUser) return null;

  if (account?.type === "oauth") {
    const existingAccount = await prisma.account.findUnique({
      where: {
        provider_providerAccountId: {
          provider: account.provider,
          providerAccountId: account.providerAccountId,
        },
      },
      select: { userId: true },
    });

    if (existingAccount && existingAccount.userId !== dbUser.id) {
      return null;
    }

    if (!existingAccount) {
      await prisma.account.create({
        data: {
          userId: dbUser.id,
          type: account.type,
          provider: account.provider,
          providerAccountId: account.providerAccountId,
          refresh_token: account.refresh_token,
          access_token: account.access_token,
          expires_at: account.expires_at,
          token_type: account.token_type,
          scope: account.scope,
          id_token: account.id_token,
          session_state: account.session_state,
        },
      });
    }
  }

  return dbUser;
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: true,
  secret: process.env.AUTH_SECRET,
  adapter: PrismaAdapter(prisma),
  session: {
    strategy: "jwt",
  },
  pages: {
    signIn: "/login",
  },
  callbacks: {
    async signIn({ user, account, email }) {
      if (email?.verificationRequest) {
        return true;
      }

      // The consent provider only completes a login after the consent API
      // has stored every missing consent and the signature is valid.
      if (account?.provider === "consent") {
        return true;
      }

      if (!user?.email) {
        return false;
      }

      try {
        const consentUser = await resolveConsentUser(user, account);
        if (!consentUser) return false;

        const missing = await getMissingConsents(consentUser.id);
        if (missing.length === 0) {
          return true;
        }

        const ticket = createConsentTicket(consentUser.id);
        return `/login?consent=${encodeURIComponent(ticket)}`;
      } catch (error) {
        console.error(
          "[auth] Failed to check consent state",
          error instanceof Error ? error.message : "unknown error",
        );
        return false;
      }
    },
    async jwt({ token, user }) {
      token.isAdmin = (user?.email ?? token.email) === ADMIN_EMAIL;
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.isAdmin =
          Boolean(token.isAdmin) || session.user.email === ADMIN_EMAIL;
      }
      return session;
    },
  },
  events: {
    async signIn({ user }) {
      if (!user.id || !user.email) return;

      try {
        await commitPendingConsents(user.id, user.email);
      } catch (error) {
        console.error(
          "[consent] Failed to commit pending consents",
          error instanceof Error ? error.message : "unknown error",
        );
      }
    },
  },
  providers: [
    ...(smtpProvider ? [smtpProvider] : []),
    ...(process.env.AUTH_YANDEX_ID && process.env.AUTH_YANDEX_SECRET
      ? [
          Yandex({
            clientId: process.env.AUTH_YANDEX_ID,
            clientSecret: process.env.AUTH_YANDEX_SECRET,
            authorization:
              "https://oauth.yandex.ru/authorize?scope=login:info+login:email",
            allowDangerousEmailAccountLinking: true,
          }),
        ]
      : []),
    vkIdProvider,
    consentProvider,
    credentialsProvider,
  ],
});
