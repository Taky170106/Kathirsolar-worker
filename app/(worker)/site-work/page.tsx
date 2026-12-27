import { Suspense } from "react";
import SiteWorkPortal from "@/components/site-work-portal";
import { requireActiveWorker } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function WorkerSiteWorkPage() {
  const account = await requireActiveWorker();
  return (
    <Suspense>
      <SiteWorkPortal account={account} />
    </Suspense>
  );
}
