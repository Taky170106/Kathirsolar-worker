import { createServerClient } from "@supabase/ssr";
import { cookies, headers } from "next/headers";

export async function createServerSupabaseClient() {
  const cookieStore = await cookies();
  const headerStore = await headers();
  const proto = headerStore.get("x-forwarded-proto")?.split(",")[0]?.trim();
  const isHttps = proto === "https" || process.env.VERCEL === "1";

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "",
    {
      cookieOptions: {
        name: "sb-ks-worker-auth",
        path: "/",
        sameSite: "lax",
        secure: isHttps,
      },
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            for (const { name, value, options } of cookiesToSet) {
              cookieStore.set(name, value, {
                ...options,
                secure: isHttps,
              });
            }
          } catch {
            // Ignored inside read-only Server Component renders.
          }
        },
      },
    }
  );
}
