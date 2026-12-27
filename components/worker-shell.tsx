"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import {
  CheckCircle2,
  CheckSquare,
  ClipboardList,
  Globe,
  Languages,
  LayoutGrid,
  LogOut,
  MessageSquare,
  Power,
  RefreshCw,
  UserRound,
} from "lucide-react";

import { useWorkerLanguage } from "@/components/language-provider";
import PullToRefresh from "@/components/pull-to-refresh";
import WorkerAppDownloadButton from "@/components/app-download-button";
import WorkerNotificationBell from "@/components/worker-notifications";
import { signOutWorker } from "@/lib/actions/auth";
import type { AccountProfile } from "@/lib/types/auth";

const LABELS = {
  en: {
    appName: "KSW",
    subtitle: "Field Staff Portal",
    siteWork: "Site Work",
    completed: "Completed",
    tasks: "My Tasks",
    profile: "Profile",
    logout: "Logout",
  },
  ta: {
    appName: "KSW",
    subtitle: "களப் பணி தளம்",
    siteWork: "தளப் பணி",
    completed: "முடிந்தவை",
    tasks: "என் பணிகள்",
    profile: "சுயவிவரம்",
    logout: "வெளியேறு",
  },
};

function WorkerShellInner({
  account,
  children,
}: {
  account: AccountProfile;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();
  const { language: lang, setLanguage } = useWorkerLanguage();
  const [quickOpen, setQuickOpen] = useState(false);
  const [refreshingHero, setRefreshingHero] = useState(false);
  const t = LABELS[lang];
  const filter = searchParams.get("filter");

  const navItems = [
    {
      href: "/site-work",
      label: t.siteWork,
      icon: CheckSquare,
      isActive: pathname === "/site-work" && filter !== "completed",
    },
    {
      href: "/site-work?filter=completed",
      label: t.completed,
      icon: CheckCircle2,
      isActive: pathname === "/site-work" && filter === "completed",
    },
    {
      href: "/tasks",
      label: t.tasks,
      icon: ClipboardList,
      isActive: pathname === "/tasks" || pathname.startsWith("/tasks/"),
    },
    {
      href: "/profile",
      label: t.profile,
      icon: UserRound,
      isActive: pathname === "/profile" || pathname.startsWith("/profile/"),
    },
  ];

  function triggerHeroRefresh() {
    if (refreshingHero) return;
    setRefreshingHero(true);
    window.dispatchEvent(new CustomEvent("ks-pull-refresh"));
    router.refresh();
    window.setTimeout(() => setRefreshingHero(false), 650);
  }

  async function handleLogout() {
    await signOutWorker();
    router.replace("/login");
    router.refresh();
  }

  return (
    <div className="worker-glass-shell flex min-h-screen flex-col overflow-x-hidden md:h-screen md:gap-4 md:overflow-hidden md:p-4">
      {quickOpen ? (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-40 bg-black/25 backdrop-blur-[2px] md:hidden"
          onClick={() => setQuickOpen(false)}
        />
      ) : null}

      {/* MOBILE APP HEADER HERO (Curved Kathir Solar Green Card matching mobile reference) */}
      <header className="relative z-40 rounded-b-[32px] bg-gradient-to-br from-[#166534] to-[#235A50] px-5 pt-4 pb-6 text-white shadow-[0_14px_34px_-12px_rgba(22,101,52,0.38)] md:hidden">
        <div className="flex items-start justify-between gap-3">
          <div className="relative shrink-0">
            <Link
              href="/site-work"
              className="flex h-14 w-14 items-center justify-center overflow-hidden rounded-full border-2 border-white/80 bg-[#F0FFF0] p-1.5 shadow-md"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/logo.png" alt="Kathir Solar" className="h-full w-full object-contain" />
            </Link>
            <button
              type="button"
              onClick={triggerHeroRefresh}
              aria-label="Refresh site jobs"
              className="ks-motion-tap absolute -right-1 -bottom-1 flex h-6 w-6 items-center justify-center rounded-full border border-green-200 bg-white text-[#166534] shadow-sm"
            >
              <RefreshCw size={12} className={refreshingHero ? "animate-spin" : ""} />
            </button>
          </div>

          <div className="flex items-center gap-2 pt-1">
            <Link
              href="/site-work"
              aria-label={t.siteWork}
              className="ks-motion-tap flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"
            >
              <MessageSquare size={18} />
            </Link>
            <button
              type="button"
              onClick={() => setLanguage(lang === "en" ? "ta" : "en")}
              aria-label="Switch language"
              className="ks-motion-tap flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"
            >
              <Languages size={18} />
            </button>
            <WorkerNotificationBell userId={account.user_id} variant="mobile-hero" />
            <button
              type="button"
              onClick={handleLogout}
              aria-label={t.logout}
              className="ks-motion-tap flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white hover:bg-red-500/80"
            >
              <Power size={18} />
            </button>
          </div>
        </div>

        <div className="mt-4">
          <p className="truncate text-lg font-bold uppercase tracking-wide text-white">
            {account.full_name}
          </p>
          <p className="mt-0.5 font-mono text-xs font-semibold tracking-wider text-[#FFE36B]">
            {account.employee_code || `@${account.username}`} ·{" "}
            {account.designation || (lang === "ta" ? "களப் பணியாளர்" : "FIELD WORKER")}
          </p>
        </div>
      </header>

      {/* DESKTOP WEBSITE TOP NAVBAR (All Worker modules directly in nav bar) */}
      <header className="relative z-40 hidden shrink-0 md:block">
        <div className="flex items-center justify-between gap-4 rounded-[28px] border border-white/85 bg-white/85 px-4 py-2.5 backdrop-blur-2xl shadow-[0_16px_42px_-14px_rgba(22,101,52,0.18)]">
          <Link
            href="/site-work"
            className="ks-motion-tap flex shrink-0 items-center gap-3 rounded-[20px] bg-gradient-to-br from-[#166534] to-[#235A50] px-3.5 py-2 text-white shadow-xs"
          >
            <div className="rounded-xl bg-[#F0FFF0]/95 p-1 shadow-xs">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/logo.png"
                alt="Kathir Solar"
                className="h-8 w-8 rounded-lg object-contain"
              />
            </div>
            <div>
              <p className="text-sm font-bold tracking-tight text-white">{t.appName}</p>
              <p className="text-[10px] text-[#FFE36B]">{t.subtitle}</p>
            </div>
          </Link>

          <nav aria-label="Worker primary navigation" className="flex flex-1 flex-wrap items-center justify-center gap-1.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`ks-motion-tap inline-flex items-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-semibold ${
                    item.isActive
                      ? "ks-nav-active bg-[#166534] text-white shadow-sm"
                      : "text-gray-700 hover:bg-green-50/90 hover:text-[#166534]"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="flex shrink-0 items-center gap-2">
            <WorkerNotificationBell userId={account.user_id} variant="desktop" />
            <WorkerAppDownloadButton
              variant="header"
              className="border-green-200 bg-green-50 text-[#166534] hover:bg-green-100"
            />
            {process.env.NEXT_PUBLIC_WEBSITE_URL &&
            !process.env.NEXT_PUBLIC_WEBSITE_URL.includes("localhost") ? (
              <a
                href={process.env.NEXT_PUBLIC_WEBSITE_URL}
                target="_blank"
                rel="noreferrer"
                className="ks-motion-tap inline-flex items-center gap-1 rounded-2xl border border-green-200 bg-green-50/70 px-3 py-1.5 text-xs font-semibold text-[#166534] hover:bg-green-100"
              >
                <Globe className="h-3.5 w-3.5" />
                Kathir Solar
              </a>
            ) : null}
            <button
              type="button"
              data-no-translate
              onClick={() => setLanguage(lang === "en" ? "ta" : "en")}
              className="ks-motion-tap rounded-2xl border border-green-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#166534] hover:bg-green-50"
            >
              {lang === "en" ? "தமிழ்" : "EN"}
            </button>
            <button
              type="button"
              onClick={handleLogout}
              title={t.logout}
              className="ks-motion-tap inline-flex h-9 items-center gap-1.5 rounded-2xl border border-red-200 bg-white px-3 text-xs font-semibold text-red-600 hover:bg-red-50"
            >
              <LogOut className="h-4 w-4" />
              <span>{t.logout}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content with Pull-to-Refresh */}
      <PullToRefresh className="mx-3 mt-3 mb-24 min-w-0 flex-1 overflow-x-hidden rounded-[26px] border border-white/75 bg-white/55 px-4 py-4 backdrop-blur-xl shadow-[0_12px_40px_rgba(22,101,52,0.08)] md:mx-0 md:my-0 md:min-h-0 md:overflow-y-auto md:rounded-[28px] md:p-7">
        {children}
      </PullToRefresh>

      {/* MOBILE QUICK DRAWER FOR CENTER ACTION BUTTON (1st click opens, 2nd click closes) */}
      {quickOpen ? (
        <div
          id="worker-quick-menu-mobile"
          className="fixed inset-x-3 bottom-24 z-50 rounded-[28px] border border-white/95 bg-white/96 p-4 backdrop-blur-2xl shadow-[0_20px_50px_-10px_rgba(22,101,52,0.3)] md:hidden space-y-3"
        >
          <div className="flex items-center justify-between border-b border-green-100 pb-2">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#166534]">
                Quick Field Controls
              </p>
              <p className="text-[11px] text-gray-500">
                {account.full_name} · {account.employee_code || `@${account.username}`}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setQuickOpen(false)}
              className="rounded-xl bg-green-50 px-2.5 py-1 text-xs font-semibold text-[#166534]"
            >
              Close
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setQuickOpen(false)}
                  className="ks-motion-tap flex items-center gap-2 rounded-2xl border border-green-100 bg-green-50/50 px-3 py-2.5 text-xs font-semibold text-gray-800"
                >
                  <Icon className="h-4 w-4 text-[#166534]" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>
          <div className="flex gap-2">
            <WorkerAppDownloadButton variant="card" className="flex-1" />
            <button
              type="button"
              onClick={handleLogout}
              className="ks-motion-tap inline-flex items-center justify-center gap-1.5 rounded-xl border border-red-200 px-4 py-2 text-xs font-semibold text-red-600"
            >
              <LogOut className="h-4 w-4" />
              {t.logout}
            </button>
          </div>
        </div>
      ) : null}

      {/* MOBILE BOTTOM APP BAR (2 left tabs, center elevated action circle, 2 right tabs) */}
      <nav
        aria-label="Worker mobile navigation"
        className="fixed inset-x-0 bottom-0 z-50 grid grid-cols-5 items-end rounded-t-[26px] border-t border-green-100 bg-white/95 px-2 pb-[calc(0.45rem+env(safe-area-inset-bottom))] pt-2 backdrop-blur-2xl shadow-[0_-10px_30px_-10px_rgba(22,101,52,0.18)] md:hidden"
      >
        {navItems.slice(0, 2).map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setQuickOpen(false)}
              className={`ks-motion-tap flex min-w-0 flex-col items-center gap-0.5 py-1 text-[10px] font-semibold ${
                item.isActive ? "text-[#166534]" : "text-gray-500"
              }`}
            >
              <Icon className="h-[19px] w-[19px]" />
              <span className="max-w-full truncate px-0.5">{item.label}</span>
            </Link>
          );
        })}

        <div className="flex justify-center">
          <button
            type="button"
            onClick={() => setQuickOpen((v) => !v)}
            aria-label="Toggle quick controls"
            className="ks-motion-tap -mt-7 flex h-14 w-14 items-center justify-center rounded-full border-4 border-[#F0FFF0] bg-[#166534] text-[#FFE36B] shadow-[0_8px_22px_rgba(22,101,52,0.4)]"
          >
            <LayoutGrid className="h-5 w-5" />
          </button>
        </div>

        {navItems.slice(2, 4).map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setQuickOpen(false)}
              className={`ks-motion-tap flex min-w-0 flex-col items-center gap-0.5 py-1 text-[10px] font-semibold ${
                item.isActive ? "text-[#166534]" : "text-gray-500"
              }`}
            >
              <Icon className="h-[19px] w-[19px]" />
              <span className="max-w-full truncate px-0.5">{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

export default function WorkerShell({
  account,
  children,
}: {
  account: AccountProfile;
  children: React.ReactNode;
}) {
  return (
    <Suspense>
      <WorkerShellInner account={account}>{children}</WorkerShellInner>
    </Suspense>
  );
}
