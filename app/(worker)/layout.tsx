import WorkerShell from "@/components/worker-shell";
import { requireActiveWorker } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function WorkerAppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const account = await requireActiveWorker();
  return <WorkerShell account={account}>{children}</WorkerShell>;
}
