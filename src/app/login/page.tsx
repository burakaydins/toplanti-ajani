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
  return (
    <main className="panel mx-auto mt-20 max-w-sm space-y-4 !p-7">
      <h1 className="flex items-center gap-3 text-2xl font-bold">
        <span aria-hidden className="bg-rec ring-rec/25 size-3.5 rounded-full ring-4" />
        Toplantı Ajanı
      </h1>
      {hata && (
        <p role="alert" className="text-destructive">
          E-posta veya şifre yanlış.
        </p>
      )}
      <form action={login} className="space-y-3">
        <label className="block">
          E-posta
          <input name="email" type="email" required autoComplete="username" className="field" />
        </label>
        <label className="block">
          Şifre
          <input
            name="password"
            type="password"
            required
            autoComplete="current-password"
            className="field"
          />
        </label>
        <button className="bg-primary text-primary-foreground w-full rounded-lg p-2.5 font-medium">
          Giriş yap
        </button>
      </form>
    </main>
  );
}
