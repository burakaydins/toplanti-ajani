import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";

export default auth((req) => {
  if (req.auth) return NextResponse.next();
  if (req.nextUrl.pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Oturum gerekli" }, { status: 401 });
  }
  return NextResponse.redirect(new URL("/login", req.nextUrl));
});

// Yükleme yolu bilerek dışarıda: proxy'den geçen gövdeler 10 MB'ta kesilir.
// O route oturumu kendisi denetler.
export const config = {
  matcher: ["/((?!login|api/auth|api/meetings/upload|_next/|favicon.ico).*)"],
};
