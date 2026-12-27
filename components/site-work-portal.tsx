"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  Clock3,
  Copy,
  ExternalLink,
  KeyRound,
  Loader2,
  MapPin,
  MessageCircle,
  Navigation,
  PackageCheck,
  Plus,
  Search,
  ShieldCheck,
  Star,
  UserCheck,
  Wrench,
} from "lucide-react";
import { toast } from "sonner";

import { useWorkerLanguage } from "@/components/language-provider";
import { supabase } from "@/lib/supabase";
import type { AccountProfile } from "@/lib/types/auth";
import {
  autoTargetStageFor,
  buildWhatsAppCompletedRatingUrl,
  buildWhatsAppOtpUrl,
  buildWhatsAppOverdueCustomerUrl,
  buildWhatsAppScheduleUrl,
  buildWhatsAppTechnicianArrivedUrl,
  extractSiteCoords,
  hasHistoryFlag,
  haversineMeters,
  isSiteWorkCompleted,
  isSiteWorkOverdue,
  SITE_WORK_STAGES,
  stageIndex,
  stageLabel,
  trackingUrlFor,
  type DispatchStage,
  type DispatchStageEvent,
  type SiteWorkRow,
  type TeamAssigneeOption,
} from "@/lib/types/dispatch";

async function captureGpsCheckInNote(actorName: string): Promise<string> {
  if (typeof window === "undefined" || !navigator.geolocation) {
    return `Arrived on site (${actorName}) — Solar Site Work In Progress`;
  }
  return new Promise((resolve) => {
    const fallback = `Arrived on site (${actorName}) — Solar Site Work In Progress`;
    const timer = window.setTimeout(() => resolve(fallback), 4500);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        window.clearTimeout(timer);
        const lat = pos.coords.latitude.toFixed(5);
        const lng = pos.coords.longitude.toFixed(5);
        resolve(`GPS Check-In (${lat}, ${lng}) by ${actorName} — Solar Site Work In Progress`);
      },
      () => {
        window.clearTimeout(timer);
        resolve(fallback);
      },
      { enableHighAccuracy: true, timeout: 4000, maximumAge: 60_000 }
    );
  });
}

function generateRandomWorkRefNumber(): string {
  // Generated randomly only when Save is clicked (not pre-allocated or exposed beforehand)
  let digits = "";
  if (typeof window !== "undefined" && window.crypto?.getRandomValues) {
    const bytes = new Uint8Array(11);
    window.crypto.getRandomValues(bytes);
    digits = Array.from(bytes, (b) => String(b % 10)).join("");
  } else {
    for (let i = 0; i < 11; i += 1) {
      digits += String(Math.floor(Math.random() * 10));
    }
  }
  return `SITE${digits}`;
}

