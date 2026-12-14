import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { z } from "zod";
import { verifyCredentials } from "./bootstrap";

const input = z.object({ email: z.string().min(1), password: z.string().min(1) });

export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: true,
  session: { strategy: "jwt" },
  pages: { signIn: "/login" },
  providers: [
    Credentials({
      credentials: { email: {}, password: {} },
      async authorize(raw) {
        const parsed = input.safeParse(raw);
        return parsed.success ? verifyCredentials(parsed.data.email, parsed.data.password) : null;
      },
    }),
  ],
  callbacks: {
    session({ session, token }) {
      if (token.sub) session.user.id = token.sub;
      return session;
    },
  },
});

export class Unauthorized extends Error {}

export async function requireUserId(): Promise<string> {
  const session = await auth();
  if (!session?.user?.id) throw new Unauthorized("Oturum gerekli");
  return session.user.id;
}
