"use client";

import { useEffect, useState } from "react";
import { Download, Smartphone, X } from "lucide-react";
import { toast } from "sonner";
import { useWorkerLanguage } from "@/components/language-provider";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export default function WorkerAppDownloadButton({
  variant = "header",
  className = "",
}: {
  variant?: "header" | "card";
  className?: string;
}) {
  const { pick } = useWorkerLanguage();
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [openModal, setOpenModal] = useState(false);
  const crmBaseUrl = (process.env.NEXT_PUBLIC_CRM_URL || "http://localhost:3000").replace(/\/$/, "");

  useEffect(() => {
    function onBeforeInstall(e: Event) {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    }
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    return () => window.removeEventListener("beforeinstallprompt", onBeforeInstall);
  }, []);

  async function handleInstallWorkerApp() {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const res = await deferredPrompt.userChoice;
      if (res.outcome === "accepted") {
        toast.success("Kathir Solar Worker app installed!");
        setOpenModal(false);
      }
      setDeferredPrompt(null);
      return;
    }
    setOpenModal(true);
  }

  return (
    <>
      <button
        type="button"
        onClick={handleInstallWorkerApp}
        className={
          variant === "header"
            ? `ks-motion-tap inline-flex items-center gap-1.5 rounded-2xl border border-[#FFE36B]/60 bg-[#FFE36B]/20 px-3 py-1.5 text-xs font-semibold text-[#FFE36B] hover:bg-[#FFE36B]/30 ${className}`
            : `ks-motion-tap inline-flex w-full items-center justify-center gap-2 rounded-xl border border-green-200 bg-green-50/80 px-4 py-2.5 text-xs font-semibold text-[#166534] hover:bg-green-100 ${className}`
        }
      >
        <Download className="h-3.5 w-3.5" />
        <span>Download App</span>
      </button>

      {openModal ? (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/45 p-4 text-left text-gray-900 backdrop-blur-xs"
          onClick={() => setOpenModal(false)}
        >
          <div
            className="w-full max-w-md rounded-3xl border border-green-200 bg-white p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#D98024]">
                  Field Worker App
                </p>
                <h2 className="mt-0.5 text-lg font-bold text-gray-900">
                  Install Kathir Solar Worker App
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setOpenModal(false)}
                className="rounded-xl p-1.5 text-gray-400 hover:bg-gray-100"
                aria-label="Close download modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-3">
              <div className="rounded-2xl border border-green-200 bg-green-50/70 p-3.5 text-xs leading-relaxed text-green-950">
                <p className="flex items-center gap-2 font-bold text-[#166534]">
                  <Smartphone className="h-4 w-4" />
                  {pick("1-Tap Home Screen Install (Android & iOS)", "முகப்புத் திரையில் 1-தட்டில் நிறுவு (Android & iOS)")}
                </p>
                <p className="mt-1">
                  {pick(
                    "Open browser menu (⋮ on Chrome Android or Share on iPhone Safari) and tap Add to Home screen / Install app to run the Worker Field App fullscreen.",
                    "உலாவி மெனுவைத் திறந்து (Android Chrome-ல் ⋮ அல்லது iPhone Safari-ல் Share) Add to Home screen / Install app என்பதைத் தட்டவும்."
                  )}
                </p>
              </div>

              <a
                href={`${crmBaseUrl}/downloads/kathir-solar-crm.apk`}
                download="Kathir-Solar-CRM.apk"
                onClick={() => toast.success(pick("Downloading Android APK...", "ஆண்ட்ராய்டு APK பதிவிறக்கப்படுகிறது..."))}
                className="ks-motion-tap flex w-full items-center justify-between rounded-2xl bg-[#166534] px-4 py-3 text-sm font-semibold text-white shadow-sm hover:bg-green-800"
              >
                <span className="inline-flex items-center gap-2.5">
                  <Download className="h-4 w-4 text-[#FFE36B]" />
                  Download Android APK
                </span>
                <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[11px]">
                  APK
                </span>
              </a>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
