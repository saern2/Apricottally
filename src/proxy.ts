import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { publicDb } from "@/lib/supabase";

const open = ["/admin/login", "/admin/forgot"];

/** Keeps the sign-in cookie fresh and sends strangers to the login page. Pages check access again themselves. */
export async function proxy(request: NextRequest) {
  // A wrong article address must answer 404. Once the page starts streaming, it's too late to say so.
  const article = request.nextUrl.pathname.match(/^\/resources\/([^/]+)$/);
  if (article) {
    const { data, error } = await publicDb().from("resources").select("id").eq("slug", article[1]).eq("status", "published").maybeSingle();
    return data || error ? NextResponse.next() : NextResponse.rewrite(new URL("/page-not-found", request.url));
  }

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

export const config = { matcher: ["/admin", "/admin/:path*", "/resources/:slug"] };
