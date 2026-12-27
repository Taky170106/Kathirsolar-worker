"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Clock3,
  Loader2,
  MapPin,
  PackageCheck,
  Search,
  UserCheck,
} from "lucide-react";
import { useWorkerLanguage } from "@/components/language-provider";
import { supabase } from "@/lib/supabase";
import {
  isSiteWorkCompleted,
  isSiteWorkOverdue,
  stageLabel,
  type SiteWorkRow,
} from "@/lib/types/dispatch";

export default function WorkerTasksPortal({ userId }: { userId: string }) {
  const { language, pick } = useWorkerLanguage();
  const [loading, setLoading] = useState(true);
  const [tasks, setTasks] = useState<SiteWorkRow[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "pending" | "completed">("all");
  const [nowMs, setNowMs] = useState(0);

  useEffect(() => {
    const t = window.setTimeout(() => setNowMs(Date.now()), 0);
    return () => window.clearTimeout(t);
  }, []);

  useEffect(() => {
    let active = true;
    async function load() {
      const { data } = await supabase
        .from("dispatch_trackings")
        .select(
          "id, dispatch_number, customer_name, customer_phone, customer_whatsapp, site_address, items_summary, stage, delivery_otp_verified_at, expected_delivery_window, maturity_at, tracking_token, created_at"
        )
        .eq("assigned_to", userId)
        .order("created_at", { ascending: false })
        .limit(100);

      if (!active) return;
      setTasks((data || []) as SiteWorkRow[]);
      setLoading(false);
    }
    void load();
    function onPullRefresh() {
      if (active) void load();
    }
    window.addEventListener("ks-pull-refresh", onPullRefresh);
    return () => {
      active = false;
      window.removeEventListener("ks-pull-refresh", onPullRefresh);
    };
  }, [userId]);

  const q = search.trim().toLowerCase();
  const filtered = tasks.filter((row) => {
    const done = isSiteWorkCompleted(row);
    if (statusFilter === "pending" && done) return false;
    if (statusFilter === "completed" && !done) return false;
    return (
      !q ||
      row.customer_name.toLowerCase().includes(q) ||
      row.dispatch_number.toLowerCase().includes(q) ||
      row.site_address.toLowerCase().includes(q) ||
      row.items_summary.toLowerCase().includes(q)
    );
  });

  if (loading) {
    return (
      <div className="flex h-48 items-center justify-center rounded-3xl border bg-white">
        <Loader2 className="h-6 w-6 animate-spin text-[#166534]" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">My Assigned Tasks</h1>
          <p className="mt-1 text-xs text-gray-500">
            Tasks assigned directly to your login.
          </p>
        </div>
        <div className="inline-flex items-center gap-2 rounded-2xl border border-green-200 bg-green-50 px-4 py-2 text-xs font-semibold text-[#166534]">
          <UserCheck className="h-4 w-4" />
          <span>
            {tasks.length} {pick("Assigned Tasks", "ஒதுக்கப்பட்ட பணிகள்")}
          </span>
        </div>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3.5 top-3 h-4 w-4 text-gray-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search assigned task, customer, or Ref ID..."
            className="h-10 w-full rounded-xl border bg-white pl-10 pr-4 text-sm outline-none focus:border-[#166534]"
          />
        </div>
        <div className="inline-flex rounded-xl border bg-white p-1">
          {(
            [
              { id: "all", label: "All" },
              { id: "pending", label: "Pending" },
              { id: "completed", label: "Completed" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`ks-motion-tap rounded-lg px-3 py-1.5 text-xs font-semibold ${
                statusFilter === tab.id ? "bg-[#166534] text-white" : "text-gray-600"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-3xl border border-dashed bg-white p-10 text-center">
          <ClipboardCheck className="mx-auto h-10 w-10 text-gray-300" />
          <p className="mt-3 text-sm font-semibold text-gray-700">No assigned tasks found</p>
          <p className="mt-1 text-xs text-gray-400">
            Tasks assigned to your login will appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-2 md:space-y-3">
          {filtered.map((task, index) => {
            const completed = isSiteWorkCompleted(task);
            const overdue = nowMs > 0 && isSiteWorkOverdue(task, nowMs);

            return (
              <div
                key={task.id}
                className={`space-y-2 rounded-2xl border bg-white px-3.5 py-2.5 shadow-xs md:rounded-3xl md:p-5 md:space-y-3 ${
                  overdue ? "border-red-300 ring-1 ring-red-200" : "border-green-100 md:border-gray-200"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="min-w-0 truncate font-mono text-[11px] font-bold text-[#166534]">
                    #{index} · {task.dispatch_number}
                  </p>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {overdue ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-bold uppercase text-red-700">
                        <AlertTriangle className="h-3 w-3" />
                        Overdue
                      </span>
                    ) : null}
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                        completed
                          ? "bg-green-100 text-green-800"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {completed ? <CheckCircle2 className="h-3 w-3" /> : <Clock3 className="h-3 w-3" />}
                      {completed ? "Completed" : "Pending"}
                    </span>
                  </div>
                </div>

                <div className="flex items-baseline justify-between gap-2">
                  <h2 className="min-w-0 truncate text-sm font-bold text-gray-900 md:text-base">
                    {task.customer_name}
                  </h2>
                  <span className="shrink-0 text-xs font-medium text-gray-600">{task.customer_phone}</span>
                </div>

                <div className="space-y-1 text-[11px] text-gray-600 md:text-xs">
                  <p className="flex items-center gap-1 truncate">
                    <MapPin className="h-3 w-3 shrink-0 text-[#D98024]" />
                    <span className="truncate">{task.site_address}</span>
                    <span>· {stageLabel(task.stage, language)}</span>
                  </p>
                  {task.items_summary ? (
                    <p className="flex items-center gap-1 truncate font-medium text-gray-700">
                      <PackageCheck className="h-3 w-3 shrink-0 text-[#166534]" />
                      <span className="truncate">{task.items_summary}</span>
                    </p>
                  ) : null}
                </div>

                <div className="flex items-center justify-between gap-2 pt-0.5">
                  {task.notes ? (
                    <p className="min-w-0 truncate text-[11px] text-gray-500">Notes: {task.notes}</p>
                  ) : <span />}
                  <Link
                    href="/site-work"
                    className="ks-motion-tap inline-flex h-8 shrink-0 items-center gap-1.5 rounded-xl bg-[#166534] px-3.5 text-xs font-semibold text-white hover:bg-green-800"
                  >
                    Open Task
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
