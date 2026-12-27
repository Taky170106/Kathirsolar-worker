"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Bell, BellRing, CheckCheck, ClipboardList, MapPin } from "lucide-react";
import { toast } from "sonner";

import { useWorkerLanguage } from "@/components/language-provider";
import { supabase } from "@/lib/supabase";

export interface WorkerNotifItem {
  id: string;
  title: string;
  body: string;
  href: string;
  tone: "warning" | "info" | "success";
  timestamp: string;
}

const SEEN_KEY_PREFIX = "ks-worker-seen-notif:";

function getSeen(userId: string): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = window.localStorage.getItem(`${SEEN_KEY_PREFIX}${userId}`);
    return raw ? new Set(JSON.parse(raw)) : new Set();
  } catch {
    return new Set();
  }
}

function saveSeen(userId: string, ids: string[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(`${SEEN_KEY_PREFIX}${userId}`, JSON.stringify(ids.slice(-150)));
  } catch {
    // ignore storage errors
  }
}

function playWorkerChime() {
  if (typeof window === "undefined") return;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return;
  try {
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(1046.5, now);
    osc.frequency.setValueAtTime(1318.5, now + 0.14);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.18, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.35);
    window.setTimeout(() => void ctx.close().catch(() => {}), 500);
  } catch {
    // ignore audio block
  }
}

export function fireWorkerDeviceNotification(title: string, body: string, tag: string) {
  if (typeof window === "undefined") return;
  if ("Notification" in window && Notification.permission === "granted") {
    try {
      new Notification(title, {
        body,
        icon: "/icon-192.png",
        tag,
      });
    } catch {
      // ignore restricted notification constructor errors
    }
  }
}

