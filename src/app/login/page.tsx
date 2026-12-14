import { AuthError } from "next-auth";
import { redirect } from "next/navigation";
import { signIn } from "@/lib/auth";

async function login(form: FormData) {
  "use server";
  try {
    await signIn("credentials", {
      email: form.get("email"),
      password: form.get("password"),
      redirectTo: "/meetings",
    });
  } catch (error) {
    if (error instanceof AuthError) redirect("/login?hata=1");
    throw error;
  }
}

export default async function Login({
  searchParams,
}: {
  searchParams: Promise<{ hata?: string }>;
}) {
  const { hata } = await searchParams;
  const field = "w-full rounded border border-neutral-400 p-2";
  return (
    <main className="mx-auto mt-24 max-w-sm space-y-4">
      <h1 className="text-xl font-semibold">Toplantı Ajanı</h1>
      {hata && (
        <p role="alert" className="text-red-700">
          E-posta veya şifre yanlış.
        </p>
      )}
      <form action={login} className="space-y-3">
        <label className="block">
          E-posta
          <input name="email" type="email" required autoComplete="username" className={field} />
        </label>
        <label className="block">
          Şifre
          <input
            name="password"
            type="password"
            required
            autoComplete="current-password"
            className={field}
          />
        </label>
        <button className="w-full rounded bg-neutral-900 p-2 text-white">Giriş yap</button>
      </form>
    </main>
  );
}
