"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Clock3, LogOut, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase";
import { signOutWorker } from "@/lib/actions/auth";

export default function PendingApprovalPage() {
  const router = useRouter();
  const [checking, setChecking] = useState(false);

  async function recheckStatus() {
    setChecking(true);
    const { data, error } = await supabase.rpc("get_access_state");
    setChecking(false);

    if (error || !data?.profile) {
      router.replace("/login");
      return;
    }

    if (data.profile.role === "admin") {
      await signOutWorker();
      router.replace("/login?error=admin-not-allowed");
      return;
    }

    if (data.profile.status === "active") {
      toast.success("Your worker account has been approved by Admin!");
      router.replace("/site-work");
      router.refresh();
      return;
    }

    toast.info(`Current status: ${data.profile.status}. Still waiting for Admin approval.`);
  }

  async function logout() {
    await signOutWorker();
    router.replace("/login");
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-[#F0FFF0] via-white to-[#FFE36B]/25 px-4 py-10">
      <div className="w-full max-w-md rounded-3xl border border-amber-200 bg-white p-8 text-center shadow-lg space-y-4">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 text-[#D98024]">
          <Clock3 className="h-8 w-8" />
        </div>
        <h1 className="text-xl font-bold text-gray-900">Waiting for Admin Approval</h1>
        <p className="text-sm text-gray-600">
          Your Worker account is currently <strong>Pending</strong>. Only a Kathir Solar Administrator can approve new worker accounts in the Admin CRM.
        </p>

        <div className="flex flex-col gap-2.5 pt-2">
          <button
            type="button"
            disabled={checking}
            onClick={recheckStatus}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#166534] text-sm font-semibold text-white hover:bg-green-800 disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${checking ? "animate-spin" : ""}`} />
            {checking ? "Checking..." : "Check Approval Status"}
          </button>
          <button
            type="button"
            onClick={logout}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border text-xs font-semibold text-gray-600 hover:bg-gray-50"
          >
            <LogOut className="h-4 w-4" />
            Sign Out
          </button>
        </div>
      </div>
    </main>
  );
}
