import WorkerProfilePortal from "@/components/worker-profile-portal";
import { requireActiveWorker } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase-server";
import type { WorkerFeedbackItem } from "@/lib/types/auth";

export const dynamic = "force-dynamic";

export default async function WorkerProfilePage() {
  const account = await requireActiveWorker();
  const supabase = await createServerSupabaseClient();
  const { data } = await supabase
    .from("worker_feedback")
    .select("id, user_id, category, rating, subject, message, status, created_at")
    .eq("user_id", account.user_id)
    .order("created_at", { ascending: false })
    .limit(20);

  return (
    <WorkerProfilePortal
      account={account}
      initialFeedback={(data || []) as WorkerFeedbackItem[]}
    />
  );
}