function defaultMaturityInput(): string {
  const target = new Date();
  target.setHours(19, 0, 0, 0);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${target.getFullYear()}-${pad(target.getMonth() + 1)}-${pad(target.getDate())}T${pad(target.getHours())}:${pad(target.getMinutes())}`;
}

export default function SiteWorkPortal({ account }: { account: AccountProfile }) {
  const { language, pick } = useWorkerLanguage();
  const searchParams = useSearchParams();
  const initialFilterParam = searchParams.get("filter");
  const resolvedFilter =
    initialFilterParam === "completed" ||
    initialFilterParam === "overdue" ||
    initialFilterParam === "pending"
      ? initialFilterParam
      : "all";

  const [rows, setRows] = useState<SiteWorkRow[]>([]);
  const [assignees, setAssignees] = useState<TeamAssigneeOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [search, setSearch] = useState("");
  const [completionOverride, setCompletionOverride] = useState<{
    base: "all" | "pending" | "overdue" | "completed";
    value: "all" | "pending" | "overdue" | "completed";
  } | null>(null);
  const completionFilter =
    completionOverride && completionOverride.base === resolvedFilter
      ? completionOverride.value
      : resolvedFilter;
  const setCompletionFilter = (
    value: "all" | "pending" | "overdue" | "completed"
  ) => {
    setCompletionOverride({ base: resolvedFilter, value });
  };
  const [autoNotifyWhatsApp, setAutoNotifyWhatsApp] = useState(true);
  const [otpInputs, setOtpInputs] = useState<Record<string, string>>({});
  const [nowMs, setNowMs] = useState<number>(0);

  const [form, setForm] = useState({
    customer_name: "",
    customer_phone: "",
    site_address: "",
    site_lat: "",
    site_lng: "",
    items_summary: "",
    expected_delivery_window: "by 7pm today",
    maturity_at: defaultMaturityInput(),
    stage: "eway_generated" as DispatchStage,
    notes: "",
  });

  useEffect(() => {
    const t = window.setTimeout(() => setNowMs(Date.now()), 0);
    const interval = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => {
      window.clearTimeout(t);
      window.clearInterval(interval);
    };
  }, []);

  const triggerNearbyArrivalAlert = useCallback(
    async (row: SiteWorkRow, distanceMeters?: number) => {
      if (isSiteWorkCompleted(row) || !row.assigned_to) return;
      if (hasHistoryFlag(row, "NEARBY_ARRIVAL_SENT")) return;

      const nowIso = new Date().toISOString();
      const targetStage: DispatchStage =
        row.stage === "packed" || row.stage === "eway_generated" ? "dispatched" : row.stage;
      const note =
        distanceMeters != null
          ? `NEARBY_ARRIVAL_SENT: Technician within ${Math.round(distanceMeters)}m of client site — customer arrival confirmation requested`
          : `NEARBY_ARRIVAL_SENT: Technician arrived near customer site — confirmation requested`;
      const nextHistory: DispatchStageEvent[] = [
        ...(Array.isArray(row.stage_history) ? row.stage_history : []),
        { stage: targetStage, at: nowIso, note },
      ];

      const { data } = await supabase
        .from("dispatch_trackings")
        .update({
          stage: targetStage,
          stage_history: nextHistory,
          dispatched_at: row.dispatched_at || nowIso,
          updated_at: nowIso,
        })
        .eq("id", row.id)
        .select("*")
        .single();

      if (data) {
        const updated = data as SiteWorkRow;
        setRows((prev) => prev.map((r) => (r.id === row.id ? updated : r)));
        toast.info(
          `Near ${updated.customer_name}'s site — Customer Arrival message ready!`
        );
        if (
          typeof window !== "undefined" &&
          "Notification" in window &&
          Notification.permission === "granted"
        ) {
          try {
            new Notification(`Near ${updated.customer_name}'s Solar Site`, {
              body: `${updated.dispatch_number} · Tap to confirm arrival & start Completion OTP.`,
              icon: "/icon-192.png",
              tag: `gps-arrival:${updated.id}`,
            });
          } catch {
            // ignore notification errors
          }
        }
        if (typeof window !== "undefined") {
          window.open(
            buildWhatsAppTechnicianArrivedUrl(updated, window.location.origin, account.full_name),
            "_blank",
            "noopener,noreferrer"
          );
        }
      }
    },
    [account.full_name]
  );

  // Live GPS location watcher: automatically alerts customer when worker enters 300m of client site coords
  useEffect(() => {
    if (typeof window === "undefined" || !navigator.geolocation) return;
    const watchable = rows.filter(
      (r) =>
        !isSiteWorkCompleted(r) &&
        Boolean(r.assigned_to) &&
        !hasHistoryFlag(r, "NEARBY_ARRIVAL_SENT") &&
        Boolean(extractSiteCoords(r))
    );
    if (watchable.length === 0) return;

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        for (const r of watchable) {
          const coords = extractSiteCoords(r);
          if (!coords) continue;
          const dist = haversineMeters(
            pos.coords.latitude,
            pos.coords.longitude,
            coords.lat,
            coords.lng
          );
          if (dist <= 300) {
            void triggerNearbyArrivalAlert(r, dist);
          }
        }
      },
      () => {},
      { enableHighAccuracy: true, maximumAge: 15_000, timeout: 10_000 }
    );

    return () => {
      navigator.geolocation.clearWatch(watchId);
    };
  }, [rows, triggerNearbyArrivalAlert]);

  const assigneeMap = useMemo(() => {
    const map = new Map<string, TeamAssigneeOption>();
    for (const member of assignees) {
      map.set(member.user_id, member);
    }
    return map;
  }, [assignees]);

  const loadData = useCallback(async () => {
    setLoading(true);
    const [{ data: workRows, error: workErr }, { data: teamData }] = await Promise.all([
      supabase
        .from("dispatch_trackings")
        .select("*")
        .eq("assigned_to", account.user_id)
        .order("created_at", { ascending: false })
        .limit(100),
      supabase.rpc("list_active_team_assignees"),
    ]);

    if (workErr) {
      toast.error(workErr.message || "Could not load site work list.");
    } else if (workRows) {
      const loaded = workRows as SiteWorkRow[];
      const nowMsCurrent = Date.now();
      const nowIso = new Date(nowMsCurrent).toISOString();
      const synced = await Promise.all(
        loaded.map(async (row) => {
          const auto = autoTargetStageFor(row, nowMsCurrent, true);
          if (!auto) return row;
          const nextHistory: DispatchStageEvent[] = [
            ...(Array.isArray(row.stage_history) ? row.stage_history : []),
            { stage: auto.target, at: nowIso, note: auto.note },
          ];
          const { data: updated } = await supabase
            .from("dispatch_trackings")
            .update({
              stage: auto.target,
              stage_history: nextHistory,
              dispatched_at: row.dispatched_at || nowIso,
              updated_at: nowIso,
            })
            .eq("id", row.id)
            .select("*")
            .single();
          return (updated as SiteWorkRow) || row;
        })
      );
      setRows(synced);
    }

    if (Array.isArray(teamData)) {
      setAssignees(teamData as TeamAssigneeOption[]);
    }
    setLoading(false);
  }, [account.user_id]);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) void loadData();
    });
    function onPullRefresh() {
      if (active) void loadData();
    }
    window.addEventListener("ks-pull-refresh", onPullRefresh);
    return () => {
      active = false;
      window.removeEventListener("ks-pull-refresh", onPullRefresh);
    };
  }, [loadData]);

  async function handleCreateSiteWork(event: React.FormEvent) {
    event.preventDefault();
    if (!form.customer_name.trim() || !form.customer_phone.trim() || !form.site_address.trim()) {
      toast.error("Customer name, WhatsApp/phone, and solar site address are required.");
      return;
    }

    setCreating(true);
    const nowIso = new Date().toISOString();
    const generatedRefId = generateRandomWorkRefNumber();
    const latNum = Number.parseFloat(form.site_lat);
    const lngNum = Number.parseFloat(form.site_lng);
    const initialHistory: DispatchStageEvent[] = [
      {
        stage: form.stage,
        at: nowIso,
        note: `Created under ${account.full_name} (${account.role})`,
      },
      ...(Number.isFinite(latNum) && Number.isFinite(lngNum)
        ? [
            {
              stage: form.stage,
              at: nowIso,
              note: `SITE_COORDS:${latNum},${lngNum}`,
            },
          ]
        : []),
    ];

    const { data, error } = await supabase
      .from("dispatch_trackings")
      .insert({
        dispatch_number: generatedRefId,
        customer_name: form.customer_name.trim(),
        customer_phone: form.customer_phone.trim(),
        customer_whatsapp: form.customer_phone.trim(),
        site_address: form.site_address.trim(),
        dispatch_from: "Kathir Solar Service Team",
        items_summary: form.items_summary.trim(),
        expected_delivery_window: form.expected_delivery_window.trim() || "by 7pm today",
        maturity_at: form.maturity_at
          ? new Date(form.maturity_at).toISOString()
          : new Date().toISOString(),
        assigned_to: account.user_id,
        stage: form.stage,
        stage_history: initialHistory,
        notes: form.notes.trim(),
        whatsapp_notified_at: autoNotifyWhatsApp ? nowIso : null,
      })
      .select("*")
      .single();

    setCreating(false);
    if (error || !data) {
      toast.error(error?.message || "Could not create site work record.");
      return;
    }

    const created = data as SiteWorkRow;
    setRows((prev) => [created, ...prev]);
    setShowCreateForm(false);
    setForm({
      customer_name: "",
      customer_phone: "",
      site_address: "",
      site_lat: "",
      site_lng: "",
      items_summary: "",
      expected_delivery_window: "by 7pm today",
      maturity_at: defaultMaturityInput(),
      stage: "eway_generated",
      notes: "",
    });
    toast.success(`Site work saved (${created.dispatch_number}).`);

    if (autoNotifyWhatsApp && typeof window !== "undefined") {
      window.open(
        buildWhatsAppScheduleUrl(created, window.location.origin, account.full_name),
        "_blank",
        "noopener,noreferrer"
      );
    }
  }

  async function advanceStage(
    row: SiteWorkRow,
    targetStage: DispatchStage,
    customNote?: string
  ) {
    if (targetStage === "installed") {
      toast.error("Verify the customer's 6-digit WhatsApp OTP to complete site work.");
      return;
    }
    if (targetStage === "delivered" && !row.assigned_to) {
      toast.error("Assign a technician first before requesting or sending customer OTP.");
      return;
    }

    setBusyId(row.id);
    const nowIso = new Date().toISOString();
    const nextHistory: DispatchStageEvent[] = [
      ...(Array.isArray(row.stage_history) ? row.stage_history : []),
      {
        stage: targetStage,
        at: nowIso,
        note: customNote || `Updated by ${account.full_name}`,
      },
    ];

    const { data, error } = await supabase
      .from("dispatch_trackings")
      .update({
        stage: targetStage,
        stage_history: nextHistory,
        dispatched_at:
          (targetStage === "dispatched" || targetStage === "in_transit") && !row.dispatched_at
            ? nowIso
            : row.dispatched_at,
        updated_at: nowIso,
      })
      .eq("id", row.id)
      .select("*")
      .single();

    setBusyId(null);
    if (error || !data) {
      toast.error(error?.message || "Failed to update site work status.");
      return;
    }

    setRows((prev) => prev.map((r) => (r.id === row.id ? (data as SiteWorkRow) : r)));
    toast.success(`Status: ${stageLabel(targetStage)}`);

    if (targetStage === "delivered" && row.assigned_to && typeof window !== "undefined") {
      window.open(buildWhatsAppOtpUrl(data as SiteWorkRow), "_blank", "noopener,noreferrer");
    }
  }

  async function handleGpsStartWork(row: SiteWorkRow) {
    setBusyId(row.id);
    const gpsNote = await captureGpsCheckInNote(account.full_name);
    await advanceStage(row, "in_transit", gpsNote);
  }

  async function handleVerifyOtp(row: SiteWorkRow) {
    if (!row.assigned_to) {
      toast.error("Assign a technician before verifying completion OTP.");
      return;
    }
    const code = (otpInputs[row.id] || "").trim();
    if (code.length !== 6) {
      toast.error("Enter the 6-digit OTP from the customer.");
      return;
    }

    setBusyId(row.id);
    const { data, error } = await supabase.rpc("verify_dispatch_delivery_otp", {
      p_dispatch_id: row.id,
      p_otp: code,
    });
    setBusyId(null);

    if (error || !data) {
      toast.error(error?.message || "Incorrect OTP.");
      return;
    }

    const updated = data as SiteWorkRow;
    setRows((prev) => prev.map((r) => (r.id === row.id ? updated : r)));
    setOtpInputs((prev) => ({ ...prev, [row.id]: "" }));
    toast.success("OTP verified! Customer site work is Completed.");

    if (typeof window !== "undefined") {
      window.open(
        buildWhatsAppCompletedRatingUrl(updated, window.location.origin),
        "_blank",
        "noopener,noreferrer"
      );
    }
  }

  async function openWhatsAppAction(row: SiteWorkRow, url: string, label: string) {
    if (typeof window === "undefined") return;
    window.open(url, "_blank", "noopener,noreferrer");
    const nowIso = new Date().toISOString();
    const { data } = await supabase
      .from("dispatch_trackings")
      .update({ whatsapp_notified_at: nowIso, updated_at: nowIso })
      .eq("id", row.id)
      .select("*")
      .single();

    if (data) {
      setRows((prev) => prev.map((r) => (r.id === row.id ? (data as SiteWorkRow) : r)));
    }
    toast.success(`${label} opened in WhatsApp.`);
  }

  async function copyLink(row: SiteWorkRow) {
    if (typeof window === "undefined") return;
    await navigator.clipboard.writeText(trackingUrlFor(row.tracking_token, window.location.origin));
    toast.success("Customer tracking & rating link copied.");
  }

  const stats = useMemo(() => {
    const completed = rows.filter((r) => isSiteWorkCompleted(r)).length;
    const overdueCount =
      nowMs > 0 ? rows.filter((r) => isSiteWorkOverdue(r, nowMs)).length : 0;
    return {
      total: rows.length,
      pending: rows.length - completed,
      completed,
      overdue: overdueCount,
    };
  }, [rows, nowMs]);

  const q = search.trim().toLowerCase();
  const filtered = rows.filter((r) => {
    const done = isSiteWorkCompleted(r);
    const overdue = nowMs > 0 && isSiteWorkOverdue(r, nowMs);
    if (completionFilter === "pending" && done) return false;
    if (completionFilter === "overdue" && !overdue) return false;
    if (completionFilter === "completed" && !done) return false;
    return (
      !q ||
      r.customer_name.toLowerCase().includes(q) ||
      r.dispatch_number.toLowerCase().includes(q) ||
      r.site_address.toLowerCase().includes(q) ||
      r.items_summary.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Customer Site Work & Completion OTP
          </h1>
        </div>
        <button
          type="button"
          onClick={() => setShowCreateForm((v) => !v)}
          className="ks-motion-tap inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#166534] px-4 text-sm font-semibold text-white shadow-xs hover:bg-green-800"
        >
          <Plus className="h-4 w-4" />
          {showCreateForm ? "Close" : "Add Site Work"}
        </button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border bg-white p-4 shadow-xs">
          <p className="text-xs text-gray-500">Total Site Jobs</p>
          <p className="mt-1.5 text-2xl font-bold text-gray-900">{stats.total}</p>
        </div>
        <div className="rounded-2xl border bg-white p-4 shadow-xs">
          <p className="text-xs text-gray-500">Not Completed</p>
          <p className="mt-1.5 text-2xl font-bold text-[#D98024]">{stats.pending}</p>
        </div>
        <div className="rounded-2xl border bg-white p-4 shadow-xs">
          <p className="text-xs text-gray-500">Completed & OTP Verified</p>
          <p className="mt-1.5 text-2xl font-bold text-[#166534]">{stats.completed}</p>
        </div>
        <div className="rounded-2xl border bg-white p-4 shadow-xs">
          <p className="text-xs text-gray-500">Overdue Past Maturity</p>
          <p className="mt-1.5 flex items-center gap-1.5 text-2xl font-bold text-red-600">
            <AlertTriangle className="h-5 w-5" />
            {stats.overdue}
          </p>
        </div>
      </div>

      {/* Create Form */}
      {showCreateForm ? (
        <form
          onSubmit={handleCreateSiteWork}
          className="space-y-4 rounded-3xl border border-green-200 bg-white p-5 shadow-sm"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
            <h2 className="text-base font-bold text-gray-900">New Customer Site Work</h2>
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-green-800">
              <input
                type="checkbox"
                checked={autoNotifyWhatsApp}
                onChange={(e) => setAutoNotifyWhatsApp(e.target.checked)}
                className="h-4 w-4 accent-[#166534]"
              />
              Auto-open WhatsApp Schedule Alert
            </label>
          </div>

          <div className="grid gap-3 md:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-gray-600">Work Ref ID</label>
              <div className="flex h-10 items-center rounded-xl border border-dashed border-green-300 bg-green-50/50 px-3 font-mono text-xs font-medium text-[#166534]">
                Auto-generated randomly on Save
              </div>
              <p className="mt-0.5 text-[10px] text-gray-400">
                Created automatically only when you click Save (not usable by others beforehand).
              </p>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-gray-600">Assigned Login</label>
              <div className="flex h-10 items-center gap-2 rounded-xl border border-gray-200 bg-gray-50 px-3 text-sm font-medium text-gray-800">
                <UserCheck className="h-4 w-4 text-[#166534]" />
                <span className="truncate">{account.full_name} (Own Login)</span>
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-gray-600">
                Expected Window
              </label>
              <input
                value={form.expected_delivery_window}
                onChange={(e) => setForm({ ...form, expected_delivery_window: e.target.value })}
                className="h-10 w-full rounded-xl border px-3 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-gray-600">
                Maturity Deadline
              </label>
              <input
                type="datetime-local"
                value={form.maturity_at}
                onChange={(e) => setForm({ ...form, maturity_at: e.target.value })}
                className="h-10 w-full rounded-xl border px-3 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-gray-600">Customer Name *</label>
              <input
                value={form.customer_name}
                onChange={(e) => setForm({ ...form, customer_name: e.target.value })}
                className="h-10 w-full rounded-xl border px-3 text-sm"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-gray-600">
                Customer WhatsApp *
              </label>
              <input
                value={form.customer_phone}
                onChange={(e) => setForm({ ...form, customer_phone: e.target.value })}
                className="h-10 w-full rounded-xl border px-3 text-sm"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-gray-600">Initial Stage</label>
              <select
                value={form.stage}
                onChange={(e) => setForm({ ...form, stage: e.target.value as DispatchStage })}
                className="h-10 w-full rounded-xl border bg-white px-3 text-sm"
              >
                {SITE_WORK_STAGES.filter((s) => s.key !== "installed").map((s) => (
                  <option key={s.key} value={s.key}>
                    {language === "ta" ? s.labelTa : s.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-3">
              <label className="mb-1 block text-xs font-semibold text-gray-600">
                Customer Solar Site Address *
              </label>
              <input
                value={form.site_address}
                onChange={(e) => setForm({ ...form, site_address: e.target.value })}
                className="h-10 w-full rounded-xl border px-3 text-sm"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-gray-600">
                Site Latitude (Auto-Arrival GPS)
              </label>
              <input
                value={form.site_lat}
                onChange={(e) => setForm({ ...form, site_lat: e.target.value })}
                placeholder="e.g. 12.9716"
                className="h-10 w-full rounded-xl border px-3 font-mono text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-gray-600">
                Site Longitude (Auto-Arrival GPS)
              </label>
              <input
                value={form.site_lng}
                onChange={(e) => setForm({ ...form, site_lng: e.target.value })}
                placeholder="e.g. 79.1586"
                className="h-10 w-full rounded-xl border px-3 font-mono text-sm"
              />
            </div>
            <div className="flex items-end">
              <button
                type="button"
                onClick={() => {
                  if (typeof window === "undefined" || !navigator.geolocation) {
                    toast.error("GPS unavailable in this browser.");
                    return;
                  }
                  navigator.geolocation.getCurrentPosition(
                    (pos) => {
                      setForm((prev) => ({
                        ...prev,
                        site_lat: pos.coords.latitude.toFixed(6),
                        site_lng: pos.coords.longitude.toFixed(6),
                      }));
                      toast.success("Site GPS coordinates captured.");
                    },
                    () => toast.error("Could not fetch GPS coordinates.")
                  );
                }}
                className="ks-motion-tap inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-green-300 bg-green-50 px-3 text-xs font-semibold text-[#166534] hover:bg-green-100"
              >
                <Navigation className="h-3.5 w-3.5" />
                Use Current Site GPS
              </button>
            </div>
            <div className="md:col-span-3">
              <label className="mb-1 block text-xs font-semibold text-gray-600">
                Site Work Scope / System Details
              </label>
              <input
                value={form.items_summary}
                onChange={(e) => setForm({ ...form, items_summary: e.target.value })}
                placeholder="e.g. 5kW On-Grid Rooftop Solar Wiring & Earthing"
                className="h-10 w-full rounded-xl border px-3 text-sm"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreateForm(false)}
              className="h-10 rounded-xl border px-4 text-xs font-semibold text-gray-600"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={creating}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#166534] px-5 text-xs font-semibold text-white hover:bg-green-800 disabled:opacity-60"
            >
              {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Save Site Work
            </button>
          </div>
        </form>
      ) : null}

      {/* Search & Filter */}
      <div className="space-y-1.5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3.5 top-3 h-4 w-4 text-gray-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search customer, ref ID or address..."
              className="h-10 w-full rounded-xl border bg-white pl-10 pr-4 text-sm outline-none focus:border-[#166534]"
            />
          </div>
          <div className="inline-flex rounded-xl border bg-white p-1">
            {[
              { id: "all", label: "All" },
              { id: "pending", label: "Not Completed" },
              { id: "overdue", label: "Overdue" },
              { id: "completed", label: "Completed" },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() =>
                  setCompletionFilter(tab.id as "all" | "pending" | "overdue" | "completed")
                }
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  completionFilter === tab.id ? "bg-[#166534] text-white" : "text-gray-600"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
        <p className="text-[11px] text-gray-500">
          {pick(
            "Work Ref IDs (SITE + 15 chars) are randomly created when clicking Save Site Work.",
            "தளப் பணியைச் சேமி அழுத்தும்போது பணி Ref எண் (SITE + 15 எழுத்துகள்) தானாக உருவாகும்."
          )}
        </p>
      </div>

      {/* Jobs */}
      {loading ? (
        <div className="flex h-44 items-center justify-center rounded-3xl border bg-white">
          <Loader2 className="h-6 w-6 animate-spin text-[#166534]" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-3xl border border-dashed bg-white p-10 text-center">
          <Wrench className="mx-auto h-10 w-10 text-gray-300" />
          <p className="mt-3 text-sm font-semibold text-gray-700">No site jobs found</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((row, index) => {
            const completed = isSiteWorkCompleted(row);
            const overdue = nowMs > 0 && isSiteWorkOverdue(row, nowMs);
            const currentIdx = stageIndex(row.stage);
            const assignedPerson = row.assigned_to ? assigneeMap.get(row.assigned_to) : undefined;

            return (
              <div
                key={row.id}
                className={`rounded-2xl border bg-white px-3.5 py-3 shadow-xs space-y-3 md:rounded-3xl md:p-5 md:space-y-4 ${
                  overdue ? "border-red-300 ring-1 ring-red-200" : "border-green-100"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2.5 border-b border-green-50 pb-3">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="ks-key-term font-mono text-[11px] font-bold text-[#166534]">
                        #{index} · {row.dispatch_number}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-3 py-0.5 text-xs font-semibold ${
                          completed
                            ? "bg-green-100 text-green-800"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {completed ? (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        ) : (
                          <Clock3 className="h-3.5 w-3.5" />
                        )}
                        {completed ? "Completed" : "Not Completed"}
                      </span>
                      {overdue ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-3 py-0.5 text-xs font-bold text-red-700">
                          <AlertTriangle className="h-3.5 w-3.5" />
                          Overdue Past Maturity
                        </span>
                      ) : null}
                      {hasHistoryFlag(row, "CUSTOMER_ARRIVAL_CONFIRMED") ? (
                        <span className="rounded-full bg-green-100 px-2.5 py-0.5 text-[11px] font-bold text-[#166534]">
                          Customer Confirmed Arrived
                        </span>
                      ) : hasHistoryFlag(row, "CUSTOMER_ARRIVAL_NOT_ARRIVED") ? (
                        <span className="rounded-full bg-red-100 px-2.5 py-0.5 text-[11px] font-bold text-red-700">
                          Customer: Not Arrived Yet
                        </span>
                      ) : null}
                      <span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-medium text-gray-700">
                        {stageLabel(row.stage, language)}
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-gray-900">
                      <span className="ks-key-term">{row.customer_name}</span>{" "}
                      <span className="text-xs font-normal text-gray-500">· {row.customer_phone}</span>
                    </h3>
                    <p className="flex items-start gap-1.5 text-xs text-gray-600">
                      <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#D98024]" />
                      {row.site_address}
                    </p>
                  </div>

                  <div className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-gray-50 px-2.5 py-1 text-xs font-medium text-gray-800">
                    <UserCheck className="h-3.5 w-3.5 text-[#166534]" />
                    <span>{assignedPerson?.full_name || account.full_name}</span>
                  </div>
                </div>

                {row.items_summary ? (
                  <p className="flex items-center gap-1.5 text-xs font-medium text-gray-700">
                    <PackageCheck className="h-4 w-4 text-[#166534]" />
                    {row.items_summary}
                  </p>
                ) : null}

                {/* Stages */}
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-6">
                  {SITE_WORK_STAGES.map((st, idx) => {
                    const done = idx <= currentIdx;
                    return (
                      <div
                        key={st.key}
                        className={`rounded-xl border px-2.5 py-1.5 text-[11px] font-medium ${
                          done
                            ? "border-green-200 bg-green-50 text-[#166534]"
                            : "border-gray-100 bg-gray-50 text-gray-400"
                        }`}
                      >
                        {language === "ta" ? st.labelTa : st.label}
                      </div>
                    );
                  })}
                </div>

                {/* Post-Installation Customer WhatsApp OTP & Feedback Flow (Only when Technician Assigned) */}
                {!row.assigned_to ? (
                  <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-3.5 text-xs font-medium text-amber-900">
                    {pick(
                      "Assign a technician first — Customer OTP and feedback only activate after a technician is assigned.",
                      "முதலில் தொழில்நுட்ப வல்லுநரை ஒதுக்கவும் — ஒதுக்கிய பின்னரே வாடிக்கையாளர் OTP & கருத்து செயல்படும்."
                    )}
                  </div>
                ) : !completed ? (
                  <div className="flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50/70 p-3.5 md:flex-row md:items-center md:justify-between">
                    <div className="text-xs">
                      <p className="flex items-center gap-1.5 font-bold text-amber-900">
                        <KeyRound className="h-4 w-4" />
                        Post-Installation Customer WhatsApp OTP Verification
                      </p>
                      <p className="mt-0.5 text-amber-800">
                        {pick(
                          `Step 1: Send the 6-digit OTP to Customer WhatsApp (${row.customer_whatsapp || row.customer_phone}). Step 2: Enter the customer's WhatsApp OTP below to verify completion & send Feedback link.`,
                          `படி 1: வாடிக்கையாளர் WhatsApp (${row.customer_whatsapp || row.customer_phone})-க்கு 6-இலக்க OTP அனுப்பவும். படி 2: கீழே வாடிக்கையாளர் OTP-ஐ உள்ளிட்டு சரிபார்த்து கருத்து இணைப்பை அனுப்பவும்.`
                        )}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          openWhatsAppAction(
                            row,
                            buildWhatsAppOtpUrl(row),
                            "Customer WhatsApp OTP"
                          )
                        }
                        className="ks-motion-tap inline-flex h-10 items-center gap-1.5 rounded-xl border border-amber-300 bg-white px-3 text-xs font-semibold text-amber-900 hover:bg-amber-100"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        1. Send OTP to WhatsApp
                      </button>
                      <input
                        value={otpInputs[row.id] || ""}
                        onChange={(e) =>
                          setOtpInputs((prev) => ({
                            ...prev,
                            [row.id]: e.target.value.replace(/\D/g, "").slice(0, 6),
                          }))
                        }
                        placeholder="Enter WhatsApp OTP"
                        maxLength={6}
                        className="h-10 w-36 rounded-xl border border-amber-300 bg-white px-2 text-center font-mono text-sm font-bold tracking-widest"
                      />
                      <button
                        type="button"
                        disabled={busyId === row.id}
                        onClick={() => handleVerifyOtp(row)}
                        className="ks-motion-tap inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#166534] px-3.5 text-xs font-semibold text-white hover:bg-green-800 disabled:opacity-60"
                      >
                        <ShieldCheck className="h-3.5 w-3.5" />
                        2. Verify OTP & Complete
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col gap-3 rounded-2xl border border-green-200 bg-green-50/75 p-3.5 md:flex-row md:items-center md:justify-between">
                    <div className="text-xs">
                      <p className="flex items-center gap-1.5 font-bold text-[#166534]">
                        <ShieldCheck className="h-4 w-4" />
                        {pick(
                          "OTP Verified & Work Completed — Step 3: Admin Feedback Request",
                          "OTP சரிபார்க்கப்பட்டு பணி முடிந்தது — படி 3: நிர்வாகி கருத்து கோரிக்கை"
                        )}
                      </p>
                      <p className="mt-0.5 text-green-800">
                        {row.rated_at
                          ? pick(
                              "Customer feedback received — routed privately to Kathir Solar Admin only.",
                              "வாடிக்கையாளர் கருத்து பெறப்பட்டது — கதிர் சோலார் நிர்வாகிக்கு மட்டுமே அனுப்பப்பட்டது."
                            )
                          : pick(
                              `Send the confidential feedback link to Customer WhatsApp (${row.customer_whatsapp || row.customer_phone}). Responses go to Admin only.`,
                              `ரகசிய கருத்து இணைப்பை வாடிக்கையாளர் WhatsApp (${row.customer_whatsapp || row.customer_phone})-க்கு அனுப்பவும். பதில்கள் நிர்வாகிக்கு மட்டுமே செல்லும்.`
                            )}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        openWhatsAppAction(
                          row,
                          buildWhatsAppCompletedRatingUrl(row, window.location.origin),
                          "Customer Feedback Link"
                        )
                      }
                      className="ks-motion-tap inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#166534] px-4 text-xs font-semibold text-white shadow-xs hover:bg-green-800"
                    >
                      <Star className="h-3.5 w-3.5 text-[#FFE36B]" />
                      Send Customer Feedback on WhatsApp
                    </button>
                  </div>
                )}

                {/* Auto GPS & WhatsApp actions */}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {!completed && (row.stage === "packed" || row.stage === "eway_generated" || row.stage === "dispatched") ? (
                    <button
                      type="button"
                      disabled={busyId === row.id}
                      onClick={() => handleGpsStartWork(row)}
                      className="ks-motion-tap inline-flex h-9 items-center gap-1.5 rounded-xl bg-gray-900 px-3.5 text-xs font-semibold text-white hover:bg-gray-800 disabled:opacity-60"
                    >
                      <Navigation className="h-3.5 w-3.5 text-[#FFE36B]" />
                      GPS Check-In &amp; Start Work
                    </button>
                  ) : !completed && row.stage === "in_transit" && row.assigned_to ? (
                    <button
                      type="button"
                      disabled={busyId === row.id}
                      onClick={() => advanceStage(row, "delivered")}
                      className="ks-motion-tap inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#D98024] px-3.5 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-60"
                    >
                      <KeyRound className="h-3.5 w-3.5" />
                      Finish Work &amp; Request Customer OTP
                    </button>
                  ) : null}

                  {!completed && row.assigned_to ? (
                    <button
                      type="button"
                      disabled={busyId === row.id}
                      onClick={() => void triggerNearbyArrivalAlert(row)}
                      className="ks-motion-tap inline-flex h-9 items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 text-xs font-semibold text-amber-900 hover:bg-amber-100"
                    >
                      <MapPin className="h-3.5 w-3.5 text-[#D98024]" />
                      Send Arrival Check (Arrived / Not)
                    </button>
                  ) : null}

                  <button
                    type="button"
                    onClick={() =>
                      openWhatsAppAction(
                        row,
                        buildWhatsAppScheduleUrl(
                          row,
                          window.location.origin,
                          assignedPerson?.full_name
                        ),
                        "Schedule Alert"
                      )
                    }
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-green-300 bg-green-50 px-3 text-xs font-semibold text-[#166534] hover:bg-green-100"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    WhatsApp Schedule
                  </button>

                  {overdue ? (
                    <button
                      type="button"
                      onClick={() =>
                        openWhatsAppAction(
                          row,
                          buildWhatsAppOverdueCustomerUrl(
                            row,
                            window.location.origin,
                            assignedPerson?.full_name
                          ),
                          "Overdue Update"
                        )
                      }
                      className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-red-300 bg-red-50 px-3 text-xs font-semibold text-red-700 hover:bg-red-100"
                    >
                      <AlertTriangle className="h-3.5 w-3.5" />
                      WhatsApp Overdue Alert
                    </button>
                  ) : null}

                  {row.assigned_to && !completed ? (
                    <button
                      type="button"
                      onClick={() =>
                        openWhatsAppAction(row, buildWhatsAppOtpUrl(row), "6-Digit OTP")
                      }
                      className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 text-xs font-semibold text-amber-900 hover:bg-amber-100"
                    >
                      <KeyRound className="h-3.5 w-3.5" />
                      WhatsApp 6-Digit OTP
                    </button>
                  ) : row.assigned_to && completed ? (
                    <button
                      type="button"
                      onClick={() =>
                        openWhatsAppAction(
                          row,
                          buildWhatsAppCompletedRatingUrl(row, window.location.origin),
                          "Rating Link"
                        )
                      }
                      className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-green-300 bg-green-50 px-3 text-xs font-semibold text-[#166534] hover:bg-green-100"
                    >
                      <Star className="h-3.5 w-3.5" />
                      Send Feedback Link
                    </button>
                  ) : null}

                  <button
                    type="button"
                    onClick={() => copyLink(row)}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-medium text-gray-700 hover:bg-gray-50"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Copy Link
                  </button>
                  <a
                    href={`/track/${row.tracking_token}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-medium text-gray-700 hover:bg-gray-50"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Customer Page
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
