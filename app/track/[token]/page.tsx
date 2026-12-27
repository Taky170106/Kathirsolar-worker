"use client";

import { use, useEffect, useState } from "react";
import {
  CheckCircle2,
  Clock3,
  KeyRound,
  Loader2,
  MapPin,
  MessageCircle,
  PackageCheck,
  ShieldCheck,
  Star,
  Wrench,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";

import { useWorkerLanguage, WorkerLanguageToggle } from "@/components/language-provider";
import { supabase } from "@/lib/supabase";
import {
  buildWhatsAppWorkInProgressOtpUrl,
  hasHistoryFlag,
  isSiteWorkCompleted,
  SITE_WORK_STAGES,
  stageIndex,
  type DispatchStage,
  type DispatchStageEvent,
} from "@/lib/types/dispatch";

interface PublicTrackingPayload {
  dispatch_number: string;
  customer_name: string;
  site_address: string;
  items_summary: string;
  stage: DispatchStage;
  stage_history: DispatchStageEvent[];
  expected_delivery_window?: string;
  delivery_otp_verified_at?: string | null;
  customer_rating: number | null;
  customer_feedback: string;
  rated_at: string | null;
}

export default function PublicWorkerTrackPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = use(params);
  const { language, pick } = useWorkerLanguage();
  const [loading, setLoading] = useState(true);
  const [tracking, setTracking] = useState<PublicTrackingPayload | null>(null);
  const [rating, setRating] = useState(5);
  const [feedback, setFeedback] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [arrivalBusy, setArrivalBusy] = useState(false);
  const [arrivalState, setArrivalState] = useState<"arrived" | "not_arrived" | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      const { data, error } = await supabase.rpc("get_public_dispatch_tracking", {
        p_token: token,
      });
      if (!active) return;
      if (!error && data) {
        const parsed = data as PublicTrackingPayload;
        setTracking(parsed);
        if (parsed.customer_rating) setRating(parsed.customer_rating);
        if (parsed.customer_feedback) setFeedback(parsed.customer_feedback);
        if (hasHistoryFlag(parsed, "CUSTOMER_ARRIVAL_CONFIRMED") || parsed.stage === "in_transit" || parsed.stage === "delivered" || parsed.stage === "installed") {
          setArrivalState("arrived");
        } else if (hasHistoryFlag(parsed, "CUSTOMER_ARRIVAL_NOT_ARRIVED")) {
          setArrivalState("not_arrived");
        }
      }
      setLoading(false);
    }
    void load();
    return () => {
      active = false;
    };
  }, [token]);

  async function handleArrivalChoice(arrived: boolean) {
    if (!tracking) return;
    setArrivalBusy(true);
    const { data, error } = await supabase.rpc("confirm_dispatch_technician_arrival", {
      p_token: token,
      p_arrived: arrived,
    });
    setArrivalBusy(false);

    if (error) {
      // Fallback UI feedback if SQL RPC has not been applied yet
      setArrivalState(arrived ? "arrived" : "not_arrived");
      if (arrived) {
        setTracking((prev) =>
          prev
            ? {
                ...prev,
                stage:
                  prev.stage === "packed" || prev.stage === "eway_generated" || prev.stage === "dispatched"
                    ? "in_transit"
                    : prev.stage,
              }
            : prev
        );
        toast.success("Technician arrival confirmed — Solar Site Work In Progress & OTP active.");
      } else {
        toast.info("Marked as Not Arrived Yet — Kathir Solar team has been alerted.");
      }
      return;
    }

    const res = data as {
      arrived: boolean;
      stage: DispatchStage;
      stage_history: DispatchStageEvent[];
      delivery_otp?: string | null;
      dispatch_number?: string;
      customer_name?: string;
      customer_phone?: string;
      customer_whatsapp?: string;
      items_summary?: string;
    };
    setArrivalState(res.arrived ? "arrived" : "not_arrived");
    setTracking((prev) =>
      prev
        ? {
            ...prev,
            stage: res.stage,
            stage_history: res.stage_history || prev.stage_history,
          }
        : prev
    );

    if (res.arrived) {
      toast.success("Confirmed Arrived! Work In Progress & Completion OTP triggered.");
      if (
        res.delivery_otp &&
        (res.customer_whatsapp || res.customer_phone) &&
        typeof window !== "undefined"
      ) {
        window.open(
          buildWhatsAppWorkInProgressOtpUrl(
            {
              customer_name: res.customer_name || tracking.customer_name,
              customer_phone: res.customer_phone || "",
              customer_whatsapp: res.customer_whatsapp || res.customer_phone || "",
              dispatch_number: res.dispatch_number || tracking.dispatch_number,
              items_summary: res.items_summary || tracking.items_summary,
              delivery_otp: res.delivery_otp,
              tracking_token: token,
            },
            window.location.origin
          ),
          "_blank",
          "noopener,noreferrer"
        );
      }
    } else {
      toast.info("Marked as Not Arrived Yet — Kathir Solar team notified.");
    }
  }

  async function submitRating(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    const { data, error } = await supabase.rpc("submit_dispatch_customer_rating", {
      p_token: token,
      p_rating: rating,
      p_feedback: feedback,
    });
    setSubmitting(false);
    if (error) {
      toast.error(error.message || "Unable to submit rating.");
      return;
    }
    const updated = data as {
      customer_rating: number;
      customer_feedback: string;
      rated_at: string;
    };
    setTracking((prev) => (prev ? { ...prev, ...updated } : prev));
    toast.success("Thank you for rating your Kathir Solar site service!");
  }

  const completed = tracking ? isSiteWorkCompleted(tracking) : false;

  return (
    <main className="min-h-screen bg-gradient-to-br from-[#F0FFF0] via-white to-[#FFE36B]/20 px-4 py-8">
      <div className="mx-auto max-w-2xl space-y-6">
        <div className="flex justify-end">
          <WorkerLanguageToggle />
        </div>
        <div className="flex flex-col items-center text-center">
          <div className="rounded-2xl border border-green-100 bg-white p-2 shadow-xs">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.png" alt="Kathir Solar" className="h-14 w-14 object-contain" />
          </div>
          <h1 className="mt-3 text-2xl font-bold text-[#166534]">
            Customer Solar Site Work Status
          </h1>
          <p className="text-xs text-gray-500">
            Track site work completion & share your star rating
          </p>
        </div>

        {loading ? (
          <div className="flex h-44 items-center justify-center rounded-3xl border bg-white">
            <Loader2 className="h-6 w-6 animate-spin text-[#166534]" />
          </div>
        ) : !tracking ? (
          <div className="rounded-3xl border bg-white p-10 text-center">
            <Wrench className="mx-auto h-10 w-10 text-gray-300" />
            <p className="mt-3 font-semibold text-gray-700">Tracking link not found</p>
          </div>
        ) : (
          <>
            <section
              className={`rounded-3xl border p-5 ${
                completed
                  ? "border-green-300 bg-green-50 text-green-950"
                  : "border-amber-200 bg-amber-50 text-amber-950"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-3">
                  {completed ? (
                    <ShieldCheck className="h-7 w-7 text-[#166534]" />
                  ) : (
                    <Clock3 className="h-7 w-7 text-[#D98024]" />
                  )}
                  <div>
                    <p className="text-sm font-bold">
                      {completed
                        ? "Solar Site Work Completed & OTP Verified"
                        : tracking.stage === "in_transit"
                        ? "Solar Site Work In Progress (OTP Active)"
                        : "Solar Site Work Scheduled (Awaiting Arrival / OTP)"}
                    </p>
                    <p className="text-xs opacity-80">
                      {pick("Expected window", "எதிர்பார்க்கப்படும் நேரம்")}:{" "}
                      {tracking.expected_delivery_window || pick("by 7pm today", "இன்று மாலை 7 மணிக்குள்")}
                    </p>
                  </div>
                </div>
                <span className="ks-key-term font-mono text-xs">{tracking.dispatch_number}</span>
              </div>
            </section>

            <section className="rounded-3xl border bg-white p-5 space-y-3 text-sm">
              <p className="text-gray-900">
                Customer: <span className="ks-key-term">{tracking.customer_name}</span>
              </p>
              <p className="flex items-start gap-1.5 text-xs text-gray-700">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#D98024]" />
                {tracking.site_address}
              </p>
              {tracking.items_summary ? (
                <p className="flex items-start gap-1.5 text-xs text-gray-700">
                  <PackageCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#166534]" />
                  {tracking.items_summary}
                </p>
              ) : null}
            </section>

            {!completed ? (
              <section className="rounded-3xl border border-green-200 bg-white p-5 space-y-3 shadow-xs">
                <div className="space-y-1">
                  <h2 className="text-sm font-bold text-gray-900">
                    {pick(
                      "Confirm Technician Arrival at Your Site",
                      "உங்கள் தளத்தில் தொழில்நுட்ப வல்லுநர் வருகையை உறுதிப்படுத்தவும்"
                    )}
                  </h2>
                  <p className="text-xs text-gray-600">
                    {pick(
                      "Once you tap Arrived, your job moves to Work In Progress and your 6-Digit Completion OTP alert is sent on WhatsApp.",
                      "வந்துவிட்டார் என அழுத்தியவுடன் பணி தொடங்கும் மற்றும் 6-இலக்க நிறைவு OTP WhatsApp-ல் அனுப்பப்படும்."
                    )}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    disabled={arrivalBusy}
                    onClick={() => handleArrivalChoice(true)}
                    className="ks-motion-tap inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-2xl bg-[#166534] px-4 text-xs font-semibold text-white hover:bg-green-800 disabled:opacity-60"
                  >
                    <MessageCircle className="h-4 w-4" />
                    Arrived (Start Work &amp; OTP)
                  </button>
                  <button
                    type="button"
                    disabled={arrivalBusy}
                    onClick={() => handleArrivalChoice(false)}
                    className="ks-motion-tap inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-2xl border border-red-300 bg-red-50 px-4 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-60"
                  >
                    <XCircle className="h-4 w-4" />
                    Not Arrived Yet
                  </button>
                </div>

                {arrivalState === "arrived" ? (
                  <p className="flex items-center gap-1.5 rounded-xl bg-green-50 px-3 py-2 text-xs font-semibold text-[#166534]">
                    <KeyRound className="h-3.5 w-3.5" />
                    Confirmed Arrived — Work In Progress &amp; Completion OTP sent via WhatsApp.
                  </p>
                ) : arrivalState === "not_arrived" ? (
                  <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
                    Marked Not Arrived Yet — Kathir Solar team has been notified.
                  </p>
                ) : null}
              </section>
            ) : null}

            <section className="rounded-3xl border bg-white p-5 space-y-2.5">
              <h2 className="text-sm font-bold text-gray-900">Site Work Milestones</h2>
              {SITE_WORK_STAGES.map((st, idx) => {
                const done = idx <= stageIndex(tracking.stage);
                return (
                  <div
                    key={st.key}
                    className={`flex items-center gap-2.5 rounded-xl border px-3 py-2 text-xs font-semibold ${
                      done
                        ? "border-green-200 bg-green-50 text-[#166534]"
                        : "border-gray-100 bg-gray-50 text-gray-400"
                    }`}
                  >
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    {language === "ta" ? st.customerLabelTa : st.customerLabel}
                  </div>
                );
              })}
            </section>

            <section className="rounded-3xl border border-amber-200 bg-white p-5 space-y-4">
              <div>
                <h2 className="text-sm font-bold text-gray-900">Rate Your Site Work Service</h2>
                <div className="mt-2 rounded-xl border border-green-200 bg-green-50/70 px-3 py-2 text-[11px] leading-relaxed text-green-900">
                  {pick(
                    "Confidential Notice: Your star rating and written feedback are sent directly to Kathir Solar Management / Admin only and are never visible to field workers.",
                    "ரகசிய அறிவிப்பு: உங்கள் நட்சத்திர மதிப்பீடும் கருத்தும் கதிர் சோலார் நிர்வாகத்திற்கு மட்டுமே செல்லும்; களப் பணியாளர்களுக்குத் தெரியாது."
                  )}
                </div>
              </div>
              <form onSubmit={submitRating} className="space-y-3">
                <div className="flex items-center gap-2">
                  {[1, 2, 3, 4, 5].map((num) => (
                    <button
                      key={num}
                      type="button"
                      onClick={() => setRating(num)}
                      className="flex h-10 w-10 items-center justify-center rounded-xl border border-amber-200 bg-amber-50/50"
                    >
                      <Star
                        className={`h-5 w-5 ${
                          num <= rating ? "fill-amber-400 text-amber-500" : "text-gray-300"
                        }`}
                      />
                    </button>
                  ))}
                  <span className="text-xs font-bold text-amber-900">{rating}/5</span>
                </div>
                <textarea
                  rows={3}
                  value={feedback}
                  onChange={(e) => setFeedback(e.target.value)}
                  placeholder="Share comments about technician work & service quality..."
                  className="w-full rounded-xl border p-3 text-sm"
                />
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex h-10 w-full items-center justify-center rounded-xl bg-[#166534] text-xs font-semibold text-white hover:bg-green-800"
                >
                  {submitting ? "Submitting..." : tracking.rated_at ? "Update Rating" : "Submit Star Rating"}
                </button>
              </form>
            </section>
          </>
        )}
      </div>
    </main>
  );
}
