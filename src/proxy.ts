import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const open = ["/admin/login", "/admin/forgot"];

/** Keeps the sign-in cookie fresh and sends strangers to the login page. Pages check access again themselves. */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const db = createServerClient(process.env.SUPABASE_URL!, process.env.SUPABASE_PUBLISHABLE_KEY!, {
    cookieOptions: { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/" },
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(list) {
        for (const { name, value } of list) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of list) response.cookies.set(name, value, options);
      },
    },
  });
  const { data } = await db.auth.getClaims();
  if (!data?.claims && !open.includes(request.nextUrl.pathname)) {
    return NextResponse.redirect(new URL("/admin/login", request.url));
  }
  return response;
}

export const config = { matcher: ["/admin", "/admin/:path*"] };
