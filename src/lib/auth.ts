import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { authConfig } from "@/lib/auth.config";
import { resolvePrisma } from "@/lib/prisma";

const credentialsSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});

/**
 * Per-request config so Workers secrets (AUTH_SECRET) and D1 are read at
 * request time. A thrown authorize() error is remapped by Auth.js to
 * `error=Configuration`, so keep authorize resilient.
 */
export const { handlers, auth, signIn, signOut } = NextAuth(async () => {
  return {
    ...authConfig,
    secret: process.env.AUTH_SECRET,
    trustHost: true,
    providers: [
      Credentials({
        name: "credentials",
        credentials: {
          email: { label: "Email", type: "email" },
          password: { label: "Password", type: "password" },
        },
        async authorize(credentials) {
          try {
            const parsed = credentialsSchema.safeParse(credentials);
            if (!parsed.success) return null;

            const db = await resolvePrisma();
            // Select only auth fields — avoids DateTime deserialization
            // issues if legacy integer timestamps remain in D1.
            const user = await db.user.findUnique({
              where: { email: parsed.data.email.toLowerCase() },
              select: {
                id: true,
                email: true,
                name: true,
                role: true,
                password: true,
              },
            });
            if (!user) return null;

            const valid = await bcrypt.compare(
              parsed.data.password,
              user.password,
            );
            if (!valid) return null;

            return {
              id: user.id,
              email: user.email,
              name: user.name,
              role: user.role,
            };
          } catch (err) {
            console.error(
              "[auth.authorize]",
              err instanceof Error ? err.message : err,
            );
            return null;
          }
        },
      }),
    ],
  };
});
