"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Eye, EyeOff, HardHat, Loader2, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import WorkerAppDownloadButton from "@/components/app-download-button";
import { useWorkerLanguage, WorkerLanguageToggle } from "@/components/language-provider";
import { signInWorker } from "@/lib/actions/auth";

function WorkerLoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const { pick } = useWorkerLanguage();
  const adminBlocked = params.get("error") === "admin-not-allowed";
  const initialUsername = params.get("username") || "";

  const [identifier, setIdentifier] = useState(initialUsername);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [fieldError, setFieldError] = useState<{
    field: "identifier" | "password";
    message: string;
  } | null>(null);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setFieldError(null);
    setLoading(true);
    let result: Awaited<ReturnType<typeof signInWorker>>;
    try {
      result = await signInWorker({ identifier, password });
    } catch {
      setLoading(false);
      toast.error(
        pick(
          "Unable to reach authentication server. Please retry.",
          "அங்கீகார சேவையகத்தை அணுக முடியவில்லை. மீண்டும் முயற்சிக்கவும்."
        )
      );
      return;
    }
    setLoading(false);

    if (!result.ok || !result.data) {
      const msg =
        !result.ok && result.error && result.error !== "{}"
          ? result.error
          : pick("Sign in failed.", "உள்நுழைவு தோல்வியடைந்தது.");
      if (!result.ok && result.field) {
        setFieldError({ field: result.field, message: msg });
      }
      toast.error(msg);
      return;
    }

    if (result.data.redirectTo.startsWith("http")) {
      toast.info(
        pick(
          "CRM Staff/Admin account — redirecting to main CRM portal...",
          "CRM பணியாளர்/நிர்வாகி கணக்கு — முதன்மை CRM தளத்திற்கு மாற்றுகிறது..."
        )
      );
      window.location.href = result.data.redirectTo;
      return;
    }

    toast.success(pick("Welcome back!", "மீண்டும் வரவேற்கிறோம்!"));
    router.replace(result.data.redirectTo);
    router.refresh();
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-[#F0FFF0] via-white to-[#FFE36B]/25 px-4 py-10">
      <div className="w-full max-w-md rounded-3xl border border-green-200 bg-white p-8 shadow-lg">
        <div className="mb-3 flex justify-end">
          <WorkerLanguageToggle />
        </div>
        <div className="flex flex-col items-center text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logo.png"
            alt="Kathir Solar"
            className="h-20 w-24 object-contain"
          />
          <span className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-green-50 px-3 py-1 text-xs font-semibold text-[#166534]">
            <HardHat className="h-3.5 w-3.5" />
            Worker Field App Only
          </span>
          <h1 className="mt-3 text-2xl font-bold text-gray-900">Worker Sign In</h1>
          <p className="mt-1 text-xs text-gray-500">
            Update site work status, verify customer WhatsApp OTPs & manage field tasks
          </p>
        </div>

        {adminBlocked ? (
          <div className="mt-5 flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#D98024]" />
            <span>
              Administrator logins belong to the main Kathir Solar CRM portal. Only approved{" "}
              <strong>Worker</strong> accounts can access this app.
            </span>
          </div>
        ) : null}

        <form onSubmit={onSubmit} autoComplete="off" className="mt-6 space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-gray-700">
              Worker Username or Email
            </label>
            <input
              autoComplete="off"
              value={identifier}
              onChange={(e) => {
                setIdentifier(e.target.value);
                if (fieldError?.field === "identifier") setFieldError(null);
              }}
              placeholder="e.g. ravi_tech1 or worker@email.com"
              className={`h-11 w-full rounded-xl border px-3.5 text-sm outline-none focus:border-[#166534] ${
                fieldError?.field === "identifier"
                  ? "border-red-500 ring-2 ring-red-200"
                  : "border-gray-200"
              }`}
              required
            />
            {fieldError?.field === "identifier" ? (
              <p className="mt-1.5 text-xs font-medium text-red-600">{fieldError.message}</p>
            ) : null}
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-gray-700">
              Password
            </label>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (fieldError?.field === "password") setFieldError(null);
                }}
                placeholder="Enter your password"
                className={`h-11 w-full rounded-xl border px-3.5 pr-10 text-sm outline-none focus:border-[#166534] ${
                  fieldError?.field === "password"
                    ? "border-red-500 ring-2 ring-red-200"
                    : "border-gray-200"
                }`}
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-3 top-3 text-gray-400 hover:text-gray-600"
                aria-label="Toggle password visibility"
              >
                {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
              </button>
            </div>
            {fieldError?.field === "password" ? (
              <p className="mt-1.5 text-xs font-medium text-red-600">{fieldError.message}</p>
            ) : null}
          </div>

          <button
            type="submit"
            disabled={loading}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#166534] text-sm font-semibold text-white shadow-xs hover:bg-green-800 disabled:opacity-60"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            Sign In as Worker
          </button>
        </form>

        <div className="mt-6 space-y-3 border-t pt-4 text-center text-xs text-gray-500">
          <div>
            New field staff member?{" "}
            <Link href="/signup" className="font-semibold text-[#166534] hover:underline">
              Register Worker Account
            </Link>
            <p className="mt-1 text-[11px] text-gray-400">
              New worker accounts require Admin approval before sign-in access is activated.
            </p>
          </div>
          <WorkerAppDownloadButton variant="card" />
        </div>
      </div>
    </main>
  );
}

export default function WorkerLoginPage() {
  return (
    <Suspense>
      <WorkerLoginForm />
    </Suspense>
  );
}
