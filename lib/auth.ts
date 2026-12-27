import { cache } from "react";
import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase-server";
import type { AccessState, AccountProfile } from "@/lib/types/auth";

export const getWorkerAccess = cache(async (): Promise<AccessState | null> => {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const { data, error } = await supabase.rpc("get_access_state");
  if (error || !data) return null;
  return data as AccessState;
});

export async function requireActiveWorker(): Promise<AccountProfile> {
  const access = await getWorkerAccess();
  if (!access || !access.profile) {
    redirect("/login");
  }

  const profile = access.profile;

  // Admin accounts must use the main Admin CRM portal; keep Worker App strictly worker-only.
  if (profile.role !== "worker") {
    redirect("/login?error=admin-not-allowed");
  }

  if (profile.status !== "active") {
    redirect("/pending");
  }

  return profile;
}
