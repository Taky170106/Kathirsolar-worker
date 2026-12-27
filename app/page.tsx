import { redirect } from "next/navigation";
import { getWorkerAccess } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const access = await getWorkerAccess();
  if (!access || !access.profile) {
    redirect("/login");
  }
  if (access.profile.role !== "worker") {
    redirect("/login?error=admin-not-allowed");
  }
  if (access.profile.status !== "active") {
    redirect("/pending");
  }
  redirect("/site-work");
}