export default function WorkerNotificationBell({
  userId,
  variant = "mobile-hero",
}: {
  userId: string;
  variant?: "mobile-hero" | "desktop";
}) {
  const { pick } = useWorkerLanguage();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    function onDocPointer(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onDocPointer);
    return () => document.removeEventListener("mousedown", onDocPointer);
  }, [open]);
  const [items, setItems] = useState<WorkerNotifItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [permState, setPermState] = useState<"granted" | "default" | "denied">(() => {
    if (typeof window !== "undefined" && "Notification" in window) {
      return Notification.permission;
    }
    return "default";
  });

  const loadWorkerNotifications = useCallback(async () => {
    const { data, error } = await supabase
      .from("dispatch_trackings")
      .select(
        "id, dispatch_number, customer_name, site_address, stage, maturity_at, delivery_otp_verified_at, stage_history, created_at"
      )
      .eq("assigned_to", userId)
      .is("delivery_otp_verified_at", null)
      .order("created_at", { ascending: false })
      .limit(15);

    if (error || !data) return;

    const now = Date.now();
    const list: WorkerNotifItem[] = [];

    for (const row of data as Array<{
      id: string;
      dispatch_number: string;
      customer_name: string;
      site_address: string;
      stage: string;
      maturity_at: string;
      stage_history?: Array<{ at?: string; note?: string }>;
      created_at: string;
    }>) {
      if (row.stage === "installed") continue;

      const matMs = new Date(row.maturity_at).getTime();
      if (Number.isFinite(matMs)) {
        if (matMs <= now) {
          list.push({
            id: `overdue:${row.id}`,
            title: `Overdue Site Work: ${row.customer_name}`,
            body: `${row.dispatch_number} passed deadline · Verify Completion OTP`,
            href: "/site-work",
            tone: "warning",
            timestamp: row.maturity_at,
          });
        } else if (matMs - now <= 45 * 60 * 1000) {
          list.push({
            id: `due-soon:${row.id}`,
            title: `Due Soon: ${row.customer_name}`,
            body: `${row.dispatch_number} · Complete before ${new Date(row.maturity_at).toLocaleTimeString()}`,
            href: "/site-work",
            tone: "warning",
            timestamp: row.maturity_at,
          });
        }
      }

      const hist = Array.isArray(row.stage_history) ? row.stage_history : [];
      const arrivalEv = [...hist]
        .reverse()
        .find((h) => h.note?.includes("CUSTOMER_ARRIVAL_"));
      if (arrivalEv) {
        const notArrived = arrivalEv.note?.includes("NOT_ARRIVED");
        list.push({
          id: `cust-arrival:${row.id}:${arrivalEv.at || ""}`,
          title: notArrived
            ? `Customer Waiting: ${row.customer_name}`
            : `Arrival Confirmed: ${row.customer_name}`,
          body: notArrived
            ? `${row.dispatch_number} marked Not Arrived Yet`
            : `${row.dispatch_number} confirmed Arrived · OTP Active`,
          href: "/site-work",
          tone: notArrived ? "warning" : "success",
          timestamp: arrivalEv.at || row.created_at,
        });
      }

      list.push({
        id: `assigned:${row.id}`,
        title: `Assigned Job: ${row.customer_name}`,
        body: `${row.dispatch_number} · ${row.site_address}`,
        href: "/tasks",
        tone: "info",
        timestamp: row.created_at,
      });
    }

    list.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
    const top = list.slice(0, 12);
    setItems(top);

    const seen = getSeen(userId);
    const unseen = top.filter((x) => !seen.has(x.id));
    setUnreadCount(unseen.length);

    if (unseen.length > 0 && seen.size > 0) {
      const latest = unseen[0];
      playWorkerChime();
      toast.info(`${latest.title} — ${latest.body}`);
      fireWorkerDeviceNotification(latest.title, latest.body, latest.id);
    }
  }, [userId]);

  useEffect(() => {
    const t = window.setTimeout(() => void loadWorkerNotifications(), 150);
    const interval = window.setInterval(() => void loadWorkerNotifications(), 25_000);
    const refresh = () => void loadWorkerNotifications();
    window.addEventListener("focus", refresh);
    window.addEventListener("ks-pull-refresh", refresh);
    return () => {
      window.clearTimeout(t);
      window.clearInterval(interval);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("ks-pull-refresh", refresh);
    };
  }, [loadWorkerNotifications]);

  function markAllRead() {
    saveSeen(
      userId,
      items.map((x) => x.id)
    );
    setUnreadCount(0);
  }

  async function requestDevicePermission() {
    if (typeof window === "undefined" || !("Notification" in window)) {
      toast.info("In-app alerts are active for your field tasks.");
      return;
    }
    const perm = await Notification.requestPermission();
    setPermState(perm);
    if (perm === "granted") {
      playWorkerChime();
      fireWorkerDeviceNotification(
        "Kathir Solar Worker Alerts Active",
        "You will be notified for assigned site jobs, GPS arrival & deadlines.",
        "ks-worker-enabled"
      );
      toast.success("Worker device notifications enabled!");
    } else {
      toast.info("Notifications blocked in browser settings.");
    }
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Open worker notifications"
        aria-expanded={open}
        className={
          variant === "mobile-hero"
            ? "ks-motion-tap relative z-50 flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"
            : "ks-motion-tap relative z-50 inline-flex h-9 w-9 items-center justify-center rounded-2xl border border-green-200 bg-white text-[#166534] hover:bg-green-50"
        }
      >
        <Bell className="h-[18px] w-[18px]" />
        {unreadCount > 0 ? (
          <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#FFE36B] px-1 text-[10px] font-extrabold text-[#166534] shadow-xs">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        ) : null}
      </button>

      {open ? (
          <div
            id="worker-notifications-menu"
            className="fixed inset-x-3 top-20 z-50 max-h-[65vh] overflow-y-auto rounded-[26px] border border-green-200 bg-white/98 p-4 text-gray-900 shadow-2xl md:absolute md:inset-auto md:right-0 md:top-[calc(100%+10px)] md:w-96"
          >
            <div className="mb-3 flex items-center justify-between border-b border-green-100 pb-2.5">
              <div className="flex items-center gap-2">
                <BellRing className="h-4 w-4 text-[#166534]" />
                <span className="text-xs font-bold uppercase tracking-wider text-[#166534]">
                  {pick("Field Alerts", "கள அறிவிப்புகள்")} ({items.length})
                </span>
              </div>
              <div className="flex items-center gap-2">
                {unreadCount > 0 ? (
                  <button
                    type="button"
                    onClick={markAllRead}
                    className="inline-flex items-center gap-1 rounded-lg bg-green-50 px-2 py-1 text-[11px] font-semibold text-[#166534]"
                  >
                    <CheckCheck className="h-3 w-3" />
                    Read
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="rounded-lg border px-2 py-1 text-[11px] font-semibold text-gray-500"
                >
                  Close
                </button>
              </div>
            </div>

            {permState !== "granted" ? (
              <button
                type="button"
                onClick={requestDevicePermission}
                className="mb-3 flex w-full items-center justify-between rounded-2xl border border-amber-300 bg-[#FFE36B]/45 px-3 py-2 text-left text-xs font-semibold text-[#166534]"
              >
                <span>Enable Phone / App Notifications</span>
                <span className="rounded-lg bg-[#166534] px-2 py-0.5 text-[10px] text-white">
                  Allow
                </span>
              </button>
            ) : null}

            {items.length === 0 ? (
              <p className="py-6 text-center text-xs text-gray-500">
                No active field notifications.
              </p>
            ) : (
              <div className="space-y-2">
                {items.map((item) => (
                  <Link
                    key={item.id}
                    href={item.href}
                    onClick={() => {
                      saveSeen(userId, [...getSeen(userId), item.id]);
                      setOpen(false);
                    }}
                    className={`flex items-start gap-2.5 rounded-2xl border p-3 text-xs transition hover:bg-green-50/50 ${
                      item.tone === "warning"
                        ? "border-amber-200 bg-amber-50/40"
                        : "border-green-100 bg-white"
                    }`}
                  >
                    {item.tone === "warning" ? (
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#D98024]" />
                    ) : item.tone === "success" ? (
                      <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#166534]" />
                    ) : (
                      <ClipboardList className="mt-0.5 h-4 w-4 shrink-0 text-[#235A50]" />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="font-bold text-gray-900">{item.title}</p>
                      <p className="mt-0.5 text-gray-600">{item.body}</p>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
      ) : null}
    </div>
  );
}
