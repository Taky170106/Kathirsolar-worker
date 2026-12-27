import WorkerTasksPortal from "@/components/worker-tasks-portal";
import { requireActiveWorker } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function WorkerTasksPage() {
  const account = await requireActiveWorker();
  return <WorkerTasksPortal userId={account.user_id} />;
}
