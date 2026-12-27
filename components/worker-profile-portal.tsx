"use client";

import { useState } from "react";
import { KeyRound, Loader2, Lock, MessageSquarePlus, Save, Star, UserRound } from "lucide-react";
import { toast } from "sonner";

import { useWorkerLanguage } from "@/components/language-provider";
import { setWorkerPin, submitWorkerFeedback, updateMyWorkerProfile } from "@/lib/actions/auth";
import { supabase } from "@/lib/supabase";
import type { AccountProfile, WorkerFeedbackItem } from "@/lib/types/auth";

export default function WorkerProfilePortal({
  account,
  initialFeedback,
}: {
  account: AccountProfile;
  initialFeedback: WorkerFeedbackItem[];
}) {
  const { pick } = useWorkerLanguage();
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPin, setSavingPin] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [savingFeedback, setSavingFeedback] = useState(false);
  const [hasPin, setHasPin] = useState(account.has_pin);
  const [feedbackList, setFeedbackList] = useState<WorkerFeedbackItem[]>(initialFeedback);

  const [profile, setProfile] = useState({
    full_name: account.full_name || "",
    phone: account.phone || "",
    employee_code: account.employee_code || "",
    designation: account.designation || "",
    department: account.department || "",
    address: account.address || "",
    emergency_contact: account.emergency_contact || "",
    joining_date: account.joining_date || "",
    notes: account.notes || "",
  });

  const [currentPin, setCurrentPin] = useState("");
  const [newPin, setNewPin] = useState("");
  const [newPassword, setNewPassword] = useState("");

  const [fbCategory, setFbCategory] = useState("Site Feedback");
  const [fbRating, setFbRating] = useState(5);
  const [fbSubject, setFbSubject] = useState("");
  const [fbMessage, setFbMessage] = useState("");

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    const res = await updateMyWorkerProfile(profile);
    setSavingProfile(false);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success("Worker profile updated.");
  }

  async function savePin(e: React.FormEvent) {
    e.preventDefault();
    setSavingPin(true);
    const res = await setWorkerPin({ hasPin, currentPin, newPin });
    setSavingPin(false);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    setHasPin(true);
    setCurrentPin("");
    setNewPin("");
    toast.success("6-digit PIN saved.");
  }

  async function savePassword(e: React.FormEvent) {
    e.preventDefault();
    if (newPassword.length < 8) {
      toast.error("Password must be at least 8 characters.");
      return;
    }
    setSavingPassword(true);
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    setSavingPassword(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    setNewPassword("");
    toast.success("Password updated.");
  }

  async function handleSubmitFeedback(e: React.FormEvent) {
    e.preventDefault();
    setSavingFeedback(true);
    const res = await submitWorkerFeedback({
      category: fbCategory,
      rating: fbRating,
      subject: fbSubject,
      message: fbMessage,
    });
    setSavingFeedback(false);
    if (!res.ok || !res.data) {
      toast.error(res.ok ? "Could not submit feedback." : res.error);
      return;
    }
    setFeedbackList((prev) => [
      {
        id: res.data!.id,
        user_id: account.user_id,
        category: fbCategory,
        rating: fbRating,
        subject: fbSubject,
        message: fbMessage,
        status: "submitted",
        created_at: res.data!.created_at,
      },
      ...prev,
    ]);
    setFbSubject("");
    setFbMessage("");
    toast.success("Feedback sent to Kathir Solar Admin.");
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Worker Profile & Security</h1>
        <p className="mt-1 text-xs text-gray-500">
          {pick("Username", "பயனர்பெயர்")}: <strong>@{account.username}</strong> ·{" "}
          {pick("Role", "பங்கு")}: <strong>{account.role}</strong> ·{" "}
          {pick("Status", "நிலை")}: <strong className="text-[#166534]">{account.status}</strong>
        </p>
      </div>

      {/* Manual Profile Form */}
      <form
        onSubmit={saveProfile}
        className="rounded-3xl border bg-white p-6 shadow-xs space-y-4"
      >
        <h2 className="flex items-center gap-2 text-base font-bold text-gray-900">
          <UserRound className="h-4 w-4 text-[#166534]" />
          Worker Personal & Job Profile
        </h2>

        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-gray-600">Full Name *</label>
            <input
              value={profile.full_name}
              onChange={(e) => setProfile({ ...profile, full_name: e.target.value })}
              className="h-10 w-full rounded-xl border px-3 text-sm"
              required
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-gray-600">Phone *</label>
            <input
              value={profile.phone}
              onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
              className="h-10 w-full rounded-xl border px-3 text-sm"
              required
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-gray-600">Designation *</label>
            <input
              value={profile.designation}
              onChange={(e) => setProfile({ ...profile, designation: e.target.value })}
              className="h-10 w-full rounded-xl border px-3 text-sm"
              required
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-gray-600">Department</label>
            <input
              value={profile.department}
              onChange={(e) => setProfile({ ...profile, department: e.target.value })}
              className="h-10 w-full rounded-xl border px-3 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-gray-600">
              Employee Code (Admin Only)
            </label>
            <input
              value={profile.employee_code || "Auto-assigned by Admin on approval"}
              readOnly
              disabled
              className="h-10 w-full cursor-not-allowed rounded-xl border border-dashed border-green-300 bg-green-50/50 px-3 font-mono text-xs font-semibold text-[#166534]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-gray-600">Emergency Contact</label>
            <input
              value={profile.emergency_contact}
              onChange={(e) => setProfile({ ...profile, emergency_contact: e.target.value })}
              className="h-10 w-full rounded-xl border px-3 text-sm"
            />
          </div>
          <div className="md:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-gray-600">Address *</label>
            <input
              value={profile.address}
              onChange={(e) => setProfile({ ...profile, address: e.target.value })}
              className="h-10 w-full rounded-xl border px-3 text-sm"
              required
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={savingProfile}
          className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#166534] px-5 text-xs font-semibold text-white hover:bg-green-800 disabled:opacity-60"
        >
          {savingProfile ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          Save Profile Details
        </button>
      </form>

      {/* PIN & Password */}
      <div className="grid gap-5 md:grid-cols-2">
        <form onSubmit={savePin} className="rounded-3xl border bg-white p-5 shadow-xs space-y-3">
          <h2 className="flex items-center gap-2 text-sm font-bold text-gray-900">
            <KeyRound className="h-4 w-4 text-[#166534]" />
            {hasPin ? "Change 6-Digit Security PIN" : "Set 6-Digit Security PIN"}
          </h2>
          {hasPin ? (
            <input
              type="password"
              value={currentPin}
              onChange={(e) => setCurrentPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
              placeholder="Current 6-digit PIN"
              className="h-10 w-full rounded-xl border px-3 text-sm"
              required
            />
          ) : null}
          <input
            type="password"
            value={newPin}
            onChange={(e) => setNewPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
            placeholder="New 6-digit PIN"
            className="h-10 w-full rounded-xl border px-3 text-sm"
            required
          />
          <button
            type="submit"
            disabled={savingPin}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-gray-900 px-4 text-xs font-semibold text-white hover:bg-gray-800"
          >
            {savingPin ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
            Save PIN
          </button>
        </form>

        <form onSubmit={savePassword} className="rounded-3xl border bg-white p-5 shadow-xs space-y-3">
          <h2 className="flex items-center gap-2 text-sm font-bold text-gray-900">
            <Lock className="h-4 w-4 text-[#166534]" />
            Update Login Password
          </h2>
          <input
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="New password (min 8 chars)"
            className="h-10 w-full rounded-xl border px-3 text-sm"
            required
          />
          <button
            type="submit"
            disabled={savingPassword}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-gray-900 px-4 text-xs font-semibold text-white hover:bg-gray-800"
          >
            {savingPassword ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
            Update Password
          </button>
        </form>
      </div>

      {/* Feedback */}
      <section className="rounded-3xl border bg-white p-6 shadow-xs space-y-4">
        <h2 className="flex items-center gap-2 text-base font-bold text-gray-900">
          <MessageSquarePlus className="h-4 w-4 text-[#166534]" />
          Send Field Feedback to Admin
        </h2>

        <form onSubmit={handleSubmitFeedback} className="space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={fbCategory}
              onChange={(e) => setFbCategory(e.target.value)}
              className="h-10 rounded-xl border bg-white px-3 text-xs font-semibold"
            >
              <option value="Site Feedback">Site Feedback</option>
              <option value="Tools & Material">Tools & Material</option>
              <option value="Schedule Support">Schedule Support</option>
              <option value="App Suggestion">App Suggestion</option>
            </select>
            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((n) => (
                <button key={n} type="button" onClick={() => setFbRating(n)} className="p-1">
                  <Star
                    className={`h-5 w-5 ${
                      n <= fbRating ? "fill-amber-400 text-amber-500" : "text-gray-300"
                    }`}
                  />
                </button>
              ))}
            </div>
          </div>
          <input
            value={fbSubject}
            onChange={(e) => setFbSubject(e.target.value)}
            placeholder="Feedback subject"
            className="h-10 w-full rounded-xl border px-3 text-sm"
            required
          />
          <textarea
            rows={3}
            value={fbMessage}
            onChange={(e) => setFbMessage(e.target.value)}
            placeholder="Describe site update, material issue, or feedback..."
            className="w-full rounded-xl border p-3 text-sm"
            required
          />
          <button
            type="submit"
            disabled={savingFeedback}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#166534] px-5 text-xs font-semibold text-white hover:bg-green-800"
          >
            {savingFeedback ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            Submit Feedback
          </button>
        </form>

        {feedbackList.length > 0 ? (
          <div className="space-y-2 border-t pt-4">
            <p className="text-xs font-semibold text-gray-500">Previous Feedback</p>
            {feedbackList.map((item) => (
              <div key={item.id} className="rounded-xl border bg-gray-50 px-3 py-2 text-xs">
                <div className="flex items-center justify-between font-semibold text-gray-800">
                  <span>{item.subject}</span>
                  <span className="rounded-full bg-green-100 px-2 py-0.5 text-[10px] text-[#166534]">
                    {item.status}
                  </span>
                </div>
                <p className="mt-1 text-gray-600">{item.message}</p>
              </div>
            ))}
          </div>
        ) : null}
      </section>
    </div>
  );
}
