"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, CheckCircle2, Eye, EyeOff, HardHat, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useWorkerLanguage, WorkerLanguageToggle } from "@/components/language-provider";
import { signUpWorker } from "@/lib/actions/auth";

export default function WorkerSignupPage() {
  const router = useRouter();
  const { pick } = useWorkerLanguage();
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [createdPending, setCreatedPending] = useState(false);
  const [accountType, setAccountType] = useState<"worker" | "staff">("worker");

  const [form, setForm] = useState({
    username: "",
    fullName: "",
    email: "",
    phone: "",
    designation: "",
    department: "",
    employeeCode: "",
    joiningDate: "",
    emergencyContact: "",
    address: "",
    notes: "",
    password: "",
    confirmPassword: "",
  });

  function update(field: keyof typeof form, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  function applyEmailTag(tag: "worker" | "staff") {
    const raw = form.email.trim().toLowerCase();
    const baseName = raw.includes("@")
      ? raw.split("@")[0].replace(/\.(worker|staff)$/i, "")
      : (form.username || form.fullName || "user").toLowerCase().replace(/[^a-z0-9]/g, "") || "user";
    const domain = raw.includes("@") && raw.split("@")[1] ? raw.split("@")[1] : "gmail.com";
    update("email", `${baseName}.${tag}@${domain}`);
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    const em = form.email.trim().toLowerCase();
    if (accountType === "worker" && !em.includes(".worker@")) {
      toast.error(
        pick(
          "Worker email must use format: yourname.worker@gmail.com",
          "பணியாளர் மின்னஞ்சல் format: yourname.worker@gmail.com என இருக்க வேண்டும்"
        )
      );
      return;
    }
    if (accountType === "staff" && !em.includes(".staff@")) {
      toast.error(
        pick(
          "Staff email must use format: yourname.staff@gmail.com",
          "அலுவலக பணியாளர் மின்னஞ்சல் format: yourname.staff@gmail.com என இருக்க வேண்டும்"
        )
      );
      return;
    }
    setLoading(true);
    const result = await signUpWorker(form);
    setLoading(false);

    if (!result.ok) {
      toast.error(result.error);
      return;
    }

    if (result.data?.confirmationRequired) {
      setCreatedPending(true);
      toast.success(
        pick(
          "Worker registration submitted! Awaiting email & Admin approval.",
          "பணியாளர் பதிவு சமர்ப்பிக்கப்பட்டது! மின்னஞ்சல் & நிர்வாகி ஒப்புதலுக்காகக் காத்திருக்கிறது."
        )
      );
      return;
    }

    toast.success(
      pick(
        "Worker account registered! Waiting for Admin approval.",
        "பணியாளர் கணக்கு பதிவு செய்யப்பட்டது! நிர்வாகி ஒப்புதலுக்காகக் காத்திருக்கிறது."
      )
    );
    router.replace("/pending");
  }

  if (createdPending) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-[#F0FFF0] via-white to-[#FFE36B]/25 px-4 py-10">
        <div className="w-full max-w-md rounded-3xl border border-green-200 bg-white p-8 text-center shadow-lg space-y-4">
          <div className="flex justify-end">
            <WorkerLanguageToggle />
          </div>
          <CheckCircle2 className="mx-auto h-12 w-12 text-[#166534]" />
          <h1 className="text-xl font-bold text-gray-900">Worker Account Submitted</h1>
          <p className="text-sm text-gray-600">
            {pick(
              `Your worker profile for ${form.fullName} has been created as Pending Admin Approval.`,
              `${form.fullName} க்கான பணியாளர் சுயவிவரம் நிர்வாகி ஒப்புதலுக்காக நிலுவையில் உள்ளது.`
            )}
          </p>
          <p className="text-xs text-gray-500">
            {pick(
              "Please verify your email link if requested, and ask your Kathir Solar Administrator to approve your account in the CRM Team panel.",
              "தேவைப்பட்டால் மின்னஞ்சல் இணைப்பைச் சரிபார்த்து, CRM குழுப் பக்கத்தில் நிர்வாகி ஒப்புதல் வழங்கக் கேளுங்கள்."
            )}
          </p>
          <Link
            href="/login"
            className="inline-flex h-10 w-full items-center justify-center rounded-xl bg-[#166534] text-sm font-semibold text-white hover:bg-green-800"
          >
            Go to Worker Login
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gradient-to-br from-[#F0FFF0] via-white to-[#FFE36B]/25 px-4 py-8">
      <div className="mx-auto max-w-2xl rounded-3xl border border-green-200 bg-white p-6 shadow-lg md:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4">
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.png" alt="Kathir Solar" className="h-12 w-14 object-contain" />
            <div>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#166534]">
                <HardHat className="h-3.5 w-3.5" />
                Kathir Solar Field Worker
              </span>
              <h1 className="text-xl font-bold text-gray-900">Worker Profile & Account Signup</h1>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <WorkerLanguageToggle />
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#166534] hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Login
            </Link>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs text-amber-900">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setAccountType("worker")}
                className={`rounded-lg px-3 py-1 font-semibold transition ${
                  accountType === "worker" ? "bg-[#166534] text-white" : "bg-white text-gray-700 border"
                }`}
              >
                Field Worker (.worker@)
              </button>
              <button
                type="button"
                onClick={() => setAccountType("staff")}
                className={`rounded-lg px-3 py-1 font-semibold transition ${
                  accountType === "staff" ? "bg-[#166534] text-white" : "bg-white text-gray-700 border"
                }`}
              >
                Office Staff (.staff@)
              </button>
            </div>
            <p>
              {pick(
                `Use ${accountType === "worker" ? "name.worker@gmail.com" : "name.staff@gmail.com"}. New accounts stay Pending until verified & approved by Admin.`,
                `${accountType === "worker" ? "name.worker@gmail.com" : "name.staff@gmail.com"} பயன்படுத்தவும். நிர்வாகி ஒப்புதல் வழங்கும் வரை கணக்கு நிலுவையில் இருக்கும்.`
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => applyEmailTag(accountType)}
            className="rounded-lg bg-[#166534] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-green-800"
          >
            {pick(`Auto-format .${accountType}@`, `தானாக அமை .${accountType}@`)}
          </button>
        </div>

        <form onSubmit={onSubmit} className="mt-5 grid gap-4 md:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-gray-700">
              Username *
            </label>
            <input
              value={form.username}
              onChange={(e) => update("username", e.target.value)}
              placeholder="e.g. ravi or ravi_tech01"
              className="h-10 w-full rounded-xl border border-gray-200 px-3 text-sm"
              required
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-gray-700">Full Name *</label>
            <input
              value={form.fullName}
              onChange={(e) => update("fullName", e.target.value)}
              className="h-10 w-full rounded-xl border border-gray-200 px-3 text-sm"
              required
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-gray-700">Email *</label>
            <input
              type="email"
              value={form.email}
              onChange={(e) => update("email", e.target.value)}
              className="h-10 w-full rounded-xl border border-gray-200 px-3 text-sm"
              required
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-gray-700">
              Phone / WhatsApp *
            </label>
            <input
              value={form.phone}
              onChange={(e) => update("phone", e.target.value)}
              className="h-10 w-full rounded-xl border border-gray-200 px-3 text-sm"
              required
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-gray-700">
              Designation / Role *
            </label>
            <input
              value={form.designation}
              onChange={(e) => update("designation", e.target.value)}
              placeholder="e.g. Solar Technician"
              className="h-10 w-full rounded-xl border border-gray-200 px-3 text-sm"
              required
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-gray-700">Department</label>
            <input
              value={form.department}
              onChange={(e) => update("department", e.target.value)}
              placeholder="e.g. Installation & Site Service"
              className="h-10 w-full rounded-xl border border-gray-200 px-3 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-gray-700">
              Employee Code (Admin-Assigned)
            </label>
            <div className="flex h-10 items-center rounded-xl border border-dashed border-green-300 bg-green-50/50 px-3 font-mono text-xs font-semibold text-[#166534]">
              Auto-generated when Admin accepts signup
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-gray-700">
              Emergency Contact
            </label>
            <input
              value={form.emergencyContact}
              onChange={(e) => update("emergencyContact", e.target.value)}
              className="h-10 w-full rounded-xl border border-gray-200 px-3 text-sm"
            />
          </div>

          <div className="md:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-gray-700">
              Home / Field Base Address *
            </label>
            <input
              value={form.address}
              onChange={(e) => update("address", e.target.value)}
              className="h-10 w-full rounded-xl border border-gray-200 px-3 text-sm"
              required
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-gray-700">
              Password (at least 8 chars) *
            </label>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                value={form.password}
                onChange={(e) => update("password", e.target.value)}
                className="h-10 w-full rounded-xl border border-gray-200 px-3 pr-9 text-sm"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-2.5 top-2.5 text-gray-400"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-gray-700">
              Confirm Password *
            </label>
            <input
              type={showPassword ? "text" : "password"}
              value={form.confirmPassword}
              onChange={(e) => update("confirmPassword", e.target.value)}
              className="h-10 w-full rounded-xl border border-gray-200 px-3 text-sm"
              required
            />
          </div>

          <div className="md:col-span-2 pt-2">
            <button
              type="submit"
              disabled={loading}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#166534] text-sm font-semibold text-white hover:bg-green-800 disabled:opacity-60"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Submit Worker Registration for Admin Approval
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}
